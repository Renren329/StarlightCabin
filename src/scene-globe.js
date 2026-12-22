// A snow shaker on a turned walnut pedestal. All distances are metres.
let globeMechanism=null;
function shakeWinterGlobe(){
  if(globeMechanism)globeMechanism.age=0;
}
function buildWinterGlobe(corner,batch){
  let s=789112;
  const random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  const yaw=1.018,centre=1.239,R=.302,rest=-.169;
  const stand=group(corner),pivot=group(corner,0,.765,0);
  const piece=group(pivot,0,centre-.765,0);piece.rotation.y=yaw;
  const model=group(piece),dark=standard(0x2d1914,{roughness:.42});
  const wood=standard(0xa46b42,{map:tex.joinery,normalMap:tex['joinery-normal'],roughness:.37});
  const brass=standard(0xe1ad60,{metalness:.75,roughness:.255,envMapIntensity:1.48});
  const patina=standard(0x644222,{roughness:.47,metalness:.45});
  const enamel=standard(0x193934,{metalness:.23,roughness:.22});
  const bead=(g,y,r,d,m)=>{mesh(g,new T.TorusGeometry(r,d,8,92),m,0,y,0).rotation.x=Math.PI/2;};
  const timber=standard(0x6d3521,{map:tex.joinery,roughness:.88});
  const larch=standard(0xbc7545,{map:tex.joinery,roughness:.82});
  const blueShade=standard(0xb4c3d4,{map:tex['snow-drift'],roughness:.91});
  const fluff=standard(0xecf6ff,{map:tex['snow-drift'],normalMap:tex['snow-drift-normal'],normalScale:new T.Vector2(.36,.36),roughness:.90,emissive:0x303849,emissiveIntensity:.31});
  const lit=plain(0xffdd8d,{toneMapped:false}),wick=plain(0xfff8cc,{toneMapped:false});
  const charcoal=standard(0x343238,{metalness:.34,roughness:.53});
  const scarf=standard(0x9d2028),hedge=standard(0x214a3b,{roughness:.86});
  const halo=plain(0xff9e34,{map:radialMap,transparent:true,opacity:.67,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const occlusion=plain(0x16283e,{map:radialMap,transparent:true,depthWrite:false,opacity:.80});
  turned(stand,0,.01,0,[[0,0],[.348,0],[.353,.022],[.331,.05],[.187,.099],[.166,.137],[.132,.166],[.127,.541],[.147,.582],[.254,.65],[.35,.684],[.369,.715],[.347,.742],[0,.742]],wood,64);
  for(const [y,r] of [[.039,.345],[.147,.163],[.690,.344],[.732,.362]])bead(stand,y,r,.005,brass);
  for(let i=0;i<26;i++) {
    const a=i*tau/26;
    cyl(stand,Math.sin(a)*.126,.375,Math.cos(a)*.126,.006,.009,.367,patina,8);
  }
  flat(stand,0,.755,0,.69,.69,occlusion);
  flat(stand,0,.022,0,1.56,1.56,occlusion);
  const plinth=group(model,0,-.486,0);
  turned(plinth,0,0,0,[[0,0],[.218,0],[.232,.010],[.256,.024],[.253,.046],[.227,.061],[.22,.078],[.218,.131],[.208,.171],[.227,.189],[.232,.212],[.232,.268],[.248,.288],[.242,.302],[0,.302]],wood,84);
  for(const [y,r] of [[.021,.251],[.047,.249],[.071,.225],[.154,.215],[.177,.214],[.205,.234],[.267,.235],[.293,.248]])bead(plinth,y,r,.0037,brass);
  cyl(plinth,0,.236,0,.233,.233,.052,enamel,84);
  for(let i=0;i<64;i++){
    const a=i*tau/64;
    const inlay=group(plinth,0,.236,0);inlay.rotation.y=a;
    ellipsoid(inlay,0,0,.233,.0032,.0032,.0024,brass);
    for(const j of [-1,1])ellipsoid(inlay,.007*j,.009*j,.233,.0025,.008,.0018,brass).rotation.z=-.65;
  }
  const plaque=canvasTexture(768,212,(c,w,h)=>{
    c.fillStyle='#ae7941';c.fillRect(0,0,w,h);
    const g=c.createLinearGradient(0,0,w,h);
    for(const [p,col] of [[0,'#936036'],[.31,'#f9da9b'],[.53,'#c9a16d'],[.75,'#e3ba74'],[1,'#8b6036']])g.addColorStop(p,col);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let j=0;j<4800;j++){c.fillStyle=random()<.5?'#3714000d':'#ffefcf16';c.fillRect(random()*w,random()*h,random()*67,1);}
    c.strokeStyle='#5e3b1c';c.lineWidth=4;c.strokeRect(12,12,w-24,h-24);
    c.textAlign='center';c.fillStyle='#432b18';c.font='81px "Songti SC",serif';c.fillText('初   雪',w/2,109);
    c.font='small-caps 29px Georgia,serif';c.fillText('✧     F I R S T   S N O W     ✧',w/2,165);
  });
  gridSurface(plinth,30,2,(u,v)=>{const a=(u-.5)*.95;return [.224*Math.sin(a),.084+v*.058,.224*Math.cos(a)];},standard(0xffffff,{map:plaque,emissive:0xffd3a6,emissiveMap:plaque,emissiveIntensity:.21,roughness:.61,metalness:.17,side:T.DoubleSide}));
  for(const x of [-.085,.085])ellipsoid(plinth,x,.114,.207,.004,.004,.003,brass);
  // A curved snow bank with a sunken footpath.
  const bankHeight=(x,z)=>{
    const edge=Math.min(1,Math.hypot(x,z)/.242),path=x+.025-.045*Math.sin(z*19);
    return rest+.009*Math.sin(29*x+z*5)*Math.cos(36*z)+.012*Math.cos(17*x-36*z)+.017*(1-edge*edge)-.012*Math.exp(-path*path/.0012);
  };
  cyl(model,0,-.188,0,.246,.235,.029,blueShade,94);
  const ground=gridSurface(model,100,24,(u,v)=>{
    const r=.247*v,x=r*Math.sin(tau*u),z=r*Math.cos(tau*u);
    return [x,lerp(bankHeight(x,z),-.190,smooth(.89,1,v)),z];
  },fluff);
  ground.material.side=T.DoubleSide;
  const uv=ground.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++){
    const p=ground.geometry.attributes.position;uv.setXY(i,p.getX(i)*4+.5,p.getZ(i)*4+.5);
  }
  // A continuous copper wire. Warm reflected light gives the curved lens a reference
  // at a different depth from the miniature inside it.
  const backing=group(scene);
  const wallLight=glowMat(0xffb44b,.29),hot=glowMat(0xffc065,.53);
  function strand(a,b,n,facing,sag){
    const bulb=plain(0xffebb2,{toneMapped:false});
    const pos=u=>{const v=a.clone().lerp(b,u);v.y-=sag*u*(1-u)*4;return v;};
    for(let i=0;i<n*3;i++)rod(backing,pos(i/(3*n)).toArray(),pos((i+1)/(3*n)).toArray(),.0024,patina,.0024,6);
    for(let i=0;i<n;i++){
      const v=pos((i+.5)/n),length=.020+.018*(1+Math.cos(i*2.82));
      const lamp=group(backing,v.x,v.y,v.z);lamp.rotation.y=facing;
      rod(lamp,[0,0,0],[0,-length,0],.0018,patina);
      cyl(lamp,0,-length,0,.006,.008,.013,brass,9);
      ellipsoid(lamp,0,-length-.015,0,.009,.013,.009,bulb);
      plane(lamp,0,-length-.015,.012,.105,.105,hot);
      plane(lamp,0,-length-.018,-.046,.287,.287,wallLight);
    }
  }
  const bend=V(-halfRoom+.149,1.922,rear+.153);
  strand(V(-halfRoom+.149,1.895,-2.40),bend,12,Math.PI/2,.422);
  strand(bend,V(-3.93,1.91,rear+.153),8,0,.286);
  if(batch)batch(backing);
  const lamps=[];
  function lightDot(p,x,y,z,size){
    const a=group(p,x,y,z);
    ellipsoid(a,0,0,0,size,size,size,wick);
    lamps.push(a);
  }
  const home=group(model,-.014,-.164,-.030);home.rotation.y=-.37;
  box(home,0,.063,0,.178,.139,.151,timber);
  for(let i=0;i<13;i++){
    const y=.0108*i+.004;
    for(const d of [-1,1]){
      rod(home,[-.098,y,.074*d],[.098,y,.074*d],.006,i%3?timber:larch,.006,9);
      rod(home,[.088*d,y,-.086],[.088*d,y,.086],.006,i%3?larch:timber,.006,9);
    }
  }
  for(let i=0;i<11;i++){
    const w=.175-i*.0155;box(home,0,.134+.009*i,0,w,.0096,.147,i%4?timber:larch);
  }
  function windowPane(p,x,y,z,a,w,h,shutters=true){
    const win=group(p,x,y,z);win.rotation.y=a;
    box(win,0,0,0,w+.012,h+.014,.005,dark);
    box(win,0,0,.003,w,h,.003,lit);
    box(win,0,0,.006,.0032,h,.003,timber);
    box(win,0,.003,.006,w,.003,.003,timber);
    box(win,0,-h*.5-.005,.007,w+.017,.004,.016,larch);
    ellipsoid(win,0,-h*.5-.002,.012,w*.66,.003,.008,fluff);
    if(shutters)for(const d of [-1,1]){
      box(win,d*(w*.5+.012),0,0,.011,h+.006,.005,hedge);
      for(let i=-2;i<=2;i++)box(win,d*(w*.5+.012),i*h*.17,.004,.011,.002,.003,enamel);
    }
    plane(win,0,0,.012,w*3.2,h*3,halo);
  }
  for(const d of [-1,1]){
    windowPane(home,d*.055,.078,.082,0,.032,.048);
    windowPane(home,d*.094,.073,.029,d*Math.PI/2,.032,.055);
    windowPane(home,d*.094,.073,-.037,d*Math.PI/2,.032,.055);
  }
  windowPane(home,0,.164,.078,0,.029,.031,false);
  box(home,0,.052,.082,.040,.098,.008,dark);
  box(home,0,.052,.088,.034,.093,.006,scarf);
  box(home,0,.082,.092,.023,.020,.002,lit);
  for(const x of [-.009,.009])box(home,x,.037,.093,.012,.042,.002,timber);
  ellipsoid(home,.013,.054,.095,.003,.003,.003,brass);
  box(home,0,.013,.091,.070,.021,.046,larch);
  box(home,0,.022,.104,.073,.006,.027,fluff,.002);
  for(const d of [-1,1]){
    const roof=group(home,d*.056,.169,0);roof.rotation.z=-d*.823;
    box(roof,0,0,0,.168,.012,.205,dark);
    box(roof,0,.013,0,.175,.019,.211,fluff,.007);
    for(let i=0;i<15;i++){
      const z=i*.0138-.098;
      ellipsoid(roof,d*.078,.014,z,.010+random()*.005,.007+random()*.004,.013,fluff);
      if(i%3)rod(roof,[d*.079,.008,z],[d*.087,-random()*.027,z],.0028,blueShade,.0001,6);
    }
    for(let i=0;i<10;i++)lightDot(roof,-.072+i*.016,-.005,.104,.0024);
  }
  box(home,.056,.203,-.043,.033,.092,.031,charcoal);
  for(let i=0;i<7;i++)box(home,.056,.180+.010*i,-.043,.034,.0086,.032,timber);
  box(home,.056,.247,-.043,.046,.010,.041,fluff,.002);
  box(home,.056,.252,-.043,.016,.004,.018,dark);
  // Footprints in pairs, a timber fence, and two warm pools by the road.
  for(let i=0;i<11;i++){
    const z=.107+.011*i,x=-.018+.044*Math.sin(z*19)+.006*(i%2?1:-1);
    ellipsoid(model,x,bankHeight(x,z)+.0007,z,.0038,.0015,.0065,blueShade).rotation.y=.35-.1*i;
  }
  for(let i=0;i<=8;i++){
    const a=(i-4)*.264;
    if(Math.abs(a)<.38)continue;
    const x=.204*Math.sin(a),z=.204*Math.cos(a),y=bankHeight(x,z);
    box(model,x,y+.016,z,.009,.049,.009,timber);
    ellipsoid(model,x,y+.041,z,.0065,.0038,.0065,fluff);
    if(i===2||i===8)continue;
    const nx=.204*Math.sin(a+.264),nz=.204*Math.cos(a+.264),ny=bankHeight(nx,nz);
    for(const h of [.012,.028])rod(model,[x,y+h,z],[nx,ny+h,nz],.003,larch,.003,6);
    rod(model,[x,y+.031,z],[nx,ny+.031,nz],.002,fluff,.002,6);
  }
  for(const d of [-1,1]){
    const x=d*.063-.02,z=.125+d*.021,y=bankHeight(x,z);
    const lantern=group(model,x,y-.006,z);
    cyl(lantern,0,.044,0,.002,.003,.091,charcoal,10);
    cyl(lantern,0,.085,0,.010,.007,.020,lit,6);
    cyl(lantern,0,.099,0,.002,.015,.010,charcoal,6);
    cyl(lantern,0,.103,0,.002,.013,.007,fluff,6);
    for(let i=0;i<4;i++){const a=i*1.57;rod(lantern,[.007*Math.sin(a),.075,.007*Math.cos(a)],[.010*Math.sin(a),.096,.010*Math.cos(a)],.0009,charcoal);}
    lightDot(lantern,0,.086,0,.004);flat(lantern,0,.012,0,.110,.119,halo);
    if(d===1){const l=new T.PointLight(0xffaa42,.024,.176,2);l.position.set(x,y+.082,z);piece.add(l);}
  }
  // Snow laden fir sprays. The boughs are crossed in 3D so the trees work in profile.
  const needles=plain(0x8c9fb1,{map:tex['snow-bough'],alphaTest:.30,side:T.DoubleSide,toneMapped:false});
  const brush=plain(0xd2dfef,{map:tex['snow-bough'],alphaTest:.32,side:T.DoubleSide,toneMapped:false});
  for(const [x,z,h] of [[-.157,.034,.261],[.153,-.012,.325],[-.101,-.134,.321],[.075,-.142,.297],[-.190,-.046,.162],[.133,.097,.153],[-.125,.115,.117],[.178,.054,.109]]){
    const root=group(model,x,bankHeight(x,z)-.012,z);
    cyl(root,0,h*.48,0,.001,.005,h,timber,7);
    flat(root,0,.014,0,h*.63,h*.62,occlusion);
    for(let j=0;j<16;j++){
      const f=j/16,y=h*(.14+.84*f),radius=h*(.253*(1-f)**.82+.019);
      const n=9-Math.floor(f*3);
      for(let k=0;k<n;k++){
        const a=j*2.39+(k+.31*random())*tau/n,len=radius*(.73+random()*.41);
        const seg=group(root,0,y,0);seg.rotation.y=a;seg.rotation.z=-.25+.23*random()+.74*f;
        const spray=plane(seg,len*.5,0,0,len*1.08,len*.80,k%3?needles:brush);spray.rotation.x=random()*1.88-.94;
        if((j*5+k)%16===0&&h>.18&&j<13)lightDot(seg,len*.83,.002,0,.0023);
      }
    }
    for(let i=0;i<4;i++)plane(root,0,h*.967,0,h*.075,h*.049,brush).rotation.set(0,i*1.36,1.51);
  }
  // A tiny snowman, hand knitted scarf and twig arms.
  const friend=group(model,.083,bankHeight(.083,.137),.137);
  ellipsoid(friend,0,.018,0,.022,.025,.022,fluff);
  ellipsoid(friend,0,.050,0,.016,.017,.016,fluff);
  for(const x of [-.006,.006])ellipsoid(friend,x,.054,.014,.002,.002,.002,charcoal);
  rod(friend,[0,.049,.015],[-.002,.048,.028],.0027,larch,.0003);
  for(const d of [-1,1])rod(friend,[.013*d,.030,0],[.036*d,.040,0],.0013,timber);
  bead(friend,.036,.014,.0035,scarf);box(friend,.009,.028,.016,.007,.024,.006,scarf);
  cyl(friend,0,.066,0,.020,.020,.003,charcoal);cyl(friend,0,.075,0,.012,.014,.017,charcoal);
  const lights=lamps.map(l=>{const v=l.getWorldPosition(V());return piece.worldToLocal(v);});
  if(batch){batch(model);batch(stand);}
  const shimmer=globeLightCloud(piece,lights);
  const shell=globeCrystal(piece,R);
  const flakes=globeSnow(piece,R,rest,random,bankHeight);
  globeMechanism={piece,pivot,yaw,turn:0,lean:0,age:19,flakes,shimmer,shell,lights};
  bindGlassTurn(globeMechanism);
}
// The grab region follows the projected sphere, including the off-axis framing on phones.
function bindGlassTurn(m){
  const touch=m.touch=document.createElement('div');
  touch.id='glassTurn';touch.hidden=true;touch.setAttribute('aria-hidden','true');
  byId('veil').prepend(touch);
  touch.onpointerdown=e=>{
    if(e.button!==0||m.drag||overlay!=='story'||activeMemory!=='snow')return;
    touch.setPointerCapture(e.pointerId);
    m.drag={id:e.pointerId,x:e.clientX,y:e.clientY,turn:m.turn,slide:false,size:Math.max(100,touch.clientWidth)};
    e.preventDefault();
  };
  touch.onpointermove=e=>{
    const d=m.drag;if(!d||e.pointerId!==d.id)return;
    const x=e.clientX-d.x,y=e.clientY-d.y;
    if(!d.slide&&Math.hypot(x,y)>5){d.slide=true;shakeWinterGlobe();}
    if(!d.slide)return;
    m.turn=clamp(d.turn+x*3.23/d.size,-1.58,1.58);
    m.lean=clamp(y*.36/d.size,-.103,.103);
  };
  function release(e){
    if(!m.drag||e.pointerId!==m.drag.id)return;
    const moved=m.drag.slide;
    m.drag=null;m.lean=0;
    if(e.type!=='pointerup'||overlay!=='story'||activeMemory!=='snow')return;
    if(moved){playMemorySound('snow');shakeWinterGlobe();}
    else {const btn=byId('storyStage').querySelector('.story-action');if(btn&&!btn.hidden)btn.click();else shakeWinterGlobe();}
  }
  touch.onpointerup=touch.onpointercancel=touch.onlostpointercapture=release;
}
function trackGlassTurn(m,dt){
  const show=overlay==='story'&&activeMemory==='snow';
  if(m.touch.hidden===show)m.touch.hidden=!show;
  if(!show){m.drag=null;m.lean=0;}
  if(!m.drag&&(!show||(!reduceMotion&&m.age>3))){
    m.turn=reduceMotion?0:m.turn*Math.exp(-dt*(show?.84:3.8));
    if(Math.abs(m.turn)<.0001)m.turn=0;
  }
  m.piece.rotation.y=m.yaw+m.turn;
  if(!show)return;
  const center=m.piece.getWorldPosition(V()),d=center.distanceTo(camera.position);
  const diameter=.302*innerHeight/(Math.tan(camera.fov*Math.PI/360)*Math.sqrt(Math.max(.08,d*d-.302*.302)));
  center.project(camera);
  const left=Math.round((1+center.x)*innerWidth*.5),top=Math.round((1-center.y)*innerHeight*.5);
  const dims=[left,top,Math.ceil(diameter)].join();
  if(dims!==m.layout){
    m.layout=dims;
    Object.assign(m.touch.style,{width:Math.ceil(diameter)+'px',height:Math.ceil(diameter)+'px',left:left+'px',top:top+'px'});
  }
}
function globeLightCloud(g,lights){
  const geo=new T.BufferGeometry().setFromPoints(lights);
  const m=new T.PointsMaterial({color:0xffaa46,map:radialMap,transparent:true,opacity:.91,size:.036,blending:T.AdditiveBlending,toneMapped:false,depthWrite:false});
  const dots=new T.Points(geo,m);g.add(dots);dots.renderOrder=1;return dots;
}
function globeSnow(g,R,rest,random,bank){
  const flakes=[],positions=[],sizes=[];
  for(let i=0;i<2260;i++){
    const a=random()*tau,r=.231*Math.sqrt(random()),x=r*Math.sin(a),z=r*Math.cos(a);
    const root=bank(x,z)+.003,y=Math.sqrt(R*R-r*r)*.89;
    // A little snow comes to rest on the roof and upper branches.
    let contact=root;
    const rx=(x+.014)*.932+(z+.03)*.362,rz=-(x+.014)*.362+(z+.03)*.932;
    if(Math.abs(rx)<.106&&Math.abs(rz)<.098)contact=.092-1.035*Math.abs(rx);
    if((x+.157)**2+(z-.034)**2<.0035)contact=Math.max(contact,.09-Math.hypot(x+.157,z-.034)*3.4);
    if((x-.153)**2+(z+.012)**2<.005)contact=Math.max(contact,.154-Math.hypot(x-.153,z+.012)*3.3);
    flakes.push({a,r,y,root:contact,phase:random(),speed:.054+random()*.155,drift:random()-.5});
    positions.push(0,0,0);sizes.push(.0014+.0037*random()**3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('diameter',new T.Float32BufferAttribute(sizes,1));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{pixels:{value:400}},
    vertexShader:`attribute float diameter;uniform float pixels;varying float alpha;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(pixels*diameter/max(.25,-p.z),1.3,9.);
      alpha=.42+diameter*94.;
    }`,
    fragmentShader:`varying float alpha;
      void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.94,.965,1.,alpha*(1.-smoothstep(.19,.5,r)));}`
  });
  const snow=new T.Points(geo,m);snow.renderOrder=2;snow.frustumCulled=false;g.add(snow);
  return {flakes,snow};
}
// Refraction uses a copy of the real framebuffer immediately before the glass.
// A reflected cabin panorama, double interface, and tiny suspended air bubbles
// are seen on the sphere, at angles that change while walking past it.
function globeCrystal(piece,radius){
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{
      room:{value:tex['cabin-radiance']},behind:{value:null},scale:{value:new T.Vector2(1,1)},valid:{value:0}
    },
    vertexShader:`
      varying vec3 nw,eye;
      varying vec4 centre;
      void main(){
        nw=mat3(modelMatrix)*normal;
        eye=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        centre=projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 nw,eye;varying vec4 centre;
      uniform sampler2D room,behind;uniform vec2 scale;uniform float valid;
      vec2 envUV(vec3 d){return vec2(.5+atan(d.z,d.x)*.15915494,.5+asin(clamp(d.y,-1.,1.))*.31830989);}
      float glow(vec3 d,vec3 dir,float k){vec3 v=d-normalize(dir);return exp(-dot(v,v)*k);}
      float boxLight(vec2 p,vec2 size){
        vec2 d=(abs(p)-size);return 1.-smoothstep(-.023,.023,max(d.x,d.y));
      }
      void main(){
        vec3 n=normalize(nw),v=normalize(eye),refl=reflect(v,n);
        float cosI=clamp(dot(-v,n),.0,1.);
        float f=.038+.94*pow(1.-cosI,4.2);
        vec2 uv=gl_FragCoord.xy/scale,off=uv-(centre.xy/centre.w*.5+.5);
        float bend=.079+.080*pow(1.-cosI,1.59);
        vec2 coord=uv-off*bend;
        vec3 through=texture2D(behind,coord).rgb;
        through.r=texture2D(behind,coord-.0034*off).r;
        through.b=texture2D(behind,coord+.0034*off).b;
        vec3 cabin=texture2D(room,envUV(refl)).rgb;
        vec3 mirror=pow(cabin,vec3(2.16))*3.5;
        float rim=1.-cosI;
        float band=exp(-1050.*(cosI-.254)*(cosI-.254))+.6*exp(-620.*(cosI-.354)*(cosI-.354));
        vec3 blue=vec3(.47,.74,.93);
        vec3 tint=mix(vec3(.978,1.045,1.078),vec3(.53,.74,.83),smoothstep(.10,.87,rim));
        vec3 color=through*tint+vec3(.007,.025,.048)*(.66+.66*rim);
        color=mix(color,mirror*.86+blue*.18,f);
        color+=mirror*(.078+.155*rim)+blue*(.08*band+.115*rim);
        // Six panes of cold window light and a warm reflection from the hearth.
        vec3 w=normalize(vec3(.071,.68,.73)),right=normalize(cross(vec3(0.,1.,0.),w));
        vec2 p=vec2(dot(refl,right),dot(refl,cross(w,right)))/max(.01,dot(refl,w));
        p.y+=.245*p.x;
        float panes=0.;
        for(int i=0;i<3;i++)for(int j=0;j<2;j++)
          panes+=boxLight(p-vec2((float(i)-1.)*.168,(float(j)-.5)*.344),vec2(.071,.151));
        color+=vec3(.58,.78,1.)*(panes*.47+glow(refl,w,3.4)*.088);
        color+=vec3(.92,.97,1.)*(.81*glow(refl,vec3(.24,.78,.58),390.)+.29*glow(refl,vec3(.24,.78,.58),67.));
        color+=vec3(1.,.69,.30)*(.63*glow(refl,vec3(.79,.44,-.41),25.)+.69*glow(refl,vec3(.79,.44,-.41),200.));
        for(int i=0;i<8;i++){
          float k=float(i)/7.;vec3 d=vec3(.42+k*.56,.56-k*.58,-.81+k*.36);
          color+=vec3(1.,.74,.36)*(.86*glow(refl,d,1600.)+.12*glow(refl,d,93.));
        }
        // A narrow secondary glint on the inside surface of the glass wall.
        vec2 radial=normalize(off*scale+vec2(1e-6));
        float edge1=exp(-1180.*(cosI-.295)*(cosI-.295));
        float edge2=exp(-460.*(cosI-.34)*(cosI-.34));
        float shine=pow(max(0.,dot(radial,vec2(-.82,.572))),13.)+.46*pow(max(0.,dot(radial,vec2(.94,-.341))),8.);
        color+=vec3(.95,.98,1.)*shine*(.41*edge1+.16*edge2+.20*rim);
        color+=vec3(.7,.88,1.)*.41*exp(-100.*cosI*cosI);
        gl_FragColor=vec4(color,valid>.5?1.:.18+f*.62);
      }`
  });
  const sphere=mesh(piece,new T.SphereGeometry(radius,100,72),glass);sphere.renderOrder=4;
  let copied=null;
  const size=new T.Vector2(),origin=new T.Vector2(0,0);
  sphere.onBeforeRender=(r,scene,eye)=>{
    const u=glass.uniforms;
    if(r.getRenderTarget()||eye!==camera||eye.position.distanceToSquared(sphere.getWorldPosition(V()))>9){u.valid.value=0;return;}
    r.getDrawingBufferSize(size);
    if(!copied||copied.image.width!==size.x||copied.image.height!==size.y){
      if(copied)copied.dispose();
      copied=new T.FramebufferTexture(size.x,size.y);
      copied.minFilter=copied.magFilter=T.LinearFilter;
      u.behind.value=copied;u.scale.value.copy(size);
    }
    r.copyFramebufferToTexture(origin,copied);
    u.valid.value=1;
  };
  return sphere;
}
function updateWinterGlobe(t,dt){
  if(!globeMechanism)return;
  const m=globeMechanism;
  m.age+=dt;
  const age=reduceMotion?14:m.age;
  const pulse=Math.sin(age*20)*Math.exp(-age*2.83);
  m.pivot.rotation.z=.115*pulse+.55*m.lean;m.pivot.rotation.x=-.105*pulse+.86*m.lean;
  trackGlassTurn(m,dt);
  const {snow,flakes}=m.flakes;
  snow.material.uniforms.pixels.value=renderer.domElement.height/(2*Math.tan(camera.fov*Math.PI/360));
  const attr=snow.geometry.attributes.position;
  const time=reduceMotion?0:t;
  if(reduceMotion&&attr.version>0&&m.still)return;
  m.still=reduceMotion;
  if(m.age>10&&camera.position.distanceToSquared(m.piece.getWorldPosition(V()))>12&&attr.version>0)return;
  for(let i=0;i<flakes.length;i++){
    const q=flakes[i];
    const ambient=i<310,delay=.48*q.phase,elapsed=Math.max(0,age-delay);
    const ascent=.42+q.speed*2,peak=q.y*(.40+.6*q.phase);
    let level=smooth(0,ascent,elapsed);
    if(elapsed>ascent)level=Math.max(0,1-(elapsed-ascent)*q.speed*1.3);
    const h=ambient?(time*q.speed*.51+q.phase)%1:1-level;
    // Small cross currents slow near the ground. The final resting position
    // stays over its own roof, branch or patch of snow.
    const current=ambient?1-h:level;
    const angle=q.a+current*(.35*Math.sin(.71*time+q.phase*17)+q.drift*.14*Math.cos(2.1*time+q.a))
      +Math.min(1,elapsed)*4.23*level+level*q.drift*6.4;
    const y=ambient?lerp(q.y,q.root,h):lerp(peak,q.root,h);
    const r=Math.min(Math.abs(q.r+.013*(1-h)*Math.sin(q.a*7+time*3)),Math.sqrt(Math.max(.0001,.288**2-y*y)));
    attr.setXYZ(i,r*Math.sin(angle),y,r*Math.cos(angle));
  }
  attr.needsUpdate=true;
}
