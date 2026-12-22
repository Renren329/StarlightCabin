function makeAlpineExterior(){
  const outside=group(scene,wx,0,rear),view=tex.night;
  view.wrapS=T.MirroredRepeatWrapping;view.needsUpdate=true;
  // Distant peaks remain nearly fixed as the visitor moves. The meadow below
  // lives on a closer part of the projection, behind physical trees and snow.
  const world=new T.ShaderMaterial({uniforms:{landscape:{value:view}},side:T.DoubleSide,toneMapped:false,
    vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 coord;uniform sampler2D landscape;
      void main(){
        vec3 view=texture2D(landscape,vec2(coord.x,clamp(coord.y,.003,.997))).rgb;
        vec3 zenith=mix(vec3(.170,.182,.243),vec3(.072,.105,.167),smoothstep(1.,1.85,coord.y));
        gl_FragColor=vec4(mix(view,zenith,smoothstep(.96,1.11,coord.y)),1.);
        #include <colorspace_fragment>
      }`});
  const sky=new T.PlaneGeometry(1,1,100,38),p=sky.attributes.position,uv=sky.attributes.uv;
  for(let i=0;i<p.count;i++){
    const yaw=(uv.getX(i)-.5)*Math.PI*1.26,pitch=(uv.getY(i)-.48)*Math.PI*.89;
    const photoV=.50+(pitch-.142)/.72;
    const distant=24.5+5.8*T.MathUtils.smoothstep(photoV,.13,.57);
    const ring=distant*Math.cos(pitch);
    p.setXYZ(i,ring*Math.sin(yaw),1.54+distant*Math.sin(pitch),-ring*Math.cos(yaw));
    uv.setXY(i,.515+yaw/1.18,photoV);
  }
  sky.computeBoundingSphere();mesh(outside,sky,world);

  const relief=(x,d)=>.14-d*.129+.16*Math.sin(x*.67+d*.24)
    +.09*Math.sin(x*.31-d*.75)+.055*Math.cos(x*.87-d*.39);
  const nearFirs=[[-2.56,2.19,4.31,.105],[2.18,4.13,3.02,-.16],[-4.88,6.76,4.68,-.072]];
  const midFirs=[[-7.01,8.3,4.7],[-5.7,11.2,3.6],[-2.9,11.5,3.2],[-1.8,13.8,2.55],[3.25,10.7,3.39],[5.35,8.8,5.1],[7.4,11,4.4]];
  const treeShadows=[...nearFirs,...midFirs].map(([x,d,h])=>V(x,-d,h));
  const drift=tex['snow-drift'],grains=tex['snow-drift-normal'];
  for(const texture of [drift,grains]){texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.needsUpdate=true;}
  const snow=new T.ShaderMaterial({
    uniforms:{snow:{value:drift},grain:{value:grains},treeShadows:{value:treeShadows}},toneMapped:false,
    vertexShader:`varying vec3 n;varying vec3 ground;
      void main(){n=normal;ground=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;varying vec3 ground;uniform sampler2D snow;uniform sampler2D grain;
      uniform vec3 treeShadows[10];
      void main(){
        vec2 uv=ground.xz*.72;
        vec3 s=mix(vec3(.62),texture2D(snow,uv).rgb,.57);
        vec3 detail=texture2D(grain,uv).xyz*2.-1.;
        vec3 normal=normalize(n+vec3(detail.x,0.,detail.y)*.36);
        vec3 light=vec3(.198,.244,.343)+vec3(.15,.17,.21)*max(0.,dot(normal,normalize(vec3(-.62,.52,-.27))));
        float shade=0.;
        for(int i=0;i<10;i++){
          vec3 tree=treeShadows[i];vec2 offset=(ground.xz-tree.xy)/tree.z;
          shade=max(shade,.39*exp(-dot(offset,offset)*17.)+.12*exp(-dot(offset,offset)*5.));
        }
        light*=1.-shade;
        // Small alternating depressions catch the remaining side light in the field.
        float stepIndex=floor((-ground.z+.27)/.54),run=stepIndex*.54;
        vec2 foot=vec2(.32+.76*sin(run*.36)-run*.16+.075*cos(stepIndex*3.14159),-run);
        vec2 local=(ground.xz-foot)/vec2(.051,.095);
        float mark=exp(-dot(local,local)*1.3)*smoothstep(.8,2.1,run)*(1.-smoothstep(11.,14.4,run));
        light*=1.+mark*(-.19+.15*local.y);
        float windowSpill=exp(-ground.z*ground.z*.32-ground.x*ground.x*.69);
        light+=vec3(.14,.071,.024)*windowSpill;
        gl_FragColor=vec4(mix(s*light,vec3(.145,.183,.264),smoothstep(6.,25.,-ground.z)*.65),1.);
        #include <colorspace_fragment>
      }`
  });
  const terrain=new T.PlaneGeometry(1,1,96,64),ground=terrain.attributes.position;
  for(let i=0;i<ground.count;i++){
    const x=ground.getX(i)*51,d=.12+(.5+ground.getY(i))*22;
    ground.setXYZ(i,x,relief(x,d),-d);
  }
  terrain.computeVertexNormals();terrain.computeBoundingSphere();mesh(outside,terrain,snow);

  let seed=44259;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const leafP=[],leafUV=[],leafColors=[],leafIndex=[];
  function firSpray(x,y,z,angle,length,droop,tint,rise=0){
    const dx=Math.cos(angle),dz=Math.sin(angle),tilt=.20+random()*.52,flip=random()>.5?1:-1;
    const base=leafP.length/3,curl=(random()-.5)*.18;
    for(let row=0;row<3;row++)for(let col=0;col<5;col++){
      const u=col/4,v=row/2,offset=(v-.68)*length*.36;
      const across=offset*tilt*flip+Math.sin(u*Math.PI)*curl*length;
      leafP.push(x+dx*u*length+dz*across,y+offset*(1-.15*tilt)-droop*Math.sin(u*1.74)+u*rise+u*u*length*.055,z+dz*u*length-dx*across);
      leafUV.push(u,v);
      const variation=tint*(.77+.23*u);
      leafColors.push(variation*.71,variation*.78,variation*.91);
    }
    for(let row=0;row<2;row++)for(let col=0;col<4;col++){
      const a=base+row*5+col;leafIndex.push(a,a+1,a+6,a,a+6,a+5);
    }
  }
  const trunkMaterial=plain(0x344047,{map:tex.joinery,fog:false,toneMapped:false});
  for(const [x,d,h,lean] of nearFirs){
    const bottom=relief(x,d)-.09;
    const trunk=mesh(outside,new T.CylinderGeometry(.001,h*.029,h*.977,8),trunkMaterial,x+lean*.5,bottom+h*.487,-d);
    trunk.rotation.z=-lean/h;
    let spin=random()*6.28;
    for(let j=0;j<18;j++){
      const f=(j+random()*.32)/18,y=bottom+h*(.105+.89*f);
      const radius=h*(.325*(1-f)**.78+.023);
      const count=j<11?9:j<15?7:5;
      spin+=1.78+random()*.55;
      for(let k=0;k<count;k++){
        const a=spin+tau*(k+random()*.32)/count,len=radius*(.73+.38*random());
        firSpray(x+lean*f,y+(random()-.5)*.11,-d,a,len,len*(.13+.15*random()),.60+.24*random());
      }
    }
    for(let i=0;i<14;i++){
      const f=i/14,len=h*(.067-.047*f);
      firSpray(x+lean,bottom+h*(.927+.060*f),-d,2.4*i,len,len*.09,.71+.18*random(),h*(.017+.025*f));
    }
  }
  const foliage=new T.BufferGeometry();foliage.setAttribute('position',new T.Float32BufferAttribute(leafP,3));
  foliage.setAttribute('uv',new T.Float32BufferAttribute(leafUV,2));foliage.setAttribute('color',new T.Float32BufferAttribute(leafColors,3));
  foliage.setIndex(leafIndex);foliage.computeBoundingSphere();
  const bough=plain(0xffffff,{map:tex['snow-bough'],alphaTest:.28,side:T.DoubleSide,vertexColors:true,fog:false,toneMapped:false});
  mesh(outside,foliage,bough);
  const middle=plain(0x9eadbf,{map:tex['snow-fir'],alphaTest:.29,side:T.DoubleSide,fog:false,toneMapped:false});
  const copse=group(outside);
  for(const [x,d,h] of midFirs){
    const fir=plane(copse,x,relief(x,d)+h*.45,-d,h*(.53+random()*.10),h,middle);
    fir.rotation.y=(random()-.5)*.31;
    const pos=fir.geometry.attributes.position,uv=fir.geometry.attributes.uv;
    if(random()<.5)for(let i=0;i<pos.count;i++)uv.setX(i,1-uv.getX(i));
  }
  const stems=[];
  for(const [cx,cd,n] of [[-1.42,3.82,11],[.52,6.18,7],[2.11,2.24,8],[-2.85,7.39,16],[1.15,10.3,11],[-.34,3.07,5]]){
    for(let i=0;i<n;i++){
      const x=cx+(random()-.5)*.48,d=cd+(random()-.5)*.29,y=relief(x,d)-.023;
      const h=.052+.115*random(),lean=(random()-.28)*h*.63,w=.0045;
      stems.push(x-w,y,-d,x+w,y,-d,x+lean*.53,y+h*.68,-d+.018,
        x+lean*.53-w*.58,y+h*.65,-d+.018,x+lean*.53+w*.58,y+h*.65,-d+.018,x+lean,y+h,-d+.029);
    }
  }
  const grass=new T.BufferGeometry();grass.setAttribute('position',new T.Float32BufferAttribute(stems,3));
  mesh(outside,grass,plain(0x686455,{side:T.DoubleSide,fog:false,toneMapped:false}));
}

function dressWindowSash(){
  // A sloped reveal and a slim bed of exterior putty separate the glass from the indoor moulding.
  const rebate=standard(0x777266,{roughness:.92}),shadow=standard(0x41453c,{roughness:.94});
  for(let col=0;col<3;col++)for(let row=0;row<2;row++){
    const w=ww/3-.059,h=wh/2-.062,x=left+(col+.5)*ww/3,y=winBase+(row+.5)*wh/2+.011;
    for(const sign of [-1,1]){
      box(room,x+sign*w/2,y,rear+.071,.011,h,.018,shadow,.0025);
      const rail=box(room,x+sign*(w/2-.009),y,rear+.064,.017,h,.017,rebate,.0025);rail.rotation.y=sign*.34;
      box(room,x,y+sign*h/2,rear+.071,w,.010,.018,shadow,.0025);
      const foot=box(room,x,y+sign*(h/2-.008),rear+.064,w,.015,.016,rebate,.0025);foot.rotation.x=-sign*.34;
    }
  }
  const iron=standard(0x73624c,{metalness:.66,roughness:.46}),rubbed=standard(0xab916c,{metalness:.75,roughness:.39});
  const latch=group(room,wx+ww/6-.002,wy-.19,rear+.136);
  box(latch,0,0,0,.037,.139,.014,iron,.007);
  for(const sy of [-.053,.053]){
    ellipsoid(latch,0,sy,.009,.008,.008,.0037,rubbed);
    const slot=box(latch,0,sy,.013,.008,.0019,.0013,shadow);slot.rotation.z=sy>0?.61:-.22;
  }
  rod(latch,[0,.010,.007],[0,.010,.036],.0136,iron,.012,14);
  rod(latch,[0,.010,.036],[-.037,-.016,.046],.0105,iron,.010,12);
  rod(latch,[-.037,-.016,.046],[-.055,-.049,.054],.010,rubbed,.014,12);
  ellipsoid(latch,-.055,-.052,.054,.015,.020,.013,rubbed);
  const drift=new T.PlaneGeometry(1,1,42,8),position=drift.attributes.position,uv=drift.attributes.uv;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i),x=(u-.5)*(ww+.11);
    const bank=.013+.034*(.63+.37*Math.cos(x*2.71))*(.74+.26*Math.sin(x*8+.8));
    const cap=bank*Math.sin(Math.PI*v)**.61*Math.min(1,16*u,16*(1-u));
    position.setXYZ(i,wx+x,winBase+.003+cap,rear-.094-v*.25);
  }
  drift.computeVertexNormals();drift.computeBoundingSphere();
  mesh(scene,drift,plain(0xb8c5d2,{map:tex['snow-drift'],toneMapped:false,fog:false,side:T.DoubleSide}));
}
