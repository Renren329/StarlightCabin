// Joinery, entry furniture and the library, in metres.
function fitWallPanels(){
  const mould=timber(0xb7a58d,.82);
  function run(parent,length){
    const bays=Math.round(length/.56),pitch=length/bays;
    for(let i=0;i<bays;i++){
      const mid=-length/2+(i+.5)*pitch,w=pitch-.080;
      for(const y of [.132,.486])box(parent,mid,y,.015,w,.014,.016,mould,.003);
      for(const s of [-1,1])box(parent,mid+s*w/2,.309,.015,.014,.362,.016,mould,.003);
    }
    box(parent,0,.526,.007,length,.012,.022,mould,.003);
  }
  for(const [x,z,angle,length] of [[0,rear+.171,0,roomW-.20],[0,front-.186,Math.PI,roomW-.20],
    [-halfRoom+.153,roomMid,Math.PI/2,roomD-.21],[halfRoom-.153,roomMid,-Math.PI/2,roomD-.21]]){
    const face=group(room,x,0,z);face.rotation.y=angle;run(face,length);
  }
}

function vaultAt(x){return ridge-(ridge-ceil)*Math.abs(x)/halfRoom;}

function buildVaultedHall(){
  const rise=ridge-ceil,incline=Math.atan2(rise,halfRoom);
  const timberDark=timber(0x9a7b5d,.82),beamWood=timber(0xc1a47f,.80);
  const plankMats=[0xbba384,0xb19a7f,0xae9173,0xc2aa8d].map(c=>timber(c,.88));
  for(const board of plankMats)board.userData.ceilingReceiver=true;
  const peg=standard(0x735637,{roughness:.80});
  const iron=standard(0x63584b,{metalness:.40,roughness:.67});
  function member(a,b,width,depth,material,bevel=0){
    const start=V(...a),finish=V(...b),dir=finish.clone().sub(start),mid=start.add(finish).multiplyScalar(.5);
    const piece=box(room,mid.x,mid.y,mid.z,width,dir.length(),depth,material,bevel);
    piece.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return piece;
  }
  // Plank joints follow the true pitched surface; collar ties sit above the crown.
  const plankCount=27,slopeW=Math.hypot(halfRoom,rise)/plankCount;
  for(const side of [-1,1]){
    for(let i=0;i<plankCount;i++){
      const x=side*halfRoom*(i+.5)/plankCount,y=vaultAt(x);
      const seams=[rear-.10,roomMid-2.15+(i%3)*.67,roomMid+2.05+(i%4)*.50,front+.10];
      for(let k=1;k<seams.length;k++){
        const z0=seams[k-1],z1=seams[k];
        const plank=box(room,x,y+.055,(z0+z1)/2,slopeW-.002,.112,z1-z0-.003,plankMats[(i*7+k*3)%4]);
        plank.rotation.z=-side*incline;
      }
    }
    const x=side*(halfRoom-.08);
    box(room,x,ceil-.055,roomMid,.19,.225,roomD+.04,beamWood,.009);
    // Two purlins down each slope retain the long boards between frames.
    for(const f of [.35,.70]){
      const x=side*halfRoom*f;
      const p=box(room,x,vaultAt(x)-.13,roomMid,.14,.17,roomD+.05,timberDark,.007);
      p.rotation.z=-side*incline;
    }
  }
  box(room,0,ridge-.112,roomMid,.242,.28,roomD+.08,beamWood,.009);
  const span=roomD-.36;
  for(let i=0;i<6;i++){
    const z=rear+.18+span*i/5;
    for(const side of [-1,1]){
      const x=side*(halfRoom-.16);
      member([x,ceil-.08,z],[0,ridge-.18,z],.20,.23,beamWood,.009);
      box(room,x,(ceil-.035)/2,z,.207,ceil-.035,.239,timberDark,.008);
      box(room,x,ceil-.21,z,.249,.337,.264,beamWood,.009);
      member([x,ceil-.94,z],[side*(halfRoom-1.23),vaultAt(side*(halfRoom-1.23))-.182,z],.145,.172,beamWood,.006);
      for(const face of [-1,1])for(const [xx,y] of [[x,ceil-.56],[side*(halfRoom-1.10),vaultAt(side*(halfRoom-1.10))-.140]]){
        const pin=cyl(room,xx,y,z+face*.12,.020,.020,.014,peg,9);pin.rotation.x=Math.PI/2;
      }
    }
    // Lift the tie behind the tree to leave a clear interval around the crown.
    const tieDrop=i===1?.565:1.03;
    const collarY=ridge-tieDrop,extent=halfRoom*(ridge-collarY)/(ridge-ceil);
    box(room,0,collarY-.12,z,extent*2+.04,.17,.19,beamWood,.006);
    box(room,0,ridge-(tieDrop+.15)*.5,z,.112,tieDrop-.27,.145,timberDark,.006);
    for(const x of [-extent*.86,extent*.86])box(room,x,collarY-.12,z,.047,.183,.20,iron,.002);
  }
  const shape=()=>{const s=new T.Shape();s.moveTo(-halfRoom,ceil-.012);s.lineTo(halfRoom,ceil-.012);s.lineTo(0,ridge+.011);s.closePath();return s;};
  const hallGable=shape(),opening=new T.Path();
  const sill=4.22,peak=6.45,edge=5.27,width=1.64;
  const outline=[[-width,sill],[width,sill],[width,edge],[0,peak],[-width,edge]];
  opening.moveTo(...outline[0]);for(const pt of outline.slice(1).reverse())opening.lineTo(...pt);opening.closePath();
  hallGable.holes.push(opening);
  const gableSurface=shape=>new T.ExtrudeGeometry(shape,{depth:.15,bevelEnabled:false});
  mesh(room,gableSurface(hallGable),limewash,0,0,rear-.071);
  mesh(room,gableSurface(shape()),leftWall,0,0,front-.077);
  const surround=group(room,0,0,rear+.140);
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    member([a[0],a[1],rear+.152],[b[0],b[1],rear+.152],.107,.125,beamWood,.006);
  }
  for(const x of [-.82,0,.82]){
    const top=peak-(peak-edge)*Math.abs(x)/width;
    box(surround,x,(sill+top)/2,0,.049,top-sill,.057,polished,.003);
  }
  box(surround,0,5.045,.006,width*2,.056,.063,polished,.003);
  box(surround,0,sill-.014,.012,width*2+.18,.104,.218,beamWood,.009);
  // A soft wash of blue in the gable panes leaves the deep mountain backdrop visible.
  const glassShape=new T.Shape();
  glassShape.moveTo(...outline[0]);for(const pt of outline.slice(1))glassShape.lineTo(...pt);glassShape.closePath();
  const glass=plain(0x7595ac,{transparent:true,opacity:.102,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  mesh(room,new T.ShapeGeometry(glassShape),glass,0,0,rear+.008);
  box(room,0,ceil-.042,rear+.14,roomW-.15,.155,.177,timberDark,.006);
  box(room,0,ceil-.042,front-.14,roomW-.15,.155,.177,timberDark,.006);
}

function libraryGlobe(shelf){
  const base=.13+2*(2.33-.15)/4+.033;
  const g=group(shelf,.48,base,.016);
  const brass=standard(0xb19562,{metalness:.76,roughness:.34,envMapIntensity:.89});
  const dial=standard(0x786a4f,{metalness:.52,roughness:.49});
  turned(g,0,0,0,[[.068,0],[.089,.006],[.090,.014],[.078,.021],[.059,.027],[.048,.032],[.032,.041],[.022,.060],[.026,.069],[.024,.074],[.020,.080]],polished,44);
  const pivot=group(g,0,.240,0);pivot.rotation.set(-.08,-.32,-.40);
  const map=standard(0xe3dcc6,{map:tex['globe-gores'],roughness:.57,envMapIntensity:.73});
  const sphere=mesh(pivot,new T.SphereGeometry(.139,50,32),map);sphere.rotation.y=-1.20;
  const arc=[];for(let i=0;i<=30;i++){
    const a=(i/30)*Math.PI;arc.push([-.154*Math.sin(a),.154*Math.cos(a),0]);
  }
  pipingCurve(pivot,arc,.0048,brass);
  for(let i=1;i<18;i++){
    const a=i*Math.PI/18,r=.154;
    rod(pivot,[-(r-.002)*Math.sin(a),(r-.002)*Math.cos(a),.005],[-(r+.0018)*Math.sin(a),(r+.0018)*Math.cos(a),.005],.0008,dial,.0008,5);
  }
  for(const s of [-1,1]){
    cyl(pivot,0,s*.146,0,.0044,.0044,.021,brass,12);
    ellipsoid(pivot,0,s*.156,0,.008,.007,.008,brass);
  }
  pipingCurve(g,[[0,.069,0],[-.010,.088,0],[-.055,.108,0],[-.079,.120,0]],.006,brass);
  const end=group(shelf,.118,base,.008);
  box(end,0,.004,.018,.069,.008,.197,dial,.003);
  box(end,.027,.071,.005,.006,.14,.161,dial,.002);
}

function entryBoots(){
  const zone=group(room,3.26,.002,front-.48);
  const fibre=canvasTexture(384,288,(ctx,w,h)=>{
    let seed=31;
    const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    ctx.fillStyle='#866c4b';ctx.fillRect(0,0,w,h);
    for(let i=0;i<26500;i++){
      const x=noise()*w,y=noise()*h,light=40+noise()*108;
      ctx.strokeStyle='rgba('+Math.floor(light*1.27)+','+Math.floor(light)+','+Math.floor(light*.65)+',.75)';
      ctx.lineWidth=.45+noise()*.7;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+1+noise()*3.5,y-1-noise()*4.5);ctx.stroke();
    }
    ctx.strokeStyle='rgba(80,63,38,.48)';ctx.lineWidth=2;ctx.strokeRect(8,8,w-16,h-16);
  });
  const rubber=standard(0x574b3b,{roughness:.96});
  const coir=standard(0xcbb697,{map:fibre,bumpMap:fibre,bumpScale:.0023,roughness:1});
  box(zone,0,.009,0,.81,.018,.58,rubber,.008);
  flat(zone,0,.019,0,.791,.559,coir);
  const mats=Array.from({length:6},(_,i)=>{
    const map=tex['boot-'+i];map.flipY=false;map.wrapS=map.wrapT=T.RepeatWrapping;
    return standard(0xe4ded2,{map,roughness:[.37,.9,.88,.83,.74,.93][i],metalness:i===0?.76:0,envMapIntensity:i===0?.87:.39});
  });
  const normal=tex['boot-5-normal'];normal.flipY=false;normal.wrapS=normal.wrapT=T.RepeatWrapping;
  mats[5].normalMap=normal;mats[5].normalScale=new T.Vector2(.42,-.42);
  const shoes=[group(zone,-.105,.020,-.039),group(zone,.122,.020,.025)];
  shoes[0].rotation.y=1.87;shoes[1].rotation.y=1.45;
  for(const part of entryBootParts)mesh(shoes[part.side],decodeModelGeometry(part),mats[part.material]);
}

