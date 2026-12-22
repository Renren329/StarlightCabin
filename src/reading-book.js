// A small field guide laid open over its green cloth covers. Dimensions are in metres.
function readingLeafMap(plate){
  const map=canvasTexture(480,640,(c,w,h)=>{
    const paper=c.createLinearGradient(0,0,w,h);
    paper.addColorStop(0,'#ecdfbd');paper.addColorStop(.67,'#f4ead1');paper.addColorStop(1,'#dfcfa9');
    c.fillStyle=paper;c.fillRect(0,0,w,h);
    let state=plate?1381:6759;
    const noise=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
    for(let i=0;i<5700;i++){
      c.fillStyle=i%3?'rgba(100,71,32,.055)':'rgba(255,253,232,.32)';
      c.fillRect(noise()*w,noise()*h,noise()*3+.4,.75);
    }
    c.fillStyle='#5e5540';c.textAlign='center';
    c.font='14px Georgia,serif';c.fillText('F L O R A   H I B E R N A',w/2,53);
    c.strokeStyle='#a39474';c.lineWidth=1;c.beginPath();c.moveTo(53,67);c.lineTo(w-53,67);c.stroke();
    if(plate){
      // Printed from the same public-domain botanical plate as the framed holly.
      const print=tex['holly-print'];
      const drawPlate=()=>{
        const img=print.image;if(!img?.naturalWidth)return false;
        c.save();c.globalCompositeOperation='multiply';
        const k=Math.min(333/img.naturalWidth,421/img.naturalHeight);
        const iw=img.naturalWidth*k,ih=img.naturalHeight*k;
        c.drawImage(img,(w-iw)/2,95+(421-ih)/2,iw,ih);c.restore();return true;
      };
      if(!drawPlate())assetsReady.then(()=>{if(drawPlate())map.needsUpdate=true;});
      c.fillStyle='#524e37';c.font='italic 23px Georgia,serif';c.fillText('Ilex aquifolium',w/2,551);
    }else{
      c.font='38px "Songti SC","STSong",serif';c.fillText('冬青',w/2,169);
      c.font='italic 17px Georgia,serif';c.fillText('Aquifoliaceae',w/2,203);
      c.fillStyle='#675d47';c.font='19px "Songti SC","STSong",serif';c.textAlign='left';
      const lines=['园门边的冬青到了十二月依旧浓绿。','叶缘的尖刺在低枝上格外分明。','阳光落在叶面时，深绿里能看见','一层薄亮的反光。','果实藏在枝条里面，拨开两片叶子，','才看清那一串小小的红。'];
      lines.forEach((line,i)=>c.fillText(line,55,285+i*34+(i>=4?17:0),w-106));
    }
    c.textAlign='center';c.fillStyle='#887955';c.font='16px Georgia,serif';c.fillText(plate?'43':'42',w/2,601);
  });
  map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  return map;
}
function readingBook(table){
  const book=group(table,.056,.678,-.104);book.rotation.y=.26;
  const width=.176,depth=.255;
  const fabric=standard(0x425646,{map:tiledTexture(tex.wool,1.3,1.6),roughness:.89});
  const edge=standard(0xe8dcc0,{map:vintageBooks.pages.map,roughness:.94,side:T.DoubleSide});
  const headband=standard(0x645443,{roughness:.95}),goldLeaf=standard(0xa99364,{roughness:.67,metalness:.14});
  const pageY=(side,s,v)=>{
    const stack=side>0?.025:.014;
    const lift=Math.sin(Math.PI*s)*.028+Math.exp(-((s-.13)**2)/.018)*.018;
    const softenedCorner=(side>0?.005:.011)*s**3*(.45+.55*Math.cos(v*5.4));
    return .010+stack*s+lift+softenedCorner;
  };
  for(const side of [-1,1]){
    box(book,side*(width+.006)/2,.004,0,width+.010,.007,depth+.016,fabric,.003);
    // The open cover's turn-in remains visible outside the paper.
    for(const v of [-1,1])box(book,side*(width+.002)/2,.0077,v*(depth/2+.004),width-.005,.0006,.0008,goldLeaf);
    const sAt=u=>side<0?1-u:u;
    const pagePosition=(u,v)=>{
      const s=sAt(u);
      return [side*(s*width),pageY(side,s,v),(.5-v)*depth+s*s*.0017*Math.sin(v*3.2)];
    };
    const page=standard(0xf8eed9,{map:readingLeafMap(side>0),side:T.DoubleSide,roughness:.94});
    gridSurface(book,18,10,pagePosition,page);
    // Real fore-edges and foot/head edges follow the changing thickness at the gutter.
    gridSurface(book,24,2,(u,v)=>[side*width,lerp(.008,pageY(side,1,u),v),(.5-u)*depth+.0017*Math.sin(u*3.2)],edge);
    for(const end of [0,1]){
      gridSurface(book,20,2,(u,v)=>{
        const p=pagePosition(u,end);
        return [p[0],lerp(.008,p[1],v),p[2]];
      },edge);
    }
  }
  const spine=mesh(book,new T.CylinderGeometry(.008,.008,depth+.012,12),fabric,0,.008,0);spine.rotation.x=Math.PI/2;
  for(const sign of [-1,1])box(book,0,.011,sign*(depth/2+.0005),.015,.005,.0035,headband,.001);
  const ribbon=standard(0x875046,{roughness:.92,side:T.DoubleSide});
  gridSurface(book,3,16,(u,v)=>[-.012+(u-.5)*.009+.017*v*v,.017-.007*v+.0015*Math.sin(v*4),.102+v*.066],ribbon);

  // The loose print is separate from the baked book so it can be taken out and updated in-place.
  book.updateWorldMatrix(true,false);
  const mount=new T.Group();mount.applyMatrix4(book.matrixWorld);scene.add(mount);
  const slip=group(mount,-.054,.018,.152);slip.rotation.y=-.21;
  const ink=canvasTexture(320,420,(c,w,h)=>{c.fillStyle='#f0e6cc';c.fillRect(0,0,w,h);});
  ink.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const paper=standard(0xf7eddb,{map:ink,roughness:.58,envMapIntensity:.5,side:T.DoubleSide});
  const sheet=gridSurface(slip,4,10,(u,v)=>[(u-.5)*.105,.0035*v*v-.0007*Math.sin(4*u),(.5-v)*.142],paper);
  sheet.castShadow=sheet.receiveShadow=true;
  return {mount:slip,sheet,ink,edition:0};
}
function bookmarkIndex(collection=photos){
  return window.cabinPhotoSlots(collection,'book')[0]??-1;
}
function updateBookPhoto(){
  const index=bookmarkIndex(),photo=photos[index],edition=++readingPrint.edition;
  readingPrint.mount.visible=!!photo;
  if(!photo){byId('takeBookmark').textContent='书里还没有照片';return;}
  const canvas=readingPrint.ink.image,c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  function draw(image){
    c.fillStyle='#ede4cd';c.fillRect(0,0,w,h);
    c.fillStyle='#e0d3bc';c.fillRect(13,15,w-26,h-62);
    if(image){
      const iw=w-28,ih=h-64,s=Math.min(iw/image.naturalWidth,ih/image.naturalHeight);
      c.save();c.beginPath();c.rect(14,16,iw,ih);c.clip();
      c.drawImage(image,14+(iw-image.naturalWidth*s)/2,16+(ih-image.naturalHeight*s)/2,image.naturalWidth*s,image.naturalHeight*s);
      c.restore();
    }
    c.fillStyle='#625543';c.font='18px "Songti SC","STSong",serif';
    c.fillText(photo.place||photo.name,16,h-18,w-35);
    readingPrint.ink.needsUpdate=true;
  }
  draw(null);const image=new Image();
  image.onload=()=>{if(edition===readingPrint.edition)draw(image);};
  image.src=photoSource(photo);
  byId('takeBookmark').textContent='抽出书签照 · '+photo.name;
}
function locateBookmark(){
  const center=readingPrint.mount.localToWorld(V(0,0,.037)).project(camera);
  if(center.z<=0||center.z>=1||Math.abs(center.x)>1.02||Math.abs(center.y)>1.02)return null;
  const end=readingPrint.mount.localToWorld(V(.052,0,.037)).project(camera);
  return {x:(center.x+1)*innerWidth/2,y:(1-center.y)*innerHeight/2,
    w:Math.max(8,Math.hypot((end.x-center.x)*innerWidth,(end.y-center.y)*innerHeight)),tilt:0};
}
