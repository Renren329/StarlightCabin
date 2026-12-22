// Four places around the tree. Each returned group stays in its own local coordinates for picking.
let festiveHallBuilt=null,festiveMoves=null;
function shakeSnowGlobe(){
  if(typeof shakeWinterGlobe==='function')shakeWinterGlobe();
}
function triggerFestiveAction(name){
  if(name==='snow'){shakeSnowGlobe();return;}
  if(festiveMoves&&Object.hasOwn(festiveMoves.age,name))festiveMoves.age[name]=0;
}
// The visitor's actual walking pose remains untouched during a close view.
function focusTabletop(dt){
  const moves=festiveMoves;
  const key=overlay==='story'&&['mahjong','supper','bar'].includes(activeMemory)?activeMemory:null;
  if(key&&key!==moves.subject){moves.subject=key;moves.lens=0;}
  if(!moves.subject)return;
  const k=moves.subject,wide=innerWidth>=920||(innerWidth>innerHeight&&innerHeight<=510);
  const t=reduceMotion?1:1-Math.exp(-dt*(key?5.3:8));
  moves.lens=lerp(moves.lens,key?1:0,t);
  if(moves.lens<.001&&!key){moves.subject=null;return;}
  // A standing guest can lean closer to the mahjong felt, or down to the height of the glass rims.
  const [eye,target]=k==='bar'?[[4.19,1.265,1.46],[4.85,1.115,1.485]]:
    k==='supper'?[[2.14,2.227,5.05],[2.697,.938,4.102]]:
    [[-2.96,1.94,3.54],[-3.82,.765,3.25]];
  const a=aim({x:eye[0],y:eye[1],z:eye[2]},...target);
  const mix=moves.lens;
  const basis=camera.rotation;
  const fovScale=Math.tan(camera.fov*Math.PI/360);
  const coverage=fovScale*Math.min(camera.aspect*(wide?.55:1),wide?1:.5);
  const distance=Math.hypot(eye[0]-target[0],eye[1]-target[1],eye[2]-target[2]);
  const planned=k==='bar'?.239:k==='supper'?.776:.537;
  const scale=clamp(planned/Math.max(.10,coverage*distance),.84,1.58);
  const at=V(...eye).sub(V(...target)).multiplyScalar(scale).add(V(...target));
  // Direct navigation and a click on the tabletop share this lens.
  if(camera.position.distanceTo(at)>3.1&&!reduceMotion){
    camera.position.lerp(at,smooth(.42,1,mix));
  }else camera.position.lerp(at,mix);
  camera.rotation.set(lerp(basis.x,a.pitch,mix),basis.y+wrap(a.yaw-basis.y)*mix,0,'YXZ');
  camera.updateMatrixWorld();
}
function updateFestiveHall(t,dt){
  if(typeof updateWinterGlobe==='function')updateWinterGlobe(t,dt);
  if(!festiveMoves)return;
  const moves=festiveMoves;
  focusTabletop(dt);
  const before=moves.age.bar;
  for(const id of Object.keys(moves.age))moves.age[id]+=Math.min(.12,dt);
  // The rims reach the same height and meet once. The bowls rebound with damped oscillation.
  const meetAt=.89,age=before<meetAt&&moves.age.bar>=meetAt?meetAt:moves.age.bar;
  const lift=smooth(0,.70,age)*(1-smooth(1.15,2.12,age));
  const approach=Math.max(0,1-Math.pow(Math.abs(age-meetAt)/.56,1.15));
  const meet=approach*approach;
  const since=Math.max(0,age-meetAt);
  const vibrate=since>0?Math.sin(58*since)*Math.exp(-12*since):0;
  if(before<meetAt&&age>=meetAt&&overlay==='story'&&activeMemory==='bar')playMemorySound('bar');
  for(const [i,cup] of moves.cups.entries()){
    const sign=i===0?1:-1;
    const tilt=.038*lift+.112*meet+.018*vibrate;
    const rimY=.247*Math.sin(tilt),rimR=.066*Math.cos(tilt);
    const separation=lerp(.126,rimY+rimR+.001,meet);
    cup.position.set(-.13-sign*separation,.910+.117*lift+sign*.008*lift*(1-meet),.093+.091*lift);
    cup.rotation.z=-sign*tilt;
    // The soft footprint spreads out as a glass leaves the silver tray.
    const foot=moves.feet[i];
    foot.position.x=cup.position.x;
    foot.position.z=.093+.026*lift;
    foot.scale.set(.145+.073*lift,.128+.047*lift,1);
    foot.material.opacity=.53-.44*lift;
    const liquid=moves.liquids[i];
    liquid.rotation.z=sign*(tilt*.96+.024*vibrate);
    liquid.rotation.x=.023*Math.sin(18*age)*lift;
  }
  if(!reduceMotion){
    moves.flicker.material.opacity=.68+.07*Math.sin(t*4.2)+.04*Math.sin(t*13.9);
    moves.flameAge.value=t;
    moves.candlePool.intensity=.94+.042*Math.sin(8*t)+.023*Math.cos(13.77*t);
    moves.flicker.position.x=-.13+.002*Math.sin(t*7.8);
  }
  const steam=moves.steam.material.uniforms;
  steam.clock.value=t;
  steam.boil.value=Math.max(0,1-moves.age.supper/4);
  moves.simmer.value=reduceMotion?0:t;
  steam.pixelScale.value=Math.min(1750,Math.max(450,renderer.domElement.height*.91));
}

// Merging all porcelain (or brass, etc.) into a single draw makes a ray
// through one bowl test every bowl. Keep the merged draw and use small,
// spatially coherent spans only during Three's local-space picking pass.
function indexTablePick(object){
  const geometry=object.geometry,scan=object._computeIntersections;
  const positions=geometry.attributes.position,indices=geometry.index?.array;
  const size=indices?.length??positions.count,step=3*256;
  if(size<step*6||typeof scan!=='function')return;
  const boxes=[],p=V();
  for(let start=0;start<size;start+=step){
    const end=Math.min(size,start+step),box=new T.Box3();
    for(let i=start;i<end;i++)box.expandByPoint(p.fromBufferAttribute(positions,indices?indices[i]:i));
    boxes.push(box.expandByScalar(1e-7));
  }
  // Mesh.raycast has already checked the whole mesh's bounds and camera
  // distance. Use the original triangle, UV and material tests for each hit.
  object._computeIntersections=function(caster,hits,localRay){
    const {start,count}=geometry.drawRange;
    if(start!==0||count!==Infinity)return scan.call(this,caster,hits,localRay);
    try{
      for(let i=0;i<boxes.length;i++){
        if(!localRay.intersectsBox(boxes[i]))continue;
        geometry.setDrawRange(i*step,step);
        scan.call(this,caster,hits,localRay);
      }
    }finally{geometry.setDrawRange(start,count);}
  };
}

