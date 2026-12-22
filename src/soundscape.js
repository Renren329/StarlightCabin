let ambientEnabled=false,ambience=null,soundToken=0;
function soundEmitter(buffer,frequency){
  const loop=audioContext.createBufferSource();loop.buffer=buffer;loop.loop=true;
  const filter=audioContext.createBiquadFilter();filter.type='lowpass';filter.frequency.value=frequency;
  const gain=audioContext.createGain();gain.gain.value=0;
  const pan=audioContext.createStereoPanner?audioContext.createStereoPanner():null;
  loop.connect(filter).connect(gain);if(pan)gain.connect(pan).connect(audioContext.destination);else gain.connect(audioContext.destination);
  loop.start();return {loop,gain,pan,filter};
}
// Prepare the two seamless loops as sample data, without opening an audio
// device. No synthesis or large JS loop at the instant the door swings open.
function ambientSamples(type){
  const rate=22050,length=rate*(type==='fire'?11:13),out=new Float32Array(length);
  const overlap=Math.round(rate*.24);
  let seed=type==='fire'?202024:236251,brown=0,low=0,burst=0,ember=0,phase=0,hz=0;
  const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<length+overlap;i++){
    const white=noise()*2-1;brown=(brown+.036*white)*.976;low+=.019*(white-low);
    let sample;
    if(type==='fire'){
      const air=.89+.19*Math.sin(i/rate*2.22)+.085*Math.sin(i/rate*4.7);
      if(noise()<.00059*air){
        burst=.11+noise()*.51;
        if(noise()<.18){ember=burst*.39;hz=235+noise()*422;phase=0;}
      }
      phase+=2*Math.PI*hz/rate;ember*=.995;burst*=.982;
      sample=(brown*.78+low*.31)*air+white*burst+Math.sin(phase)*ember;
    }else{
      const drift=.56+.25*Math.sin(2*Math.PI*i/length)+.12*Math.sin(4*Math.PI*i/length+.6);
      sample=(brown*.89+low*.29)*drift;
    }
    // Fold a short tail into the head at constant power, with no pause on
    // each repeat of the fire or the wind.
    if(i<length)out[i]=sample;
    else {
      const j=i-length,a=j/overlap*Math.PI*.5;
      out[j]=sample*Math.cos(a)+out[j]*Math.sin(a);
    }
  }
  return out;
}
const cabinLoops={fire:ambientSamples('fire'),wind:ambientSamples('wind')};
function soundBuffer(type){
  const samples=cabinLoops[type],buffer=audioContext.createBuffer(1,samples.length,22050);
  buffer.getChannelData(0).set(samples);
  return buffer;
}
function setAmbientButton(){
  const b=byId('sound');b.setAttribute('aria-pressed',String(ambientEnabled));b.title=ambientEnabled?'关闭小屋环境声':'开启小屋环境声';b.setAttribute('aria-label',b.title);
}
async function toggleAmbience(silent=false){
  const token=++soundToken;
  if(ambientEnabled){
    ambientEnabled=false;updateAmbience(true);setAmbientButton();if(silent!==true)notice('小屋环境声已关闭');return;
  }
  try{
    const Context=window.AudioContext||window.webkitAudioContext;audioContext??=new Context();await audioContext.resume();
    if(token!==soundToken)return;
    if(!ambience)ambience={fire:soundEmitter(soundBuffer('fire'),4100),wind:soundEmitter(soundBuffer('wind'),820)};
    ambientEnabled=true;setAmbientButton();updateAmbience(true);if(silent!==true)notice('走近壁炉能听到木柴声，窗边有风声。');
  }catch{ambientEnabled=false;setAmbientButton();if(silent!==true)notice('浏览器未能播放环境声。');}
}
let nextSoundAt=0;
function updateAmbience(force=false){
  if(!ambience||!audioContext)return;
  const now=performance.now();if(!force&&now<nextSoundAt)return;nextSoundAt=now+140;
  const opening=journeyPhase==='cinema'?smooth(11.16,13.38,journeyTime):1;
  ambience.fire.filter.frequency.setTargetAtTime(720+3380*opening,audioContext.currentTime,.135);
  const add=(emitter,x,z,volume)=>{
    const dx=x-camera.position.x,dz=z-camera.position.z,d=Math.max(.36,Math.hypot(dx,dz));
    const amount=ambientEnabled&&!document.hidden?volume/(1+.29*d*d)+(emitter===ambience.fire?.078:0):0;
    emitter.gain.gain.setTargetAtTime(amount*opening,audioContext.currentTime,.16);
    emitter.pan?.pan.setTargetAtTime(clamp((dx*Math.cos(pose.yaw)-dz*Math.sin(pose.yaw))/d,-.88,.88),audioContext.currentTime,.16);
  };
  add(ambience.fire,fireX,rear+.65,.83);add(ambience.wind,wx,rear,.70);
}
function paperChime(flip){
  if(!ambientEnabled||!audioContext||audioContext.state!=='running')return;
  const at=audioContext.currentTime,osc=audioContext.createOscillator(),g=audioContext.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(flip?1174.66:783.99,at);g.gain.setValueAtTime(.0001,at);
  g.gain.exponentialRampToValueAtTime(flip?.012:.021,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+.45);
  osc.connect(g).connect(audioContext.destination);osc.start(at);osc.stop(at+.46);osc.onended=()=>{osc.disconnect();g.disconnect();};
}
byId('sound').onclick=()=>{
  needsRoomSound=false;
  if(quietVisit){quietVisit=false;byId('giftPlayer').muted=false;unlockArrival();}
  toggleAmbience();
};
document.addEventListener('visibilitychange',()=>updateAmbience(true));
window.addEventListener('pagehide',e=>{if(e.persisted)return;if(ambience){ambience.fire.loop.stop();ambience.wind.loop.stop();ambience=null;}ambientEnabled=false;setAmbientButton();});
