// One transparent draw per eye. Local +Z is the direction at the end of the stroke.
// The center of the UV disc is also used for solid, faceted surfaces.
export function spellEffects(three,seat){
  const geometry=new three.BufferGeometry();
  function attribute(name,n){
    const a=new three.BufferAttribute(new Float32Array(4608*n),n).setUsage(35048);
    geometry.setAttribute(name,a);
    return a;
  }
  const xyz=attribute('position',3),rgba=attribute('tint',4),edge=attribute('uv',2);
  const material=new three.ShaderMaterial({
    transparent:true,side:2,forceSinglePass:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec4 tint;
      varying vec4 ink;
      varying vec2 offset;
      void main(){
        ink=tint;
        offset=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec4 ink;
      varying vec2 offset;
      void main(){
        float d=dot(offset,offset);
        float glow=max(0.,1.-d);
        float thread=1.-smoothstep(.0,.027,d);
        gl_FragColor=vec4(ink.rgb, ink.a*(.32*glow*glow+.68*thread));
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new three.Mesh(geometry,material);
  mesh.name='Spell trail';
  mesh.frustumCulled=false;
  mesh.layers.set(1);
  mesh.renderOrder=19990;
  mesh.visible=false;
  seat.add(mesh);
  const {sin,cos,PI}=Math,tau=PI*2;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const white=new three.Color(0xfffcec),silver=new three.Color(0xc6faff);
  const ember=new three.Color(0xc32e13),gold=new three.Color(0xffbc42);
  const color=new three.Color(),core=new three.Color();
  const random=new Float32Array(64);
  const ribs=new Float32Array(21*10*3);
  const rotation=new three.Group();
  let kind,range,phase,curl,lift,used;
  function cast(index,hex,origin,axis){
    kind=index;
    for(let i=0;i<random.length;i++)random[i]=Math.random();
    phase=tau*random[0];curl=random[1]<.5?-1:1;
    range=(index===1?7:12)*(1+.34*random[2]);
    lift=Math.max(0,-axis.y)*range*.86;
    color.setHex(hex);core.copy(color).lerp(white,.48);
    rotation.lookAt(axis);
    mesh.position.copy(origin);mesh.quaternion.copy(rotation.quaternion);
  }
  function vertex(x,y,z,c,a,u=0,v=0){
    // A slightly rising arc keeps a downward finish from diving under the car.
    xyz.setXYZ(used,x,y+lift*z/range*clamp(z/3.5),z);
    rgba.setXYZW(used,c.r,c.g,c.b,a);
    edge.setXY(used++,u,v);
  }
  function halo(x,y,z,r,c,a){
    vertex(x-r,y-r,z,c,a,-1,-1);vertex(x+r,y-r,z,c,a,1,-1);vertex(x+r,y+r,z,c,a,1,1);
    vertex(x-r,y-r,z,c,a,-1,-1);vertex(x+r,y+r,z,c,a,1,1);vertex(x-r,y+r,z,c,a,-1,1);
  }
  let px,py,pz,pw,pa;
  function move(x,y,z,w,a){px=x;py=y;pz=z;pw=w;pa=a}
  function line(x,y,z,w,c,a){
    const dx=x-px,dy=y-py,k=1/Math.max(.00001,Math.sqrt(dx*dx+dy*dy));
    const nx=dy*k,ny=-dx*k;
    vertex(px-nx*pw,py-ny*pw,pz,c,pa,-1);vertex(px+nx*pw,py+ny*pw,pz,c,pa,1);
    vertex(x+nx*w,y+ny*w,z,c,a,1);vertex(px-nx*pw,py-ny*pw,pz,c,pa,-1);
    vertex(x+nx*w,y+ny*w,z,c,a,1);vertex(x-nx*w,y-ny*w,z,c,a,-1);
    move(x,y,z,w,a);
  }
  function flank(i){
    const j=i*3;
    vertex(ribs[j],ribs[j+1],ribs[j+2],i%10>5?silver:color,bodyOpacity);
  }
  let bodyOpacity;
  function draw(age){
    mesh.visible=age>=0&&age<2.65;
    if(!mesh.visible)return;
    used=0;
    const fade=clamp((2.65-age)/.74),travel=clamp(age/.59);
    const z=range*travel*(1.62-.62*travel);
    const open=1-(1-clamp((age-.32)/.76))**3;
    const size=open*range*.32;
    const time=age*2.9+phase;
    // The wake follows a single twisting trajectory from the tip, then recedes.
    if(age<1.14){
      const tail=clamp((age-.28)/.86);
      for(let k=0;k<3;k++){
        move(0,0,z*tail,.003,0);
        for(let i=1;i<=32;i++){
          const u=i/32,f=tail+(1-tail)*u;
          const a=time+f*(7+random[3]*5)*curl+k*2.09;
          const d=(.045+.36*f)*sin(PI*u)*(k?.94:.36);
          line(d*cos(a),d*sin(a)+.24*sin(PI*u),f*z,(.014+.14*f)*(k?.45:1),k?color:white,(1-tail)*.94);
        }
      }
      halo(0,0,z,.055+travel*.89,color,1-tail);
      halo(0,0,z,.02+travel*.39,white,1-tail);
    }
    if(size>0){
      if(kind===0){
        // A floating lantern trails long filaments of warm light.
        const x=sin(time*.56)*size*.38,y=size*(.24+.2*cos(time*.78));
        halo(x,y,z,size*1.68,color,fade*.47);
        for(let k=0;k<9;k++){
          const a=phase+k*2.4;
          move(x,y,z,.06,1);
          for(let j=1;j<=30;j++){
            const u=j/30,q=a+u*3.7*curl+time*.43,r=u*size*(.53+.72*random[k+4]);
            line(x+r*cos(q),y+r*sin(q)*.61-u*u*size*.64,z-r*(.68+.4*sin(a)),
              .034+.19*(1-u),k%3?color:core,fade*(1-u));
          }
        }
        halo(x,y,z,size*.95,color,fade*.82);
        halo(x,y,z,size*.38,core,fade);
        halo(x,y,z,size*.15,white,fade);
        move(x-size*.88,y,z,.001,0);
        line(x,y,z,.066,white,fade);
        line(x+size*.88,y,z,.001,white,0);
      }else if(kind===1){
        // Ripples bend across a glass dome, tracing a moving crest.
        for(let k=0;k<7;k++){
          const u=(k/7+age*.45)%1;
          const r=size*1.46*u,depth=z+size*(1-u*u)*.7;
          for(let j=0;j<=48;j++){
            const a=j*tau/48+phase;
            const wave=sin(a*5-time+u*5);
            const x=r*cos(a),y=r*sin(a),d=depth+.1*wave;
            const w=.07+.27*u;
            const opacity=fade*4*u*(1-u)*(.54+.35*wave);
            if(j)line(x,y,d,w,k%3?color:silver,opacity);
            else move(x,y,d,w,opacity);
          }
        }
        for(let j=0;j<=72;j++){
          const a=tau*j/72,crest=.5+.5*cos(a*3+time);
          const x=cos(a)*size*1.35,y=sin(a)*size*1.35;
          if(j)line(x,y,z,.08+.21*crest,silver,(.42+.58*crest)*fade);
          else move(x,y,z,.22,fade);
        }
        halo(0,0,z,size*1.58,color,.67*fade);
      }else if(kind===2){
        // Independent wingbeats, folded wings and forked tails.
        for(let i=0;i<13;i++){
          const f=(i-6)/6,beat=age*(9+5*random[i])+i*2.4;
          const x=size*(1.18*f+.14*sin(time+i)),y=size*(.45-1.14*f*f+.44*random[i+16]+.11*age);
          const d=z+size*(random[i+30]-.65+age*.33),w=size*(.12+.085*random[i+5]);
          halo(x,y,d,w*.96,gold,.55*fade);
          for(let side=-1;side<=1;side+=2){
            const elbow=x+side*w*.51,up=y+w*(.34+.38*sin(beat));
            vertex(x,y,d,white,fade);vertex(elbow,up,d+.22*w,core,fade);
            vertex(x+side*w,y+w*sin(beat-.63),d-.28*w,gold,fade);
            vertex(x,y,d,white,fade);vertex(elbow,up,d+.22*w,core,fade);
            vertex(x+side*.15*w,y-.36*w,d-.42*w,gold,fade);
          }
          move(x,y,d,.05,.78*fade);
          for(let j=1;j<=8;j++){
            const u=j/8;
            line(x-u*f*w,y-u*u*w,d-u*size*.67,.05*(1-u),core,fade*(1-u));
          }
        }
      }else if(kind===3){
        // A twisting column with a heavy red mantle and hot, curling tongues.
        for(let k=0;k<14;k++){
          const offset=random[k+5]*tau,h=.7+.78*random[k+20];
          move(0,-.62*size,z,.14,fade);
          for(let j=1;j<=26;j++){
            const u=j/26,q=offset+u*4*curl-time*1.8,r=size*(.1+.38*sin(PI*u));
            const x=sin(u*5+time)*size*u*.38+r*cos(q);
            const y=size*(u*1.65*h-.62),d=z+r*sin(q)-u*size*.46;
            line(x,y,d,size*(.04+.26*(1-u)),k%4===0?ember:u<.36?gold:color,fade*(1-u*u));
          }
        }
      }else if(kind===4){
        // Jagged ice spires grow along the path in depth, each with three facets.
        for(let i=0;i<29;i++){
          const u=i/28,x=size*(u-.5)*2.4,y=-size*(.35+.6*random[i]);
          const d=z+size*(random[i+29]-.5)*1.4,h=size*(.3+random[i+7]*1.28)*clamp(age*3-u);
          const w=.16*h,tx=x+h*(u-.5+random[i+2]*.28);
          for(let j=-1;j<2;j++){
            vertex(x+j*w,y,d,color,.32*fade);
            vertex(x+(j+1)*w,y,d-.16*h,silver,.63*fade);
            vertex(tx,y+h,d+.17*h,j===0?white:color,.92*fade);
          }
          move(x,y,d,.055,.72*fade);
          line(tx,y+h,d+.17*h,.012,white,fade);
        }
      }else{
        // A silver whale swims out of the wand, banking through a luminous wake.
        const x=size*curl*(.94-age*.61),y=size*(.19+.23*sin(time)),d=z+size*(age-.92);
        const span=size*curl,beat=sin(time*1.5);
        bodyOpacity=fade*.35;
        // Sweep tapered elliptical sections down a flexing spine.
        for(let j=0;j<=20;j++){
          const u=j/20,head=Math.sqrt(1-(1-Math.min(1,4*u))**2);
          const r=size*(.036+.36*head*(1-u**1.45)**1.7);
          const sway=size*u*u*.31*sin(time*1.5-u*3);
          for(let k=0;k<10;k++){
            const a=tau*k/10,i=(j*10+k)*3;
            ribs[i]=x+span*(u*2-1);
            ribs[i+1]=y+sway+r*sin(a);
            ribs[i+2]=d+r*cos(a);
          }
        }
        for(let k=0;k<10;k++){
          for(let j=0;j<20;j++){
            const b=j*10+k,c=j*10+(k+1)%10;
            flank(b);flank(b+10);flank(c);
            flank(b+10);flank(c+10);flank(c);
          }
        }
        for(let k=0;k<10;k++){
          for(let j=0;j<=20;j++){
            const i=(j*10+k)*3;
            if(j)line(ribs[i],ribs[i+1],ribs[i+2],.09,silver,fade*.74);
            else move(ribs[i],ribs[i+1],ribs[i+2],.04,fade*.34);
          }
        }
        const tail=y+size*.31*sin(time*1.5-3);
        for(let side=-1;side<=1;side+=2){
          for(let j=0;j<9;j++){
            const u=j/9,v=(j+1)/9;
            const fin=y+side*size*(.33+u*.48)+size*.15*beat;
            vertex(x-span*.48,y,d,white,fade*.68);
            vertex(x+span*(.49*u*u-.14),fin,d+side*size*u*.38,color,fade*(1-u));
            vertex(x+span*(.49*v*v-.14),fin+side*size*.055,d+side*size*v*.38,silver,fade*(1-v));
            vertex(x+span*.92,tail,d,white,fade*.57);
            vertex(x+span*(1.17+.19*u*u),tail+side*size*(.025+u*.49),d+.24*size*u,silver,fade*.62);
            vertex(x+span*(1.17+.19*v*v),tail+side*size*(.025+v*.49),d+.24*size*v,color,fade*.56);
          }
          for(let k=0;k<3;k++){
            move(x+span,tail,d,.11,fade);
            for(let i=1;i<=16;i++){
              const u=i/16;
              line(x+span*(1+u*1.6),tail+.34*size*u*sin(time+u*5+side*k),d-u*size,.18,silver,(1-u)*fade*.64);
            }
          }
        }
        halo(x-span*.71,y-.027*size,d-.26*size,size*.14,white,fade);
      }
    }
    geometry.setDrawRange(0,used);
    for(const attr of [xyz,rgba,edge]){
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,used*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  return {cast,draw,dispose(){
    seat.remove(mesh);
    geometry.dispose();material.dispose();
  }};
}