function buildFestiveHall(){
  if(festiveHallBuilt)return festiveHallBuilt;
  let seed=0x5a1ce783;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const metal=(color,roughness=.34)=>standard(color,{metalness:.75,roughness,envMapIntensity:1.03});
  const ceramic=(color,roughness=.36)=>standard(color,{roughness,envMapIntensity:.78});
  const wood=timber(0xb29575,.67),darkWood=timber(0x8a6a50,.72),carved=timber(0xa48b68,.71);
  const brass=metal(0xcaa05e,.35),silver=metal(0xcbd1c9,.26),aged=metal(0x725944,.53);
  const porcelain=ceramic(0xf8ecd6),ivory=ceramic(0xece4cc),jade=ceramic(0x367762),berry=ceramic(0xa6373b,.40);
  const evergreen=standard(0x37583c,{roughness:.84});
  const clothMat=standard(0xb59d79,{map:holiday.knit,roughness:.94});
  const lightCore=standard(0xffefd1,{emissive:0xffc275,emissiveIntensity:1.2,roughness:.45});
  const glass=new T.MeshPhysicalMaterial({color:0xdfece3,metalness:.16,roughness:.09,envMapIntensity:1.47,transparent:true,opacity:.30,depthWrite:false,clearcoat:1,clearcoatRoughness:.06});
  const roomDecor=group(scene),mahjong=group(scene,-3.82,0,3.25),snowCorner=group(scene,-4.70,0,-3.39),bar=group(scene,5.02,0,1.61),supper=group(scene,2.86,0,4.03);
  bar.rotation.y=-Math.PI/2;
  // One draw per finish per station, preserving independent geometry for real ray picking.
  function batch(root){
    root.updateWorldMatrix(true,true);
    const inverse=root.matrixWorld.clone().invert(),matrix=new T.Matrix4(),byMaterial=new Map(),garbage=new Set();
    root.traverse(o=>{
      if(!o.isMesh)return;
      const source=o.geometry,g=new T.BufferGeometry().copy(source);
      materialUVs(o,g,o.material);g.applyMatrix4(matrix.multiplyMatrices(inverse,o.matrixWorld));
      if(!g.index)compactStaticMesh(g);
      if(!byMaterial.has(o.material))byMaterial.set(o.material,[]);byMaterial.get(o.material).push(g);garbage.add(source);
    });
    root.clear();
    for(const [m,parts] of byMaterial){
      const output=new T.BufferGeometry();
      for(const [key,stride] of [['position',3],['normal',3],['uv',2]]){
        const arrays=parts.map(g=>g.attributes[key].array),size=arrays.reduce((a,v)=>a+v.length,0),data=new Float32Array(size);
        let offset=0;for(const a of arrays){data.set(a,offset);offset+=a.length;}
        output.setAttribute(key,new T.BufferAttribute(data,stride));
      }
      // Keep each piece's triangle order, including the unindexed pieces.
      if(parts.some(g=>g.index)){
        const count=parts.reduce((n,g)=>n+(g.index?.count??g.attributes.position.count),0);
        const Index=output.attributes.position.count<=65535?Uint16Array:Uint32Array;
        const index=new Index(count);
        let at=0,base=0;
        for(const g of parts){
          const n=g.attributes.position.count,src=g.index?.array;
          if(src)for(let i=0;i<src.length;i++)index[at++]=base+src[i];
          else for(let i=0;i<n;i++)index[at++]=base+i;
          base+=n;
        }
        output.setIndex(new T.BufferAttribute(index,1));
      }
      output.computeBoundingBox();output.computeBoundingSphere();const o=mesh(root,output,m);o.receiveShadow=!m.transparent;o.castShadow=!m.transparent&&!m.isMeshBasicMaterial;
      if(root===bar||root===mahjong||root===supper)indexTablePick(o);
      for(const part of parts)part.dispose();
    }
    for(const g of garbage)if(g!==cubeGeometry&&!spheres.includes(g))g.dispose();
    return root;
  }
  const halo=glowMat(0xffc775,.57),shadow=glowMat(0x251a13,.49,false);
  function footShadow(x,z,w,d){flat(roomDecor,x,.014,z,w,d,shadow);}
  function hoop(p,x,y,z,r,tube,material,sides=36){
    const o=mesh(p,new T.TorusGeometry(r,tube,5,sides),material,x,y,z);o.rotation.x=Math.PI/2;return o;
  }
  // Backlit art glass is shaded by the bulb behind it. The nearby point
  // source illuminates the table, never the outside of its own shade.
  const lampMetal=metal(0xb78043,.315);
  lampMetal.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 env=reflect(-normalize(vViewPosition),normal);
      float glint=pow(.5+.5*cos(atan(env.z,env.x)*5.+env.y),22.);
      float edge=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.);
      outgoingLight=outgoingLight/(vec3(1.)+outgoingLight*1.45)+
        vec3(.97,.56,.18)*(.047+.18*edge+.33*glint);
      #include <opaque_fragment>`);
  };
  // One hand-cut panel, repeated around a shallow scalloped shade. Individual
  // pieces use different tints, an irregular glass grain and a leaded border.
  const artGlass=canvasTexture(384,512,(c,w,h)=>{
    const ramp=(a,b,colors)=>{
      const g=c.createLinearGradient(0,a,0,b);
      colors.forEach((v,j)=>g.addColorStop(j/(colors.length-1),v));return g;
    };
    c.lineJoin='round';
    const cut=(d,tint,width=7)=>{
      const path=new Path2D(d);c.fillStyle=tint;c.fill(path);
      c.strokeStyle='#452a1c';c.lineWidth=width;c.stroke(path);
    };
    c.fillStyle=ramp(0,h,['#ad5b21','#f8b159','#ffecac','#fff3c4','#fdbd5d','#c25720']);
    c.fillRect(0,0,w,h);
    const teal=ramp(132,430,['#133d39','#558073','#469585','#2a614f','#153631']);
    const leafTip=ramp(182,391,['#5c7639','#a1bf71','#afb356','#6e852e']);
    cut('M0 0H384V113Q192 45 0 113Z',ramp(0,117,['#783e24','#da7824','#f2ae38']));
    cut('M0 0Q25 103 192 144Q359 103 384 0Z',teal);
    cut('M192 28L261 83L192 139L123 83Z','#ffb338');
    cut('M0 305Q59 376 192 421Q325 376 384 305V512H0Z',teal);
    for(const side of [0,1]){
      c.save();if(side){c.translate(w,0);c.scale(-1,1);}
      cut('M0 164Q107 224 133 374Q20 327 0 164Z',leafTip);
      cut('M0 164Q97 234 133 374Q111 256 0 164Z','#fff1b0',5);
      cut('M0 289Q131 322 171 419Q43 400 0 289Z',teal);
      cut('M0 289Q75 342 171 419Q71 362 0 289Z','#197d5a',4);
      cut('M0 421L82 463L0 503Z','#ffc659');
      c.restore();
    }
    cut('M192 155Q201 246 267 254Q202 268 192 354Q178 270 117 254Q183 237 192 155Z','#f7a03c',6);
    cut('M192 202L214 254L192 306L170 254Z','#fff9d5',4);
    for(const [u,v,r] of [[192,367,34],[149,411,34],[234,411,34]]){
      const g=c.createRadialGradient(u-r*.36,v-r*.54,.2,u,v,r);
      g.addColorStop(0,'#ffce75');g.addColorStop(.23,'#ff7242');g.addColorStop(.73,'#d82a20');g.addColorStop(1,'#8d1420');
      c.fillStyle=g;c.beginPath();c.arc(u,v,r,0,tau);c.fill();c.strokeStyle='#3a2617';c.lineWidth=7;c.stroke();
    }
    for(const [v,col,b] of [[474,'#3e221b',9],[483,'#e69d45',11],[496,'#61321d',7],[506,'#eda847',10]]){
      c.fillStyle=col;c.fillRect(0,v,w,b);
    }
    const pixels=c.getImageData(0,0,w,h),a=pixels.data;
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){
      const i=(v*w+u)*4;
      const veins=Math.sin(v*.174+4.7*Math.sin(.024*u+v*.033)+.14*u+1.2*Math.cos(.059*v-.02*u));
      const k=1+.042*veins+.044*Math.sin(.051*u+.086*v+veins)+.04*Math.sin(29*u+17*v+.003*u*v);
      for(let j=0;j<3;j++)a[i+j]*=k;
    }
    c.putImageData(pixels,0,0);
  });
  artGlass.wrapS=T.RepeatWrapping;artGlass.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
  const opaline=plain(0xffffff,{map:artGlass,side:T.DoubleSide,toneMapped:false});
  opaline.onBeforeCompile=s=>{
    // Glass reflects a soft window highlight that travels across the leaded
    // panes as the visitor moves. The reverse receives a warm internal wash.
    s.vertexShader='varying vec3 bellNormal,bellEye;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      bellNormal=normalize(normalMatrix*normal);
      bellEye=-mvPosition.xyz;`);
    s.fragmentShader='varying vec3 bellNormal,bellEye;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 n=normalize(bellNormal),v=normalize(bellEye);
      float halfTone=pow(max(0.,1.-abs(dot(n,v))),2.);
      vec3 ray=reflect(-v,n);
      float highlight=pow(max(dot(ray,normalize(vec3(.58,.16,.74))),0.),55.);
      outgoingLight=gl_FrontFacing ?
        outgoingLight*(1.07-.26*halfTone)+vec3(1.,.78,.58)*(.028*halfTone+.19*highlight) :
        mix(outgoingLight,vec3(1.,.61,.24),.22);
      #include <opaque_fragment>`);
  };
  const lead=plain(0x4c2e21,{toneMapped:false});
  const prismatic=canvasTexture(256,384,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [y,q] of [[0,'#af652b'],[.20,'#fcd292'],[.55,'#fff8df'],[.81,'#fff3c5'],[1,'#f7c87f']])g.addColorStop(y,q);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=8){
      c.fillStyle='#fffde997';c.fillRect(i,0,2,h);
      c.fillStyle='#9a4c260f';c.fillRect(i+4,0,2,h);
    }
  });
  const opalBall=plain(0xffffff,{map:prismatic,toneMapped:false});
  function finial(g,yy,r=1){
    const boss=group(g,0,yy,0);boss.scale.setScalar(r);
    turned(boss,0,0,0,[[0,0],[.020,.011],[.026,.027],[.028,.053],[.023,.068],[.015,.074],[.032,.085],[.029,.091],[.020,.098],[.013,.117]],lampMetal,20);
  }
  function bell(p,x,y,z,s){
    const g=group(p,x,y,z);g.scale.setScalar(s);
    const n=8;
    const glassAt=(u,v)=>{
      const a=u*tau,wave=Math.cos(a*n);
      const r=(.221-.173*Math.pow(v,2.15)+.005*Math.sin(9*v))*(.982+.018*wave);
      return [r*Math.sin(a),v*.239+(wave-1)*.0095*(1-v)**2,r*Math.cos(a)];
    };
    const sheet=gridSurface(g,n*8,16,glassAt,opaline);
    const uvs=sheet.geometry.attributes.uv;
    for(let i=0;i<uvs.count;i++)uvs.setX(i,uvs.getX(i)*n);
    for(let i=0;i<n;i++){
      pipingCurve(g,Array.from({length:6},(_,j)=>glassAt(i/n,j/5)),.0027,lead);
    }
    pipingCurve(g,Array.from({length:48},(_,j)=>glassAt(j/48,0)),.0046,lampMetal,true);
    // Domed vent cap and brass fitting meet both the socket and the arm.
    turned(g,0,.219,0,[[.057,0],[.080,.009],[.081,.017],[.071,.022],[.062,.027],[.059,.037],[.047,.041],[.040,.051],[.032,.056],[.031,.072],[.041,.077],[.041,.085],[.022,.094],[0,.094]],lampMetal,28);
    hoop(g,0,.258,0,.055,.0028,aged,30);
    for(let i=0;i<8;i++){
      const a=tau*i/8;
      ellipsoid(g,.059*Math.sin(a),.255,.059*Math.cos(a),.005,.004,.005,lead);
    }
    cyl(g,0,.184,0,.048,.037,.118,aged,16);hoop(g,0,.130,0,.037,.005,lampMetal,22);
    turned(g,0,-.015,0,[[0,0],[.042,.006],[.076,.022],[.088,.036],[.095,.054],[.095,.071],[.089,.094],[.072,.111],[.041,.136],[.036,.154],[0,.155]],opalBall,40);
    hoop(g,0,.008,0,.076,.0019,lampMetal,28);
    finial(g,-.068,.51);
  }
  function lamp(p,x,y,z,shape){
    const g=group(scene,x,y,z),top=vaultAt(x)-y,green=shape==='green';
    // A swivelling ceiling rose is fixed flush against the roof slope.
    const mount=group(p,x,y+top,z);mount.rotation.z=-Math.sign(x)*Math.atan2(ridge-ceil,halfRoom);
    turned(mount,0,0,0,[[0,-.116],[.042,-.102],[.050,-.087],[.042,-.078],[.052,-.060],[.100,-.039],[.122,-.036],[.126,-.020],[.121,-.013],[.128,-.006],[.128,.010]],lampMetal,30);
    hoop(mount,0,-.019,0,.125,.004,aged);
    ellipsoid(p,x,y+top-.115,z,.066,.066,.062,lampMetal);
    const neck=green?.167:.369;
    rod(p,[x,y+neck,z],[x,y+top-.098,z],.005,aged,.008,8);
    // Alternating oval links continue to carry the fitting when seen from below.
    for(let i=0;i<13;i++){
      const link=mesh(g,new T.TorusGeometry(.017,.0033,4,12),lampMetal,0,neck+.026+i*.039,0);
      link.scale.y=1.48;link.rotation.y=.46+Math.PI*.5*(i%2);
    }
    turned(g,0,neck+.514,0,[[0,0],[.021,.014],[.021,.021],[.015,.030],[.011,.069],[.022,.074],[.019,.085],[.009,.089]],lampMetal,18);
    if(green){
      turned(g,0,.074,0,[[.044,0],[.069,.016],[.059,.028],[.049,.038],[.050,.056],[.061,.063],[.052,.071],[.021,.082],[.018,.101],[0,.103]],lampMetal,26);
      const lacquer=standard(0x174d3b,{metalness:.31,roughness:.21,envMapIntensity:1.2,emissive:0x15463a,emissiveIntensity:.48});
      turned(g,0,0,0,[[.254,-.084],[.258,-.070],[.231,-.055],[.223,-.046],[.223,-.019],[.210,-.012],[.155,.05],[.094,.076],[.074,.083],[.041,.088]],lacquer,48);
      for(const [h,r] of [[.076,.095],[.049,.156],[-.015,.216],[-.047,.224]])hoop(g,0,h,0,r,.0028,lampMetal,40);
      for(let i=0;i<16;i++){
        const a=tau*i/16;
        const stud=box(g,.223*Math.sin(a),-.031,.223*Math.cos(a),.015,.015,.002,lampMetal);
        stud.rotation.order='YXZ';stud.rotation.y=a;stud.rotation.z=.7854;
      }
      hoop(g,0,-.079,0,.253,.006,lampMetal);ellipsoid(g,0,-.074,0,.252,.022,.252,opalBall);
      batch(g);return;
    }
    // The centre shade hangs a little lower. The two outer bells stand on
    // curled brass arms with smaller supporting scrolls beneath each return.
    turned(g,0,.110,0,[[0,0],[.026,.001],[.026,.033],[.040,.040],[.039,.063],[.025,.073],[.028,.108],[.057,.125],[.064,.144],[.052,.164],[.039,.174],[.046,.19],[.036,.20],[.031,.22],[.019,.237],[.024,.247],[.022,.266],[0,.268]],lampMetal,26);
    for(const h of [.153,.174,.299])hoop(g,0,h,0,.039,.0028,aged,24);
    bell(g,0,-.182,0,1.045);
    for(const sign of [-1,1]){
      const arm=group(g);arm.rotation.y=sign===1?0:Math.PI;
      pipingCurve(arm,[[0,.229,0],[.128,.199,0],[.268,.256,0],[.389,.325,0],[.486,.326,0],[.537,.272,0],[.535,.185,0]],.013,lampMetal);
      pipingCurve(arm,[[.012,.317,0],[.065,.338,0],[.139,.304,0],[.207,.239,0],[.284,.17,0],[.352,.165,0],[.379,.202,0],[.360,.233,0],[.332,.228,0]],.0068,lampMetal);
      ellipsoid(arm,.332,.227,0,.012,.012,.012,lampMetal);
      hoop(arm,.535,.211,0,.021,.005,lampMetal,22);
      bell(arm,.535,-.050,0,.81);
    }
    batch(g);
  }
  // A hand-printed atlas keeps the discarded and standing tiles individually legible.
  const tileSheet=canvasTexture(1024,640,(c,w,h)=>{
    const cw=128,ch=160;
    function dot(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();}
    const dark='#244f51',red='#a33c36',grn='#346952';
    for(let id=0;id<32;id++){
      c.save();c.translate((id%8)*cw,Math.floor(id/8)*ch);c.fillStyle='#f0e5cb';c.fillRect(0,0,cw,ch);
      const k=id%9+1,marks=k===1?[[.5,.50]]:k===2?[[.5,.30],[.5,.70]]:k===3?[[.29,.26],[.5,.50],[.71,.74]]:
        Array.from({length:k},(_,i)=>{const cols=k<=6?2:3,rows=Math.ceil(k/cols);return [.30+(i%cols)*.4/(cols-1),.26+Math.floor(i/cols)*.49/(rows-1)];});
      if(id<9)for(const [u,v] of marks){
        const r=k===1?35:k<4?19:12,ink=k===1||v<.36?red:k%2?grn:dark;
        for(const [f,color] of [[1,ink],[.70,'#e5d6af'],[.53,ink],[.28,'#f1e8cc'],[.14,ink]])dot(u*cw,v*ch,r*f,color);
      }else if(id<18)for(const [u,v] of marks){
        c.fillStyle=k===1?red:grn;c.fillRect(u*cw-4,v*ch-13,8,26);c.fillStyle='#274b3d';
        for(const h of [-10,0,10])c.fillRect(u*cw-6,v*ch+h,12,3);
      }else{
        c.textAlign='center';c.textBaseline='middle';
        if(id<27){
          c.font='bold 56px "Songti SC","STSong",serif';c.fillStyle=dark;c.fillText('一二三四五六七八九'[k-1],64,48);c.fillStyle=red;c.fillText('萬',64,108);
        }else{c.font='bold 86px "Songti SC","STSong",serif';c.fillStyle=id===27?red:id===28?grn:dark;c.fillText(['中','發','東','南','北'][id-27],64,77);}
      }
      c.restore();
    }
  });
  tileSheet.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const tileInk=standard(0xfff8df,{map:tileSheet,roughness:.48,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const pipBlue=standard(0x193d48,{roughness:.63}),pipRed=standard(0x922527,{roughness:.60}),pipGreen=standard(0x214d35,{roughness:.61});
  const tileUV=Array.from({length:32},(_,i)=>{
    const g=new T.PlaneGeometry(.036,.052),uv=g.attributes.uv;const tx=i%8,ty=Math.floor(i/8);
    for(let k=0;k<uv.count;k++){uv.setXY(k,(tx+.035+uv.getX(k)*.93)/8,1-(ty+.965-uv.getY(k)*.93)/4);}
    return g;
  });
  const tileShape=new RoundedBoxGeometry(.040,.026,.057,1,.003),backs=new RoundedBoxGeometry(.0398,.009,.0568,1,.0025);
  function tile(g,x,y,z,face,angle=0,standing=false){
    const h=group(g,x,y,z);h.rotation.y=angle;
    if(standing)h.rotateX(1.48);
    mesh(h,tileShape,ivory);mesh(h,backs,jade,0,face<0?.0125:-.0125,0);
    if(face<0)return;
    mesh(h,tileUV[face],tileInk,0,.0143,0).rotation.x=-Math.PI/2;
    const faceY=.01464;
    if(face<18){
      const n=face%9+1,cols=n===1?1:n===2?1:n===3?1:n<=6?2:3,rows=Math.ceil(n/cols);
      for(let i=0;i<n;i++){
        const column=i%cols,row=Math.floor(i/cols),x=cols===1?(n===3?(row-1)*.006:0):(column/(cols-1)-.5)*.021,
          z=rows===1?0:(row/(rows-1)-.5)*.032,ink=n===1||n%3===0&&row===0?pipRed:face<9?pipBlue:pipGreen;
        if(face<9){
          const r=n===1?.007:n<4?.0045:.0027;cyl(h,x,faceY,z,r,r,.00046,ink,12);
          if(n<4)cyl(h,x,faceY+.00031,z,r*.47,r*.47,.00030,ivory,10);
        }else{box(h,x,faceY,z,.0028,.0005,.0071,ink);box(h,x,faceY+.0001,z-.002,.0044,.0005,.0016,ink);}
      }
    }else if(face===27){
      for(const x of [-.010,.010])box(h,x,faceY,0,.0028,.0005,.018,pipRed);
      for(const z of [-.008,.008])box(h,0,faceY,z,.022,.0005,.0028,pipRed);
      box(h,0,faceY,.001,.0035,.0008,.037,pipRed);
    }
  }
  const felt=canvasTexture(640,640,(c,w,h)=>{
    c.fillStyle='#49675b';c.fillRect(0,0,w,h);
    for(let i=0;i<40000;i++){c.fillStyle=random()>.5?'rgba(241,220,174,.11)':'rgba(8,37,24,.16)';c.fillRect(random()*w,random()*h,1.3+random()*2,.8);}
    c.strokeStyle='#89917b';c.lineWidth=2;c.strokeRect(24,24,w-48,h-48);
    c.lineWidth=1;c.strokeRect(30,30,w-60,h-60);c.fillStyle='#8b9479';c.font='24px "Songti SC",serif';c.textAlign='center';
    for(const [i,name] of ['東','南','西','北'].entries()){c.save();c.translate(w/2,h/2);c.rotate(i*Math.PI/2);c.fillText(name,0,62);c.restore();}
  });
  const feltMat=standard(0xe1eddf,{map:felt,roughness:.96});
  for(const x of [-.51,.51])for(const z of [-.51,.51]){
    turned(mahjong,x,.016,z,[[.052,0],[.058,.026],[.044,.066],[.042,.40],[.064,.51],[.070,.59],[.061,.69]],darkWood,12);
    hoop(mahjong,x,.122,z,.045,.004,brass,12);
  }
  for(const z of [-.56,.56])box(mahjong,0,.627,z,1.20,.151,.081,wood,.008);
  for(const x of [-.56,.56])box(mahjong,x,.627,0,.081,.151,1.20,wood,.008);
  box(mahjong,0,.713,0,1.365,.078,1.365,darkWood,.017);
  flat(mahjong,0,.755,0,1.208,1.208,feltMat);
  for(let s=0;s<4;s++){
    const rail=group(mahjong);rail.rotation.y=s*Math.PI/2;
    box(rail,0,.757,.632,1.34,.054,.073,wood,.011);rod(rail,[-.606,.774,.594],[.606,.774,.594],.0034,brass);
    for(const x of [-.53,-.265,0,.265,.53])ellipsoid(rail,x,.784,.629,.0078,.0028,.0078,brass);
    box(rail,0,.774,.504,.513,.039,.053,darkWood,.003);
    const count=s===1?8:11;
    for(let i=0;i<count;i++)tile(rail,(i-(count-1)/2)*.0410,.790,.466,(s*7+i*3)%32,0,true);
    for(let i=0;i<(s===1?3:8);i++)for(let level=0;level<2;level++)tile(rail,-.193+i*.041,.772+level*.034,.355,-1);
    const stool=group(rail,0,0,.890);box(stool,0,.428,0,.387,.061,.361,darkWood,.010);
    box(stool,0,.469,0,.356,.047,.331,clothMat,.014);
    for(const x of [-.141,.141])for(const z of [-.132,.132])rod(stool,[x*1.13,.012,z*1.13],[x,.401,z],.021,wood,.026,8);
    for(const x of [-.151,.151])rod(stool,[x,.135,-.146],[x,.135,.146],.013,carved);
  }
  // Two physical prints sit at the center of the felt. Their photo faces are refreshed on edit.
  const tablePrints=[];
  for(const [id,offset,width,height,angle] of [[2,-.138,.241,.136,-.095],[3,.139,.218,.164,.104]]){
    const station=group(mahjong);station.rotation.y=1.25;
    const frame=group(station,offset,.761,.006);frame.rotation.y=angle;
    for(const x of [-.29,0,.29])flat(frame,width*x,-.0045,.005,width*.81,height+.148,contactMat);
    box(frame,0,0,0,width+.015,.003,height+.025,ivory,.0013);
    const img=albumWallMaterial('mahjong',id-2,width,height);
    img.emissiveIntensity=.44;
    img.roughness=.46;
    const face=flat(frame,0,.002,-.004,width,height,img);
    face.userData.source=id;tablePrints.push(face);
  }
  for(const [x,z,face,angle] of [[.277,-.057,27,.34],[.216,-.083,1,-.17],[-.213,.139,8,.25],[-.235,.221,21,.12],[-.187,-.194,3,.1],[.219,.179,24,-.45],[.147,.234,8,.21]]){
    flat(mahjong,x-.004,.756,z+.004,.088,.107,contactMat).rotation.set(-Math.PI/2,angle,0,'YXZ');
    tile(mahjong,x,.772,z,face,angle);
  }
  mahjong.updateWorldMatrix(true,true);
  // Remove the loose prints from material batches so the original can change with the album.
  for(const face of tablePrints){
    face.updateWorldMatrix(true,false);
    const xf=mahjong.matrixWorld.clone().invert().multiply(face.matrixWorld);
    face.removeFromParent();xf.decompose(face.position,face.quaternion,face.scale);
  }

  const cobaltInk=ceramic(0x354e64),tea=ceramic(0x97622e,.18),citrus=ceramic(0xcf8732,.73);
  const paintedWare=canvasTexture(512,256,(c,w,h)=>{
    c.fillStyle='#e4dbc5';c.fillRect(0,0,w,h);c.strokeStyle='#38576b';
    for(const y of [17,22,201,208,234]){c.lineWidth=y===201?4:2;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
    for(let j=0;j<7;j++){
      const x=j*84-8,y=122+18*Math.sin(j);c.lineWidth=3;c.beginPath();c.moveTo(x-23,y+39);c.bezierCurveTo(x-15,y+18,x+19,y+2,x+37,y-37);c.stroke();
      for(let i=0;i<6;i++){const u=i/6,xx=x-14+u*43,yy=y+20-u*51,sign=i%2?1:-1;c.fillStyle=i%2?'#4b6374':'#627e89';c.beginPath();c.ellipse(xx+sign*7,yy-4,9,2.7,-.45*sign,0,tau);c.fill();}
      for(let i=0;i<5;i++){const a=i*tau/5;c.fillStyle='#49697b';c.beginPath();c.ellipse(x+7*Math.cos(a),y-21+7*Math.sin(a),6,3,a,0,tau);c.fill();}
    }
    for(let k=0;k<2100;k++){c.fillStyle=random()>.5?'#fff8df28':'#a5a79725';c.fillRect(random()*w,random()*h,1.4,1.3);}
  });
  const blueWare=standard(0xfff5e3,{map:paintedWare,roughness:.35,envMapIntensity:.82});
  function teacup(p,x,y,z,r=.036){
    flat(p,x,y+.001,z,r*2.74,r*2.74,shadow);
    turned(p,x,y+.002,z,[[0,0],[r*.47,0],[r*.53,.005],[r*.81,.018],[r,.040],[r,.047],[r*.90,.047],[r*.86,.040],[r*.78,.027],[0,.025]],blueWare,24);
    cyl(p,x,y+.044,z,r*.923,r*.89,.002,tea,26);
    hoop(p,x,y+.049,z,r*.972,.0011,cobaltInk,24);
  }
  const teapot=group(mahjong,-.447,.761,-.422);teapot.rotation.y=-.67;
  flat(teapot,0,.001,0,.252,.241,shadow);
  turned(teapot,0,0,0,[[0,0],[.040,0],[.043,.007],[.056,.012],[.073,.036],[.075,.063],[.065,.086],[.049,.094],[.050,.102],[.044,.105]],blueWare,38);
  turned(teapot,0,.099,0,[[.049,0],[.050,.003],[.043,.007],[.035,.017],[.016,.023],[.008,.025],[.011,.031],[.009,.035],[0,.036]],porcelain,30);
  hoop(teapot,0,.103,0,.047,.0017,cobaltInk,24);
  pipingCurve(teapot,[[-.059,.076,0],[-.099,.084,0],[-.112,.061,0],[-.102,.036,0],[-.068,.031,0]],.0075,porcelain);
  rod(teapot,[.052,.040,0],[.082,.057,0],.021,porcelain,.014,12);
  rod(teapot,[.082,.057,0],[.103,.083,0],.014,porcelain,.009,12);
  rod(teapot,[.103,.083,0],[.122,.092,0],.009,porcelain,.011,12);
  teacup(mahjong,-.458,.757,-.241);teacup(mahjong,.449,.757,.362);
  const dish=group(mahjong,-.435,.763,.420);dish.rotation.y=.44;
  turned(dish,0,0,0,[[0,0],[.062,.002],[.083,.012],[.081,.018],[.073,.016],[.044,.007],[0,.007]],blueWare,28);
  for(const [x,z,r] of [[-.025,.011,.027],[.022,.013,.029],[.004,-.028,.024]]){
    ellipsoid(dish,x,.038,z,r,r*.87,r,citrus);rod(dish,[x,.059,z],[x+.003,.065,z+.001],.0014,darkWood);
    const leaf=ellipsoid(dish,x+.007,.061,z,.008,.0018,.003,jade);leaf.rotation.y=.7;
  }
  for(const x of [-.510,.510])for(const z of [-.510,.510])flat(mahjong,x,.7508,z,.085,.081,shadow);
  for(const s of [-1,1]){
    const apron=group(mahjong,0,.625,s*.605);if(s<0)apron.rotation.y=Math.PI;
    for(let k=-4;k<=4;k++){
      const x=k*.12;pipingCurve(apron,[[x-.052,0,.001],[x-.029,.014,.001],[x-.012,0,.001],[x,.018,.001],[x+.012,0,.001],[x+.029,.014,.001],[x+.052,0,.001]],.0022,brass);
    }
  }
  const dieInk=ceramic(0x362c27);
  for(const [x,z,count] of [[.224,-.170,4],[.259,-.204,2]]){
    flat(mahjong,x-.003,.756,z+.003,.064,.067,contactMat);
    const d=group(mahjong,x,.769,z);d.rotation.y=x*3;
    box(d,0,0,0,.027,.028,.027,ivory,.003);
    for(let k=0;k<count;k++)ellipsoid(d,(k%2-.5)*.012,.0141,((count===2?k:Math.floor(k/2))-.5)*.012,.0028,.0011,.0028,count===4?berry:dieInk);
    ellipsoid(d,0,0,.0136,.003,.003,.0006,berry);
    for(const a of [-.006,0,.006])ellipsoid(d,.0136,a,a,.0006,.0025,.0025,dieInk);
  }
  footShadow(-3.82,3.25,2.32,2.12);lamp(roomDecor,-3.82,2.31,3.25,'green');
  const glaze=standard(0xf1e8cc,{roughness:.55,metalness:.22});
  if(typeof buildWinterGlobe==='function')buildWinterGlobe(snowCorner,batch);

  // Shop joinery, fluted mirrored backing and real glass barware against the opal-lit wall.
  const marble=canvasTexture(512,256,(c,w,h)=>{
    c.fillStyle='#cbbfa9';c.fillRect(0,0,w,h);
    for(let i=0;i<12000;i++){c.fillStyle=random()>.55?'rgba(249,239,207,.16)':'rgba(123,123,100,.08)';c.fillRect(random()*w,random()*h,2,1);}
    for(let i=0;i<22;i++){
      const y=random()*h,x=random()*w*.45-75;c.lineWidth=.4+random()*2.4;c.strokeStyle='rgba(115,120,105,'+(.11+random()*.22)+')';
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+74,y-82,x+126,y+31,x+202,y-12);c.bezierCurveTo(x+304,y-55,x+371,y-3,x+486,y-83);c.stroke();
    }
  });
  const stone=standard(0xf3e9d1,{map:marble,roughness:.37,envMapIntensity:.69});
  box(bar,0,.445,0,1.82,.793,.498,wood,.012);
  box(bar,0,.073,.014,1.86,.097,.50,darkWood,.008);
  for(const x of [-.59,0,.59]){
    box(bar,x,.446,.255,.532,.614,.021,darkWood,.008);
    box(bar,x,.447,.269,.450,.525,.015,carved,.006);
    for(const s of [-1,1]){
      box(bar,x+s*.229,.448,.279,.015,.546,.014,brass);
      box(bar,x,.448+s*.265,.279,.467,.012,.014,brass);
    }
    ellipsoid(bar,x+.165,.65,.289,.011,.011,.013,brass);
  }
  box(bar,0,.858,.012,1.956,.070,.658,stone,.012);
  for(const x of [-.84,0,.84])rod(bar,[x,.13,.25],[x,.13,.387],.014,brass);
  rod(bar,[-.91,.13,.387],[.91,.13,.387],.018,brass);
  for(const x of [-.87,.87])box(bar,x,1.315,-.264,.070,.899,.101,wood,.009);
  box(bar,0,1.744,-.258,1.820,.082,.124,wood,.010);
  const barMirror=canvasTexture(1024,512,(c,w,h)=>{
    const wall=c.createLinearGradient(0,0,w,h);wall.addColorStop(0,'#726d4e');wall.addColorStop(.28,'#444a40');wall.addColorStop(.50,'#80765a');wall.addColorStop(.76,'#515747');wall.addColorStop(1,'#786d51');c.fillStyle=wall;c.fillRect(0,0,w,h);
    for(const x of [128,512,894]){const light=c.createRadialGradient(x,-63,3,x,43,245);light.addColorStop(0,'#ffdfab84');light.addColorStop(.55,'#f5c0791b');light.addColorStop(1,'#c19d6500');c.fillStyle=light;c.fillRect(x-250,0,500,310);}
    c.lineWidth=3;c.strokeStyle='#c8ae75';c.strokeRect(11,10,w-22,h-20);c.lineWidth=1;c.strokeRect(17,17,w-34,h-34);
    for(const s of [-1,1]){c.save();c.translate(s<0?24:w-24,25);c.scale(-s,1);
      for(let k=0;k<5;k++){const d=12+k*8;c.beginPath();c.moveTo(0,d);c.lineTo(d,d);c.lineTo(d,0);c.stroke();}
      c.restore();}
    c.textAlign='center';c.fillStyle='#ead398';c.font='italic 45px Georgia';c.fillText('Noël',w*.5,102);
    c.font='18px "Songti SC",serif';c.fillText('冬   夜   酒   馆',w*.5,138);
    for(let i=0;i<32000;i++){c.fillStyle=random()>.53?'#cab6841c':'#192f2c12';c.fillRect(random()*w,random()*h,1+random()*2,1.6);}
  });
  const mirror=standard(0xd8cbb2,{map:barMirror,metalness:.33,roughness:.49,envMapIntensity:.61,emissiveMap:barMirror,emissive:0xffffff,emissiveIntensity:.14});
  box(bar,0,1.308,-.294,1.70,.751,.018,mirror);
  for(const x of [-.577,-.289,.289,.577])box(bar,x,1.318,-.279,.009,.735,.008,brass);
  for(const x of [-.57,0,.57]){
    const arc=[];for(let j=0;j<=12;j++){const a=j*Math.PI/12;arc.push([x+.254*Math.cos(a),1.48+.193*Math.sin(a),-.275]);}
    pipingCurve(bar,arc,.0034,brass);
  }
  for(const x of [-.743,.743]){
    rod(bar,[x,.963,-.235],[x,1.612,-.235],.007,brass);
    rod(bar,[x,1.310,-.234],[x,1.310,-.119],.006,brass);
  }
  box(bar,0,1.302,-.190,1.68,.034,.196,darkWood,.004);box(bar,0,1.316,-.092,1.68,.012,.007,brass);
  box(bar,0,1.284,-.120,1.62,.003,.013,lightCore);
  for(const x of [-.59,-.31,.31,.59]){
    ellipsoid(bar,x,1.701,-.197,.025,.007,.021,lightCore);
    flat(bar,x,1.323,-.176,.142,.128,halo);
    plane(bar,x,1.662,-.276,.23,.16,halo);
  }
  for(let i=0;i<4;i++){
    const x=-.670+i*.123,g=group(bar,x,1.281,-.106);
    flat(g,0,-.002,0,.071,.075,shadow);
    turned(g,0,-.176,0,[[.040,0],[.041,.019],[.045,.040],[.040,.066],[.021,.090],[.006,.10],[.004,.111],[.004,.158],[.027,.166],[.032,.171],[0,.172]],glass,24);
    hoop(g,0,-.175,0,.040,.0016,glaze,22);
  }
  for(const x of [-.87,.87])for(const y of [1.06,1.49])ellipsoid(bar,x,y,-.204,.011,.011,.004,brass);
  const bottleInks=[ceramic(0x30594b,.22),ceramic(0x885539,.25),ceramic(0x5c3d34,.22),ceramic(0x526a70,.23)];
  for(const m of bottleInks){m.metalness=.21;m.envMapIntensity=1.12;}
  const paperLabels=canvasTexture(512,256,(c,w,h)=>{
    const names=['GIN','BITTERS','TONIC','VERMOUTH'],tones=['#dbd6b0','#bb7257','#d1d3b8','#d1bd99'];
    for(let i=0;i<4;i++){
      const x=i*128;c.fillStyle=tones[i];c.fillRect(x,0,128,h);c.strokeStyle='#746549';c.lineWidth=2;c.strokeRect(x+6,8,116,h-16);
      c.fillStyle='#514736';c.textAlign='center';c.font='32px Georgia';c.fillText('✴',x+64,69);c.font='bold 17px Georgia';c.fillText(names[i],x+64,126);
      c.fillRect(x+28,140,72,2);c.font='italic 13px Georgia';c.fillText('Botanical',x+64,170);
    }
  });
  const labelMat=standard(0xfdf0d6,{map:paperLabels,roughness:.83});
  function bottle(p,x,y,z,id,h){
    const g=group(p,x,y,z),r=h*[.156,.139,.114,.157][id];
    const shoulder=[.65,.49,.56,.69][id],neck=[.76,.78,.83,.77][id];
    const body=turned(g,0,0,0,[[0,.001],[r*.88,.001],[r,.018],[r,h*shoulder],[r*.91,h*(shoulder+.028)],[r*.48,h*neck],[r*.36,h*(neck+.015)],[r*.36,h*.95],[r*.43,h*.96],[r*.43,h]],bottleInks[id],id===3?12:24);
    body.rotation.y=.04;
    cyl(g,0,h*.97,0,r*.43,r*.42,h*.086,id===1?berry:brass,14);
    const wrap=gridSurface(g,12,2,(u,v)=>{const a=(u-.5)*2.05;return [(r+.0007)*Math.sin(a),h*(.17+.33*v),(r+.0007)*Math.cos(a)];},labelMat);
    const uv=wrap.geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(id+uv.getX(i)*.97+.015)/4,uv.getY(i));
  }
  for(const [x,id,h] of [[-.68,0,.302],[-.52,3,.237],[-.40,2,.266],[-.24,1,.192],[.17,0,.271],[.31,2,.241],[.46,3,.284],[.64,1,.214]])bottle(bar,x,1.320,-.182,id,h);
  for(const [x,id,h] of [[-.72,2,.261],[-.59,1,.190],[.70,0,.278]])bottle(bar,x,.896,-.159,id,h);
  const goldenDrink=ceramic(0xbf8548,.22);
  // A pair of hand-blown coupes with a long stem and an etched edge. Fresnel tint
  // keeps both stems legible against the dark joinery as the camera moves.
  const crystal=new T.MeshPhysicalMaterial({color:0xe6f2f5,metalness:.36,roughness:.045,envMapIntensity:2.8,
    transparent:true,opacity:.65,depthWrite:false,clearcoat:.94,clearcoatRoughness:.044,side:T.DoubleSide});
  crystal.forceSinglePass=true;
  crystal.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.4);
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      float strip=pow(max(0.,dot(reflected,normalize(vec3(-.64,.26,.76)))),44.);
      float gold=pow(max(0.,dot(reflected,normalize(vec3(.78,.24,.65)))),96.);
      diffuseColor.a=clamp(mix(.055,.88,edge)+.36*strip+.49*gold,0.,1.);
      outgoingLight+=edge*vec3(.61,.59,.45)+strip*vec3(.78,.88,.98)+gold*vec3(1.5,1.,.49);
      #include <opaque_fragment>`);
  };
  const gleam=new T.MeshBasicMaterial({color:0xfff3cf,opacity:.49,transparent:true,depthWrite:false});
  // A ribbed glass votive sits between the glasses, echoing the light in photo 070.
  const votive=group(bar,-.13,.895,-.092);
  const amberGlass=crystal.clone();
  amberGlass.color.setHex(0xf59c38);amberGlass.opacity=.43;amberGlass.roughness=.16;
  const innerWax=standard(0xffebc4,{emissive:0xffab28,emissiveIntensity:1.9,roughness:.69});
  const wickLight=plain(0xfff8d7,{toneMapped:false});
  flat(votive,0,.001,0,.16,.16,shadow);
  turned(votive,0,0,0,[[0,0],[.048,.003],[.051,.010],[.054,.075],[.053,.08],[.05,.08],[.048,.012],[0,.012]],amberGlass,48);
  cyl(votive,0,.035,0,.033,.034,.046,innerWax,30);
  for(let i=0;i<34;i++){
    const a=i*tau/34,x=Math.sin(a),z=Math.cos(a);
    rod(votive,[x*.05,.007,z*.05],[x*.054,.08,z*.054],.0038,amberGlass,.0041,6);
  }
  hoop(votive,0,.007,0,.05,.0017,brass);hoop(votive,0,.08,0,.054,.001,gleam);
  const flameTip=turned(votive,0,.058,0,[[0,0],[.007,.003],[.009,.011],[.006,.019],[0,.035]],wickLight,14);
  flameTip.rotation.z=.12;
  const flicker=plane(bar,-.13,.964,-.015,.284,.286,glowMat(0xffb334,.70));
  flicker.renderOrder=1;
  bar.remove(flicker);
  plane(bar,-.13,1.03,-.264,.52,.49,glowMat(0xf88933,.47));
  flat(bar,-.13,.895,-.085,.366,.322,glowMat(0xffba66,.7));
  // Fine amber points of light run just below the display shelf.
  const sag=t=>[-.802+t*1.604,1.274-.061*Math.sin(t*Math.PI*3)**2,-.154];
  pipingCurve(bar,Array.from({length:33},(_,i)=>sag(i/32)),.0019,aged);
  const fairy=glowMat(0xffbe68,.41);
  for(let i=0;i<24;i++){
    const [x,y,z]=sag((i+.5)/24);
    cyl(bar,x,y-.006,z,.0036,.0032,.01,aged,6);
    ellipsoid(bar,x,y-.015,z,.005,.007,.005,innerWax);
    plane(bar,x,y-.015,z+.013,.082,.088,fairy);
  }
  const citrusGarnish=ceramic(0xeac06b,.54),petal=ceramic(0x76152a,.62);
  const foam=canvasTexture(192,192,(c,w,h)=>{
    c.fillStyle='#ffe9b4';c.fillRect(0,0,w,h);
    for(let i=0;i<1350;i++){
      const r=.3+random()**4*2.86,x=random()*w,y=random()*h;
      c.fillStyle=i%3?'#fdf9d28f':'#b8671855';c.strokeStyle='#90511f40';c.lineWidth=.45;
      c.beginPath();c.arc(x,y,r,0,tau);c.fill();c.stroke();
    }
  });
  const clinkingCups=[],liquids=[],feet=[];
  const tray=group(bar,-.13,.903,.094);
  turned(tray,0,0,0,[[0,0],[.219,.001],[.224,.005],[.224,.011],[.218,.013],[.215,.007],[0,.007]],silver,62);tray.scale.z=.59;
  hoop(tray,0,.013,0,.219,.0025,brass,54);
  hoop(tray,0,.0078,0,.205,.0013,brass,54);
  hoop(tray,0,.0078,0,.199,.0006,brass,54);
  for(let i=0;i<56;i++){
    const a=i*tau/56;
    ellipsoid(tray,.211*Math.sin(a),.0081,.211*Math.cos(a),.0016,.0007,.0036,brass).rotation.y=a;
  }
  flat(bar,-.13,.898,.095,.618,.378,contactMat);
  for(let i=0;i<2;i++){
    const cup=new T.Group(),liquid=group(new T.Group(),0,.20,0);
    const side=i?-1:1;
    clinkingCups.push(cup);liquids.push(liquid);
    turned(cup,0,0,0,[[0,0],[.039,.001],[.046,.0035],[.044,.006],[.03,.007],[.014,.010],[.007,.017],[.004,.032],[.0039,.135],[.008,.155],[.015,.161],[.039,.17],[.055,.184],[.064,.201],[.0685,.221],[.067,.239],[.066,.247]],crystal,48);
    hoop(cup,0,.004,0,.044,.0015,gleam,36);
    hoop(cup,0,.247,0,.066,.0011,gleam,48);
    hoop(cup,0,.242,0,.0668,.0006,brass,48);
    rod(cup,[.002,.015,.002],[.002,.152,.002],.00095,gleam,.0007,5);
    for(const sign of [-1,1]){
      const x=sign*.95,z=.31;
      pipingCurve(cup,[[x*.043,.174,.043*z],[x*.061,.196,.061*z],[x*.068,.220,.068*z],[x*.066,.244,.066*z]],.00094,gleam);
      rod(cup,[.003*sign,.015,.002],[.003*sign,.145,.002],.00055,glaze,.0006,5);
    }
    // A longer optical path through the centre absorbs more of the candlelight.
    const nectar=standard(i?0x8e102a:0xea7a14,{roughness:.15,metalness:.044,emissive:i?0x932018:0xf68b15,emissiveIntensity:.18,envMapIntensity:.93});
    nectar.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight*=.65+1.7*rim;
        outgoingLight+=diffuseColor.rgb*rim*rim*1.4;
        #include <opaque_fragment>`);
    };
    turned(cup,0,0,0,[[0,.162],[.017,.165],[.040,.173],[.052,.184],[.061,.204],[.063,.213]],nectar,40);
    turned(liquid,0,0,0,[[.057,-.005],[.061,.002],[.064,.016],[.064,.024],[0,.024]],nectar,40);
    const head=standard(i?0xffc5a8:0xfff2c0,{map:foam,bumpMap:foam,bumpScale:.00055,roughness:.52});
    mesh(liquid,new T.CircleGeometry(.0635,48),head,0,.02425,0).rotation.x=-Math.PI/2;
    for(let j=0;j<21;j++){
      const a=random()*tau,r=.05*Math.sqrt(random()),s=.001+random()*.0039;
      const flake=ellipsoid(liquid,r*Math.cos(a)-.004,.025,r*Math.sin(a),s,.0008,s*.49,(j+i)%4?petal:citrusGarnish);
      flake.rotation.set(.17,a*2,-.18);
    }
    if(i===0){
      centerCitrus(cup,-.058,.237,.004,.031,orangeSlice);
      for(let j=0;j<2;j++){
        const a=j*1.7+.18;
        const tip=V(-.068+Math.cos(a)*.026,.303+random()*.018,Math.sin(a)*.037);
        rod(cup,[-.038,.225,.002],tip.toArray(),.0011,evergreen,.00075,5);
        for(let k=0;k<12;k++){
          const stem=V(-.038,.225,.002).lerp(tip,k/12);
          const needle=ellipsoid(cup,stem.x,stem.y,stem.z,.002,.011,.0024,evergreen);
          needle.rotation.set(.52*Math.sin(k*2),.41,.58*(k%2?-1:1)+.3);
        }
      }
    }else{
      rod(cup,[-.036,.246,.058],[.062,.251,-.034],.0012,brass,.0014,6);
      for(let k=0;k<2;k++)ellipsoid(cup,.018+k*.018,.249,.009-.016*k,.012,.011,.011,petal);
      ellipsoid(cup,.066,.251,-.036,.004,.004,.004,brass);
    }
    const footprint=flat(bar,-.13-side*.126,.911,.093,1,1,shadow.clone());
    bar.remove(footprint);feet.push(footprint);
  }

  const shaker=group(bar,.218,.896,-.014);shaker.rotation.z=.034;
  turned(shaker,0,0,0,[[.045,0],[.050,.007],[.065,.172],[.064,.187],[.058,.197],[.055,.207],[.034,.235],[.032,.251],[.034,.255],[.033,.272],[.027,.281],[0,.282]],silver,34);
  for(const [y,r] of [[.008,.049],[.188,.063],[.205,.055],[.255,.034]])hoop(shaker,0,y,0,r,.0023,brass,26);
  turned(bar,.362,.897,.098,[[.028,0],[.029,.005],[.015,.042],[.012,.050],[.029,.092],[.030,.103]],brass,22);
  const board=box(bar,.583,.903,.129,.274,.014,.162,carved,.006);board.rotation.y=-.11;
  // A cut orange beside the intact fruit uses the same dried citrus as the garnish.
  ellipsoid(bar,.534,.945,.126,.041,.036,.041,citrus);
  ellipsoid(bar,.534,.980,.126,.005,.003,.006,evergreen);
  centerCitrus(bar,.611,.944,.140,.035,orangeSlice);
  for(const [x,z,d] of [[.534,.126,.12],[.611,.14,.082]])flat(bar,x,.911,z,d,d*.78,contactMat);
  for(const [x,z,d] of [[.218,-.014,.19],[.362,.098,.105],[-.812,.112,.15],[-.45,.168,.135],[-.55,.155,.135]])flat(bar,x,.894,z,d,d*.86,contactMat);
  for(const [x,z] of [[-.45,.168],[-.55,.155]]){
    turned(bar,x,.895,z,[[0,0],[.038,0],[.041,.010],[.044,.091],[.044,.104]],glass,20);
    turned(bar,x,.898,z,[[.035,.01],[.038,.058],[0,.059]],goldenDrink,20);
    box(bar,x+.010,.961,z,.026,.021,.022,glaze,.003).rotation.y=.38;
  }
  const menuTexture=canvasTexture(384,512,(c,w,h)=>{
    c.fillStyle='#344740';c.fillRect(0,0,w,h);c.strokeStyle='#b49f74';c.lineWidth=4;c.strokeRect(12,12,w-24,h-24);c.lineWidth=1;c.strokeRect(20,20,w-40,h-40);c.textAlign='center';
    c.fillStyle='#e5d4a7';c.font='italic 50px Georgia';c.fillText('House drinks',w/2,97);
    c.font='28px "Songti SC",serif';c.fillText('冬 季 特 调',w/2,155);
    for(const [i,[name,latin]] of [['橘光','Citrus & spice'],['莓果之夜','Winter berry'],['松林初雪','Juniper fizz']].entries()){
      const y=218+i*92;c.font='25px "Songti SC",serif';c.fillText(name,w/2,y);c.font='italic 18px Georgia';c.fillText(latin,w/2,y+29);
    }
    c.fillStyle='#b49f74';for(let k=0;k<2;k++)c.fillRect(76,174+k*274,w-152,1.4);
  });
  const menuPaint=standard(0xffedca,{map:menuTexture,roughness:.82});
  const menuStand=group(bar,.575,.895,-.067);menuStand.rotation.set(-.21,-.12,0);
  box(menuStand,0,.115,0,.175,.230,.019,darkWood,.005);plane(menuStand,0,.117,.010,.162,.215,menuPaint);
  for(const x of [-.068,.068])rod(menuStand,[x,.004,-.050],[x,.155,-.009],.005,brass);
  const barJar=group(bar,-.812,.898,.112);
  turned(barJar,0,0,0,[[0,0],[.043,0],[.046,.004],[.049,.098],[.050,.116],[.045,.118],[.041,.110]],aged,24);
  for(let i=0;i<8;i++){
    const a=i*2.399,r=.024*Math.sqrt(i/8),x=Math.cos(a)*r,z=Math.sin(a)*r,h=.18+random()*.045;
    rod(barJar,[x,.027,z],[x*1.56,h,z*1.55],.0021,i<4?brass:silver,.0022,5);
    if(i%3===0)ellipsoid(barJar,x*1.56,h,z*1.55,.006,.012,.003,silver);
  }
  for(const x of [-.70,-.13,.24,.57])flat(bar,x,.8935,.075,.31,.28,shadow);
  const festiveSpray=t=>V((t-.5)*1.67,1.737-.074*Math.sin(t*Math.PI),-.192);
  pineSwag(bar,festiveSpray,18,.074);
  for(const [u,scale] of [[.08,.047],[.23,.037],[.80,.044],[.91,.035]]){
    const v=festiveSpray(u);centerCitrus(bar,v.x,v.y-.032,v.z+.035,scale,orangeSlice);
  }
  for(const x of [-.86,.86]){const s=x<0?-1:1;firCutting(bar,V(x,1.73,-.194),V(x+s*.01,1.53,-.16),.075,.26);winterBerries(bar,V(x,1.65,-.150),.62);}
  const backbarLight=point(0xffd09a,1.9,2.10,4.72,1.58,1.72);backbarLight.name='Warm counter light';
  footShadow(5.01,1.61,1.13,2.29);
  // Table for three with a steel red-oil pot and dishes of shared sides.
  const plaid=canvasTexture(256,256,(c,w,h)=>{
    c.fillStyle='#7c3737';c.fillRect(0,0,w,h);
    for(const dir of [0,1]){
      c.save();if(dir){c.translate(w,0);c.rotate(Math.PI/2);}
      for(let x=0;x<w;x+=64){
        c.fillStyle='#294439b0';c.fillRect(x+9,0,22,h);c.fillStyle='#341e2088';c.fillRect(x+14,0,8,h);
        c.fillStyle='#cab274b0';c.fillRect(x+37,0,2,h);c.fillRect(x+43,0,1,h);c.fillStyle='#bb716066';c.fillRect(x+51,0,5,h);
      }
      c.restore();
    }
    for(let i=0;i<9000;i++){c.fillStyle=random()>.5?'#eee1b51d':'#241a161e';c.fillRect(random()*w,random()*h,1.7,.8);}
  });
  plaid.wrapS=plaid.wrapT=T.RepeatWrapping;plaid.repeat.set(3,1.65);
  const woven=standard(0xf2dcc2,{map:plaid,roughness:.93,side:T.DoubleSide});
  const linen=standard(0xe9d4ac,{map:holiday.knit,roughness:.97,side:T.DoubleSide});
  const tableTop=.805;
  for(const x of [-.79,.79])for(const z of [-.374,.374]){
    turned(supper,x,.019,z,[[.040,0],[.046,.022],[.035,.072],[.030,.320],[.043,.425],[.053,.455],[.045,.49],[.052,.60],[.055,.691]],wood,14);
    hoop(supper,x,.109,z,.0345,.0034,brass,14);
  }
  for(const z of [-.415,.415])box(supper,0,.676,z,1.78,.133,.065,darkWood,.007);
  for(const x of [-.851,.851])box(supper,x,.676,0,.065,.133,.88,darkWood,.007);
  box(supper,0,.760,0,2.04,.082,.981,wood,.026);
  box(supper,0,.799,0,2.045,.013,.985,carved,.006);
  const stripe=gridSurface(supper,50,11,(u,v)=>{
    const xx=(u-.5)*2.24,edge=Math.max(0,Math.abs(xx)-.977),drop=Math.sin(Math.min(1,edge/.142)*Math.PI*.5)*edge*1.28;
    return [Math.sign(xx)*(Math.min(Math.abs(xx),.977)+Math.sin(Math.min(1,edge/.142)*Math.PI/2)*.052),.808-drop+(Math.sin(u*19+v*4)*.0022), (v-.5)*.355];
  },woven);
  for(const side of [-1,1])for(let j=0;j<22;j++){
    const z=(j-10.5)*.016;rod(supper,[side*1.029,.634,z],[side*(1.026+random()*.008),.608-random()*.017,z+.003],.0013,ivory,.0009,4);
  }
  const padMat=standard(0x9a5744,{map:tex['heirloom-plaid'],roughness:.84});
  function diningChair(x,z,angle){
    const g=group(supper,x,0,z);g.rotation.y=angle;
    box(g,0,.432,0,.385,.067,.382,darkWood,.013);
    const pad=box(g,0,.483,0,.367,.059,.350,padMat,.019);
    for(const side of [-1,1]){
      rod(g,[side*.168,.014,-.166],[side*.140,.414,-.140],.020,wood,.023,9);
      rod(g,[side*.162,.014,.181],[side*.148,.439,.155],.020,wood,.024,9);
      pipingCurve(g,[[side*.149,.431,.159],[side*.156,.637,.178],[side*.173,.814,.206]],.022,wood);
      rod(g,[side*.156,.192,-.153],[side*.156,.191,.164],.009,carved);
    }
    const back=box(g,0,.777,.203,.362,.116,.034,wood,.012);back.rotation.x=.11;
    for(let k=-2;k<=2;k++)rod(g,[k*.049,.486,.159],[k*.054,.740,.196],.010,carved,.012,7);
    rod(g,[-.153,.192,-.153],[.153,.192,-.153],.010,carved);
  }
  diningChair(-.47,-.727,Math.PI);diningChair(-.42,.747,.045);diningChair(1.225,.024,Math.PI/2-.035);
  const cobalt=ceramic(0x465e63),clay=ceramic(0x854c3b),leaf=standard(0x64834d,{roughness:.71});
  function bowl(p,x,y,z,r,m=porcelain,h=r*.55){
    turned(p,x,y,z,[[0,.007],[r*.34,.007],[r*.39,0],[r*.47,0],[r*.49,.008],[r*.70,h*.30],[r*.93,h*.77],[r,h*.96],[r,h],[r*.94,h],[r*.87,h*.82],[r*.62,h*.34],[r*.30,.014],[0,.014]],m,32);
    hoop(p,x,y+h*.94,z,r*.981,Math.max(.0013,r*.014),cobalt,32);
  }
  function plate(p,x,y,z,r){
    turned(p,x,y,z,[[0,0],[r*.43,0],[r*.49,.004],[r*.81,.007],[r,.020],[r,.024],[r*.932,.024],[r*.83,.019],[r*.68,.012],[0,.012]],porcelain,38);
    hoop(p,x,y+.023,z,r*.948,.0018,brass,36);hoop(p,x,y+.018,z,r*.792,.0012,cobalt,32);
    for(let i=0;i<8;i++){const a=i*tau/8;const edge=ellipsoid(p,x+Math.sin(a)*r*.86,y+.0202,z+Math.cos(a)*r*.86,r*.043,.00075,r*.013,cobalt);edge.rotation.y=a;}
  }
  // The glass rims catch the chandelier even when the visitor looks down.
  const stemware=crystal.clone();stemware.onBeforeCompile=crystal.onBeforeCompile;
  stemware.forceSinglePass=true;
  // Paint the penumbrae of objects on a receiver at the runner's height.
  // Each of the three bulbs contributes a softer, slightly displaced shadow.
  const placeShadows=canvasTexture(768,384,(c,w,h)=>{
    c.scale(w/2.04,h/.98);c.translate(1.02,.49);
    function contact(x,z,rx,rz,rise,opacity){
      for(const a of [-1,0,1]){
        const k=rise/(1.485-rise);
        c.save();c.translate(x+(x-.535*a)*k,z+z*k);c.scale(rx*(1+k),rz*(1+k));
        const g=c.createRadialGradient(0,0,.26,0,0,1.2);
        g.addColorStop(0,'#2d1308');g.addColorStop(.55,'#301707a6');g.addColorStop(1,'#321c0c00');
        c.globalAlpha=opacity*(a===0?.5:.31);c.fillStyle=g;c.fillRect(-1.2,-1.2,2.4,2.4);c.restore();
      }
    }
    for(const p of [[.125,-.012,.244,.233,.137,.58],[-.335,0,.178,.136,.059,.64],[-.147,-.258,.143,.108,.045,.5],
      [.007,-.354,.142,.079,.024,.68],[.500,-.012,.119,.115,.057,.75],[-.13,.27,.114,.119,.048,.74],
      [.460,.243,.125,.122,.065,.81],[.420,-.26,.12,.128,.057,.74],[.127,.326,.124,.124,.043,.72],
      [-.78,.288,.136,.089,.024,.72],[-.78,.002,.091,.141,.011,.7]])contact(...p);
    for(const [x,z,a] of [[-.48,-.313,Math.PI],[-.44,.313,.015],[.785,.010,Math.PI/2]]){
      contact(x,z,.138,.14,.044,.76);
      contact(x-.135*Math.cos(a)-.066*Math.sin(a),z-.066*Math.cos(a)+.135*Math.sin(a),.052,.044,.087,.43);
    }
  });
  flat(supper,0,.8148,0,2.04,.98,plain(0xffffff,{map:placeShadows,transparent:true,depthWrite:false,toneMapped:false}));
  const cranberry=standard(0x8b343d,{metalness:.11,roughness:.14,transparent:true,opacity:.86});
  function goblet(p,x,y,z,n=1){
    const g=group(p,x,y,z);g.scale.setScalar(n);
    turned(g,0,0,0,[[0,.001],[.032,.001],[.035,.005],[.029,.008],[.006,.012],[.004,.044],[.004,.082],[.014,.089],[.036,.104],[.044,.128],[.044,.147],[.039,.181],[.038,.184]],stemware,28);
    turned(g,0,0,0,[[.007,.089],[.027,.100],[.039,.116],[.041,.135],[0,.135]],cranberry,28);
    hoop(g,0,.136,0,.039,.0008,gleam,24);
    hoop(g,0,.183,0,.038,.0016,glaze,25);hoop(g,0,.005,0,.033,.0011,glaze,22);
    rod(g,[.002,.014,.002],[.002,.087,.002],.00085,glaze,.00085,5);
  }
  const darkStick=standard(0x664932,{roughness:.50});const sets=[[-.48,-.313,Math.PI],[-.44,.313,.015],[.785,.010,Math.PI/2]];
  for(const [x,z,ang] of sets){
    const p=group(supper,x,tableTop+.005,z);p.rotation.y=ang;
    flat(p,0,.004,0,.385,.26,linen);plate(p,0,.009,0,.111);bowl(p,0,.025,0,.067,blueWare);
    for(let k=0;k<3;k++){const a=k*2.25+(x+z)*9.41;const morsel=ellipsoid(p,.020*Math.cos(a),.051+k*.0007,.020*Math.sin(a),.014,.006,.009,k===0?leaf:k===1?ivory:clay);morsel.rotation.y=a;}
    for(let j=0;j<2;j++){
      const stick=rod(p,[.138+j*.012,.016,-.108],[.145+j*.014,.024,.119],.0031,darkStick,.0039,7);
      rod(p,[.144+j*.014,.024,.093],[.145+j*.014,.024,.117],.0040,brass,.004,7);
    }
    box(p,.144,.013,.052,.045,.012,.012,cobalt,.003);
    goblet(p,-.135,.008,-.066,.89);bowl(p,-.121,.008,.061,.035,porcelain,.012);
    cyl(p,-.121,.026,.061,.027,.023,.003,clay,18);
    const fold=group(p,-.152,.015,.013);fold.rotation.y=.18;
    const napkin=new T.Shape();napkin.moveTo(-.038,-.043);napkin.lineTo(.034,-.040);napkin.lineTo(.029,.068);napkin.closePath();
    const fabric=mesh(fold,new T.ShapeGeometry(napkin),woven,0,.002,0);fabric.rotation.x=-Math.PI/2;
    box(fold,0,.005,0,.065,.009,.014,brass,.002);
    for(let j=0;j<2;j++)firCutting(fold,V(0,.009,-.03),V((j-.5)*.040,.013,-.073),.016,j*.55);
    for(const edge of [-1,1]){
      box(p,edge*.182,.0047,0,.0018,.00065,.245,clay);
      box(p,0,.0047,edge*.122,.362,.00065,.0018,clay);
      for(let i=0;i<5;i++)ellipsoid(p,.166*edge,.005,.028*i-.054,.0022,.0006,.0022,clay);
    }
    for(let j=0;j<2;j++){
      const cast=flat(p,.147+j*.014,.0052,.012,.021,.234,shadow);cast.rotation.z=.029;
    }
    flat(p,0,.0085,0,.307,.28,contactMat);
    flat(p,0,.022,0,.161,.161,shadow);
    flat(p,-.134,.006,-.066,.114,.086,shadow);
    flat(p,-.121,.006,.061,.104,.089,shadow);
  }
  const copper=metal(0xa66544,.30);
  // Rolled, eight-lobed steel lip from the red-oil hot pot in photo 146.
  const steel=metal(0xeef1ff,.125),enamel=metal(0x48464b,.19);steel.envMapIntensity=1.65;
  steel.metalness=.94;
  steel.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      float strip=pow(max(0.,cos(atan(ray.z,ray.x)*4.+.13)*.5+.5),33.);
      float dim=pow(max(0.,cos(atan(ray.z,ray.x)*13.4)*.5+.5),14.);
      outgoingLight+=vec3(.79,.81,.87)*(.49*strip+.16*dim+.038);
      #include <opaque_fragment>`);
  };
  const pot=group(supper,.125,tableTop+.004,-.012);
  turned(pot,0,0,0,[[0,0],[.165,0],[.173,.008],[.173,.026],[.163,.034],[0,.034]],enamel,62);
  hoop(pot,0,.026,0,.174,.0021,brass,56);
  const vessel=turned(pot,0,.031,0,[[.135,0],[.159,.008],[.18,.023],[.197,.042],[.208,.074],[.214,.111],[.215,.127],[.219,.131],[.223,.132],[.231,.131],[.232,.133],[.231,.134],[.218,.136],[.21,.132],[.206,.118],[.2,.076],[.17,.030],[.146,.017],[0,.017]],steel,112);
  const vp=vessel.geometry.attributes.position;
  for(let i=0;i<vp.count;i++){
    const x=vp.getX(i),z=vp.getZ(i),angle=Math.atan2(z,x);
    const swell=smooth(.217,.232,Math.hypot(x,z))*(.027+.037*Math.cos(angle*8-.1));
    vp.setX(i,x*(1+swell));vp.setZ(i,z*(1+swell));
  }
  vessel.geometry.computeVertexNormals();
  hoop(pot,0,.155,0,.214,.0014,enamel,72);
  const stockPrint=canvasTexture(512,512,(c,w,h)=>{
    const soup=c.createRadialGradient(211,225,37,250,256,261);
    soup.addColorStop(0,'#7e1a05');soup.addColorStop(.77,'#5a1405');soup.addColorStop(.915,'#be3a06');soup.addColorStop(1,'#3b0803');
    c.fillStyle=soup;c.fillRect(0,0,w,h);
    for(let i=0;i<240;i++){
      const x=random()*w,y=random()*h;
      c.fillStyle=i%3===0?'#e3680938':'#4b10083d';c.beginPath();
      c.ellipse(x,y,9+random()*31,4+random()*16,Math.atan2(y-h/2,x-w/2)+1.6,0,tau);c.fill();
    }
    for(let i=0;i<2600;i++){
      const x=random()*w,y=random()*h,r=.42+random()**4*4.4;
      c.fillStyle=i%5?'#f46a0c6a':'#360b04da';c.strokeStyle='#731000bf';c.lineWidth=.55;
      c.beginPath();c.arc(x,y,r,0,tau);c.fill();c.stroke();
      if(r>2){c.strokeStyle='#ffc26895';c.beginPath();c.arc(x,y,r*.79,3.55,4.7);c.stroke();}
    }
    for(let i=0;i<360;i++){
      const x=random()*w,y=random()*h,r=.54+random()**2*2.4;
      c.fillStyle=i%4?'#49120a':'#ffbe5c';c.beginPath();c.ellipse(x,y,r,r*.58,random()*tau,0,tau);c.fill();
    }
  });
  const stock=standard(0xffe8b9,{map:stockPrint,bumpMap:stockPrint,bumpScale:.009,roughness:.145,metalness:.085,emissiveMap:stockPrint,emissive:0xff7441,emissiveIntensity:.10});
  // Small rings on the red oil surface. No extra draw pass or per-frame geometry.
  const simmer={value:0};
  stock.onBeforeCompile=shader=>{
    shader.uniforms.simmer=simmer;
    shader.fragmentShader='uniform float simmer;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 cell=vMapUv*17.;
      float seed=fract(sin(dot(floor(cell),vec2(15.19,72.3)))*1253.16);
      float age=fract(simmer*(.49+seed)+seed*10.);
      vec2 q=fract(cell)-.5+.12*vec2(sin(seed*97.),cos(seed*137.));
      float ring=1.-smoothstep(.017,.11,abs(length(q)-.30*age));
      float pop=step(.57,seed)*ring*sin(age*3.14159);
      outgoingLight+=pop*(.7-2.*q.y)*vec3(.88,.53,.24);
      #include <opaque_fragment>`);
  };
  mesh(pot,new T.CircleGeometry(.207,76),stock,0,.145,0).rotation.x=-Math.PI/2;
  const chiliSkin=standard(0x8b1f0c,{roughness:.31}),blackChili=standard(0x501917,{roughness:.27}),leek=ceramic(0x759947,.52);
  const oilGold=ceramic(0xf58c1d,.34),oilCube=standard(0xe64303,{bumpMap:stockPrint,bumpScale:.00055,roughness:.19,emissive:0xe34a06,emissiveIntensity:.067});
  const butter=[[-.077,-.103,-.46],[.041,-.139,.35],[.112,-.021,.18],[.098,.083,-.33],[-.03,.108,.38],[-.019,-.01,-.42]];
  for(const [x,z,a] of butter){
    const cube=group(pot,x,.144,z);cube.rotation.y=a;cube.rotateZ(random()*.19-.10);
    const block=box(cube,0,0,0,.065,.034,.066,oilCube,.015);
    block.rotation.x=.15*Math.sin(a*21);
    ellipsoid(cube,0,.001,0,.043,.004,.04,chiliSkin);
    for(let i=0;i<4;i++)ellipsoid(cube,(random()-.5)*.049,.015,(random()-.5)*.054,.0019,.0006,.0015,oilGold);
  }
  // Curved, tapered red peppers sit half submerged alongside sections of spring onion.
  for(let i=0;i<167;i++){
    const a=random()*tau,r=.18*Math.sqrt(random()),x=r*Math.cos(a),z=r*Math.sin(a);
    if(butter.some(([u,v])=>Math.hypot(x-u,z-v)<.042))continue;
    const garnish=group(pot,x,.1455+random()*.003,z);garnish.rotation.y=a+random()*.9;
    if(i%14===0){
      const cut=cyl(garnish,0,0,0,.007,.006,.032,leek,9);cut.rotation.x=Math.PI/2;
      const core=cyl(garnish,0,0,0,.004,.004,.0328,ivory,8);core.rotation.x=Math.PI/2;
    }else if(i%3===0){
      const pepper=turned(garnish,0,0,0,[[.003,-.026],[.006,-.02],[.0066,-.002],[.005,.015],[.001,.029]],i%2?chiliSkin:blackChili,7);
      const pos=pepper.geometry.attributes.position;
      for(let j=0;j<pos.count;j++)pos.setX(j,pos.getX(j)+pos.getY(j)**2*13);
      pepper.geometry.computeVertexNormals();pepper.rotation.x=1.60;
    }else{
      ellipsoid(garnish,0,0,0,.003,.0028,.0047,i%4?blackChili:oilGold);
    }
  }
  flat(supper,.123,.812,-.012,.69,.667,contactMat);
  for(let i=0;i<124;i++){
    const a=random()*tau,r=.20*Math.sqrt(random());
    const size=.001+random()**2*.003;
    ellipsoid(pot,r*Math.cos(a),.1456,r*Math.sin(a),size,.001,size*.72,i%7?oilGold:ivory);
  }

  plate(supper,.460,.816,.243,.101);plate(supper,.420,.816,-.26,.107);
  const marbleMeat=canvasTexture(256,128,(c,w,h)=>{
    c.fillStyle='#a94e4a';c.fillRect(0,0,w,h);
    for(let i=0;i<17;i++){const y=i*9-7;c.lineWidth=random()**2*4+.8;c.strokeStyle=i%2?'#e1a18e':'#ebc6ad';c.beginPath();c.moveTo(-3,y);c.bezierCurveTo(w*.3,y+14,w*.53,y-16,w+3,y+random()*13);c.stroke();}
  });
  const meat=standard(0xf7e1d1,{map:marbleMeat,roughness:.60}),fat=standard(0xe8b7a2,{roughness:.74});
  for(let i=0;i<6;i++){
    const x=.464+(i%3-1)*.042,z=.244+(Math.floor(i/3)-.5)*.055;
    const roll=group(supper,x,.846,z);roll.rotation.y=(i%2)*.10;
    const meatroll=cyl(roll,0,.011,0,.017,.018,.045,meat,16);meatroll.rotation.x=Math.PI/2;
    for(const y of [-1,1]){const spiral=mesh(roll,new T.TorusGeometry(.012,.0026,5,15,Math.PI*1.7),fat,0,.011,y*.023);spiral.rotation.z=i*.7;}
  }
  for(let i=0;i<15;i++){
    const ang=i*2.4,r=.080*Math.sqrt(i/15),x=.420+Math.cos(ang)*r,z=-.26+Math.sin(ang)*r;
    const le=ellipsoid(supper,x,.849+random()*.013,z,.013,.011,.026,leaf);le.rotation.set(-.12,ang,.24);
    rod(supper,[x,.842,z],[x+.012*Math.sin(ang),.854,z+.012*Math.cos(ang)],.0038,ivory,.0023,6);
  }
  const mushroomCap=ceramic(0x77513f,.66);
  const sideBoard=group(supper,-.147,.817,-.258);sideBoard.rotation.y=-.14;
  box(sideBoard,0,.005,0,.247,.014,.171,carved,.009);
  for(let j=0;j<4;j++){
    const x=(j%2-.54)*.068,z=(Math.floor(j/2)-.47)*.059;
    ellipsoid(sideBoard,x,.025,z,.030,.018,.028,mushroomCap);
    for(const a of [.63,-.66]){const cut=box(sideBoard,x,.0415,z,.034,.001,.0031,ivory);cut.rotation.y=a;}
  }
  const tofu=group(supper,-.128,.817,.271);tofu.rotation.y=.10;
  plate(tofu,0,0,0,.094);
  for(let i=0;i<6;i++){
    const cube=box(tofu,(i%3-1)*.038,.032,(Math.floor(i/3)-.5)*.041,.035,.026,.033,ivory,.003);
    cube.rotation.y=(random()-.5)*.14;
  }
  for(let i=0;i<3;i++){const onion=ellipsoid(tofu,-.078+i*.007,.030,-.009+i*.016,.005,.003,.017,leaf);onion.rotation.y=.42;}
  // Rice paste on a cobalt plate, the spoon, fish balls, and narrow strips of beef.
  const china=ceramic(0x2b5e9c,.24),lacquer=ceramic(0x251c27,.24);
  const paste=group(supper,.127,.812,.326);paste.rotation.y=.26;
  bowl(paste,0,.004,0,.107,china,.028);
  hoop(paste,0,.032,0,.101,.002,blueWare,42);
  cyl(paste,0,.028,0,.084,.079,.005,ivory,40);
  for(let i=0;i<36;i++){
    const a=random()*tau,r=.073*Math.sqrt(random());
    ellipsoid(paste,r*Math.cos(a),.030,r*Math.sin(a),.009,.004,.009,i%3?ivory:porcelain);
  }
  ellipsoid(paste,-.026,.034,0,.016,.007,.028,lacquer).rotation.y=.83;
  pipingCurve(paste,[[-.013,.034,.009],[.033,.041,.050],[.096,.059,.103]],.0055,lacquer);
  const balls=group(supper,.500,.814,-.012);
  bowl(balls,0,.004,0,.095,blueWare,.051);
  for(let i=0;i<20;i++){
    const a=i*2.4,r=.077*Math.sqrt(i/20);
    ellipsoid(balls,Math.cos(a)*r,.045+(.070-r)*.39,Math.sin(a)*r,.016,.016,.016,i%5?porcelain:ivory);
  }
  for(let i=0;i<9;i++){
    const a=i*2.4;
    ellipsoid(balls,.059+Math.cos(a)*.018,.071+Math.sin(a)*.006,Math.sin(a)*.022,.006,.012,.015,i%2?leaf:leek).rotation.set(.23,a,-.42);
  }
  const raw=group(supper,.007,.815,-.354);raw.rotation.y=.05;
  box(raw,0,.005,0,.218,.012,.127,brass,.005);
  for(let i=0;i<10;i++){
    const slice=group(raw,(i-4.5)*.019,.013,(random()-.5)*.005);
    slice.rotation.y=random()*.08-.04;
    box(slice,0,.001,0,.022,.008,.111,meat,.003);
    for(let k=0;k<5;k++)ellipsoid(slice,(random()-.5)*.018,.005,(random()-.5)*.095,.0018,.0009,.0024,k%2?ivory:leaf);
  }
  // Soft contact occlusion under the dishes and individual place settings.
  for(const [x,z,d] of [[.127,.326,.29],[.500,-.012,.241],[.46,.243,.264],[.42,-.26,.27],[-.128,.271,.254]]){
    flat(supper,x,.812,z,d,d,contactMat);
  }
  for(const [x,z] of [[-.327,0],[-.147,-.257],[0,-.352]])flat(supper,x,.812,z,.412,.279,shadow);
  // Six small blue-rimmed ramekins on a wooden condiment board.
  const dipStand=group(supper,-.326,.813,.007);dipStand.rotation.y=-.05;
  box(dipStand,0,.009,0,.299,.017,.206,darkWood,.005);
  box(dipStand,0,.018,0,.29,.007,.196,carved,.002);
  const dips=[chiliSkin,leek,oilGold,ivory,blackChili,clay];
  for(let j=0;j<6;j++){
    const x=(j%3-1)*.092,z=(Math.floor(j/3)-.5)*.095;
    flat(dipStand,x,.022,z,.106,.106,shadow);
    bowl(dipStand,x,.021,z,.042,porcelain,.031);
    cyl(dipStand,x,.044,z,.035,.027,.007,dips[j],22);
    for(let k=0;k<23;k++){
      const a=random()*tau,r=.031*Math.sqrt(random()),xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r;
      const piece=ellipsoid(dipStand,xx,.048+random()*.003,zz,.0038,.0022,.0052,k%6?dips[j]:dips[(j+3)%6]);
      piece.rotation.set(random()*.26,a,-random()*.3);
    }
  }
  // Folded menu in a brass clip. Match the typography and border to the page the visitor opens.
  const supperFront=canvasTexture(440,600,(c,w,h)=>{
    c.fillStyle='#6e221e';c.fillRect(0,0,w,h);
    for(let i=0;i<16000;i++){
      c.fillStyle=i%2?'#b4664430':'#3b101032';c.fillRect(random()*w,random()*h,1.7,.89);
    }
    c.fillStyle=c.strokeStyle='#e9c688';c.textAlign='center';
    for(const inset of [16,24]){c.lineWidth=inset===16?3:1;c.strokeRect(inset,inset,w-inset*2,h-inset*2)}
    c.font='24px Georgia';c.fillText('D E C E M B E R',w/2,95);
    for(let i=0;i<3;i++){
      c.lineWidth=4;c.beginPath();c.moveTo(180+40*i,223);c.bezierCurveTo(165+40*i,201,198+40*i,174,174+40*i,152);c.stroke();
    }
    c.lineWidth=5;c.beginPath();c.ellipse(w/2,237,88,12,0,0,tau);c.stroke();
    c.beginPath();c.ellipse(w/2,237,87,55,0,0,Math.PI);c.stroke();c.fillRect(172,294,96,4);
    c.font='bold 73px "Songti SC","STSong",serif';c.fillText('冬 日 菜 单',w/2,401,356);
    c.font='italic 34px Georgia';c.fillText('Table for three',w/2,474);
    c.font='30px Georgia';c.fillText('✦',w/2,551);
  });
  const menuFace=standard(0xffe9c8,{map:supperFront,emissiveMap:supperFront,emissive:0xffe2ad,emissiveIntensity:.34,roughness:.79});
  const booklet=group(supper,-.78,.808,.285);booklet.rotation.y=-.36;
  box(booklet,0,.005,0,.214,.010,.133,darkWood,.004);
  const cover=group(booklet,0,.011,.056);cover.rotation.x=-.222;
  box(cover,0,.133,0,.202,.267,.015,clay,.004);
  box(cover,0,.133,.006,.191,.262,.007,ivory,.002);
  plane(cover,0,.132,.0104,.198,.267,menuFace);
  for(const x of [-.076,.076]){
    rod(booklet,[x,.008,-.065],[x,.265,-.009],.0035,brass,.0035,8);
    rod(booklet,[x,.006,.06],[x,.023,.072],.004,brass,.004,9);
  }

  const ladle=group(supper,.236,.823,-.386);ladle.rotation.y=-.36;
  turned(ladle,0,.002,0,[[0,0],[.011,.002],[.030,.013],[.036,.026],[.033,.026],[.028,.015],[0,.006]],copper,22);
  pipingCurve(ladle,[[.022,.019,0],[.062,.027,0],[.145,.035,.007],[.192,.032,.011]],.0037,brass);rod(ladle,[.141,.035,.007],[.198,.031,.012],.0058,wood,.0052,8);
  // Cobalt winter landscapes on the three porcelain plates above the table.
  const winterPaint=canvasTexture(512,512,(c,w,h)=>{
    c.translate(w/2,h/2);
    c.fillStyle='#efebdc';c.fillRect(-256,-256,512,512);
    for(const [r,tint,width] of [[250,'#3b5d7b',9],[229,'#bf9866',4],[214,'#3e647e',5],[183,'#687e85',3]]){
      c.strokeStyle=tint;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    }
    for(let j=0;j<32;j++){
      c.rotate(tau/32);c.fillStyle='#306286';c.beginPath();c.ellipse(0,199,14,5,.41,0,tau);c.fill();
    }
    c.beginPath();c.arc(0,0,177,0,tau);c.clip();
    const sky=c.createLinearGradient(0,-174,0,100);
    sky.addColorStop(0,'#376087');sky.addColorStop(1,'#dfe5e6');c.fillStyle=sky;c.fillRect(-180,-180,360,216);
    c.fillStyle='#fff6cf';c.beginPath();c.arc(60,-85,22,0,tau);c.fill();
    for(let j=0;j<86;j++){c.beginPath();c.arc(Math.cos(j*3.71)*175,Math.sin(j*5.87)*101-82,1+j%3,0,tau);c.fill();}
    c.fillStyle='#8ca6b1';c.fill(new Path2D('M-196 48L-96 -85L-22 -20L41 -56L140 20L197 -32V65H-196Z'));
    c.fillStyle='#f4f4e9';c.fill(new Path2D('M-193 -7Q-15 70 193 -23V180H-193Z'));
    c.fillStyle='#466887';c.fillRect(-61,12,119,55);c.fillRect(31,-55,13,65);
    c.fill(new Path2D('M-85 19L-2 -47L77 22Z'));
    c.strokeStyle='#fdf9ec';c.lineWidth=11;c.stroke(new Path2D('M-85 17L-2 -49L77 19'));
    c.fillStyle='#ffe6a2';c.fillRect(-42,27,19,22);c.fillRect(18,27,19,22);
    for(const [x,y,k] of [[-128,22,.8],[92,27,.63],[132,80,1.27],[-97,123,1.37],[-169,162,1.12]]){
      c.save();c.translate(x,y);c.scale(k,k);
      c.fillStyle='#355275';c.fillRect(-5,-130,10,145);
      for(let j=0;j<5;j++){
        const b=-151+j*28,r=19+7*j;
        c.beginPath();c.moveTo(0,b);c.lineTo(r,b+58);c.quadraticCurveTo(0,b+69,-r,b+58);c.closePath();c.fill();
      }c.restore();
    }
    c.strokeStyle='#6d95a6';c.lineWidth=5;c.stroke(new Path2D('M-170 86Q-90 53 15 89T156 76 M-54 123Q-14 85 140 153'));
  });
  const landscape=standard(0xfffafa,{map:winterPaint,roughness:.41,metalness:.05,emissiveMap:winterPaint,emissive:0xffeade,emissiveIntensity:.28});
  // The bearer stands proud of the heavy post. Allow room for the
  // leaning rim of the largest plate and let the brackets reach the wall.
  const wallRail=group(roomDecor,halfRoom-.27,1.355,4.29);wallRail.rotation.y=-Math.PI/2;
  box(wallRail,0,0,.043,1.53,.048,.284,wood,.005);
  box(wallRail,0,.024,.174,1.53,.018,.018,brass,.002);
  for(const x of [-.58,.58]){
    box(wallRail,x,-.09,-.149,.052,.30,.166,darkWood,.005);
    pipingCurve(wallRail,[[x,-.224,-.082],[x,-.21,-.008],[x,-.065,.097],[x,-.021,.142]],.012,aged);
  }
  for(const [j,[x,r]] of [[-.475,.151],[0,.206],[.475,.151]].entries()){
    const saucer=group(wallRail,x,.020+r*.985,.085);saucer.rotation.x=Math.PI/2-.18;
    const plate=turned(saucer,0,0,0,[[0,0],[r*.45,0],[r*.89,.021],[r,.032],[r,.04],[r*.95,.039],[r*.72,.022],[0,.018]],landscape,48);
    const {position,uv}=plate.geometry.attributes;
    for(let k=0;k<position.count;k++)uv.setXY(k,.5+.5*position.getX(k)/r,.5-.5*position.getZ(k)/r);
    hoop(saucer,0,.040,0,r*.97,.0022,brass,40);
    box(wallRail,x,.031,.145,r*.54,.016,.016,aged,.002);
    for(const dx of [-1,1])rod(wallRail,[x+dx*r*.17,.025,.143],[x+dx*r*.17,.064,.149],.004,brass,.004,7);
    flat(wallRail,x,.025,.086,r*1.34,.188,shadow);
  }
  // The small centerpiece uses actual fir branches, berries and two ivory tapers.
  const flameAge={value:0};
  const taperGlow=plain(0xfff2b5,{toneMapped:false});
  taperGlow.onBeforeCompile=shader=>{
    shader.uniforms.taperTime=flameAge;
    shader.vertexShader='uniform float taperTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wind=8.*taperTime+position.z*74.;
      transformed.x+=uv.y*uv.y*(.0028*sin(wind)+.0018*cos(1.89*wind));
      transformed.y+=uv.y*.0025*cos(wind*.9);
    `);
  };
  for(const [x,z,h] of [[-.764,.057,.168],[-.788,-.049,.224]]){
    turned(supper,x,tableTop+.010,z,[[.043,0],[.045,.007],[.035,.014],[.011,.025],[.010,.056],[.023,.066],[.022,.074]],brass,24);
    cyl(supper,x,tableTop+.083+h/2,z,.013,.014,h,wax,15);
    const top=tableTop+.083+h;
    for(let n=0;n<5;n++){
      const a=n*tau/5,v=.008+.012*Math.abs(Math.cos(a*3.14));
      ellipsoid(supper,x+.013*Math.cos(a),top-v,z+.013*Math.sin(a),.0026,v,.0024,wax);
    }
    cyl(supper,x,top+.002,z,.0012,.0016,.009,aged,6);
    turned(supper,x,top+.004,z,[[0,0],[.004,.002],[.006,.009],[.004,.016],[.0018,.024],[0,.035]],taperGlow,12);
    flat(supper,x,tableTop+.009,z,.138,.146,shadow);

    const bloom=group(supper,x,tableTop+.091+h,z);for(const a of [0,Math.PI/2]){const haloDisc=plane(bloom,0,0,0,.079,.126,halo);haloDisc.rotation.y=a;}
  }
  const supperCandle=point(0xffa465,.94,1.09,2.117,1.135,4.032);supperCandle.name='Two table candles';
  for(let i=0;i<9;i++){
    const a=i*2.399,x=-.733+Math.cos(a)*.046,z=Math.sin(a)*.087;
    firCutting(supper,V(-.751,.828,0),V(x,.832+random()*.015,z),.036,a);if(i%2===0)ellipsoid(supper,x,.843,z,.008,.008,.008,berry);
  }
  // Warm wall bounce behind the wreath and the porcelain display.
  plane(wallRail,0,.56,-.203,1.96,1.91,glowMat(0xffad56,.116));
  plane(wallRail,0,-.041,-.209,1.68,.22,shadow);
  footShadow(2.86,4.03,2.85,1.72);lamp(roomDecor,2.86,2.47,4.03,'dinner');
  // Fir cords follow the structural bays, above head height and outside the entrance sightline.
  const woodFrame=timber(0xa58562,.65);
  for(const side of [-1,1]){
    const wall=group(roomDecor,side*(halfRoom-.232),0,0);wall.rotation.y=-side*Math.PI/2;
    for(let bay=0;bay<5;bay++){
      const z=rear+.18+(roomD-.36)*(bay+.5)/5,center=side*z;
      const swag=t=>V(center+(t-.5)*2.06,3.62-.34*Math.sin(Math.PI*t)+.022*Math.sin(t*tau),.066);
      pineSwag(wall,swag,18,.10);
      for(let j=0;j<9;j++){
        const p=swag((j+.45)/9);ellipsoid(wall,p.x,p.y-.035,p.z+.063,.014,.019,.014,lightCore);
        plane(wall,p.x,p.y-.035,p.z+.075,.078,.080,halo);
      }
      if(bay%2===1){
        const low=swag(.50);velvetBow(wall,[low.x,low.y-.025,.135],.16);
        for(const [s,h] of [[-1,.24],[1,.32]]){
          const p=swag(.50+s*.10);rod(wall,[p.x,p.y-.02,.105],[p.x,p.y-h,.105],.0019,brass);
          paperStar(wall,p.x,p.y-h-.036,.106,.056,brass);
        }
      }
    }
  }
  // One print per bay. The smaller street scene takes the place of the print by the books.
  for(const [id,y,z,w,h] of [[0,1.92,3.25,.72,1.28],[1,1.72,.57,.45,.80]]){
    const artWall=group(roomDecor,-halfRoom+.095,y,z);artWall.rotation.y=Math.PI/2;
    const mat=id===0?.083:.061,ow=w+mat*2+.074,oh=h+mat*2+.074;
    box(artWall,0,0,.005,ow,oh,.064,woodFrame,.011);
    plane(artWall,0,0,.04,w+mat*2,h+mat*2,ceramic(0xf0e3cc));
    plane(artWall,0,0,.044,w,h,albumWallMaterial('pictures',id,w,h));
    for(const s of [-1,1]){
      box(artWall,s*(ow/2-.026),0,.046,.010,oh-.046,.008,brass);
      box(artWall,0,s*(oh/2-.026),.046,ow-.046,.010,.008,brass);
      box(artWall,s*(w/2+.005),0,.045,.005,h+.01,.005,aged);
      box(artWall,0,s*(h/2+.005),.045,w+.01,.005,.005,aged);
    }
    const top=oh/2;
    for(const s of [-1,1])pipingCurve(artWall,[[s*w*.255,top-.012,.03],[s*w*.255,top+.056,.07],[s*w*.255,top+.056,.181]],.007,brass);
    const shade=cyl(artWall,0,top+.047,.18,.024,.030,w*.86,brass,18);shade.rotation.z=Math.PI/2;
    box(artWall,0,top+.024,.188,w*.82,.009,.022,lightCore,.002);
    plane(artWall,0,top-.082,.055,w*.84,.39,halo);
  }

  // A wreath and scarlet velvet tails fill the high wall beyond the supper chairs.
  const textile=group(roomDecor,halfRoom-.250,2.54,4.29);textile.rotation.y=-Math.PI/2;
  const wreathPath=t=>V(.41*Math.sin(t*tau),.41*Math.cos(t*tau),.065);
  const spruceBase=mesh(textile,new T.TorusGeometry(.400,.049,7,60),evergreen,0,0,.060);
  pineSwag(textile,wreathPath,43,.175,true);
  velvetBow(textile,[0,-.362,.143],.238);
  const softEvergreen=glowMat(0x25180c,.52,false);
  for(let j=0;j<17;j++){
    const p=wreathPath(j/17);
    plane(textile,p.x+.016,p.y-.045,-.027,.39,.38,softEvergreen);
  }
  for(let i=0;i<6;i++){
    const a=i*tau/6+.26,x=.41*Math.sin(a),y=.41*Math.cos(a);
    hoop(textile,x,y,.127,.036,.006,brass,17).rotation.set(0,0,a);
    ellipsoid(textile,x,y,.14,.037,.041,.037,i%2?berry:brass);
  }
  for(let i=0;i<14;i++){
    const p=wreathPath((i+.21)/14);ellipsoid(textile,p.x,p.y,.168,.008,.013,.008,lightCore);plane(textile,p.x,p.y,.174,.093,.088,halo);
    if(i%4===1)centerCitrus(textile,p.x+.016,p.y-.015,.159,.044,orangeSlice);
  }
  // Woven pile and fringe sit under the tables and pick up grounded, local shadows at each leg.
  const rugArt=canvasTexture(768,576,(c,w,h)=>{
    const wine='#803f39',teal='#3f554a',light='#ba946e',tan='#c4a77f',red='#985346',dark='#4e3c35';
    c.fillStyle=wine;c.fillRect(0,0,w,h);
    function border(inset,size,colour){c.strokeStyle=colour;c.lineWidth=size;c.strokeRect(inset,inset,w-inset*2,h-inset*2);}
    for(const [i,size,col] of [[4,7,dark],[11,6,tan],[20,9,teal],[32,13,red],[44,3,tan],[52,8,teal],[61,4,light],[70,4,dark]])border(i,size,col);
    function rhombus(x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.moveTo(x-rx,y);c.lineTo(x,y-ry);c.lineTo(x+rx,y);c.lineTo(x,y+ry);c.closePath();c.fill();}
    for(let y=0;y<7;y++)for(let x=0;x<12;x++){
      const xx=89+x*55+(y%2)*23,yy=91+y*64;if(xx>w-75||yy>h-75)continue;
      rhombus(xx,yy,9,13,light);rhombus(xx,yy,5,7,teal);
      for(const s of [-1,1]){rhombus(xx+s*12,yy,5,4,dark);rhombus(xx,yy+s*15,4,5,red);}
    }
    for(let i=0;i<17;i++){for(const y of [31,h-31]){rhombus(39+i*43,y,12,7,tan);rhombus(39+i*43,y,5,3,teal);}}
    for(let i=0;i<12;i++)for(const x of [31,w-31])rhombus(x,45+i*43,7,12,tan);
    for(const [a,b,col] of [[162,126,teal],[143,110,tan],[135,102,dark],[121,91,red],[89,69,light],[79,61,teal],[47,38,red],[31,22,tan],[13,11,teal]])rhombus(w*.5,h*.5,a,b,col);
    for(let i=0;i<28500;i++){c.fillStyle=random()>.47?'#e7d1ac30':'#241a172b';c.fillRect(random()*w,random()*h,1+random()*3,1);}
    for(let y=0;y<h;y+=3){c.fillStyle='#44291f18';c.fillRect(0,y,w,1);}
  });
  const rugWool=standard(0xc8b69c,{map:rugArt,roughness:.99});
  for(const [x,z,width,depth] of [[-3.82,3.25,2.71,2.51],[2.86,4.03,3.30,2.42]]){
    flat(roomDecor,x,.019,z,width,depth,rugWool);
    for(const s of [-1,1])for(let i=0;i<76;i++){
      const xx=x+width*(i/76-.493),zz=z+s*depth*.498;
      rod(roomDecor,[xx,.020,zz],[xx+(random()-.5)*.012,.020,zz+s*(.030+random()*.017)],.0029,clothMat,.0014,4);
    }
  }
  for(const [x,z] of [[-.51,-.51],[-.51,.51],[.51,-.51],[.51,.51],[0,.9],[0,-.9],[.9,0],[-.9,0]])flat(mahjong,x,.02,z,.35,.31,shadow);
  for(const x of [-.79,.79])for(const z of [-.374,.374])flat(supper,x,.021,z,.28,.25,shadow);
  // Pool of light from the three individually glazed bells. Retain one
  // physical source; only the diffuse aureoles are added to the glass edges.
  const majLight=point(0xffd39f,8.12,3.91,-3.82,2.17,3.25);majLight.name='Light below the green shade';
  const supperLight=point(0xffd39b,8.8,4.19,2.86,2.24,4.03);supperLight.name='Light above three bowls';
  const warmHaze=new T.SpriteMaterial({color:0xffb862,map:radialMap,opacity:.205,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  function haloAt(parent,x,y,z,s){
    const sprite=new T.Sprite(warmHaze);parent.add(sprite);sprite.renderOrder=4;
    sprite.position.set(x,y,z);sprite.scale.setScalar(s);sprite.raycast=()=>{};
  }
  for(const sign of [-1,0,1])haloAt(scene,2.86+sign*.535,sign?2.397:2.266,4.03,sign?.69:.85);
  haloAt(scene,-3.82,2.182,3.25,.85);
  haloAt(scene,halfRoom-.379,2.29,1.49,.54);
  haloAt(scene,-2.41,1.60,-.94,.94);
  for(const obj of [mahjong,bar,supper,roomDecor])batch(obj);
  bar.add(flicker,...feet);
  for(const face of tablePrints)mahjong.add(face);
  for(const [i,cup] of clinkingCups.entries()){
    batch(cup);batch(liquids[i]);cup.add(liquids[i]);
    // The static room shadow map would leave a second, stationary imprint.
    cup.traverse(o=>{if(o.isMesh)o.castShadow=false;});
    bar.add(cup);
  }
  const steamGeometry=new T.BufferGeometry(),steamN=68,steamPoints=[],steamSeeds=[];
  for(let i=0;i<steamN;i++){
    const a=random()*tau,r=.13*Math.sqrt(random());steamPoints.push(Math.cos(a)*r,.958,Math.sin(a)*r);steamSeeds.push(random(),random(),random());
  }
  steamGeometry.setAttribute('position',new T.Float32BufferAttribute(steamPoints,3));
  steamGeometry.setAttribute('seed',new T.Float32BufferAttribute(steamSeeds,3));
  steamGeometry.boundingSphere=new T.Sphere(V(0,1.25,0),.68);
  const steamMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},boil:{value:0},pixelScale:{value:790}},
    vertexShader:`attribute vec3 seed;uniform float clock,boil,pixelScale;varying float alpha,phase;void main(){
      float age=fract(clock*(.36+.12*seed.y)+seed.x);
      vec3 p=position;float angle=seed.z*6.283+clock*.58;
      p.x+=age*(.038*sin(angle+age*4.0)+.048*age);p.z+=age*.032*cos(angle+age*2.5);
      p.y+=age*(.24+.20*seed.z+.20*boil);vec4 view=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;gl_PointSize=clamp((.020+age*.116+.025*boil)*pixelScale/max(.1,-view.z),1.,145.);
      alpha=sin(age*3.14159)*(.079+.055*boil)*(.64+.32*seed.y);phase=angle;
    }`,
    fragmentShader:`varying float alpha,phase;void main(){vec2 q=(gl_PointCoord-.5)*2.;
      q.x+=.27*sin(q.y*3.+phase)*(.52+.48*cos(phase));float v=exp(-q.x*q.x*7.-q.y*q.y*2.6)*(1.-smoothstep(.31,1.,length(q)));
      if(v<.008)discard;gl_FragColor=vec4(.96,.88,.75,v*alpha);
    }`});
  const steam=new T.Points(steamGeometry,steamMaterial);steam.position.set(.125,0,-.012);steam.renderOrder=4;steam.raycast=()=>{};supper.add(steam);
  festiveMoves={age:{bar:20,supper:20},prints:tablePrints,flicker,flameAge,candlePool:supperCandle,cups:clinkingCups,liquids,feet,simmer,steam,lens:0,subject:null};
  updateFestiveHall(0,0);
  festiveHallBuilt={mahjong,snow:snowCorner,bar,supper};return festiveHallBuilt;
}
