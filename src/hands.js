const handButton=byId('hand'),handCursor=byId('handCursor'),video=byId('camera');
let handMode='off',generation=0,stream=null,tracker=null,runtimePromise=null,frameTimer=0,detectorAbort=null;
let previousVideoTime=-1,previousFrameAt=0,showCameraView=false;
function handState(mode){
  handMode=mode;document.body.dataset.hand=mode;byId('handPanel').hidden=mode==='off';
  if(mode==='starting')byId('handFeedback').textContent='正在开启摄像头';
  handButton.setAttribute('aria-pressed',String(mode==='on'||mode==='starting'));
  byId('handLabel').textContent=mode==='starting'?'取消开启':mode==='on'?'关闭手势':'开启手势';
  setGuide();
  handButton.title=mode==='starting'?'取消开启手势':mode==='on'?'关闭手势与摄像头':'开启摄像头手势';
}
// Decode the embedded detector in slices. Keep the large WASM and model
// compressed until they reach the worker, so turning the album stays responsive.
async function handArchive(key){
  const data=HAND_FILES[key],chunks=[];
  let deadline=performance.now()+3;
  for(let i=0;i<data.length;i+=262144){
    const piece=data.slice(i,i+262144);
    if(Uint8Array.fromBase64)chunks.push(Uint8Array.fromBase64(piece));
    else{
      const binary=atob(piece),part=new Uint8Array(binary.length);
      for(let j=0;j<binary.length;j++)part[j]=binary.charCodeAt(j);
      chunks.push(part);
    }
    if(performance.now()>deadline){
      await new Promise(resolve=>setTimeout(resolve,0));
      deadline=performance.now()+3;
    }
  }
  return new Blob(chunks);
}
async function unpackHand(archive){
  const bytes=archive.stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(bytes).arrayBuffer());
}
function runtime(){
  if(!runtimePromise)runtimePromise=(async()=>{
    const model=await handArchive('model'),wasm=await handArchive('wasm');
    const [classic,loaderBytes]=await Promise.all(['workerModule','loader'].map(async k=>unpackHand(await handArchive(k))));
    return {model,wasm,classic,loaderBytes};
  })().catch(err=>{runtimePromise=null;throw err;});
  return runtimePromise;
}
function stopHands(message=''){
  generation++;deferredHands=null;detectorAbort?.abort();detectorAbort=null;clearTimeout(frameTimer);
  showCameraView=false;byId('cameraView').setAttribute('aria-pressed','false');byId('cameraView').setAttribute('aria-label','查看本机摄像头取景');byId('cameraView').title='查看本机摄像头取景';
  cameraHandAt=null;missingSince=null;clearHand();handState('off');
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
  video.pause();video.srcObject=null;
  if(tracker){tracker.close();tracker=null;}
  handSpace=null;calibrateAfter=0;previousVideoTime=-1;if(message)notice(message,4800);
}
const handLines=[[0,1,2,3,4],[0,5,6,7,8],[5,9,13,17,0],[9,10,11,12],[13,14,15,16],[17,18,19,20]];
const handFocus=byId('handFocus'),centerPanel=byId('handPanel');
let centerFrame='';
function hideHandFocus(){
  handFocus.hidden=true;
  delete handFocus.dataset.photo;
}
function updateCenterFocus(){
  const inCenter=handMode==='on'&&centerMode();
  if(centerPanel.hasAttribute('data-center')!==inCenter)centerPanel.toggleAttribute('data-center',inCenter);
  if(!inCenter||overlay||centerPhotoId<0||hold?.drag){
    if(!handFocus.hidden)hideHandFocus();
    return;
  }
  const p=locatePrint(centerPhotoId,true);
  if(!p){hideHandFocus();return;}
  const w=p.w+10,h=p.h+10;
  const style='width:'+w.toFixed(2)+'px;height:'+h.toFixed(2)+'px;transform:translate3d('+(p.x-w*.5).toFixed(2)+'px,'+(p.y-h*.5).toFixed(2)+'px,0) rotate('+p.roll.toFixed(5)+'rad)';
  if(handFocus.getAttribute('data-photo')!==String(centerPhotoId))handFocus.dataset.photo=String(centerPhotoId);
  if(centerFrame!==style){centerFrame=style;handFocus.style.cssText=style;}
  handFocus.classList.toggle('locked',centerGrip.stage==='joined');
  if(handFocus.hidden)handFocus.hidden=false;
}
function gestureFeedback(points,presence,now){
  if(centerMode()){
    if(overlay)return '两指捏合，收回照片';
    if(orbitTransition()||centerPhotoId<0)return '星河正在展开';
    if(centerGrip.stage==='joined')return '张开两指，放大金框照片';
    if(centerGrip.stage==='return')return '已收回 · 松开手指';
    if(palmSweep?.turning)return '停手选外圈正中这张';
    if(!points&&presence==='idle'&&!reduceMotion)return '伸手暂停 · 两指张开放大';
    return '张掌左右转 · 两指合拢再张开';
  }
  if(!points){
    if(presence==='grace'&&now-cameraHandAt<300)return byId('handFeedback').textContent;
    return '伸出食指，或举起双手';
  }
  if(pairCursor){
    if(pairCursor.held>=0)return '双手松开，照片就会回去';
    return pairCursor.target>=0?'对准了，双手同时轻捏':'双手一起移动光点，靠近一张照片';
  }
  if(gestureCycle.stable==='fist'&&!starBurstActive())return '张开手掌，让照片散开';
  if(!handSpace)return '伸出食指，停一下定位光标';
  if(handPhase==='pressed')return '松开指尖，轻点一下';
  if(handAim?.button)return '轻捏'+(handAim.button.getAttribute('aria-label')||handAim.button.textContent).trim().slice(0,10);
  if(hoverPhoto>=0)return '轻捏取下照片';
  if(actionableAim(handAim))return '轻捏打开';
  return overlay?'指向照片或按钮，再轻捏':'指向照片，再轻捏';
}
function drawHand(points,now=performance.now(),other=null){
  const canvas=byId('handMap'),c=canvas.getContext('2d'),label=byId('handFeedback'),w=canvas.width,h=canvas.height;
  const presence=points?'seen':cameraHandAt!==null&&now-cameraHandAt<handPresenceGrace?'grace':'idle';
  const status=gestureFeedback(points,presence,now);
  byId('handPanel').dataset.pose=handPhase;byId('handPanel').dataset.presence=presence;
  if(label.textContent!==status)label.textContent=status;
  if(!points&&presence==='grace'&&!showCameraView&&now-cameraHandAt<300)return;
  c.clearRect(0,0,w,h);
  const preview=showCameraView&&video.readyState>=2;
  const scaleVideo=preview?Math.min(w/video.videoWidth,h/video.videoHeight):1;
  const frameW=preview?video.videoWidth*scaleVideo:w,frameH=preview?video.videoHeight*scaleVideo:h;
  const left=(w-frameW)/2,top=(h-frameH)/2;
  if(preview){
    c.save();c.translate(w-left,top);c.scale(-1,1);
    c.drawImage(video,0,0,frameW,frameH);c.restore();
  }
  if(!points){
    if(!preview){c.strokeStyle='#af9676';c.setLineDash([3,4]);c.strokeRect(w*.22,h*.15,w*.56,h*.7);c.setLineDash([]);}
    return;
  }
  const hands=other?[points,other]:[points];
  const values=hands.flat().map(p=>[(1-p.x)*1.33,p.y]);
  const xs=values.map(p=>p[0]),ys=values.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
  const scale=Math.min((w-16)/Math.max(.1,maxX-minX),(h-10)/Math.max(.1,maxY-minY));
  const coord=preview?hands.flat().map(p=>[left+(1-p.x)*frameW,top+p.y*frameH]):values.map(([x,y])=>[w/2+(x-(maxX+minX)/2)*scale,h/2+(y-(maxY+minY)/2)*scale]);
  c.strokeStyle=handPhase==='dragging'||handPhase==='pressed'?'#fde2a1':'#c7c0ab';c.lineWidth=2.1;c.lineCap='round';c.lineJoin='round';
  for(let b=0;b<hands.length;b++){
    const offset=b*21;
    for(const line of handLines){c.beginPath();line.forEach((i,j)=>j?c.lineTo(...coord[offset+i]):c.moveTo(...coord[offset+i]));c.stroke();}
    for(const i of [4,8]){c.fillStyle=i===8?'#ffe1a3':'#d7b38a';c.beginPath();c.arc(...coord[offset+i],other?2.3:3.4,0,tau);c.fill();}
  }
}
async function sampleHands(token){
  if(token!==generation||handMode!=='on'||!tracker)return;
  // No camera frames need processing while the viewer cannot interact.
  // This leaves HUD-free sequences (in particular the fireworks) all the
  // available rendering time while keeping the opted-in stream available.
  if(document.body.dataset.fireworks||journeyPhase!=='ready'){
    if(lastSeen||pairCursor||handPress)clearHand();
    frameTimer=setTimeout(()=>sampleHands(token),180);return;
  }
  const now=performance.now();
  try{
    if(!document.hidden&&video.readyState>=2&&video.currentTime!==previousVideoTime){
      previousVideoTime=video.currentTime;previousFrameAt=now;
      const points=await tracker.frame(video,now);
      if(token!==generation||handMode!=='on')return;
      const recorded=performance.now();
      if(points&&!document.hidden)acceptCameraHands(points,recorded);
      else if(!points)missingHand(recorded);
    }else if(!document.hidden&&now-previousFrameAt>600)missingHand(now);
    if(token===generation)frameTimer=setTimeout(()=>sampleHands(token),document.hidden?400:Math.max(5,33-(performance.now()-now)));
  }catch(error){
    if(token!==generation)return;
    if(tracker?.kind==='worker'){
      try{
        tracker.close();tracker=null;
        const fallback=await openDetector(await runtime(),detectorAbort.signal,false);
        if(token!==generation){fallback.close();return;}
        tracker=fallback;previousVideoTime=-1;sampleHands(token);return;
      }catch{if(token!==generation)return;}
    }
    stopHands('手势识别已停止，可以重新开启，也可以用鼠标或触屏继续。');
  }
}
// Request permission from the original click, but keep the expensive
// detector asleep throughout the arrival. A late grant after cancellation
// must release its tracks without resuming another visitor's session.
let deferredHands=null;
function resumeHands(){
  const resume=deferredHands;deferredHands=null;
  return resume?.();
}
function handStartFailure(err,token){
  if(token!==generation)return false;
  const name=err?.name;
  const msg=name==='NotAllowedError'||name==='SecurityError'?'摄像头权限未开启。可以在浏览器中允许后重试，或继续用鼠标。':name==='NotFoundError'?'没有找到摄像头，可以用鼠标或触屏体验全部交互。':name==='NotReadableError'?'摄像头正被占用。关闭占用它的应用后可以重试。':'未能开启本地手势，请用桌面版 Chrome 或 Edge 重试。';
  console.warn('Could not start hand tracking',err);stopHands(msg);return false;
}
async function trackCabinHands(token,signal){
  if(token!==generation||!stream)return false;
  try{
    await video.play();
    if(token!==generation)return false;
    notice('正在打开文件内的手势模型…',15000);
    const lib=await runtime();if(token!==generation)return false;
    const local=await openDetector(lib,signal);
    if(token!==generation){local.close();return false;}
    tracker=local;handState('on');drawHand(null);notice('握拳再张掌展开星河，两指合拢再张开，看外圈正中的照片。',4200);
    previousVideoTime=-1;previousFrameAt=performance.now();sampleHands(token);
    return true;
  }catch(err){return handStartFailure(err,token);}
}
async function startHands({defer=false}={}){
  if(handMode!=='off'){stopHands('摄像头已关闭');return false;}
  if(!navigator.mediaDevices?.getUserMedia||!window.DecompressionStream){
    notice('当前浏览器无法开启本地手势。请用桌面版 Chrome 或 Edge 打开文件。',6000);return false;
  }
  handState('starting');const token=++generation;const controller=new AbortController();detectorAbort=controller;handSpace=null;calibrateAfter=0;
  notice('请允许使用摄像头。画面只在本机识别。',7500);
  try{
    const pending=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}})
      .then(source=>{
        if(token===generation)return source;
        source.getTracks().forEach(t=>t.stop());return null;
      });
    const cancelled=new Promise(resolve=>controller.signal.addEventListener('abort',()=>resolve(null),{once:true}));
    const source=await Promise.race([pending,cancelled]);
    if(!source)return false;
    if(token!==generation){source.getTracks().forEach(t=>t.stop());return false;}
    stream=source;video.srcObject=source;
    if(defer){
      byId('handFeedback').textContent='进屋后开启手势';
      // Only after permission. The camera detector itself still sleeps until entry.
      void runtime().catch(()=>{});
      deferredHands=()=>trackCabinHands(token,controller.signal);
      return true;
    }
    return trackCabinHands(token,controller.signal);
  }catch(err){return handStartFailure(err,token);}
}
handButton.onclick=startHands;
byId('cameraView').onclick=()=>{
  if(handMode!=='on')return;
  showCameraView=!showCameraView;
  const el=byId('cameraView');
  el.setAttribute('aria-pressed',String(showCameraView));
  el.title=showCameraView?'收起本机摄像头取景':'查看本机摄像头取景';el.setAttribute('aria-label',el.title);
  drawHand(null);
};
byId('recenterHand').onclick=recenterHand;
document.addEventListener('pointerdown',e=>{if(handMode==='on'&&!e.target.closest('#cameraView'))clearHand();},true);
window.addEventListener('blur',()=>{if(handMode==='on')clearHand();});
byId('stopCamera').onclick=()=>{
  stopHands('摄像头已关闭');
  if(overlay)byId('closeDialog').focus({preventScroll:true});
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearHand();});
window.addEventListener('pagehide',()=>stopHands());
