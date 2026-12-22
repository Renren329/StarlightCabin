// Coordinates from the mirrored front camera, in fractions of the frame.
let handSpace=null,centerSample=null,calibrateAfter=0,lastSeen=0;
let handPhase='waiting',candidatePose='',poseSince=0,lastAimTime=0;
let handPoint=null,handAim=null,handPress=null;
let lostAt=0,lastPalm=null,recentAim=null;
let cameraHandAt=null,missingSince=null;
const handPresenceGrace=650;

function handFeatures(points,aspect){
  const distance=(a,b)=>Math.hypot((points[a].x-points[b].x)*aspect,points[a].y-points[b].y);
  const palm=Math.max(.04,(distance(0,9)+distance(5,17))*.5);
  const reach=base=>distance(base,base+3)/palm;
  const beyondKnuckle=base=>(distance(0,base+3)-distance(0,base+1))/palm;
  const folded=[9,13,17].filter(base=>reach(base)<.73&&beyondKnuckle(base)<.105).length;
  const index=reach(5),extension=beyondKnuckle(5);
  // A closed fist often puts the thumb on the index. Check the other fingers first.
  const fist=index<.49&&extension<.08&&folded>=2&&distance(8,12)/palm<.60;
  const gap=distance(4,8)/palm;
  let kind='between';
  if(fist)kind='fist';
  else if(gap<.33)kind='pinch';
  else if(gap>.48&&index>.65&&extension>.105)kind='open';
  const palmX=1-(points[0].x+points[5].x+points[9].x+points[13].x+points[17].x)/5;
  const palmY=(points[0].y+points[5].y+points[9].y+points[13].y+points[17].y)/5;
  const palmOpen=kind==='open'&&[9,13,17].filter(i=>reach(i)>.66&&beyondKnuckle(i)>.15).length>=2;
  return {kind,palmOpen,gap,palm,palmX,palmY,aspect,
    x:1-lerp(points[5].x,points[8].x,.8),y:lerp(points[5].y,points[8].y,.8)};
}

function calibrateHand(f,now){
  if(f.kind!=='open'||now<calibrateAfter){centerSample=null;return false;}
  if(!centerSample||Math.hypot(f.x-centerSample.x,f.y-centerSample.y)>.048){
    centerSample={x:f.x,y:f.y,since:now};return false;
  }
  centerSample.x=lerp(centerSample.x,f.x,.20);centerSample.y=lerp(centerSample.y,f.y,.20);
  if(now-centerSample.since<300)return false;
  const x=centerSample.x,y=centerSample.y;
  const width=clamp(.155+.42*f.palm/f.aspect,.17,.235),height=clamp(.118+.28*f.palm,.14,.205);
  handSpace={x,y,left:clamp(x-.025,.055,width),right:clamp(.975-x,.055,width),
    up:clamp(y-.018,.045,height),down:clamp(.94-y,.065,height),
    offsetX:f.x-f.palmX,offsetY:f.y-f.palmY};
  centerSample=null;handPhase='aim';return true;
}
function mapHandAxis(value,center,lower,upper,size){
  const fraction=.5+.5*(value-center)/(value<center?lower:upper);
  return clamp(fraction*size,2,size-2);
}
const handButtons=new Set(['prev','next','closeDialog',
  'scatter','scatterTree','memories','musicHotspot','streetCup','ticketPhoto','takeBookmark','ticketHotspot','bookHotspot','letterHotspot','letterSong','windForLetter','readByFire']);
