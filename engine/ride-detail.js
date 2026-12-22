import {distantIndices} from './distant-indices.js';

// Keep the original normals, UVs and vertex colors. Only the triangle list changes.
function detailGeometry(full,indices){
  const reduced=new full.constructor();
  for(const [name,attribute] of Object.entries(full.attributes))reduced.setAttribute(name,attribute);
  reduced.setIndex(new full.index.constructor(indices,1));
  reduced.boundingSphere=full.boundingSphere;
  return reduced;
}

export function rideDetail(scene){
  const groups=[],leaves=[];
  scene.traverse(mesh=>{
    if(!mesh.isInstancedMesh)return;
    const full=mesh.geometry;
    if(mesh.name==='Courtyard • newly clipped yew'&&full.attributes.position.count===15){
      const index=new Uint16Array([0,2,5,0,5,3,3,5,8,3,8,6,6,8,11,6,11,9,9,11,14,9,14,12]);
      leaves.push({mesh,full,reduced:detailGeometry(full,index)});
      return;
    }
    const data=distantIndices[mesh.name];
    if(!data||data[0]!==full.attributes.position.count)return;
    const indices=new Uint16Array(Uint8Array.from(atob(data[1]),c=>c.charCodeAt(0)).buffer);
    const far=new mesh.constructor(detailGeometry(full,indices),mesh.material,mesh.count);
    far.name=mesh.name+' · distant';
    far.castShadow=mesh.castShadow;
    far.receiveShadow=mesh.receiveShadow;
    if(!mesh.boundingSphere)mesh.computeBoundingSphere();
    far.boundingSphere=mesh.boundingSphere;
    const matrices=mesh.instanceMatrix,colors=mesh.instanceColor;
    if(colors)far.instanceColor=colors.clone();
    const radius=mesh.name.includes('Archivolt')?38:mesh.name.includes('Lancet')?28:18;
    let branch=mesh;
    while(branch.parent!==scene)branch=branch.parent;
    groups.push({mesh,branch,far,matrices,colors,count:mesh.count,radius,
      nearMatrices:matrices.clone(),nearColors:colors?.clone()||null,last:mesh.position.clone()});
  });
  for(const {mesh,far} of groups){far.visible=false;mesh.add(far)}
  const eye=scene.position.clone();
  function enable(on){
    for(const {mesh,full,reduced} of leaves)mesh.geometry=on?reduced:full;
    for(const g of groups){
      g.mesh.instanceMatrix=on?g.nearMatrices:g.matrices;
      g.mesh.instanceColor=on?g.nearColors:g.colors;
      g.mesh.count=g.count;
      g.far.visible=false;
      g.last.x=Infinity;
    }
  }
  function update(seat){
    for(const {mesh,branch,far,matrices,colors,count,radius,last} of groups){
      if(!branch.visible||!mesh.visible||last.distanceToSquared(seat)<1)continue;
      last.copy(seat);
      mesh.worldToLocal(eye.copy(seat));
      mesh.count=far.count=0;
      const a=matrices.array;
      // Use the same distance for both eyes. Repartition only after a metre of travel.
      for(let i=0;i<count;i++){
        const j=i*16,x=a[j+12]-eye.x,y=a[j+13]-eye.y,z=a[j+14]-eye.z;
        const batch=x*x+y*y+z*z<radius*radius?mesh:far;
        const k=batch.count++;
        const b=batch.instanceMatrix.array;
        for(let l=0;l<16;l++)b[k*16+l]=a[j+l];
        if(colors)for(let l=0;l<3;l++)batch.instanceColor.array[k*3+l]=colors.array[i*3+l];
      }
      far.visible=far.count>0;
      mesh.instanceMatrix.clearUpdateRanges();
      if(mesh.count)mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
      mesh.instanceMatrix.needsUpdate=true;
      if(far.count){
        far.instanceMatrix.clearUpdateRanges();
        far.instanceMatrix.addUpdateRange(0,far.count*16);
        far.instanceMatrix.needsUpdate=true;
      }
      if(colors){
        mesh.instanceColor.clearUpdateRanges();
        if(mesh.count)mesh.instanceColor.addUpdateRange(0,mesh.count*3);
        mesh.instanceColor.needsUpdate=true;
        if(far.count){
          far.instanceColor.clearUpdateRanges();
          far.instanceColor.addUpdateRange(0,far.count*3);
          far.instanceColor.needsUpdate=true;
        }
      }
    }
  }
  return {enable,update};
}

