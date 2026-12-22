const memoryPlaces=window.winterMemoryPlaces;
const storyHints=Object.fromEntries(Object.entries(memoryPlaces).map(([id,s])=>[id,s.action]));
let activeMemory='',memorySequence=[],lastStoryButton=null;
// Opening the physical box is the story beat. A silent visit or a failed
// decoder should never prevent the visitor from opening the letter.
let boxOpened=false,mantelMix=0,lidMix=0;
function frameMantel(dt){
  const watch=overlay==='hearth';
  if(!watch&&!mantelMix)return;
  // The walk remains untouched. Ease closer to the letter and its clockwork
  // neighbour for this one beat, keeping both on a narrow screen too.
  if(windowShow.active||starBurstActive()||journeyPhase!=='ready'){mantelMix=0;return;}
  mantelMix=reduceMotion?Number(watch):clamp(mantelMix+(watch?1:-1)*dt/.82,0,1);
  const m=smooth(0,1,mantelMix);
  lidMix=reduceMotion?Number(watch&&boxOpened):clamp(lidMix+(watch&&boxOpened?1:-1)*dt/1.12,0,1);
  const lift=smooth(0,1,lidMix);
  const half=Math.tan(camera.fov*Math.PI/360);
  const back=clamp(.69/Math.max(.1,half*camera.aspect),.91,2.20);
  const at=V(fireX+.205+lift*.072,1.94+back*.257+lift*.32,rear+.58+back-lift*.11);
  const pitch=-Math.atan((at.y-1.908)/(back-lift*.11))-Math.atan(half*.205);
  camera.position.lerp(at,m);
  camera.rotation.set(lerp(camera.rotation.x,pitch,m),camera.rotation.y+wrap(-camera.rotation.y)*m,0,'YXZ');
  camera.updateMatrixWorld();
}
function resetHearth(){
  boxOpened=false;
  byId('readByFire').hidden=true;
  byId('letterHotspot').querySelector('span').textContent='先开八音盒';
  document.body.removeAttribute('data-wound');
  const link=byId('trailList').querySelector('[data-star=letter]');
  if(link){link.title='前往壁炉 · 先打开八音盒';link.setAttribute('aria-label',link.title);}
}
function playMusicBox(){
  finishIntro();
  boxOpened=true;document.body.dataset.wound='true';
  byId('letterHotspot').querySelector('span').textContent='拆开信';
  const link=byId('trailList').querySelector('[data-star=letter]');
  link.title='拆开壁炉边的信';link.setAttribute('aria-label',link.title);
  byId('readByFire').hidden=false;window.lightCabinStar('music');
  if(!quietVisit)startCabinSong('hearthTrack',{provider:giftSettings.tracks.hearthTrack?'local':'box'});
}
function prepareEnvelope(){
  const b=byId('windForLetter');
  b.querySelector('span').textContent=quietVisit?'打开八音盒 · 静音':'打开八音盒';
  byId('hearthHint').textContent='先打开八音盒，再拆开这封信。';
  b.onclick=()=>{
    if(!boxOpened){
      playMusicBox();
      byId('hearthHint').textContent=quietVisit?'八音盒打开了。':'让《'+trackList[1].title+'》陪你读这封信。';
      b.querySelector('use').setAttribute('href','#i-mail');
      b.querySelector('span').textContent='拆开信';
      return;
    }
    showOverlay('letter');
  };
  b.querySelector('use').setAttribute('href','#i-music');
}
byId('readByFire').onclick=()=>showOverlay('letter');
byId('finishCoffee').onclick=()=>{if(overlay==='ticket')finishCups();};
const coffeeSeen=new Set();
let coffeeOpeningTap=null;
// A second tap aimed at the same cup can land on the newly shown backdrop
// or its buttons. Leave deliberate taps elsewhere and keyboard clicks alone.
byId('veil').addEventListener('click',event=>{
  if(overlay!=='ticket'||!coffeeOpeningTap||!event.detail)return;
  const tap=coffeeOpeningTap;coffeeOpeningTap=null;
  if(performance.now()-tap.at<400&&Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<26){
    event.preventDefault();event.stopImmediatePropagation();
  }
},true);
function finishCups(){
  dismiss();clearHand();stage.inert=true;
  windowShow.start();
}
function toggleScatter(){
  finishIntro();
  if(starBurstActive()){restoreRoom();return;}
  if(mode!=='tree')focusPose={...pose};
  mode='tree';place='tree';targetEye=roomPose.y;
  keystrokes.clear();hoverPhoto=-1;spinVelocity=0;mouse=null;
  byId('target').hidden=true;
  const {x,z,yaw,pitch}=roomPose;
  // Travel only if the visitor has left the view where the tree was lit.
  if(!moveTo(x,z,{yaw,pitch}))Object.assign(pose,roomPose);
  setStarBurst(true);setGuide();
}
byId('scatter').onclick=toggleScatter;
byId('scatterTree').onclick=toggleScatter;

