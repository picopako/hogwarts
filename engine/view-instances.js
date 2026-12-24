// Three.js culls an instanced batch as a whole, so one tree in view submits the
// entire grove. Move the instances inside the view to the front of each heavy
// batch and draw only that prefix in the main pass. Shadow and mirror passes see
// other parts of the world and still draw every instance. No extra draw calls.
export function viewInstances(scene){
  const batches=[],owners=new Map();
  scene.traverse(mesh=>{
    if(mesh.isInstancedMesh)for(const a of [mesh.instanceMatrix,mesh.instanceColor])if(a)owners.set(a,(owners.get(a)||0)+1);
  });
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh||mesh.material.transparent)return;
    // Two meshes sharing one buffer cannot be reordered independently.
    if(owners.get(mesh.instanceMatrix)>1||owners.get(mesh.instanceColor)>1)return;
    const {index,attributes}=mesh.geometry;
    const triangles=(index||attributes.position).count/3;
    const capacity=mesh.instanceMatrix.count;
    // Skip light batches, animated rigs and geometry with its own per-instance
    // data, where moving a matrix alone would mix up two instances.
    if(capacity<4||triangles<24||triangles*capacity<12000)return;
    if(mesh.morphTexture||Object.values(attributes).some(a=>a.isInstancedBufferAttribute))return;
    if(mesh.name==='Orb weavers and silk climbers'||mesh.name==='Dusk swifts')return;
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
    const batch={mesh,visible:0,ready:false,spheres:new Float32Array(capacity*4),attribute:null,version:-1,count:0};
    batches.push(batch);
    const before=mesh.onBeforeRender,after=mesh.onAfterRender;
    mesh.onBeforeRender=function(renderer,world,camera,...rest){
      before.call(this,renderer,world,camera,...rest);
      if(batch.ready&&camera.userData.mainView)mesh.count=batch.visible;
    };
    mesh.onAfterRender=function(...args){
      if(batch.ready)mesh.count=batch.count;
      after.apply(this,args);
    };
  });
  const planes=new Float32Array(24),swap=new Float32Array(16);
  const world=scene.matrixWorld.clone();

  function frustum(camera){
    const e=world.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
    for(let i=0;i<6;i++){
      const row=i>>1,sign=i&1?-1:1;
      let x=e[3]+sign*e[row],y=e[7]+sign*e[4+row],z=e[11]+sign*e[8+row],w=e[15]+sign*e[12+row];
      const scale=1/Math.hypot(x,y,z);
      planes.set([x*scale,y*scale,z*scale,w*scale],i*4);
    }
  }
  // Instance spheres in world space. Batches rarely move; the tree pool and the
  // distance detail rewrite their matrices every metre or two.
  function measure(batch){
    const {mesh,spheres}=batch,{center,radius}=mesh.geometry.boundingSphere;
    const a=mesh.instanceMatrix.array,m=mesh.matrixWorld.elements;
    const grow=Math.max(Math.hypot(m[0],m[1],m[2]),Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10]));
    for(let i=0;i<mesh.count;i++){
      const o=i*16;
      const x=a[o]*center.x+a[o+4]*center.y+a[o+8]*center.z+a[o+12];
      const y=a[o+1]*center.x+a[o+5]*center.y+a[o+9]*center.z+a[o+13];
      const z=a[o+2]*center.x+a[o+6]*center.y+a[o+10]*center.z+a[o+14];
      const scale=Math.max(Math.hypot(a[o],a[o+1],a[o+2]),Math.hypot(a[o+4],a[o+5],a[o+6]),Math.hypot(a[o+8],a[o+9],a[o+10]));
      const s=i*4;
      spheres[s]=m[0]*x+m[4]*y+m[8]*z+m[12];
      spheres[s+1]=m[1]*x+m[5]*y+m[9]*z+m[13];
      spheres[s+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
      // Leave room for wind and idle animation in the vertex shaders.
      spheres[s+3]=radius*scale*grow*1.12+.6;
    }
    batch.attribute=mesh.instanceMatrix;
    batch.version=mesh.instanceMatrix.version;
    batch.count=mesh.count;
    batch.origin??=new Float32Array(3);
    batch.origin.set([m[12],m[13],m[14]]);
  }
  function inside(s,i){
    const o=i*4,x=s[o],y=s[o+1],z=s[o+2],r=-s[o+3];
    for(let p=0;p<24;p+=4)if(planes[p]*x+planes[p+1]*y+planes[p+2]*z+planes[p+3]<r)return false;
    return true;
  }
  function exchange(array,size,i,j){
    const a=i*size,b=j*size;
    for(let k=0;k<size;k++){swap[k]=array[a+k];array[a+k]=array[b+k];array[b+k]=swap[k]}
  }
  function touch(attribute,first,last){
    attribute.addUpdateRange(first*attribute.itemSize,(last-first+1)*attribute.itemSize);
    attribute.needsUpdate=true;
  }
  function shown(object){
    for(let o=object;o;o=o.parent)if(!o.visible)return false;
    return true;
  }
  return camera=>{
    frustum(camera);
    for(const batch of batches){
      const {mesh,spheres}=batch;
      batch.ready=false;
      if(!mesh.count||!shown(mesh))continue;
      const m=mesh.matrixWorld.elements,o=batch.origin;
      if(batch.attribute!==mesh.instanceMatrix||batch.version!==mesh.instanceMatrix.version||batch.count!==mesh.count||
        o[0]!==Math.fround(m[12])||o[1]!==Math.fround(m[13])||o[2]!==Math.fround(m[14]))measure(batch);
      let i=0,j=mesh.count-1,first=Infinity,last=-1;
      while(true){
        while(i<=j&&inside(spheres,i))i++;
        while(i<j&&!inside(spheres,j))j--;
        if(i>=j)break;
        exchange(mesh.instanceMatrix.array,16,i,j);
        if(mesh.instanceColor)exchange(mesh.instanceColor.array,mesh.instanceColor.itemSize,i,j);
        exchange(spheres,4,i,j);
        first=Math.min(first,i);last=Math.max(last,j);
        i++;j--;
      }
      batch.visible=i;
      if(last>=0){
        touch(mesh.instanceMatrix,first,last);
        if(mesh.instanceColor)touch(mesh.instanceColor,first,last);
        batch.version=mesh.instanceMatrix.version;
      }
      batch.ready=true;
    }
  };
}
