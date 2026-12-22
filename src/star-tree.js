const tree=group(scene,tx,.052,tz);
let treeSeed=240612;
function treeRand(min=0,max=1){
  treeSeed=(Math.imul(1664525,treeSeed)+1013904223)>>>0;
  return min+(max-min)*treeSeed/4294967296;
}
const treeRadius=2.03;
const coneRadius=f=>treeRadius*Math.pow(Math.max(.003,1-f),.78);
const burstPhase={value:0},burstMix={value:0},burstClock={value:0},burstField={value:new T.Vector4(3.5,0,1,0)};
const galaxyUnits={value:new T.Vector2(2.74,7.24)};
const orbitRate=.133,burstEye=V();
const armShape={value:new T.Vector4()},armPlane={value:new T.Vector4()},armBend={value:0};
const rimRadius=.914,rimDrift=.052,rimPhase=.57;
const eyeFromTree=new T.Quaternion();
const armStart=.34,armPitch=7.42,armRoot=.75,armStretch=2.55;
// One disc in metres for both the particle shader and the paper meshes.
// The phase, pitch and basis stay identical through a drag or a pause.
function orbitFrame(field){
  const t=burstClock.value,aspect=field.x/galaxyUnits.value.x;
  const portrait=1-smooth(.55,1.30,aspect);
  const roll=.29+.47*portrait+.035*Math.sin(.089*t),sn=Math.sin(roll),cs=Math.cos(roll);
  const incline=.462+.024*Math.sin(.113*t-.65);
  const extent=Math.min(4.33,.793*field.x/Math.hypot(cs,incline*sn));
  const rise=Math.min(extent,1.97/Math.hypot(sn,incline*cs));
  // In the camera basis the front of the disc lies at -pi/2. Positive
  // spin should pull it to the right. Undo the basis turn before adding
  // the drag, preserving the initial phase and the slow natural drift.
  const turn=tree.rotation.y-orbitEntrySpin;
  const rotation=field.w+2*turn-orbitRate*t;
  armShape.value.set(extent,rise,2.63,rotation);
  armBend.value=.40+.21*portrait;
  armPlane.value.set(cs,sn,incline,2.63);
}
let burstRequested=false,burstLinear=0,orbitSpeed=1,unfoldClock=0,orbitEntrySpin=0;
function starBurstActive(){return burstRequested;}
function setStarBurst(open){
  if(open&&!burstRequested&&!burstLinear)orbitEntrySpin=spin;
  burstRequested=Boolean(open);
  if(reduceMotion)burstLinear=burstRequested?1:0;
  document.body.classList.toggle('returning-from-sky',!burstRequested&&burstLinear>0);
  return burstRequested;
}
// A replay or a direct link cuts to a different camera. Don't carry the
// old sky across the cut, even if the mountain is rendered in another scene.
function resetStarBurst(){
  burstRequested=false;
  burstMix.value=burstPhase.value=burstLinear=burstClock.value=unfoldClock=0;orbitSpeed=1;
  document.body.classList.remove('returning-from-sky','quiet-sky');
}
function updateStarBurst(t,dt){
  if(burstRequested&&!burstLinear){
    if(route.length||endLook||camera.view?.enabled||Math.abs(pose.y-roomPose.y)>.001)return;
    Object.assign(pose,roomPose);updateCamera();
  }
  const amount=dt/(burstRequested?3.46:2.68);
  burstLinear=clamp(burstLinear+(burstRequested?amount:-amount),0,1);
  if(!burstRequested&&!burstLinear&&document.body.classList.contains('returning-from-sky'))
    document.body.classList.remove('returning-from-sky');
  burstPhase.value=burstLinear;
  burstMix.value=burstLinear*burstLinear*(3-2*burstLinear);
  if(!burstLinear){burstClock.value=unfoldClock=0;orbitSpeed=1;return;}
  // A hovering pointer may pause the orbit, never the reveal itself.
  if(burstRequested)unfoldClock=Math.min(8,unfoldClock+dt*burstMix.value);
  if(burstRequested&&!reduceMotion&&!overlay&&!hold){
    // Slow the drift as a pointer approaches. A print stays put under the
    // cursor, then the orbit eases back into motion if the mouse is parked.
    const now=performance.now(),focused=hoverPhoto>=0&&now-activeSince<2400;
    const approaching=mouse&&burstLinear>.91&&mouse.y>65&&mouse.y<innerHeight-75;
    const speed=approaching ? .16+.84*smooth(180,970,now-mouse.t) : 1;
    // Once a hand takes control, stop the orbital clock, including in empty
    // space and brief tracking gaps. Turning changes only the shared spin.
    // The reveal and twinkling stars have independent clocks.
    const manual=handMode==='on'&&cameraHandAt!==null;
    // A hands-free pass takes about 1.45 seconds for the built-in album.
    const drift=handMode==='on'?speed*.205:speed;
    orbitSpeed=manual||focused ? 0 : lerp(orbitSpeed,drift,1-Math.exp(-dt*(drift<orbitSpeed?21:2.7)));
    burstClock.value+=dt*burstMix.value*orbitSpeed;
  }
  const dx=camera.position.x-tx,dz=camera.position.z-tz,dist=Math.hypot(dx,dz);
  const halfView=dist*Math.tan(T.MathUtils.degToRad(camera.fov*.5))*camera.aspect;
  const halfHeight=halfView/camera.aspect;
  galaxyUnits.value.set(halfHeight,Math.max(.5,dist));
  const bearing=Math.atan2(dx,dz)-tree.rotation.y;
  burstField.value.set(halfView,Math.sin(bearing),Math.cos(bearing),bearing);
}
// The fixed room view defines right and forward. The field remains in metres,
// in tree-local coordinates, even when the tree was turned before launch.
const burstGLSL=`
  uniform float burstPulse,orbitClock;uniform vec4 burstField;
  vec3 roomPoint(float x,float y,float z){
    return vec3(burstField.z*x+burstField.y*z,y,burstField.z*z-burstField.y*x);
  }`;
const positions=[],scatters=[],levels=[],starColors=[],diameters=[],energies=[];
const sparkPalette=[0x344f34,0x4d7051,0x84946c,0xb8b994,0xffb35d,0xffb251,0xffe7a7,0xfff7e7,0xb92132,0xee414c,0xff8273,0xd79c5b,0x027b57,0x23c796,0x70ffc5,0xcda974,0x21dea1].map(c=>new T.Color(c));
function pointOnTree(x,y,z,size,energy,tint){
  positions.push(x,y,z);scatters.push(treeRand(0,tau),treeRand(),treeRand());
  levels.push(clamp(y/height,0,1));diameters.push(size);energies.push(energy);
  const color=sparkPalette[tint];
  starColors.push(color.r,color.g,color.b);
}
function garlandAt(f){
  const theta=tau*(5.82*f+.076)+.24*Math.sin(f*13+.7);
  const festoon=Math.sin(theta*3.0+.8);
  const r=coneRadius(f)*(1.008+.043*festoon);
  return V(Math.sin(theta)*r,.28+f*(height-.40)-.123*(1-f)*festoon*festoon,Math.cos(theta)*r);
}

// Sample the lowest coils of the actual garland. The receiving materials
// keep their weave, wood grain and normals as the particles gather and turn.
const orbitHue=new T.Color(0xc5bdff);
const spillAnchors=[.038,.111,.199,.288].map(garlandAt);
const spillLights={value:spillAnchors.map(()=>new T.Vector4())};
for(const material of [boards,pile,binding,thread,paperSprigs,paperStars,paperCream,
  clothGold,clothIvory,holiday.ribbon,wrapping.tag,wrapping.linen,wrapping.tape,wrapping.wax]){
  const base=material.onBeforeCompile,prevKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>prevKey+'|garland-irradiance';
  material.onBeforeCompile=(shader,renderer)=>{
    base.call(material,shader,renderer);
    shader.uniforms.garlandLight=spillLights;shader.uniforms.albumLight=burstMix;
    shader.fragmentShader='uniform float albumLight;uniform vec4 garlandLight[4];\n'+shader.fragmentShader.replace(
      '#include <aomap_fragment>',`#include <aomap_fragment>
      vec3 treeOffset=cabinWorldPoint-vec3(${tx.toFixed(3)},0.,${tz.toFixed(3)});
      if(dot(treeOffset,treeOffset)<11.56+7.8*albumLight){
        vec3 receiverNormal=inverseTransformDirection(normal,viewMatrix);
        vec3 tungsten=vec3(0.);
        for(int i=0;i<4;i++){
          vec3 delta=garlandLight[i].xyz-cabinWorldPoint;
          float r2=dot(delta,delta);
          float incidence=max(0.,dot(receiverNormal,delta*inversesqrt(r2+.002)));
          float pool=garlandLight[i].w*incidence*pow(max(0.,1.-r2/9.),2.)/(.20+r2);
          vec3 tint=i==1 ? vec3(.83,.78,.38) : vec3(1.,.63,.29);
          vec3 sky=i==0 ? vec3(.23,.68,1.40) : i==2 ? vec3(1.28,.30,.57) : vec3(1.,.62,.26);
          tungsten+=pool*mix(tint,sky,albumLight);
        }
        reflectedLight.directDiffuse+=tungsten*diffuseColor.rgb*mix(.64,1.,contactVisibility);
      }`);
  };
}
function updateTreeSpill(p,time){
  const c=Math.cos(tree.rotation.y),s=Math.sin(tree.rotation.y);
  for(let i=0;i<spillAnchors.length;i++){
    const a=spillAnchors[i],arrival=.005+a.y/height*.40;
    const power=smooth(arrival,arrival+.12,p)*(.93+.07*Math.sin(time*1.27+i*2.4));
    const b=burstMix.value,orbit=burstClock.value*.19+tree.rotation.y+tau*i/4;
    const x=tx+lerp(c*a.x+s*a.z,2.25*Math.sin(orbit),b);
    const z=tz+lerp(-s*a.x+c*a.z,1.13+1.72*Math.cos(orbit),b);
    const y=lerp(tree.position.y+a.y,1.11+.30*Math.sin(orbit+.37),b);
    const flash=Math.exp(-28*(b-.42)**2)*1.37;
    spillLights.value[i].set(x,y,z,power*(.60+flash+b*(1.52+.38*Math.cos(orbit))));
  }
}

