import {wand} from './wand.js';
import {ui} from './language.js';
// This panel is a mesh in the seated reference frame. Its hit targets use the
// same canvas coordinates as the artwork, including the seek bar.
const width = 1280, height = 528;
const depth = .62, drop = .59, panelWidth = .68;
const radius = Math.hypot(depth, drop);
const cos = depth/radius, sin = drop/radius;
const gold = '#f2cd88', ivory = '#fff0c4';

function surface(three, parent, size, w=width, h=height) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new three.MeshBasicMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new three.Mesh(new three.PlaneGeometry(size, size*h/w), material);
  mesh.renderOrder = 20000;
  parent.add(mesh);
  return {
    mesh, texture, ctx: canvas.getContext('2d'),
    dispose() {
      parent.remove(mesh);
      mesh.geometry.dispose();
      texture.dispose();
      material.dispose();
    },
  };
}

function text(ctx, label, x, y, size, color=ivory, align='center', maxWidth=1120) {
  ctx.font = '600 '+size+'px "PingFang SC", "Noto Sans CJK SC", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(label,x,y,maxWidth);
}

function box(ctx, x, y, w, h, r, fill, edge) {
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

function shell(ctx) {
  ctx.clearRect(0,0,width,height);
  const rim = ctx.createLinearGradient(0,0,width,height);
  ['#885526','#f5d89a','#996632','#f6cd8a','#744520'].forEach((c,i)=>rim.addColorStop(i/4,c));
  box(ctx,3,3,width-6,height-6,54,rim);
  const enamel = ctx.createLinearGradient(0,10,0,height);
  enamel.addColorStop(0,'#472539');
  enamel.addColorStop(.46,'#171f32');
  enamel.addColorStop(1,'#09131e');
  box(ctx,15,15,width-30,height-30,43,enamel);
  box(ctx,26,26,width-52,height-52,34,'transparent','#966f42');
  // Fine gold tracery and a studded border on dark enamel.
  ctx.strokeStyle='#c3975b';ctx.lineWidth=2;
  for(const right of [false,true])for(const bottom of [false,true]){
    ctx.save();ctx.translate(right?width:0,bottom?height:0);
    ctx.scale(right?-1:1,bottom?-1:1);
    ctx.beginPath();ctx.moveTo(35,132);ctx.bezierCurveTo(35,52,86,83,86,35);
    ctx.lineTo(205,35);ctx.moveTo(35,88);ctx.quadraticCurveTo(85,85,132,35);ctx.stroke();
    ctx.restore();
  }
  for(let i=0;i<10;i++)text(ctx,'✧',130+i*113,497,20,'#b78f56');
  for (const x of [51,width-51]) for (const y of [51,height-51]) {
    text(ctx,'✦',x,y,29,gold);
  }
}

export function loadingScreen(three) {
  const scene = new three.Scene();
  const camera = new three.PerspectiveCamera();
  const panel = surface(three,scene,1.35);
  panel.mesh.position.set(0,-.07,-1.65);
  return {
    draw(renderer, percent, label) {
      const {ctx,texture} = panel;
      shell(ctx);
      text(ctx,ui.title,640,139,49,gold);
      text(ctx,label+'  '+percent+'%',640,256,39);
      box(ctx,172,318,936,12,6,'#384750');
      box(ctx,172,318,936*percent/100,12,6,gold);
      text(ctx,ui.guide,640,407,32,'#bfd8d9');
      texture.needsUpdate = true;
      renderer.render(scene,camera);
    },
    dispose: panel.dispose,
  };
}

function intersect({origin,direction}) {
  const facing=-sin*direction.y-cos*direction.z;
  if(facing<.1)return;
  const distance=(radius+sin*origin.y+cos*origin.z)/facing;
  if(distance<0)return;
  const x=origin.x+distance*direction.x;
  const y=origin.y+distance*direction.y;
  const z=origin.z+distance*direction.z;
  const px=width*(.5+x/panelWidth);
  const py=height/2-(y*cos-z*sin)*width/panelWidth;
  if(px>=0&&px<=width&&py>=0&&py<=height)return {x:px,y:py,distance};
}
function drawCursor(ctx,progress){
  ctx.clearRect(0,0,128,128);
  ctx.save();
  ctx.translate(64,64);
  ctx.lineCap='round';
  function arc(radius,angle,line,color){
    ctx.beginPath();ctx.arc(0,0,radius,-Math.PI/2,-Math.PI/2+angle);
    ctx.lineWidth=line;ctx.strokeStyle=color;ctx.stroke();
  }
  const circle=Math.PI*2;
  arc(39,circle,16,'#031a2c');
  arc(39,circle,6,'#baf9ff');
  if(progress>0)arc(39,circle*progress,11,'#ffbb3d');
  arc(7,circle,18,'#052036');
  arc(6,circle,11,progress===1?'#ffce51':'#fff6d1');
  ctx.restore();
}
export function cockpit(three, seat, actions) {
  const panel = surface(three,seat,panelWidth);
  const {ctx,mesh,texture} = panel;
  mesh.position.set(0,-drop,-depth);
  mesh.rotation.x = -Math.atan2(drop,depth);
  mesh.layers.set(1);
  mesh.visible = false;
  mesh.name='Spell console';
  const magic=wand(three,seat,surface);
  const reticle=surface(three,mesh,.031,128,128);
  reticle.mesh.name='Aim point';
  reticle.texture.generateMipmaps=false;
  reticle.texture.minFilter=three.LinearFilter;
  const preview=surface(three,mesh,.090,256,80);
  for(const obj of [reticle.mesh,preview.mesh]){
    obj.layers.set(1);
    obj.renderOrder=mesh.renderOrder+15;
    obj.visible=false;
  }
  let lastPaint='',speedMenu=false,lastPreview='',focus=null,active,point;
  let since=0,anchorX=0,locked=null,painted=-1,previousFrame=0;
  const buttons = [
    ['previous',64,184,202,ui.previous], ['back',280,184,196,'−10 '+ui.seconds],
    ['toggle',490,184,300], ['forward',804,184,196,'+10 '+ui.seconds], ['next',1014,184,202,ui.next],
    ['restart',64,337,216,ui.restart], ['slower',294,337,126,'−'],
    ['speed',434,337,212], ['faster',660,337,134,'+'],
    ['sound',808,337,156], ['exit',978,337,238,ui.exit],
  ];
  const rates = actions.rates.map((rate,i)=>['rate'+i,64+i*146,337,130,rate+'×']);
  function targets() {
    return speedMenu ? buttons.slice(0,5).concat(rates) : buttons;
  }
  function hit(point) {
    if (!point) return;
    const {x,y} = point;
    if (x>=63 && x<=1217 && y>=113 && y<163) return 'seek';
    return targets().find(([,left,top,w])=>x>=left-6 && x<=left+w+6 && y>=top-8 && y<=top+136)?.[0];
  }
  function paint(state, hover) {
    const {playing,muted,rate,place,time,total,fraction} = state;
    const key=[place,time,playing,muted,rate,hover,speedMenu].join('|');
    if (lastPaint===key) return;
    lastPaint=key;
    shell(ctx);
    text(ctx,place,105,78,41,gold,'left',470);
    text(ctx,'─  ✧  ─',640,73,34,'#c79f63');
    text(ctx,time+'  /  '+total,1188,80,36,ivory,'right');
    ctx.save();
    if(hover==='seek'){ctx.shadowBlur=23;ctx.shadowColor='#49edff'}
    box(ctx,68,135,1144,12,6,hover==='seek'?'#91f8fa':'#44555b');
    box(ctx,68,135,Math.max(1,1144*fraction),12,6,gold);
    const knob = 68+1144*fraction;
    box(ctx,knob-13,128,26,26,13,ivory);
    ctx.restore();
    const labels={toggle:playing?'Ⅱ  '+ui.pause:'▶  '+ui.resume,speed:rate+'×  '+ui.speed,sound:muted?ui.unmute:ui.mute};
    for (const [id,x,y,w,label] of targets()) {
      const active=hover===id;
      const primary=id==='toggle';
      const selected=id==='rate'+actions.rates.indexOf(rate);
      ctx.save();
      const fill=ctx.createLinearGradient(0,y,0,y+128);
      const colors=active?['#fffae2','#89f7eb','#3fc7d7']:id==='exit'?
        ['#803946','#572335','#361c2a']:primary||selected?
        ['#fff2c0','#eacc89','#b98848']:['#394258','#1c2a3e','#0d1928'];
      colors.forEach((c,i)=>fill.addColorStop(i/2,c));
      if(active){
        ctx.shadowBlur=26;ctx.shadowColor='#5efcff';
        box(ctx,x-3,y-3,w+6,134,24,'#9cffff','#f9fff4');
      }
      box(ctx,x,y,w,128,22,fill,active?'#fffcea':primary?'#ffebbc':'#bf965d');
      ctx.shadowBlur=0;
      box(ctx,x+7,y+7,w-14,114,16,'transparent',active||primary||selected?'#764b2f88':'#87674588');
      if(id==='exit'){
        ctx.strokeStyle=active?'#111e26':gold;ctx.lineWidth=4;
        ctx.beginPath();ctx.moveTo(x+44,y+44);ctx.lineTo(x+24,y+44);ctx.lineTo(x+24,y+84);
        ctx.lineTo(x+44,y+84);ctx.moveTo(x+33,y+64);ctx.lineTo(x+60,y+64);
        ctx.moveTo(x+49,y+53);ctx.lineTo(x+60,y+64);ctx.lineTo(x+49,y+75);ctx.stroke();
      }
      const exit=id==='exit';
      text(ctx,label||labels[id],x+w/2+(exit?23:0),y+65,id==='toggle'?46:37,active||primary||selected?'#111e26':ivory,'center',w-(exit?78:25));
      ctx.restore();
    }
    texture.needsUpdate=true;
  }
  const fraction=p=>Math.min(1,Math.max(0,(p.x-68)/1144));
  function trigger(){
    if(focus==='speed'){speedMenu=!speedMenu;return}
    speedMenu=false;
    if(focus==='seek')actions.seek(fraction(point));
    else if(focus.startsWith('rate'))actions.rate(actions.rates[Number(focus.slice(4))]);
    else actions[focus]();
  }
  function cancel(){
    active=focus=point=locked=null;
    previousFrame=0;
    magic.reset();
  }
  function dwell(now,id){
    if(!id){
      focus=null;
      // Allow small tracking gaps without repeating the last command.
      if(locked&&now-locked.seen>180)locked=null;
      return 0;
    }
    if(locked){
      const moved=Math.hypot(point.x-locked.x,point.y-locked.y);
      // The speed menu replaces a row under the cursor. Require deliberate
      // movement before selecting a rate or activating a newly exposed button.
      if(moved<32 || (id===locked.id && id!=='seek')){
        locked.seen=now;focus=id;return 1;
      }
      locked=null;focus=null;
    }
    if(id!==focus || (id==='seek'&&Math.abs(point.x-anchorX)>17)){
      focus=id;anchorX=point.x;since=now;
    }
    const delay=(id==='exit'||id==='restart')?1300:800;
    const progress=Math.min(1,(now-since)/delay);
    if(progress===1){
      locked={id,x:point.x,y:point.y,seen:now};
      trigger();
    }
    return progress;
  }
  return {
    update(frame,space,pose,state){
      const now=performance.now();
      const tilt=pose.transform.matrix[9];
      const lookingDown=tilt>.18;
      mesh.visible=lookingDown||(mesh.visible&&tilt>.13);
      mesh.material.opacity=Math.min(1,Math.max(0,(tilt-.13)*9));
      const ray=magic.track(frame,space,pose,now);
      if(ray?.source!==active||now-previousFrame>140){
        focus=null;
        active=ray?.source;
      }
      previousFrame=now;
      point=mesh.visible&&ray?intersect(ray):null;
      const id=lookingDown?hit(point):null;
      const progress=dwell(now,id);
      reticle.mesh.visible=lookingDown&&!!point;
      preview.mesh.visible=id==='seek';
      magic.interact(point,now);
      if(point){
        const scale=panelWidth/width;
        reticle.mesh.position.set((point.x-width/2)*scale,(height/2-point.y)*scale,.001);
        const step=Math.floor(progress*32);
        if(step!==painted){
          drawCursor(reticle.ctx,step/32);
          reticle.texture.needsUpdate=true;
          painted=step;
        }
        if(focus==='seek'){
          const t=Math.round(fraction(point)*state.duration);
          const time=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
          if(lastPreview!==time){
            const c=preview.ctx;
            c.clearRect(0,0,256,80);box(c,2,2,252,76,21,'#112433','#86ffef');
            text(c,time,128,42,53,'#fff9cd');preview.texture.needsUpdate=true;lastPreview=time;
          }
          preview.mesh.position.set((Math.max(107,Math.min(1173,point.x))-width/2)*scale,.098,.002);
        }
      }
      if(mesh.visible)paint(state,focus);
      magic.animate(pose,now);
    },
    cancel,
    dispose(){magic.dispose();preview.dispose();reticle.dispose();panel.dispose()},
  };
}