let resumeSpread=null,moveSpread=null;
const storyStage=byId('storyStage');
const storyLead=byId('storyLead');
const visitedPlaces=new Set();
function memoryIndices(key){
  return window.cabinPhotoSlots(photos,key);
}
function storyPart(tag,parent,css,text){
  const part=document.createElement(tag);
  if(css)part.className=css;
  if(text)part.textContent=text;
  parent.append(part);
  return part;
}
function storyImage(button,index,full=false){
  const photo=photos[index],image=storyPart('img',button);
  image.alt=photo.name;image.draggable=false;
  image.src=full?photoSource(photo):photo.thumb||photoSource(photo);
  return image;
}
function memoryPrint(index,button){
  if(activeMemory==='supper')triggerFestiveAction('supper');
  lastStoryButton=button;visitedPlaces.add(activeMemory);
  openPhoto(index,'memory');
}
function showMemoryMap(){
  finishIntro();
  const cards=byId('placeCards');cards.replaceChildren();
  for(const [key,place] of Object.entries(memoryPlaces)){
    const sequence=memoryIndices(key);
    if(!sequence.length)continue;
    const card=storyPart('button',cards,'place-card');
    card.dataset.go=key;
    const cover=sequence[0];
    storyImage(card,cover??sequence[0]);
    const label=storyPart('span',card);
    storyPart('strong',label,'',place.label);
    storyPart('small',label,'',place.action);
    if(visitedPlaces.has(key))storyPart('span',card,'visited','✓').setAttribute('aria-label','已看过');
    card.onclick=()=>visitStory(key);
  }
  const n=cards.childElementCount;
  if(!n){notice('照片都在树上。可在「玩法 → 换照片」里选择其他位置。');return;}
  byId('placesTitle').textContent=n===5?'五处回忆':n?'小屋里的回忆':'逛逛小屋';
  showOverlay('places');
}
function visitStory(key){
  if(typeof followStar==='function'&&document.body.dataset.journey==='ready')followStar(key);
  else if(key==='letter')gotoLocation('fire',()=>showOverlay('letter'));
  else gotoLocation(key,key==='window'?null:()=>openMemory(key));
}
function resumeMemory(){
  const n=memorySequence.indexOf(photoIndex);
  if(n>=0)resumeSpread?.(n);
  showOverlay(activeMemory==='window'?'ticket':'story');
  if(lastStoryButton?.isConnected)lastStoryButton.focus({preventScroll:true});
}
function openCups(event){
  coffeeSeen.clear();
  coffeeOpeningTap=event?{x:event.clientX,y:event.clientY,at:performance.now()}:null;
  const [street,desk]=memorySequence,paired=desk!==undefined;
  byId('ticketPage').querySelector('h2').textContent=paired?memoryPlaces.window.title:'杯底的照片';
  byId('ticketNote').textContent='点击照片翻看回忆，看完后点「看完了」。';
  const bind=(id,index)=>{
    const button=byId(id);button.hidden=index===undefined;
    const image=button.querySelector('img');image.removeAttribute('src');
    if(button.hidden)return;
    image.src=photoSource(photos[index]);image.alt=photos[index].name;
    button.onclick=()=>memoryPrint(index,button);
  };
  bind('streetCup',paired?street:undefined);bind('ticketPhoto',paired?desk:memorySequence[0]);
  resumeSpread=n=>{lastStoryButton=byId(paired&&memorySequence[n]===street?'streetCup':'ticketPhoto');};
  if(paired){
    byId('streetCup').querySelector('span').textContent=photos[street].name;
    byId('ticketPhoto').querySelector('span').textContent=photos[desk].name;
  }
  const empty=!memorySequence.length;
  byId('ticketPage').querySelector('.cup-pair').hidden=empty;
  byId('finishCoffee').firstChild.textContent=empty?'看烟花 ':'看完了 ';
  if(empty){
    byId('ticketPage').querySelector('h2').textContent='窗边的冬夜';
    byId('ticketNote').textContent='拿起咖啡，抬头看看窗外。';
  }
  showOverlay('ticket');
}
function playMemorySound(kind){
  if(!ambientEnabled||!audioContext)return;
  const t=audioContext.currentTime;
  // Two rims meet almost together. Each has its own inharmonic overtones and decay.
  const notes=kind==='bar'?[
    [1294,0,.038,1.13],[1322,.003,.032,.94],[2463,0,.021,.64],[3417,.001,.013,.36],
    [4228,.003,.010,.18],[7231,0,.007,.047]
  ]:[988,1318,1568,1975].map((hz,i)=>[hz,.112*i,.024/(i+1),.75]);
  for(const [hz,delay,level,length] of notes){
    const osc=audioContext.createOscillator(),g=audioContext.createGain(),at=t+delay,end=at+length;
    osc.frequency.value=hz;
    g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(level,at+.002);
    g.gain.exponentialRampToValueAtTime(.0001,end);
    osc.connect(g).connect(audioContext.destination);osc.start(at);osc.stop(end+.02);
    osc.onended=()=>{osc.disconnect();g.disconnect();};
  }
}
function showMahjong(){
  storyLead.textContent='点开桌上的照片，看看那天的故事。';
  const pair=storyPart('div',storyStage,'felt-prints');
  for(const index of memorySequence){
    const print=storyPart('button',pair);
    storyImage(print,index,true);
    print.onclick=()=>memoryPrint(index,print);
  }
  resumeSpread=n=>{lastStoryButton=pair.children[n];};
}
function showSnow(){
  let selected=0;
  const globe=storyPart('button',storyStage,'glass-ball');
  const image=storyImage(globe,memorySequence[0],true);
  const caption=storyPart('span',globe,'snow-caption');
  globe.onclick=()=>memoryPrint(memorySequence[selected],globe);
  const shake=storyPart('button',storyStage,'story-action','摇一摇，换一张');
  shake.hidden=memorySequence.length<2;
  const display=n=>{
    selected=n;
    const p=photos[memorySequence[selected]];
    image.src=photoSource(p);image.alt=p.name;caption.textContent=p.name;
    storyLead.textContent=String(selected+1).padStart(2,'0')+'  /  '+String(memorySequence.length).padStart(2,'0');
    globe.setAttribute('aria-label','查看原图，'+p.name);
  };
  display(0);resumeSpread=display;
  moveSpread=step=>{
    if(memorySequence.length<2)return;
    playMemorySound('snow');shakeSnowGlobe();
    display((selected+step+memorySequence.length)%memorySequence.length);
    if(!reduceMotion){
      globe.getAnimations().forEach(a=>a.cancel());image.getAnimations().forEach(a=>a.cancel());
      globe.animate([{rotate:'0deg'},{rotate:'-6deg'},{rotate:'5deg'},{rotate:'-3deg'},{rotate:'0deg'}],{duration:580});
      image.animate([{opacity:.3},{opacity:1}],{duration:560});
    }
  };
  shake.onclick=()=>moveSpread(1);
}
function showBar(){
  let selected=0;
  const preview=storyPart('button',storyStage,'bar-preview');
  const image=storyImage(preview,memorySequence[0],true);
  preview.onclick=()=>memoryPrint(memorySequence[selected],preview);
  const strip=storyPart('div',storyStage,'bar-strip');
  const controls=storyPart('div',storyStage,'bar-controls');
  const prev=storyPart('button',controls,'bar-prev','上一张');
  const counter=storyPart('span',controls,'bar-count');
  const next=storyPart('button',controls,'bar-next','下一张');
  prev.hidden=next.hidden=memorySequence.length<2;
  prev.onclick=()=>moveSpread(-1);next.onclick=()=>moveSpread(1);
  counter.setAttribute('aria-live','polite');
  strip.style.setProperty('--count',memorySequence.length);
  const buttons=memorySequence.map((index,i)=>{
    const mark=storyPart('button',strip);
    storyImage(mark,index);
    mark.onclick=()=>display(i,true);
    return mark;
  });
  const display=(n,animate=false)=>{
    selected=n;
    const p=photos[memorySequence[n]];
    image.src=photoSource(p);image.alt=p.name;
    storyLead.textContent=p.name;
    counter.textContent=String(n+1).padStart(2,'0')+' / '+String(memorySequence.length).padStart(2,'0');
    preview.setAttribute('aria-label','查看原图，'+p.name);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    if(animate&&!reduceMotion){
      image.getAnimations().forEach(a=>a.cancel());
      image.animate([{opacity:.42},{opacity:1}],{duration:255});
    }
  };
  display(0);resumeSpread=display;
  moveSpread=step=>display((selected+step+memorySequence.length)%memorySequence.length,true);
  const cheers=storyPart('button',controls,'story-action','碰个杯');
  cheers.onclick=()=>triggerFestiveAction('bar');
}
function showSupper(){
  storyLead.textContent='把回忆摆上餐桌';
  const pages=[];
  // Never leave a single photo stranded on the last page.
  for(let start=0;start<memorySequence.length;){
    const size=memorySequence.length-start===5?3:4;
    pages.push(memorySequence.slice(start,start+size));start+=size;
  }
  let current=0;
  const sheet=storyPart('div',storyStage,'supper-spread');
  const turns=storyPart('div',storyStage,'supper-turns');
  const prev=storyPart('button',turns,'','‹　上页');
  const mark=storyPart('span',turns);mark.setAttribute('aria-live','polite');
  const next=storyPart('button',turns,'','下页　›');
  function render(n,animate=false){
    const back=n<current;
    current=n;
    sheet.replaceChildren();
    sheet.dataset.count=pages[n].length;
    pages[n].forEach(index=>{
      const dish=storyPart('button',sheet);
      const photo=photos[index];
      if(photo.height>photo.width)dish.className='portrait';
      storyImage(dish,index,true);
      const label=storyPart('span',dish);
      storyPart('i',label,'',String(memorySequence.indexOf(index)+1).padStart(2,'0'));
      storyPart('span',label,'',photos[index].name);
      dish.onclick=()=>memoryPrint(index,dish);
    });
    mark.textContent=(n+1)+'  /  '+pages.length;
    prev.disabled=n===0;next.disabled=n===pages.length-1;
    next.textContent=next.disabled?'到底了':'下页　›';
    if(animate&&!reduceMotion){
      sheet.getAnimations().forEach(a=>a.cancel());
      sheet.style.transformOrigin=back?'right':'left';
      sheet.animate([
        {transform:'perspective(740px) rotateY('+(back?-16:16)+'deg)',filter:'brightness(.78)',opacity:.55},
        {transform:'perspective(740px) rotateY(0deg)',filter:'brightness(1)',opacity:1}
      ],{duration:305,easing:'cubic-bezier(.22,.6,.4,1)'});
    }
  }
  render(0);
  resumeSpread=n=>{
    const id=memorySequence[n],page=pages.findIndex(row=>row.includes(id));
    if(page>=0&&current!==page)render(page);
    lastStoryButton=sheet.children[pages[current].indexOf(id)];
  };
  moveSpread=step=>{
    const to=current+step;
    if(to<0||to>=pages.length)return;
    triggerFestiveAction('supper');
    render(to,true);
  };
  prev.onclick=()=>moveSpread(-1);next.onclick=()=>moveSpread(1);
}
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||overlay!=='story'||!moveSpread||event.isComposing)return;
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();
  moveSpread(event.key==='ArrowLeft'?-1:1);
});
// Keep a swipe on the paper even if it starts in a gutter. Remember the
// furthest motion so that dragging back to the start never becomes a tap.
let storyTouch=null,swiped=false;
const memoryPaper=byId('storyPage');
memoryPaper.addEventListener('pointerdown',event=>{
  if(!event.isPrimary){storyTouch=null;swiped=true;return;}
  swiped=false;
  if(event.button!==0||!moveSpread)return;
  const target=event.target.closest('button')||memoryPaper;
  target.setPointerCapture(event.pointerId);
  storyTouch={x:event.clientX,y:event.clientY,id:event.pointerId};
});
memoryPaper.addEventListener('pointermove',event=>{
  if(storyTouch?.id!==event.pointerId||swiped)return;
  swiped=Math.hypot(event.clientX-storyTouch.x,event.clientY-storyTouch.y)>12;
});
memoryPaper.addEventListener('pointercancel',()=>{storyTouch=null;swiped=true;});
memoryPaper.addEventListener('pointerup',event=>{
  if(storyTouch?.id!==event.pointerId)return;
  const start=storyTouch;storyTouch=null;
  if(overlay!=='story'||!moveSpread)return;
  const dx=event.clientX-start.x,dy=event.clientY-start.y;
  swiped=swiped||Math.hypot(dx,dy)>12;
  if(Math.abs(dx)>Math.max(42,Math.abs(dy)*1.6))moveSpread(dx<0?1:-1);
});
storyStage.addEventListener('click',event=>{
  if(swiped&&event.detail){event.preventDefault();event.stopPropagation();}
  swiped=false;
},true);
function openMemory(key,event){
  finishIntro();
  if(key==='window'){
    if(walkingToCoffee())return;
    if(!besideCoffee()){
      if(!gotoLocation('window'))notice('路被挡住了，换个位置再试试。');
      return;
    }
  }
  storyTouch=null;swiped=false;
  activeMemory=key;memorySequence=memoryIndices(key);lastStoryButton=null;resumeSpread=moveSpread=null;
  if(memorySequence.length||key==='window'){visitedPlaces.add(key);window.lightCabinStar?.(key);}
  if(key==='window'){openCups(event);return;}
  if(!memorySequence.length){notice('这里还没有照片。可以在「玩法 → 换照片」里添加。');return;}
  byId('storyTitle').textContent=memoryPlaces[key].title;
  storyStage.replaceChildren();storyStage.className='';
  byId('storyPage').dataset.memory=key;
  triggerFestiveAction(key);
  ({mahjong:showMahjong,snow:showSnow,bar:showBar,supper:showSupper})[key]();
  showOverlay('story');
  byId('dialog').scrollTop=0;
}
function syncMemories(){
  visitedPlaces.clear();lastStoryButton=null;activeMemory='';memorySequence=[];resumeSpread=moveSpread=null;
  const onFelt=memoryIndices('mahjong').length;
  for(const face of festiveMoves?.prints||[])face.visible=face.userData.source-2<onFelt;
  const keys=Object.keys(memoryPlaces).filter(k=>memoryIndices(k).length);
  byId('memories').lastChild.textContent=keys.length===5?'五处回忆':'逛小屋';
  for(const key of Object.keys(festiveObjects)){
    const enabled=keys.includes(key);
    byId(key+'Hotspot').textContent=enabled?memoryPlaces[key].action:'这里还没有照片';
  }
  byId('placeCards').replaceChildren();
  storyStage.replaceChildren();
  byId('ticketPage').querySelectorAll('img').forEach(img=>img.removeAttribute('src'));
}
byId('memories').onclick=showMemoryMap;
for(const key of Object.keys(memoryPlaces)){
  if(key!=='window')byId(key+'Hotspot').onclick=()=>openMemory(key);
}
syncMemories();