function entryDoorHardware(){
  for(const y of [.33,1.24,2.14]){
    box(door,-.486,y,.102,.050,.088,.006,doorMetal,.003);
    cyl(door,-.508,y,.114,.009,.009,.082,doorMetal,14);
    for(const sy of [-.025,.025])ellipsoid(door,-.475,y+sy,.106,.0041,.0041,.0016,antique);
  }
  const hooks=group(room,3.30,1.56,front-.16);hooks.rotation.y=Math.PI;
  const ring=mesh(hooks,new T.TorusGeometry(.029,.0034,8,38),doorMetal,0,.213,.108);
  ring.rotation.set(-.20,.21,.05);
  for(const [x,angle,length] of [[-.005,-.18,.077],[.010,.33,.064]]){
    const key=group(hooks,x,.197,.115);key.rotation.z=angle;
    mesh(key,new T.TorusGeometry(.013,.0027,7,22),doorMetal);
    rod(key,[0,-.012,0],[0,-length,0],.0035,doorMetal,.0031,8);
    box(key,.005,-length+.004,0,.013,.007,.006,doorMetal);
    box(key,.008,-length+.013,0,.016,.006,.006,doorMetal);
  }
}

let pierMirror=null;
function installPierMirror(){
  const centerX=-.30,z=front-.196,baseY=1.00,radius=.325,shoulder=.93;
  const frame=group(room,centerX,baseY,z);frame.rotation.y=Math.PI;
  const path=(r,bottom)=>{
    const p=new T.Shape();p.moveTo(-r,bottom);p.lineTo(r,bottom);p.lineTo(r,shoulder);
    p.absarc(0,shoulder,r,0,Math.PI,false);p.lineTo(-r,bottom);return p;
  };
  // A solid walnut back, fine brass bead and coved moulding shadow the edge of the silver.
  mesh(frame,new T.ExtrudeGeometry(path(radius+.047,-.046),{depth:.028,bevelEnabled:true,bevelSegments:3,bevelSize:.011,bevelThickness:.009,curveSegments:32}),darkOak);
  for(const [r,bottom,depth,width,material] of [[radius+.040,-.034,.039,.012,polished],[radius+.018,-.018,.047,.009,darkOak],[radius+.002,-.004,.050,.0038,doorMetal]]){
    for(const sign of [-1,1])rod(frame,[r*sign,bottom,depth],[r*sign,shoulder,depth],width,material,width,10);
    rod(frame,[-r,bottom,depth],[r,bottom,depth],width,material,width,10);
    const arc=mesh(frame,new T.TorusGeometry(r,width,8,54,Math.PI),material,0,shoulder,depth);
  }
  const surface=new T.ShapeGeometry(path(radius,0),42),template=SilveredMirror.ReflectorShader;
  const shader={...template,vertexShader:'varying vec2 localSilver;\n'+template.vertexShader.replace('vUv = textureMatrix','localSilver=position.xy;\n vUv = textureMatrix'),fragmentShader:`
    uniform sampler2D tDiffuse;
    varying vec4 vUv;varying vec2 localSilver;
    float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      vec3 light=texture2DProj(tDiffuse,vUv).rgb;
      float side=localSilver.y>.93?.325-length(localSilver-vec2(0.,.93)):.325-abs(localSilver.x);
      float edge=min(side,localSilver.y);
      float wear=(1.-smoothstep(.002,.017,edge))*(.15+.55*grain(floor(localSilver*1173.)));
      gl_FragColor=vec4(mix(light*vec3(.83,.84,.80)+vec3(.005,.006,.005),vec3(.095,.069,.039),wear),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`};
  const mirror=new SilveredMirror(surface,{textureWidth:480,textureHeight:480,clipBias:.0015,multisample:0,shader});
  mirror.position.set(centerX,baseY,z-.048);mirror.rotation.y=Math.PI;scene.add(mirror);
  pierMirror=mirror;
  const capture=mirror.onBeforeRender;
  const eye=V(Infinity,0,0),look=new T.Quaternion();let last=-Infinity;
  mirror.onBeforeRender=function(renderer,world,view){
    if(view!==camera||renderer.getRenderTarget())return;
    const now=performance.now();
    const moving=eye.distanceToSquared(view.position)>.0001||1-Math.abs(look.dot(view.quaternion))>.000015;
    if(now-last<(moving?54:170))return;
    capture.call(this,renderer,world,view);
    last=now;eye.copy(view.position);look.copy(view.quaternion);
  };
  stage.addEventListener('webglcontextrestored',()=>{last=-Infinity;});
}

