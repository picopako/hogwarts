// This panel is a mesh in the seated reference frame. Its hit targets use the
// same canvas coordinates as the artwork, including the seek bar.
const width = 1280, height = 528;
const depth = .46, drop = .61, panelWidth = .68;
const radius = Math.hypot(depth, drop);
const cos = depth/radius, sin = drop/radius;
const gold = '#f2cd88', ivory = '#fff0c4';

function surface(three, parent, size) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new three.MeshBasicMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new three.Mesh(new three.PlaneGeometry(size, size*height/width), material);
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
      text(ctx,'低头看膝前控制台，指向按钮后捏合或按扳机',640,407,32,'#bfd8d9');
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
  let lastPaint='', speedMenu=false;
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
    if (x>=63 && x<=1217 && y>=105 && y<179) return 'seek';
    return targets().find(([,left,top,w])=>x>=left && x<=left+w && y>=top && y<=top+128)?.[0];
  }
  function paint(state, hover, aim) {
    const {playing,muted,rate,place,time,total,fraction} = state;
    const key=[place,time,playing,muted,rate,hover,speedMenu,aim].join('|');
    if (lastPaint===key) return;
    lastPaint=key;
    shell(ctx);
    text(ctx,place,92,80,43,gold,'left');
    text(ctx,time+'  /  '+total,1188,80,36,ivory,'right');
    box(ctx,68,135,1144,12,6,'#44555b');
    box(ctx,68,135,Math.max(1,1144*fraction),12,6,gold);
    const knob = 68+1144*fraction;
    box(ctx,knob-13,128,26,26,13,ivory);
    if (hover==='seek') box(ctx,aim-4,117,8,48,4,'#91f8fa');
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
  function pointer(frame,space,source) {
    if (!source?.targetRaySpace) return;
    return intersect(frame.getPose(source.targetRaySpace,space)?.transform);
  }
  return {
    update(frame,space,pose,state) {
      const head = pose.transform.matrix;
      // Keep the dashboard out of sight when looking straight down the track.
      const tilt = head[9];
      mesh.visible = tilt>.22;
      if (!mesh.visible) return;
      mesh.material.opacity = Math.min(1,(tilt-.22)*5);
      let point;
      for (const input of frame.session.inputSources) {
        point=pointer(frame,space,input);
        if (point) break;
      }
      point ??= intersect(pose.transform);
      const hover=hit(point);
      paint(state,hover,hover==='seek'?Math.round(point.x/12)*12:0);
    },
    select(event,space) {
      if (!mesh.visible) return;
      const {frame,inputSource}=event;
      const point=pointer(frame,space,inputSource) ?? intersect(frame.getViewerPose(space)?.transform);
      const id=hit(point);
      if (!id) return;
      if (id==='speed') {speedMenu=!speedMenu;return}
      speedMenu=false;
      if (id==='seek') actions.seek(Math.min(1,Math.max(0,(point.x-68)/1144)));
      else if (id.startsWith('rate')) actions.rate(actions.rates[Number(id.slice(4))]);
      else actions[id]();
    },
    dispose: panel.dispose,
  };
}
