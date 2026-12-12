import {ui} from './language.js';

const tau=2*Math.PI;
const spells=[
  ['Lumos',ui.lumos,0xffd775],['Protego',ui.protego,0x67e8ff],
  ['Avis',ui.avis,0xffc49b],['Incendio',ui.incendio,0xff672d],
  ['Glacius',ui.glacius,0xa6dfff],['Stellaris',ui.stars,0xcb98ff],
];

// Turned walnut, fluted grip, gilt collars and an inset crystal. Local +Z
// points down the shaft so the mesh and panel share a single pointing ray.
function carve(three){
  const points=[],colors=[],indices=[],sides=16;
  const wood=0x73402a,brass=0xeebc68,ebony=0x2e1b23,gem=0x99ffff;
  const rings=[[-86,0,brass],[-84,9,brass],[-79,12,gem],[-72,13,brass],[-68,10,brass]];
  for(let i=0;i<8;i++)rings.push([-67+i*11,10,ebony],[-61+i*11,11,wood],[-58+i*11,10,brass]);
  rings.push([22,11,ebony],[24,14,brass],[28,14,brass],[30,9,ebony],[35,9,gem],
    [38,12,brass],[42,12,brass],[48,8,wood],[82,7,wood],[85,7,brass],[88,7,wood],
    [174,4.7,wood],[222,3.7,ebony],[224,4.2,brass],[229,4,brass],[231,3,gem],[237,0,gem]);
  rings.forEach(([z,r,color],row)=>{
    for(let i=0;i<sides;i++){
      const a=tau*i/sides+z*.004;
      const size=.001*r*(1+.045*Math.sin(5*a+z*.045));
      points.push(size*Math.cos(a),size*Math.sin(a),z*.001);
      const shade=color===gem?1:.58+.3*Math.sin(a)+.85*Math.pow(Math.max(0,Math.cos(a-1)),12);
      colors.push(...new three.Color(color).multiplyScalar(shade).toArray());
      if(!row)continue;
      const k=row*sides+i,j=row*sides+(i+1)%sides;
      indices.push(k-sides,j-sides,j,k-sides,j,k);
    }
  });
  const g=new three.BufferGeometry();
  g.setAttribute('position',new three.BufferAttribute(new Float32Array(points),3));
  g.setAttribute('color',new three.BufferAttribute(new Float32Array(colors),3));
  g.setIndex(indices);
  return new three.Mesh(g,new three.MeshBasicMaterial({vertexColors:true,side:2,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));
}

function joint(frame,space,hand,name){
  const j=hand?.get?.(name);
  return j&&frame.getJointPose?.(j,space)?.transform.position;
}
export function wand(three,seat,surface,panel){
  const rod=carve(three);
  rod.name='Wand';
  const axis=new three.Vector3(0,0,1),direction=new three.Vector3(),origin=new three.Vector3();
  const shaft=new three.Vector3(),end=new three.Vector3();
  const burst=new three.BufferGeometry(),count=84;
  const xyz=new three.BufferAttribute(new Float32Array(count*12),3);
  burst.setAttribute('position',xyz);
  const indices=[];
  for(let i=0;i<count*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
  burst.setIndex(indices);
  const uv=new Float32Array(count*8);
  for(let i=0;i<count;i++)uv.set([0,.5,.5,1,1,.5,.5,0],i*8);
  burst.setAttribute('uv',new three.BufferAttribute(uv,2));
  const star=document.createElement('canvas');star.width=star.height=64;
  const brush=star.getContext('2d');
  const glow=brush.createRadialGradient(32,32,0,32,32,24);
  glow.addColorStop(0,'#fff');glow.addColorStop(.24,'#ffffffdf');glow.addColorStop(1,'#fff0');
  brush.fillStyle=glow;brush.fillRect(0,0,64,64);
  const particle=new three.CanvasTexture(star);
  const sparks=new three.Mesh(burst,new three.MeshBasicMaterial({
    map:particle,side:2,depthWrite:false,depthTest:false,transparent:true,blending:three.AdditiveBlending,toneMapped:false,
  }));
  sparks.frustumCulled=false;
  const badge=surface(three,seat,.41,768,144);
  const light=surface(three,seat,.056,128,128);
  const c=light.ctx,halo=c.createRadialGradient(64,64,0,64,64,62);
  for(const [f,color] of [[0,'#fff'],[.13,'#fffbd1'],[.25,'#84fcffdb'],[.52,'#27adec60'],[1,'#2c85ef00']])halo.addColorStop(f,color);
  c.fillStyle=halo;c.fillRect(0,0,128,128);light.texture.needsUpdate=true;
  seat.add(rod,sparks);
  for(const [i,obj] of [rod,light.mesh,sparks,badge.mesh].entries()){
    obj.renderOrder=20006+i;obj.layers.set(1);obj.visible=false;
  }
  let source,tracked=false,spell=-1,castAt=-Infinity,travel=0,onPanel=false;
  function track(frame,space,pose){
    let best=-Infinity,handPose;
    for(const input of frame.session.inputSources){
      if(input.targetRayMode!=='tracked-pointer'||!input.targetRaySpace)continue;
      const ray=frame.getPose(input.targetRaySpace,space)?.transform;
      if(!ray)continue;
      const hand=input.hand;
      const grip=joint(frame,space,hand,'index-finger-phalanx-proximal')||
        joint(frame,space,hand,'wrist')||(input.gripSpace&&frame.getPose(input.gripSpace,space)?.transform.position)||ray.position;
      const height=grip.y-pose.transform.position.y;
      if(height<(input===source?-.56:-.48))continue;
      const rank=height+(input===source ? .07 : 0);
      if(rank>best){best=rank;handPose={input,ray,grip}}
    }
    tracked=!!handPose;
    rod.visible=light.mesh.visible=tracked;
    if(!tracked){source=null;return}
    source=handPose.input;
    const {ray,grip}=handPose;
    const m=ray.matrix;
    direction.set(-m[8],-m[9],-m[10]).normalize();
    rod.position.copy(grip);
    rod.quaternion.setFromUnitVectors(axis,direction);
    rod.scale.z=1;light.mesh.scale.setScalar(1);
    light.mesh.position.copy(grip).addScaledVector(direction,.237);
    light.mesh.quaternion.copy(pose.transform.orientation);
    const thumb=joint(frame,space,source.hand,'thumb-tip');
    const index=joint(frame,space,source.hand,'index-finger-tip');
    const gap=thumb&&index?Math.hypot(index.x-thumb.x,index.y-thumb.y,index.z-thumb.z):undefined;
    return {source,origin:rod.position,direction,gap};
  }
  function limit(distance){
    light.mesh.scale.setScalar(.36);
    rod.scale.z=Math.min(1,distance/.30);
    light.mesh.position.copy(rod.position).addScaledVector(direction,.237*rod.scale.z);
  }
  function cast(point){
    if(!tracked)return;
    spell=(spell+1)%spells.length;
    castAt=performance.now();onPanel=!!point;
    const [name,meaning,color]=spells[spell];
    sparks.material.color.setHex(color);
    sparks.quaternion.copy(rod.quaternion);
    origin.copy(light.mesh.position);shaft.copy(direction);
    travel=point?Math.max(.002,point.distance-.237*rod.scale.z):1.55;
    const ctx=badge.ctx;
    ctx.clearRect(0,0,768,144);
    const wash=ctx.createLinearGradient(0,0,768,0);
    for(const f of [0,.26,.74,1])wash.addColorStop(f,f===0||f===1?'#09122200':'#091222df');
    ctx.fillStyle=wash;ctx.fillRect(0,0,768,144);
    ctx.textAlign='center';ctx.fillStyle='#ffe6ac';ctx.font='italic bold 62px Georgia,serif';
    ctx.fillText('✧  '+name+'  ✧',384,64);
    ctx.font='bold 38px sans-serif';ctx.fillStyle='#fff7e3';ctx.fillText(meaning,384,119,680);
    badge.texture.needsUpdate=true;
  }
  function animate(pose){
    const age=(performance.now()-castAt)*.001;
    const life=onPanel ? .62 : 1.34;
    sparks.visible=age<life;
    badge.mesh.visible=age<1.55;
    if(badge.mesh.visible){
      if(onPanel){
        badge.mesh.visible=panel.visible;
        badge.mesh.quaternion.copy(panel.quaternion);
        badge.mesh.position.set(0,.205,0).applyQuaternion(panel.quaternion).add(panel.position);
      }else{
        badge.mesh.quaternion.copy(pose.transform.orientation);
        badge.mesh.position.set(0,.15,-.92).applyQuaternion(badge.mesh.quaternion).add(pose.transform.position);
      }
      badge.mesh.material.opacity=Math.min(1,(1.55-age)*3);
    }
    if(!sparks.visible)return;
    const t=age/life;
    const reach=travel*Math.min(1,t*(onPanel?4:1.65));
    end.copy(origin).addScaledVector(shaft,reach);
    sparks.position.copy(end);
    sparks.material.opacity=Math.min(1,(1-t)*2.3);
    const size=(onPanel ? .044 : .31)*Math.min(1,.05+2*t);
    for(let i=0;i<count;i++){
      const p=i/count,a=i*2.39996,seed=(i*37%83)/83;
      let x,y,z,r=size*(.016+.034*seed);
      if(i<18){x=y=0;z=-reach*i/18;r*=1.3*(1-i/19)}
      else if(spell===0){ // Luminous spiral
        x=size*p*Math.cos(a+6*t);y=size*p*Math.sin(a+6*t);z=size*(seed-.5);
      }else if(spell===1){ // Concentric shields
        const theta=tau*i/22+t,ring=size*(.6+.2*(i%3));
        x=ring*Math.cos(theta);y=ring*Math.sin(theta);z=size*(1-ring/size);
      }else if(spell===2){ // Pairs of rising wings
        const f=(i%11-5)/5,b=Math.floor(i/11);
        x=size*(Math.sin(b*4)+f*.34);y=size*(Math.cos(b*5)+Math.abs(f)*.3*Math.sin(23*t+b)+t);z=size*b*.13;
      }else if(spell===3){ // Embers and buoyant tongues of fire
        x=size*Math.cos(a+4*t)*(.5-seed*.34);y=size*(seed*1.8-.54+t);z=size*Math.sin(a)*.44;r*=1.65;
      }else if(spell===4){ // Six ice rays
        const angle=(i%6)*tau/6+t;
        x=size*p*Math.cos(angle);y=size*p*Math.sin(angle);z=size*.15*Math.cos(a);
      }else{ // Expanding constellation
        x=size*1.7*t*Math.cos(a);y=size*(1.7*t*Math.sin(a)-t*t);z=size*(seed-.5)*2*t;
      }
      r*=1.8;
      const j=i*4;
      xyz.setXYZ(j,x-r,y,z);xyz.setXYZ(j+1,x,y+r*1.65,z);xyz.setXYZ(j+2,x+r,y,z);xyz.setXYZ(j+3,x,y-r*1.65,z);
    }
    xyz.needsUpdate=true;
  }
  return {track,limit,cast,animate,dispose(){
    particle.dispose();light.dispose();badge.dispose();
    for(const obj of [rod,sparks]){seat.remove(obj);obj.geometry.dispose();obj.material.dispose()}
  }};
}
