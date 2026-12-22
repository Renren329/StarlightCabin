let recoveryAt=performance.now()+9000;
let activeSince=performance.now(),hoverAt=0,frameCount=0,frameSum=0,lastQualityAt=0,contextLost=false,firstPaint=false;
function recordActivity(){
  activeSince=performance.now();
  if(document.body.classList.contains('quiet-sky'))document.body.classList.remove('quiet-sky');
}
for(const event of ['pointerdown','pointermove','keydown','wheel'])document.addEventListener(event,recordActivity,{passive:true});
function resize(){
  const nextMax=pixelLimit(scenePixels);
  if(maxPixelRatio!==nextMax||minPixelRatio!==pixelLimit(lowPixels)){
    const fraction=renderer.getPixelRatio()/maxPixelRatio;
    maxPixelRatio=nextMax;minPixelRatio=pixelLimit(lowPixels);
    renderer.setPixelRatio(clamp(nextMax*fraction,minPixelRatio,openingRatio()));
    frameCount=frameSum=0;
  }
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;
  const baseFov=camera.aspect<.67?69:camera.aspect<.98?61:55;
  // Preserve the lowest branch tips when a tall phone narrows the horizontal frame.
  const minVertical=2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(19))/camera.aspect));
  camera.fov=Math.max(baseFov,Math.min(96,minVertical));
  camera.updateProjectionMatrix();updateCamera();if(overlay==='photo')sizePrint();
}
function tuneQuality(now,delta,busy){
  // A deliberately skipped frame, tab switch or first material upload isn't
  // evidence of a slow GPU. Wait for a sustained change before resizing.
  if(!busy||overlay||journeyPhase==='welcome'||delta>.12||delta<=0){
    frameCount=frameSum=0;return;
  }
  frameCount++;frameSum+=Math.min(.040,delta);
  if(frameCount<32||frameSum<.50||now-lastQualityAt<1250)return;
  const mean=frameSum/frameCount,current=renderer.getPixelRatio();
  frameCount=frameSum=0;
  let next=current;
  if(mean>.0183){
    next=Math.max(minPixelRatio,current*clamp(Math.sqrt(.0165/mean),.79,.925));
    recoveryAt=now+14000;
  }else if(mean<.01695&&now>recoveryAt&&now-activeSince>2800&&journeyPhase==='ready'&&!burstLinear&&!windowShow.active){
    next=Math.min(maxPixelRatio,current*1.065);
    recoveryAt=now+10000;
  }
  if(Math.abs(next-current)>.022){renderer.setPixelRatio(next);lastQualityAt=now;}
}
// Small, clipped first draw before the guest has control. Use the real screen
// target so that colour-space and tone-mapping variants are reused. Do not
// capture a mirror or stamp temporary objects into the static shadow maps.
function primeCabin(){
  const lens=camera.clone(),restore=[],scissor=renderer.getScissor(new T.Vector4());
  const enabled=renderer.getScissorTest(),pending=renderer.shadowMap.needsUpdate;
  windowShow.prepare();
  scene.traverse(o=>{
    if(o.isLight)return;
    if(!o.visible||o.frustumCulled){
      restore.push([o,o.visible,o.frustumCulled]);o.visible=true;o.frustumCulled=false;
    }
  });
  try{
    renderer.shadowMap.needsUpdate=false;
    renderer.setScissor(0,0,3,3);renderer.setScissorTest(true);
    renderer.render(scene,lens);
    // The hall mirror uses a linear half-float target. Its programs differ
    // from the screen shaders, so first seeing it mid-turn used to trigger
    // hundreds of milliseconds of synchronous compilation and uploads.
    // Warm this target as well, in one clipped draw before the first visit.
    if(pierMirror){
      const target=pierMirror.getRenderTarget(),old=renderer.getRenderTarget();
      const saved=target.scissor.clone(),active=target.scissorTest;
      const visible=pierMirror.visible;
      try{
        pierMirror.visible=false;
        target.scissor.set(0,0,3,3);target.scissorTest=true;
        renderer.setRenderTarget(target);
        renderer.render(scene,lens);
      }finally{
        target.scissor.copy(saved);target.scissorTest=active;
        renderer.setRenderTarget(old);pierMirror.visible=visible;
      }
    }
  }finally{
    for(const [o,visible,cull] of restore){o.visible=visible;o.frustumCulled=cull;}
    renderer.setScissor(scissor);renderer.setScissorTest(enabled);
    renderer.shadowMap.needsUpdate=pending;
  }
}
// One camera and one depth buffer for the room, the fir and its moving album.
function renderCabin(){renderer.render(scene,camera);}
function renderFrame(now){
  requestAnimationFrame(renderFrame);
  if(contextLost||document.hidden)return;
  const busy=now-activeSince<14000||hold||keystrokes.size||route.length||!!endLook||reveal<1||
    windowShow.active||(!reduceMotion&&(burstRequested||burstLinear>0||mode==='tree'));
  const gap=journeyPhase==='welcome'?(reduceMotion?400:31):
    windowShow.active||overlay==='hearth'?0:
    overlay&&overlay!=='story'&&overlay!=='ticket'?86:busy?0:reduceMotion?110:31;
  if(now-lastNow<gap)return;
  const delta=Math.max(0,(now-lastNow)/1000),dt=Math.min(.13,delta);lastNow=now;elapsed+=dt;
  if(frameJourney(now,delta)){
    // Keep the animated mountain snapshot stable while the door is open.
    if(journeyPhase==='cinema'&&journeyTime<7)tuneQuality(now,delta,busy);
    if(!firstPaint){firstPaint=true;byId('loading').hidden=true;}
    return;
  }
  tuneQuality(now,delta,busy);
  if(windowShow.active){
    windowShow.tick(delta);
    if(!windowShow.active){stage.inert=false;clearHand();stage.focus({preventScroll:true});}
  }else{advance(dt);updateCamera();}
  tree.rotation.y=displayedSpin(dt);
  updateStarBurst(elapsed,dt);
  if(burstRequested&&burstLinear===1&&!reduceMotion&&!overlay&&!hold&&handMode!=='on'&&now-activeSince>8000&&!document.body.classList.contains('quiet-sky'))
    document.body.classList.add('quiet-sky');
  updateFestiveHall(elapsed,dt);frameMantel(dt);
  updateScene(elapsed,dt,reveal,hoverPhoto,reduceMotion);updateGiftOrnaments();tree.updateWorldMatrix(true,true);
  updateCenterFocus();
  if(!windowShow.active)trackHotspots();
  if(mouse&&!hold&&!overlay&&(handMode!=='on'||!lastSeen||mouse.t>lastSeen+45)&&(mouse.t>hoverAt||now-hoverAt>115)){
    if(now-mouse.t<2450){
      hoverAt=Math.max(now,mouse.t);aimHover(mouse.x,mouse.y,'mouse');
    }else{
      hoverPhoto=-1;mouse=null;byId('target').hidden=true;
    }
  }
  placeFloorStar();updateAmbience();
  if(toastUntil&&now>toastUntil){byId('status').classList.remove('on');toastUntil=0;}
  renderCabin();
  if(!firstPaint){firstPaint=true;byId('loading').hidden=true;}
}
stage.addEventListener('webglcontextlost',event=>{
  event.preventDefault();contextLost=true;hold=null;keystrokes.clear();spinVelocity=0;clearHand();
  byId('loading').textContent='正在恢复小屋画面…';byId('loading').hidden=false;
});
stage.addEventListener('webglcontextrestored',()=>{
  cabinReflections();renderer.shadowMap.needsUpdate=true;
  for(const card of cardGroups)card.texture.needsUpdate=true;
  contextLost=false;firstPaint=false;lastNow=performance.now();recordActivity();
});
handState('off');setGuide();buildGallery();setPhotoGroup(0,true);resize();window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{
  lastNow=performance.now();
  if(document.hidden)clearHand();
  else recordActivity();
});
// Direct views leave a normal opening of the shared file unchanged.
function enterLinkedView(){
  if(!['#room','#snow','#stars','#chat','#tree','#entry','#menu','#bar','#book'].includes(location.hash)||document.body.hasAttribute('data-flat-gift'))return;
  windowShow.cancel();
  if(journeyPhase==='welcome'){gateGeneration++;gate.hidden=true;if(waitingCamera)stopHands();waitingCamera=false;}
  if(overlay)closeOverlay(true);
  const arriving=!['ready','lighting'].includes(journeyPhase);
  completeIllumination(true);stopMotion();recordActivity();
  if(arriving){
    fireOnEntry();
    if(!quietVisit&&location.hash!=='#tree'&&!songTransport.state().track)startCabinSong('winter',{provider:'box'});
  }
  if(location.hash==='#room')return;
  if(location.hash==='#entry'){followStar('flowers');return;}
  if(location.hash==='#book'){followStar('book');return;}
  if(location.hash==='#bar'){followStar('bar');return;}
  if(location.hash==='#menu'){followStar('supper');return;}
  if(location.hash==='#tree'){illuminate();return;}
  if(location.hash==='#chat'){openChatOriginals();return;}
  if(location.hash==='#stars'){
    if(!starBurstActive())toggleScatter();
    return;
  }
  if(!memoryIndices('snow').length)return;
  const spot=roomStops.snow;
  mode='room';place='snow';focusPose=null;targetEye=spot.eye;
  Object.assign(pose,{x:spot.x,y:spot.eye,z:spot.z});
  Object.assign(pose,aim(pose,...spot.look));
  setGuide();updateCamera();openMemory('snow');
}
assetsReady.then(async()=>{
  applyFurnitureLighting(cabinMesh);
  cabinReflections();
  bindUnlitChannels();
  byId('loading').textContent='正在点亮屋里的灯…';
  // Queue independent shader programs together, then upload the geometry.
  // Use a non-blocking check when the driver exposes one.
  if(renderer.extensions.has('KHR_parallel_shader_compile')){
    windowShow.prepare();
    const roomPrograms=renderer.compileAsync(scene,camera);
    if(pierMirror){
      const saved=renderer.getRenderTarget();
      let mirrorPrograms;
      try{
        renderer.setRenderTarget(pierMirror.getRenderTarget());
        mirrorPrograms=renderer.compileAsync(scene,camera);
      }finally{renderer.setRenderTarget(saved);}
      await Promise.all([roomPrograms,mirrorPrograms]);
    }else await roomPrograms;
  }
  primeCabin();
  resetHearth();enterLinkedView();if(document.body.dataset.journey==='loading')awaitEntry();window.addEventListener('hashchange',enterLinkedView);
  lastNow=performance.now();renderer.shadowMap.needsUpdate=true;requestAnimationFrame(renderFrame);
}).catch(error=>{
  console.error(error);openWinterFallback();
});
