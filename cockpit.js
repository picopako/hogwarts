import {wand} from './wand.js';
import {ui} from './language.js';
// This panel is a mesh in the seated reference frame. Its hit targets use the
// same canvas coordinates as the artwork, including the seek bar.
const width = 1280, height = 528;
const depth = .62, drop = .54, panelWidth = .68;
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
function drawCursor(ctx){
  ctx.save();
  ctx.translate(36,36);
  ctx.shadowBlur=10;ctx.shadowColor='#50edff';
  ctx.strokeStyle='#fff5ca';ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(0,0,18,0,2*Math.PI);ctx.stroke();
  for(let i=0;i<4;i++){
    ctx.rotate(Math.PI/2);
    ctx.beginPath();ctx.moveTo(-3,0);ctx.lineTo(0,32);ctx.lineTo(3,0);
    ctx.fillStyle='#fff6c6';ctx.fill();
  }
  ctx.rotate(-Math.PI/4);
  ctx.shadowBlur=3;ctx.shadowColor='#000';
  ctx.beginPath();ctx.moveTo(-2,14);ctx.lineTo(-8,136);ctx.lineTo(8,136);ctx.lineTo(2,14);ctx.closePath();
  ctx.fillStyle='#4a221d';ctx.fill();ctx.strokeStyle=gold;ctx.stroke();
  for(const y of [91,99,132]){ctx.fillStyle=gold;ctx.fillRect(-10,y,20,5)}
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
  const magic=wand(three,seat,surface,mesh);
  const reticle=surface(three,mesh,.070,160,160);
  drawCursor(reticle.ctx);
  reticle.texture.needsUpdate=true;
  const preview=surface(three,mesh,.090,256,80);
  for(const obj of [reticle.mesh,preview.mesh]){
    obj.layers.set(1);
    obj.renderOrder=mesh.renderOrder+1;
    obj.visible=false;
  }
  let lastPaint='',speedMenu=false,lastPreview='',focus=null,active,point;
  let closed=false,armed=false,lastCast=-Infinity;
  const presses=new Set();
  const buttons = [
    ['previous',64,184,202,ui.previous], ['back',280,184,196,'−10 '+ui.seconds],
    ['toggle',490,184,300], ['forward',804,184,196,'+10 '+ui.seconds], ['next',1014,184,202,ui.next],
    ['restart',64,337,216,ui.restart], ['slower',294,337,126,'−'],
    ['speed',434,337,220], ['faster',668,337,126,'+'],
    ['sound',808,337,190], ['exit',1012,337,204,ui.exit],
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
      const colors=active?['#fffae2','#89f7eb','#3fc7d7']:primary||selected?
        ['#fff2c0','#eacc89','#b98848']:['#394258','#1c2a3e','#0d1928'];
      colors.forEach((c,i)=>fill.addColorStop(i/2,c));
      if(active){
        ctx.shadowBlur=26;ctx.shadowColor='#5efcff';
        box(ctx,x-3,y-3,w+6,134,24,'#9cffff','#f9fff4');
      }
      box(ctx,x,y,w,128,22,fill,active?'#fffcea':primary?'#ffebbc':'#bf965d');
      ctx.shadowBlur=0;
      box(ctx,x+7,y+7,w-14,114,16,'transparent',active||primary||selected?'#764b2f88':'#87674588');
      text(ctx,label||labels[id],x+w/2,y+65,id==='toggle'?46:37,active||primary||selected?'#111e26':ivory,'center',w-25);
      ctx.restore();
    }
    texture.needsUpdate=true;
  }
  const fraction=p=>Math.min(1,Math.max(0,(p.x-68)/1144));
  function cast(source){
    if(!active||source!==active||performance.now()-lastCast<210)return;
    lastCast=performance.now();
    magic.cast(point);
    if(!focus)return;
    if(focus==='speed'){speedMenu=!speedMenu;return}
    speedMenu=false;
    if(focus==='seek')actions.seek(fraction(point));
    else if(focus.startsWith('rate'))actions.rate(actions.rates[Number(focus.slice(4))]);
    else actions[focus]();
  }
  function cancel(){
    active=focus=point=null;armed=closed=false;presses.clear();
  }
  return {
    update(frame,space,pose,state){
      const tilt=pose.transform.matrix[9];
      // Only looking down reveals the panel. Looking alone never selects anything.
      mesh.visible=tilt>(mesh.visible ? .075 : .115);
      mesh.material.opacity=Math.min(1,Math.max(0,(tilt-.075)*9));
      const ray=magic.track(frame,space,pose);
      if(ray?.source!==active){cancel();active=ray?.source}
      point=mesh.visible&&ray?intersect(ray):null;
      focus=hit(point);
      reticle.mesh.visible=!!point;
      preview.mesh.visible=focus==='seek';
      if(point){
        magic.limit(point.distance);
        const scale=panelWidth/width;
        // The star at pixel (36,36) is the true target, not the grip.
        const offset=(.5-36/160)*.070;
        reticle.mesh.position.set((point.x-width/2)*scale+offset,(height/2-point.y)*scale-offset,.001);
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
      if(ray?.gap!==undefined){
        // Hysteresis also covers browsers that publish joints but omit select events.
        if(ray.gap>.034){closed=false;armed=true}
        if(armed&&!closed&&ray.gap<.021){
          closed=true;
          if(!presses.has(active))cast(active);
        }
      }
      magic.animate(pose);
    },
    press(source){
      if(source!==active)return;
      presses.add(source);
      if(!closed)cast(source);
    },
    select(source){
      if(!presses.delete(source)&&!closed)cast(source);
    },
    cancel,
    dispose(){magic.dispose();preview.dispose();reticle.dispose();panel.dispose()},
  };
}