// All of the branches, ribbons and lanterns are discrete grains of light.
// Each carries its own destination. No mesh, bough sprite or trunk fills the gaps.
const treeBirth={value:0},treePixelScale={value:700},threadStage={value:0};
// A stream of gold starts on the rug only after the emerald crown has lit.
// Reuse one parametric helix for the tracer, particles and the paper launch points.
const goldAngle=f=>tau*4.49*f+.18*Math.sin(f*15)-.38;
const goldHeight=f=>.047+f*.928-.011*(1-f)*Math.cos(goldAngle(f)*2);
const goldRadius=f=>coneRadius(f)*(1.041+.044*Math.sin(1.62*goldAngle(f)));
function goldPhase(y,angle){
  let f=(y-.047)/.928;
  for(let step=0;step<3;step++)f+=wrap(angle-goldAngle(f))/(tau*4.49+2.7*Math.cos(15*f));
  return clamp(f,0,1);
}
function threadPoint(f){
  const a=goldAngle(f),r=goldRadius(f);
  return V(Math.sin(a)*r,goldHeight(f)*height,Math.cos(a)*r);
}
const spectralSeeds=[];
function lightGrain(x,y,z,size,power,tint,role=0,progress=treeRand()){
  pointOnTree(x,y,z,size,power,tint);
  spectralSeeds.push(role,treeRand(),treeRand(),progress);
}
const dust=(amount=1)=>(treeRand()+treeRand()+treeRand()-1.5)*amount;
function firLight(f,theta,r,diameter,power,tint,role=0,progress){
  lightGrain(Math.sin(theta)*r,height*f,Math.cos(theta)*r,diameter,power,tint,role,progress);
}
// Spiralling, pointed ellipses. A trace of negative space separates every tier.
for(let tier=0;tier<12;tier++){
  const h=.048+tier*.079,reach=coneRadius(h),whorls=8+Math.round((1-h)*8);
  for(let arm=0;arm<whorls;arm++){
    const base=tau*arm/whorls+tier*2.399963+treeRand(-.035,.035);
    const radius=reach*treeRand(.94,1.066),drop=treeRand(.072,.116),lift=treeRand(.009,.024),sway=treeRand(.23,.51);
    const level=h+treeRand(-.007,.007)+.008*Math.sin(3*base+tier);
    const branchTones=[12,13,14,16,13,16,13,16,5];
    for(let j=0;j<116+reach*30;j++){
      const u=Math.pow(treeRand(),.70),v=treeRand()<.24?dust(.19):dust(.058);
      const edge=u>.86,glow=edge&&treeRand()<.27;
      const r=radius*(.21+.80*u)+v*(.3+u);
      const f=level+drop*Math.pow(1-u,1.48)+lift*Math.pow(u,7.)+v*.098;
      const a=base+(1-u)*sway+v*(.42+.26*(1-u));
      const color=glow?(treeRand()<.43?6:5):branchTones[Math.floor(treeRand(0,9))];
      firLight(f,a,r,glow?treeRand(.020,.039):treeRand(.010,.024),glow?1.15:treeRand(.39,.98),color);
    }
  }
}
// One broad helix woven from three finer threads. A few wayward gold sparks
// float between windings and drift free of the outer contour.
for(let j=0;j<8900;j++){
  const f=(j+.5)/8900,coil=goldAngle(f);
  const w=treeRand(),flame=w>.927;
  const t=w<.64?dust(.005):w<.81?.034*Math.sin(coil*1.38)+dust(.009):dust(.093);
  const r=goldRadius(f)+t*.62;
  const h=goldHeight(f)+t*.21;
  firLight(h,coil,r,flame?treeRand(.018,.039):treeRand(.009,.019),flame?1.08:treeRand(.56,1.05),j%7===0?4:j%8?5:7,1,f);
}
for(let i=0;i<3800;i++){
  const f=treeRand(.02,.982),r=coneRadius(f)*treeRand(.68,1.24);
  firLight(f,treeRand(0,tau),r,treeRand(.010,.028),treeRand(.23,.76),i%5===0?5:i%4?14:16,2);
}
for(let i=0;i<1350;i++){
  const f=treeRand(.045,.963),r=coneRadius(f)*treeRand(.97,1.18);
  firLight(f,treeRand(0,tau),r,treeRand(.017,.061),treeRand(.62,1.15),i%8===0?9:i%5?5:7,3);
}
// Floating rings of reflected light around the base.
for(let i=0;i<2200;i++){
  const theta=treeRand(0,tau),k=i%3,r=1.73+.21*k+.094*Math.sin(theta*3.+k)+dust(.105);
  firLight(.005+.014*k+dust(.009),theta,r,treeRand(.010,.029),treeRand(.28,.82),k===0?14:5,4);
}
// The same seeds remain attached to the moving grains and their final stars.
// An interrupted flight can reverse along the same path in view space.
const count=diameters.length;
// During flight each original light sheds more fine grains. All grains
// share its home vertex. There is no extra geometry or second draw pass.
const starGeometry=new T.InstancedBufferGeometry();
starGeometry.instanceCount=1;
starGeometry.setAttribute('flake',new T.InstancedBufferAttribute(new Float32Array([0,1,2,3]),1));
for(const [name,array,dimension] of [['position',positions,3],['scatter',scatters,3],['level',levels,1],['color',starColors,3],['diameter',diameters,1],['energy',energies,1],['grain',spectralSeeds,4]])
  starGeometry.setAttribute(name,new T.Float32BufferAttribute(array,dimension));
spectralSeeds.length=0;
// A single point of light leaves the floor. The materializing grains and the
// guiding comet use the same spiral, so there is no horizontal clipping plane.
const risingPathGLSL=`
 vec3 risingPath(float f){
   float u=clamp(f,0.,1.),a=u*26.766-.73;
   float h=smoothstep(0.,.16,u)*.052+.948*u;
   float r=(2.075*pow(max(.0001,1.-h),.78)+.09)*(1.-smoothstep(.84,1.,u));
   float uncoil=smoothstep(.0,.118,u);
   return vec3(sin(a)*r*uncoil,.057+5.722*h,cos(a)*r*uncoil+.38*(1.-uncoil));
 }`;
