const trackList=window.WinterCabinMusic.tracks;
function readGiftSettings(data){
  const template={to:'给你',body:'在这里给你留了一张信纸。愿今年冬天，有好消息，也有常常能见面的人。圣诞快乐。',from:'十二月'};
  const letter={};
  for(const key of ['to','body','from'])letter[key]=typeof data?.letter?.[key]==='string'?data.letter[key]:template[key];
  const tracks={};
  for(const {id} of trackList){
    const recording=data?.tracks?.[id];
    if(typeof recording==='string'&&/^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(recording))tracks[id]=recording;
  }
  return {letter,tracks};
}
let giftSettings=readGiftSettings(giftData);
const letterFields={to:'editLetterTo',body:'editLetterBody',from:'editLetterFrom'};
function paintLetter(){
  byId('letterTo').textContent=giftSettings.letter.to;
  byId('letterBody').replaceChildren(...giftSettings.letter.body.trim().split(/\n\s*\n/).map(part=>{
    const p=document.createElement('p');p.textContent=part;return p;
  }));
  byId('letterFrom').textContent=giftSettings.letter.from;
}
function reflectMusicState(state){
  const {track,status,source}=state,active=!!track&&!['idle','ended','error','offline'].includes(status);
  byId('songStatus').textContent=window.WinterCabinMusic.describe(state);
  byId('songs').classList.toggle('with-music',status==='playing'||status==='native'||state.prelude);
  const label=!track?'打开小屋配乐':'歌单 · '+track.title+(source==='box'?' · 八音盒版':'');
  byId('songs').title=label;byId('songs').setAttribute('aria-label',label);
  byId('returnWithSong').hidden=!active;
  byId('endPreview').hidden=!track;byId('endPreview').textContent='停止播放';
  const cue=byId('songCue');
  if(cue){
    const pending=!!track&&(status==='blocked'||state.needsTap);
    byId('songs').classList.toggle('awaits-touch',pending);
    cue.hidden=!track||!['error','offline'].includes(status);
    cue.textContent=!track?'':status==='offline'?'离线 · 歌单':status==='error'?'打开歌曲播放器':'播放《'+track.title+'》';
  }
  const audible=status==='playing'||state.prelude;
  const letterPlaying=!!audible&&track?.id==='winter';
  byId('letterSong').querySelector('span').textContent=(letterPlaying?'暂停':'听')+'《'+trackList[0].title+'》';
  byId('letterSong').setAttribute('aria-pressed',String(letterPlaying));
  byId('musicChime').textContent=(audible&&track?.id==='hearthTrack'?'暂停':'播放')+'《'+trackList[1].title+'》';
  for(const row of byId('songShelf').querySelectorAll('[data-track]')){
    const btn=row.querySelector('button');if(!btn)continue;
    const same=row.dataset.track===track?.id;
    btn.textContent=same&&audible?'暂停':'播放';
    btn.setAttribute('aria-pressed',String(same&&audible));
  }
}
const songTransport=window.WinterCabinMusic.create({player:byId('giftPlayer'),mount:byId('officialPlayer'),recordings:()=>giftSettings.tracks,onState:reflectMusicState});
window.winterRoomSongTransport=songTransport;
function startCabinSong(id,options){
  // After a quiet entrance only an explicit song selection can resume music.
  if(quietVisit){byId('giftPlayer').muted=false;}
  if(id==='hearthTrack'&&boxOpened)window.lightCabinStar?.('music');
  return songTransport.start(id,options);
}
function isHearthTrackPlaying(){
  const {track,status,prelude}=songTransport.state();
  return track?.id==='hearthTrack'&&(status==='playing'||prelude);
}
function toggleSong(track){
  const active=songTransport.state();
  if(active.track?.id===track.id&&active.status==='playing')songTransport.pause();
  else startCabinSong(track.id);
}
function paintSongs(){
  window.WinterCabinMusic.syncTitles(giftSettings);
  const shelf=byId('songShelf');shelf.replaceChildren();
  for(const track of trackList){
    const row=document.createElement('div');row.className='song-row';row.dataset.track=track.id;
    const copy=document.createElement('div'),title=document.createElement('strong'),artists=document.createElement('span');
    title.textContent=track.title;artists.textContent=track.artists;copy.append(title,artists);row.append(copy);
    const play=document.createElement('button');play.className='preview-song';
    play.setAttribute('aria-label','播放或暂停《'+track.title+'》');play.onclick=()=>toggleSong(track);row.append(play);
    shelf.append(row);
  }
  byId('musicPage').classList.add('embedded');
  byId('musicChime').hidden=byId('playbackTip').hidden=true;
  reflectMusicState(songTransport.state());
}
function syncGiftEditor(){
  for(const [key,id] of Object.entries(letterFields))byId(id).value=giftSettings.letter[key];
  for(const track of trackList)byId(track.id+'AudioState').textContent=giftSettings.tracks[track.id]?'已随小屋保存音频':'';
}
function restoreGiftSettings(data){
  songTransport.stop();giftSettings=readGiftSettings(data);paintLetter();paintSongs();syncGiftEditor();
}
for(const [key,id] of Object.entries(letterFields))byId(id).oninput=e=>{giftSettings.letter[key]=e.target.value;paintLetter();};
// Some WebKit versions decode AAC packets but cannot open their QuickTime container.
function quickTimeAac(bytes){
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const uint=offset=>data.getUint32(offset);
  function boxes(start,end){
    const list=[];
    while(start+8<=end){
      const type=String.fromCharCode(...bytes.subarray(start+4,start+8));
      const size=uint(start);
      const header=size===1?16:8;
      const length=size===1?Number(data.getBigUint64(start+8)):size||end-start;
      if(length<header||length>end-start)throw Error();
      list.push({type,body:start+header,end:start+length});start+=length;
    }
    return list;
  }
  const child=(parent,type)=>boxes(parent.body,parent.end).find(box=>box.type===type);
  const movie=child({body:0,end:bytes.length},'moov');
  for(const track of boxes(movie.body,movie.end).filter(box=>box.type==='trak')){
    const media=child(track,'mdia'),handler=child(media,'hdlr');
    if(uint(handler.body+8)!==0x736f756e)continue; // soun
    const table=child(child(media,'minf'),'stbl');
    const descriptions=child(table,'stsd');
    const entries=boxes(descriptions.body+8,descriptions.end);
    const description=entries.findIndex(box=>box.type==='mp4a');
    if(description<0)continue;
    const entry=entries[description];
    const version=data.getUint16(entry.body+8);
    if(version>1)continue;
    const extensions=boxes(entry.body+(version===1?44:28),entry.end);
    const wave=extensions.find(box=>box.type==='wave');
    const esds=extensions.find(box=>box.type==='esds')||(wave&&child(wave,'esds'));
    if(!esds)continue;
    let pos=esds.body+4;
    function descriptor(tag){
      if(bytes[pos++]!==tag)throw Error();
      let length=0;
      for(let i=0;i<4;i++){
        const part=bytes[pos++];length=length*128+(part&127);
        if(part<128&&pos+length<=esds.end)return;
      }
      throw Error();
    }
    descriptor(3);pos+=2;
    const flags=bytes[pos++];if(flags&128)pos+=2;if(flags&64)pos+=1+bytes[pos];if(flags&32)pos+=2;
    descriptor(4);if(bytes[pos]!==0x40)continue;
    pos+=13;descriptor(5);
    const config=data.getUint16(pos),profile=(config>>11)-1,frequency=(config>>7)&15,channels=(config>>3)&15;
    if(profile<0||profile>3||frequency>12||!channels||channels>7)continue;
    const sizes=child(table,'stsz'),map=child(table,'stsc');
    const offsets=child(table,'stco')||child(table,'co64');
    const fixed=uint(sizes.body+4),count=uint(sizes.body+8),chunkCount=uint(offsets.body+4),mapCount=uint(map.body+4);
    if(!count||count>bytes.length||!mapCount||!chunkCount||mapCount>(map.end-map.body-8)/12)continue;
    const packetSize=i=>fixed||uint(sizes.body+12+4*i);
    let length=0;
    for(let i=0;i<count;i++){
      const size=packetSize(i);if(!size||size+7>8191)throw Error();
      length+=size+7;if(length>bytes.length+7*count)throw Error();
    }
    const aac=new Uint8Array(length);let sample=0,out=0,mapIndex=0;
    for(let chunk=0;chunk<chunkCount&&sample<count;chunk++){
      if(mapIndex+1<mapCount&&uint(map.body+8+12*(mapIndex+1))===chunk+1)mapIndex++;
      const mapping=map.body+8+12*mapIndex,perChunk=uint(mapping+4);
      if(uint(mapping+8)!==description+1||!perChunk)throw Error();
      let source=offsets.type==='stco'?uint(offsets.body+8+4*chunk):Number(data.getBigUint64(offsets.body+8+8*chunk));
      for(let j=0;j<perChunk&&sample<count;j++,sample++){
        const size=packetSize(sample),frame=size+7;if(source+size>bytes.length)throw Error();
        aac.set([255,241,(profile<<6)|(frequency<<2)|(channels>>2),((channels&3)<<6)|(frame>>11),(frame>>3)&255,((frame&7)<<5)|31,252],out);
        aac.set(bytes.subarray(source,source+size),out+7);out+=frame;source+=size;
      }
    }
    if(sample===count)return aac.buffer;
  }
  throw Error();
}
async function extractMusicTrack(file){
  const OfflineContext=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!OfflineContext)throw Error('这个浏览器不能提取视频声音，请改选 MP3 或 M4A 音频。');
  const rate=32000;
  let audio;
  try{
    const decoder=new OfflineContext(1,1,rate);
    audio=await decoder.decodeAudioData(await file.arrayBuffer());
  }catch{
    try{
      if(!/\.(mov|mp4|m4a|m4v)$/i.test(file.name)&&!/quicktime|mp4/i.test(file.type))throw Error();
      const packets=quickTimeAac(new Uint8Array(await file.arrayBuffer()));
      audio=await new OfflineContext(1,1,rate).decodeAudioData(packets);
    }catch{
      throw Error('没有读到可播放的音轨。请确认视频有声音，或改选 MP3、WAV 或采用 AAC 音轨的 MP4。');
    }
  }
  if(!audio.length||!audio.numberOfChannels)throw Error('这段视频没有可提取的音轨。');
  if(audio.numberOfChannels>1){
    const mixer=new OfflineContext(1,audio.length,rate);
    const source=mixer.createBufferSource();source.buffer=audio;source.connect(mixer.destination);source.start();
    audio=await mixer.startRendering();
  }
  const samples=audio.getChannelData(0);
  const pcm=new ArrayBuffer(44+samples.length*2),wav=new DataView(pcm);
  function tag(offset,value){for(let i=0;i<value.length;i++)wav.setUint8(offset+i,value.charCodeAt(i));}
  tag(0,'RIFF');wav.setUint32(4,pcm.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
  wav.setUint32(16,16,true);wav.setUint16(20,1,true);wav.setUint16(22,1,true);
  wav.setUint32(24,rate,true);wav.setUint32(28,rate*2,true);wav.setUint16(32,2,true);
  wav.setUint16(34,16,true);tag(36,'data');wav.setUint32(40,pcm.byteLength-44,true);
  for(let i=0;i<samples.length;i++){
    const v=Math.max(-1,Math.min(1,samples[i]));
    wav.setInt16(44+i*2,Math.round(v*(v<0?32768:32767)),true);
  }
  return new Blob([pcm],{type:'audio/wav'});
}
for(const track of trackList){
  const input=byId(track.id+'File');
  input.onchange=async()=>{
    const file=input.files[0];input.value='';if(!file||readingFile)return;
    const extension=file.name.split('.').pop().toLowerCase();
    const video=/^(mp4|mov|webm|m4v)$/.test(extension)||file.type.startsWith('video/');
    const mime=/^audio\/[\w.+-]+$/i.test(file.type)?file.type:({mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',ogg:'audio/ogg',flac:'audio/flac'})[extension];
    const status=byId(track.id+'AudioState');
    if((!mime&&!video)||!file.size){status.textContent='请选择有声音的音频或视频文件。';return;}
    readingFile=true;setEditorButtons();
    try{
      status.textContent=video?'正在从视频提取音轨…':'正在读取音频…';
      // WebM and QuickTime/MP4 containers may carry images even when labeled as audio.
      const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
      const container=String.fromCharCode(...head.slice(4,8));
      const unpack=video||/mp4|webm|quicktime/i.test(mime)||['ftyp','moov','mdat','wide'].includes(container)||
        (head[0]===0x1a&&head[1]===0x45&&head[2]===0xdf&&head[3]===0xa3);
      const sound=unpack?await extractMusicTrack(file):new Blob([file],{type:mime});
      const data=await new Promise((resolve,reject)=>{
        const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('读取文件失败，请重新选择。'));r.readAsDataURL(sound);
      });
      if(songTransport.state().track?.id===track.id)songTransport.stop();
      giftSettings.tracks[track.id]=data;paintSongs();syncGiftEditor();
      if(video)status.textContent='已提取音轨，可随小屋离线播放。';
      editMessage('已放入《'+track.title+'》，保存分享文件后即可离线收听。');
    }catch(error){
      status.textContent=error instanceof Error&&error.constructor===Error?error.message:'无法提取音轨，请改选 MP3、WAV 或较短的视频。';
      editMessage(status.textContent);
    }
    finally{readingFile=false;setEditorButtons();}
  };
}
byId('letterSong').onclick=()=>{
  const state=songTransport.state();
  if(state.track?.id==='winter'&&(state.status==='playing'||state.prelude))songTransport.pause();
  else if(state.track?.id==='winter'&&state.status==='paused')songTransport.retry();
  else startCabinSong('winter',{provider:'box'});
};
byId('songs').onclick=()=>{finishIntro();showOverlay('music');};
byId('endPreview').onclick=()=>songTransport.stop();

byId('musicChime').onclick=()=>isHearthTrackPlaying()?songTransport.pause():playMusicBox();
byId('returnWithSong').onclick=()=>closeOverlay();
if(byId('songCue'))byId('songCue').onclick=()=>{
  const state=songTransport.state();if(!state.track)return;
  if(state.status==='error'||state.status==='offline')showOverlay('music');
  if(state.status!=='offline')songTransport.retry();
};
paintLetter();paintSongs();syncGiftEditor();refreshCupArt();bindOrnaments();
// The floor star cues the music after the walk in.
