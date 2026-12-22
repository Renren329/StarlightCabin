// The room and the album keep running in the same WebGL context through the arrival.
let alpine=null,journeyTime=0,journeyPhase='loading',arrivalUnlocked=false;
let quietVisit=false,waitingCamera=false,gateGeneration=0;
const gate=byId('welcomeGate'),enter=byId('enterCabin'),gateAudio=byId('gateAudio'),gateHand=byId('gateHand');
const checked=el=>el.getAttribute('aria-checked')==='true';
function checkGate(){
  const note=byId('gateNote');
  note.textContent=waitingCamera?'请允许摄像头访问，也可以取消':gateHand.disabled?'此设备可用鼠标或触屏游览':checked(gateHand)?'进入时申请摄像头，仅在本机识别手势':'用鼠标或触屏就能逛小屋';
  enter.querySelector('span').textContent=waitingCamera?'不用手势，直接进入':'进入小屋';
}
function awaitEntry(){
  phase('welcome');Object.assign(pose,welcomePose);updateCamera();
  try{
    alpine=createAlpineArrival(renderer,scene,camera,openDoor);
  }catch(e){console.warn('Winter entrance unavailable',e);}
  gateHand.disabled=!navigator.mediaDevices?.getUserMedia||!window.DecompressionStream;
  gate.hidden=false;checkGate();
  firstPaint=true;byId('loading').hidden=true;
  if(alpine)drawPorch();else renderCabin();
}
function drawPorch(){
  // Freeze the dolly, leave a little snow moving behind the invitation.
  const t=camera.aspect<1.08?1.56:2.8;
  alpine.render(t/14,t+(reduceMotion?0:journeyTime*.47));
}
for(const b of [gateAudio,gateHand])b.onclick=()=>{
  if(waitingCamera)return;
  b.setAttribute('aria-checked',String(!checked(b)));checkGate();
};
byId('entryCameraOff').onclick=()=>{stopHands();byId('entryCameraOff').hidden=true;};
enter.onclick=async()=>{
  if(journeyPhase!=='welcome')return;
  const token=++gateGeneration;
  quietVisit=!checked(gateAudio);
  if(!quietVisit)unlockArrival();
  if(waitingCamera){
    stopHands();gateHand.setAttribute('aria-checked','false');
  }else if(checked(gateHand)){
    waitingCamera=true;gateAudio.disabled=gateHand.disabled=true;checkGate();
    const ok=await startHands({defer:true});
    if(token!==gateGeneration||journeyPhase!=='welcome')return;
    if(!ok){
      waitingCamera=false;gateHand.setAttribute('aria-checked','false');
      gateAudio.disabled=gateHand.disabled=false;checkGate();
      byId('gateNote').textContent='摄像头未开启，仍可用鼠标或触屏游览';
      enter.querySelector('span').textContent='继续进入';
      return;
    }
  }
  waitingCamera=false;gate.hidden=true;byId('status').classList.remove('on');
  beginJourney(true);lastNow=performance.now();
  if(!reduceMotion)stage.animate?.([{opacity:.28},{opacity:1}],{duration:620,easing:'ease-out'});
};
document.addEventListener('keydown',e=>{
  if(journeyPhase!=='welcome'||e.isComposing||e.key!=='Enter'||e.repeat||e.target.closest?.('button'))return;
  e.preventDefault();enter.click();
});

