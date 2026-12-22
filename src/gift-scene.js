// The two loose prints have physical homes outside the tree.
function makeWindowGift(parent,x,y,z){
  const root=group(parent,x,y,z);
  const saucer=standard(0xb99973,{roughness:.92,map:tex.wool});
  const red=standard(0xad3933,{roughness:.78,emissive:0x611018}),ivory=standard(0xf4edda,{roughness:.69,emissive:0x5c492f});
  const cupRoot=group(root,-.047,.014,0);cupRoot.rotation.y=.05;
  cyl(root,-.047,.007,0,.088,.089,.014,saucer,44);
  const glass=standard(0xd8e4db,{transparent:true,opacity:.21,metalness:.04,roughness:.16,envMapIntensity:1.5,depthWrite:false,side:T.DoubleSide});
  const ice=standard(0xe4d8b6,{roughness:.19,metalness:.12,envMapIntensity:1.4,emissive:0x614727});
  const coffee=standard(0x88481f,{roughness:.18,metalness:.08,emissive:0x542809});
  turned(cupRoot,0,0,0,[[.043,0],[.051,.004],[.074,.196],[.078,.204]],glass,42);
  turned(cupRoot,0,0,0,[[.046,.008],[.068,.158],[.069,.166],[0,.166]],coffee,38);
  for(const [x,z,a] of [[-.023,.011,.31],[.020,.014,-.51],[0,-.020,.21]])box(cupRoot,x,.167,z,.036,.018,.031,ice,.004).rotation.y=a;
  turned(cupRoot,0,0,0,[[.053,.015],[.070,.121]],red,42);
  const straw=cyl(cupRoot,.008,.22,0,.005,.005,.199,ivory,12);straw.rotation.z=-.13;
  turned(cupRoot,0,0,0,[[.077,.194],[.083,.198],[.082,.209],[.074,.216],[.010,.216]],glass,44);
  // Bright rolled edges, cold droplets and a dim silhouette on the sill keep
  // the transparent lid legible in front of the blue snow outside.
  const edge=plain(0xfff3dd,{transparent:true,opacity:.51,depthWrite:false});
  for(const [y,r,d] of [[.198,.083,.0017],[.209,.082,.0015],[.216,.067,.0009],[.216,.013,.0012],[.166,.069,.001]]){
    mesh(cupRoot,new T.TorusGeometry(r,d,4,40),edge,0,y,0).rotation.x=Math.PI/2;
  }
  for(let i=0;i<22;i++){
    const a=Math.sin(2.4*i)*1.33,h=.127+.063*((i*17)%23)/23;
    const r=.051+.12*h,s=.0006+.0009*(.5+.5*Math.sin(i*.8));
    ellipsoid(cupRoot,Math.sin(a)*r,h,Math.cos(a)*r,s,s*1.55,s,edge);
  }
  flat(root,-.048,.001,0,.33,.305,contactMat);
  flat(root,.096,.001,.05,.235,.211,contactMat);
  const art=canvasTexture(400,480,(c,w,h)=>{c.fillStyle='#9a322e';c.fillRect(0,0,w,h);});
  art.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),4);
  gridSurface(cupRoot,32,8,(u,v)=>{
    const a=(u-.5)*2.20,r=lerp(.054,.071,v);
    return [Math.sin(a)*r,.018+v*.101,Math.cos(a)*r];
  },standard(0xffffff,{map:art,emissiveMap:art,emissive:0xffefde,emissiveIntensity:.50,roughness:.77,side:T.DoubleSide}));
  const slip=group(root,.096,.009,.050);slip.rotation.y=.34;
  box(slip,0,0,0,.123,.003,.138,ivory,.001);
  const slipInk=canvasTexture(192,220,(c,w,h)=>{
    c.fillStyle='#eee3ca';c.fillRect(0,0,w,h);
    c.strokeStyle='#a75045';c.strokeRect(7,8,w-14,h-16);c.fillStyle='#a24a40';
    c.textAlign='center';c.font='bold 28px "Songti SC",serif';c.fillText('窗边咖啡',w/2,91);
    c.fillRect(53,109,w-106,2);c.font='italic 22px Georgia';c.fillText('December',w/2,147);
  });
  slipInk.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  flat(slip,0,.0021,0,.121,.136,plain(0xffffff,{map:slipInk}));
  return {art,revision:0};
}
function refreshCupArt(){
  const canvas=windowGift.art.image,c=canvas.getContext('2d');
  c.fillStyle='#a6342e';c.fillRect(0,0,canvas.width,canvas.height);
  c.fillStyle='#faedce';c.textAlign='center';c.font='58px Georgia';c.fillText('✶',200,248);
  windowGift.art.needsUpdate=true;

}
function makeMantelLetter(parent,x,y,z){
  const holder=group(parent,x,y,z);
  holder.rotation.y=-.14;
  const backing=standard(0x694735,{roughness:.87});
  box(holder,0,.009,-.015,.356,.018,.118,backing,.004);
  const envelope=group(holder,0,.040,-.033);
  envelope.rotation.x=1.26;
  box(envelope,0,0,-.096,.322,.012,.202,standard(0xd7c9ac,{roughness:.93}),.003);
  const face=canvasTexture(512,320,(c,w,h)=>{
    c.fillStyle='#f7e3bb';c.fillRect(0,0,w,h);
    const patina=c.createLinearGradient(0,0,0,h);
    patina.addColorStop(0,'#e2c296');patina.addColorStop(.42,'#fff1ce');patina.addColorStop(1,'#f5ddae');
    c.fillStyle=patina;c.fillRect(0,0,w,h);
    for(let i=0;i<3600;i++){
      c.fillStyle=i%2?'#79542c12':'#fff9ee49';
      c.fillRect((i*714.177)%w,(i*i*2.71717)%h,1+i%5,.8);
    }
    c.strokeStyle='#ae8549';c.lineWidth=1.4;c.strokeRect(10,10,w-20,h-20);
    c.strokeStyle='#c6a36b';c.strokeRect(15,15,w-30,h-30);
    c.strokeStyle='#bcaa88';c.lineWidth=2;
    c.beginPath();c.moveTo(0,0);c.lineTo(w*.5,h*.59);c.lineTo(w,0);c.moveTo(0,h);c.lineTo(w*.32,h*.43);c.moveTo(w,h);c.lineTo(w*.68,h*.43);c.stroke();
    c.fillStyle='#633f32';c.textAlign='right';c.font='38px "Songti SC","STSong",serif';c.fillText('给你',w-36,h-37);
  });
  flat(envelope,0,.0066,-.096,.318,.198,standard(0xffffff,{map:face,roughness:.94}));
  const wax=group(envelope,0,0,-.091);wax.scale.setScalar(1.20);sealEnvelope(wax);
  return V(x,y+.15,z);
}