// The silk shader places a unit quad between two world-space endpoints. A
// regular geometry bound would only cover that quad at the origin.
export function partitionSilk(mesh){
  const full=mesh.geometry;
  const {root,tip,filigree}=full.attributes;
  const cells=new Map(),parts=[];
  const center=mesh.position.clone();
  const keyAt=i=>Math.floor(root.getX(i)/24)*65536+Math.floor(root.getZ(i)/24);
  for(let i=0;i<full.instanceCount;i++){
    const key=keyAt(i);
    let cell=cells.get(key);
    if(!cell){
      const geometry=new full.constructor();
      geometry.setIndex(full.index);
      for(const name of ['position','uv','normal'])geometry.setAttribute(name,full.attributes[name]);
      geometry.computeBoundingSphere();
      const bounds=geometry.boundingSphere;
      const x=Math.floor(root.getX(i)/24),z=Math.floor(root.getZ(i)/24);
      bounds.center.set((x+.5)*24,root.getY(i),(z+.5)*24);
      bounds.radius=0;
      cell={geometry,bounds,count:0};
      cells.set(key,cell);
    }
    const {bounds}=cell;
    bounds.radius=Math.max(bounds.radius,
      center.fromBufferAttribute(root,i).distanceToSquared(bounds.center),
      center.fromBufferAttribute(tip,i).distanceToSquared(bounds.center));
    cell.count++;
  }
  for(const {geometry,bounds,count} of cells.values()){
    bounds.radius=Math.sqrt(bounds.radius)+1;
    geometry.instanceCount=0;
    for(const name of ['root','tip','filigree']){
      const attribute=full.attributes[name],size=attribute.itemSize;
      geometry.setAttribute(name,new attribute.constructor(new Float32Array(count*size),size));
    }
    const part=new mesh.constructor(geometry,mesh.material);
    part.onBeforeRender=mesh.onBeforeRender;
    part.renderOrder=mesh.renderOrder;
    mesh.parent.add(part);
    parts.push(part);
  }
  for(let i=0;i<full.instanceCount;i++){
    const {geometry}=cells.get(keyAt(i));
    const j=geometry.instanceCount++;
    geometry.attributes.root.copyAt(j,root,i);
    geometry.attributes.tip.copyAt(j,tip,i);
    geometry.attributes.filigree.copyAt(j,filigree,i);
  }
  mesh.removeFromParent();
  // The shader fades silk to zero at 64 m of view depth. Cull a cell only
  // when every endpoint is beyond that plane for both eyes.
  const depth=eye=>{
    const e=eye.matrixWorldInverse.elements;
    return -(e[2]*center.x+e[6]*center.y+e[10]*center.z+e[14]);
  };
  return camera=>{
    for(const part of parts){
      if(!camera){part.visible=true;continue}
      const bounds=part.geometry.boundingSphere;
      center.copy(bounds.center).applyMatrix4(part.parent.matrixWorld);
      part.visible=false;
      for(const eye of camera.cameras)if(depth(eye)<65+bounds.radius){part.visible=true;break}
    }
  };
}

// Schedule static vertex and index uploads on the approach to each chapter.
// One attribute is the smallest upload supported by the shared renderer.
export function stageScenery(scene,renderer){
  const windows=[
    ['Spider grove',22,55],['aqueduct',108,137],['kraken',139,158],
    ['Forecourt',250,273],['gallery',272,305],['vault',395,428],
    ['astronomy',480,516],['Covered bridge',506,523],['Quidditch',524,546],
    ['Spider Hollow',730,765],['maze',850,874],['ship',1010,1046],
  ];
  const queue=[];
  for(const [name,start,end] of windows){
    const pending=[],seen=new Set();
    scene.getObjectByName(name)?.traverse(({geometry})=>{
      if(!geometry)return;
      for(const attr of [...Object.values(geometry.attributes),geometry.index]){
        if(!attr||seen.has(attr)||attr.usage!==35044||attr.array.byteLength<16384)continue;
        seen.add(attr);
        pending.push({geometry,attr});
      }
    });
    if(pending.length)queue.push({start,end,pending});
  }
  return time=>{
    for(const {start,end,pending} of queue){
      if(time<start||time>=end||!pending.length)continue;
      let bytes=0;
      for(let i=0;i<6&&pending.length&&bytes<384*1024;i++){
        const {geometry,attr}=pending.pop();
        if(renderer.stageAttribute(geometry,attr))bytes+=attr.array.byteLength;
      }
      break;
    }
  };
}
