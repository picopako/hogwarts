// A single dynamic mesh batches the beam, ribbons, glyphs and sparks.
// Its local Z axis follows the shaft at release. Both eyes see the same volume.
export function spellEffects(three,seat){
  const capacity=720,geometry=new three.BufferGeometry();
  const position=new three.BufferAttribute(new Float32Array(capacity*12),3);
  const tint=new three.BufferAttribute(new Float32Array(capacity*12),3);
  const uv=new Float32Array(capacity*8),indices=[];
  for(let i=0;i<capacity;i++){
    const j=4*i;
    indices.push(j,j+1,j+2,j,j+2,j+3);
    uv.set([0,0,1,0,1,1,0,1],i*8);
  }
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',tint);
  geometry.setAttribute('uv',new three.BufferAttribute(uv,2));
  geometry.setIndex(indices);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [f,a] of [[0,1],[.11,.94],[.24,.55],[.5,.19],[.76,.053],[1,0]])gradient.addColorStop(f,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const map=new three.CanvasTexture(canvas);
  const material=new three.MeshBasicMaterial({map,vertexColors:true,side:2,transparent:true,depthWrite:false,depthTest:false,toneMapped:false});
  // A coloured base keeps silhouettes legible against bright snow and daylight.
  const base=new three.Mesh(geometry,material);
  const glow=new three.Mesh(geometry,material.clone());
  glow.material.blending=three.AdditiveBlending;
  for(const obj of [base,glow]){
    obj.frustumCulled=false;obj.layers.set(1);
    obj.renderOrder=obj===base?20010:20011;obj.visible=false;
    seat.add(obj);
  }
  const tau=Math.PI*2,{sin,cos}=Math;
  const color=new three.Color(),core=new three.Color(),white=new three.Color(0xfffcde);
  const rotation=new three.Group();
  let kind=0,used=0;
  function cast(index,hex,origin,axis){
    kind=index;
    color.setHex(hex);core.copy(color).lerp(white,.58);
    rotation.lookAt(axis);
    for(const obj of [base,glow]){
      obj.position.copy(origin);obj.quaternion.copy(rotation.quaternion);
    }
  }
  function spark(x,y,z,w,h=w,angle=0,c=color){
    const a=cos(angle),b=sin(angle),u=w*a,v=w*b,r=-h*b,s=h*a;
    const j=used++*4;
    position.setXYZ(j,x-u-r,y-v-s,z);position.setXYZ(j+1,x+u-r,y+v-s,z);
    position.setXYZ(j+2,x+u+r,y+v+s,z);position.setXYZ(j+3,x-u+r,y-v+s,z);
    for(let i=j;i<j+4;i++)tint.setXYZ(i,c.r,c.g,c.b);
  }
  function star(x,y,z,r,a){
    spark(x,y,z,r,r);
    spark(x,y,z,r*1.85,r*.17,a,core);
    spark(x,y,z,r*.13,r*1.4,a,white);
  }
  function ring(r,z,start,segments,weight){
    for(let i=0;i<segments;i++){
      const a=i*tau/segments+start;
      spark(r*cos(a),r*sin(a),z,.066*weight,4.3*r/segments,a,i%8?color:core);
    }
  }
  function draw(age){
    const life=1.8,t=age/life;
    base.visible=glow.visible=t>=0&&t<1;
    if(!base.visible)return;
    used=0;
    const fade=Math.min(1,4*(1-t));
    glow.material.opacity=fade;
    material.opacity=.79*fade;
    const travel=Math.min(1,age/.43),z=2.9*(1-(1-travel)**2);
    const open=Math.min(1,Math.max(0,(age-.11)/.63));
    const r=1.22*(1-(1-open)**3);
    // Taper the helix away from the eyes and retract it after the impact.
    if(age<.66){
      const tail=Math.max(0,(age-.29)/.37);
      for(let i=0;i<72;i++){
        const f=tail+(1-tail)*i/72,a=f*18-age*24;
        const w=.065*f*sin(f*3.14);
        spark(w*cos(a),w*sin(a),f*z,.015+.06*f,.015+.06*f,0,i%4?color:core);
      }
    }
    star(0,0,z,(.04+.45*travel)*(1-.81*open),age*.45);
    if(r>0){
      if(kind===0){ // Lumos: luminous double helix and flaring golden sun.
        spark(0,0,z,1.28*r,1.28*r);
        star(0,0,z,.64*r,age*.3);
        for(let i=0;i<166;i++){
          const f=i/165,a=f*13+age*4;
          const d=r*(.32+.67*f);
          for(const k of [-1,1])spark(k*d*cos(a),k*d*sin(a),z+.64*cos(2*a),.097,.045,a+1.57,i%9?color:core);
        }
      }else if(kind===1){ // Protego: domed glyph shield with rotating spokes.
        for(const h of [.51,.81,1])ring(r*h,z+.57*(1-h*h),age*h,112,1.3);
        for(let i=0;i<32;i++){
          const a=i*tau/32+age*.36;
          spark(.904*r*cos(a),.904*r*sin(a),z+.1,.125,.032,a+.2*sin(5*a),core);
        }
        for(let i=0;i<108;i++){
          const a=i*tau/108-age*.33,h=.34+.24*cos(6*a);
          spark(r*h*cos(a),r*h*sin(a),z+.53*(1-h*h),.073);
        }
      }else if(kind===2){ // Avis: curved pairs of wing trails with independent wing beats.
        for(let i=0;i<11;i++){
          const a=i*2.4+age*.55,f=(i+3)/14,x=r*f*cos(a),y=r*f*sin(a)+.46*t;
          const depth=z+.86*sin(a)+t;
          star(x,y,depth,.071,a);
          for(let j=1;j<=16;j++){
            const u=j/16,flap=sin(age*11+i*3-u*1.3);
            for(const side of [-1,1])spark(x+side*u*.32,y+u*(.11+.24*flap),depth-.23*u,.065*(1.2-.64*u),.045,0,j<6?white:color);
          }
        }
      }else if(kind===3){ // Incendio: fountain of embers with rising curls.
        for(let i=0;i<296;i++){
          const u=(i*.618+age*.74)%1,a=i*2.4+u*6.1+age;
          const d=r*(.16+.7*u)*(.8+.2*sin(i));
          spark(d*cos(a),r*(u*1.83-.76),z+d*sin(a),.085*(1.25-u),.25*(1.3-u),.41*sin(a),u<.31?core:color);
        }
        ring(.74*r,z,age,88,1);
      }else if(kind===4){ // Glacius: branching frost with six-fold symmetry.
        for(let i=0;i<6;i++){
          const a=tau*i/6+age*.28;
          for(let j=0;j<28;j++){
            const f=j/28;
            spark(f*r*cos(a),f*r*sin(a),z+f*.21,.09,.032,a,core);
            if(j<12)for(const side of [-1,1])for(const start of [.38,.64]){
              const b=a+side*.98;
              spark(r*(start*cos(a)+f*.61*cos(b)),r*(start*sin(a)+f*.61*sin(b)),z+start*.2,.063,.028,b);
            }
          }
          star(r*cos(a),r*sin(a),z+.2,.10,a);
        }
      }else{ // Stellaris: a spherical burst with long comet tails.
        for(let i=0;i<54;i++){
          const a=i*2.4,h=2*(i+.5)/54-1,d=Math.sqrt(1-h*h);
          for(let j=0;j<6;j++){
            const f=r*(.74+t*.69-j*.064);
            const x=d*f*cos(a),y=f*h-.58*t*t,depth=z+d*f*sin(a);
            if(!j)star(x,y,depth,.102,a);
            else spark(x,y,depth,.09-j*.010,.043,a);
          }
        }
      }
      for(let i=0;i<42;i++){
        const a=i*2.4+t*(i%3),d=r*(.35+(i*37%43)/35);
        star(d*cos(a),d*sin(a)-.22*t*t,z+.48*cos(i*17),.032+.028*sin(i+age*6),a);
      }
    }
    geometry.setDrawRange(0,used*6);
    position.needsUpdate=tint.needsUpdate=true;
  }
  return {cast,draw,dispose(){
    seat.remove(base,glow);
    geometry.dispose();material.dispose();glow.material.dispose();map.dispose();
  }};
}
