// This panel is a mesh in the seated reference frame. Its hit targets use the
// same canvas coordinates as the artwork, including the seek bar.
const width = 1280, height = 528;
const depth = .46, drop = .61, panelWidth = .68;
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

function text(ctx, label, x, y, size, color=ivory, align='center') {
  ctx.font = '600 '+size+'px "PingFang SC", "Noto Sans CJK SC", sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(label,x,y);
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
  enamel.addColorStop(0,'#1b3540');
  enamel.addColorStop(.46,'#0b202c');
  enamel.addColorStop(1,'#09131e');
  box(ctx,15,15,width-30,height-30,43,enamel);
  box(ctx,26,26,width-52,height-52,34,'transparent','#966f42');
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
      text(ctx,'霍 格 沃 茨   ✦   魔 法 过 山 车',640,139,49,gold);
      text(ctx,label+'  '+percent+'%',640,256,39);
      box(ctx,172,318,936,12,6,'#384750');
      box(ctx,172,318,936*percent/100,12,6,gold);
      text(ctx,'低头用光点瞄准按钮，捏合或按扳机确认',640,407,32,'#bfd8d9');
      texture.needsUpdate = true;
      renderer.render(scene,camera);
    },
    dispose: panel.dispose,
  };
}

function intersect(transform) {
  if (!transform) return;
  const m = transform.matrix;
  // Intersect the -Z ray with the sloped console, in local tracking space.
  const facing = sin*m[9]+cos*m[10];
  if (facing < .1) return;
  const distance = (radius+sin*m[13]+cos*m[14])/facing;
  if (distance<0) return;
  const x = m[12]-distance*m[8];
  const y = m[13]-distance*m[9];
  const z = m[14]-distance*m[10];
  const px = width*(.5+x/panelWidth);
  const py = height/2-(y*cos-z*sin)*width/panelWidth;
  if (px>=0 && px<=width && py>=0 && py<=height) return {x:px,y:py};
}

export function cockpit(three, seat, actions) {
  const panel = surface(three,seat,panelWidth);
  const {ctx,mesh,texture} = panel;
  mesh.position.set(0,-drop,-depth);
  mesh.rotation.x = -Math.atan2(drop,depth);
  mesh.layers.set(1);
  mesh.visible = false;
  // A separate reticle can move every frame without uploading a new panel texture.
  const reticle = surface(three,mesh,.021,96,96);
  const dot = reticle.ctx;
  dot.beginPath();
  dot.arc(48,48,35,0,2*Math.PI);
  dot.fillStyle='#fff';
  dot.fill();
  dot.lineWidth=11;
  dot.strokeStyle='#094256';
  dot.stroke();
  reticle.texture.needsUpdate=true;

  reticle.mesh.layers.set(1);
  reticle.mesh.renderOrder=mesh.renderOrder+1;
  let lastPaint='', speedMenu=false;
  let focus=null;
  const presses = new Map();
  const buttons = [
    ['previous',64,184,202,'上一站'], ['back',280,184,196,'−10 秒'],
    ['toggle',490,184,300], ['forward',804,184,196,'+10 秒'], ['next',1014,184,202,'下一站'],
    ['restart',64,337,216,'重来'], ['slower',294,337,126,'−'],
    ['speed',434,337,220], ['faster',668,337,126,'+'],
    ['sound',808,337,190], ['exit',1012,337,204,'退出'],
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
    text(ctx,place,92,80,43,gold,'left');
    text(ctx,time+'  /  '+total,1188,80,36,ivory,'right');
    box(ctx,68,135,1144,12,6,hover==='seek'?'#91f8fa':'#44555b');
    box(ctx,68,135,Math.max(1,1144*fraction),12,6,gold);
    const knob = 68+1144*fraction;
    box(ctx,knob-13,128,26,26,13,ivory);
    const labels = {toggle:playing?'Ⅱ   暂停':'▶   继续', speed:rate+'×  倍速', sound:muted?'开声音':'静音'};
    for (const [id,x,y,w,label] of targets()) {
      const active=hover===id;
      const primary=id==='toggle';
      const selected=id==='rate'+actions.rates.indexOf(rate);
      const fill=active?'#b0f4f2':primary||selected?gold:'#182f3b';
      box(ctx,x,y,w,128,22,fill,active?'#ebffff':primary?'#ffebbc':'#a4885e');
      text(ctx,label||labels[id],x+w/2,y+65,id==='toggle'?46:37,active||primary||selected?'#111e26':ivory);
    }
    texture.needsUpdate = true;
  }
  function aim(frame,space,pose) {
    // PICO exposes both hands as tracked pointers even while they are resting.
    // Hands confirm the head reticle. A physical controller or gaze ray can aim directly.
    for (const source of frame.session.inputSources) {
      if (source.hand || !source.targetRaySpace) continue;
      if (source.targetRayMode!=='gaze' && source.targetRayMode!=='tracked-pointer') continue;
      const point=intersect(frame.getPose(source.targetRaySpace,space)?.transform);
      if (point) return point;
    }
    return intersect(pose.transform);
  }
  return {
    update(frame,space,pose,state) {
      const tilt=pose.transform.matrix[9];
      mesh.visible=tilt>.22;
      if (!mesh.visible) {
        focus=null;
        presses.clear();
        return;
      }
      mesh.material.opacity=Math.min(1,(tilt-.22)*5);
      const point=aim(frame,space,pose);
      const id=hit(point);
      focus=id ? {id,point} : null;
      reticle.mesh.visible=!!point;
      if (point) {
        const scale=panelWidth/width;
        reticle.mesh.position.set((point.x-width/2)*scale,(height/2-point.y)*scale,.002);
      }
      paint(state,id);
    },
    press(source) {
      // Remember what was lit at pinch-down. Releasing can disturb the pointing pose.
      presses.set(source,focus);
    },
    cancel() {
      focus=null;
      presses.clear();
    },
    select(source) {
      const target=presses.has(source) ? presses.get(source) : focus;
      presses.delete(source);
      if (!mesh.visible || !target) return;
      const {id,point}=target;
      if (id==='speed') {speedMenu=!speedMenu;return}
      speedMenu=false;
      if (id==='seek') actions.seek(Math.min(1,Math.max(0,(point.x-68)/1144)));
      else if (id.startsWith('rate')) actions.rate(actions.rates[Number(id.slice(4))]);
      else actions[id]();
    },
    dispose() {reticle.dispose();panel.dispose()},
  };
}
