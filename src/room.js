const room = architecture;
for(const key of ['joinery','joinery-normal','joinery-rough','floorboards','floorboards-normal','floorboards-rough','masonry','masonry-normal','wallpaper','limewash','limewash-normal']){
  if(tex[key])tex[key].wrapS=tex[key].wrapT=T.RepeatWrapping;
}
function timber(tint,roughness){
  const m=standard(tint,{map:tex.joinery,normalMap:tex['joinery-normal'],normalScale:new T.Vector2(.58,.58),
    roughnessMap:tex['joinery-rough'],roughness,envMapIntensity:.84});
  m.userData.surfaceLayout='timber';return m;
}
function laidSurface(tint,options,metres){
  const m=standard(tint,options);m.userData.surfaceLayout='laid';m.userData.tileMetres=metres;return m;
}
const oak = timber(0xd5c9b8,.87);
const darkOak = timber(0xb2a391,.92);
const polished = timber(0xd6c2a4,.70);
const gold = standard(0xb58a4d,{metalness:.51,roughness:.39});
const antique = standard(0x78604c,{metalness:.37,roughness:.48});
const black = standard(0x342927);
const cream = standard(0xe3cfa9);
const green = standard(0x425546);
const pine = standard(0x354e40);
const berries = standard(0x883a31);
const wallFinish=tex.wallpaper||tiledTexture(tex.plaster,1,1);
const walls = laidSurface(0xc9cebd,{map:wallFinish,roughness:.98},1.7);
const leftWall = laidSurface(0xc4cebd,{map:wallFinish,roughness:.98},1.7);
const limewash = laidSurface(0xbfcec6,{map:tex.limewash,normalMap:tex['limewash-normal'],normalScale:new T.Vector2(.43,.43),roughness:.98},2.18);
const brick = laidSurface(0xe2cabc,{map:tex.masonry,normalMap:tex['masonry-normal'],
  normalScale:new T.Vector2(.82,.82),roughness:.95},2.02);
const sillStone = standard(0x9a897a,{map:tex.plaster});
const wax = standard(0xe8cda1);
// Furniture stays at human scale inside a timber hall with a full-height nave.
const rear=-4.72,front=6.72,halfRoom=5.48,ceil=4.03,ridge=7.70;
const roomW=halfRoom*2,roomD=front-rear,roomMid=(front+rear)/2;
const fireX=2.87;
const wx=-2.92, wy=1.87, ww=2.57, wh=2.04;
const left=wx-ww/2,right=wx+ww/2, winBase=wy-wh/2,winTop=wy+wh/2;

for(const m of [walls,leftWall,limewash])m.userData.wallReceiver=true;
for(const m of [oak,darkOak])m.userData.ceilingReceiver=true;
function wallSlice(x1,x2,y1,y2) {
  if(x2<=x1||y2<=y1)return;
  box(room,(x1+x2)/2,(y1+y2)/2,rear,x2-x1,y2-y1,.18,limewash);
}
wallSlice(-halfRoom,left,0,ceil);wallSlice(right,halfRoom,0,ceil);
wallSlice(left,right,0,winBase);wallSlice(left,right,winTop,ceil);
for(const side of [-1,1])box(room,side*(halfRoom+.035),ceil/2,roomMid,.17,ceil,roomD+.16,side<0?leftWall:walls);
box(room,0,ceil/2,front,roomW,ceil,.18,leftWall);

// Long floorboards are individually laid. Each has four narrow bevels, preserving
// the readable join between boards without tessellating a cabinet-grade fillet.
box(room,0,-.064,roomMid,roomW,.10,roomD+.16,black);
const boards=standard(0xd6cbbc,{map:tex.floorboards,normalMap:tex['floorboards-normal'],
  roughnessMap:tex['floorboards-rough'],roughness:.83,normalScale:new T.Vector2(.57,.57),envMapIntensity:.78});