const fallingStar={value:0};
const motes=new T.ShaderMaterial({
 uniforms:{time:{value:0},progress:treeBirth,threadStage,pixels:treePixelScale,burstPulse:burstMix,orbitClock:burstClock,burstField,galaxyUnits,burstPhase,armShape,armPlane,armBend},
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
 vertexShader:`
 attribute float flake;attribute vec3 scatter;attribute vec4 grain;attribute float level,diameter,energy;
 uniform vec4 armShape,armPlane; uniform float armBend;uniform float time,progress,pixels,threadStage,burstPhase;uniform vec2 galaxyUnits;varying vec3 shade;varying float luminosity;${burstGLSL}
 ${risingPathGLSL}
 void main(){
   float gold=step(.5,grain.x)*(1.-step(1.5,grain.x));
   float theta=atan(position.x,position.z);
   // Each point waits for the nearest pass in azimuth, plus a small local lag.
   float tier=max(.018,(level-.046)/.948);
   float closest=tier+(fract((theta+.73-26.766*tier)/6.283185+.5)-.5)*.23474;
   float pass=clamp(closest,.0,1.);
   float timing=.061*(scatter.y+grain.y-.83)+.029*grain.z;
   float head=progress*1.29;
   float birth=mix(head-clamp(pass+timing,.0,1.02),threadStage-grain.w,gold);
   float visible=smoothstep(.0,mix(.097,.016,gold),birth);
   visible*=mix(.59+.41*smoothstep(.058,.168,birth),1.,gold);
   visible*=1.-.27*smoothstep(.72,1.,level);
   // Unlit sparks and the extra three layers before shedding have no
   // contribution. Clip them before the transforms and point rasterization.
   if(visible<=0.){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;luminosity=0.;shade=vec3(0.);return;
   }
   float departure=.078+.078*grain.y+.117*(1.-level);
   float u=clamp((burstPhase-departure)/(.78+.10*grain.z-departure),0.,1.);
   if(flake>.5&&u<=.19){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;luminosity=0.;shade=vec3(0.);return;
   }
   // Once a grain is on its arm it no longer uses its moving tree position.
   vec3 p=vec3(0.);
   if(u<1.){
     float settle=smoothstep(.0,mix(.213+.047*scatter.z,.048,gold),birth);
     float wave=1.-settle;
     float a=theta;
     float radius=length(position.xz);
     float motion=time*.31+level*10.;
     float ember=step(1.5,grain.x)*(1.-step(3.5,grain.x));
     a+=.014*sin(motion)*(1.-gold)+.018*ember*sin(time*.74+scatter.x);
     p=vec3(sin(a)*radius,position.y,cos(a)*radius);
     if(wave>.0001&&gold<.5){
        vec3 source=risingPath(pass);
        float curl=sin(settle*3.14159);
        float w=theta+settle*3.71+scatter.x;
        source.y+=.30*(grain.z-.5);
        p=mix(source,p,settle)+curl*vec3(cos(w)*(.10+.42*grain.y),.27+.51*(scatter.y+grain.z-1.),sin(w)*.39);
        p.y=max(.012,p.y);
     }
     p+=vec3(sin(time*.45+scatter.x),cos(time*.64+scatter.y*25.),sin(time*.36+scatter.x))*mix(.011,.097,ember)*settle*(1.-gold*.89);
   }
   // A short radial impulse gives way to angular momentum.
   float spread=smoothstep(0.,1.,u);
   float spray=sin(3.14159*spread),arc=0.,pearl=step(.990,scatter.z);
   float front=1.;vec3 sky=vec3(1.);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   if(burstPulse>0.){
     float pull=smoothstep(0.,.042,burstPulse)*(1.-smoothstep(.042,.16,burstPulse));
     vec3 center=vec3(0.,2.59,0.);
     vec3 start=mix(p,center,.135*pull);
     float cs=armPlane.x,sn=armPlane.y,incline=armPlane.z;
     float extent=armShape.x;
     // Two logarithmic arms with secondary filaments, a thick bulge and
     // scattered outliers. Everything comes from the original fir seeds.
     vec3 salt=fract(scatter*vec3(.159154943,1.,1.)+flake*vec3(.618034,.29427,.73311));
     vec2 seed=fract(grain.yz+flake*vec2(.403691,.85734));
     float q=salt.x;
     float r=.016+.97*pow(salt.y,.76);
     float bulge=1.-step(.105,seed.x);
     r=mix(r,.32*pow(salt.y,1.34),bulge);
     float inner=1.-smoothstep(.045,.40,r);
     float diffuse=step(.83,seed.x);
     float arm=step(.5,q);
     float lane=fract(q*2.);
     float filament=step(.72,lane);
     float width=.16+.24*inner+.081*r;
     float phase=${armStart}+${armPitch}*log(${armRoot}+${armStretch}*r)+3.141593*arm;
     float ripple=sin(29.*r+2.9*arm)+.54*sin(68.*r+phase);
     float branch=filament*(.37+.70*r+.22*sin(16.*r));
     float a0=phase+branch+.058*ripple;
     a0+=width*(seed.y+salt.z+fract(lane*3.71)-1.5)*2.;
     a0=mix(a0,6.283185*q,clamp(bulge+diffuse,0.,1.));
     // Match the clockwise screen-space passage of the photographs.
     float rot=armShape.w;
     float sweep=1.-smoothstep(.16,1.,u);
     float az=a0+rot+sweep*(2.12+.98*r);
     float thickness=(.036+.032*inner+.16*diffuse)*mix(.13,1.,smoothstep(.01,.23,r));
     float h=(seed.y+fract(9.17*lane)+fract(13.07*salt.z)-1.5)*thickness;
     float dr=r+(.008*ripple+.017*sin(47.*r+q*3.14))*smoothstep(.01,.22,r);
     // A ribbon of stardust carries the outermost photographs.
     float outer=step(.848,seed.x);
     float ribbon=${rimRadius}+${rimDrift}*sin(2.*a0+${rimPhase});
     dr=mix(dr,ribbon+.032*(seed.y+salt.z-1.),outer);
     h=mix(h,h*.23,outer);
     az+=armBend*cos(az);
     float dx=dr*cos(az),dz=dr*sin(az);
     float dy=dz*incline*(1.-.55*bulge*inner)+h;
     // A pitched, two-armed disc in the room. The nearest arc dips towards
     // the rug, the far one rises towards the high window. Perspective and
     // occlusion come from exactly the same camera as the wooden interior.
     float rise=armShape.y;
     vec3 star=roomPoint(extent*(cs*dx-sn*dy),
                         armPlane.w+rise*(sn*dx+cs*dy),-armShape.z*dz+.34*h);
     vec3 world=star;
     if(u<1.){
       float kick=smoothstep(0.,.32,u);
       float settleArm=smoothstep(.14,.99,u);
       float tangent=theta+q*2.35+1.94*u;
       vec3 impulse=roomPoint(cos(tangent)*(.6+1.92*salt.z),
                              sin(tangent)*(.47+1.09*grain.y),.18+1.52*grain.z);
       vec3 flight=start+impulse*kick;
       flight.y=clamp(flight.y,.115,5.81);
       world=mix(flight,star,settleArm);
     }
     mv=modelViewMatrix*vec4(world,1.);
     float cold=.5+.5*sin(16.2*r+2.6*arm+.72*ripple+2.1*lane);
     sky=mix(vec3(.036,.36,1.),vec3(1.,.19,.354),cold);
     sky=mix(sky,vec3(1.,.68,.31),.95*inner);
     sky=mix(sky,vec3(1.,.96,.92),.062+.42*pearl+.17*bulge);
     arc=(1.-diffuse)*(.62+.38*sin(51.*r+arm+8.*grain.y));
     float falloff=1.-.75*smoothstep(.74,1.04,r);
     float luster=(.39+.60*arc+.85*pearl)*(1.-.54*diffuse)*falloff;
     luster=mix(luster,.51+.29*pearl+1.20*smoothstep(-.20,.94,-dz),outer);
     sky=mix(sky,vec3(1.,.62,.275),.53*outer*smoothstep(.00,.70,-dz));
     luster*=1.-.31*smoothstep(.04,.81,dz);
     float resolution=clamp(pixels*extent/galaxyUnits.y/930.,.34,2.12);
     resolution*=mix(.56,1.,smoothstep(.035,.26,r));
     front=mix(1.,luster*resolution,smoothstep(.23,.94,u));
     if(flake>.5)front*=.85*smoothstep(.19,.68,u);
     // One layer spreads its energy over a wider point to give the star
     // clouds a soft luminous edge without blurring the individual stars.
     if(flake>2.5)front*=.178;
   }
   gl_Position=projectionMatrix*mv;
   float pulse=.47+.56*pow(.5+.5*sin(time*(1.10+scatter.z)+scatter.x+level*11.),2.);
   float lit=birth-mix(.109,.020,gold);
   float flare=exp(-mix(225.,1750.,gold)*lit*lit)*mix(.59,1.,gold);
   float size=mix(diameter*(1.+.16*pulse),.009+.009*scatter.y+.020*pearl+.005*arc,spread);
   float reach=clamp((1.1+.25*spray+.43*flare)*pixels/max(.49,-mv.z)*size,1.55,32.);
   float dpi=clamp(sqrt(pixels*galaxyUnits.x/galaxyUnits.y/690.),.81,1.72);
   float depthSize=(1.62+.93*scatter.z+.96*grain.z*grain.z+2.88*pearl+.43*arc)*dpi;
   if(flake>.5)depthSize*=flake>2.5?3.65:.91;
   depthSize*=clamp(galaxyUnits.y/max(.4,-mv.z),.68,1.50);
   gl_PointSize=mix(reach,depthSize,spread);
   luminosity=visible*energy*(pulse+.53*flare)*front*
     mix((.84-.17*level)*(1.-.25*gold*level),.69+.18*arc+.26*pearl,spread)*(1.-.07*spray);

   // A narrow band runs from the top star to the carpet ahead of the
   // launch. The same band follows the returning prints in reverse.
   float waveFront=burstPhase*6.32+level-.999;
   float waveLight=exp(-24.*waveFront*waveFront)*smoothstep(.0,.039,burstPhase);
   luminosity*=1.+waveLight*.96;
   gl_PointSize+=waveLight*1.49;
   shade=mix(color*mix(vec3(.97,.93,.78),vec3(1.,.79,.28),gold),sky,spread);
   shade=mix(shade,vec3(1.,.75,.32),.62*waveLight);
 }`,
 fragmentShader:`
 varying vec3 shade;varying float luminosity;
 void main(){vec2 offset=(gl_PointCoord-.5)*2.;float r2=dot(offset,offset);if(r2>1.)discard;
  float core=exp(-r2*10.),halo=.34*exp(-r2*3.5);
  gl_FragColor=vec4(shade*(.92+.51*core),min(1.,luminosity*(core+halo)));
  #include <colorspace_fragment>
 }`
});
const starlitFir=new T.Points(starGeometry,motes);starlitFir.frustumCulled=false;tree.add(starlitFir);
const wakeG=new T.BufferGeometry(),wakeAttrib=[];
for(let i=0;i<2600;i++)wakeAttrib.push((i+.5)/2600,treeRand(),treeRand(),treeRand());
wakeG.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(2600*3),3));
wakeG.setAttribute('jewel',new T.Float32BufferAttribute(wakeAttrib,4));
const wakeM=new T.ShaderMaterial({
  uniforms:{pixels:treePixelScale,progress:treeBirth,threadStage,fallingStar},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec4 jewel;uniform float progress,threadStage,pixels,fallingStar;
  varying vec3 shade;varying float light;
  ${risingPathGLSL}
  void main(){
    float k=jewel.x,second=step(.52,k),b=mix(k/.52,(k-.52)/.48,second);
    float head=progress*1.29;
    float offset=.014*b+.225*b*b;
    float u=head-offset;
    float glitter=fract(jewel.y*23.471);
    vec3 tracer=risingPath(u);
    float axis=jewel.w*6.283185+u*36.;
    float scatter=.033+.29*b*b;
    vec3 delta=vec3(cos(axis),jewel.z-.5,sin(axis))*scatter*glitter;
    tracer+=delta;
    float live=smoothstep(0.,.035,u)*(1.-smoothstep(1.,1.10,u));
    float tail=fallingStar-.35*b*b;
    float v=max(0.,threadStage-.086*b*b);
    float phi=28.21150*v+.18*sin(v*15.)-.38;
    float bRad=2.03*pow(max(.003,1.-v),.78)*(1.041+.044*sin(1.62*phi));
    float bHeight=.047+v*.928-.011*(1.-v)*cos(phi*2.);
    vec3 comet=vec3(bRad*sin(phi),bHeight*5.76,bRad*cos(phi));
    float a=clamp(tail,0.,1.);
    float q=a*a*(3.-2.*a);
    vec3 fall=mix(vec3(0.,5.78,0.),vec3(${threadPoint(0).toArray().map(v=>v.toFixed(6)).join(',')}),q);
    fall+=vec3(1.57*sin(4.23*a+.39),.0,.93)*sin(3.14159*a);
    float descend=1.-step(.0001,v);
    float glow=mix(1.-smoothstep(.995,1.063,v),smoothstep(0.,.077,tail),descend);
    comet=mix(comet,fall,descend)+delta*.82;
    vec3 location=mix(tracer,comet,second);
    vec4 m=modelViewMatrix*vec4(location,1.);
    gl_Position=projectionMatrix*m;
    float size=.006+.023*jewel.z;
    gl_PointSize=clamp(size*pixels/max(.5,-m.z)*(1.35-.48*b),1.45,28.);
    shade=mix(mix(vec3(.12,.89,.68),vec3(1.,.94,.57),jewel.w),vec3(1.,.62,.18),second);
    light=mix(live,glow,second)*(.88-.68*b)*(.40+.49*jewel.y);
  }`,
  fragmentShader:`varying vec3 shade;varying float light;
  void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
    gl_FragColor=vec4(shade,light*(exp(-7.*r*r)+.14*exp(-2.1*r*r)));
  }`
});
const birthWake=new T.Points(wakeG,wakeM);birthWake.frustumCulled=false;birthWake.renderOrder=4;tree.add(birthWake);
// A highlight following the same curve as the individual gold beads.
// Project its width along the curve normal to keep the wire fine on phones.
const festiveFilament=(()=>{
  const N=1450,geo=new T.BufferGeometry(),data=[],side=[],phase=[],indices=[];
  for(let i=0;i<=N;i++){
    const f=i/N,p=threadPoint(f),t=threadPoint(Math.min(1,f+.0005)).sub(threadPoint(Math.max(0,f-.0005))).normalize();
    for(const k of [-1,1]){data.push(p.x,p.y,p.z);side.push(t.x,t.y,t.z,k);phase.push(f);}
    const j=2*i;
    if(i<N)indices.push(j,j+1,j+2,j+2,j+1,j+3);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(data,3));
  geo.setAttribute('along',new T.Float32BufferAttribute(side,4));
  geo.setAttribute('phase',new T.Float32BufferAttribute(phase,1));geo.setIndex(indices);
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{threadStage,burstPulse:burstMix,pixels:treePixelScale},
    vertexShader:`attribute vec4 along;attribute float phase;
    uniform float threadStage,burstPulse,pixels;
    varying float across,light,heat;
    void main(){
      vec4 m=modelViewMatrix*vec4(position,1.);
      vec2 tang=(modelViewMatrix*vec4(along.xyz,0.)).xy;
      vec2 perp=normalize(vec2(tang.y,-tang.x)+vec2(.00001));
      across=along.w;
      float lag=threadStage-phase;
      heat=exp(-23.*abs(lag));
      light=(.27+.67*heat)*smoothstep(.0,.012,lag)*(1.-smoothstep(.012,.22,burstPulse));
      light*=.75+.25*sin(phase*41.14);
      m.xy+=perp*across*(.009+.022*heat+3.1*abs(m.z)/max(80.,pixels));
      gl_Position=projectionMatrix*m;
    }`,
    fragmentShader:`varying float across,light,heat;
    void main(){
      float x=across*across;
      gl_FragColor=vec4(1.,.77+.17*heat,.35+.36*heat,light*(exp(-18.*x)+.29*exp(-4.*x)));
    }`
  });
  const ribbon=mesh(tree,geo,mat);ribbon.renderOrder=4;return ribbon;
})();
const glintMap=canvasTexture(128,128,(c,w,h)=>{
  c.translate(w/2,h/2);const g=c.createRadialGradient(0,0,0,0,0,w/2);
  for(const [s,a] of [[0,1],[.07,.97],[.20,.39],[.44,.12],[1,0]])g.addColorStop(s,'rgba(255,242,217,'+a+')');
  c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);
  for(let i=0;i<4;i++){
    const len=i%2?29:58;c.fillStyle=i%2?'rgba(255,245,223,.52)':'rgba(255,251,239,.93)';
    c.beginPath();c.moveTo(-len,0);c.quadraticCurveTo(-4,-1,-1,-4);c.lineTo(0,-6);c.lineTo(3,-1.3);c.lineTo(len,0);c.lineTo(3,1.3);c.lineTo(0,6);c.lineTo(-2,2);c.closePath();c.fill();c.rotate(Math.PI/4);
  }
});
// All tiny starbursts are rendered in one draw call.
const glintG=new T.BufferGeometry(),glintP=[],glintStyle=[];
for(let i=0;i<154;i++){
  const n=Math.floor(treeRand(0,count));glintP.push(...positions.slice(n*3,n*3+3));
  glintStyle.push(treeRand(.087,.219),treeRand(0,tau),treeRand(-.50,.50));
}
glintG.setAttribute('position',new T.Float32BufferAttribute(glintP,3));
glintG.setAttribute('style',new T.Float32BufferAttribute(glintStyle,3));
const glintMat=new T.ShaderMaterial({
 uniforms:{clock:{value:0},progress:{value:0},pixels:{value:600},art:{value:glintMap},burstPulse:burstMix,orbitClock:burstClock,burstField,armShape},
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`attribute vec3 style;uniform vec4 armShape;uniform float clock,progress,pixels;varying float intensity,turn;${burstGLSL}
 void main(){float on=smoothstep(0.,.16,progress*1.29-.13-position.y/${height.toFixed(2)});
 float pulse=.40+.6*pow(.5+.5*sin(clock*1.37+style.y),3.);
 float az=style.y-armShape.w;
 vec4 m=modelViewMatrix*vec4(position,1.);
 float life=smoothstep(.07,.90,burstPulse);
 float r=.67+.33*fract(style.y*13.6);
 vec3 anchor=roomPoint(min(4.36,burstField.x*.84)*sin(az)*r,
     .48+4.46*fract(style.z*11.13)+.17*sin(az*3.),2.02*cos(az));
 m.xyz=mix(m.xyz,(modelViewMatrix*vec4(anchor,1.)).xyz,life);
 gl_Position=projectionMatrix*m;
 gl_PointSize=clamp(style.x*pixels/max(.4,-m.z)*pulse,1.,61.);
 intensity=on*pulse*mix(1.,.23+.37*step(.173,style.x),life);turn=style.z;}`,
 fragmentShader:`uniform sampler2D art;varying float intensity,turn;void main(){
 vec2 p=gl_PointCoord-.5;vec2 uv=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*p+.5;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))discard;
 float a=texture2D(art,uv).a;gl_FragColor=vec4(1.,.84,.61,a*intensity);}`
});
const shimmer=new T.Points(glintG,glintMat);shimmer.frustumCulled=false;tree.add(shimmer);
// The crown is a folded pentagram traced by pin lights. Separate front and
// back ridges keep the star legible as the visitor walks around the tree.
const crownCoords=[],crownColors=[],crownSizes=[];
const crownWarm=[0xfff6cd,0xffcc83,0xffba63,0xffedd2].map(hex=>new T.Color(hex));
function crownGrain(point,size,tone){
  crownCoords.push(point.x,point.y,point.z);crownSizes.push(size);
  crownColors.push(tone.r,tone.g,tone.b);
}
const outline=[];
for(let i=0;i<10;i++){
  const angle=i*Math.PI/5+Math.PI/2,r=i%2?.097:.253;
  outline.push(V(Math.cos(angle)*r,Math.sin(angle)*r,0));
}
for(let i=0;i<10;i++){
  const a=outline[i],b=outline[(i+1)%10];
  for(const [end,start,n,shade] of [[a,b,26,0],[a,V(0,0,.103),18,1],[a,V(0,0,-.091),14,2]]){
    for(let j=0;j<n;j++)
      crownGrain(start.clone().lerp(end,(j+treeRand(0,.45))/n),treeRand(.005,.011),crownWarm[shade]);
  }
  for(let j=0;j<13;j++){
    const from=a.clone().lerp(b,treeRand()),f=Math.sqrt(treeRand());
    crownGrain(V(0,0,.103).lerp(from,f),treeRand(.005,.013),crownWarm[j%4]);
  }
}
const crownG=new T.BufferGeometry();
for(const [key,array,size] of [['position',crownCoords,3],['color',crownColors,3],['diameter',crownSizes,1]])
  crownG.setAttribute(key,new T.Float32BufferAttribute(array,size));
const crownSpark=new T.ShaderMaterial({
  uniforms:{pixels:treePixelScale},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute float diameter;uniform float pixels;varying vec3 shade;
    void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
      gl_PointSize=clamp(diameter*pixels/max(.3,-m.z),1.,12.);shade=color;}`,
  fragmentShader:`varying vec3 shade;
    void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
      gl_FragColor=vec4(shade,.93*exp(-2.0*r*r));
      #include <colorspace_fragment>
    }`
});
const crownMat=new T.SpriteMaterial({map:glintMap,color:0xffdeaa,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
const crown=new T.Sprite(crownMat);tree.add(crown);
const crownCore=new T.Points(crownG,crownSpark);tree.add(crownCore);
function crownPath(progress){
  const f=clamp(progress*1.29,0,1),angle=f*26.766-.73;
  const h=.052*smooth(0,.16,f)+.948*f;
  const r=(2.075*Math.pow(Math.max(.0001,1-h),.78)+.09)*(1-smooth(.84,1,f)),uncoil=smooth(0,.118,f);
  return V(r*Math.sin(angle)*uncoil,.057+h*5.722,r*Math.cos(angle)*uncoil+.38*(1-uncoil));
}
const goldTip=crown.clone();goldTip.material=crownMat.clone();goldTip.renderOrder=6;tree.add(goldTip);
const trailCount=55,trailCoords=new Float32Array(trailCount*3),trailAlpha=new Float32Array(trailCount);
const trailG=new T.BufferGeometry();trailG.setAttribute('position',new T.BufferAttribute(trailCoords,3));trailG.setAttribute('strength',new T.BufferAttribute(trailAlpha,1));
const trailMat=new T.ShaderMaterial({uniforms:{pixels:{value:600}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:`attribute float strength;uniform float pixels;varying float a;void main(){a=strength;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp((.008+.023*strength)*pixels/max(.3,-p.z),1.,14.);}`,
 fragmentShader:`varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.81,.51,a*exp(-5.*r*r));}`});
const crownTrail=new T.Points(trailG,trailMat);crownTrail.frustumCulled=false;tree.add(crownTrail);
// Reflections are projected into the actual floor from the current eye position. The opaque wool rug covers them.
const reflectedG=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
reflectedG.index=quad.index;reflectedG.setAttribute('position',quad.attributes.position);reflectedG.setAttribute('uv',quad.attributes.uv);
const reflectPos=[],reflectStyle=[];
for(let i=0;i<360;i++){
  const n=Math.floor(treeRand(0,count));reflectPos.push(...positions.slice(n*3,n*3+3));
  reflectStyle.push(treeRand(.015,.057),treeRand(.055,.23),treeRand(0,tau));
}
reflectedG.setAttribute('anchor',new T.InstancedBufferAttribute(new Float32Array(reflectPos),3));
reflectedG.setAttribute('style',new T.InstancedBufferAttribute(new Float32Array(reflectStyle),3));reflectedG.instanceCount=reflectPos.length/3;
for(const data of [positions,scatters,levels,starColors,diameters,energies])data.length=0;
const reflectedM=new T.ShaderMaterial({uniforms:{fading:{value:1},clock:{value:0},progress:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
 vertexShader:`attribute vec3 anchor,style;uniform float clock,progress,fading;varying vec2 v;varying float a;
 void main(){
  vec3 mirror=(modelMatrix*vec4(anchor,1.)).xyz;mirror.y=.018-mirror.y;
  float fraction=(cameraPosition.y-.009)/max(.1,cameraPosition.y-mirror.y);
  vec3 meet=mix(cameraPosition,mirror,fraction);vec2 along=normalize(meet.xz-cameraPosition.xz+vec2(.0001));vec2 across=vec2(-along.y,along.x);
  meet.xz+=across*position.x*style.x+along*position.y*style.y;meet.y=.009;
  gl_Position=projectionMatrix*viewMatrix*vec4(meet,1.);v=uv-.5;
  a=fading*smoothstep(0.,.2,progress*1.28-anchor.y/${height.toFixed(2)})*(.12+.12*pow(.5+.5*sin(clock*.78+style.z),2.));}`,
 fragmentShader:`varying vec2 v;varying float a;void main(){float b=exp(-18.*dot(v,v));gl_FragColor=vec4(1.,.69,.35,a*b);}`});
const reflectedStars=new T.Mesh(reflectedG,reflectedM);reflectedStars.frustumCulled=false;tree.add(reflectedStars);

// Short camera-facing star trails appear only while the two arrangements
// cross. They start at real grains in the tree and reverse along the same path.
const flightTrailsG=new T.InstancedBufferGeometry();
flightTrailsG.index=quad.index;flightTrailsG.setAttribute('position',quad.attributes.position);flightTrailsG.setAttribute('uv',quad.attributes.uv);
const trailSeeds=[],trailStarts=[],grainPosition=starGeometry.attributes.position;
for(let i=0;i<288;i++){
  const origin=Math.floor(treeRand(0,grainPosition.count));
  trailStarts.push(grainPosition.getX(origin),grainPosition.getY(origin),grainPosition.getZ(origin));
  trailSeeds.push(treeRand(0,tau),treeRand(),treeRand(),treeRand());
}
flightTrailsG.setAttribute('start',new T.InstancedBufferAttribute(new Float32Array(trailStarts),3));
flightTrailsG.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(trailSeeds),4));flightTrailsG.instanceCount=288;
const flightTrailsM=new T.ShaderMaterial({uniforms:{burstPulse:burstMix,orbitClock:burstClock,burstField},
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  vertexShader:`attribute vec4 seed;attribute vec3 start;varying vec2 trailUV;varying float brightness,warm;${burstGLSL}
  void main(){
    float u=clamp((burstPulse-.07-.19*seed.z)/(.45+.28*seed.w),0.,1.);
    float ease=u*u*(3.-2.*u);
    vec4 eye=modelViewMatrix*vec4(start,1.);
    vec2 outwards=normalize(eye.xy+.40*vec2(cos(seed.x),sin(seed.x)));
    vec3 dest=roomPoint(outwards.x*min(4.1,burstField.x*.86),
                        2.65+outwards.y*(1.19+1.12*seed.y),.31+2.64*seed.w);
    vec3 destination=(modelViewMatrix*vec4(dest,1.)).xyz;
    vec3 tangent=destination-eye.xyz;
    eye.xyz=mix(eye.xyz,destination,ease);
    vec2 along=normalize(tangent.xy+vec2(.0001)),across=vec2(-along.y,along.x);
    float arc=sin(3.14159*u),len=(.064+.54*seed.w*seed.w)*arc*arc;
    eye.xy+=along*(uv.x-1.)*len+across*position.y*(.019+.024*seed.z)*(.34+.66*uv.x);
    gl_Position=projectionMatrix*eye;trailUV=uv;warm=seed.z;
    brightness=smoothstep(0.,.09,u)*(1.-smoothstep(.48,1.,u))*(.15+.30*seed.w);
  }`,
  fragmentShader:`varying vec2 trailUV;varying float brightness,warm;
    void main(){float thread=exp(-16.*pow(abs(trailUV.y-.5),2.));
      float light=brightness*thread*pow(trailUV.x,1.69)*(.75+.25*cos(39.*trailUV.x));
      vec3 hue=mix(vec3(.51,.91,.90),vec3(1.,.71,.34),smoothstep(.12,.67,warm));
      gl_FragColor=vec4(mix(hue,vec3(1.,.96,.78),.28*trailUV.x),light);}`
});
const flightTrails=mesh(tree,flightTrailsG,flightTrailsM);
flightTrails.frustumCulled=false;flightTrails.visible=false;

const duskM=makeRoomExposure(burstMix);
const cabinDusk=mesh(scene,quad,duskM);cabinDusk.frustumCulled=false;cabinDusk.renderOrder=6;
tree.renderOrder=10;
const galleryHaze=new T.Sprite(new T.SpriteMaterial({map:radialMap,color:0x061720,transparent:true,depthWrite:false,toneMapped:false}));
galleryHaze.scale.set(10.5,13.3,1);galleryHaze.renderOrder=-5;tree.add(galleryHaze);
starlitFir.renderOrder=3;shimmer.renderOrder=4;crown.renderOrder=5;crownCore.renderOrder=6;
flightTrails.renderOrder=3;

const cardGroups=[],hitCards=[],sheetBatches=[];
const treePhotoIds=[],cloudPhotoIds=[],rimOrder=[],treeSlots=new Map();
function starBurstPhotoIds(){return cloudPhotoIds;}
const invisible=new T.MeshBasicMaterial({side:T.DoubleSide,visible:false});
const pickFace=new T.MeshBasicMaterial({side:T.FrontSide,visible:false});
const sheetPlane=new T.PlaneGeometry(1,1);
const printCenter=V(),printLeft=V(),printRight=V(),printTop=V(),printBottom=V();
function printMeasure(a,b){return Math.max(8,Math.hypot((a.x-b.x)*innerWidth*.5,(a.y-b.y)*innerHeight*.5));}
const hiddenSheetMatrix=new T.Matrix4().makeScale(0,0,0);
const aimedPaper=mesh(tree,sheetPlane,plain(0xffda92,{side:T.DoubleSide,toneMapped:false}));
aimedPaper.visible=false;aimedPaper.material.transparent=true;
let photoGroup=0,atlasGeneration=0;
const groupSize=6; // Legacy editor argument; all current tree entries stay mounted together.
const paperStocks=[
  {edge:'#e4d3b8',ink:'#514234',mat:'#9e8d76'},
  {edge:'#ddc7a7',ink:'#59452d',mat:'#9b8971'},
  {edge:'#e0d1b6',ink:'#554a39',mat:'#a19780'},
  {edge:'#cdbb99',ink:'#50452f',mat:'#8c8068'},
  {edge:'#d7b9a1',ink:'#5d4736',mat:'#97816e'}
];
const layoutNoise=(n,s)=>{const v=Math.sin(n*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};
function hangerLayout(n){
  if(n<=8){
    return [[.16,.32],[-.83,.49],[.90,.57],[-1.19,.23],[1.14,.31],[-.30,.72],[2.58,.43],[-2.39,.61]]
      .slice(0,n).map(([angle,f])=>({angle,f}));
  }
  // Put more pictures on the broad lower boughs. Alternating offsets and a
  // little sag keep these orbits from reading as a grid on a conical surface.
  const rings=clamp(Math.round(Math.sqrt(n/.98)),4,30);
  const rows=Array.from({length:rings},(_,r)=>{
    const f=lerp(.110,.884,r/(rings-1));return {f,weight:coneRadius(f),amount:0,remainder:0};
  });
  const sum=rows.reduce((v,row)=>v+row.weight,0);
  let placed=0;
  rows.forEach(row=>{
    const exact=row.weight/sum*(n-rings);row.amount=1+Math.floor(exact);row.remainder=exact%1;placed+=row.amount;
  });
  const byRemainder=[...rows].sort((a,b)=>b.remainder-a.remainder);
  for(let i=0;i<n-placed;i++)byRemainder[i].amount++;
  const seats=[];
  rows.forEach(({f,amount},r)=>{
    const offset=.16+(r%2?Math.PI/amount:0)+.14*Math.sin(r*2.4);
    for(let k=0;k<amount;k++){
      const a=tau*k/amount+offset+(layoutNoise(k,r)-.5)*(.33*tau/amount);
      const sag=(.10*Math.sin(2*a+.92*r)+.055*(layoutNoise(r,k+13)-.5))/height;
      seats.push({angle:wrap(a),f:f+sag});
    }
  });
  // The first few pictures are the invitation: place their subjects on distinct
  // boughs, in view from the door, instead of hiding them on the far circumference.
  const chosen=[];
  for(const [angle,f] of [[.16,.30],[-.54,.48],[.61,.58],[-.70,.23],[.88,.35],[-.32,.71],[-.79,.60],[.47,.44]]){
    let closest=0,score=Infinity;
    seats.forEach((p,i)=>{
      const d=(wrap(p.angle-angle)*coneRadius(f))**2+((p.f-f)*height)**2;
      if(d<score){score=d;closest=i;}
    });
    chosen.push(seats.splice(closest,1)[0]);
  }
  chosen[0].angle=.16;
  return [...chosen,...seats];
}
function spaceHangers(){
  // Relax the print centres along the conical surface. The invitation in
  // front stays put while neighbouring, mostly vertical, prints make room.
  if(treePhotoIds.length<16)return;
  for(const slot of cardGroups)slot.hangerOffset=slot.r-coneRadius(slot.y/height);
  for(let turn=0;turn<10;turn++){
    for(let i=1;i<treePhotoIds.length;i++){
      const a=cardGroups[i];
      for(let j=0;j<i;j++){
        const b=cardGroups[j],dy=a.y-b.y;
        const sy=.52*(a.height*a.treeScale+b.height*b.treeScale)+.092-Math.abs(dy);
        if(sy<=0)continue;
        const dx=wrap(a.angle-b.angle)*.5*(a.r+b.r);
        const sx=.54*(a.width*a.treeScale+b.width*b.treeScale)+.087-Math.abs(dx);
        if(sx<=0)continue;
        const move=j===0?1:j<8&&i>=8?.79:.50;
        if(sx<sy){
          const shift=Math.sign(dx||1)*sx*.88;
          a.angle+=move*shift/a.r;b.angle-=(1-move)*shift/b.r;
        }else{
          const shift=Math.sign(dy||1)*sy*.88;
          a.y+=move*shift;b.y-=(1-move)*shift;
        }
      }
    }
    for(const slot of cardGroups){
      slot.y=clamp(slot.y,.076*height,.941*height);
      slot.r=coneRadius(slot.y/height)+slot.hangerOffset;
    }
  }
  for(const slot of cardGroups)slot.launch=goldPhase(slot.y/height,slot.angle);
}
function cardDimensions(photo,index,count,f){
  const a=(photo.width&&photo.height)?photo.width/photo.height:1.25;
  const ratio=clamp(a*.88,.57,1.56);
  const density=count>140?Math.sqrt(140/count):1;
  const size=(index===0?.475:index<4?.455:index<8?.393:.273+.085*layoutNoise(index,4))*(1.08-.26*f)*density;
  return {width:size*Math.sqrt(ratio),height:size/Math.sqrt(ratio)};
}
function orbitLayout(n){
  // Start on the spiral arms and outer ribbon. Order these paths by
  // their first near passage, independently of the original album order.
  const order=Array.from({length:n},(_,i)=>i).sort((a,b)=>layoutNoise(a,14)-layoutNoise(b,14));
  const beltCount=Math.round(n*.435),inside=n-beltCount;
  const seats=Array.from({length:n},(_,i)=>{
    const outer=i>=inside,arm=i%2,k=Math.floor(i/2);
    const f=(k+.5)/Math.max(1,Math.floor((inside+1-arm)/2));
    const r=.343+.36*(.825*f+.175*f*f);
    const phase=armStart+armPitch*Math.log(armRoot+armStretch*r)+Math.PI*arm;
    const ripple=Math.sin(29*r+2.9*arm)+.54*Math.sin(68*r+phase);
    const az=outer ? (i-inside+.38)*tau/beltCount : phase;
    const radius=outer ? rimRadius+rimDrift*Math.sin(2*az+rimPhase) : r+.008*ripple;
    const h=(outer?.034:.040)*Math.sin(i*2.37);
    const passage=(az+Math.PI*.5+tau*2)%tau;
    return {az,radius,arm,h,outer,passage};
  }).sort((a,b)=>a.passage-b.passage);
  return order.map((rank,k)=>{
    const seat=seats[rank];
    return {...seat,rank,homeRadius:seat.radius,launch:layoutNoise(k,9),dx:0,dy:0};
  });
}
function makeFastener(){
  const pos=[],normal=[],colors=[];
  function add(geometry,tint,from,to){
    const g=geometry.toNonIndexed(),c=new T.Color(tint),axis=to.clone().sub(from).normalize();
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),axis));
    const at=from.clone().add(to).multiplyScalar(.5);g.translate(at.x,at.y,at.z);
    pos.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++)colors.push(c.r,c.g,c.b);
    geometry.dispose();g.dispose();
  }
  // Silk cord tilts back into the branch; a tiny brass folded clip grips the paper.
  const a=V(.014,.524,.018),b=V(.059,.723,-.126);
  add(new T.CylinderGeometry(.0048,.0058,a.distanceTo(b),6),0xd8b677,a,b);
  add(new T.BoxGeometry(.059,.072,.043),0xc39855,V(.012,.468,.013),V(.021,.539,.010));
  add(new T.BoxGeometry(.037,.014,.006),0xf5d299,V(.015,.488,.036),V(.016,.502,.036));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}
