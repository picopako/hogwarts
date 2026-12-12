import {ui} from './language.js';
import {spellEffects} from './spells.js';

const tau=2*Math.PI;
const spells=[
  ['Lumos',ui.lumos,0xffd775],['Protego',ui.protego,0x67e8ff],
  ['Avis',ui.avis,0xffc49b],['Incendio',ui.incendio,0xff672d],
  ['Glacius',ui.glacius,0xa6dfff],['Expecto Patronum',ui.patronus,0x83dcff],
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
export function wand(three,seat,surface){
  const rod=carve(three);
  rod.name='Wand';
  const vec=()=>new three.Vector3();
  const axis=new three.Vector3(0,0,1),direction=vec(),desired=vec();
  const web=vec(),heel=vec(),side=vec(),normal=vec(),tip=vec(),motionTip=vec(),lastTip=vec();
  const fx=spellEffects(three,seat);
  const badge=surface(three,seat,.42,768,144);
  const light=surface(three,seat,.055,128,128);
  const c=light.ctx,halo=c.createRadialGradient(64,64,0,64,64,62);
  for(const [f,color] of [[0,'#fff'],[.13,'#fffbd1'],[.25,'#84fcffdb'],[.52,'#27adec60'],[1,'#2c85ef00']])halo.addColorStop(f,color);
  c.fillStyle=halo;c.fillRect(0,0,128,128);light.texture.needsUpdate=true;
  seat.add(rod);
  for(const [i,obj] of [rod,light.mesh,badge.mesh].entries()){
    obj.renderOrder=20006+i;obj.layers.set(1);obj.visible=false;
  }
  let source,spell=-1,castAt=-Infinity,lastFrame=-Infinity,blockedUntil=0;
  let phase='idle',low=Infinity,high=0,peak=0,peakAt=0,raisedAt=0,slowAt=0;
  let speed=0,down=0;
  function disarm(){
    phase='idle';low=Infinity;peak=slowAt=0;
  }
  function stoppedFlick(now){
    const y=motionTip.y;
    if(now<blockedUntil){disarm();return false}
    if(phase==='idle'){
      low=Math.min(low,y);
      if(y-low>.052&&down<-.28){
        high=y;raisedAt=now;phase='raised';
      }
    }else if(phase==='raised'){
      if(y>high){high=y;raisedAt=now}
      if(now-raisedAt>1400){disarm();return false}
      if(down>1.02&&high-y>.035&&down>speed*.55){
        phase='descending';peak=down;peakAt=now;
      }
    }else{
      if(down>=peak){peak=down;peakAt=now}
      // A continuous fast stroke may last longer than the braking window.
      if(down>peak*.72)peakAt=now;
      if(now-peakAt>115||now-raisedAt>1900){disarm();return false}
      if(speed>Math.min(.62,.32*peak)||high-y<.105){slowAt=0;return false}
      if(!slowAt)slowAt=now;
      if(now-slowAt>=14){disarm();return true}
    }
    return false;
  }
  const ray={source:null,origin:rod.position,direction};
  function reset(){
    source=ray.source=null;
    rod.visible=light.mesh.visible=false;
    disarm();speed=down=0;
  }
  function track(frame,space,pose,now){
    let best=-Infinity,selected,base,wrist,pinky,thumb,aim;
    for(const input of frame.session.inputSources){
      if(input.targetRayMode!=='tracked-pointer')continue;
      const hand=input.hand;
      const knuckle=joint(frame,space,hand,'index-finger-phalanx-proximal');
      const palm=joint(frame,space,hand,'wrist');
      const pointer=input.targetRaySpace&&frame.getPose(input.targetRaySpace,space)?.transform;
      const grip=knuckle||palm||(input.gripSpace&&frame.getPose(input.gripSpace,space)?.transform.position)||pointer?.position;
      if(!grip||(!pointer&&!(palm&&knuckle)))continue;
      const height=grip.y-pose.transform.position.y;
      if(height<(input===source?-.56:-.48))continue;
      const rank=height+(input===source ? .08 : 0);
      if(rank>best){
        best=rank;selected=input;base=grip;wrist=palm;aim=pointer;
        pinky=joint(frame,space,hand,'pinky-finger-phalanx-proximal');
        thumb=joint(frame,space,hand,'thumb-phalanx-proximal');
      }
    }
    if(!selected){reset();return}
    // The shaft passes through the heel of the palm and the thumb-index web.
    // Avoid fingertips: opening the hand should not redirect the wand.
    web.copy(base);
    if(wrist&&web.distanceToSquared(wrist)>.0009){
      if(thumb)web.lerp(thumb,.24);
      heel.copy(wrist);
      if(pinky)heel.lerp(pinky,.32);
      desired.subVectors(web,heel).normalize();
      if(pinky){
        side.subVectors(base,pinky);
        normal.crossVectors(desired,side).normalize();
        web.addScaledVector(normal,selected.handedness==='left' ? .012 : -.012);
      }
      web.addScaledVector(desired,-.014);
    }else if(aim){
      const m=aim.matrix;
      desired.set(-m[8],-m[9],-m[10]).normalize();
    }else{reset();return}
    // Measure the physical stroke before applying the pen angle. Looking
    // down or moving the panel must never produce a downward stroke.
    motionTip.copy(web).addScaledVector(desired,.237);
    if(wrist&&base!==wrist){
      const blend=Math.min(1,Math.max(0,(pose.transform.matrix[9]-.10)/.25));
      const horizontal=Math.hypot(desired.x,desired.z);
      if(horizontal>.05&&blend>0){
        const pitch=Math.max(-1.52,Math.atan2(desired.y,horizontal)-.47*blend*blend*(3-2*blend));
        const k=Math.cos(pitch)/horizontal;
        desired.set(desired.x*k,Math.sin(pitch),desired.z*k);
      }
    }
    const dt=(now-lastFrame)*.001;
    if(source!==selected||dt<=0||dt>.10||rod.position.distanceToSquared(web)>.04){
      reset();
      rod.position.copy(web);direction.copy(desired);
      lastTip.copy(motionTip);
    }else{
      // Time-based smoothing stays responsive at both half and full refresh rate.
      const weight=1-Math.exp(-dt/.023);
      rod.position.lerp(web,weight);
      direction.lerp(desired,weight).normalize();
    }
    lastFrame=now;
    source=ray.source=selected;
    rod.visible=light.mesh.visible=true;
    rod.quaternion.setFromUnitVectors(axis,direction);
    rod.scale.z=1;
    tip.copy(rod.position).addScaledVector(direction,.237);
    light.mesh.position.copy(tip);
    light.mesh.quaternion.copy(pose.transform.orientation);
    if(dt>0&&dt<=.10){
      const weight=1-Math.exp(-dt/.024);
      speed+=(motionTip.distanceTo(lastTip)/dt-speed)*weight;
      down+=((lastTip.y-motionTip.y)/dt-down)*weight;
    }
    lastTip.copy(motionTip);
    return ray;
  }
  function interact(point,now){
    if(!source)return;
    if(point){
      // Keep the sole aiming mark on the plane, not halfway down the shaft.
      light.mesh.visible=false;
      rod.scale.z=Math.min(1,point.distance/.31);
      blockedUntil=now+180;disarm();
      return;
    }
    if(!stoppedFlick(now))return;
    blockedUntil=now+680;
    spell=(spell+1)%spells.length;
    castAt=now;
    const [name,meaning,color]=spells[spell];
    fx.cast(spell,color,tip,direction);
    const ctx=badge.ctx;
    ctx.clearRect(0,0,768,144);
    const wash=ctx.createLinearGradient(0,0,768,0);
    for(const f of [0,.26,.74,1])wash.addColorStop(f,f===0||f===1?'#09122200':'#091222df');
    ctx.fillStyle=wash;ctx.fillRect(0,0,768,144);
    ctx.textAlign='center';ctx.fillStyle='#ffe6ac';ctx.font='italic bold 62px Georgia,serif';
    ctx.fillText('✧  '+name+'  ✧',384,64,730);
    ctx.font='bold 38px sans-serif';ctx.fillStyle='#fff7e3';ctx.fillText(meaning,384,119,680);
    badge.texture.needsUpdate=true;
  }
  function animate(pose,now){
    const age=(now-castAt)*.001;
    badge.mesh.visible=age<1.55;
    if(badge.mesh.visible){
      badge.mesh.quaternion.copy(pose.transform.orientation);
      badge.mesh.position.set(0,.22,-.92).applyQuaternion(badge.mesh.quaternion).add(pose.transform.position);
      badge.mesh.material.opacity=Math.min(1,(1.55-age)*3);
    }
    light.mesh.scale.setScalar(1+2.3*Math.max(0,1-4*age));
    fx.draw(age);
  }
  return {track,interact,animate,reset,dispose(){
    fx.dispose();light.dispose();badge.dispose();
    seat.remove(rod);rod.geometry.dispose();rod.material.dispose();
  }};
}