boards.userData.minRoughness=.53;boards.userData.floorReceiver=true;
const grainRows=[.051,.119,.179,.268,.345,.429,.498,.577,.646,.734,.806,.890,.952];
function layHallFloor(){
  const count=Math.round(roomD/.198),pitch=roomD/count,positions=[],uvs=[];
  for(let row=0;row<count;row++){
    const nearZ=rear+row*pitch+.001,farZ=nearZ+pitch-.002;
    let start=-halfRoom;
    while(start<halfRoom-.006){
      const end=Math.min(halfRoom,start+(start===-halfRoom?rand(.70,2.65):rand(1.60,3.40)));
      const band=Math.floor(rand(0,grainRows.length-1)),shift=rand(0,1);
      const u=(x,z)=>[shift+(x-start)/2.85,1-lerp(grainRows[band]+.002,grainRows[band+1]-.002,(z-nearZ)/pitch)];
      const x0=start+.001,x1=end-.001,bevel=Math.min(.0022,(x1-x0)*.18);
      const outline=[[x0,nearZ],[x0,farZ],[x1,farZ],[x1,nearZ]];
      const lip=[[x0+bevel,nearZ+bevel],[x0+bevel,farZ-bevel],[x1-bevel,farZ-bevel],[x1-bevel,nearZ+bevel]];
      function corner(pair,level){positions.push(pair[0],level,pair[1]);uvs.push(...u(pair[0],pair[1]));}
      for(const k of [0,1,2,0,2,3])corner(lip[k],0);
      for(let k=0;k<4;k++){
        const n=(k+1)%4;
        corner(lip[n],0);corner(lip[k],0);corner(outline[k],-.0024);
        corner(lip[n],0);corner(outline[k],-.0024);corner(outline[n],-.0024);
      }
      start=end;
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  g.computeVertexNormals();mesh(room,g,boards);
}
layHallFloor();
const panel=timber(0xa1947d,.89);
for(const [z,facing] of [[rear+.10,1],[front-.10,-1]]){
  box(room,0,.275,z,roomW,.55,.07,panel);
  box(room,0,.57,z+facing*.025,roomW,.071,.105,polished);
  box(room,0,.071,z+facing*.04,roomW,.135,.125,darkOak);
  const bays=Math.round(roomW/.56);
  for(let i=0;i<=bays;i++)box(room,-halfRoom+i*roomW/bays,.29,z+facing*.043,.036,.45,.04,oak);
}
for(const side of [-1,1]){
  const x=(halfRoom-.065)*side;
  box(room,x,.276,roomMid,.095,.55,roomD,panel);
  box(room,x-side*.025,.57,roomMid,.10,.071,roomD,polished);
  box(room,x-side*.045,.071,roomMid,.13,.135,roomD,darkOak);
  const bays=Math.round(roomD/.56);
  for(let i=0;i<=bays;i++)box(room,x-side*.061,.28,rear+i*roomD/bays,.033,.45,.036,oak);
}
buildVaultedHall();
makeAlpineExterior();
for(const z of [rear+.09,rear+.19]) {
  const depth=z<rear+.15?.15:.055;
  const trim=z<rear+.15?darkOak:polished;
  for(const x of [left,right])box(room,x,wy,z,.105,wh+.19,depth,trim,.01);
  for(const y of [winBase,winTop])box(room,wx,y,z,ww+.19,.107,depth,trim,.01);
}
for(const x of [wx-ww/6,wx+ww/6]) {
  box(room,x,wy,rear+.07,.056,wh,.087,oak);
  box(room,x+.003,wy,rear+.122,.018,wh,.019,polished);
}
box(room,wx,wy+.02,rear+.07,ww,.063,.087,oak);
box(room,wx,winBase-.03,rear+.18,ww+.38,.105,.44,polished,.017);
dressWindowSash();
const reflection=winterWindowGlass();
plane(room,wx,wy,rear+.014,ww,wh,reflection);
clothCurtain(left-.045,1);clothCurtain(right+.045,-1);
rod(room,[left-.28,2.99,rear+.24],[right+.28,2.99,rear+.24],.022,antique);
const holiday=holidayMaterials();
const windowPath=t=>V(left-.09+(ww+.18)*t,3.008-.13*Math.sin(Math.PI*t)-.034*Math.sin(3*Math.PI*t),rear+.37);
pineSwag(room,windowPath,32,.16);
for(const s of [-1,1]){
  const t=s<0?.065:.935,p=windowPath(t);
  velvetBow(room,[p.x,p.y,p.z+.095],s<0?.215:.179);
}
const orangeSlice=driedCitrus();
for(const [t,drop] of [[.10,.19],[.79,.165],[.94,.235]]){
  const p=windowPath(t);
  rod(room,[p.x,p.y-.04,p.z+.03],[p.x,p.y-drop,p.z+.035],.0028,antique,.0025,4);
  centerCitrus(room,p.x,p.y-drop-.038,p.z+.038,.047,orangeSlice);
}
const foldedStarPaper=standard(0xf2d298,{emissive:0xe7a354,emissiveIntensity:.14,roughness:.89});
for(const [t,drop,r] of [[.18,.39,.11],[.71,.22,.073]]){
  const p=windowPath(t);
  rod(room,[p.x,p.y,p.z],[p.x,p.y-drop+r,p.z],.0018,cream,.0018,4);
  paperStar(room,p.x,p.y-drop,p.z,r,foldedStarPaper);
}
const candleAura=glowMat(0xffac53,.45);
function candle(p,x,y,z,s=1) {
  cyl(p,x,y+.083*s,z,.045*s,.047*s,.166*s,wax);
  cyl(p,x,y+.013*s,z,.062*s,.067*s,.021*s,gold);
  const m=ellipsoid(p,x,y+.195*s,z,.011*s,.032*s,.010*s,plain(0xffe0a2,{toneMapped:false}));
  m.rotation.z=-.12;
  plane(p,x,y+.192*s,z+.014*s,.19*s,.24*s,candleAura);
  flat(p,x,y+.001,z,.29*s,.27*s,candleAura);
}
candle(room,left+.32,winBase+.023,rear+.24,1.0);
candle(room,left+.50,winBase+.023,rear+.21,.72);

// Raised hearth, deep firebox and radially laid arch bricks.
for(const key of ['hearth-limestone','hearth-normal'])tex[key].wrapS=tex[key].wrapT=T.RepeatWrapping;
const archMats=[0xc3b39c,0xb3a18c,0xbda991].map(tint=>laidSurface(tint,{
  map:tex['hearth-limestone'],normalMap:tex['hearth-normal'],normalScale:new T.Vector2(.65,.65),roughness:.94},.89));
const joint=standard(0x6c6257,{map:tex.plaster,roughness:.98});
box(room,fireX,(ceil+1.46)/2,rear+.16,2.1,ceil-1.46,.39,brick);
// Above the mantel the broad chimney breast steps in beneath the gable roof.
box(room,fireX,ceil+.06,rear+.153,1.86,.12,.36,brick);
box(room,fireX,ceil+.19,rear+.145,1.58,.15,.34,brick);
box(room,fireX,ceil+.31,rear+.135,1.33,.10,.32,brick);
const chimneyTop=vaultAt(fireX)-.46;
box(room,fireX,(ceil+.36+chimneyTop)/2,rear+.13,1.18,chimneyTop-ceil-.36,.30,brick);
for(const sign of [-1,1])box(room,fireX+sign*.79,.73,rear+.16,.52,1.46,.39,brick);
box(room,fireX,.088,rear+.55,2.31,.15,.92,joint,.012);
for(let k=0;k<6;k++){
  const x=fireX-1.15+(k+.5)*2.30/6;
  box(room,x,.112,rear+.55,2.30/6-.009,.202,.945-(k%2)*.006,archMats[(k+1)%3],.014);
}
for(const side of [-1,1]) {
  box(room,fireX+side*.84,.83,rear+.40,.45,1.30,.42,brick);
  box(room,fireX+side*.69,.79,rear+.49,.24,1.16,.36,joint);
  for(let row=0;row<5;row++)box(room,fireX+side*.69,.29+row*.172,rear+.688,.25+(row%2)*.005,.166,.075,archMats[(row+1+(side>0?1:0))%3],.010);
}
const arcBase=.98, arcX=.585, arcY=.48;
for(let i=0;i<15;i++) {
  const s=i*Math.PI/15+.004,e=(i+1)*Math.PI/15-.004;
  const sh=new T.Shape();
  sh.moveTo(arcX*Math.cos(s),arcY*Math.sin(s));sh.lineTo((arcX+.20)*Math.cos(s),(arcY+.19)*Math.sin(s));
  sh.lineTo((arcX+.20)*Math.cos(e),(arcY+.19)*Math.sin(e));sh.lineTo(arcX*Math.cos(e),arcY*Math.sin(e));sh.closePath();
  mesh(room,new T.ExtrudeGeometry(sh,{depth:.135,bevelEnabled:true,bevelSegments:1,bevelThickness:.003,bevelSize:.002}),archMats[i%3],fireX,arcBase,rear+.55);
}
// A thin deposit follows the inside edge of the individual arch stones.
// Leave their recessed mortar joints clear and fade toward the outer keystones.
const archPatina=new T.ShaderMaterial({
  uniforms:{rock:{value:tex['hearth-limestone']}},
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:`varying vec3 loc;void main(){vec4 w=modelMatrix*vec4(position,1.);
    loc=w.xyz-vec3(${fireX},${arcBase},${rear});gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`varying vec3 loc;uniform sampler2D rock;void main(){
    float radius=length(loc.xy/vec2(.585,.48));
    float crown=clamp(loc.y/.48,0.,1.);
    float variation=texture2D(rock,loc.xy*1.8+vec2(.31,.58)).g;
    float streak=.027*sin(loc.x*26.)+.015*sin(loc.x*53.+loc.y*8.);
    float falloff=exp(-max(0.,radius-1.)/(.035+.053*crown+streak));
    float amount=(.21+.29*crown)*falloff*(.71+.30*variation);
    gl_FragColor=vec4(.027,.021,.018,clamp(amount,0.,.56));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
});
for(let i=0;i<15;i++){
  const s=i*Math.PI/15+.010,e=(i+1)*Math.PI/15-.010,outline=new T.Shape();
  const innerX=arcX+.004,innerY=arcY+.004,outerX=arcX+.193,outerY=arcY+.183;
  outline.moveTo(innerX*Math.cos(s),innerY*Math.sin(s));
  outline.lineTo(outerX*Math.cos(s),outerY*Math.sin(s));
  outline.lineTo(outerX*Math.cos(e),outerY*Math.sin(e));
  outline.lineTo(innerX*Math.cos(e),innerY*Math.sin(e));
  outline.closePath();mesh(room,new T.ShapeGeometry(outline),archPatina,fireX,arcBase,rear+.690);
}
const spandrel=new T.Shape();
spandrel.moveTo(-1.04,.91);spandrel.lineTo(-.738,.91);
for(let j=0;j<=24;j++){
  const a=Math.PI*(1-j/24);
  spandrel.lineTo(.738*Math.cos(a),arcBase+.61*Math.sin(a));
}
spandrel.lineTo(.738,.91);spandrel.lineTo(1.04,.91);spandrel.lineTo(1.04,1.65);
spandrel.lineTo(-1.04,1.65);spandrel.closePath();
mesh(room,new T.ExtrudeGeometry(spandrel,{depth:.297,bevelEnabled:false}),brick,fireX,0,rear+.218);
// Firebrick returns meet at a narrower, sloped fireback. The lintel and each jamb
// physically mask the fire seen from the dining side or the reading chair.
const firePhase={value:0};
const lining=new T.ShaderMaterial({
  uniforms:{brickImage:{value:tex.masonry},relief:{value:tex['masonry-normal']},t:firePhase},
  side:T.DoubleSide,
  vertexShader:`
    varying vec2 tile;varying vec3 local;varying vec3 face;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      local=w.xyz-vec3(${fireX},0.,${rear});face=mat3(modelMatrix)*normal;tile=uv;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
  fragmentShader:`
    uniform sampler2D brickImage,relief;uniform float t;varying vec2 tile;varying vec3 local,face;
    void main(){
      vec3 stone=texture2D(brickImage,tile).rgb;
      vec3 n=normalize(face);if(!gl_FrontFacing)n=-n;
      vec3 tangent=normalize(abs(n.y)>.88?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),n));
      vec3 bump=texture2D(relief,tile).xyz*2.-1.;
      n=normalize(n+bump.x*tangent*.56+bump.y*cross(n,tangent)*.56);
      vec3 lightDir=vec3(-.02+.062*sin(t*2.1),.50+.047*sin(t*3.51),.412)-local;
      float light=(.042+.87*max(dot(n,normalize(lightDir)),0.))/(.085+dot(lightDir,lightDir));
      // A split wood fire sends an irregular plume up the fireback and
      // leaves the front of the returns warm grey where the firebox draws air.
      float brickTone=dot(stone,vec3(.25,.55,.20));
      float grain=texture2D(relief,tile*2.9+vec2(.14,.37)).g;
      float mottling=.065*sin(local.y*12.+local.x*19.)+.044*sin(local.x*42.-local.y*6.)+.14*(grain-.5);
      float chimney=exp(-5.5*pow(local.x+.032+.045*sin(6.*local.y),2.));
      float deposit=smoothstep(.41,1.31,local.y+mottling)*(.38+.55*chimney);
      deposit*=1.-.31*smoothstep(.43,.69,local.z);
      float sootTone=.019+.098*brickTone+.010*grain;
      vec3 clay=mix(stone*vec3(.54,.51,.46),vec3(.96,.91,.87)*sootTone,deposit);
      float wave=.93+.062*sin(t*6.3)+.046*cos(t*9.9+local.x*4.7);
      float bounced=.19+.22*smoothstep(.35,1.15,local.y);
      vec3 rgb=clay*(vec3(.103,.116,.127)+wave*(bounced*vec3(1.23,.53,.27)+light*vec3(.56,.194,.058)));
      gl_FragColor=vec4(rgb,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
function liner(corners,uvWidth,uvHeight,startV=0){
  const g=new T.BufferGeometry();
  const pos=corners.flatMap(([x,y,z])=>[fireX+x,y,rear+z]);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,startV,uvWidth,startV,uvWidth,startV+uvHeight,0,startV+uvHeight],2));
  g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();mesh(room,g,lining);
}
liner([[-.455,.21,.208],[.455,.21,.208],[.455,.99,.208],[-.455,.99,.208]],.57,.48);
liner([[-.455,.99,.208],[.455,.99,.208],[.37,1.48,.34],[-.37,1.48,.34]],.57,.32,.48);
for(const side of [-1,1]){
  const w=side*.579,b=side*.455,t=side*.37;
  liner([[w,.21,.688],[b,.21,.208],[b,.99,.208],[w,.99,.688]],.37,.48);
  liner([[w,.99,.688],[b,.99,.208],[t,1.48,.34],[w,1.48,.688]],.37,.32,.48);
}
liner([[-.579,.216,.695],[.579,.216,.695],[.455,.216,.208],[-.455,.216,.208]],.72,.38);
liner([[-.59,1.462,.69],[-.37,1.46,.34],[.37,1.46,.34],[.59,1.462,.69]],.40,.63);
const mantelY=1.69;
box(room,fireX,mantelY,rear+.465,2.22,.14,.71,darkOak,.024);
box(room,fireX,mantelY+.071,rear+.47,2.29,.067,.78,polished,.019);
box(room,fireX,mantelY-.105,rear+.455,2.13,.065,.55,gold,.012);
const hearthSwag=t=>V(fireX-1.13+t*2.26,1.77-.142*Math.sin(t*Math.PI)+.025*Math.cos(4*t*Math.PI),rear+.875+.025*Math.sin(t*Math.PI));
pineSwag(room,hearthSwag,28,.175);
for(const s of [-1,1]){
  const from=hearthSwag(s<0?.018:.982);
  pineSwag(room,t=>V(from.x+s*(.036*t+.032*Math.sin(Math.PI*t)),from.y-.30*t,from.z+.018*t),5,.121);
  velvetBow(room,[from.x,from.y-.012,from.z+.085],.161);
}
candle(room,fireX-.81,1.795,rear+.43,1.45);
candle(room,fireX-.64,1.795,rear+.49,.83);
const ironGrate=standard(0x303738,{map:tex['hearth-limestone'],normalMap:tex['hearth-normal'],
  normalScale:new T.Vector2(.23,.23),roughness:.83,metalness:.36});
for(const dx of [-.30,.30]){
  for(const z of [.29,.60])rod(room,[fireX+dx,.215,rear+z],[fireX+dx,.293,rear+z],.014,ironGrate,.016,7);
  rod(room,[fireX+dx,.287,rear+.25],[fireX+dx,.287,rear+.64],.016,ironGrate,.015,8);
  rod(room,[fireX+dx,.287,rear+.64],[fireX+dx,.378,rear+.679],.015,ironGrate,.012,7);
}
for(const z of [.30,.44,.585])rod(room,[fireX-.38,.290,rear+z],[fireX+.39,.290,rear+z],.014,ironGrate,.017,8);
const coalSkin=new T.ShaderMaterial({
  uniforms:{bark:{value:tex['ember-char']},t:firePhase},
  vertexShader:`
    varying vec2 st;varying vec3 local;varying vec3 nrm;
    void main(){vec4 w=modelMatrix*vec4(position,1.);local=w.xyz-vec3(${fireX},0.,${rear});
      st=uv;nrm=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`
    varying vec2 st;varying vec3 local,nrm;uniform sampler2D bark;uniform float t;
    void main(){
      vec3 charcoal=texture2D(bark,st).rgb;
      float ember=smoothstep(.002,.21,charcoal.r-max(charcoal.g*.90,charcoal.b));
      float exposed=1.-smoothstep(.251,.292,local.y);
      float cinder=exposed*(.52+.48*sin(local.x*59.+local.z*72.+3.*sin(local.x*93.)));
      ember=max(ember,cinder*smoothstep(.005,.105,charcoal.r)*.89);
      vec3 light=normalize(vec3(0.,.61,.41)-local);
      float receiving=.32+.78*max(0.,dot(normalize(nrm),light));
      float ash=dot(charcoal,vec3(.25,.55,.20));
      vec3 cold=vec3(.009,.007,.007)+ash*receiving*vec3(1.26,1.09,.97);
      float pulse=.87+.13*sin(t*2.2+local.x*17.+local.z*12.);
      vec3 hot=mix(vec3(.86,.063,.003),vec3(3.,.63,.036),ember)*ember*pulse;
      gl_FragColor=vec4(cold+hot,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
let emberSeed=799;
function emberRandom(){emberSeed=(Math.imul(emberSeed,1664525)+1013904223)>>>0;return emberSeed/4294967296;}
function charredLog(a,b,r,phase){
  const start=V(fireX+a[0],a[1],rear+a[2]),end=V(fireX+b[0],b[1],rear+b[2]);
  const axis=end.clone().sub(start).normalize(),around=V(0,1,0).cross(axis).normalize(),up=axis.clone().cross(around);
  const sides=13,rows=8,pos=[],uv=[],ix=[];
  for(let j=0;j<=rows;j++)for(let k=0;k<=sides;k++){
    const angle=k/sides*tau,amount=j/rows;
    const d=r*(.98+.115*Math.sin(3*angle+phase)+.082*Math.cos(5*angle-phase)+.058*Math.sin(j*.76+angle*2.+phase)-.095*amount);
    const curve=Math.sin(amount*Math.PI);
    const split=Math.sin(angle+.47*phase)>.39?.83:1.;
    const point=start.clone().lerp(end,amount)
      .addScaledVector(around,d*Math.cos(angle)*split+.014*curve*Math.sin(phase))
      .addScaledVector(up,d*Math.sin(angle)*split-.014*curve);
    if(j===0||j===rows)point.addScaledVector(axis,.009*Math.sin(angle*3.+phase));
    pos.push(...point.toArray());uv.push(.61*amount+phase*.19,k/sides+.11*phase);
    if(j<rows&&k<sides){const i=j*(sides+1)+k;ix.push(i,i+1,i+sides+1,i+1,i+sides+2,i+sides+1);}
  }
  for(const j of [0,rows]){
    const center=pos.length/3;pos.push(...(j?end:start).toArray());uv.push(.5,.5);
    for(let k=0;k<sides;k++){
      const rim=j*(sides+1)+k;
      if(j)ix.push(center,rim,rim+1);else ix.push(center,rim+1,rim);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();mesh(room,g,coalSkin);
}
tex['ember-char'].wrapS=tex['ember-char'].wrapT=T.RepeatWrapping;
charredLog([-.39,.353,.54],[.34,.369,.46],.070,1.7);
charredLog([-.32,.338,.30],[.33,.356,.27],.069,3.2);
charredLog([-.24,.405,.235],[.04,.432,.53],.055,.65);
charredLog([.10,.406,.27],[.37,.440,.565],.060,4.5);
// One irregular mound carries the ash down to the bricks. The same projection on
// the loose embers keeps the hot cavities continuous across their silhouettes.
const cinderMaterial=new T.ShaderMaterial({
  uniforms:{image:{value:tex['cinder-bed']},t:firePhase},
  vertexShader:`
    varying vec3 local;varying vec3 face;void main(){vec4 w=modelMatrix*vec4(position,1.);
    local=w.xyz-vec3(${fireX},0.,${rear});face=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`
    varying vec3 local,face;uniform sampler2D image;uniform float t;
    void main(){
      vec2 sampleAt=vec2(.5+local.x*1.02,.5+(local.z-.435)*2.);
      vec3 cinder=texture2D(image,sampleAt).rgb;
      float heat=smoothstep(.009,.32,cinder.r-cinder.g);
      float warmth=(.91+.09*sin(t*1.75+sampleAt.x*15.+sampleAt.y*7.))*heat;
      vec3 incident=normalize(vec3(0.,.55,.43)-local);
      float lambert=.39+.58*max(0.,dot(incident,normalize(face)));
      vec3 surface=cinder*lambert+vec3(.007,.006,.005);
      vec3 emission=warmth*(cinder*vec3(4.1,2.50,.54)+vec3(.28,.012,.0006));
      gl_FragColor=vec4(surface+emission,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
function scatterEmberBed(){
  const count=38,rings=10,pos=[fireX,.253,rear+.435],uv=[.5,.5],idx=[];
  for(let j=1;j<=rings;j++)for(let k=0;k<count;k++){
    const a=tau*k/count,r=j/rings;
    const edge=1+.039*Math.sin(7*a)+.033*Math.sin(11*a+2);
    const dx=.467*r*edge*Math.cos(a),dz=.235*r*edge*Math.sin(a);
    const y=.217+.042*(1-r*r)+.009*Math.sin(dx*74+dz*53)*(1-r);
    pos.push(fireX+dx,y,rear+.435+dz);uv.push(.5+dx,.5+dz*2);
    const k0=1+(j-1)*count+k,k1=1+(j-1)*count+(k+1)%count;
    if(j===1)idx.push(0,k1,k0);
    else idx.push(k0-count,k1-count,k0,k1-count,k1,k0);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();mesh(room,g,cinderMaterial);
}
scatterEmberBed();
// Brittle pale flakes spill forward through the bars, below the dark logs.
// One small mesh, with a separate resting height for every folded flake.
function fallenWoodAsh(){
  const pos=[],uv=[],idx=[];
  for(let i=0;i<210;i++){
    const angle=emberRandom()*tau,r=Math.sqrt(emberRandom());
    const x=.035+.482*r*Math.cos(angle),z=.518+.219*r*Math.sin(angle);
    if(z<.53&&Math.abs(x)<.29&&emberRandom()<.75)continue;
    const moundR=Math.hypot(x/.467,(z-.435)/.235);
    const y=.219+(moundR<1?.042*(1-moundR*moundR)+.009*Math.sin(x*74+(z-.435)*53)*(1-moundR):0);
    const size=.004+.016*Math.pow(emberRandom(),2),tilt=emberRandom()*tau,ratio=.29+.45*emberRandom();
    const fold=.001+.004*emberRandom(),light=.33+.58*emberRandom(),base=pos.length/3;
    pos.push(fireX+x,y+fold,rear+z);uv.push(light,.5);
    for(let c=0;c<5;c++){
      const a=tau*c/5+.19*(emberRandom()-.5),dx=size*Math.cos(a),dz=size*ratio*Math.sin(a);
      pos.push(fireX+x+dx*Math.cos(tilt)-dz*Math.sin(tilt),y+fold*.4*emberRandom(),rear+z+dx*Math.sin(tilt)+dz*Math.cos(tilt));
      uv.push(light*(.70+.27*emberRandom()),.03);idx.push(base,base+1+(c+1)%5,base+1+c);
    }
  }
  const grit=new T.BufferGeometry();grit.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  grit.setAttribute('uv',new T.Float32BufferAttribute(uv,2));grit.setIndex(idx);grit.computeVertexNormals();
  const powder=new T.ShaderMaterial({
    uniforms:{t:firePhase},side:T.DoubleSide,
    vertexShader:`varying vec2 ash;void main(){ash=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 ash;uniform float t;void main(){
      float light=ash.x*(.82+.18*ash.y)*(.97+.03*sin(t*5.4));
      gl_FragColor=vec4(vec3(.18,.161,.138)*light,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  mesh(room,grit,powder);
}
fallenWoodAsh();
const coalChip=new T.IcosahedronGeometry(1,0);
for(let i=0;i<78;i++){
  const angle=emberRandom()*tau,r=Math.sqrt(emberRandom());
  const x=.40*r*Math.cos(angle),z=.405+.211*r*Math.sin(angle);
  const chip=mesh(room,coalChip,cinderMaterial,fireX+x,.229+.041*(1-r*r)+emberRandom()*.011,rear+z);
  const size=.018+.035*emberRandom();chip.scale.set(size*1.16,size*.42,size*.80);
  chip.rotation.set(emberRandom()*.5,emberRandom()*tau,emberRandom()*.3);
}
function pictureFrame(p,x,y,z,w,h,image,mould=gold) {
  box(p,x,y,z,w+.12,h+.12,.065,darkOak);
  box(p,x,y,z+.041,w+.084,h+.084,.025,mould);
  box(p,x,y,z+.058,w,h,.026,cream);
  plane(p,x,y,z+.074,w-.10,h-.10,image);
}
const albumWallFrames=[];
function albumWallMaterial(spot,slot,w,h){
  const canvas=canvasTexture(Math.round(920*w/Math.max(w,h)),Math.round(920*h/Math.max(w,h)),(c,x,y)=>{c.fillStyle='#ded2ae';c.fillRect(0,0,x,y)});
  canvas.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  let revision=0;
  function repaint(){
    const img=new Image(),token=++revision,slots=window.cabinPhotoSlots(photos,spot);
    const source=photos[slots[slot]??(spot==='flowers'?slots[0]:-1)];
    const ctx=canvas.image.getContext('2d');ctx.fillStyle='#ded2ae';
    ctx.fillRect(0,0,canvas.image.width,canvas.image.height);canvas.needsUpdate=true;
    img.onload=()=>{
      if(token!==revision)return;
      const {width,height}=canvas.image,s=Math.max(width/img.naturalWidth,height/img.naturalHeight);
      const x=img.naturalWidth*s,y=img.naturalHeight*s;
      canvas.image.getContext('2d').drawImage(img,(width-x)/2,(height-y)/2,x,y);canvas.needsUpdate=true;
    };
    img.src=source?photoSource(source):ASSETS.painting;
  }
  albumWallFrames.push(repaint);repaint();
  return standard(0xf1e6d5,{map:canvas,emissiveMap:canvas,emissive:0xfff6ed,emissiveIntensity:.32,roughness:.72});
}
hearthWreath(room,fireX,2.71,rear+.44,.382);
patternedStocking(room,fireX-.61,1.60,rear+.91,-1,'#7e2930');
patternedStocking(room,fireX+.56,1.59,rear+.92,1,'#365448');
function makeShelf(p,x,z,w,h) {
  const g=group(p,x,0,z);
  for(const side of [-1,1])box(g,side*w/2,h/2,0,.09,h,.42,darkOak);
  box(g,0,h/2,-.18,w,h,.055,panel);
  for(let j=0;j<5;j++)box(g,0,.13+j*(h-.15)/4,0,w+.1,.065,.47,oak);
  shelvedBooks(g,w,h);
  box(g,0,h+.014,0,w+.18,.11,.53,polished,.016);
  return g;
}
const rightBook=makeShelf(room,halfRoom-.26,-.64,2.00,2.33);rightBook.rotation.y=-Math.PI/2;
const backBook=makeShelf(room,-halfRoom+.24,-1.64,1.52,1.78);backBook.rotation.y=Math.PI/2;
shelfChristmas(rightBook,2.0,2.33);
const door=group(room,2.10,0,front-.15);door.rotation.y=Math.PI;
box(door,0,1.25,0,1.23,2.52,.08,darkOak);
box(door,0,1.22,.061,1.04,2.42,.067,oak,.008);
for(const side of [-1,1]){
  box(door,side*.572,1.24,.080,.104,2.49,.094,polished,.008);
  box(door,side*.622,1.25,.064,.024,2.50,.069,darkOak,.005);
}
box(door,0,2.47,.084,1.24,.119,.101,polished,.009);
box(door,0,2.537,.078,1.31,.045,.145,oak,.008);
for(const x of [-.236,.236])for(const [y,h] of [[.57,.69],[1.63,1.09]]){
  box(door,x,y,.094,.367,h,.021,darkOak,.009);
  box(door,x,y,.110,.325,h-.045,.024,polished,.015);
  for(const side of [-1,1]){
    box(door,x+side*.187,y,.112,.017,h+.022,.020,oak,.005);
    box(door,x,y+side*(h*.5+.001),.112,.383,.019,.020,oak,.005);
  }
}
const doorMetal=standard(0xa78b58,{metalness:.81,roughness:.37,envMapIntensity:.93});
box(door,.409,1.061,.109,.055,.185,.014,doorMetal,.008);
for(const y of [.984,1.138])ellipsoid(door,.409,y,.119,.005,.005,.002,antique);
ellipsoid(door,.409,1.089,.139,.031,.034,.023,doorMetal);
pipingCurve(door,[[.409,1.089,.132],[.407,1.089,.172],[.381,1.076,.184],[.325,1.073,.180],[.30,1.080,.167]],.010,doorMetal);
ellipsoid(door,.409,1.023,.119,.006,.011,.002,black);
hearthWreath(door,0,1.86,.16,.245);
const backFrame=group(room,-2.51,1.85,front-.14);backFrame.rotation.y=Math.PI;
pictureFrame(backFrame,0,.096,0,.84,1.23,albumWallMaterial('flowers',1,.74,1.13));
// Soft reflected candlelight on the paper beside the narrower portrait frame.
// The wallpaper stays registered in world metres, even from the mirror.
{
  const mask=canvasTexture(96,96,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,'#fff');g.addColorStop(.59,'#d0d0d0');g.addColorStop(1,'#000');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const width=2.45,height=2.52,metres=leftWall.userData.tileMetres;
  mask.colorSpace=T.NoColorSpace;
  mask.repeat.set(metres/width,metres/height);
  mask.offset.set(.5-backFrame.position.x/width,.5-backFrame.position.y/height);
  const bounce=plain(0x645846,{map:wallFinish,alphaMap:mask,transparent:true,opacity:.68,depthWrite:false,toneMapped:false});
  bounce.userData.surfaceLayout='laid';bounce.userData.tileMetres=metres;
  plane(backFrame,0,0,-.048,width,height,bounce);
}

// Vintage reading chair with curved wooden arms, piping and a woven plaid throw.
const chair=readingChair(room);
// The cabinet-side photograph and its picture lamp are made with the other wall frame.
// Small walnut tripod tables, with a rolled lip and continuous grain across the top.
function table(p,x,z,r,h) {
  const g=group(p,x,0,z),top=h+.033;
  turned(g,0,0,0,[[r-.064,top-.055],[r-.032,top-.052],[r-.023,top-.046],
    [r-.024,top-.039],[r-.014,top-.035],[r-.012,top-.029],[r-.007,top-.026],
    [r-.006,top-.021],[r-.0015,top-.018],[r,top-.011],[r-.0035,top-.004],[r-.008,top]],polished,88);
  const disk=mesh(g,new T.CircleGeometry(r-.008,88),polished,0,top,0);disk.rotation.x=-Math.PI/2;
  // An inlaid line is flush with the polished top and follows the edge moulding.
  const line=mesh(g,new T.RingGeometry(r-.023,r-.0215,88),darkOak,0,top+.00035,0);line.rotation.x=-Math.PI/2;
  turned(g,0,0,0,[[.042,.065],[.068,.082],[.078,.114],[.073,.143],[.041,.19],
    [.057,.211],[.061,.235],[.053,.249],[.043,.255],[.037,.28],[.051,h*.55],
    [.074,h*.64],[.073,h*.69],[.060,h*.72],[.037,h*.755],[.039,h*.80],
    [.055,h*.825],[.052,h*.845],[.046,h*.86],[.050,h*.88],[.12,h-.050],[.145,h-.028]],polished,36);
  for(let k=0;k<3;k++){
    const angle=tau*k/3+.22,foot=group(g);foot.rotation.y=angle;
    const path=new T.CatmullRomCurve3([V(.033,.21,0),V(r*.28,.174,0),V(r*.48,.092,0),
      V(r*.68,.059,0),V(r*.81,.062,0),V(r*.85,.038,0)],false,'centripetal');
    gridSurface(foot,14,30,(u,v)=>{
      const center=path.getPoint(v),dir=path.getTangent(v),a=u*tau;
      const width=(.021+.019*Math.exp(-(((v-.18)/.22)**2))+.014*Math.exp(-(((v-.86)/.13)**2)))*(1-.31*v**6);
      const depth=.016+.017*Math.exp(-(((v-.30)/.26)**2))+.008*Math.exp(-(((v-.82)/.20)**2));
      const offset=depth*Math.cos(a);
      return [center.x-dir.y*offset,center.y+dir.x*offset,width*Math.sin(a)];
    },darkOak);
    ellipsoid(foot,r*.846,.033,0,.028,.012,.021,darkOak);
  }
  return g;
}
function lamp(p,x,y,z,s) {
  const g=group(p,x,y,z);g.scale.setScalar(s);
  const burnished=standard(0xa78250,{roughness:.39,metalness:.77,envMapIntensity:.84});
  const brassEdge=standard(0xdbb577,{roughness:.26,metalness:.80,envMapIntensity:.92});
  turned(g,0,0,0,[[.104,0],[.123,.003],[.128,.013],[.126,.022],[.117,.026],[.119,.034],
    [.113,.043],[.096,.047],[.089,.057],[.066,.063],[.056,.085],[.049,.094],
    [.054,.10],[.055,.111],[.044,.117],[.035,.131],[.027,.155],[.023,.182],
    [.022,.296],[.031,.313],[.032,.328],[.026,.34],[.022,.382],
    [.030,.417],[.049,.453],[.058,.488],[.054,.517],[.037,.539],[.032,.558],
    [.044,.567],[.045,.58],[.035,.596],[.022,.618],[.020,.719]],burnished,48);
  for(const [yy,r] of [[.028,.119],[.111,.055],[.319,.032],[.575,.045]]){
    const bead=mesh(g,new T.TorusGeometry(r,.0016,6,48),brassEdge,0,yy,0);bead.rotation.x=Math.PI/2;
  }
  // The parchment transmits its own light through the linen. Model the folds
  // and their self-shadow instead of exposing the bulb's point light twice.
  const paper=canvasTexture(768,256,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    for(const [v,col] of [[0,'#976238'],[.06,'#cca56e'],[.29,'#ffdd95'],[.48,'#fff8d3'],[.71,'#ffe3a9'],[.94,'#e5b77d'],[1,'#aa6e3d']])grad.addColorStop(v,col);
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    for(let i=0;i<w;i++){
      const wave=Math.sin(tau*i*32/w),lit=.055+.108*wave;
      c.fillStyle=lit<0?'#fff8d0':'#713511';c.globalAlpha=Math.abs(lit);
      c.fillRect(i,0,1,h);
      c.globalAlpha=.026+.039*Math.sin(17*i)**2;c.fillRect(i,0,1,h);
    }
    c.globalAlpha=.28;c.fillStyle='#fffde5';
    for(let i=0;i<h;i+=3)c.fillRect(0,i,w,1);
    c.globalAlpha=1;
    for(const y of [8,238]){
      c.fillStyle='#956238';c.fillRect(0,y,w,2);c.fillRect(0,y+7,w,1);
      c.fillStyle='#eab06d';c.fillRect(0,y+2,w,5);
      for(let j=0;j<32;j++)c.fillRect(j*24+7,y+9,1,2);
    }
  });
  const linen=plain(0xffffff,{map:paper,side:T.DoubleSide,toneMapped:false});
  gridSurface(g,224,13,(u,v)=>{
    const a=u*tau,fold=(2/Math.PI)*Math.asin(Math.sin(a*32+.10*v));
    const r=lerp(.254,.155,v)+fold*.0075+.004*Math.sin(v*Math.PI);
    return [r*Math.cos(a),.646+.342*v,r*Math.sin(a)];
  },linen);
  const bound=plain(0xd3a665,{toneMapped:false});
  for(const [yy,r] of [[.647,.254],[.987,.155]]){
    const hem=mesh(g,new T.TorusGeometry(r,.004,6,96),bound,0,yy,0);hem.rotation.x=Math.PI/2;
  }
  for(let i=0;i<3;i++){
    const a=tau*i/3;rod(g,[0,.872,0],[.149*Math.cos(a),.982,.149*Math.sin(a)],.0021,burnished,.0018,6);
  }
  turned(g,0,.858,0,[[.012,0],[.013,.015],[.006,.045],[.006,.13],[.009,.133],[.009,.142],[.004,.15],[.001,.157]],brassEdge,18);
  // The cord and teardrop are kept on the chair side, clear of the curtain.
  pipingCurve(g,[[.012,.743,.01],[.091,.746,.083],[.103,.688,.097],[.108,.589,.099],[.108,.496,.10]],.0018,burnished);
  for(let i=0;i<13;i++)ellipsoid(g,.108,.496+i*.008,.10,.0028,.0036,.0028,brassEdge);
  turned(g,.108,.451,.10,[[0,0],[.012,.009],[.014,.023],[.006,.035],[.005,.047],[0,.047]],burnished,18);
  ellipsoid(g,0,.793,0,.066,.081,.066,plain(0xffedc2,{toneMapped:false}));
}
const tea=table(room,-2.31,.99,.43,.64);contact(-2.31,.99,.95,.85);
function cup(g,x,y,z){
  const china=new T.MeshPhysicalMaterial({color:0xf2e9d6,roughness:.24,clearcoat:.86,
    clearcoatRoughness:.12,envMapIntensity:.95});
  const enamel=standard(0x727e66,{roughness:.34,envMapIntensity:.54});
  const gilded=standard(0xb99b6b,{roughness:.3,metalness:.58,envMapIntensity:.75});
  turned(g,x,y,z,[[.026,.001],[.030,.002],[.031,.003],[.064,.005],[.077,.009],
    [.087,.015],[.090,.019],[.089,.021],[.084,.0215],[.080,.020],[.068,.013],
    [.047,.008],[.034,.0064],[.011,.006]],china,68);
  function stripe(radius,ty,r,material){
    const ring=mesh(g,new T.TorusGeometry(radius,r,6,68),material,x,y+ty,z);ring.rotation.x=Math.PI/2;
  }
  stripe(.084,.0208,.00052,enamel);stripe(.0877,.0211,.00046,gilded);
  turned(g,x,y+.0064,z,[[.018,0],[.025,.001],[.027,.004],[.025,.007],[.024,.009],
    [.032,.014],[.040,.026],[.047,.045],[.052,.062],[.054,.070],[.055,.074],
    [.0545,.076],[.0525,.0757],[.0519,.0738],[.0505,.068],[.045,.047],
    [.036,.024],[.022,.014],[.009,.012]],china,64);
  stripe(.0542,.0821,.00066,gilded);stripe(.0523,.069,.00056,enamel);
  const ear=[[x+.048,y+.070,z],[x+.062,y+.077,z],[x+.073,y+.074,z],
    [x+.077,y+.064,z],[x+.075,y+.053,z],[x+.066,y+.041,z],[x+.046,y+.032,z]];
  pipingCurve(g,ear,.0037,china);
  const drink=canvasTexture(128,128,(c,w,h)=>{
    const pool=c.createRadialGradient(55,69,0,64,64,64);
    pool.addColorStop(0,'#40251a');pool.addColorStop(.76,'#492d1b');pool.addColorStop(.925,'#674527');pool.addColorStop(1,'#ad7846');
    c.fillStyle=pool;c.fillRect(0,0,w,h);
    for(let i=0;i<36;i++){
      const angle=2.62+holiday.noise()*1.13,r=55+holiday.noise()*6;
      c.strokeStyle='#b89263';c.lineWidth=.7;c.beginPath();c.arc(64+Math.cos(angle)*r,64+Math.sin(angle)*r,.35+holiday.noise(),0,tau);c.stroke();
    }
  });
  const teaSurface=new T.MeshPhysicalMaterial({map:drink,color:0xc8a580,ior:1.333,roughness:.17,envMapIntensity:.72});
  const liquid=mesh(g,new T.CircleGeometry(.0508,64),teaSurface,x,y+.0765,z);liquid.rotation.x=-Math.PI/2;
  stripe(.05065,.077,.0005,standard(0x8a6036,{roughness:.16,envMapIntensity:1.10}));
  const spoon=group(g,x-.071,y+.016,z+.029);spoon.rotation.y=.23;
  const silver=standard(0xc6c6bc,{metalness:.91,roughness:.25,envMapIntensity:1.1,side:T.DoubleSide});
  gridSurface(spoon,14,8,(u,v)=>{
    const t=v*tau,rad=u;
    return [Math.cos(t)*.011*rad,.004*Math.pow(rad,2),.022+Math.sin(t)*.017*rad];
  },silver);
  pipingCurve(spoon,[[0,.0039,.008],[-.0008,.006,-.006],[-.0014,.0082,-.024],[-.001,.0072,-.046],[.0002,.006,-.068]],.0017,silver);
  ellipsoid(spoon,.0002,.0058,-.066,.0036,.0016,.009,silver);
}
const cupByArm=group(tea,-.216,.678,-.065);cupByArm.rotation.y=2.16;
cup(cupByArm,0,0,0);
const readingPrint=readingBook(tea);holidayBiscuits(tea);
const lampTable=table(room,-2.41,-.94,.29,.78);lamp(lampTable,0,.814,0,1);
const windowGift=makeWindowGift(room,wx+.03,winBase+.046,rear+.30);
const mantelLetterPoint=makeMantelLetter(room,fireX-.16,1.795,rear+.60);
const musicBox=group(room,fireX+.65,1.795,rear+.57);
const clockwork=musicMechanism();
const paperSprigs=wrappedPaper('#48584a','rgba(188,168,116,.67)','sprig');
const paperStars=wrappedPaper('#713f43','rgba(179,148,104,.67)','star');
const paperCream=wrappedPaper('#b9a689','rgba(120,98,68,.58)','sprig');
const clothGold=standard(0xb29a6c,{map:holiday.knit,roughness:.60,metalness:.16,side:T.DoubleSide});
const clothIvory=standard(0xcbbb98,{map:holiday.knit,roughness:.72,side:T.DoubleSide});
const wrapping=wrappingSupplies();
dressParcel(.99,-2.19,.51,.37,.43,paperSprigs,clothGold,-.19,0,wrapping);
dressParcel(1.38,-1.80,.37,.23,.31,paperStars,wrapping.linen,.20,1,wrapping);
dressParcel(-1.52,-2.11,.36,.29,.32,paperCream,holiday.ribbon,.28,2,wrapping);
dressParcel(-1.20,-2.48,.29,.37,.31,paperSprigs,clothIvory,-.21,3,wrapping);
looseRibbonSpool(-1.39,-1.96,holiday.ribbon);
hearthLogRack(fireX+1.46,rear+.30);

// A few objects give the window and the mantel a human scale.
const vaseMat=standard(0x55726f,{roughness:.37,metalness:.12});
const vaseX=left+.69, vaseZ=rear+.25;
ellipsoid(room,vaseX,winBase+.17,vaseZ,.09,.145,.077,vaseMat);
cyl(room,vaseX,winBase+.294,vaseZ,.038,.043,.09,vaseMat);
for(let k=0;k<8;k++){
  const a=rand(0,6.28),vx=vaseX+Math.sin(a)*rand(.08,.22),vz=vaseZ+Math.cos(a)*.09,vy=winBase+rand(.51,.79);
  rod(room,[vaseX,winBase+.31,vaseZ],[vx,vy,vz],.0058,darkOak,.0025,6);
  for(let j=0;j<4;j++){
    const f=.53+j*.125,br=V(vaseX,winBase+.31,vaseZ).lerp(V(vx,vy,vz),f);
    const ex=br.x+(j%2?1:-1)*.038,ey=br.y+.036,ez=br.z+.019;
    rod(room,br.toArray(),[ex,ey,ez],.0038,darkOak,.002,5);
    ellipsoid(room,ex,ey,ez,.012,.015,.012,berries);
  }
}
// Cloth bindings support the book above. A narrow, raised spine faces the hearth.
{
  const pages=canvasTexture(256,64,(c,w,h)=>{
    c.fillStyle='#d9bc92';c.fillRect(0,0,w,h);
    for(let j=1;j<64;j+=3){
      c.fillStyle=j%2?'#76441d64':'#ffedc264';
      c.fillRect(0,j,w,1);
    }
  });
  const edgePages=standard(0xe3d9c4,{map:pages,roughness:.97});
  for(let i=0;i<3;i++){
    const b=group(room,fireX+.245,1.796+i*.049,rear+.518);
    b.rotation.y=[.08,-.11,.025][i];
    const tint=['#224637','#772c27','#243445'][i],length=.29-i*.022;
    const cover=standard(parseInt(tint.slice(1),16),{roughness:.56});
    box(b,0,.024,0,length,.035,.17,edgePages);
    for(const y of [.004,.045])box(b,0,y,0,length+.014,.008,.181,cover,.0022);
    box(b,0,.024,.087,length+.013,.049,.018,cover,.006);
    const trim=canvasTexture(560,84,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#221c18');g.addColorStop(.35,tint);g.addColorStop(1,'#160d0b');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#fff6c918';
      for(let n=0;n<3000;n++)c.fillRect(n*29.713%w,n*n*3.121%h,2,1);
      c.strokeStyle=c.fillStyle='#e2b578';c.lineWidth=2;
      for(const x of [26,71,w-71,w-26]){
        c.fillRect(x-6,0,2,h);c.fillRect(x-1,0,6,h);c.fillRect(x+10,0,2,h);
      }
      c.strokeRect(102,10,w-204,h-20);
      c.font='34px Georgia';c.textAlign='center';c.fillText(['N O Ë L','D E C E M B E R','N O C T U R N E'][i],w/2,54);
      for(const x of [133,w-133]){
        c.beginPath();
        for(let n=0;n<8;n++){const r=n%2?4:16;c.lineTo(x+r*Math.sin(n*tau/8),h/2+r*Math.cos(n*tau/8));}c.fill();
      }
    });
    plane(b,0,.024,.0965,length+.006,.041,standard(0xfff6dd,{map:trim,roughness:.55}));
    if(i===2){
      for(const x of [-1,1]){
        box(b,x*.107,.0496,0,.0015,.001,.136,gold);
        box(b,0,.0496,x*.068,.215,.001,.0015,gold);
      }
      flat(b,0,.0498,0,.026,.026,gold).rotation.z=.785;
      const mark=box(b,-.079,.040,.11,.019,.002,.046,berries);
      mark.rotation.x=.20;
      box(b,-.079,.016,.133,.019,.002,.047,berries).rotation.x=1.55;
    }
  }
}

// A bound wool edge, raised pile and a few shallow ripples catch the grazing light.
const carpet=group(room,-.12,0,.06);carpet.rotation.y=-.063;
const pile=new T.MeshPhysicalMaterial({color:0xe3d6c9,map:tex.rug,roughness:.96,sheen:.55,sheenColor:0xcdb5a6,
  sheenRoughness:.86,normalMap:tiledTexture(tex['rug-pile-normal'],53,33),normalScale:new T.Vector2(.41,.41)});
function carpetPoint(u,v){
  const x=(u-.5)*3.44,z=(.5-v)*2.13;
  const rim=Math.pow(Math.abs(2*u-1),15),edge=Math.pow(Math.abs(2*v-1),18);
  const toe=rim*.0045*(1+Math.sin(v*19+.7))+.0065*edge*Math.exp(-((x+.67)**2)/.055);
  return [x+rim*.003*Math.sin(v*31),.012+toe+.0024*Math.sin(x*4+z*5),z+edge*.004*Math.sin(9*x+.4)];
}
gridSurface(carpet,72,48,carpetPoint,pile);
pile.userData.floorReceiver=true;
const binding=standard(0x7f6150,{roughness:1});
for(const side of [0,1]){
  const edge=[];for(let k=0;k<=20;k++)edge.push(carpetPoint(k/20,side));
  pipingCurve(carpet,edge,.0042,binding);
}
const thread=standard(0xb3a483,{roughness:1});
for(const side of [0,1])for(let i=0;i<86;i++){
  const [x,y,z]=carpetPoint(side,(i+.45)/86),dir=side?1:-1,length=rand(.036,.061),flop=rand(-.013,.013);
  for(let k=0;k<2;k++){
    const tip=z+flop+k*.003;
    rod(carpet,[x,y,z+k*.003],[x+dir*length,.006,tip],.0024,thread,.0012,4);
  }
}
// An opal glass wall light above the entry path supplies the warm side light.
const sconce=group(room,halfRoom-.09,2.03,1.49);sconce.rotation.y=-Math.PI/2;
const agedBrass=standard(0x775033,{metalness:.84,roughness:.42,envMapIntensity:.91});
// Bronze escutcheon, porcelain collars and an opaline tulip.
ellipsoid(sconce,0,.053,.017,.083,.131,.025,agedBrass);
const scroll=mesh(sconce,new T.TorusGeometry(.070,.003,5,38),agedBrass,0,.053,.03);scroll.scale.y=1.58;
for(const y of [-.048,.154])ellipsoid(sconce,0,y,.036,.006,.006,.005,agedBrass);
pipingCurve(sconce,[[0,.003,.033],[0,-.017,.099],[0,.019,.176],[0,.105,.246],[0,.142,.258]],.013,agedBrass);
pipingCurve(sconce,[[0,.123,.036],[0,.091,.089],[0,.054,.14],[0,.044,.197],[0,.020,.20]],.006,agedBrass);
turned(sconce,0,.128,.258,[[.030,0],[.053,.008],[.060,.019],[.050,.036],[.043,.041]],agedBrass,32);
const tulipFlutes=canvasTexture(512,256,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h);
  for(const [u,col] of [[0,'#bc7a34'],[.08,'#e9b867'],[.39,'#fff5d8'],[.65,'#ffecb5'],[.88,'#f6c279'],[1,'#924523']])grad.addColorStop(u,col);
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  for(let i=0;i<w;i++){
    const k=Math.sin(i*tau*16/w);
    c.fillStyle=k<0?'#fffeed':'#69331a';c.globalAlpha=Math.abs(k)*(k<0?.4:.145);
    c.fillRect(i,0,1,h);
  }
  c.globalAlpha=1;c.fillStyle='#a76633';c.fillRect(0,18,w,3);c.fillRect(0,25,w,2);
});
const opal=plain(0xffffff,{map:tulipFlutes,side:T.DoubleSide,toneMapped:false});
const bloomGlass=turned(sconce,0,.161,.258,[[.042,0],[.068,.014],[.099,.040],[.120,.073],[.127,.097],[.120,.118],[.096,.139],[.077,.159],[.071,.179],[.073,.186]],opal,96);
const facets=bloomGlass.geometry.attributes.position;
for(let i=0;i<facets.count;i++){
  const a=Math.atan2(facets.getX(i),facets.getZ(i));
  const scallop=1+.038*Math.sin(Math.PI*facets.getY(i)/.186)*Math.cos(a*16);
  facets.setXYZ(i,facets.getX(i)*scallop,facets.getY(i),facets.getZ(i)*scallop);
}
bloomGlass.geometry.computeVertexNormals();
const rim=mesh(sconce,new T.TorusGeometry(.072,.0028,8,52),plain(0xc28e47),0,.347,.258);rim.rotation.x=Math.PI/2;
ellipsoid(sconce,0,.263,.258,.056,.070,.056,plain(0xffedbc,{toneMapped:false}));
windowBench();entryDetails();fitWallPanels();libraryGlobe(rightBook);
entryBoots();entryDoorHardware();installPierMirror();hallBarometer();
scene.add(new T.HemisphereLight(0xd3e3ee,0x80675b,.47));
// Spill from the high north window and warm pools where each wall lantern meets its post.
point(0xb4cbed,9.5,9,0,5.07,rear+.80);
point(0xffd0a0,5.2,7,-halfRoom+.66,3.63,1.4);
point(0xffd0a0,5.2,7,halfRoom-.66,3.63,-1.3);
const moonlight=new T.DirectionalLight(0x9bbff4,.21);
moonlight.position.set(-5.5,6.72,-9.3);moonlight.target.position.set(.42,.08,.97);
Object.assign(moonlight.shadow.camera,{left:-4.7,right:4.7,top:4.4,bottom:-4.4,near:1.0,far:22});moonlight.shadow.camera.updateProjectionMatrix();
shadowRig(moonlight,1024,-.00028,.015);scene.add(moonlight,moonlight.target);
point(0xe6dfca,2.85,7,-.35,2.89,1.38);
const fireLight=point(0xff9852,7.2,5,fireX,.77,rear+1.18);
point(0xffcd99,5.55,5,-2.41,1.60,-.94);
point(0xffca89,1.42,3.15,-3.052,1.082,front-.29);
point(0x9abfee,5.35,5.4,wx,2.16,rear+.29);
const treeLight=point(0xffda9c,2.65,3.9,tx,1.43,tz);
const sideLight=new T.SpotLight(0xffd5a7,16,8,1.35,.86,2);
sideLight.position.set(halfRoom-.39,2.27,1.49);sideLight.target.position.set(1.30,1.00,-.95);
sideLight.shadow.camera.near=.24;sideLight.shadow.camera.far=9;
shadowRig(sideLight,1024,-.00023,.010);scene.add(sideLight,sideLight.target);
contact(tx,tz,4.55,3.74,.025);
flat(room,fireX,.029,rear+1.09,2.1,1.34,glowMat(0xee9248,.17));

// Taper the indirect light at the wall joints and beneath the skirting.
const shadeMap=canvasTexture(32,192,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'rgba(255,255,255,.83)');g.addColorStop(.22,'rgba(255,255,255,.43)');
  g.addColorStop(.6,'rgba(255,255,255,.10)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(0,0,w,h);
});
const shade=plain(0x211c23,{map:shadeMap,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide});
plane(room,0,ceil-.31,rear+.101,roomW-.08,.64,shade);
for(const [side,rotation] of [[-1,Math.PI/2],[1,-Math.PI/2]]){
  const strip=plane(room,side*(halfRoom-.058),ceil-.32,roomMid,roomD-.08,.66,shade);strip.rotation.y=rotation;
  const c=plane(room,side*(halfRoom-.055),1.90,rear+.45,3.7,.76,shade);
  c.rotation.set(0,rotation,side*Math.PI/2,'YXZ');
}
flat(room,0,.012,rear+.45,roomW-.08,.66,shade);
const wallPool=glowMat(0x302222,.35,false);
for(const x of [left-.14,right+.14])plane(room,x,wy-.02,rear+.104,.29,wh+.52,wallPool);
plane(room,fireX,1.7,rear+.109,3.16,3.40,wallPool);
const lamplight=glowMat(0xffcf8c,.52);
const fairyCore=plain(0xffe6bb,{toneMapped:false});
function bulb(x,y,z,s=1){
  ellipsoid(room,x,y,z,.017*s,.023*s,.016*s,fairyCore);
  plane(room,x,y,z+.011,.15*s,.15*s,lamplight);
}
for(let i=0;i<14;i++){
  const p=windowPath((i+.5)/14);bulb(p.x,p.y-.025*Math.sin(i*1.3),p.z+.115,.62+(i%3)*.10);
}
for(let i=0;i<9;i++){
  const p=hearthSwag((i+.5)/9);bulb(p.x,p.y+.008,p.z+.127,.60+(i%2)*.17);
}

const cabinMesh=consolidate(architecture);
