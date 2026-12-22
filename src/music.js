// The embedded tree track travels in the album. Synthesized chimes work without an audio file.
// Notes are MIDI numbers. The lower register sustains a changing open fifth.
window.WinterCabinMusic=(()=>{
  const tracks=[
    {id:'winter',title:'初雪',artists:'星光树'},
    {id:'hearthTrack',title:'炉火',artists:'壁炉八音盒'}
  ];
  function syncTitles(album){
    tracks[0].title=album?.tracks?.winter?'自选配乐':'初雪';
    tracks[1].title=album?.tracks?.hearthTrack?'自选配乐':'炉火';
    return tracks;
  }
  const melodies={
    winter:[[50,69,74,78,76,74,69],[47,71,74,81,78,76,74],[43,71,76,79,78,74,71],[45,69,73,76,81,76,73],
            [50,78,81,85,81,76,74],[42,73,76,81,78,76,73],[43,71,74,79,78,74,71],[45,69,73,76,74,69,64]],
    hearthTrack:[[48,72,76,79,84,83,79],[45,72,76,81,79,76,72],[41,69,72,76,81,76,72],[43,67,71,74,79,74,71],
           [48,76,79,84,88,84,79],[40,71,76,79,83,79,76],[41,69,72,77,76,74,72],[43,67,74,79,76,74,67]]
  };
  const cache=new Map();
  function chimes(id){
    if(cache.has(id))return cache.get(id);
    const rate=22050,beat=id==='winter'?.435:.495,score=melodies[id];
    const count=Math.round(rate*beat*score.length*6),mix=new Float32Array(count);
    function bell(start,note,strength,ring){
      const first=Math.round(start*rate),w=2*Math.PI*440*2**((note-69)/12);
      for(let j=0;j<rate*ring*5;j++){
        const t=j/rate,env=strength*Math.min(1,t*160)*Math.exp(-t/ring);
        mix[(first+j)%count]+=env*(Math.sin(w*t)+.23*Math.sin(w*2.008*t)+.12*Math.exp(-8*t)*Math.sin(w*4.17*t));
      }
    }
    score.forEach(([base,...notes],bar)=>{
      const at=6*bar*beat;
      bell(at,base,.125,1.01);bell(at+beat*2,base+7,.087,.79);
      notes.forEach((pitch,j)=>bell(at+j*beat,pitch,[.186,.08,.096,.146,.083,.075][j],.47));
    });
    const wav=new ArrayBuffer(44+count*2),view=new DataView(wav);
    const tag=(offset,text)=>[...text].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)));
    const u32=(n,x)=>view.setUint32(n,x,true),u16=(n,x)=>view.setUint16(n,x,true);
    tag(0,'RIFF');u32(4,wav.byteLength-8);tag(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);
    u32(24,rate);u32(28,rate*2);u16(32,2);u16(34,16);tag(36,'data');u32(40,count*2);
    mix.forEach((sample,i)=>view.setInt16(44+i*2,Math.tanh(sample)*30000,true));
    const url=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));cache.set(id,url);return url;
  }
  function create({player,recordings,onState}){
    let track=null,status='idle',source='',version=0;
    const state=()=>({track,status,source,prelude:false,needsTap:status==='blocked'});
    function set(s){status=s;onState(state());}
    function stop(){
      ++version;track=null;source='';player.pause();player.removeAttribute('src');player.load();player.hidden=true;set('idle');
    }
    function pause(){player.pause();}
    async function start(id,{restart=false}={}){
      const next=tracks.find(t=>t.id===id);if(!next)return;
      const local=recordings()?.[id],kind=typeof local==='string'&&/^data:audio\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(local)?'local':'box';
      const token=++version;
      if(track!==next||source!==kind||status==='error'){
        track=next;source=kind;player.loop=true;player.hidden=false;
        player.src=kind==='local'?local:chimes(id);
      }
      if(restart)player.currentTime=0;
      if(!player.paused&&status==='playing')return;
      set('loading');
      try{await player.play();if(token===version&&!player.paused)set('playing');}
      catch(e){if(token===version&&e.name!=='AbortError')set(e.name==='NotAllowedError'?'blocked':'error');}
    }
    player.addEventListener('playing',()=>{if(track&&!player.paused)set('playing');});
    player.addEventListener('pause',()=>{if(track&&player.paused&&status==='playing')set('paused');});
    player.addEventListener('error',()=>{if(track&&player.error)set('error');});
    return {state,stop,pause,start,enter:()=>start('winter'),retry:()=>track&&start(track.id),dispose:stop};
  }
  function describe({track,status}){
    if(!track)return '点亮圣诞树或打开八音盒，就能听见音乐。';
    const name='《'+track.title+'》';
    if(status==='error')return '暂时无法播放'+name+'，请尝试其他音频。';
    if(status==='blocked')return '轻点播放'+name+'。';
    if(status==='paused')return name+'已暂停。';
    return (status==='playing'?'正在播放':'正在准备')+name;
  }
  return {tracks,create,describe,syncTitles};
})();