function hallBarometer(){
  const g=group(room,halfRoom-.10,1.56,2.29);g.rotation.y=-Math.PI/2;
  const dial=canvasTexture(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#dfd3ad';ctx.fillRect(0,0,w,h);ctx.translate(256,256);ctx.strokeStyle='#4d463a';ctx.fillStyle='#433d33';
    for(let div=0;div<=80;div++){
      const a=(.75+div*1.50/80)*Math.PI;
      ctx.save();ctx.rotate(a);ctx.lineWidth=div%10===0?3:div%5===0?2:1;
      ctx.beginPath();ctx.moveTo(div%10===0?176:div%5===0?186:195,0);ctx.lineTo(213,0);ctx.stroke();
      ctx.restore();
      if(div%10===0){ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='23px Georgia';ctx.fillText(String(960+div),151*Math.cos(a),151*Math.sin(a));}
    }
    ctx.textAlign='center';ctx.font='18px Georgia';ctx.fillText('ANEROID',0,83);ctx.font='13px Georgia';ctx.fillText('BAROMETER',0,101);
    ctx.font='italic 16px Georgia';ctx.fillText('hPa',0,126);
    for(const radius of [218,223,228]){ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,radius,0,tau);ctx.stroke();}
  });
  const walnut=timber(0x987955,.73),brass=doorMetal;
  function bezel(profile,material){const q=turned(g,0,0,0,profile,material,64);q.rotation.x=Math.PI/2;}
  bezel([[.132,0],[.154,.009],[.157,.018],[.145,.026],[.144,.031],[.135,.039]],walnut);
  bezel([[.126,.032],[.135,.037],[.138,.045],[.133,.052],[.121,.053],[.121,.047]],brass);
  mesh(g,new T.CircleGeometry(.124,64),standard(0xffefd2,{map:dial,roughness:.83}),0,0,.046);
  const hand=group(g,0,0,.049);hand.rotation.z=-.66;
  rod(hand,[0,-.022,0],[0,.100,0],.0028,black,.0007,6);
  const ref=group(g,0,0,.052);ref.rotation.z=-.90;
  rod(ref,[0,-.017,0],[0,.095,0],.0014,brass,.0005,6);
  ellipsoid(g,0,0,.054,.0053,.0053,.0035,brass);
  const glass=standard(0xd9e0d4,{transparent:true,opacity:.055,roughness:.18,metalness:.30,depthWrite:false,envMapIntensity:1.12});
  mesh(g,new T.CircleGeometry(.121,60),glass,0,0,.057);
}

