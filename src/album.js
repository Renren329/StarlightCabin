// A working album is represented by the image itself or the index of a bundled sample.
// Only the chosen entries travel inside the next HTML file.
const drafts=photos.map(item=>({...item}));
const controls={name:byId('editName'),place:byId('editPlace'),note:byId('editNote')};
const slot=byId('slot'),chooser=byId('fileInput');
let activeSlot=0,readingFile=false,albumDirty=false,removed=null;
function pristineSamples(){
  return drafts.length===samplePhotos.length&&drafts.every((p,i)=>p.sample===i&&!p.spot&&editableFields.every(key=>p[key]===samplePhotos[i][key]));
}
function editMessage(value){byId('editMsg').textContent=value;}
function setEditorButtons(){
  byId('addFiles').textContent=pristineSamples()?'用我的照片开始':'批量添加照片';
  [slot,...Object.values(controls),byId('pickFile'),byId('exportGift'),byId('addFiles'),byId('importAlbum'),byId('backToPhotos'),byId('undoPhoto'),byId('hearthTrackFile'),byId('winterFile')].forEach(el=>el.disabled=readingFile);
  byId('removePhoto').disabled=readingFile||drafts.length===1;
  byId('earlier').disabled=readingFile||activeSlot===0;byId('later').disabled=readingFile||activeSlot===drafts.length-1;
  byId('undoPhoto').hidden=!removed;
  window.refreshSpotEditor?.();
}
function slotTitle(i){return (i+1)+' · '+(drafts[i].name||'照片 '+(i+1));}
function showSlot(index,rebuild=false){
  activeSlot=clamp(index,0,drafts.length-1);
  if(rebuild){slot.replaceChildren(...drafts.map((_,i)=>new Option(slotTitle(i),String(i))));}
  slot.value=String(activeSlot);
  byId('editPreview').src=photoSource(drafts[activeSlot]);
  for(const [key,el] of Object.entries(controls))el.value=drafts[activeSlot][key]||'';
  setEditorButtons();
}
function commitAlbum(){
  if(!albumDirty)return;
  const clean=drafts.map((p,i)=>({...p,name:p.name.trim()||'照片 '+(i+1)}));
  photos.splice(0,photos.length,...clean);
  photoIndex=clamp(photoIndex,0,photos.length-1);
  setPhotoGroup(0,true);buildGallery();updateBookPhoto();updateTicket();refreshCupArt();albumWallFrames.forEach(draw=>draw());bindOrnaments();syncMemories();albumDirty=false;
}
function openEditor(){
  editMessage(pristineSamples()?'可一次选择多张，替换整组示意照。':'选中一张照片，就能换图或修改留言。');
  showSlot(activeSlot,true);showOverlay('edit');
}
for(const [key,el] of Object.entries(controls))el.addEventListener('input',()=>{
  drafts[activeSlot][key]=el.value;albumDirty=true;slot.options[activeSlot].textContent=slotTitle(activeSlot);setEditorButtons();
});
slot.onchange=()=>showSlot(Number(slot.value));
byId('personalize').onclick=byId('editList').onclick=openEditor;
byId('backToPhotos').onclick=()=>{
  if(readingFile)return;commitAlbum();closeOverlay(true);enterTree();
};
byId('pickFile').onclick=()=>chooser.click();
byId('addFiles').onclick=()=>byId('batchInput').click();
byId('importAlbum').onclick=()=>byId('giftInput').click();
function moveSlot(delta){
  if(readingFile)return;
  const to=activeSlot+delta;if(to<0||to>=drafts.length)return;
  const [p]=drafts.splice(activeSlot,1);drafts.splice(to,0,p);albumDirty=true;showSlot(to,true);
}
byId('earlier').onclick=()=>moveSlot(-1);byId('later').onclick=()=>moveSlot(1);
byId('removePhoto').onclick=()=>{
  if(readingFile||drafts.length<2)return;
  removed={i:activeSlot,p:drafts.splice(activeSlot,1)[0]};albumDirty=true;showSlot(Math.min(activeSlot,drafts.length-1),true);
  editMessage('已移出相册。可以撤销刚才的移除。');
};
byId('undoPhoto').onclick=()=>{
  if(!removed||readingFile)return;
  const {i,p}=removed;removed=null;
  const room=window.cabinSpots[p.spot];
  if(room&&drafts.filter(photo=>photo.spot===p.spot).length>=room.count){
    p.spot='tree';
    editMessage(room.label+'已放满，恢复的照片暂时只挂在树上。');
  }
  drafts.splice(i,0,p);albumDirty=true;showSlot(i,true);
};
async function formattedImage(file){
  const url=URL.createObjectURL(file),img=new Image();img.src=url;
  try{
    await img.decode();
    if(!img.naturalWidth||!img.naturalHeight)throw new Error('Empty photo');
    const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
    const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d');c.imageSmoothingQuality='high';c.fillStyle='#f5eddf';c.fillRect(0,0,w,h);
    c.drawImage(img,0,0,w,h);
    const thumb=document.createElement('canvas'),ratio=Math.min(1,256/Math.max(w,h));
    thumb.width=Math.max(1,Math.round(w*ratio));thumb.height=Math.max(1,Math.round(h*ratio));
    const tc=thumb.getContext('2d');tc.imageSmoothingQuality='high';tc.drawImage(canvas,0,0,thumb.width,thumb.height);
    return {image:canvas.toDataURL('image/jpeg',.88),thumb:thumb.toDataURL('image/jpeg',.80),width:w,height:h};
  }finally{URL.revokeObjectURL(url);}
}
function fileLabel(file,i){return '照片 '+(i+1);}
async function readFiles(input,batch){
  const files=Array.from(input.files);input.value='';if(!files.length||readingFile)return;
  const i=activeSlot,replaceSamples=batch&&pristineSamples();
  readingFile=true;setEditorButtons();const incoming=[];let failed=0;
  try{
    for(let j=0;j<files.length;j++){
      editMessage('正在读取 '+(j+1)+' / '+files.length+' 张照片…');
      try{incoming.push({file:files[j],art:await formattedImage(files[j])});}catch{failed++;}
    }
    if(!incoming.length){editMessage('这些图片没有读出来，请选用 JPG、PNG 或 WebP。');return;}
    if(batch){
      const start=replaceSamples?0:drafts.length;
      const added=incoming.map(({file,art},j)=>({...art,name:fileLabel(file,start+j),place:'',note:''}));
      if(replaceSamples)drafts.splice(0,drafts.length,...added);else drafts.push(...added);
      activeSlot=start;
    }else{
      const {art,file}=incoming[0],old=drafts[i],demo=samplePhotos[old.sample];let updated={...old,...art};
      if(demo){if(updated.name===demo.name)updated.name=fileLabel(file,i);if(updated.place===demo.place)updated.place='';if(updated.note===demo.note)updated.note='';}
      delete updated.sample;drafts[i]=updated;activeSlot=i;
    }
    albumDirty=true;removed=null;showSlot(activeSlot,true);
    editMessage('已放入 '+incoming.length+' 张照片。'+(failed?'有 '+failed+' 张未读出。':'可以填写照片留言。'));
  }finally{readingFile=false;setEditorButtons();if(overlay!=='edit')commitAlbum();}
}
chooser.onchange=()=>readFiles(chooser,false);
byId('batchInput').onchange=e=>readFiles(e.target,true);
byId('giftInput').onchange=async e=>{
  const input=e.target,file=input.files[0];input.value='';if(!file||readingFile)return;
  readingFile=true;setEditorButtons();
  try{
    const html=await file.text();
    const match=html.match(/<script\b[^>]*\bid=["']albumData["'][^>]*>([\s\S]*?)<\/script\s*>/i);
    if(!match)throw new Error('No album');
    const data=JSON.parse(match[1]);
    const restored=readAlbum(data,true);
    restoreGiftSettings(data);drafts.splice(0,drafts.length,...restored);albumDirty=true;removed=null;showSlot(0,true);
    editMessage('已载入 '+drafts.length+' 张照片和对应留言。');
  }catch{editMessage('这个文件没有可读取的小屋相册，请选择之前保存的星光小屋 HTML。');}
  finally{readingFile=false;setEditorButtons();if(overlay!=='edit')commitAlbum();}
};
function updateTicket(){
  byId('ticketHotspot').querySelector('span').textContent='窗边咖啡';
  byId('ticketPhoto').querySelector('span').textContent='翻看照片';
}
function postcardPreview(photo){
  const thumb=photo.thumb;
  if(imageData(thumb)&&thumb.length<=42000)return thumb;
  const uri=imageData(thumb)?thumb:photoSource(photo);
  if(!imageData(uri))return '';
  if(uri.length<=4500)return uri;
  const img=new Image();img.src=uri;
  return img.decode().then(()=>{
    const scale=Math.min(1,256/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#f5eddf';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.77);
  }).catch(()=>'');
}
function postcardParts(selected,uris,letter){
  const codes={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  const escape=value=>String(value??'').replace(/[&<>"']/g,ch=>codes[ch]);
  const cards=selected.map((p,i)=>{
    if(!uris[i])return '';
    const picture='<img src="'+escape(uris[i])+'" alt=""><strong>'+escape(p.name)+'</strong>';
    return p.note?'<details class="postcard-print"><summary>'+picture+'</summary><p>'+escape(p.note)+'</p></details>':'<figure class="postcard-print">'+picture+'</figure>';
  });
  return {'<!--POSTCARD-PHOTOS-->':cards.join(''),'<!--POSTCARD-LETTER-->':'<h2>'+escape(letter.to)+'</h2><p>'+escape(letter.body)+'</p><p class="sign">'+escape(letter.from)+'</p>'};
}
async function exportGift(){
  if(readingFile)return;
  commitAlbum();
  const json=JSON.stringify({version:2,photos,...giftSettings}).replace(/</g,'\\u003c');
  const selected=photos.filter(p=>p.displayPlace!=='cup'&&p.displayPlace!=='bookmark').slice(0,8);
  const letter={...giftSettings.letter};let thumbnails=selected.map(postcardPreview);
  if(thumbnails.some(uri=>typeof uri!=='string')){
    readingFile=true;setEditorButtons();editMessage('正在准备分享文件里的明信片…');
    try{thumbnails=await Promise.all(thumbnails);}finally{readingFile=false;setEditorButtons();}
  }
  const parts={'__ALBUM__':json,'/*STYLE*/':document.querySelector('style').textContent,'/*THREE*/':byId('graphicsLib').textContent,'/*APP*/':byId('cabinApp').textContent,'<!--LICENSES-->':byId('third-party-notices').outerHTML,...postcardParts(selected,thumbnails,letter)};
  const shell=new TextDecoder().decode(Uint8Array.from(atob(GIFT_TEMPLATE),ch=>ch.charCodeAt(0)));
  const text=shell.replace(/__ALBUM__|\/\*STYLE\*\/|\/\*THREE\*\/|\/\*APP\*\/|<!--LICENSES-->|<!--POSTCARD-(?:PHOTOS|LETTER)-->/g,t=>parts[t]);
  const url=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='星光小屋·给你的冬夜.html';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),120000);editMessage('已生成分享文件，照片和留言都在下载的 HTML 里。');
}
byId('exportGift').onclick=exportGift;updateTicket();updateBookPhoto();