const welcomePose={x:2.05,y:1.58,z:6.23};
Object.assign(welcomePose,aim(welcomePose,tx,1.5,tz));
const firstWalk={x:1.38,z:5.34,y:1.56};
Object.assign(firstWalk,aim(firstWalk,tx,.90,tz));
// Begin moving as soon as the visitor can see through the opening. Match
// velocity at the sill, then come to rest before the controls appear.
function enterRoom(t){
  const approach=2.5,settle=1.78,speed=.344;
  const u=clamp(t/settle,0,1);
  const f=t<0 ? speed*approach/3*(Math.pow(Math.max(0,1+t/approach),3)-1)
              : u*u*(3-2*u)+speed*settle*u*(1-u)*(1-u);
  for(const key of ['x','y','z','yaw','pitch'])pose[key]=lerp(welcomePose[key],firstWalk[key],f);
  targetEye=pose.y;
  return u===1;
}
function openDoor(t,dt){
  enterRoom(t-14);updateCamera();
  // The hearth and the snow outside the window should already be moving.
  updateScene(elapsed,dt,0,-1,false);
  if(!needsRoomSound&&!ambientEnabled)fireOnEntry();
  updateAmbience();
}
const wallAlbums={flowers:'flowers',landscape:'flowers',sunset:'pictures',shop:'pictures'};
let wallSequence=[];
const skyRoute=[
  ['tree','星光树','tree','树上所有的照片','#f9ce76'],
  ['window','窗边咖啡','window','走到窗边，再点咖啡杯','#f3af92'],
  ['snow','雪景球','snow','摇一场雪','#98ddff'],
  ['book','灯下书签','chair','抽出书签照','#fdc88c'],
  ['mahjong','麻将桌','mahjong','看桌上的照片','#8ce0ba'],
  ['pictures','两幅画','pictures','看牌桌和书柜旁的画','#e9a0b3'],
  ['supper','餐桌相册','supper','翻看餐桌相册','#ff966d'],
  ['bar','吧台','bar','举起酒杯','#f79f90'],
  ['flowers','玄关花束','flowers','看花和墙上的雪','#ffbbde'],
  ['music','八音盒','fire','听八音盒','#d5c5ff'],
  ['letter','壁炉边的信','fire','读这封信','#ffe6aa']
];
const collected=new Set(),starTrail=byId('constellation'),listTrail=byId('trailList');
const starGlyph='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6l2.94 6.94 7.47.68-5.63 4.98 1.7 7.32L12 17.66l-6.48 3.86 1.7-7.32-5.63-4.98 7.47-.68Z"/></svg>';
function starCount(){
  byId('starsProgress').textContent=collected.size+' / '+skyRoute.length;
  byId('starsTitle').title='点亮回忆 · 已探索 '+collected.size+' 处';
}
window.lightCabinStar=key=>{
  if(collected.has(key))return;
  const item=listTrail.querySelector('[data-star="'+key+'"]');if(!item)return;
  collected.add(key);item.classList.add('lit');item.setAttribute('aria-pressed','true');starCount();
  if(collected.size===skyRoute.length)starTrail.classList.add('all-lit');
};
function openWallPrint(key){
  wallSequence=window.cabinPhotoSlots(photos,wallAlbums[key]); if(key==='shop'||key==='landscape')wallSequence.reverse();
  if(!wallSequence.length){notice('这里还没有照片。可以在「玩法 → 换照片」里添加。');return;}
  window.lightCabinStar(key==='flowers'||key==='landscape'?'flowers':'pictures');
  openPhoto(wallSequence[0],'wall');
}
function trailOpen(value){
  byId('starsTitle').setAttribute('aria-expanded',String(value));starTrail.classList.toggle('folded',!value);
}
byId('starsTitle').onclick=()=>trailOpen(starTrail.classList.contains('folded'));
const narrowTrail=matchMedia('(max-width:729px), (max-height:639px)');
trailOpen(!narrowTrail.matches);
narrowTrail.addEventListener?.('change',event=>{if(event.matches)trailOpen(false);});
function followStar(key){
  const place=skyRoute.find(v=>v[0]===key);if(!place||journeyPhase!=='ready')return;
  if(innerWidth<730||innerHeight<640)trailOpen(false);
  document.activeElement?.blur();recordActivity();
  if(key==='tree'){
    if(overlay)closeOverlay(true);
    if(mode==='tree'&&starBurstActive())toggleScatter();
    mode='room';focusPose=null;setGuide();gotoLocation('home',()=>{mode='tree';setGuide();window.lightCabinStar('tree');});return;
  }
  clearHand();keystrokes.clear();
  // This star is a wayfinding control. Only the cup or its label opens the photos.
  const done=key==='window'?null:()=>{
    if(key in memoryPlaces)openMemory(key);
    else if(key==='book')openBook();
    else if(key==='letter')showOverlay('letter');
    else if(key==='music'){playMusicBox();showOverlay('music');}
    else openWallPrint(key==='pictures'?'sunset':'flowers');
  };
  if(!gotoLocation(place[2],done))notice('路被挡住了，换个位置再试试。');
}
for(const [key,name,stop,action,tint] of skyRoute){
  const b=document.createElement('button');b.dataset.star=key;b.title='前往'+name+' · '+action;
  b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed','false');b.style.setProperty('--gem',tint);
  b.innerHTML=starGlyph+'<span>'+name+'</span>';b.onclick=()=>followStar(key);listTrail.append(b);
}
starCount();
for(const prop of propTargets){
  if(wallAlbums[prop.id])prop.button.onclick=()=>openWallPrint(prop.id);
  if(prop.id==='supper')prop.world.set(2.08,.962,4.315);
  const key=({shop:'pictures',sunset:'pictures',landscape:'flowers',ticket:'window'})[prop.id]||prop.id;
  prop.button.style.setProperty('--gem',skyRoute.find(s=>s[0]===key)?.[4]||'#ffda84');
}
const wakePoint=V(tx,.055,tz+.38),wakeWorld=group(scene,wakePoint.x,wakePoint.y,wakePoint.z);
const wakePattern=canvasTexture(512,512,(c,w,h)=>{
  c.translate(256,256);
  const glow=c.createRadialGradient(0,0,0,0,0,252);
  glow.addColorStop(0,'#fff1bfea');glow.addColorStop(.18,'#ffb73986');glow.addColorStop(.6,'#ff8b160e');glow.addColorStop(1,'#f99b1300');
  c.fillStyle=glow;c.fillRect(-256,-256,512,512);
  c.strokeStyle='#fff1bf';c.shadowColor='#ffab34';c.shadowBlur=9;
  for(const r of [101,173,185]){c.beginPath();c.lineWidth=r===173?2:1;c.arc(0,0,r,0,tau);c.stroke();}
  for(let i=0;i<64;i++){
    c.rotate(tau/64);c.beginPath();c.moveTo(0,173);c.lineTo(0,i%8?179:199);c.stroke();
    if(i%8===0){c.fillStyle='#fff9de';c.beginPath();c.arc(0,202,3.5,0,tau);c.fill();}
  }
  c.beginPath();for(let j=0;j<16;j++){const a=j*tau/16,r=j%2?31:j%4?91:151;c.lineTo(Math.sin(a)*r,Math.cos(a)*r);}
  c.closePath();c.fillStyle='#ffedacbd';c.fill();c.lineWidth=3;c.stroke();
});
const wakeDisc=plane(wakeWorld,0,0,0,2.9,2.9,plain(0xffddad,{map:wakePattern,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
wakeDisc.rotation.x=-Math.PI/2;wakeWorld.visible=false;
const wakeDust=new T.BufferGeometry(),dustCoords=new Float32Array(84*3);
wakeDust.setAttribute('position',new T.BufferAttribute(dustCoords,3));
const specks=new T.Points(wakeDust,new T.PointsMaterial({color:0xffe298,size:.016,blending:T.AdditiveBlending,transparent:true,opacity:.88,depthWrite:false}));
specks.frustumCulled=false;wakeWorld.add(specks);
// The floor medallion has a single world-space anchor. Once it leaves the
// frustum, project the shortest head turn onto an inset rectangle instead of
// mirroring the perspective divide at z = 0.
const wakeButton=byId('wakeTree'),wakeLabel=wakeButton.querySelector('.wayfinder span');
const wakeScreen=V(),wakeRay=V();
let wakeDirection='',wakeSide=1;
function aimAtStar(){
  if(journeyPhase!=='wander')return;
  if(!wakeDirection){lightFromFloor();return;}
  stopMotion();recordActivity();keystrokes.clear();
  const look=aim(pose,wakePoint.x,wakePoint.y,wakePoint.z);
  look.pitch+=.095;
  let dyaw=wrap(look.yaw-pose.yaw);
  if(Math.abs(dyaw)>Math.PI-.015&&Math.sign(dyaw)===wakeSide)dyaw-=wakeSide*Math.PI*2;
  if(reduceMotion){Object.assign(pose,look);updateCamera();placeFloorStar();return;}
  turnStart={yaw:pose.yaw,pitch:pose.pitch,dyaw,time:clamp(.49+Math.abs(dyaw)*.325,.62,1.54)};
  turnTime=0;endLook=look;
}
function anchorStar(){
  const w=innerWidth/2,h=innerHeight/2;
  const pos=wakeScreen.copy(wakePoint).project(camera);
  const rx=Math.max(20,w-72),ry=Math.max(20,h-74);
  const dy=pos.y*-h,dx=pos.x*w;
  const visible=pos.z>=-1&&pos.z<=1&&Math.abs(dx)<=rx&&Math.abs(dy)<=ry;
  let x=dx,y=dy,direction='';
  if(!visible){
    const target=aim(pose,wakePoint.x,wakePoint.y,wakePoint.z);
    let yaw=wrap(pose.yaw-target.yaw);
    if(Math.abs(yaw)<Math.PI-.015)wakeSide=yaw<0?-1:1;
    else yaw=Math.abs(yaw)*wakeSide;
    const view=wakeRay.copy(wakePoint).applyMatrix4(camera.matrixWorldInverse);
    // Keep true perspective near the edge and a stable bearing behind the viewer.
    const angleMix=smooth(.81,1.61,Math.abs(yaw));
    const vlen=Math.max(.0001,Math.hypot(view.x,view.y));
    const pitch=pose.pitch-target.pitch;
    const alen=Math.max(.0001,Math.hypot(yaw,pitch));
    x=lerp(view.x/vlen,yaw/alen,angleMix);
    y=lerp(-view.y/vlen,pitch/alen,angleMix);
    const size=Math.max(Math.abs(x)/rx,Math.abs(y)/ry,.000001);
    const deg=Math.atan2(y,x)*180/Math.PI;
    const leftRight=x<0?'左':'右',upDown=y<0?'上':'下';
    direction=Math.abs(y)<.5*Math.abs(x)?'向'+leftRight+'转':
      Math.abs(x)<.50*Math.abs(y)?'向'+upDown+'看':'看'+leftRight+upDown+'方';
    x/=size;y/=size;
    wakeButton.style.setProperty('--turn',deg.toFixed(2)+'deg');
    wakeButton.dataset.edge=Math.abs(y/ry)>.995?(y>0?'bottom':'top'):(x<0?'left':'right');
  }
  if(wakeDirection!==direction){
    wakeDirection=direction;wakeLabel.textContent=direction;
    wakeButton.classList.toggle('offscreen',!!direction);
    wakeButton.setAttribute('aria-label',direction?direction+'，转向星光':'点亮圣诞树');
  }
  wakeButton.style.left=(w+x).toFixed(2)+'px';
  wakeButton.style.top=(h+y).toFixed(2)+'px';
}
function placeFloorStar(){
  if(!wakeWorld.visible)return;
  const start=journeyPhase==='lighting'?reveal:0;
  if(start>.16||reduceMotion&&journeyPhase==='lighting'){wakeWorld.visible=false;return;}
  const t=reduceMotion?0:elapsed;wakeWorld.rotation.y=t*.132+smooth(.0,.13,start)*.72;
  const charged=journeyPhase==='returning'?smooth(0,.7,journeyTime):start>0?1:0;
  const fold=smooth(.0,.134,start);
  wakeWorld.scale.setScalar((1+.07*charged)*(1-fold*.84));
  specks.material.opacity=(.88+.10*charged)*(1-fold);
  for(let i=0;i<84;i++){
    const f=(i*.618+t*.175)%1,r=(.06+(i*.368%1)*.92)*(1-f),a=i*2.8+f;
    dustCoords.set([Math.sin(a)*r,f*f*(.23+i%10*.078),Math.cos(a)*r],i*3);
  }
  wakeDust.attributes.position.needsUpdate=true;
  wakeDisc.material.opacity=(.82+.11*Math.sin(t*2.93)+.14*charged)*(1-fold);
  if(journeyPhase==='wander')anchorStar();
}
function phase(key){
  journeyPhase=key;journeyTime=0;document.body.dataset.journey=key;recordActivity();
  byId('entryCameraOff').hidden=handMode==='off'||key==='ready'||key==='welcome';
  if(['tutorial','wander','ready'].includes(key))resumeHands();
  const cinema=key==='cinema';
  byId('skipIntro').hidden=!cinema&&key!=='lighting';
  byId('skipIntro').textContent=cinema?'跳过片头':'跳过点亮';
  byId('arrivalSound').hidden=true;
  byId('firstSteps').hidden=key!=='tutorial';
  byId('wakeTree').hidden=key!=='wander';wakeWorld.visible=['wander','tutorial','returning','lighting'].includes(key);
  tree.visible=key==='lighting'||key==='ready';byId('stage').inert=!['wander','ready'].includes(key)||!!overlay;
  byId('target').hidden=true;hoverPhoto=-1;mouse=null;hold=null;pointerId=null;keystrokes.clear();
}
// One mixer for wind, door and room. Never resume a track that the visitor paused.
let watchingAudio=null,needsRoomSound=false,openingOutput=false;
// Connect to the default speakers asynchronously where supported. A cold
// audio device can otherwise block the first click for half a second on macOS.
// Never instantiate a context before the visitor chooses a visit with sound.
function arrivalContext(Context){
  if(!reduceMotion&&journeyPhase==='welcome'&&typeof Context.prototype.setSinkId==='function'){
    let ac;
    try{
      ac=new Context({sinkId:{type:'none'},sampleRate:48000});
      if(ac.sinkId?.type!=='none')return ac;
      openingOutput=true;
      ac.setSinkId('').then(()=>{
        openingOutput=false;syncArrival();
      },()=>{
        openingOutput=false;
        if(audioContext!==ac)return;
        ac.close().catch(()=>{});audioContext=null;
        if(!quietVisit){
          try{audioContext=new Context();unlockArrival();}catch{syncArrival();}
        }
      });
      return ac;
    }catch{
      openingOutput=false;
      ac?.close().catch(()=>{});
    }
  }
  return new Context();
}
function syncArrival(){
  arrivalUnlocked=audioContext?.state==='running';
  const show=!quietVisit&&journeyPhase==='cinema'&&!arrivalUnlocked&&journeyTime>.55;
  byId('arrivalSound').hidden=!show;
  if(arrivalUnlocked&&!openingOutput&&needsRoomSound&&!ambientEnabled){
    needsRoomSound=false;toggleAmbience(true);
  }
}
function unlockArrival(){
  if(quietVisit)return;
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return;
  try{
    audioContext??=arrivalContext(Context);
    if(watchingAudio!==audioContext){
      watchingAudio=audioContext;
      audioContext.addEventListener('statechange',syncArrival);
    }
    if(journeyPhase==='cinema')alpine?.enableSound();
    if(audioContext.state!=='running')audioContext.resume().catch(()=>{});
    syncArrival();
  }catch{}
}
function fireOnEntry(){
  if(quietVisit||ambientEnabled)return;
  needsRoomSound=true;unlockArrival();
}
function beginJourney(fromGate=false){
  if(overlay)closeOverlay(true);
  if(!fromGate&&handMode!=='off')stopHands();
  resetHearth();
  stopMotion();resetStarBurst();
  needsRoomSound=false;songTransport.stop();byId('giftPlayer').muted=quietVisit;
  if(ambientEnabled)toggleAmbience(true);
  mode='room';place='';spin=-.055;focusPose=null;spinVelocity=0;setGuide();
  reveal=0;Object.assign(pose,welcomePose);targetEye=pose.y;updateCamera();
  tree.visible=false;treeLight.intensity=0;
  if(!reduceMotion&&typeof createAlpineArrival==='function'){
    phase('cinema');
    try{alpine??=createAlpineArrival(renderer,scene,camera,openDoor);unlockArrival();return;}
    catch(e){console.error('Arrival',e);}
  }
  crossThreshold();
}
function disposeAlpine(){if(alpine){alpine.dispose();alpine=null;renderer.shadowMap.needsUpdate=true;}}
function crossThreshold(){
  disposeAlpine();phase('threshold');Object.assign(pose,welcomePose);targetEye=pose.y;
  updateCamera();fireOnEntry();
}
function welcome(){
  byId('walkHint').innerHTML=matchMedia('(pointer:coarse)').matches?'拖动画面环顾四周<br>轻点地面走动':'拖动鼠标环顾四周<br>用方向键或 W A S D 走动';
  phase('tutorial');
}
function wander(){
  if(journeyPhase!=='tutorial')return;
  phase('wander');if(!ambientEnabled)fireOnEntry();placeFloorStar();
}
function lightFromFloor(){
  if(journeyPhase!=='wander')return;
  phase('returning');stopMotion();
  // Play silently during the return so the original tap unlocks audio on iOS too.
  byId('giftPlayer').muted=true;
  if(!quietVisit)startCabinSong('winter',{provider:'box',restart:true});
  targetEye=roomPose.y;
  if(!moveTo(roomPose.x,roomPose.z,{yaw:roomPose.yaw,pitch:roomPose.pitch-(reduceMotion?0:.252)},illuminate))illuminate();
}
let scoreLocked=false,scoreOffset=0;
function illuminate(){
  scoreLocked=false;scoreOffset=0;
  stopMotion();Object.assign(pose,roomPose);targetEye=roomPose.y;spin=-.055;
  mode='room';place='';setGuide();reveal=0;phase('lighting');
  const sound=byId('giftPlayer');sound.muted=quietVisit;
  if(quietVisit)return;
  if(songTransport.state().track?.id==='winter'){
    sound.currentTime=0;if(sound.paused)songTransport.retry();
  }else startCabinSong('winter',{provider:'box',restart:true});
}
function completeIllumination(shortcut=false){
  disposeAlpine();if(shortcut){
    resetStarBurst();stopMotion();Object.assign(pose,roomPose);targetEye=roomPose.y;mode='room';place='';focusPose=null;
    byId('giftPlayer').muted=quietVisit;setGuide();
  }
  reveal=1;phase('ready');window.lightCabinStar('tree');updateCamera();setGuide();
}
function skipJourney(){
  if(journeyPhase==='lighting')completeIllumination();
  else if(['cinema','threshold'].includes(journeyPhase)){crossThreshold();Object.assign(pose,firstWalk);targetEye=pose.y;welcome();}
  else if(journeyPhase==='tutorial')wander();
}
function frameJourney(now,delta){
  journeyTime+=Math.min(delta,.21);
  if(journeyPhase==='welcome'){if(alpine)drawPorch();else renderCabin();return true;}
  if(journeyPhase==='cinema'){
    if(!arrivalUnlocked&&journeyTime>.55&&byId('arrivalSound').hidden)syncArrival();
    if(journeyTime<14){alpine.render(clamp(journeyTime/14,0,1));return true;}
    crossThreshold();
  }
  if(journeyPhase==='threshold'){
    if(enterRoom(reduceMotion?2:journeyTime))welcome();
  }else if(journeyPhase==='tutorial'&&journeyTime>3.6)wander();
  else if(journeyPhase==='lighting'){
    // Use the recording clock while it is available. A hidden tab, an audio
    // interruption or a delayed permission grant must never skip a whole act.
    const sound=byId('giftPlayer');
    if(!reduceMotion&&!sound.paused&&!sound.muted&&sound.readyState>=2&&sound.currentTime>0){
      if(!scoreLocked){
        scoreOffset=journeyTime>.33?journeyTime-sound.currentTime:0;
        scoreLocked=true;
      }
      const offset=sound.currentTime+scoreOffset-journeyTime;
      if(Math.abs(offset)>.76)scoreOffset-=offset;
      else journeyTime+=clamp(offset,-Math.min(.028,delta*.36),Math.min(.052,delta*.44));
    }
    reveal=reduceMotion?1:clamp(journeyTime*1000/introDuration,0,1);
    if(reveal>=1)completeIllumination();
  }
  return false;
}
wakeButton.onclick=aimAtStar;byId('firstSteps').onclick=wander;
function firstTouch(e){
  if(!e.isTrusted||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.type==='keydown'&&['Shift','Tab','Control','Alt','Meta'].includes(e.key))return;
  if(quietVisit||journeyPhase==='welcome'||journeyPhase==='loading')return;
  if(audioContext?.state!=='running')unlockArrival();
  // Retry only when autoplay was blocked. A deliberate pause/mute always wins.
  if(songTransport.state().status==='blocked'&&!e.target.closest?.('#songCue,#songShelf,#endPreview,#giftPlayer'))songTransport.retry();
  if(journeyPhase==='tutorial'&&(e.type==='pointerdown'||e.type==='keydown')){
    if(e.type==='keydown'&&e.key==='Escape')return;
    wander();
  }
}
for(const k of ['pointerdown','pointerup','touchend','click','keydown'])window.addEventListener(k,firstTouch,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&audioContext&&audioContext.state!=='running')unlockArrival();
});
