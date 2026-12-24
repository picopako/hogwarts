// Rendering tiers. Headsets are placed by chip generation, not by taste:
//   smooth    PICO 4 / 4 Pro / Neo 3 and anything unrecognised (XR2 Gen 1)
//   balanced  PICO 4 Ultra and other Adreno 7xx headsets (XR2 Gen 2)
//   high      PICO Space Pro, and desktop GPUs
// Headsets: `smooth` is the setting every headset used before tiers existed.
// Window mode: `balanced` is that earlier setting, and phones stay on it.
export const tiers={
  smooth:{scale:.76,foveation:1,sunMapXR:1536,cadence:1,
    pixels:13e5,ratio:1.25,sunMap:2048,contact:3},
  balanced:{scale:.88,foveation:.7,sunMapXR:1536,cadence:1,
    pixels:218e4,ratio:1.65,sunMap:3072,contact:2},
  high:{scale:1,foveation:.5,sunMapXR:2048,cadence:1,
    pixels:32e5,ratio:2,sunMap:3072,contact:2},
};
export const modes=['auto',...Object.keys(tiers)];
const key='hogwarts.quality';

// Model names come first. A headset released after this list was written is
// placed by its GPU, and anything still unknown gets the cheapest tier.
export function detectTier({userAgent='',headset=false,mobile=false,gpu=()=>''}){
  if(!headset)return mobile?'balanced':'high';
  if(/PICO\s*Space\s*Pro/i.test(userAgent))return 'high';
  if(/PICO\s*4\s*Ultra|Quest\s*3/i.test(userAgent))return 'balanced';
  if(/PICO\s*(4|Neo|G3)|Quest\s*(2|Pro)/i.test(userAgent))return 'smooth';
  if(!mobile)return 'high'; // A PC headset, driven by a desktop GPU.
  const adreno=Number(/Adreno\D*(\d{3})/i.exec(gpu()||'')?.[1]||0);
  return adreno>=800?'high':adreno>=700?'balanced':'smooth';
}
export function gpuName(){
  try{
    const gl=document.createElement('canvas').getContext('webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const name=gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return String(name);
  }catch{return ''}
}
export const isMobile=(agent=navigator.userAgent,touch=navigator.maxTouchPoints)=>
  /Android|Mobile|iPhone|iPad|PICO|Quest|OculusBrowser/i.test(agent)||(/Macintosh/.test(agent)&&touch>1);
export function readMode(){
  let saved;
  try{saved=localStorage.getItem(key)}catch{}
  const asked=new URLSearchParams(location.search).get('quality');
  return [asked,saved].find(mode=>modes.includes(mode))||'auto';
}
export function saveMode(mode){
  try{localStorage.setItem(key,mode)}catch{}
}

// Watch real frame intervals and give up detail one step at a time when frames
// stay late. It never steps back up, so quality cannot oscillate mid-ride.
export function governor(){
  let steps=[],period=0,count=0,late=0,strikes=0,level=0,settle=0;
  return {
    get level(){return level},
    start(hz,list){period=1000/(hz||60);steps=list;count=late=strikes=level=0;settle=180},
    rate(hz){period=1000/hz},
    // `busy` marks loading, seeking and new scenes, when a hitch says nothing
    // about sustained load.
    sample(ms,busy=false){
      if(level>=steps.length||!period)return;
      if(busy||ms>250){settle=90;count=late=strikes=0;return}
      if(settle>0){settle--;return}
      count++;
      if(ms>period*1.4)late++;
      if(count<120)return;
      strikes=late>count*.2?strikes+1:0;
      count=late=0;
      if(strikes<2)return;
      steps[level++]();strikes=0;settle=120;
    },
  };
}
