let printFlight=null,flightToken=0,photoSourcePlace='',detailScale=1,detailX=0,detailY=0;
const themePicker=byId('galleryTheme'),galleryQuery=byId('galleryQuery');
let galleryEntries=[],galleryMatches=[],galleryShown=[],galleryFromBook=false,chatIds=[];
function searchText(value){return value.normalize('NFKC').trim().toLowerCase();}
function filterGallery(){
  const theme=themePicker.value,query=searchText(galleryQuery.value);
  const terms=query?query.split(/\s+/).map(t=>/^#?\d{1,3}$/.test(t)?Number(t.replace('#','')):t):[];
  const matches=galleryEntries.filter(entry=>(!theme||entry.theme===theme)&&terms.every(t=>typeof t==='number'?entry.id+1===t:entry.text.includes(t)));
  const grid=byId('gallery');
  // Refining a query often leaves the same results. Keep those elements (and
  // any decoded single-photo preview) in place. An edit creates new entries.
  if(matches.length!==galleryShown.length||matches.some((entry,i)=>entry!==galleryShown[i])){
    if(galleryShown.length===1){
      const prev=galleryShown[0];
      if(prev.thumb)prev.button.firstElementChild.src=prev.thumb;
    }
    if(matches.length===1&&matches[0].thumb){
      matches[0].button.firstElementChild.src=photoSource(photos[matches[0].id]);
    }
    galleryShown=matches;galleryMatches=matches.map(entry=>entry.id);
    grid.replaceChildren(...matches.map(entry=>entry.button));
  }
  let countText=(theme||query?'找到 ':'共 ')+matches.length+' 张';
  if(!matches.length){
    countText=galleryEntries.length?'没有找到照片。试试更短的关键词。':'树上还没有照片。';
    if(theme)countText='这个主题里没有找到照片。可以换个关键词，或切回全部主题。';
  }
  const label=byId('galleryCount');
  if(label.textContent!==countText)label.textContent=countText;
  if(overlay==='list')grid.scrollTop=0;
}
function buildGallery(){
  // Recompute on edit/import. The shortcut spans locations without moving any prints.
  chatIds=[];
  byId('chatOriginals').hidden=!chatIds.length;
  galleryEntries=photos.flatMap((p,i)=>{

    const button=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
    img.alt='';img.loading='lazy';img.decoding='async';img.src=p.thumb||photoSource(p);
    if(chatIds.includes(i))img.className='chat-image';
    label.dataset.number=String(i+1).padStart(3,'0');
    label.textContent=p.name;button.append(img,label);
    button.onclick=()=>openPhoto(i,'album');
    return [{id:i,button,thumb:p.thumb,theme:null,text:searchText(p.name+' '+p.place)}];
  });
  const present=new Set(galleryEntries.map(p=>p.theme)),choices=Object.keys(photoThemes).filter(theme=>present.has(theme));
  themePicker.replaceChildren(new Option('全部主题',''),...choices.map(theme=>new Option(theme,theme)));
  themePicker.hidden=!choices.length;galleryQuery.value='';galleryFromBook=false;filterGallery();
}
themePicker.addEventListener('change',filterGallery);galleryQuery.addEventListener('input',filterGallery);
galleryQuery.addEventListener('keydown',event=>{
  if(event.key!=='Enter'||event.isComposing||event.keyCode===229||galleryMatches.length!==1)return;
  event.preventDefault();
  openPhoto(galleryMatches[0],'album');
});
function openChatOriginals(){
  if(!chatIds.length)return;
  galleryFromBook=overlay==='list'&&!byId('takeBookmark').hidden;
  openPhoto(chatIds[0],'chat');
}
byId('chatOriginals').onclick=openChatOriginals;
function bookIndices(){
  return window.cabinPhotoSlots(photos,'book');
}
function photoSequence(){
  if(photoSourcePlace==='book')return bookIndices();
  if(photoSourcePlace==='wall')return wallSequence;
  if(photoSourcePlace==='chat')return chatIds;
  if(photoSourcePlace==='memory')return memorySequence;
  if(photoSourcePlace==='cloud')return starBurstPhotoIds();
  return photoSourcePlace==='album'?galleryMatches:treePhotoIds;
}
function stepPhoto(step){
  if(overlay!=='photo'||byId('veil').classList.contains('hanging'))return;
  const sequence=photoSequence(),i=sequence.indexOf(photoIndex),n=sequence.length;
  if(i<0||n<2)return;
  if(photoSourcePlace==='memory'&&activeMemory==='supper'&&(i+step<0||i+step>=n))return;
  openPhoto(sequence[(i+step+n)%n],undefined,step);
  if(!reduceMotion&&paper.animate){
    printFlight=paper.animate([{transform:'translateX('+(step>0?32:-32)+'px)',opacity:.65},{transform:'none',opacity:1}],
      {duration:175,easing:'cubic-bezier(.2,.67,.26,1)'});
  }
}
const viewport=byId('photoView'),paper=byId('photoImg');
paper.decoding='async';
// Decode one likely page ahead, never the full album. Coalesce rapid key
// repeats, and keep speculative work away from the start of the animation.
let nextPrintTimer=0,nextPrintImage=null;
function cancelNextPrint(){
  clearTimeout(nextPrintTimer);nextPrintImage=null;
}
function prepareNextPrint(sequence,position,direction,isMenu){
  const count=sequence.length,next=position+direction;
  if(position<0||count<2||(isMenu&&(next<0||next>=count)))return;
  const candidate=photos[sequence[(next+count)%count]];
  // Only known-size originals fit the speculative decode budget (16 MiB).
  if(!candidate?.width||!candidate.height||candidate.width*candidate.height>4194304)return;
  nextPrintTimer=setTimeout(()=>{
    if(overlay!=='photo'||document.hidden||!paper.complete)return;
    const image=nextPrintImage=new Image();
    image.decoding='async';image.src=photoSource(candidate);
    image.decode?.().catch(()=>{if(nextPrintImage===image)nextPrintImage=null;});
  },140);
}
let paperPointer=null,previousPair=null,lastTap=null,nativeScale=0;
const detailTouches=new Map();
let sheetWidth=1,sheetHeight=1,viewWidth=1,viewHeight=1;
function sizePrint(){
  if(overlay!=='photo')return;
  const p=photos[photoIndex];
  const w=p.width||paper.naturalWidth||1000,h=p.height||paper.naturalHeight||750;
  const vw=viewport.clientWidth,vh=viewport.clientHeight;
  // The whole original fits inside the visible frame. Small chat bubbles need
  // some enlargement for legibility without stretching across a large monitor.
  const scale=Math.min((vw-4)/w,(vh-4)/h,3);
  const width=Math.max(1,w*scale),height=Math.max(1,h*scale);
  if(sheetWidth===width&&sheetHeight===height&&viewWidth===vw&&viewHeight===vh)return;
  viewWidth=vw;viewHeight=vh;sheetWidth=width;sheetHeight=height;
  paper.style.width=sheetWidth+'px';paper.style.height=sheetHeight+'px';
  // Let the heading and note follow a short print without moving the controls.
  byId('photoPage').style.setProperty('--caption-lift',Math.max(0,(viewHeight-sheetHeight)/2-4)+'px');
  paintDetail();
}
// Resizing the window can deliver a new canvas size before the responsive
// rules for the overlay have settled. Refit to the final, visible frame.
if(typeof ResizeObserver==='function')new ResizeObserver(sizePrint).observe(viewport);
function stopFlight(){
  flightToken++;if(printFlight){printFlight.cancel();printFlight=null;}
  viewport.classList.remove('flying');
  byId('veil').classList.remove('hanging');
}
function printOrigin(button){
  const frame=button?.querySelector('img')?.getBoundingClientRect();
  if(!frame||!frame.width||!frame.height)return null;
  const transform=getComputedStyle(button).transform;
  const matrix=transform!=='none'&&typeof DOMMatrix==='function'?new DOMMatrix(transform):null;
  return {x:frame.x+frame.width/2,y:frame.y+frame.height/2,w:frame.width,h:frame.height,tilt:matrix?-Math.atan2(matrix.b,matrix.a):0};
}
function flyPrint(origin,returning,frame=null){
  stopFlight();if(!origin||reduceMotion||!paper.animate)return null;
  const el=paper,rect=frame||el.getBoundingClientRect();
  const width=frame?sheetWidth:rect.width,height=frame?sheetHeight:rect.height;
  const scale=clamp(Math.min(origin.w/width,origin.h?origin.h/height:1),.035,1);
  const dx=origin.x-rect.x-rect.width*.5,dy=origin.y-rect.y-rect.height*.5;
  const small='translate('+dx+'px,'+dy+'px) rotate('+(-origin.tilt)+'rad) scale('+scale+')';
  const big='translate(0,0) rotate(0deg) scale(1)';
  const far={transform:small,opacity:.66},near={transform:big,opacity:1};
  viewport.classList.add('flying');
  const animation=el.animate(returning?[near,far]:[far,near],{duration:returning?230:origin.h?295:410,easing:returning?'cubic-bezier(.42,0,.80,.35)':'cubic-bezier(.19,.78,.23,1)',fill:'none'});
  animation.onfinish=()=>{if(printFlight===animation)viewport.classList.remove('flying');};
  printFlight=animation;return animation;
}
function dismiss(){
  if(!overlay)return;
  if(overlay==='edit')commitAlbum();stopFlight();byId('veil').hidden=true;overlay='';delete document.body.dataset.overlay;
  byId('skipIntro').after(byId('handPanel'));
  document.querySelectorAll('.hud').forEach(el=>el.inert=false);stage.inert=false;
  const original=lastFocus?.isConnected&&lastFocus.getClientRects().length?lastFocus:stage;
  original?.focus?.({preventScroll:true});lastFocus=null;byId('target').hidden=true;
  readingPrint.mount.visible=bookmarkIndex()>=0;photoSourcePlace='';
  resetPrint();setGuide();
}
function closeOverlay(instant=false){
  // Closing the cup chooser is a way back. Completing the pair (or choosing
  // “看完了” on that screen) starts the show.
  if(!instant&&overlay==='photo'&&photoSourcePlace==='memory'&&
      activeMemory==='window'&&memorySequence.length&&coffeeSeen.size===memorySequence.length){
    finishCups();return;
  }
  if(overlay==='photo')resetPrint();
  if(overlay==='photo'&&photoSourcePlace==='memory'&&instant!==true){
    stopFlight();resumeMemory();return;
  }
  if(overlay==='photo'&&['album','chat'].includes(photoSourcePlace)&&instant!==true){
    stopFlight();showOverlay('list',galleryFromBook?'book':undefined);
    const item=photoSourcePlace==='chat'?byId('chatOriginals'):galleryEntries.find(entry=>entry.id===photoIndex)?.button;
    if(item?.isConnected){item.focus({preventScroll:true});item.scrollIntoView({block:'nearest'});}
    return;
  }
  if(overlay==='photo'&&(photoSourcePlace==='tree'||photoSourcePlace==='cloud'||(photoSourcePlace==='book'))&&instant!==true&&!reduceMotion){
    if(byId('veil').classList.contains('hanging'))return;
    const destination=photoSourcePlace==='book'?locateBookmark():locatePrint(photoIndex);
    const run=flyPrint(destination,true);
    if(run){
      const token=flightToken;byId('veil').classList.add('hanging');
      run.finished.then(()=>{if(token===flightToken)dismiss();}).catch(()=>{});
      return;
    }
  }
  dismiss();
}
function openPhoto(index,source,direction=1){
  resetPrint();
  const previous=overlay;const id=(index%photos.length+photos.length)%photos.length;
  if(source==='album'&&previous==='list')galleryFromBook=!byId('takeBookmark').hidden;
  if(source)photoSourcePlace=source;
  else if(!previous)photoSourcePlace='tree';
  else if(previous!=='photo')photoSourcePlace='album';
  if(photoSourcePlace==='memory'&&activeMemory==='window'&&memorySequence.includes(id))coffeeSeen.add(id);
  const fromBook=photoSourcePlace==='book',fromWindow=photoSourcePlace==='cup';
  const origin=source==='memory'?printOrigin(lastStoryButton):
    source==='album'?printOrigin(galleryEntries.find(p=>p.id===id)?.button):
    source==='book'?locateBookmark():
    !previous&&!fromWindow&&source!=='chat'&&source!=='wall'?locatePrint(id):null;
  readingPrint.mount.visible=!fromBook&&bookmarkIndex()>=0;
  if(overlay==='edit')commitAlbum();
  stopFlight();finishIntro();photoIndex=id;
  const p=photos[id];
  // Bundled prints carry their dimensions. Only legacy imports have to
  // measure the decoded image again after the initial layout.
  paper.onload=p.width&&p.height?null:()=>{if(photoIndex===id)sizePrint();};
  paper.src=photoSource(p);paper.alt=p.name;
  const sequence=photoSequence(),position=sequence.indexOf(id);
  const isMenu=photoSourcePlace==='memory'&&activeMemory==='supper';
  byId('prev').disabled=isMenu&&position===0;
  byId('next').disabled=isMenu&&position===sequence.length-1;
  byId('prev').hidden=byId('next').hidden=position<0||sequence.length<2;
  byId('photoPlace').textContent=p.place||p.name;
  byId('photoNumber').textContent=position>=0?String(position+1).padStart(2,'0')+' / '+sequence.length:fromWindow?'窗边珍藏':'书中珍藏';
  byId('photoNote').textContent=p.note||'';
  if(previous!=='photo')showOverlay('photo');else byId('dialogTitle').textContent=p.name;
  byId('photoNote').scrollTop=0;
  // Measure the centre while the layout is current; the centred image's
  // own width and caption offset are about to change.
  const frame=origin&&!reduceMotion?viewport.getBoundingClientRect():null;
  sizePrint();
  if(origin){flyPrint(origin,false,frame);if(!origin.h)paperChime(false);}
  prepareNextPrint(sequence,position,direction,isMenu);
}
// One surface handles browsing and inspection. A pinch always takes priority
// over a pending swipe; releasing its final finger cannot turn the page.
let wheelPage=null,wheelEnd=0;
function clearWheel(){
  clearTimeout(wheelEnd);wheelPage=null;
}
function resetPrint(){
  clearWheel();cancelNextPrint();
  lastTap=paperPointer=previousPair=null;detailTouches.clear();nativeScale=0;
  detailScale=1;detailX=detailY=0;
  paper.style.removeProperty('translate');paper.style.removeProperty('opacity');
  paintDetail();
}
function paintDetail(){
  const limitX=Math.max(0,(sheetWidth*detailScale-viewWidth)/2);
  const limitY=Math.max(0,(sheetHeight*detailScale-viewHeight)/2);
  detailX=clamp(detailX,-limitX,limitX);
  detailY=clamp(detailY,-limitY,limitY);
  paper.style.transform='translate('+detailX+'px,'+detailY+'px) scale('+detailScale+')';
  viewport.classList.toggle('magnified',detailScale>1);
}
function zoomDetailAt(factor,x,y){
  if(overlay!=='photo'||byId('veil').classList.contains('hanging')||!Number.isFinite(factor)||factor<=0)return;
  stopFlight();
  const rect=viewport.getBoundingClientRect(),next=clamp(detailScale*factor,1,6);
  const cx=x-rect.left-rect.width/2,cy=y-rect.top-rect.height/2,multiplier=next/detailScale;
  detailX=cx-(cx-detailX)*multiplier;detailY=cy-(cy-detailY)*multiplier;detailScale=next;
  paintDetail();
}
function photoKey(k){
  if(k==='+'||k==='='||k==='-'||k==='0'){
    const rect=viewport.getBoundingClientRect();
    zoomDetailAt(k==='0'?1/detailScale:k==='-'?1/1.6:1.6,rect.left+viewWidth/2,rect.top+viewHeight/2);
    return true;
  }
  if(!['arrowleft','arrowright','arrowup','arrowdown'].includes(k))return false;
  if(detailScale>1){
    detailX+=(Number(k==='arrowleft')-Number(k==='arrowright'))*60;
    detailY+=(Number(k==='arrowup')-Number(k==='arrowdown'))*60;
    paintDetail();
  }else if(k==='arrowleft'||k==='arrowright')stepPhoto(k==='arrowleft'?-1:1);
  else byId('photoNote').scrollTop+=k==='arrowup'?-48:48;
  return true;
}
function detailPair(){
  const [a,b]=detailTouches.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
}
viewport.addEventListener('pointerdown',e=>{
  if(e.button!==0||detailTouches.size>=2||byId('veil').classList.contains('hanging'))return;
  clearWheel();
  detailTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});viewport.setPointerCapture(e.pointerId);
  if(detailTouches.size===2){
    previousPair=detailPair();paperPointer=lastTap=null;
    paper.style.removeProperty('translate');paper.style.removeProperty('opacity');
  }else{
    paperPointer={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,axis:'',outside:e.target!==paper};
  }
});
viewport.addEventListener('pointermove',e=>{
  if(!detailTouches.has(e.pointerId))return;
  detailTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(detailTouches.size===2){
    const pair=detailPair();detailX+=pair.x-previousPair.x;detailY+=pair.y-previousPair.y;
    zoomDetailAt(pair.d/previousPair.d,pair.x,pair.y);previousPair=pair;return;
  }
  const point=paperPointer;
  if(!point)return;
  const dx=e.clientX-point.x,dy=e.clientY-point.y;
  if(!point.axis){
    if(Math.hypot(dx,dy)<8)return;
    point.axis=detailScale>1?'pan':Math.abs(dx)>Math.abs(dy)*1.1?'x':'y';
    stopFlight();lastTap=null;
  }
  if(point.axis==='pan'){
    detailX+=e.clientX-point.lastX;detailY+=e.clientY-point.lastY;paintDetail();
  }else if(!reduceMotion){
    if(point.axis==='x')paper.style.translate=clamp(dx*.59,-160,160)+'px 0';
    else paper.style.translate='0 '+clamp(dy*.62,0,160)+'px';
    paper.style.opacity=String(1-clamp((point.axis==='x'?Math.abs(dx):dy)/660,0,.32));
  }
  point.lastX=e.clientX;point.lastY=e.clientY;
});
function releasePaper(e,cancelled){
  if(!detailTouches.delete(e.pointerId))return;
  if(detailTouches.size){
    // After a pinch the remaining finger can keep reading down a long chat.
    // Its release belongs to the pinch, never a new page turn or a dismiss.
    const [point]=detailTouches.values();previousPair=null;
    paperPointer=!cancelled&&detailScale>1?
      {...point,lastX:point.x,lastY:point.y,axis:'pan'}:null;
    return;
  }
  const point=paperPointer;paperPointer=previousPair=null;
  if(!point)return;
  const dx=e.clientX-point.x,dy=e.clientY-point.y;
  paper.style.removeProperty('translate');paper.style.removeProperty('opacity');
  if(cancelled||overlay!=='photo')return;
  if(point.axis==='x'&&Math.abs(dx)>clamp(viewWidth*.09,45,96)&&Math.abs(dx)>Math.abs(dy)*1.2){
    stepPhoto(dx<0?1:-1);
  }else if(point.axis==='y'&&dy>clamp(viewHeight*.13,55,114)&&dy>Math.abs(dx)*1.3){
    closeOverlay();
  }else if(!point.axis&&Math.hypot(dx,dy)<8){
    if(point.outside){if(!viewport.classList.contains('flying'))closeOverlay();return;}
    const now=performance.now();
    if(lastTap&&now-lastTap.time<370&&Math.hypot(lastTap.x-e.clientX,lastTap.y-e.clientY)<34){
      // The first enlargement of a narrow screenshot keeps both margins,
      // including avatars and names. Pinch is still free to go closer.
      const fitWidth=(viewWidth-4)/sheetWidth;
      const next=detailScale>1?1:chatIds.includes(photoIndex)&&fitWidth>1.35?
        Math.min(fitWidth,3.5):clamp(fitWidth,2.25,3.5);
      const before=paper.style.transform;
      zoomDetailAt(next/detailScale,e.clientX,e.clientY);lastTap=null;
      if(!reduceMotion&&paper.animate){
        printFlight=paper.animate([{transform:before},{transform:paper.style.transform}],
          {duration:205,easing:'cubic-bezier(.2,.67,.26,1)'});
      }
    }else lastTap={time:now,x:e.clientX,y:e.clientY};
  }
}
viewport.addEventListener('pointerup',e=>releasePaper(e,false));
viewport.addEventListener('pointercancel',e=>releasePaper(e,true));
viewport.addEventListener('lostpointercapture',e=>releasePaper(e,true));
viewport.addEventListener('wheel',e=>{
  if(overlay!=='photo'||detailTouches.size)return;
  if(e.ctrlKey){
    e.preventDefault();
    if(!nativeScale)zoomDetailAt(Math.exp(-e.deltaY*.012),e.clientX,e.clientY);
    return;
  }
  const unit=e.deltaMode===1?16:e.deltaMode===2?viewHeight:1;
  if(detailScale>1){
    e.preventDefault();detailX-=e.deltaX*unit;detailY-=e.deltaY*unit;paintDetail();
    return;
  }
  if(Math.abs(e.deltaX)<=Math.abs(e.deltaY)*1.25)return;
  e.preventDefault();
  wheelPage=(wheelPage||0)-e.deltaX*unit;
  clearTimeout(wheelEnd);wheelEnd=setTimeout(()=>{
    const dx=wheelPage;wheelPage=null;
    if(overlay==='photo'&&Math.abs(dx)>52&&detailScale===1)stepPhoto(dx<0?1:-1);
  },145);
},{passive:false});
viewport.addEventListener('gesturestart',e=>{e.preventDefault();nativeScale=1;},{passive:false});
viewport.addEventListener('gesturechange',e=>{
  e.preventDefault();if(nativeScale&&detailTouches.size<2)zoomDetailAt(e.scale/nativeScale,e.clientX||innerWidth/2,e.clientY||innerHeight/2);
  nativeScale=e.scale;
},{passive:false});
viewport.addEventListener('gestureend',e=>{e.preventDefault();nativeScale=0;},{passive:false});
byId('prev').onclick=()=>stepPhoto(-1);byId('next').onclick=()=>stepPhoto(1);
byId('understood').onclick=byId('closeDialog').onclick=()=>closeOverlay();
// A drag ending on the backdrop, including one from a different control,
// can also produce a click on their common ancestor. Only a true tap exits.
const backdrop=byId('veil');
let backdropPress=null;
backdrop.addEventListener('pointerdown',e=>{
  backdropPress=e.target===backdrop&&e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY}:null;
},true);
backdrop.addEventListener('pointermove',e=>{
  if(backdropPress&&Math.hypot(e.clientX-backdropPress.x,e.clientY-backdropPress.y)>10)backdropPress=null;
},true);
backdrop.addEventListener('pointercancel',()=>{backdropPress=null;});
backdrop.addEventListener('click',e=>{
  if(e.target===backdrop&&(!e.detail||backdropPress))closeOverlay();
  backdropPress=null;
});