function sealEnvelope(letter){
  const waxSeal=standard(0x853927,{roughness:.49,envMapIntensity:.71});
  const seal=group(letter,0,.012,-.012);
  const edge=new T.Shape();
  for(let i=0;i<=52;i++){
    const a=i*tau/52,r=.017+.0018*Math.sin(3*a+.6)+.0013*Math.cos(7*a);
    if(i===0)edge.moveTo(r,0);else edge.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  const stamp=mesh(seal,new T.ExtrudeGeometry(edge,{depth:.0017,bevelEnabled:true,bevelSize:.0007,bevelThickness:.001,bevelSegments:1}),waxSeal);stamp.rotation.x=-Math.PI/2;
  const rim=mesh(seal,new T.TorusGeometry(.0104,.0008,5,26),waxSeal,0,.0030,0);rim.rotation.x=Math.PI/2;
  rod(seal,[-.003,.003,-.006],[.002,.003,.007],.0008,waxSeal,.0007,5);
  for(const side of [-1,1])for(let k=0;k<3;k++){
    const z=-.005+.003*k;rod(seal,[-.002+.0014*k,.003,z],[side*.005,.003,z+.003],.0008,waxSeal,.0005,5);
  }
}
function hurricaneChimney(lantern){
  const glass=standard(0xe7dbbd,{transparent:true,opacity:.16,roughness:.15,metalness:.31,envMapIntensity:1.28,depthWrite:false,side:T.DoubleSide});
  turned(lantern,0,.052,0,[[.047,0],[.047,.014],[.061,.029],[.067,.055],[.066,.099],[.054,.142],[.046,.192],[.051,.204]],glass,40);
  const wick=standard(0x33271e,{roughness:1});
  turned(lantern,0,.058,0,[[.034,0],[.037,.010],[.029,.020],[.019,.025],[.012,.032]],doorMetal,28);
  box(lantern,0,.094,0,.012,.011,.005,wick);
  const flame=standard(0xffdc86,{emissive:0xffae46,emissiveIntensity:2.2,roughness:1});
  gridSurface(lantern,18,14,(u,v)=>{
    const r=.0084*Math.pow(Math.sin(v*Math.PI),.64)*(1.34-v);
    return [r*Math.cos(tau*u)+.004*v*v,.097+.045*v,r*Math.sin(tau*u)];
  },flame);
  const hinge=mesh(lantern,new T.TorusGeometry(.071,.004,7,30,Math.PI),antique,0,.29,0);hinge.scale.y=1.23;
}