function gestureButton(x,y){
  const btn=activeButton(x,y);
  return btn&&!btn.disabled&&(handButtons.has(btn.id)||btn.closest("#storyPage,#placesPage,#ticketPage,#objects"))?btn:null;
}
// The other stops in the room still use the calibrated pointer.
function trackAim(f,now){
  const s=handSpace;
  const aimX=lerp(f.palmX+s.offsetX,f.x,.38),aimY=lerp(f.palmY+s.offsetY,f.y,.38);
  const x=mapHandAxis(aimX,s.x,s.left,s.right,innerWidth),y=mapHandAxis(aimY,s.y,s.up,s.down,innerHeight);
  const dt=clamp((now-lastAimTime)/1000,.015,.14);lastAimTime=now;
  if(!handPoint)handPoint={x,y};
  const distance=Math.hypot(x-handPoint.x,y-handPoint.y),diagonal=Math.hypot(innerWidth,innerHeight);
  if(distance>clamp(diagonal*.0023,2,4.5)){
    const speed=distance/(dt*diagonal),cutoff=1.55+6*smooth(.045,.77,speed);
    const alpha=1-Math.exp(-tau*cutoff*dt);
    handPoint.x=lerp(handPoint.x,x,alpha);handPoint.y=lerp(handPoint.y,y,alpha);
  }
  handAim=aimAtHandPoint(handPoint);recentAim={time:now};
  aimHover(handPoint.x,handPoint.y,'hand',handAim.button,handAim.target);
}
function aimAtHandPoint(p){
  const button=gestureButton(p.x,p.y),target=button||overlay?null:targetFor(p.x,p.y,'hand');
  return {x:p.x,y:p.y,button,target,layer:overlay,mode,group:photoGroup};
}
function actionableAim(aim){
  return !!aim?.button||(!aim?.layer&&['photo','bookmark','ticket','book','letter','music','mahjong','snow','bar','supper'].includes(aim?.target?.type));
}
function activateHand(aim){
  if(!aim||aim.layer!==overlay||aim.mode!==mode||!actionableAim(aim))return;
  if(aim.button){
    if(aim.button.isConnected&&!aim.button.disabled&&!aim.button.closest('[hidden],[inert]'))aim.button.click();
  }else{
    finishIntro();activateWorld(aim.target);
  }
}
function finishHandPress(cancelled){
  const press=handPress;
  handPress=null;
  press?.aim.button?.classList.remove('gesture-pressed');
  if(press&&!cancelled)activateHand(press.aim);
}
// The hand detector does not promise stable left/right IDs. The midpoint of
// both palms is invariant to ordering and hardly moves when a pinch closes.
let pairCursor=null;
const gestureCycle={last:'',since:0,stable:'',observed:0,switched:-Infinity};
function resetCycle(){
  gestureCycle.last=gestureCycle.stable='';gestureCycle.observed=gestureCycle.since=0;
}
function detectSpread(f,now){
  if(overlay||!tree.visible||journeyPhase!=='ready'){resetCycle();return;}
  // Pointing or pinching disarms a previous flat palm. Curling the other
  // fingers to pick a photo must not accidentally fold up the whole sky.
  if(starBurstActive()&&(handPress||f.kind==='pinch'||(f.kind==='open'&&!f.palmOpen))){
    resetCycle();return;
  }
  const cycle=gestureCycle,shape=f.kind==='fist'?'fist':f.palmOpen?'palm':'';
  if(now-cycle.observed>430)resetCycle();
  cycle.observed=now;
  if(shape!==cycle.last){cycle.last=shape;cycle.since=now;}
  if(!shape||now-cycle.since<125||shape===cycle.stable)return;
  const last=cycle.stable;
  // A quick reversal may already be steady before the previous switch
  // settles. Keep it pending so holding that pose is sufficient.
  if(last&&now-cycle.switched<460)return;
  cycle.stable=shape;
  if(!last)return;
  const opening=shape==='palm';
  if(opening===starBurstActive())return;
  finishHandPress(true);handPhase='waiting';recentAim=null;
  cycle.switched=now;
  toggleScatter();
}
function resetPair(putBack){
  const pair=pairCursor;pairCursor=null;
  if(!pair)return;
  handCursor.style.boxShadow=handCursor.style.background='';
  handCursor.hidden=true;
  handCursor.classList.remove('aimed','pinched');
  if(putBack&&pair.held>=0&&photoIndex===pair.held&&overlay==='photo'){
    closeOverlay();
  }
}
function pairedPhotoAt(x,y,prior){
  if(orbitTransition())return -1;
  // The ray selects the foremost visible sheet. Never let a previously
  // highlighted photo take precedence over a direct hit on its neighbour.
  const hit=pick(x,y);
  if(hit.type==='photo')return hit.id;
  const old=prior>=0&&treeSlots.get(prior)?.g.visible&&locatePrint(prior);
  if(old&&Math.hypot(Math.max(0,Math.abs(x-old.x)-old.w*.47),
                     Math.max(0,Math.abs(y-old.y)-old.h*.47))<6)return prior;
  // In a gap, compare distances to the edges, with a slight preference
  // for centre hits. Test visibility before pulling in a distant print.
  let best=-1,score=clamp(Math.min(innerWidth,innerHeight)*.022,10,21);
  for(const slot of cardGroups){
    if(!slot.g.visible)continue;
    const p=locatePrint(slot.id);if(!p)continue;
    const dx=Math.abs(x-p.x),dy=Math.abs(y-p.y);
    if(dx>p.w*.5+score||dy>p.h*.5+score)continue;
    const d=Math.hypot(Math.max(0,dx-p.w*.45),Math.max(0,dy-p.h*.45))+.09*Math.hypot(dx,dy);
    if(d>=score||activeButton(p.x,p.y))continue;
    const center=pick(p.x,p.y);
    if(center.type==='photo'&&center.id===slot.id){best=slot.id;score=d;}
  }
  return best;
}
// The spiral has no pointing coordinates. Use just the thumb/index span
// for the viewer, and the translation of a flat palm for rotating the room's sky.
let palmSweep=null;
const centerGrip={stage:'ready',shape:'',since:0,id:-1};
function centerMode(){
  return starBurstActive()&&(!overlay||(overlay==='photo'&&photoSourcePlace==='cloud'));
}
function resetGrip(stage='ready'){
  centerGrip.stage=stage;centerGrip.shape='';centerGrip.since=0;centerGrip.id=-1;
  palmSweep=null;
}
function centerHand(f,now){
  if(handAim||handPress||pairCursor||handPoint){
    finishHandPress(true);resetPair(false);
    handAim=handPoint=recentAim=centerSample=null;
    document.querySelector('.gesture-over')?.classList.remove('gesture-over');
    handCursor.classList.remove('aimed','pinched');
  }
  handCursor.hidden=true;handPhase='waiting';candidatePose='';hoverPhoto=-1;mouse=null;
  byId('target').hidden=true;
  if(orbitTransition()||byId('veil').classList.contains('hanging')){palmSweep=null;return;}
  const a=centerGrip;
  const shape=f.kind==='fist'?'fist':f.gap<.35?'together':f.gap>.57?'apart':'';
  if(shape!==a.shape){a.shape=shape;a.since=now;}
  const held=now-a.since;
  // Swallow the release after putting a print back, even if fingers stay
  // together until well after the flight back into the spiral has ended.
  if(a.stage==='return'){
    if(shape!=='apart'||held<55)return;
    resetGrip();
  }
  if(overlay==='photo'){
    if(shape==='together'&&held>=55){
      resetGrip('return');resetCycle();closeOverlay();
    }
    return;
  }
  if(shape==='fist'){resetGrip();return;}
  if(a.stage==='joined'){
    handPhase='pressed';
    if(centerPhotoId!==a.id){resetGrip();return;}
    if(shape==='apart'&&held>=45){
      const id=a.id;
      resetGrip();resetCycle();handPhase='waiting';hideHandFocus();openPhoto(id,'cloud');
    }
    return;
  }
  if(shape==='together'&&held>=45&&centerPhotoId>=0){
    a.id=centerPhotoId;a.stage='joined';handPhase='pressed';palmSweep=null;resetCycle();return;
  }
  if(f.palmOpen&&shape==='apart')moveGalaxy(f,now);
  else palmSweep=null;
}
function moveGalaxy(f,now){
  if(!palmSweep||now-palmSweep.at>225){
    palmSweep={x:f.palmX,y:f.palmY,edge:f.palmX,since:now,at:now,moved:now,turning:false,direction:0};
    return;
  }
  const arm=palmSweep,dt=clamp((now-arm.at)*.001,.01,.13);
  arm.at=now;
  const dx=f.palmX-arm.x,dy=f.palmY-arm.y;
  const slack=clamp(f.palm*.034,.0045,.008);
  if(!arm.turning){
    const threshold=clamp(f.palm*.103,.015,.024);
    if(Math.abs(dx)<threshold||Math.abs(dx)<Math.abs(dy)*1.18){
      const settle=1-Math.exp(-dt*(Math.abs(dy)>.035?12:1.6));
      arm.x+=dx*settle;arm.y+=dy*settle;return;
    }
    if(now-arm.since<55)return;
    arm.edge=arm.x+Math.sign(dx)*(threshold-slack);
    // A slow sweep can land within 1/1000 of the threshold. Give it a
    // fresh stop timer instead of discarding the motion as an old pause.
    arm.turning=true;arm.moved=now;mouse=null;
  }
  const step=f.palmX-arm.edge;
  if(Math.abs(step)>slack+.001){
    const displacement=step-Math.sign(step)*slack;
    arm.edge+=displacement;arm.direction=Math.sign(displacement);arm.moved=now;
    const gain=1.32+1.06*smooth(.22,.77,Math.abs(displacement)/dt);
    const amount=clamp(displacement*gain,-dt*1.35,dt*1.35);
    spin+=amount;
    if(!reduceMotion){
      arm.unshown=clamp((arm.unshown||0)+amount,-.078,.078);
      arm.period=clamp(lerp(arm.period||.044,dt,.26),.028,.060);
      arm.remaining=arm.period;
    }
    spinVelocity=0;
  }else if(now-arm.moved>=110){
    arm.x=arm.edge=f.palmX;arm.y=f.palmY;arm.turning=false;
  }
}
// The camera reports less often than the display refreshes. Distribute
// one measured movement over those frames, never extrapolate past the hand.
function displayedSpin(dt){
  const a=palmSweep;
  if(!a?.turning||!a.remaining||hold||overlay||!burstRequested)return spin;
  const fraction=Math.min(1,dt/a.remaining);
  a.remaining=Math.max(0,a.remaining-dt);
  a.unshown*=1-fraction;
  return spin-a.unshown;
}
function acceptCameraHands(all,now){
  if(document.body.dataset.fireworks||journeyPhase!=='ready'){
    if(lastSeen||pairCursor||handPress)clearHand();
    return;
  }
  if(!all?.length){missingHand(now);return;}
  if(!Array.isArray(all[0])){acceptHand(all,now);return;}
  if(handMode!=='on'||document.hidden||contextLost)return;
  if(hold||paperPointer||detailTouches.size){clearHand();return;}
  if(centerMode()){
    // The detector can reorder two hands. Keep using the same palm
    // without introducing a second pointing mode.
    let primary=all[0];
    if(all.length>1&&lastPalm){
      const distance=p=>{const f=handFeatures(p,4/3);return Math.hypot(f.palmX-lastPalm.x,f.palmY-lastPalm.y);};
      if(distance(all[1])<distance(primary))primary=all[1];
    }
    acceptHand(primary,now);return;
  }
  if(all.length<2||(!pairCursor&&overlay)||!tree.visible||journeyPhase!=='ready'){
    if(pairCursor&&now-pairCursor.last<340)return;
    if(pairCursor)clearHand();
    acceptHand(all[0],now);return;
  }
  missingSince=null;cameraHandAt=now;lostAt=0;lastSeen=now;recordActivity();
  const [a,b]=all.map(p=>handFeatures(p,(video.videoWidth||4)/(video.videoHeight||3)));
  const cx=(a.palmX+b.palmX)/2,cy=(a.palmY+b.palmY)/2;
  const x=mapHandAxis(cx,.50,.208,.208,innerWidth);
  const y=mapHandAxis(cy,.54,.262,.262,innerHeight);
  if(!pairCursor){
    finishHandPress(true);resetCycle();resetGrip();handAim=handPoint=recentAim=null;
    document.querySelector('.gesture-over')?.classList.remove('gesture-over');
    pairCursor={x,y,last:now,held:-1,target:-1,pose:'',since:now,blocked:false};
  }
  const pair=pairCursor,delta=clamp(now-pair.last,8,150);pair.last=now;
  const pinched=f=>f.kind==='pinch'||(f.kind==='between'&&f.gap<.37);
  const pinch=pinched(a)&&pinched(b),free=a.gap>.48&&b.gap>.48;
  const pose=pinch?'pinch':free?'free':'transition';
  if(pair.pose!==pose){pair.pose=pose;pair.since=now;}
  if(pair.held>=0){
    if(overlay!=='photo'||photoIndex!==pair.held){resetPair(false);return;}
    if(free&&now-pair.since>=90){
      resetPair(true);handPhase='waiting';drawHand(all[0],now,all[1]);return;
    }
    handCursor.hidden=true;
  }else{
    if(overlay){resetPair(false);return;}
    const dist=Math.hypot(pair.x-x,pair.y-y);
    const damping=1-Math.exp(-delta*(.006+.016*smooth(3,75,dist)));
    if(!pinched(a)&&!pinched(b)||pair.target<0){
      if(dist>2){pair.x=lerp(pair.x,x,damping);pair.y=lerp(pair.y,y,damping);}
      pair.target=pairedPhotoAt(pair.x,pair.y,pair.target);
    }
    const point=pair.target>=0?locatePrint(pair.target):null;
    if(!point||orbitTransition())pair.target=-1;
    handPhase='aim';handCursor.hidden=false;
    handCursor.style.left=(point?.x??pair.x)+'px';handCursor.style.top=(point?.y??pair.y)+'px';
    handCursor.style.background='radial-gradient(circle,#fff 0 12%,#ffda7c 18%,#ffb04944 50%,transparent 70%)';
    handCursor.style.boxShadow=point?'0 0 0 4px #ffdf8938,0 0 24px 6px #ffb940bf':'0 0 13px 3px #f8bc6288';
    handCursor.classList.toggle('pinched',pinch);
    aimHover(point?.x??pair.x,point?.y??pair.y,'hand',null,point?{type:'photo',id:pair.target}:{type:'empty'});
    if(free)pair.blocked=false;
    if(pinch&&now-pair.since>=95&&!pair.blocked){
      if(pair.target>=0){
        pair.held=pair.target;handPhase='pressed';handCursor.hidden=true;
        byId('target').hidden=true;hoverPhoto=-1;
        openPhoto(pair.held,starBurstActive()?'cloud':'tree');
      }else pair.blocked=true;
    }
  }
  drawHand(all[0],now,all[1]);
}