const fastenerGeometry=makeFastener(),fastenerMaterial=standard(0xffffff,{vertexColors:true,metalness:.32,roughness:.45});
const cellSize=256,tileInset=3,pageCapacity=64;
function makeAtlas(count){
  const grid=2**Math.ceil(Math.log2(Math.ceil(Math.sqrt(count))));
  const canvas=document.createElement('canvas');canvas.width=canvas.height=cellSize*grid;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const geo=sheetPlane.clone(),tiles=new Float32Array(count*2);
  for(let i=0;i<count;i++){tiles[i*2]=i%grid;tiles[i*2+1]=grid-1-Math.floor(i/grid);}
  geo.setAttribute('tileOffset',new T.InstancedBufferAttribute(tiles,2));
  const paper=plain(0xffffff,{map:texture,side:T.DoubleSide,toneMapped:false});
  paper.customProgramCacheKey=()=> 'keepsake-atlas-'+grid;
  paper.onBeforeCompile=s=>{
    s.uniforms.burstPulse=burstMix;
    s.uniforms.galaxyUnits=galaxyUnits;
    s.vertexShader='attribute vec2 tileOffset; varying vec2 onPaper; varying vec3 tiltLight; varying float orbitDistance; uniform vec2 galaxyUnits;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      onPaper=uv;vMapUv=(tileOffset+mix(vec2(${tileInset/cellSize}),vec2(${1-tileInset/cellSize}),uv))/${grid.toFixed(1)};`);
    s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      orbitDistance=max(0.,-mvPosition.z)/max(.1,galaxyUnits.y);
      vec3 axis=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(0.,0.,1.));
      vec3 side=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(1.,0.,0.));
      vec3 up=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(0.,1.,0.));
      vec3 key=normalize(vec3(-mvPosition.x+.62,-mvPosition.y+1.4,1.6));
      tiltLight=vec3(dot(key,side),dot(key,up),clamp(dot(key,axis),.0,1.));`);
    s.fragmentShader='varying vec2 onPaper; varying vec3 tiltLight; varying float orbitDistance; uniform float burstPulse;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      if(burstPulse>.002){
        float afloat=smoothstep(.13,.74,burstPulse);
        float remote=smoothstep(.78,1.32,orbitDistance);
        vec2 corner=min(onPaper,1.-onPaper);
        float rim=1.-smoothstep(.0,.022,min(corner.x,corner.y));
        float reflected=dot(onPaper-.5,tiltLight.xy);
        float sheen=pow(tiltLight.z,13.);
        vec3 ink=diffuseColor.rgb;
        vec3 paper=ink*(.76+.31*tiltLight.z+.23*reflected);
        float tint=smoothstep(-.30,.26,tiltLight.x);
        vec3 edge=mix(vec3(.33,.55,.99),vec3(1.,.64,.32),tint);
        paper+=edge*(.055*sheen+rim*(.09+.61*max(.0,reflected)));
        paper=mix(paper,vec3(.14,.22,.39),remote*.17);
        diffuseColor.rgb=mix(ink,paper,afloat);
        diffuseColor.a*=1.-.32*remote*afloat;
      }
      if(!gl_FrontFacing){
        float bars=step(.956,fract(onPaper.y*11.0))*step(.12,onPaper.x)*step(onPaper.x,.89)*step(.19,onPaper.y)*step(onPaper.y,.58);
        vec2 q=(onPaper-vec2(.75,.76))*vec2(.86,1.);
        float stamp=1.-smoothstep(.005,.010,abs(length(q)-.080));
        diffuseColor.rgb=mix(vec3(.178,.125,.086),vec3(.069,.045,.032),min(1.,stamp+.32*bars));
      }`);
  };
  paper.transparent=true;
  const faces=new T.InstancedMesh(geo,paper,count);faces.renderOrder=1;
  const clips=new T.InstancedMesh(fastenerGeometry,fastenerMaterial,count);
  for(const inst of [faces,clips]){
    inst.frustumCulled=false;inst.instanceMatrix.setUsage(T.DynamicDrawUsage);tree.add(inst);
  }
  return {canvas,texture,faces,clips,grid,ctx:canvas.getContext('2d',{alpha:false}),slots:[],decoded:0};
}
function drawCardPaper(slot,image){
  const {page,cell,id,width,height}=slot,c=page.ctx;
  const gx=cell%page.grid*cellSize,gy=Math.floor(cell/page.grid)*cellSize;
  const photo=photos[id],stock=paperStocks[slot.stock],size=cellSize-2*tileInset;
  c.save();c.translate(gx,gy);c.fillStyle=stock.edge;c.fillRect(0,0,cellSize,cellSize);
  c.translate(tileInset,tileInset);
  const border=.042,top=.044,iw=size*(1-2*border),ih=size*(slot.caption?.826:.898),x=size*border,y=size*top;
  c.fillStyle=stock.mat;c.fillRect(x-1,y-1,iw+2,ih+2);
  if(image){
    const photoAspect=image.naturalWidth/image.naturalHeight,targetAspect=width*iw/(height*ih);
    // Letterbox extreme screenshots, preserve the full face and the frame on portraits.
    const scaleX=Math.min(1,photoAspect/targetAspect),scaleY=Math.min(1,targetAspect/photoAspect);
    c.drawImage(image,x+iw*(1-scaleX)*.5,y+ih*(1-scaleY)*.5,iw*scaleX,ih*scaleY);
  }
  if(slot.caption){
    c.fillStyle=stock.ink;c.font='13px "Songti SC","STSong",Georgia,serif';c.textAlign='left';c.textBaseline='middle';
    c.fillText(photo.name,Math.round(x+2),size*.93,size*.73);
    c.font='italic 10px Georgia';c.textAlign='right';c.fillText(String(id+1).padStart(2,'0'),size-x,size*.934);
  }
  c.restore();
}
async function loadAtlasImages(slots,generation){
  let cursor=0;
  async function worker(){
    while(cursor<slots.length&&generation===atlasGeneration){
      const slot=slots[cursor++],photo=photos[slot.id],image=new Image();
      try{
        image.src=photo.thumb||photoSource(photo);
        await image.decode();
        if(generation!==atlasGeneration)return;
        drawCardPaper(slot,image);
        const page=slot.page;
        page.decoded++;
        // Reveal the first picture immediately. Coalesce the other uploads on slower phones.
        if(page.decoded===1||page.decoded%16===0)page.texture.needsUpdate=true;
      }catch{/* The paper stays mounted if an imported browser image fails to decode. */}
    }
  }
  await Promise.all(Array.from({length:Math.min(5,slots.length)},worker));
  if(generation===atlasGeneration){
    for(const page of sheetBatches)if(page.decoded%16)page.texture.needsUpdate=true;
  }
}
function clearHangers(){
  for(const slot of cardGroups)slot.g.removeFromParent();
  for(const page of sheetBatches){
    page.faces.removeFromParent();page.clips.removeFromParent();page.faces.geometry.dispose();
    page.faces.material.dispose();page.faces.dispose();page.clips.dispose();page.texture.dispose();
    page.canvas.width=page.canvas.height=1;
  }
  cardGroups.length=hitCards.length=treePhotoIds.length=cloudPhotoIds.length=rimOrder.length=sheetBatches.length=0;treeSlots.clear();
}
function setPhotoGroup(requested,force=false){
  if(cardGroups.length&&!force)return;
  const generation=++atlasGeneration;clearHangers();
  photos.forEach((_,i)=>treePhotoIds.push(i));
  cloudPhotoIds.push(...treePhotoIds);
  const coords=hangerLayout(treePhotoIds.length),orbits=orbitLayout(cloudPhotoIds.length);
  sizeCardStars(cloudPhotoIds.length);
  cloudPhotoIds.forEach((id,k)=>{
    const cell=k%pageCapacity;
    if(cell===0)sheetBatches.push(makeAtlas(Math.min(pageCapacity,cloudPhotoIds.length-k)));
    const onTree=k<treePhotoIds.length;
    const page=sheetBatches[sheetBatches.length-1],{angle,f}=coords[k]||{angle:.16,f:.50},dim=cardDimensions(photos[id],k,treePhotoIds.length,f);
    const g=group(tree,0,0,0),hit=new T.Mesh(sheetPlane,pickFace);hit.position.z=.012;hit.userData.photo=id;g.add(hit);
    // updateTree writes the local matrix once. Renderer and picking only need the world matrix.
    g.matrixAutoUpdate=false;hit.updateMatrix();hit.matrixAutoUpdate=false;
    const home=onTree?null:photos[id].displayPlace==='bookmark'?readingPrint.mount.getWorldPosition(V()):V(wx+.13,winBase+.061,rear+.34);
    const slot={id,cell,page,g,hit,home,texture:page.texture,angle,y:height*f,r:coneRadius(f)+.115+.055*layoutNoise(k,10),
      launch:goldPhase(f,angle),width:dim.width,height:dim.height,tilt:(layoutNoise(k,2)-.5)*.16,
      yaw:(layoutNoise(k,7)-.5)*.19-(k<8?.52:.18)*Math.sin(angle-.16),phase:tau*layoutNoise(k,8),lift:0,
      orbit:orbits[k],treeScale:treePhotoIds.length>30?(k===0?.95:k<8?.86:.68):1,
      stock:k===0?0:k%9===3?3:k%11===5?4:k%3,caption:k<8||k%5===2};
    rimOrder[slot.orbit.rank]=id;
    page.slots.push(slot);cardGroups.push(slot);treeSlots.set(id,slot);hitCards.push(hit);drawCardPaper(slot,null);
  });
  spaceHangers();
  for(const page of sheetBatches)page.texture.needsUpdate=true;
  byId('groups').hidden=true;
  loadAtlasImages([...cardGroups],generation);
}
function locatePrint(id,measureRoll=false){
  const slot=treeSlots.get(id);if(!slot)return null;
  const center=printCenter.setFromMatrixPosition(slot.g.matrixWorld).project(camera);
  if(center.z<=0||center.z>=1||Math.abs(center.x)>1.08||Math.abs(center.y)>1.08)return null;
  // Read the world matrix of the last rendered print. A touch sweep can
  // test the full album without updating the same parent chain 159 times.
  const m=slot.g.matrixWorld;
  const a=printLeft.set(-.5,0,0).applyMatrix4(m).project(camera),b=printRight.set(.5,0,0).applyMatrix4(m).project(camera);
  const c=printTop.set(0,-.5,0).applyMatrix4(m).project(camera),d=printBottom.set(0,.5,0).applyMatrix4(m).project(camera);
  return {x:(center.x+1)*innerWidth*.5,y:(1-center.y)*innerHeight*.5,w:printMeasure(a,b),h:printMeasure(c,d),
    roll:measureRoll?Math.atan2((a.y-b.y)*innerHeight,(b.x-a.x)*innerWidth):0,tilt:slot.g.rotation.z};
}
// Follow a physical point on the arm, then allow a small amount of
// screen-space clearance between neighbours. Never trade distance for
// an unrelated x/y location. Each print gets one close pass per revolution.
// Index earlier prints by horizontal strips in 32-card words. Iterate the
// bits in their original order so that the same contacts get the same push.
// A moved print can add new candidates mid-pass. Its old bits are harmless
// because the exact overlap is still tested before resolving any contact.
// Find the near intersection of the disc with the vertical sight line.
// Undo the same angular bend as the particle shader. There is no separate
// foreground row: the pickable prints stay on the sloping disc at all times.
let centerPhotoId=-1,centerSlide=0,centerTravel=null;
function rimPassage(plane,bend,turn,dt){
  const front=-Math.PI*.5-Math.atan2(plane.z*plane.y,plane.x);
  let entry=front;
  for(let i=0;i<3;i++)entry-=(entry+bend*Math.cos(entry)-front)/(1-bend*Math.sin(entry));
  const count=cardGroups.length,travel=(turn-Math.PI*.5-entry)*count/tau;
  const paused=handMode==='on'&&cameraHandAt!==null&&!palmSweep?.turning&&!hold&&!keystrokes.size;
  // Keep the framed sheet on a stop. Remove the last fraction of a pitch
  // locally, without turning the stars or the camera. Dragging is reversible.
  const prior=centerTravel===null?travel:centerSlide+(travel-centerTravel);
  const dest=paused?Math.round(travel):travel;
  centerSlide=reduceMotion||centerTravel===null?dest:lerp(prior,dest,1-Math.exp(-dt*(paused?27:19)));
  if(Math.abs(dest-centerSlide)<.0005)centerSlide=dest;
  centerTravel=travel;
  return entry;
}
const stripCount=32;
let strips=new Int32Array(0);
function spacePrints(field,dt){
  orbitFrame(field);
  burstEye.copy(camera.position).sub(tree.position).applyQuaternion(burstTowardCamera.copy(tree.quaternion).invert());
  burstTowardCamera.multiply(camera.quaternion);
  eyeFromTree.copy(burstTowardCamera).invert();
  const H=galaxyUnits.value.x,W=field.x,D=galaxyUnits.value.y;
  const first=cardGroups[0]?.orbit;
  if(!first)return;
  const plane=armPlane.value,shape=armShape.value,bend=armBend.value;
  const entry=rimPassage(plane,bend,shape.w,dt);
  const count=cardGroups.length,pitch=tau/count;
  const spacing=.115+.084*(1-smooth(.50,1.12,camera.aspect));
  // Negative steps also wrap correctly after any number of reverse turns.
  const target=(((-Math.round(centerSlide))%count)+count)%count;
  if(handMode==='on'&&burstRequested&&burstLinear>.965)centerPhotoId=rimOrder[target];
  if(burstLinear===1&&first.viewW===W&&first.viewH===H&&first.screen===innerWidth&&
    first.lastTurn===shape.w&&first.lastClock===burstClock.value&&first.slide===centerSlide)return;
  first.slide=centerSlide;
  first.viewW=W;first.viewH=H;first.screen=innerWidth;first.lastTurn=shape.w;first.lastClock=burstClock.value;
  const horizontal=W*(1-Math.min(.08,24/innerWidth));
  const ceiling=H*(1-2*Math.min(.22,(innerHeight<480?59:77)/innerHeight));
  const floor=H*(1-2*Math.min(.23,(innerWidth<620?98:76)/innerHeight));
  const decay=reduceMotion||burstLinear<.09?0:Math.exp(-dt*4);
  const unit=2*Math.min(4.5,Math.sqrt(W*H));
  const scale=clamp(Math.sqrt(159/cardGroups.length),.77,1.5);
  const upper=o=>Math.min(ceiling,(4.3-.24*Math.abs(o.rawX*o.z))/o.z-1.04);
  const lower=o=>Math.min(floor,1.02+(.99-.48*smooth(1.6,2.45,-o.rawX*o.z)*smooth(.8,1,o.z))/o.z);
  const edge=o=>Math.min(horizontal,4.42/o.z);
  for(const slot of cardGroups){
    const o=slot.orbit,raw=o.rank+centerSlide;
    const d=raw-count*Math.floor(raw/count+.5),distance=Math.abs(d);
    const native=o.az+shape.w;
    let theta=native,h=o.h;
    o.radius=o.homeRadius;
    o.anchor=0;
    // From either direction the inner coils feed into the same luminous rim,
    // then curve back to their own arms. Space out the short arc at the front,
    // where the perspective makes the sheets largest.
    if(distance<15&&count>=12){
      const flow=1-smooth(2.1,Math.min(15,count*.5),distance);
      const extra=Math.max(0,spacing-pitch)*1.54*Math.tanh(d/1.54);
      const passage=entry+pitch*d+extra;
      theta+=wrap(passage-native)*flow;
      const join=1-smooth(1.5,Math.min(8.6,count*.48),distance);
      const ribbon=rimRadius+rimDrift*Math.sin(2*(theta-shape.w)+rimPhase);
      o.radius=lerp(o.homeRadius,ribbon,join);
      h*=1-join;
      o.anchor=1-smooth(.72,1.75,distance);
    }else if(count<12){
      theta=entry+d*pitch;
      o.radius=lerp(o.homeRadius,rimRadius,1-smooth(0,1.5,distance));
      o.anchor=1-smooth(.6,1.2,distance);h*=1-o.anchor;
    }
    const az=theta+bend*Math.cos(theta);
    const dx=o.radius*Math.cos(az),dz=o.radius*Math.sin(az),dy=plane.z*dz+h;
    const right=shape.x*(plane.x*dx-plane.y*dy);
    const up=plane.w+shape.y*(plane.y*dx+plane.x*dy);
    const towards=-shape.z*dz+.34*h;
    const p=burstPhotoPoint.set(field.z*right+field.y*towards,up,field.z*towards-field.y*right);
    p.sub(burstEye).applyQuaternion(eyeFromTree);
    o.z=-p.z/D;
    const x=p.x/o.z,y=p.y/o.z;
    const a=-az-Math.PI*.5,f=.5+.5*Math.cos(a);
    o.angle=a;
    o.near=distance<8?Math.exp(-.34*d*d):0;
    // Foreshortening is applied by the room camera after this gradual
    // change in paper size. Inner coils stay lighter than the outer arc.
    const longest=Math.max(slot.width,slot.height);
    const widthFactor=clamp((longest/.32)**.25,.94,1.06);
    const standard=(.101+.104*f*f+.375*o.near)*(.258+.817*o.radius)*widthFactor*scale;
    const readable=2*H*o.z*21.5/innerHeight*longest/Math.min(slot.width,slot.height);
    const sheet=Math.max(standard,readable*o.near);
    const sideLength=sheet/o.z;
    o.scale=sheet/longest;o.focusScale=Math.max(sideLength,unit*.075)/longest;
    const lean=Math.abs(slot.tilt*1.62+.102*Math.sin(a));
    o.rx=(slot.width+lean*slot.height)/longest*sideLength*.543+.009;
    o.ry=(slot.height+lean*slot.width)/longest*sideLength*.543+.010;
    o.limit=(.193+.294*o.near)*(1-o.anchor);
    if(o.lastAspect===undefined||Math.abs(o.lastAspect-camera.aspect)>=.001)o.dx=o.dy=0;
    o.rawX=x;o.rawY=y;
    o.x=x+o.dx*decay;o.y=y+o.dy*decay;
  }
  const tether=o=>{
    const dx=o.x-o.rawX,dy=o.y-o.rawY;
    const limit=o.limit/o.z;
    if(o.anchor===1){o.x=o.rawX;o.y=o.rawY;}
    else if(dx*dx+dy*dy>limit*limit){
      const s=limit/Math.hypot(dx,dy);
      o.x=o.rawX+dx*s;o.y=o.rawY+dy*s;
    }
    o.x=clamp(o.x,-edge(o)+o.rx,edge(o)-o.rx);
    o.y=clamp(o.y,-lower(o)+o.ry,upper(o)-o.ry);
  };
  const words=Math.ceil(cardGroups.length/32),step=stripCount/(2*W);
  if(strips.length!==stripCount*words)strips=new Int32Array(stripCount*words);
  const band=x=>clamp(((x+W)*step)|0,0,stripCount-1);
  const mark=(o,i)=>{
    const hi=band(o.x+o.rx),bit=1<<(i&31),word=(i>>>5)*stripCount;
    for(let k=band(o.x-o.rx);k<=hi;k++)strips[word+k]|=bit;
  };
  for(let rep=0;rep<9;rep++){
    let collisions=0;
    strips.fill(0);
    for(let i=0;i<cardGroups.length;i++){
      const a=cardGroups[i].orbit;
      let lo=band(a.x-a.rx),hi=band(a.x+a.rx);
      for(let base=0;base<i;base+=32){
        let mask=0;
        for(let k=lo;k<=hi;k++)mask|=strips[base+k];
        while(mask){
          const bit=31-Math.clz32(mask&-mask),j=base+bit;
          mask&=mask-1;
          const b=cardGroups[j].orbit;
          const dx=a.x-b.x,wx=a.rx+b.rx-Math.abs(dx);
          if(wx<=0)continue;
          const dy=a.y-b.y,wy=a.ry+b.ry-Math.abs(dy);
          if(wy<=0)continue;
          collisions++;
          const t=a.anchor===1?0:b.anchor===1?1:clamp(.50+.42*(a.z-b.z)+.28*(b.near-a.near),.09,.91);
          const sx=Math.sign(dx||1),sy=Math.sign(dy||1);
          const xa=Math.max(0,edge(a)-a.rx-sx*a.x);
          const xb=Math.max(0,edge(b)-b.rx+sx*b.x);
          const ya=Math.max(0,(sy>0?upper(a):lower(a))-a.ry-sy*a.y);
          const yb=Math.max(0,(sy<0?upper(b):lower(b))-b.ry+sy*b.y);
          // At the screen edge a small, distant print must be allowed to
          // drift around its neighbour instead of getting pinned under it.
          const xCost=wx+Math.max(0,wx*t-xa,wx*(1-t)-xb)*2;
          const yCost=wy+Math.max(0,wy*t-ya,wy*(1-t)-yb)*2;
          if(xCost<yCost){
            const ad=clamp(wx*t,Math.max(0,wx-xb),xa);
            a.x+=sx*ad;b.x-=sx*Math.min(xb,wx-ad);
            mark(b,j);
            const left=band(a.x-a.rx),right=band(a.x+a.rx);
            if((left<lo||right>hi)&&bit<31){
              for(let k=left;k<=right;k++)mask|=strips[base+k];
              mask&=-1<<(bit+1);
            }
            lo=left;hi=right;
          }else{
            const ad=clamp(wy*t,Math.max(0,wy-yb),ya);
            a.y+=sy*ad;b.y-=sy*Math.min(yb,wy-ad);
          }
        }
      }
      mark(a,i);
    }
    for(const {orbit:o} of cardGroups)tether(o);
    if(!collisions&&rep>0)break;
  }
  // Dense crossings on a portrait screen can leave only the corner of a
  // nearer print over a more distant one. Give their centres priority over
  // the decorative margins. Apply the correction in disc coordinates.
  for(let pass=0;pass<3;pass++){
    for(const {orbit:a} of cardGroups){
      if(a.near<.26)continue;
      for(const {orbit:b} of cardGroups){
        if(a===b||b.z>a.z+.004)continue;
        const dx=a.x-b.x,dy=a.y-b.y;
        const ux=b.rx+.43*a.rx-Math.abs(dx),uy=b.ry+.43*a.ry-Math.abs(dy);
        if(ux<=0||uy<=0)continue;
        const gapX=Math.abs(a.x-a.rawX),gapY=Math.abs(a.y-a.rawY);
        const side=ux+.27*gapX<uy+.27*gapY;
        const amount=side?ux*Math.sign(dx||1):uy*Math.sign(dy||1);
        const fraction=b.near>a.near?.58:.34;
        if(side){a.x+=amount*fraction;b.x-=amount*(1-fraction);}
        else{a.y+=amount*fraction;b.y-=amount*(1-fraction);}
        tether(a);tether(b);
      }
    }
  }
  for(const {orbit:o} of cardGroups){
    o.dx=o.x-o.rawX;o.dy=o.y-o.rawY;
    // Keep the collision result separate from the image motion. Several
    // near prints can exchange order at once. Ease through that change so
    // a distant star never snaps from one edge to the opposite edge.
    if(o.anchor!==1&&decay&&Math.abs(o.lastAspect-camera.aspect)<.001){
      const dx=o.x-o.displayX,dy=o.y-o.displayY;
      const rotation=Math.abs(wrap(o.angle-o.lastAngle));
      const time=Math.max(.00001,dt+6.4*rotation);
      const dragged=Math.max(0,rotation-1.14*orbitRate*dt);
      const step=unit*.102*time+1.36*W*dragged;
      const pull=Math.min(1-Math.exp(-time*12),step/Math.max(.00001,Math.hypot(dx,dy)));
      const damping=1-Math.exp(-time*23);
      o.vx=lerp(o.vx,dx*pull/time,damping);
      o.vy=lerp(o.vy,dy*pull/time,damping);
      o.x=o.displayX+o.vx*time;o.y=o.displayY+o.vy*time;
    }else o.vx=o.vy=0;
    tether(o);
    o.displayX=o.x;o.displayY=o.y;o.lastAngle=o.angle;o.lastAspect=camera.aspect;
  }
}
// Each circulating photograph has its own point star just above its clip.
const cardStarlight=(()=>{
  const geo=new T.BufferGeometry();
  const mat=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0},art:{value:glintMap},pixels:treePixelScale,burst:burstMix},
    vertexShader:`attribute vec2 habit;uniform float time,pixels,burst;varying float twinkle;
    void main(){
      vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;
      float pulse=pow(.5+.5*cos(habit.x*5.1+time*1.92),4.);
      gl_PointSize=clamp((.066+.092*pulse)*pixels/max(.49,-m.z),6.+6.*pulse,38.);
      twinkle=(.72+.49*pulse)*habit.y*smoothstep(.32,.61,burst);
    }`,
    fragmentShader:`varying float twinkle;uniform sampler2D art;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.90,.78,(texture2D(art,gl_PointCoord).a+.18*exp(-19.*r*r))*twinkle);
    }`
  });
  const points=new T.Points(geo,mat);points.frustumCulled=false;points.visible=false;points.renderOrder=7;tree.add(points);
  return {geo,points,mat};
})();
// Record a short history of the light above each print. Dust stays behind
// in world coordinates, so it follows the actual hand motion including a
// quick reversal. No synthetic tails on still frames or reduced motion.
const orbitTraces=(()=>{
  const segments=18;
  const geo=new T.BufferGeometry();
  const mat=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{seconds:{value:0},spinNow:{value:0},burst:burstMix,pixels:treePixelScale},
    vertexShader:`attribute vec4 samplePoint;
    uniform float seconds,spinNow,burst,pixels;
    varying vec4 tint;
    void main(){
      float age=(seconds-samplePoint.x)*1.89;
      if(age<0.||age>1.||samplePoint.z<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;tint=vec4(0.);return;}
      float delta=samplePoint.y-spinNow,c=cos(delta),s=sin(delta);
      vec3 prior=vec3(c*position.x+s*position.z,position.y,-s*position.x+c*position.z);
      vec4 eye=modelViewMatrix*vec4(prior,1.);
      float seed=samplePoint.w;
      vec2 jitter=vec2(sin(seed*171.),cos(seed*93.));
      eye.xy+=.006*age*jitter*abs(eye.z);
      gl_Position=projectionMatrix*eye;
      float strength=samplePoint.z*(1.-age)*(1.-age)*smoothstep(.32,.64,burst);
      float glimmer=.54+.46*cos(seconds*3.8+seed*18.);
      gl_PointSize=clamp((.008+.012*glimmer)*pixels/max(.1,-eye.z),1.9,5.4);
      vec3 color=mix(vec3(.43,.73,1.),vec3(1.,.64,.29),.5+.5*sin(seed));
      tint=vec4(mix(color,vec3(1.,.94,.80),.36*(1.-age)),strength*(.24+.76*glimmer));
    }`,
    fragmentShader:`varying vec4 tint;void main(){
      vec2 p=gl_PointCoord-.5;
      gl_FragColor=vec4(tint.rgb,tint.a*exp(-17.*dot(p,p)));
    }`
  });
  const points=new T.Points(geo,mat);points.frustumCulled=false;points.visible=false;points.renderOrder=4;tree.add(points);
  let stamp=0,head=0;
  return {
    resize(n){
      if(geo.attributes.position)geo.dispose();
      geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*segments*3),3).setUsage(T.DynamicDrawUsage));
      geo.setAttribute('samplePoint',new T.BufferAttribute(new Float32Array(n*segments*4),4).setUsage(T.DynamicDrawUsage));
      stamp=0;head=0;
    },
    advance(t,n,attrs){
      points.visible=n>0&&burstMix.value>.32&&!reduceMotion;
      if(!points.visible)return;
      mat.uniforms.seconds.value=t;mat.uniforms.spinNow.value=tree.rotation.y;
      if(t-stamp<.026)return;
      const paused=overlay||(hold&&!hold.drag)||(!hold&&orbitSpeed<.02&&!palmSweep?.turning);
      const strength=paused?0:Math.min(1.6,(t-stamp)*31);
      const flare=.37*Math.sin(burstMix.value*Math.PI);
      const pos=geo.attributes.position,trace=geo.attributes.samplePoint;
      const offset=head*n;
      for(let i=0;i<n;i++){
        const slot=cardGroups[i],index=offset+i;
        const power=slot.g.visible?strength*(.067+.65*slot.orbit.near+flare):0;
        pos.setXYZ(index,attrs.position.getX(i),attrs.position.getY(i),attrs.position.getZ(i));
        trace.setXYZW(index,t,tree.rotation.y,power,slot.phase+head*.218);
      }
      // Contiguous ring slices let the driver stream only this time sample.
      pos.addUpdateRange(offset*3,n*3);trace.addUpdateRange(offset*4,n*4);
      pos.needsUpdate=trace.needsUpdate=true;
      head=(head+1)%segments;stamp=t;
    }
  };
})();
function sizeCardStars(n){
  orbitTraces.resize(n);
  const pos=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  const habit=new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
  const geo=cardStarlight.geo;
  if(geo.attributes.position)geo.dispose();
  geo.setAttribute('position',pos);geo.setAttribute('habit',habit);
}
const burstTowardCamera=new T.Quaternion(),burstPhotoPoint=V();
function updateTree(t,dt,reveal,hoverId,reduced){
  const time=reduced?0:t,p=clamp(reveal,0,1),sec=p*introDuration*.001;
  // The recording begins at 0.647s. Seven beats to the crown, two to
  // the ground, seven for the illuminated garland and eight rising rows.
  const beat=(sec-.647)*1.2;
  const growth=clamp(beat/(7*1.29),0,1);
  const burst=burstMix.value,field=burstField.value;
  starGeometry.instanceCount=burst>.01 ? 4 : 1;
  flightTrails.visible=burst>.002&&burst<.998&&!reduced;
  cabinDusk.visible=burst>0||p<1;
  centerPhotoId=-1;
  if(burst>0)spacePrints(field,dt);
  else centerTravel=null;
  const fall=clamp((beat-7)/2,0,1);
  const thread=clamp((beat-9)/7,0,1.179);
  fallingStar.value=fall;
  threadStage.value=thread;
  festiveFilament.visible=thread>0&&burst<.22;
  birthWake.visible=beat>0&&beat<17.14;
  goldTip.visible=fall>0&&thread<1.062;
  if(goldTip.visible){
    goldTip.position.copy(threadPoint(Math.min(thread,1)));
    if(fall<1){
      goldTip.position.lerpVectors(V(0,5.78,0),threadPoint(0),smooth(0,1,fall));
      goldTip.position.x+=1.57*Math.sin(4.23*fall+.39)*Math.sin(Math.PI*fall);
      goldTip.position.z+=.93*Math.sin(Math.PI*fall);
    }
    goldTip.scale.setScalar(1.15*smooth(0,.18,fall)*(1-smooth(.982,1.062,thread)));
  }
  const cardStars=cardStarlight.geo.attributes;
  cardStarlight.points.visible=burst>.32;cardStarlight.mat.uniforms.time.value=time;
  let pin=0;
  reflectedStars.visible=burst<.995;reflectedM.uniforms.fading.value=1-burst;
  const haze=galleryHaze;
  const overture=smooth(.001,.139,p)*(1-smooth(.804,.999,p));
  haze.position.set(-2.44*Math.sin(Math.atan2(camera.position.x-tx,camera.position.z-tz)-tree.rotation.y),3.51,-2.44*Math.cos(Math.atan2(camera.position.x-tx,camera.position.z-tz)-tree.rotation.y));
  haze.material.opacity=Math.min(.98,.78*growth+.62*overture)*(1-burst);
  haze.scale.set(11.2+2.8*overture,13.3+3.5*overture,1);
  haze.visible=haze.material.opacity>.016;
  const eyeBearing=Math.atan2(camera.position.x-tx,camera.position.z-tz)-tree.rotation.y;
  const pixels=renderer.domElement.height*.82/Math.tan(T.MathUtils.degToRad(camera.fov*.5));
  treePixelScale.value=pixels;
  motes.uniforms.time.value=time;motes.uniforms.progress.value=growth;motes.uniforms.pixels.value=pixels;
  glintMat.uniforms.clock.value=time;glintMat.uniforms.progress.value=growth;glintMat.uniforms.pixels.value=pixels*.83;

  reflectedM.uniforms.clock.value=time;reflectedM.uniforms.progress.value=growth;
  const tip=crownPath(growth);crown.position.copy(tip);crownCore.position.copy(tip);crownCore.rotation.y=Math.atan2(camera.position.x-tx,camera.position.z-tz)-tree.rotation.y+.13*Math.sin(time*.43);
  const crownStrength=1-smooth(.02,.68,burst);
  crownCore.visible=growth>.773&&crownStrength>.001;crownCore.scale.setScalar(smooth(.773,.928,growth)*crownStrength);
  const flare=Math.exp(-((beat-7.05)**2)*5.1)+.84*Math.exp(-((beat-16.05)**2)*3.4);
  crown.visible=crownStrength>.001&&p>.0001;
  crown.scale.setScalar((1.36+.060*Math.sin(time*1.91)+1.03*flare+.45*(1-smooth(.037,.175,p)))*crownStrength*smooth(0,.019,p));
  crownMat.rotation=.025+.037*Math.sin(time*.52);
  if(growth<1){
    for(let i=0;i<trailCount;i++){
      const back=i/(trailCount-1),v=crownPath(Math.max(0,growth-back*.058));
      v.x+=.011*back*Math.sin(i*1.71+time);v.z+=.011*back*Math.cos(i*2.7);
      v.toArray(trailCoords,3*i);trailAlpha[i]=(1-back)**1.4*smooth(0,.072,growth)*(1-smooth(.77,.84,growth));
    }
    trailG.attributes.position.needsUpdate=trailG.attributes.strength.needsUpdate=true;
  }
  crownTrail.visible=growth>.001&&growth<.988;trailMat.uniforms.pixels.value=pixels;
  updateTreeSpill(p,time);
  choreographLight(beat,p,flare,burst,reduced);
  const wave=Math.sin(Math.PI*burst);
  treeLight.color.setHex(0xffda9c).lerp(orbitHue,burst);
  treeLight.intensity=(3.41+.10*Math.sin(time*1.37))*smooth(.015,.56,p)*(1+.20*burst+1.27*wave**4);
  aimedPaper.visible=false;
  aimedPaper.renderOrder=burst>.43?5:0;
  const easeLift=1-Math.exp(-dt*9);
  const inOrbit=burst===1;
  const canHover=!hold?.drag&&(!burst||performance.now()-activeSince<2400);
  const opened=overlay==='photo'?photoIndex:-1;
  for(const {slots,faces,clips} of sheetBatches){
    faces.renderOrder=burst>.43?6:1;

    clips.visible=burst<=.42;
    let fasteners=0;
    for(const slot of slots){
      const {g,y,angle,r,tilt,id}=slot;
      const arrive=p===1?1:smooth(slot.launch,slot.launch+.149+.015*Math.sin(slot.phase),thread);
      const front=inOrbit?1:Math.cos(angle-eyeBearing+slot.yaw);
      const open=inOrbit?1:lerp(smooth(.29,.63,front),1,smooth(.29+.19*slot.orbit.launch,.76+.22*slot.orbit.launch,burst));
      const viewing=opened===id;
      const show=open>.04&&arrive>.015&&(!slot.home||burst>.04)&&!viewing;
      const aimed=show&&hoverId===id&&canHover;
      slot.lift=lerp(slot.lift,aimed&&centerPhotoId<0?1:0,easeLift);
      // The enlarged print still needs its current return destination.
      if(!show&&!burst&&!viewing){
        g.visible=false;
        faces.setMatrixAt(slot.cell,hiddenSheetMatrix);
        continue;
      }
      // At full extension the tree transform has zero weight. Avoid doing
      // 159 unused branch poses, world-to-local transforms and slerps.
      let swing=0;
      if(!inOrbit){
        // The clip meets the wire first. The hanging sheet swings through
        // vertical and settles in two diminishing arcs, independently per clip.
        const unfurl=Math.sin(arrive*Math.PI);
        const age=Math.max(0,(thread-slot.launch)*7/1.20);
        swing=p<1 ? .42*Math.exp(-age*2.85)*Math.sin(age*9.6)*Math.min(1,arrive*2.3)*(1-smooth(.94,1,p)) : 0;
        const radius=lerp(goldRadius(slot.launch),r,arrive)+.030*slot.lift+.085*unfurl;
        const bearing=angle+(1-arrive)*clamp(wrap(goldAngle(slot.launch)-angle),-.24,.24);
        g.position.set(Math.sin(bearing)*radius,lerp(height*goldHeight(slot.launch),y,arrive)+.104*unfurl,Math.cos(bearing)*radius);
        if(slot.home&&burst>0)tree.worldToLocal(g.position.copy(slot.home));
        g.rotation.set(-.020+.012*Math.sin(time*.42+slot.phase)+.17*unfurl+swing,bearing+slot.yaw+.31*Math.sin(eyeBearing-angle-slot.yaw),
          tilt+.013*Math.sin(time*.61+slot.phase)+(1-arrive)*.17+.68*swing*Math.cos(slot.phase)+clamp(spinVelocity,-1.7,1.7)*.031,'YXZ');
      }
      let glide=0,gleam=0;
      if(burst>0){
        const o=slot.orbit,a=o.angle;
        glide=inOrbit?1:smooth(.07+.19*o.launch,.86+.14*o.launch,burst);
        const near=slot.lift,zoom=lerp(o.z,.45,near);
        burstPhotoPoint.set(o.x*zoom,o.y*zoom,-galaxyUnits.value.y*zoom);
        burstPhotoPoint.applyQuaternion(burstTowardCamera).add(burstEye);
        if(inOrbit){
          g.position.copy(burstPhotoPoint);
          g.quaternion.copy(burstTowardCamera);
        }else{
          const arc=Math.sin(glide*Math.PI);
          // Distant prints travel as a bright speck for a moment, then open
          // back out once they have cleared their neighbours.
          gleam=arc*arc*(1.-.69*o.near);
          g.position.lerp(burstPhotoPoint,glide);
          g.position.y+=.42*arc*(.79+.63*Math.cos(slot.phase));
          const wind=.48*arc*Math.cos(slot.phase+2.08*glide);
          g.position.x+=field.z*wind;g.position.z-=field.y*wind;
          const turn=smooth(.02,.52,burst);
          g.quaternion.slerp(burstTowardCamera,lerp(turn,glide,smooth(.03,.54,front)));
        }
        const cant=glide*(1.-slot.lift*.82);
        g.rotateY(cant*(.37*Math.sin(a)-.37*o.x/field.x+.097*Math.sin(slot.phase)));
        g.rotateX(cant*(.176*Math.cos(slot.phase-.7*a)+.233*o.y/galaxyUnits.value.x));
        g.rotateZ(cant*(tilt*1.62+.102*Math.sin(a)));
        o.floatSize=zoom*lerp(o.scale/o.z,o.focusScale,near);
      }
      const floatingScale=burst?slot.orbit.floatSize:1;
      // Let the spiral finish before the foreground pictures unfold.
      const unveil=reduced||unfoldClock>=4?1:lerp(1,.098+.902*smooth(1.41,3.21,unfoldClock-.78*slot.orbit.launch),smooth(.18,.76,burst));
      const scale=unveil*arrive*open*lerp(slot.home ? .16 : slot.treeScale,floatingScale,glide)*(1+.12*slot.lift)*(1-.79*gleam);
      g.scale.set(slot.width*scale,slot.height*scale,slot.width*scale);
      if(swing)g.position.z-=.5*swing*g.scale.y;
      g.visible=show;g.updateMatrix();
      if(burst>.32){
        burstPhotoPoint.set(0,g.scale.y*.5+.012,.003).applyQuaternion(g.quaternion).add(g.position);
        cardStars.position.setXYZ(pin,burstPhotoPoint.x,burstPhotoPoint.y,burstPhotoPoint.z);
        cardStars.habit.setXY(pin++,slot.phase,show ? (.39+.53*slot.orbit.near)*unveil+.65*gleam+.32*(1-unveil) : 0);
      }
      const displayMatrix=show?g.matrix:hiddenSheetMatrix;
      faces.setMatrixAt(slot.cell,displayMatrix);
      if(clips.visible&&show&&!slot.home)clips.setMatrixAt(fasteners++,displayMatrix);
      if(aimed){
        aimedPaper.visible=true;aimedPaper.position.copy(g.position);aimedPaper.quaternion.copy(g.quaternion);
        aimedPaper.translateZ(-.004);aimedPaper.scale.set(g.scale.x+.018,g.scale.y+.018,1);
      }
    }
    faces.instanceMatrix.needsUpdate=true;
    clips.count=fasteners;
    if(fasteners)clips.instanceMatrix.needsUpdate=true;
  }
  if(pin){cardStars.position.needsUpdate=cardStars.habit.needsUpdate=true;}
  orbitTraces.advance(time,pin,cardStars);
}
