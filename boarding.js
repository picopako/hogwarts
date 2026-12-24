import {cockpit,loadingScreen} from './cockpit.js';
import {ui,lang,sceneNames,englishNames} from './language.js';
import {tiers,modes,detectTier,gpuName,isMobile,readMode,saveMode,governor} from './quality.js';
// [passenger clock, display name, image time]. The source and the live ride
// use the same seconds so a viewer can switch without losing their place.
const chapters=[
 [0,'海格迎站',5.7],[18,'蒸汽特快',25],[37,'禁林飞车',45.5],[51,'八眼巨蛛',60.7],
 [62,'穿越蛛网',66.4],[84,'银鹿引路',96.5],[110,'湖畔村落',116],[123,'黑湖飞马',130],
 [147,'湖底来客',159],[168,'巨乌贼',180],[199,'地下港口',207],[249,'高架俯冲',272],
 [294,'霍格沃茨城堡',301],[313,'学院庭院',318],[339,'肖像长廊',350],[361,'移动楼梯',373],
 [395,'图书馆',404],[418,'城堡屋顶',431],[445,'悬烛大礼堂',455],[467,'魔药教室',475],
 [479,'蛇影地牢',491],[496,'密室',512],[520,'天文塔',542.8],[575,'高空速降',583],
 [595,'木廊桥',604],[613,'南瓜小屋',627],[663,'魁地奇球场',679],[689,'火龙追逐',707],
 [730,'林间飞驰',753.1],[782,'蜘蛛洞穴',815],[826,'巨蛛巢穴',839.5],[848,'夜游禁林',859],
 [874,'魔法迷宫',898],[907,'三强杯',912],[927,'月下湿地',960],[979,'飞车重逢',985],
 [1018,'打人柳',1040],[1046,'幽灵帆船',1049],[1065,'摄魂怪',1092],[1107,'霍格莫德村',1129],
 [1150,'魔法烟花',1160],[1171,'回到车站',1178]
];
// Search accepts the current language as well as Chinese and English names.
const plain=text=>text.normalize('NFD').replace(/[\u0300-\u036f’'\s]/g,'').toLowerCase();
const searchKeys=chapters.map(([,name],i)=>[name,englishNames[i],sceneNames?.[i]||''].map(plain).join('|'));
if(sceneNames)chapters.forEach((chapter,i)=>chapter[1]=sceneNames[i]);
const captions=[
 [3.6,'Hogsmeade Station'],[37.85,'The Forbidden Forest'],[122.9,'The Black Lake'],
 [202.7,'The Underground Harbour'],[296.4,'The Castle'],[342.25,'The Entrance Hall'],
 [362.5,'The Grand Staircase'],[398.3,'The Library'],[452.8,'The Great Hall'],
 [473.7,'The Dungeons'],[502.25,'The Chamber of Secrets'],[535.5,'The Astronomy Tower'],
 [594.4,'The Covered Bridge'],[614.1,'The Gamekeeper’s Hut'],[665.3,'The Quidditch Pitch'],
 [694.7,'The Dragon'],[791.8,'The Spiders’ Hollow'],[874.3,'The Maze'],[1033.1,'The Whomping Willow'],
 [1069.6,'The Dementors'],[1119.4,'Hogsmeade']
];

let ready=false,three;
function status(label){
  set('ready',label);
}
async function getRide(){
  if(three)return three;
  const tag=`${BUILD_VERSION}-${BUILD_HASH}`;
  const source=`./engine/BL5ICTOK.js?v=${tag}`;
  if(!window.DecompressionStream)return import(source);
  const r=await fetch(`./scenery.bin?v=${tag}`,{signal:AbortSignal.timeout(90000)});
  if(!r.ok)throw Error('Scenery '+r.status);
  let bytes=0;
  const meter=new TransformStream({transform(chunk,out){
    bytes+=chunk.byteLength;
    status(ui.loading+' · '+(bytes/1e6).toFixed(1)+' / '+(PACK_SIZE/1e6).toFixed(1)+' MB');
    out.enqueue(chunk);
  }});
  const stream=r.body.pipeThrough(meter).pipeThrough(new DecompressionStream('gzip'));
  const module=await new Response(stream,{headers:{'Content-Type':'text/javascript'}}).blob();
  status(ui.unpack);
  const url=URL.createObjectURL(module);
  try{return await import(url)}finally{URL.revokeObjectURL(url)}
}

const $=id=>document.getElementById(id),stage=$('stage'),score=$('score'),panel=$('panel');
if($('buildVersion'))$('buildVersion').textContent=`${BUILD_VERSION} · ${BUILD_HASH}`;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const stamp=v=>[Math.floor(v/60),Math.floor(v)%60].map(n=>String(n).padStart(2,'0')).join(':');
const icon=(id,name,title)=>{$(id).querySelector('use').setAttribute('href','#'+name);if(title)$(id).title=title};
const set=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
const still=n=>'scenes/'+n+'.jpg';
// Translate the page before anything reads its labels.
for(const el of document.querySelectorAll('[data-t]'))el.textContent=ui[el.dataset.t];
for(const el of document.querySelectorAll('[data-tip]'))el.title=ui[el.dataset.tip]+(el.dataset.key?' ('+el.dataset.key+')':'');
$('scrub').setAttribute('aria-label',ui.progress);$('touch').setAttribute('aria-label',ui.view);
$('speeds').setAttribute('aria-label',ui.playSpeed);
$('search').placeholder=ui.search;$('search').setAttribute('aria-label',ui.search);
document.title=ui.title;
const memory={
 get(name){try{return JSON.parse(localStorage.getItem('hogwarts.'+name))}catch{return null}},
 set(name,value){try{localStorage.setItem('hogwarts.'+name,JSON.stringify(value))}catch{}},
};
const label=$('signpost');
const captionAt=(t)=>{
 const i=captions.findLastIndex(([start])=>start<=t);
 if(i<0||t-captions[i][0]>4.72){label.style.opacity=0;return}
 const dt=t-captions[i][0];
 set('signpost',captions[i][1]);
 label.style.opacity=clamp(Math.min(dt/.58,(4.72-dt)/.7),0,1);
};
let mode='home',engine,playing=false,muted=false,t=0,rate=1,lastFrame=0;
let request=0,hideTimer,msgTimer,dirty=false,zoomX=0,zoomY=0,drag=null,resume=false;
const rates=[.5,.75,1,1.25,1.5,2,3,4];
let opening=false,scrubbing=false,preparing=true;
let xrRide;
let qualityMode=readMode(),autoTier='smooth';
const pacer=governor();
const tierName=()=>qualityMode==='auto'?autoTier:qualityMode;
const quality=()=>tiers[tierName()];
// Window mode gives up pixels first, then the soft contact shadows.
function paceWindow(){
 const {pixels}=quality();
 pacer.start(60,[
   ()=>engine.setQuality({pixels:pixels*.7}),
   ()=>engine.setQuality({contact:0}),
   ()=>engine.setQuality({pixels:pixels*.45}),
 ]);
}
function chooseQuality(mode){
 qualityMode=mode;saveMode(mode);
 if(engine&&!xrRide){engine.setQuality(quality());paceWindow();dirty=true}
 showQuality();
}
function showQuality(){
 for(const button of $('quality').children){
   button.setAttribute('aria-pressed',String(button.dataset.mode===qualityMode));
   if(button.dataset.mode==='auto')button.textContent=ui.auto+(ready?' · '+ui[autoTier]:'');
 }
}
// Entering a chapter uploads its geometry. That hitch is not sustained load.
let lastChapter=-1;
function newScene(){const i=chapter(),changed=i!==lastChapter;lastChapter=i;return changed}
function duration(){return engine?.route.duration||1199.867}
function chapter(){return Math.max(0,chapters.findLastIndex(s=>s[0]<=t))}
function message(s,delay=1700){clearTimeout(msgTimer);set('notice',s);$('notice').classList.add('show');msgTimer=setTimeout(()=>$('notice').classList.remove('show'),delay)}
function waiting(s=''){if(!s||mode!=='world')$('loading').classList.remove('boarding');$('loading').hidden=!s;$('loading').querySelector('span').textContent=s}
function reveal(){
 clearTimeout(hideTimer);stage.classList.remove('hiddenUI');
 if(playing&&!drag&&!scrubbing&&speedMenu.hidden&&!panel.open)hideTimer=setTimeout(()=>{if(playing&&!panel.open&&!scrubbing&&!drag)stage.classList.add('hiddenUI')},3400);
}
function resetHead(){zoomX=zoomY=0;drag=null;dirty=true}
function home(){
 if(xrRide){xrRide.session?.end().catch(console.error);return}
 hideSpeeds();scrubbing=false;tip.hidden=true;
 if(mode==='world'&&t>0)savePlace();
 request++;opening=false;playing=false;score.pause();stage.dataset.view=mode='home';waiting();resetHead();reveal();t=0;
 $('notice').classList.remove('show');showContinue();
}
function showControls(){
 if(mode==='home')return;
 const total=duration();
 const sec=clamp(t,0,total);
 set('time',clockLabel(sec));set('place',chapters[chapter()][1]);set('total',stamp(Math.round(total)));
 const slider=$('scrub');slider.max=total;
 if(!scrubbing)slider.value=sec;
 const hint=clockLabel(sec)+' · '+atTime(sec);if(slider.getAttribute('aria-valuetext')!==hint)slider.setAttribute('aria-valuetext',hint);
 slider.style.setProperty('--t',100*sec/total+'%');
}
function controls(){
 set('mode','REALTIME 3D');
 $('marks').innerHTML=chapters.slice(1).map(([s])=>'<i style="left:'+100*s/duration()+'%"></i>').join('');
 showControls();
}
// The ride clock owns time. The host can serve audio as a non-seekable 200.
// A single local blob avoids server-side Range requests on every jump.
let audioFetch, audioReady=false, lastSync=-Infinity, startAudioPending=false;
const scrub=$('scrub'),speedMenu=$('speeds'),pace=$('pace'),tip=$('timelineTip');
const atTime=x=>chapters[Math.max(0,chapters.findLastIndex(c=>x>=c[0]))][1];
const clockLabel=x=>x>=duration()-.005?'20:00':stamp(x);
function prepareTrack(){
 if(audioFetch)return audioFetch;
 const opus=!!score.canPlayType('audio/webm; codecs=opus');
 audioFetch=fetch(opus?'./journey.webm':'./journey.m4a',{signal:AbortSignal.timeout(90000)}).then(r=>{
   if(!r.ok)throw Error('audio');
   return r.blob();
 }).then(blob=>{
   score.src=URL.createObjectURL(blob.slice(0,blob.size,opus?'audio/webm':'audio/mp4'));
   score.load();
 }).catch(()=>{audioFetch=null;if(playing&&!muted)message(ui.noSound)});
 return audioFetch;
}
function cueAudio(){
 if(!audioReady)return;
 try{
   score.playbackRate=rate;
   if(Math.abs(score.currentTime-t)>.014)score.currentTime=Math.min(t,score.duration||duration());
   lastSync=performance.now();
 }catch{}
}
function followAudio(){
 if(!playing||mode!=='world'||opening||scrubbing||muted)return;
 if(!audioReady){prepareTrack();return}
 if(!score.paused||startAudioPending)return;
 cueAudio();startAudioPending=true;
 let interrupted=false;
 score.play().catch(e=>{
   interrupted=e.name==='AbortError';
   if(!playing||muted||e.name==='AbortError')return;
   if(e.name==='NotAllowedError'){sound();message(ui.tapSound)}
   else message(ui.soundFailed);
 }).finally(()=>{
    startAudioPending=false;
    if(interrupted&&playing&&!muted&&!scrubbing&&score.paused)requestAnimationFrame(followAudio);
    if(playing&&!muted&&!scrubbing&&!score.paused&&Math.abs(score.currentTime-t)>.20*rate)cueAudio();
 });
}
score.addEventListener('loadedmetadata',()=>{audioReady=true;cueAudio();followAudio()});


function go(x){
 if(mode!=='world'||opening)return;
 t=clamp(x,0,duration());
 resetHead();lastFrame=performance.now();
 if(!scrubbing){
   if(t>=duration()){pause();message(ui.arrived,2800)}
   cueAudio();followAudio();
 }
 showControls();reveal();
}
function skip(seconds){
 if(mode!=='world'||opening)return;
 hideSpeeds();finishScrub();
 const start=t;go(start+seconds);
 const sign=seconds<0?'−':'+';
 if(t<duration())message(t===0?ui.atStart:sign+Math.round(Math.abs(t-start))+' '+ui.seconds+'　'+clockLabel(t),950);
}
function sound(){
 muted=!muted;score.muted=muted;
 icon('sound',muted?'mute':'vol',(muted?ui.unmute:ui.mute)+' (M)');
 $('sound').setAttribute('aria-label',$('sound').title);
 if(muted)score.pause();
 else if(playing){cueAudio();followAudio()}
}
function hideSpeeds(){
 speedMenu.hidden=true;pace.setAttribute('aria-expanded','false');
}
function toggleSpeeds(){
 if(opening||mode!=='world')return;
 if(!speedMenu.hidden)hideSpeeds();
 else {
   clearTimeout(msgTimer);$('notice').classList.remove('show');tip.hidden=true;
   speedMenu.hidden=false;pace.setAttribute('aria-expanded','true');
   speedMenu.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
 }
 reveal();
}
function setSpeed(r){
 rate=r;lastFrame=performance.now();
 if(audioReady)score.playbackRate=rate;
 set('rateText',rate+'×');
 pace.setAttribute('aria-label',ui.playSpeed+' '+rate+'×');
 for(const button of speedMenu.children)button.setAttribute('aria-pressed',String(+button.dataset.rate===rate));
 reveal();
}
function chooseRate(r){
 const focused=speedMenu.contains(document.activeElement);
 hideSpeeds();setSpeed(r);
 if(focused)pace.focus({preventScroll:true});
 message(ui.playSpeed+'　'+rate+'×',950);
}
function changeSpeed(dir){chooseRate(rates[clamp(rates.indexOf(rate)+dir,0,rates.length-1)])}
for(const mode of modes){
 const button=document.createElement('button');button.type='button';
 button.dataset.mode=mode;button.textContent=ui[mode];
 button.onclick=()=>chooseQuality(mode);
 $('quality').append(button);
}
set('qualityLabel',ui.quality);$('quality').setAttribute('aria-label',ui.quality);
for(const r of rates){
 const button=document.createElement('button');button.type='button';
 button.dataset.rate=r;button.textContent=r+'×';
 button.onclick=()=>chooseRate(r);
 speedMenu.append(button);
}
function playState(running){
 icon('toggle',running?'pause':'play',(running?ui.pause:ui.resume)+' ('+ui.space+')');
 $('toggle').setAttribute('aria-label',$('toggle').title);
}
function pause(){
 if(playing)savePlace();
 playing=false;score.pause();showControls();playState(false);reveal();
}
function play(){
 if(mode!=='world'||opening)return;
 if(t>=duration()-.005)go(0);
 playing=true;lastFrame=performance.now();playState(true);
 followAudio();reveal();
}
function toggle(){if(!opening&&!scrubbing)(playing?pause:play)()}
function showTip(x){
 const value=clamp(x,0,duration());
 tip.textContent=clockLabel(value)+'　'+atTime(value);
 tip.hidden=false;
 const half=tip.offsetWidth/2,range=scrub.clientWidth;
 const pos=7+(range-14)*value/duration();
 tip.style.left=clamp(pos,half,Math.max(half,range-half))+'px';
}
function beginScrub(){
 if(mode!=='world'||opening)return;
 clearTimeout(msgTimer);$('notice').classList.remove('show');
 hideSpeeds();scrubbing=true;
 score.pause();showTip(t);reveal();
}
function finishScrub(){
 if(!scrubbing)return;
 scrubbing=false;tip.hidden=true;
 go(+scrub.value);
}
scrub.addEventListener('pointerdown',beginScrub);
scrub.addEventListener('input',()=>{
 go(+scrub.value);
 if(scrubbing)showTip(t);
});
scrub.addEventListener('change',finishScrub);
scrub.addEventListener('pointermove',e=>{
 if(!scrubbing&&e.pointerType==='mouse'&&speedMenu.hidden){
   const box=scrub.getBoundingClientRect();
   showTip((e.clientX-box.left-7)/Math.max(1,box.width-14)*duration());
 }
});
scrub.addEventListener('pointerleave',()=>{if(!scrubbing)tip.hidden=true});
window.addEventListener('pointerup',finishScrub);
window.addEventListener('pointercancel',finishScrub);
window.addEventListener('blur',finishScrub);
$('back10').onclick=()=>skip(-10);
$('forward10').onclick=()=>skip(10);
pace.onclick=toggleSpeeds;
window.addEventListener('pointerdown',e=>{
 if(!speedMenu.hidden&&!$('speedControl').contains(e.target)){
    hideSpeeds();reveal();
 }
},true);
$('speedControl').addEventListener('focusout',e=>{
 if(!speedMenu.hidden&&!$('speedControl').contains(e.relatedTarget)){
    hideSpeeds();reveal();
 }
});

let entryTime=0;
function readEntry(){
  const stampText=new URLSearchParams(location.hash.slice(1)).get('t');
  entryTime=stampText&&Number.isFinite(Number(stampText))?clamp(Number(stampText),0,1199.5):0;
  {
     if(!ready)return;
     const label=entryTime?ui.from.replace('%',stamp(entryTime)):ui.start;
     set('launchText',label);
     $('launch').setAttribute('aria-label',label);
  }
}
{readEntry();window.addEventListener('hashchange',readEntry)}
async function startWindow(pos=0){
 if(!ready||opening||xrRide)return;
 const serial=++request;
 pause();resetHead();mode='world';stage.dataset.view=mode;t=pos;
 $('notice').classList.remove('show');setSpeed(1);controls();reveal();
 if(mode==='world'){
   opening=true;waiting(ui.loading);
   prepareTrack();
   if(audioReady&&!muted){cueAudio();score.play().catch(()=>{});score.pause()}
   try{
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     if(serial!==request)return;
     paceWindow();engine.resize();engine.draw(pos,0,0,rate);captionAt(pos);
     await new Promise(resolve=>requestAnimationFrame(resolve));
     if(serial!==request)return;
     controls();opening=false;waiting();go(pos);
     play();
   }catch(e){
     console.error(e);home();
     message(e instanceof TypeError&&/import|fetch|module|network/i.test(e.message)?ui.sceneFailed:ui.needWebGL,5500);
   }
 }
}
// Two seconds of riding marks a scene as visited. The position is kept so a
// twenty minute journey can be finished later. Both stay in this browser.
const saved=memory.get('visited');
const visited=new Set(Array.isArray(saved)?saved.filter(i=>chapters[i]):[]);
let sceneTime=0,sceneIndex=-1,lastSave=0;
function remember(now,elapsed){
 const i=chapter();
 if(i!==sceneIndex){sceneIndex=i;sceneTime=0}
 sceneTime+=elapsed;
 if(sceneTime>2&&!visited.has(i)){visited.add(i);memory.set('visited',[...visited])}
 if(now-lastSave>5000){lastSave=now;savePlace()}
}
function savePlace(){memory.set('place',t>20&&t<duration()-20?Math.floor(t):0)}
function showContinue(){
 const place=Number(memory.get('place'))||0;
 $('continue').hidden=!ready||place<=0||place>=duration();
 $('continue').querySelector('span').textContent=ui.resumeAt.replace('%',stamp(place));
 $('continue').onclick=()=>start(place);
}
function advance(now,elapsed){
 if(!playing||scrubbing)return;
 remember(now,elapsed);
 t=Math.min(duration(),t+Math.min(elapsed,.25)*rate);
 if(audioReady&&!muted&&!score.paused&&!score.seeking&&now-lastSync>1200&&
    Math.abs(score.currentTime-t)>.235*rate)cueAudio();
 if(t>=duration()){t=duration();pause();message(ui.arrived,3600)}
 dirty=true;
}
function tick(now){
 requestAnimationFrame(tick);
 if(xrRide)return;
 const elapsed=Math.max(0,(now-lastFrame)*.001);lastFrame=now;
 if(mode==='home'){dust(now);return}
 if(opening)return;
 if(mode==='world'&&engine){
   pacer.sample(elapsed*1000,!playing||preparing||scrubbing||newScene());
   advance(now,elapsed);
   if(!drag&&(zoomX||zoomY)){
     const k=Math.exp(-elapsed*5.4);
     zoomX*=k;zoomY*=k;
     if(Math.abs(zoomX)+Math.abs(zoomY)<.0006)zoomX=zoomY=0;dirty=true;
   }
   if(dirty){
     const v=engine.draw(t,zoomX,zoomY,rate);captionAt(t);
     set('speedometer',Math.round(v*3.6)+' km/h');dirty=false;
     if(playing&&preparing&&elapsed<.037)preparing=engine.prepare();
   }
 }
 if(!stage.classList.contains('hiddenUI'))showControls();
}

const enterXR=$('enterXR');
let vrSupported=false;
const checkXR=navigator.xr?.isSessionSupported('immersive-vr').then(supported=>{
  vrSupported=supported;
  enterXR.hidden=$('windowRide').hidden=!supported;
  if(supported)$('launch').title=ui.immersive;
}).catch(()=>{});

function start(pos=0){
  if(!ready){location.hash='t='+pos;return}
  if(opening||xrRide)return;
  if(vrSupported)return startXR(pos);
  return startWindow(pos);
}

enterXR.onclick=()=>xrRide?.cancel ? xrRide.cancel() : startXR(t);
$('windowRide').onclick=async()=>{
  if(xrRide?.cancel)await xrRide.cancel();
  if(!xrRide)startWindow(entryTime);
};

async function startXR(pos){
  if(opening||xrRide||scrubbing)return;
  const fromHome=mode==='home';
  const wasPlaying=playing;
  const ride=xrRide={session:null};
  let renderer,loader,dashboard;
  let centered=false,started=false;
  let reminder;
  function pendingUI(pending){
    clearTimeout(reminder);
    if(fromHome){
      if(pending){
        set('launchText',ui.cancel);
        $('launch').setAttribute('aria-label',ui.cancel);
      }else readEntry();
      status(pending?ui.opening:ui.ready);
    }else{
      set('enterXR',pending?ui.cancel:ui.immersive);
      if(pending)message(ui.opening);
    }
    if(pending)reminder=setTimeout(()=>{
      if(fromHome)status(ui.confirm);
      else message(ui.confirm,8000);
    },1800);
  }
  // A browser permission prompt can outlive the page's start attempt.
  // Ignore that attempt on return, and close only its own late session.
  ride.cancel=async()=>{
    if(xrRide!==ride||centered)return;
    ride.cancelled=true;
    if(ride.session)await ride.session.end().catch(()=>{});
    restore();
    if(wasPlaying)play();
  };
  let oldToneMapping;
  const oldRate=rate;
  // These are the first visible poses for the flying herd, harbour and lake
  // effects. Their materials and geometry otherwise upload in the middle of a bend.
  const warmup=engine.stereoReady ? [] : [
    ...(pos<190 ? [116,120.2,120.5,123.5,128,165.5,175.3] : []),
    ...(pos<520 ? [503.5] : []),
  ];
  const warmCount=warmup.length;

  function restore(){
    if(xrRide!==ride)return;
    xrRide=null;
    loader?.dispose();
    dashboard?.dispose();
    if(renderer){
      renderer.setAnimationLoop(null);
      renderer.xr.enabled=false;
      renderer.toneMapping=oldToneMapping;
    }
    stage.hidden=false;
    document.documentElement.removeAttribute('data-immersive');
    pendingUI(false);
    opening=false;
    waiting();
    engine?.setXRSeat(false);
    engine?.setQuality(quality());
    if(!started&&fromHome){home();return}
    engine.resize();
    pause();setSpeed(oldRate);resetHead();
    if(started)message(ui.paused);
  }

  async function failed(error){
    if(xrRide!==ride)return;
    console.error(error);
    if(ride.session)await ride.session.end().catch(()=>{});
    restore();
    if(wasPlaying)play();
    message(ui.xrError,4500);
  }

  try{
    // Request the session while the click still carries user activation.
    const sessionRequest=navigator.xr.requestSession('immersive-vr',{optionalFeatures:['hand-tracking']});
    pendingUI(true);
    pause();hideSpeeds();resetHead();
    opening=true;
    prepareTrack();
    const session=await sessionRequest;
    if(xrRide!==ride||ride.cancelled){await session.end().catch(()=>{});return}
    ride.session=session;
    session.addEventListener('end',()=>queueMicrotask(restore),{once:true});
    session.addEventListener('visibilitychange',()=>{
      if(xrRide===ride&&session.visibilityState!=='visible'){dashboard?.cancel();pause()}
    });
    if(session.updateTargetFrameRate && session.supportedFrameRates?.includes(90) && session.frameRate!==90){
      session.updateTargetFrameRate(90).then(()=>pacer.rate(session.frameRate||90)).catch(console.warn);
    }
    renderer=engine.renderer;
    oldToneMapping=renderer.toneMapping;
    const xr=renderer.xr;
    xr.setReferenceSpaceType('local');
    const tier=quality();
    engine.setQuality(tier);
    xr.setFramebufferScaleFactor(tier.scale);
    xr.enabled=true;
    await xr.setSession(session);
    if(xrRide!==ride||ride.cancelled)return;
    xr.setFoveation(tier.foveation);
    const slowDown=()=>session.updateTargetFrameRate(72).then(()=>pacer.rate(72)).catch(console.warn);
    pacer.start(session.frameRate||90,[
      ...(tier.foveation<1?[()=>xr.setFoveation(1)]:[]),
      ()=>engine.setQuality({cadence:2}),
      ...(session.supportedFrameRates?.includes(72)?[slowDown]:[]),
    ]);
    renderer.toneMapping=three.headsetToneMapping;
    if(warmup.length)loader=loadingScreen(three);
    const actions={
      rates, rate:chooseRate, toggle, sound,
      slower:()=>changeSpeed(-1), faster:()=>changeSpeed(1),
      back:()=>skip(-10),forward:()=>skip(10),
      previous:()=>go(chapters[Math.max(0,chapter()-1)][0]),
      next:()=>go(chapters[Math.min(chapter()+1,chapters.length-1)][0]),
      restart:()=>{go(0);play()},
      seek:fraction=>go(duration()*fraction),
      exit:()=>session.end().catch(console.error),
    };
    function render(now,frame){
      if(!frame||xrRide!==ride||ride.cancelled||session.visibilityState!=='visible')return;
      const space=xr.getReferenceSpace();
      const pose=frame.getViewerPose(space);
      if(!pose){dashboard?.cancel();if(playing)pause();return}
      if(!centered){
        // Keep the start controls reachable until the headset supplies a pose.
        // Hide the entire page before drawing the first immersive frame.
        ride.cancel=null;
        pendingUI(false);
        stage.hidden=true;
        document.documentElement.setAttribute('data-immersive','');
        const {position,orientation:{x,y,z,w}}=pose.transform;
        const yaw=Math.atan2(2*(w*y+x*z),1-2*(x*x+y*y));
        xr.setReferenceSpace(space.getOffsetReferenceSpace(new XRRigidTransform(
          {x:position.x,y:position.y,z:position.z},
          {x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},
        )));
        centered=true;
        loader?.draw(renderer,94,ui.warm);
        return;
      }
      if(!started){
        if(engine.camera.parent!==engine.xrSeat)engine.setXRSeat(true);
        if(warmup.length){
          // Draw into the real XR target so shadow, reflection and stereo variants
          // match gameplay. The loading scene clears it before the frame is submitted.
          engine.draw(warmup.shift(),0,0,1);
          loader.draw(renderer,94+Math.round(5*(1-warmup.length/warmCount)),ui.warm);
          if(!warmup.length)engine.stereoReady=true;
          return;
        }
        loader?.dispose();loader=null;
        dashboard=cockpit(three,engine.xrSeat,actions);
        renderer.compile(engine.xrSeat,engine.camera,engine.world);
        stage.dataset.view=mode='world';
        opening=false;
        controls();go(pos);play();
        started=true;
        lastFrame=now;
      }
      // A slow frame should not catapult the seat forward on recovery.
      pacer.sample(now-lastFrame,!playing||newScene());
      advance(now,Math.min(.055,Math.max(0,(now-lastFrame)*.001)));
      lastFrame=now;
      dashboard.update(frame,space,pose,{
        playing,muted,rate,place:chapters[chapter()][1],time:clockLabel(t),duration:duration(),
        total:clockLabel(duration()),fraction:t/duration(),
      });
      // A paused train still follows the headset, without recomputing the world.
      if(!playing && t===engine.time)renderer.render(engine.world,engine.camera);
      else {
        engine.draw(t,0,0,rate);
        if(playing)engine.stageBuffers?.(t);
      }
    }
    renderer.setAnimationLoop((now,frame)=>{
      try{render(now,frame)}
      catch(error){renderer.setAnimationLoop(null);void failed(error)}
    });
  }catch(error){await failed(error)}
}
function panelContent(){
 $('destinations').scrollTop=0;
 $('destinations').replaceChildren(...chapters.map(([s,name,n],i)=>{
    const button=document.createElement('button'),img=document.createElement('img');
    button.dataset.second=s;button.className='stop'+(mode==='world'&&i===chapter()?' now':'')+(visited.has(i)?' seen':'');
    img.decoding='async';img.loading='lazy';img.src=still(n);img.alt='';button.append(img);
    const label=document.createElement('span');label.textContent=name;
    const time=document.createElement('small');time.textContent=stamp(s);label.append(time);button.append(label);
    if(visited.has(i))button.setAttribute('aria-label',name+' '+stamp(s)+' · '+ui.seen);
    button.onclick=()=>{resume=false;panel.close();if(mode==='world'){go(s);play()}else start(s)};
    return button;
 }));
 set('visited',ui.visited.replace('%',visited.size));
 $('search').value='';filterScenes();
}
function filterScenes(){
 const text=plain($('search').value);
 let found=0;
 [...$('destinations').children].forEach((button,i)=>{
   button.hidden=!searchKeys[i].includes(text);
   if(!button.hidden)found++;
 });
 $('noMatch').hidden=found>0;set('noMatch',ui.noMatch);
}
$('search').addEventListener('input',()=>{filterScenes();$('destinations').scrollTop=0});
$('search').addEventListener('keydown',e=>{
 if(e.key!=='Enter'||e.isComposing||!$('search').value.trim())return;
 e.preventDefault();$('destinations').querySelector('.stop:not([hidden])')?.click();
});
function showPanel(help){
 if(opening)return;
 hideSpeeds();finishScrub();resume=playing;if(playing)pause();
 panel.classList.toggle('help',help);set('kicker',help?'RIDE GUIDE':'ROUTE SELECT');
 set('panelTitle',help?ui.help:ui.choose);
 $('routePanel').hidden=help;$('info').hidden=!help;
 if(!help)panelContent();
 panel.showModal();panel.scrollTop=0;
 if(!help){
   const current=$('destinations').querySelector('.now');
   if(current)current.scrollIntoView({block:'center'});else $('destinations').scrollTop=0;
   // A phone would cover the scenes with its keyboard.
   if(matchMedia('(hover:hover) and (pointer:fine)').matches)$('search').focus({preventScroll:true});
 }
}
panel.onclose=()=>{if(resume&&mode!=='home')play();resume=false;reveal()};
panel.onclick=e=>{if(e.target===panel){const b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};
$('close').onclick=()=>panel.close();
$('launch').onclick=()=>xrRide?.cancel ? xrRide.cancel() : start(entryTime);
$('guide').onclick=()=>showPanel(true);$('homeBtn').onclick=home;
document.querySelectorAll('.openMap').forEach(b=>b.onclick=()=>showPanel(false));
$('sound').onclick=sound;$('toggle').onclick=toggle;$('again').onclick=()=>{go(0);play()};
async function fullscreen(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(stage.requestFullscreen)await stage.requestFullscreen();
  else if(stage.webkitRequestFullscreen)stage.webkitRequestFullscreen();
  else message(ui.noFullscreen);
 }catch{message(ui.noFullscreen)}
}
$('screen').onclick=fullscreen;
// Save the current view without the interface. Draw and read in one task,
// because the browser may clear the canvas afterwards.
function photo(){
 if(mode!=='world'||opening||xrRide)return;
 try{
   engine.draw(t,zoomX,zoomY,rate);
   $('game').toBlob(blob=>{
     if(!blob){message(ui.photoFailed);return}
     const link=document.createElement('a');
     link.href=URL.createObjectURL(blob);
     link.download='hogwarts-'+stamp(t).replace(':','-')+'.png';
     link.click();
     setTimeout(()=>URL.revokeObjectURL(link.href),10000);
     message(ui.photoSaved);
   },'image/png');
 }catch(error){console.error(error);message(ui.photoFailed)}
}
$('photo').onclick=photo;
function changeScene(step){
 const i=clamp(chapter()+step,0,chapters.length-1);
 hideSpeeds();finishScrub();go(chapters[i][0]);message(chapters[i][1],950);
}
document.addEventListener('fullscreenchange',()=>{const f=!!document.fullscreenElement;icon('screen',f?'small':'full',(f?ui.windowed:ui.fullscreen)+' (F)');$('screen').setAttribute('aria-label',$('screen').title)});
const touch=$('touch');
touch.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0||opening)return;
 drag={x:e.clientX,y:e.clientY,ox:zoomX,oy:zoomY,moved:false};touch.setPointerCapture(e.pointerId);reveal();
};
touch.onpointermove=e=>{
 if(!drag||!e.isPrimary)return;
 const x=e.clientX-drag.x,y=e.clientY-drag.y;
 if(Math.hypot(x,y)>5)drag.moved=true;
 if(mode==='world'){
   zoomX=clamp(drag.ox-x*3.3/innerWidth,-1.49,1.49);
   zoomY=clamp(drag.oy-y*1.8/innerHeight,-.49,.87);dirty=true;
 }
};
touch.onpointerup=e=>{
 if(!e.isPrimary)return;
 if(drag&&!drag.moved)toggle();drag=null;reveal();
};
touch.onpointercancel=()=>{drag=null;reveal()};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!xrRide){hideSpeeds();finishScrub();if(playing)pause()}});
window.addEventListener('resize',()=>{if(engine&&!xrRide){engine.resize();dirty=true}resizeDust()});
window.addEventListener('keydown',e=>{
 if(xrRide){
   if(e.key==='Escape'&&xrRide.cancel){e.preventDefault();xrRide.cancel()}
   return;
 }
 if(panel.open||e.metaKey||e.ctrlKey||e.altKey)return;
 const k=e.key.toLowerCase();
 if(!speedMenu.hidden){
   if(k==='escape'){e.preventDefault();hideSpeeds();pace.focus({preventScroll:true});reveal();return}
   if((k===' '||k==='enter')&&e.target.tagName==='BUTTON')return;
 }
 if(k===' '&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
 if(k==='enter'&&e.target.tagName==='BUTTON')return;
 if(e.repeat&&[' ','f','m','r','c','p','[',']','?'].includes(k))return;
 if(k==='f')fullscreen();
 else if(k==='m')sound();
 else if(k==='c')showPanel(false);
 else if(k==='?'||k==='h')showPanel(true);
 else if(k==='escape'&&mode!=='home')home();
 else if(mode==='home'){if(k===' '||k==='enter')start(entryTime);else return}
 else if(opening)return;
 else if(k===' '||k==='k')toggle();
 else if(k==='r'){go(0);play()}
 else if(k==='arrowright'||k==='arrowleft')skip((k==='arrowright'?1:-1)*(e.shiftKey?60:10));
 else if(k==='p')photo();
 else if(k==='['||k===']')changeScene(k===']'?1:-1);
 else if(k==='home')go(0);
 else if(k==='end')go(duration());
 else if(k==='arrowup'||k==='arrowdown')changeSpeed(k==='arrowup'?1:-1);
 else return;
 e.preventDefault();
});
playState(false);
document.querySelectorAll('button[title]').forEach(b=>b.setAttribute('aria-label',b.title));
const particles=$('dust'),ctx=particles.getContext('2d'),poster=document.querySelector('.panorama');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const motes=Array.from({length:128},()=>[Math.random(),Math.random(),Math.random(),Math.random()*7]);
let lastDust=0;
function resizeDust(){particles.width=innerWidth;particles.height=innerHeight}
function dust(now){
 if(reduced||now-lastDust<32)return;
 lastDust=now;
 const w=particles.width,h=particles.height,s=now*.001;
 ctx.clearRect(0,0,w,h);ctx.globalCompositeOperation='lighter';
 for(const [a,b,c,d] of motes){
   const x=a*w+23*Math.sin(s*.31+d)+7*Math.sin(s*.74+d),y=((b+10-s*(.007+c*.008))%1)*h;
   const r=.45+c*c*1.4;ctx.globalAlpha=.12+.54*Math.pow(Math.sin(s*(c*.7+.33)+d),2);
   ctx.fillStyle='#ffca6c';ctx.shadowBlur=8;ctx.shadowColor='#ffac45';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
   if(c>.89){ctx.globalAlpha*=.52;ctx.fillStyle='#ffe6a0';ctx.fillRect(x-.4,y-4*r,.8,r*8);ctx.fillRect(x-r*3,y-.4,r*6,.8)}
 }
}
window.addEventListener('pointermove',e=>{
 if(xrRide)return;
 if(mode!=='home')reveal();
 else if(!reduced&&!panel.open&&e.pointerType==='mouse')poster.style.transform='translate('+((.5-e.clientX/innerWidth)*1.45)+'%, '+((.5-e.clientY/innerHeight)*1.6)+'%)';
});
stage.addEventListener('focusin',reveal);
resizeDust();requestAnimationFrame(tick);

async function board(){
  set('launchText',ui.loading+'…');
  set('windowRide',ui.window);
  set('enterXR',ui.immersive);
  document.documentElement.lang=lang;
  $('pace').querySelector('span').textContent=ui.speed;
  $('back10').textContent='−10 '+ui.seconds;
  $('forward10').textContent='+10 '+ui.seconds;
  document.querySelector('.openMap.plain span').textContent=ui.route;
  document.querySelector('.routeBtn').lastChild.textContent=ui.choose;
  status(ui.loading);
  try{
    const track=prepareTrack();
    [three]=await Promise.all([getRide(),checkXR]);
    // PICO's desktop-mode browser can hide the word Android, so trust WebXR too.
    const mobile=isMobile();
    autoTier=detectTier({userAgent:navigator.userAgent,headset:vrSupported,mobile,gpu:gpuName});
    const steps=three.worldSteps($('game'),false,undefined,vrSupported,quality());
    while(true){
      const step=steps.next();
      if(step.done){engine=step.value;break}
      status((lang==='zh'?step.value[1]:ui.build)+' · '+step.value[0]+'%');
      await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
    }
    // Prepare the same tone-mapped programs as the headset. Doing this with
    // the desktop post-processing target would compile different shader variants.
    if(vrSupported){
      status(ui.shaders);
      await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      const {renderer,world,camera}=engine;
      const oldTone=renderer.toneMapping;
      try{
        renderer.toneMapping=three.headsetToneMapping;
        await renderer.compileAsync(world,camera);
        // Compiling a program does not upload its image data. Stage the large
        // maps in small batches before the first frame that samples them.
        const maps=new Set();
        world.traverse(obj=>{
          const map=obj.material?.map;
          if(map&&!map.isRenderTargetTexture&&map.image?.width*map.image?.height>=256*256)maps.add(map);
        });
        let batch=0;
        for(const map of maps){
          renderer.initTexture(map);
          batch+=map.image.width*map.image.height;
          if(batch>=4*1024*1024){
            await new Promise(resolve=>requestAnimationFrame(resolve));
            batch=0;
          }
        }
      }finally{renderer.toneMapping=oldTone}
    }
    // The headset can create stereo render targets only after the user starts VR.
    // Keep audio optional so an unavailable soundtrack never blocks the ride.
    await Promise.race([track,new Promise(resolve=>setTimeout(resolve,1200))]);
    ready=true;
    showQuality();showContinue();
    readEntry();
    status(ui.ready);
    $('launch').disabled=$('windowRide').disabled=false;
  }catch(error){
    console.error(error);
    status(ui.failed);
    set('launchText',ui.retry);
    $('launch').setAttribute('aria-label',ui.retry);
    $('launch').disabled=false;
    $('launch').onclick=()=>location.reload();
  }
}
board();