function clearHand(){
  resetCycle();resetPair(true);resetGrip();
  hideHandFocus();
  finishHandPress(true);handPhase='waiting';candidatePose='';poseSince=0;centerSample=null;
  handPoint=null;handAim=null;recentAim=null;lastAimTime=0;lastSeen=0;lostAt=0;lastPalm=null;
  handCursor.hidden=true;handCursor.classList.remove('aimed','pinched');
  document.querySelector('.gesture-over')?.classList.remove('gesture-over');
  hoverPhoto=-1;byId('target').hidden=true;drawHand(null);
}
function recenterHand(){
  clearHand();handSpace=null;calibrateAfter=performance.now()+350;
}
function missingHand(now){
  if(missingSince===null)missingSince=now;
  // Release the automatic clock only after sustained absence. A single
  // missed detection cannot start the spiral underneath a pointing hand.
  if(cameraHandAt!==null&&now-cameraHandAt>=handPresenceGrace){
    cameraHandAt=null;resetGrip();
  }
  // Start each newly visible hand at rest, even after a one-frame dropout.
  palmSweep=null;
  if(lastSeen){
    lostAt ||= now;
    if(now-lastSeen>135)handCursor.hidden=true;
    if(now-lastSeen>(pairCursor?440:handPress?185:300)){
      const returning=centerMode()&&centerGrip.stage==='return';
      clearHand();
      if(returning)resetGrip('return');
    }
  }
  drawHand(null,now);
}
function acceptHand(points,now){
  if(handMode!=='on'||document.hidden||contextLost)return;
  missingSince=null;cameraHandAt=now;
  if(hold||paperPointer||detailTouches.size){clearHand();drawHand(points,now);return;}
  const f=handFeatures(points,(video.videoWidth||4)/(video.videoHeight||3));
  const jump=lastPalm&&Math.hypot(f.palmX-lastPalm.x,f.palmY-lastPalm.y)>.24;
  if(jump)palmSweep=null;
  if(lastSeen&&((jump&&!centerMode())||now-lastSeen>(lostAt?240:700))){
    const returning=centerMode()&&centerGrip.stage==='return'&&now-lastSeen<handPresenceGrace;
    clearHand();
    if(returning)resetGrip('return');
  }
  lostAt=0;lastSeen=now;lastPalm={x:f.palmX,y:f.palmY};recordActivity();
  detectSpread(f,now);
  if(centerMode()){
    centerHand(f,now);drawHand(points,now);return;
  }
  resetGrip();
  if(!handSpace&&!calibrateHand(f,now)){drawHand(points,now);return;}
  if(f.kind!==candidatePose){candidatePose=f.kind;poseSince=now;}
  const held=now-poseSince;
  if(handPress){
    const press=handPress;
    const cancelled=press.aim.layer!==overlay||press.aim.mode!==mode||f.kind==='fist'||
      Math.hypot(f.palmX-press.x,f.palmY-press.y)>.14;
    const released=f.gap>.65||f.kind==='open'&&held>=38;
    if(cancelled||released){handPhase='waiting';finishHandPress(cancelled);}
  }else if(f.kind==='open'&&(handPhase==='aim'||held>=65)){
    handPhase='aim';trackAim(f,now);
  }else if(handPhase==='aim'&&f.kind==='pinch'&&(f.gap<.225||held>=42)){
    if(actionableAim(handAim)&&recentAim&&now-recentAim.time<700){
      handPress={aim:handAim,x:f.palmX,y:f.palmY};handPhase='pressed';
      handAim.button?.classList.add('gesture-pressed');
    }else handPhase='waiting';
  }else if(f.kind==='fist'&&held>=80){
    handPhase='waiting';handPoint=handAim=recentAim=null;hoverPhoto=-1;byId('target').hidden=true;
    document.querySelector('.gesture-over')?.classList.remove('gesture-over');
  }
  if(handMode!=='on')return;
  handCursor.hidden=!handPoint||handPhase==='waiting';
  if(handPoint){
    handCursor.style.left=handPoint.x+'px';handCursor.style.top=handPoint.y+'px';
  }
  handCursor.classList.toggle('pinched',handPhase==='pressed');
  drawHand(points,now);
}
