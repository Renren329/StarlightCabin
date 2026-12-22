// Small three-dimensional counterparts for four photographed objects.
const ornamentGold=standard(0xdeaa58,{metalness:.47,roughness:.43});
const ornamentCream=standard(0xf1e4c3,{roughness:.53});
function makeCupOrnament(root){
  const red=standard(0xb53538,{roughness:.57});
  const mug=group(root,0,-.126,0);
  turned(mug,0,0,0,[[0,0],[.053,0],[.060,.008],[.079,.169],[.081,.186],[.074,.191]],ornamentCream,36);
  turned(mug,0,0,0,[[.059,.012],[.081,.164]],red,36);
  turned(mug,0,0,0,[[.081,.180],[.089,.186],[.089,.195],[.083,.199],[.073,.202],[.071,.219],[0,.219]],ornamentCream,36);
  cyl(mug,.012,.252,-.005,.0044,.0044,.073,ornamentCream,12).rotation.z=-.13;
  const map=canvasTexture(320,420,(c,w,h)=>{c.fillStyle='#a22a2f';c.fillRect(0,0,w,h);});
  gridSurface(mug,24,5,(u,v)=>{
    const a=(u-.5)*2.32,r=lerp(.061,.080,v);
    return [r*Math.sin(a),.018+v*.139,r*Math.cos(a)];
  },standard(0xffffff,{map,roughness:.7,side:T.DoubleSide}));
  return map;
}
function makeLeafOrnament(root){
  // A pressed, five-lobed leaf, like the one lying on a bicycle seat.
  const shape=new T.Shape(),points=[[0,-.055],[-.046,-.04],[-.104,-.055],[-.090,-.028],[-.16,.012],[-.129,.018],[-.148,.056],[-.10,.049],[-.126,.114],[-.065,.083],[-.041,.099],[-.045,.055],[0,.161],[.022,.109],[.049,.126],[.047,.065],[.111,.108],[.092,.066],[.148,.071],[.131,.033],[.165,.020],[.090,-.022],[.105,-.05],[.053,-.04],[0,-.055]];
  shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);
  mesh(root,new T.ExtrudeGeometry(shape,{depth:.006,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.002,bevelThickness:.002}),standard(0xe5ae35,{roughness:.62,metalness:.24,side:T.DoubleSide}));
  const veins=standard(0xb37e2e,{roughness:.66});
  for(const [x,y] of [[0,.139],[-.096,.083],[.099,.081],[-.113,.026],[.118,.034]])rod(root,[0,-.045,.008],[x,y,.009],.0024,veins,.0008,5);
  rod(root,[.013,-.099,.008],[0,-.040,.007],.004,ornamentGold,.0026,8);
}
function makeTileOrnament(root){
  const green=standard(0x1d7157,{roughness:.37});
  box(root,0,0,-.020,.158,.208,.055,green,.012);
  box(root,0,0,.009,.157,.206,.041,ornamentCream,.011);
  const face=canvasTexture(128,176,(c,w,h)=>{
    c.fillStyle='#ede6cb';c.fillRect(0,0,w,h);
    [[h*.30,'#31595b'],[h*.71,'#914940']].forEach(([cy,color])=>{
      for(const [r,ink] of [[22,color],[16,'#e9dfbd'],[13,color],[7,'#e9dfbd'],[4,color]]){
        c.fillStyle=ink;c.beginPath();c.arc(w*.5,cy,r,0,tau);c.fill();
      }
    });
  });
  plane(root,0,0,.031,.142,.189,standard(0xffffff,{map:face,roughness:.65}));
}
function makeSnowLampOrnament(root){
  const iron=standard(0x3d4740,{roughness:.46,metalness:.56}),core=standard(0xffdf94,{emissive:0xffb953,emissiveIntensity:.95,roughness:.45});
  cyl(root,0,-.092,0,.062,.069,.015,iron,8);cyl(root,0,-.013,0,.039,.043,.134,core,12);
  for(let i=0;i<4;i++){
    const a=i*tau/4+Math.PI/4,x=Math.cos(a)*.05,z=Math.sin(a)*.05;
    rod(root,[x,-.089,z],[x,.074,z],.0046,iron,.0039,7);
  }
  cyl(root,0,.073,0,.069,.065,.009,iron,8);
  cyl(root,0,.085,0,.030,.074,.024,ornamentCream,8);
  rod(root,[-.028,.081,0],[-.015,.113,0],.0038,iron);rod(root,[.028,.081,0],[.015,.113,0],.0038,iron);rod(root,[-.015,.113,0],[.015,.113,0],.0038,iron);
}
const ornamentModels=[
  {source:116,make:makeCupOrnament,scale:1.55,side:-1,dy:.035,top:.16},
  {source:21,make:makeLeafOrnament,scale:.99,side:1,dy:-.048,top:.15},
  {source:76,make:makeTileOrnament,scale:1.04,side:-1,dy:.035,top:.11},
  {source:152,make:makeSnowLampOrnament,scale:1.21,side:1,dy:.029,top:.113}
].map(item=>{
  const node=group(tree);node.visible=false;
  const map=item.make(node),size=item.scale;
  rod(node,[0,item.top,0],[.017,item.top+.084,-.024],.0025,ornamentGold,.0016,6);
  const proxy=plane(node,0,0,.030,item.source===21?.32:.185,item.source===116?.29:.225,invisible);
  node.scale.setScalar(size);
  return {...item,node,proxy,map,id:-1};
});
const ornamentProxies=ornamentModels.map(record=>record.proxy);
function bindOrnaments(){
  for(const [i,item] of ornamentModels.entries()){
    item.id=i<photos.length?Math.floor(i*photos.length/Math.min(4,photos.length)):-1;
    item.proxy.userData.photo=item.id;
    if(!item.map||item.id<0)continue;
    const source=photoSource(photos[item.id]);
    if(source===item.boundImage)continue;
    item.boundImage=source;
    const img=new Image();img.onload=()=>{
      if(item.boundImage!==source)return;
      const w=img.naturalWidth,h=img.naturalHeight,c=item.map.image;
      c.getContext('2d').drawImage(img,0,0,w,h,0,0,c.width,c.height);item.map.needsUpdate=true;
    };img.src=source;
  }
}
function updateGiftOrnaments(){
  const anchored=1-smooth(.04,.45,burstMix.value);
  for(const item of ornamentModels){
    const slot=treeSlots.get(item.id),node=item.node;
    node.visible=!!slot?.g.visible&&anchored>.012;
    if(!node.visible)continue;
    const card=slot.g,progress=clamp(card.scale.x/slot.width,0,1);
    node.position.copy(card.position);node.rotation.copy(card.rotation);
    const offset=(slot.width*.5+(item.source===116?.16:.115))*item.side;
    node.translateX(offset);node.translateY(item.dy);node.translateZ(.038);
    node.rotateZ(item.side*.13);node.scale.setScalar(item.scale*progress*anchored);
  }
}
