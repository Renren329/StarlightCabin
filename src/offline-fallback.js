// A spot is an extra home for a print. Tree and galaxy always include the entire album.
window.winterChatSources=[];
window.cabinSpots={
  mahjong:{label:'麻将桌',action:'看看桌上的照片',title:'牌桌上的回忆',start:2,count:2},
  supper:{label:'餐桌',action:'翻开菜单',title:'冬日相册',start:18,count:16},
  bar:{label:'吧台',action:'碰个杯',title:'今晚，碰个杯',start:11,count:7},
  snow:{label:'雪景球',action:'摇一摇',title:'雪落下来的时候',start:4,count:7},
  window:{label:'窗边咖啡',action:'看看杯下的照片',title:'窗边的两张照片',start:0,count:2},
  book:{label:'灯下的书',start:1,count:6},
  flowers:{label:'玄关花束',start:4,count:2},
  pictures:{label:'两幅画',start:0,count:2}
};
window.winterMemoryPlaces=Object.fromEntries(['window','mahjong','snow','bar','supper'].map(k=>[k,window.cabinSpots[k]]));
window.cabinPhotoSlots=function cabinPhotoSlots(collection,key){
  if(!Object.prototype.hasOwnProperty.call(window.cabinSpots,key))return [];
  const {start,count}=window.cabinSpots[key],chosen=[],pool=[];
  collection.forEach((photo,i)=>{
    if(photo.spot===key)chosen.push(i);
    else if(!photo.spot)pool.push(i);
  });
  if(chosen.length)return chosen.slice(0,count);
  const oldBookmark=key==='book'?pool.findIndex(i=>collection[i].bookmark===true):-1;
  const begin=oldBookmark<0?start:oldBookmark;
  return Array.from({length:Math.min(pool.length,count)},(_,i)=>pool[(begin+i)%pool.length]);
};
// A photo tree that needs only the DOM. The album carries its own pictures, letter and recordings.
window.openWinterFallback=function openWinterFallback(){
  if(document.getElementById('flatGift'))return;
  const node=(tag,text,cls)=>{
    const n=document.createElement(tag);
    if(text!==undefined)n.textContent=text;
    if(cls)n.className=cls;
    return n;
  };
  const button=(label,action)=>{
    const b=node('button',label);b.type='button';b.addEventListener('click',action);return b;
  };
  const imageData=s=>typeof s==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(s);
  let gift={};
  try{gift=JSON.parse(document.getElementById('albumData').textContent)||{};}catch{}
  const legacy=Array.isArray(gift);
  const entries=legacy?Array.from({length:6},(_,i)=>({...gift[i],sample:i})):Array.isArray(gift.photos)?gift.photos:[];
  const photos=entries.flatMap((item,i)=>{
    if(!item)return [];
    const sample=Number.isInteger(item.sample)&&item.sample>=0&&item.sample<6?window.winterFallbackSample?.(item.sample):null;
    const image=imageData(item.image)?item.image:imageData(sample)?sample:'';
    if(!image)return [];
    return [{...item,image,thumb:imageData(item.thumb)?item.thumb:image,name:typeof item.name==='string'&&item.name.trim()?item.name:'照片 '+(i+1)}];
  });
  const tree=photos,chats=[];
  const book=window.cabinPhotoSlots(photos,'book').map(i=>photos[i]);
  const cup=photos[window.cabinPhotoSlots(photos,'window')[0]],bookmark=book[0];
  const letter={to:'给你',body:'在这里给你留了一张信纸。愿今年冬天，有好消息，也有常常能见面的人。圣诞快乐。',from:'十二月'};
  for(const key of Object.keys(letter))if(typeof gift.letter?.[key]==='string')letter[key]=gift.letter[key];
  const songs=window.WinterCabinMusic.syncTitles(gift);
  const style=node('style');
  style.textContent=`
    body[data-flat-gift] > :not(#flatGift):not(#welcomeGate):not(.defs):not(script):not(style){display:none!important}
    body[data-flat-gift] #welcomeGate{
      z-index:1001;isolation:isolate;align-items:center;justify-content:center;padding:22px max(18px,env(safe-area-inset-left));
      background:radial-gradient(ellipse at 50% 120%,#b98a55 0%,#2d514a 29%,#152e30 61%,#0b1d29 90%);
    }
    body[data-flat-gift] #welcomeGate:before,body[data-flat-gift] #welcomeGate:after{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none}
    body[data-flat-gift] #welcomeGate:before{
      background:radial-gradient(circle,#ffeacb 0 .9px,transparent 1.8px) 0 0/163px 121px,
        radial-gradient(circle,#fff9dfaa 0 .6px,transparent 1.25px) 41px 12px/77px 93px,
        radial-gradient(circle,#ffd98477 0 1px,transparent 2.5px) 18px 11px/277px 149px;
      mask-image:radial-gradient(ellipse closest-side,transparent 52%,#000 100%);
    }
    body[data-flat-gift] #welcomeGate:after{
      background:linear-gradient(#132b2b,#0c1c1d);clip-path:polygon(0 73%,9% 81%,17% 76%,27% 87%,31% 85%,43% 93%,60% 95%,75% 84%,82% 86%,94% 72%,100% 74%,100% 100%,0 100%);
    }
    body[data-flat-gift] .gate-inner{width:min(100%,348px);margin:auto}
    body[data-flat-gift] .gate-mark{display:flex}
    body[data-flat-gift] #gateTitle{font-size:clamp(34px,min(12vw,8vh),58px);margin:12px 0 4px}
    body[data-flat-gift] #gateNote{max-width:22em;margin:14px auto 20px;white-space:pre-line;color:#e5ebdf}
    body[data-flat-gift] #enterCabin:is(:hover,:focus-visible){color:#302014!important}
    @media(max-height:500px){body[data-flat-gift] .gate-mark{display:none}body[data-flat-gift] #welcomeGate{padding-block:10px}body[data-flat-gift] .gate-line{margin:5px 0 12px}}
    #flatGift dialog :is(button,a):is(:hover,:focus-visible){background:#f9ddaa;color:#403529!important}
    #flatGift .flat-record+button,#flatGift .flat-page>button{margin:5px 5px 5px 0}
    #flatGift .flat-box-note{font-size:14px;margin-bottom:12px;color:#705e4b}
    #flatGift .flat-page>.flat-read{background:#254438;color:#fff6df}
    #flatGift .flat-record button{min-width:86px}
    #flatGift .flat-record a{display:flex;align-items:center;justify-content:center}
    #flatGift .flat-audio audio{width:100%}
    #flatGift{position:fixed;inset:0;z-index:1000;overflow:auto;text-align:center;color:#f6e9c9;background:radial-gradient(ellipse at 50% 42%,#244239,#122720 55%,#101c1a 95%);padding:clamp(18px,4vh,46px) 14px max(25px,env(safe-area-inset-bottom));font:15px/1.55 system-ui,sans-serif}
    #flatGift h1,#flatGift h2,#flatGift h3,#flatGift p{margin:0}
    #flatGift h1,#flatGift h2{display:block;color:inherit;text-shadow:none;font:normal clamp(24px,4.5vw,36px)/1.35 Georgia,"Songti SC",serif;letter-spacing:.10em}
    #flatGift .flat-count{font-size:13px;color:#d5ccae;margin:.35em 0 1.1em}
    #flatGift button,#flatGift a{border:1px solid #a3a99166;border-radius:4px;min-height:42px;background:#23392f;color:#f4ead6;padding:7px 13px;font:inherit;text-decoration:none}
    #flatGift button:focus-visible,#flatGift a:focus-visible{outline:3px solid #edc77d;outline-offset:3px}
    #flatGift button:disabled{opacity:.35;cursor:default}
    #flatGift .flat-actions{display:flex;gap:7px;justify-content:center;flex-wrap:wrap}
    #flatGift .flat-sections{margin:16px auto;max-width:570px}
    #flatGift .flat-sections button{background:#142820;border-color:#a9a58a5c}
    #flatGift .flat-tree{position:relative;isolation:isolate;margin:3px auto 12px;padding:0 5px 23px;max-width:625px;--print:clamp(36px,min(13.1vw,9vh),69px)}
    #flatGift .flat-tree:before{content:"";position:absolute;inset:28px 1% 2px;z-index:-1;background:radial-gradient(circle at 3px 4px,#f9dba5 1px,transparent 2px) 2px 1px/19px 27px,radial-gradient(circle at 6px 5px,#8de5c680 1.5px,transparent 2.7px) 1px 3px/13px 19px,radial-gradient(circle at 1px 2px,#8bdcc5 1px,transparent 2px) 5px 1px/9px 11px;clip-path:polygon(50% 0,66% 27%,61% 24%,77% 48%,70% 46%,88% 71%,80% 68%,99% 97%,71% 94%,50% 100%,21% 94%,1% 97%,20% 68%,12% 71%,30% 46%,23% 48%,39% 24%,34% 27%)}
    #flatGift .flat-star{color:#ffe1a1;font:37px/1 Georgia,serif;text-shadow:0 0 15px #f6bd64a6}
    #flatGift .flat-tree:after{content:"";position:absolute;inset:33px 0 0;pointer-events:none;z-index:-1;background:radial-gradient(circle at 42% 25%,#ffe8ac 1px,transparent 4px),radial-gradient(circle at 62% 37%,#ffdc91 1px,transparent 4px),radial-gradient(circle at 28% 59%,#ffe8ac 1px,transparent 4px),radial-gradient(circle at 76% 64%,#ffe8ac 1px,transparent 4px),radial-gradient(circle at 16% 85%,#ffdc91 1px,transparent 4px),radial-gradient(circle at 85% 91%,#ffe8ac 1px,transparent 4px)}
    #flatGift .flat-row{display:flex;position:relative;justify-content:center;gap:clamp(5px,1.5vw,12px);width:max-content;max-width:100%;margin:6px auto}
    #flatGift .flat-row:before{content:"";position:absolute;z-index:-1;top:-2px;left:-7px;right:-7px;height:40%;border-bottom:1px solid #c8a55e;border-radius:50%}
    #flatGift .flat-print{position:relative;display:block;border:0;border-radius:1px;background:#eee1c4;min-height:0;width:var(--print);height:calc(var(--print)*1.18);padding:3px 3px 6px;transform:rotate(var(--turn));box-shadow:1px 3px 6px #0a160e80}
    #flatGift .flat-print:before{content:"";position:absolute;top:-3px;left:46%;height:7px;width:4px;background:#c5a167}
    #flatGift .flat-print img{display:block;width:100%;height:100%;object-fit:cover}
    #flatGift .flat-pager{display:flex;align-items:center;justify-content:center;gap:14px;min-height:42px;font-size:13px}
    #flatGift dialog{color:#392d25;background:#f4ecda;border:0;border-radius:8px;padding:0;width:min(91vw,530px);max-height:87vh;overflow:hidden;box-shadow:0 20px 65px #070c09aa;text-align:left}
    #flatGift .flat-body{padding:18px;overflow:auto;max-height:87vh;overscroll-behavior:contain}
    #flatGift dialog::backdrop{background:#081611ce}
    #flatGift dialog button,#flatGift dialog a{background:#f4ecda;color:#453829;border-color:#82715c70}
    #flatGift dialog h2{font-size:21px;margin:.22em 34px .6em 0;letter-spacing:.04em}
    #flatGift .flat-memories{display:grid;gap:6px;margin:12px 0 0}
    #flatGift .flat-memories button{display:grid;grid-template-columns:54px 1fr auto;gap:10px;align-items:center;text-align:left;padding:5px 12px 5px 5px}
    #flatGift .flat-memories img{display:block;width:54px;height:50px;object-fit:cover}
    #flatGift .flat-memories small{font:14px Georgia,serif;color:#82654b}
    #flatGift .flat-print img.chat-image,#flatGift .flat-memories img.chat-image{object-fit:contain}
    #flatGift dialog.viewing{height:min(87vh,820px);height:min(87svh,820px);overflow:hidden}
    #flatGift dialog.viewing .flat-body{height:100%;overflow:hidden}
    #flatGift dialog.viewing .flat-page{display:grid;height:100%;grid-template:40px minmax(0,1fr) auto/minmax(0,1fr)}
    #flatGift dialog.viewing h2{margin:0 35px 8px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:18px}
    #flatGift .flat-story{display:grid;align-content:center;grid-template:minmax(0,max-content) auto/minmax(0,1fr);gap:12px}
    #flatGift .flat-frame{display:flex;overflow:auto;overscroll-behavior:contain}
    #flatGift .flat-detail{display:block;margin:auto;max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain;touch-action:pan-y pinch-zoom;cursor:zoom-in}
    #flatGift .flat-detail.chat-image{width:100%}
    #flatGift .flat-frame.reading .flat-detail{width:100%;max-height:none;cursor:zoom-out}
    #flatGift .flat-caption{max-height:clamp(101px,18svh,132px);overflow:auto;overscroll-behavior:contain;text-align:center;font-size:14px;line-height:1.55}
    #flatGift dialog.viewing .flat-actions span{min-width:4.5em;text-align:center;font-variant-numeric:tabular-nums}
    @media(max-height:480px) and (min-width:500px){
      #flatGift .flat-body{padding:10px 14px}
      #flatGift .flat-memories{grid-template-columns:repeat(2,minmax(0,1fr))}
      #flatGift .flat-memories button{font-size:13px;grid-template-columns:42px 1fr auto;gap:6px}
      #flatGift .flat-memories img{width:42px;height:42px}
      #flatGift dialog.viewing .flat-page{grid-template-columns:minmax(0,1fr) 230px;column-gap:8px}
      #flatGift .flat-story{display:contents}
      #flatGift .flat-frame{grid-area:1/1/4/2}
      #flatGift .flat-caption{align-self:center;max-height:100%}
      #flatGift dialog.viewing h2{font-size:15px}
      #flatGift dialog.viewing .flat-actions{font-size:14px;margin-top:4px}
    }
    #flatGift .flat-note{white-space:pre-wrap;overflow-wrap:anywhere}
    #flatGift .flat-location,#flatGift .flat-artist{font-size:13px;color:#705e4b;margin:0 0 .5em}
    #flatGift .flat-sign{text-align:right;margin:1em 0}
    #flatGift dialog .flat-close{position:absolute;top:8px;right:8px;width:42px;padding:0;border:0;border-radius:50%;font-size:25px;line-height:1}
    #flatGift dialog .flat-actions{align-items:center;margin-top:12px}
    #flatGift .flat-record{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;padding:10px 0;border-top:1px solid #c4b69b}
    #flatGift .flat-record audio{grid-column:1/-1;width:100%}
    @media(max-width:400px){#flatGift .flat-sections{gap:5px}#flatGift .flat-sections button{font-size:13px;padding:6px 7px}}
  `;
  document.head.append(style);
  for(const id of ['fatal','loading']){const el=document.getElementById(id);if(el)el.hidden=true;}
  document.body.dataset.flatGift='';
  const home=node('main');home.id='flatGift';
  const title=node('h1','星光小屋'),count=node('p','树上挂着 '+tree.length+' 张照片','flat-count');
  const sections=node('nav',undefined,'flat-actions flat-sections');sections.setAttribute('aria-label','屋内珍藏');
  const branches=node('section',undefined,'flat-tree');branches.setAttribute('aria-label','照片圣诞树');
  const pager=node('nav',undefined,'flat-pager');pager.setAttribute('aria-label','照片树分页');
  let parentPlace=null;
  const dialog=node('dialog'),pane=node('div',undefined,'flat-body'),detail=node('div',undefined,'flat-page'),close=button('×',()=>{
    if(parentPlace)parentPlace();else dialog.close();
  });
  close.className='flat-close';close.setAttribute('aria-label','关闭');
  dialog.setAttribute('aria-labelledby','flatTitle');pane.append(detail);dialog.append(pane,close);
  const outside=e=>{
    const r=dialog.getBoundingClientRect();
    return e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);
  };
  let pressedOutside=false;
  dialog.addEventListener('pointerdown',e=>{pressedOutside=outside(e);});
  dialog.addEventListener('click',e=>{if(pressedOutside&&outside(e))close.click();pressedOutside=false;});
  const cue=button('',()=>{const state=music.state();if(state.status==='offline'||state.status==='error')showSongs(false);if(state.track&&state.status!=='offline')music.retry();});
  cue.hidden=true;cue.className='flat-song-cue';
  const transportNode=node('div',undefined,'flat-audio'),player=node('audio'),mount=node('div'),songState=node('p');
  player.controls=true;player.preload='none';player.hidden=true;mount.hidden=true;transportNode.hidden=true;
  transportNode.append(player,mount,songState);pane.append(transportNode);
  home.append(title,count,cue,sections,branches,pager,dialog);document.body.append(home);
  window.winterRoomSongTransport?.dispose();
  const music=window.WinterCabinMusic.create({player,mount,recordings:()=>gift.tracks,onState:s=>{
    songState.textContent=window.WinterCabinMusic.describe(s);
    cue.hidden=!s.track||(!s.needsTap&&!['blocked','offline','error'].includes(s.status));
    cue.textContent=s.status==='blocked'||s.needsTap?'播放《'+s.track.title+'》':'打开歌曲播放器';
  }});
  window.winterRoomSongTransport=music;
  const pageSize=21,pages=Math.ceil(tree.length/pageSize);
  let page=0,current=null,sequence=tree;
  function show(title){
    dialog.classList.remove('viewing');
    parentPlace=null;transportNode.hidden=true;detail.replaceChildren();const heading=node('h2',title);heading.id='flatTitle';detail.append(heading);
    if(!dialog.open)dialog.showModal();pane.scrollTop=0;
  }
  function photo(item,inTree,items=tree,returnTo=null){
    current=inTree?item:null;sequence=items;show(item.name);
    parentPlace=returnTo;dialog.classList.add('viewing');
    const story=node('div',undefined,'flat-story'),frame=node('div',undefined,'flat-frame'),caption=node('div',undefined,'flat-caption');
    const img=node('img',undefined,'flat-detail');img.src=item.image;img.alt=item.name;frame.append(img);story.append(frame,caption);detail.append(story);
    img.addEventListener('dblclick',e=>{
      const y=(e.clientY-img.getBoundingClientRect().top)/Math.max(img.clientHeight,1);
      frame.classList.toggle('reading');
      frame.scrollTop=y*img.clientHeight-e.clientY+frame.getBoundingClientRect().top;
    });
    if(chats.includes(item))img.classList.add('chat-image');
    if(item.place)caption.append(node('p',item.place,'flat-location'));
    if(item.note)caption.append(node('p',item.note,'flat-note'));
    if(inTree&&sequence.length>1){
      const actions=node('div',undefined,'flat-actions');
      actions.append(button('上一张',()=>step(-1)),node('span',(sequence.indexOf(item)+1)+' / '+sequence.length),button('下一张',()=>step(1)));detail.append(actions);
    }
  }
  function step(direction){if(current)photo(sequence[(sequence.indexOf(current)+direction+sequence.length)%sequence.length],true,sequence,parentPlace);}
  let swipe=null;
  detail.addEventListener('touchstart',e=>{
    swipe=current&&e.touches.length===1&&e.target.classList.contains('flat-detail')?e.touches[0]:null;
  },{passive:true});
  detail.addEventListener('touchcancel',()=>{swipe=null;});
  detail.addEventListener('touchend',e=>{
    const start=swipe;swipe=null;
    if(!start||e.touches.length||!current||sequence.length<2)return;
    const end=e.changedTouches[0],dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
    if(Math.abs(dx)>Math.max(46,1.65*Math.abs(dy)))step(dx<0?1:-1);
  },{passive:true});
  // Only an explicit song choice breaks a quiet visit. Opening the box
  // still unlocks the letter for guests who prefer to read in silence.
  let openedBox=false,quiet=false;
  function chooseSong(id,options){
    quiet=false;player.muted=false;
    detail.querySelector('.flat-box-note')?.remove();
    return music.start(id,options);
  }
  function showLetter(){
    if(!openedBox){
      current=null;show('壁炉边有一封信');
      detail.append(node('p','先打开八音盒，再拆开这封信。'),button(quiet?'打开八音盒 · 静音':'打开八音盒',()=>showSongs(true)));
      return;
    }
    current=null;show(letter.to||'壁炉边的信');detail.append(node('p',letter.body,'flat-note'),node('p',letter.from,'flat-sign'));
  }
  function showSongs(switchToHearthTrack=true){
    current=null;show('小屋配乐');transportNode.hidden=false;
    if(switchToHearthTrack){
      openedBox=true;
      if(!quiet)music.start('hearthTrack',{provider:gift.tracks?.hearthTrack?'local':'box'});
    }
    if(quiet)detail.append(node('p','已静音。选择乐曲即可开始播放。','flat-box-note'));
    if(openedBox){const read=button('拆开信',showLetter);read.className='flat-read';detail.append(read);}
    for(const track of songs){
      const row=node('section',undefined,'flat-record'),who=node('div');
      who.append(node('h3',track.title),node('p',track.artists,'flat-artist'));row.append(who);
      row.append(button('播放',()=>chooseSong(track.id)));
      detail.append(row);
    }
    detail.append(button('暂停',()=>music.pause()),button('停止播放',()=>music.stop()) );

  }
  const sets=Object.entries(window.winterMemoryPlaces).map(([id,place])=>({
    ...place,id,items:window.cabinPhotoSlots(photos,id).map(i=>photos[i])
  })).filter(place=>place.items.length);
  function openPlace(id){
    const items=sets.find(place=>place.id===id)?.items;
    if(items?.length)photo(items[0],true,items);
    else if(id==='window'&&cup)photo(cup,false);
  }
  function openBook(){if(book.length)photo(book[0],true,book);else if(bookmark)photo(bookmark,false);}
  for(const id of ['flowers','pictures']){
    const items=window.cabinPhotoSlots(photos,id).map(i=>photos[i]);
    if(items.length)sections.append(button(window.cabinSpots[id].label,()=>photo(items[0],true,items)));
  }
  if(cup)sections.append(button('窗边咖啡',()=>openPlace('window')));
  if(sets.some(place=>place.id==='bar'))sections.append(button('吧台',()=>openPlace('bar')));
  if(book.length||bookmark)sections.append(button('灯下的书签',openBook));
  if(chats.length)sections.append(button('查看照片',()=>photo(chats[0],true,chats)));
  sections.append(button('壁炉边的信',showLetter),button('八音盒',()=>showSongs()));
  if(sets.length){
    const title=sets.length===5?'五处回忆':'小屋里的回忆';
    function memories(selected=null){
      current=null;show(title);
      const prints=node('div',undefined,'flat-memories');
      detail.append(prints);
      for(const place of sets){
        const item=place.items[0],thumb=node('img');thumb.src=item.thumb;thumb.alt='';
        if(chats.includes(item))thumb.className='chat-image';
        const card=button('',()=>photo(item,true,place.items,()=>memories(place)));
        card.append(thumb,node('span',place.title),node('small',String(place.items.length).padStart(2,'0')));
        card.setAttribute('aria-label',place.label+'，'+place.items.length+' 张');prints.append(card);
        if(place===selected)card.focus();
      }
    }
    sections.append(button(title,()=>memories()));
  }
  function paint(){
    const star=node('div','★','flat-star');star.setAttribute('aria-hidden','true');branches.replaceChildren(star);
    const batch=tree.slice(page*pageSize,(page+1)*pageSize);let i=0;
    for(let width=1;i<batch.length;width++){
      const row=node('div',undefined,'flat-row');
      for(let j=0;j<width&&i<batch.length;j++,i++){
        const item=batch[i],b=button('',()=>photo(item,true)),img=node('img');
        if(chats.includes(item))img.className='chat-image';
        b.className='flat-print';b.title=item.name;b.setAttribute('aria-label',item.name);
        b.style.setProperty('--turn',([-4,3,-2,4,1])[i%5]+'deg');img.src=item.thumb;img.alt='';b.append(img);row.append(b);
      }
      branches.append(row);
    }
    pager.replaceChildren();if(pages<=1)return;
    const prev=button('上一页',()=>turn(-1)),next=button('下一页',()=>turn(1));
    prev.disabled=page===0;next.disabled=page===pages-1;
    const status=node('span',(page+1)+' / '+pages);status.setAttribute('aria-live','polite');pager.append(prev,status,next);
  }
  function turn(delta){page+=delta;paint();pager.querySelector(delta>0?'button:last-child:not(:disabled)':'button:not(:disabled)')?.focus();}
  dialog.addEventListener('keydown',e=>{
    if(!current)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1);}
  });
  dialog.addEventListener('cancel',e=>{if(parentPlace){e.preventDefault();parentPlace();}});
  dialog.addEventListener('close',()=>{if(dialog.open)return;parentPlace=null;current=null;detail.querySelectorAll('audio').forEach(player=>player.pause());});
  paint();
  const gate=document.getElementById('welcomeGate'),sound=document.getElementById('gateAudio');
  const hand=document.getElementById('gateHand'),go=document.getElementById('enterCabin');
  let entered=false;
  function enterAlbum(){
    if(entered)return;
    entered=true;quiet=sound?.getAttribute('aria-checked')==='false';player.muted=quiet;
    if(gate)gate.hidden=true;
    home.hidden=false;home.tabIndex=-1;home.focus({preventScroll:true});
    if(!quiet)music.start('winter',{provider:'box'});
  }
  function linkedAlbum(){
    const key=location.hash.slice(1);
    if(!['room','stars','tree','entry','chat','book','bar','menu','snow'].includes(key))return;
    enterAlbum();
    if(dialog.open)dialog.close();
    if(key==='chat'&&chats.length)photo(chats[0],true,chats);
    else if(key==='book')openBook();
    else if(key==='bar'||key==='snow'||key==='menu')openPlace(key==='menu'?'supper':key);
    else if(key==='entry'){
      const flowers=photos.slice(0,2);
      if(flowers.length)photo(flowers[0],true,flowers);
    }
  }
  if(gate&&sound&&hand&&go){
    home.hidden=true;
    hand.disabled=true;hand.setAttribute('aria-checked','false');
    hand.setAttribute('aria-describedby','gateNote');
    document.getElementById('gateNote').textContent='相册模式暂不支持手势。\n请用鼠标或触屏翻看照片。';
    sound.disabled=false;
    sound.onclick=()=>sound.setAttribute('aria-checked',String(sound.getAttribute('aria-checked')!=='true'));
    go.querySelector('span').textContent='进入相册';go.onclick=enterAlbum;
    gate.hidden=false;
    document.addEventListener('keydown',e=>{
      if(!entered&&!e.isComposing&&e.key==='Enter'&&!e.repeat&&!e.target.closest?.('button')){
        e.preventDefault();enterAlbum();
      }
    });
  }else enterAlbum();
  linkedAlbum();window.addEventListener('hashchange',linkedAlbum);
};
