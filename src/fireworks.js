// The winter valley is already modelled behind the glass. Keep the display
// behind the sash, fir trees and snow, in front of the distant mountains.
const windowShow=(()=>{
  const rise=1.26,duration=5,returnTime=1.21;
  const clock={value:0},size={value:1},narrow={value:0},dusk={value:0};
  const wash={value:V()};
  const uniforms={clock,size,narrow,dusk,wash};
  const groupSky=group(scene,wx,1.875,rear+.92);
  groupSky.visible=false;groupSky.rotation.x=.31;
  const lamp=scene.children.find(o=>o.isPointLight&&Math.abs(o.position.x-wx)<.001);
  const winterLight=lamp?.color.clone(),brightness=lamp?.intensity;
  let saved=null,time=0,art=null,rumble=null;
  // Time of bloom, horizontal and vertical slopes, radius, distance in
  // metres, palette, lifetime and number of trails. Each repeat gets a
  // different shape, but the sequence is stable across frame rates.
  const cue=[
    [.43,-.06,.133,.244,14.4,0,1.22,158],
    [.82,.575,.083,.164,17.0,1,1.08,92],
    [1.07,-.646,.155,.216,14.8,2,1.13,122],
    [1.38,.127,.228,.152,16.2,3,.87,104],
    [1.78,-.123,.058,.173,12.9,4,1.14,104],
    [2.08,.642,.18,.212,16.7,0,1.08,98],
    [2.22,.029,.164,.237,15.4,2,1.31,128],
    [2.51,-.555,.104,.155,14.2,1,1.07,91],
    [2.76,.183,-.009,.132,12.1,3,.93,76],
    [2.96,-.206,.201,.125,15.3,0,.92,93],
    [3.14,.188,.211,.136,12.2,4,.95,85],
    [3.39,-.626,.106,.224,14.2,1,1.42,159],
    [3.51,.598,.084,.221,15.3,2,1.38,154],
    [3.68,0,.147,.339,13.75,5,1.53,224],
    [3.98,-.024,.062,.130,12.5,3,.84,89],
    [4.13,.065,.09,.115,11.7,0,.78,72]
  ];
  const palette=[
    [[1,.68,.25],[1,.25,.08],[1,.85,.51]],
    [[1,.26,.29],[1,.09,.17],[1,.53,.24]],
    [[.23,.69,1],[.22,1,.94],[.64,.38,1]],
    [[1,.26,.61],[.55,.35,1],[1,.65,.91]],
    [[.13,.94,.73],[.89,.92,.64],[.04,.69,.93]],
    [[1,.66,.27],[1,.42,.085],[1,.85,.49]]
  ];
  function build(){
    let seed=246006;
    const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const anchors=[],velocity=[],life=[],tint=[],corona=[],aura=[];
    const p=(x,y,r,z,t,dx,dy,dz,duration,tail,style,color,w)=>{
      anchors.push(x,y,-z,t);
      velocity.push(dx*r*z,dy*r*z,dz*r*z,duration);
      life.push(tail,rnd(),style,w);
      tint.push(...color);
    };
    for(const [birth,x,y,r,z,k,span,n] of cue){
      const willow=k===5;
      const offset=tau*rnd();
      const colors=palette[k];
      corona.push(x,y,-z,birth);aura.push(...colors[0],r);
      // The path up from the valley and the first sparks share an endpoint.
      for(let j=0;j<8;j++){
        p(x,y,1,z,birth+(j?-.016*rnd():0),-.062*x+.019*Math.sin(offset)+.012*(rnd()-.5),
          -.36-y-.025*rnd(),.018,.41,j?.14+.22*rnd():.35,2,[1,.67,.29],j?.32:.89);
      }
      for(let i=0;i<n;i++){
        const circle=k===3&&i<n*.44;
        const angle=circle?offset+tau*i/Math.floor(n*.44):i*2.399963+offset+.046*(rnd()-.5);
        const d=circle?.15*Math.sin(angle-.72):2*(i+.5)/n-1;
        const projected=Math.sqrt(Math.max(0,1-d*d));
        const length=(circle?.964+.061*rnd():.76+.291*rnd())*(i%9===0?.54:1);
        const dx=length*projected*Math.cos(angle),dy=length*projected*Math.sin(angle);
        const main=colors[i%6===0?2:i%3===0?1:0],flame=willow?1:0;
        const ttl=span*(.68+.38*rnd());
        const tail=willow?.61+.29*rnd():.27+.18*rnd();
        p(x,y,r,z,birth+rnd()*.027,dx,dy,.74*d,ttl,tail,flame,main,.59+.58*rnd());
        // Narrow gold filaments fracture behind the brighter stars.
        if(i%3===0||willow){
          for(let j=0;j<(willow?2:1);j++){
            const s=.86+.09*rnd();
            p(x,y,r,z,birth+.03*rnd(),s*dx+.047*(rnd()-.5),s*dy+.052*(rnd()-.5),.69*d,
              ttl*(.81+.26*rnd()),tail*1.17,3,colors[2],.29+.27*rnd());
          }
        }
      }
    }
    const geom=new T.InstancedBufferGeometry(),grid=[],indices=[],steps=21;
    for(let i=0;i<=steps;i++){
      grid.push(i/steps,-1,0,i/steps,1,0);
      if(i){const j=2*i;indices.push(j-2,j-1,j,j-1,j+1,j);}
    }
    geom.setAttribute('position',new T.Float32BufferAttribute(grid,3));
    geom.setIndex(indices);geom.instanceCount=anchors.length/4;
    const attrs={origin:[anchors,4],flight:[velocity,4],life:[life,4],tint:[tint,3]};
    for(const [k,[a,n]] of Object.entries(attrs))geom.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(a),n));
    const common={transparent:true,depthTest:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,uniforms};
    const dark=new T.ShaderMaterial({...common,blending:T.NormalBlending,
      vertexShader:`varying vec2 coord;
      void main(){coord=(uv-.5)*vec2(60.,43.)/17.8;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 coord;uniform float dusk;uniform vec3 wash;
      float hash(vec2 p){return fract(sin(dot(p,vec2(139.32,714.65)))*6742.23);}
      void main(){
        float a=.31+.61*smoothstep(-.41,.09,coord.y);
        vec3 blue=mix(vec3(.084,.111,.229),vec3(.004,.008,.053),smoothstep(-.21,.28,coord.y));
        vec2 star=coord*40.;
        float seed=hash(floor(star));
        float spot=length(fract(star)-vec2(.25+.5*seed,.25+.5*hash(floor(star)+.5)));
        blue+=vec3(.37,.36,.52)*step(.83,seed)*(1.-smoothstep(.0,.076,spot))*smoothstep(-.09,.24,coord.y);
        blue+=wash*(.17+.83*exp(-21.*(coord.y+.07)*(coord.y+.07)));
        gl_FragColor=vec4(blue,a*dusk);
      }`});
    const veil=plane(groupSky,0,0,-17.8,60,43,dark);veil.renderOrder=-7;
    const locate=`
      uniform float clock,size,narrow,dusk;
      vec3 locate(vec4 v){
        float side=smoothstep(.35,.45,abs(v.x));
        return vec3(v.x*mix(1.,mix(.87,.471,side),narrow),
          v.y+narrow*(.036+side*.106),-1.)*(-v.z);
      }`;
    const motion=`attribute vec4 origin,flight,life;attribute vec3 tint;
      ${locate}
      vec3 travelled(float a){
        vec3 v=flight.xyz;float dt=1.-exp(-3.9*a);
        float pull=life.z==1.||life.z==3.?1.15:.79;
        vec3 pos=v*dt;
        pos.y-=pull*a*a;
        pos.x+=.103*a*a+.029*sin(8.*a+life.y*61.)*dt;
        return pos;
      }
      vec3 positionAt(float a){
        if(life.z==2.){
          float u=clamp(-a/flight.w,0.,1.);
          return locate(origin)+flight.xyz*(.68*u+.32*u*u);
        }
        return locate(origin)+travelled(max(0.,a));
      }`;
    const trails=new T.ShaderMaterial({...common,side:T.DoubleSide,
      vertexShader:`${motion}
       varying vec3 hue;varying float fading,phase,rand,fragile,edge;
       void main(){
        float age=clock-origin.w;
        bool shoot=life.z==2.;
        float span=shoot?flight.w:flight.w+life.x*.28;
        float unit=shoot?age+flight.w:age;
        if(unit<0.||unit>span){gl_Position=vec4(2.,2.,2.,1.);return;}
        float tail=position.x;
        float a=age-min(unit,life.x)*tail;
        vec4 point=projectionMatrix*modelViewMatrix*vec4(positionAt(a),1.);
        vec4 prev=projectionMatrix*modelViewMatrix*vec4(positionAt(a-.008),1.);
        float ratio=projectionMatrix[1][1]/projectionMatrix[0][0];
        vec2 factor=vec2(ratio,1.);
        vec2 line=(point.xy/point.w-prev.xy/prev.w)*factor;
        vec2 normal=normalize(vec2(-line.y,line.x)+vec2(.00000001));
        float w=(.73+life.w*.92)*(.72+.28*(1.-tail));
        point.xy+=normal/factor*position.y*w*point.w*2./size;
        gl_Position=point;
        hue=mix(tint,vec3(1.,.44,.105),tail*.53);
        edge=position.y;
        float dim=smoothstep(.0,.05,unit)*(1.-smoothstep(shoot?.76:.63,1.,unit/span));
        float distanceDamp=shoot?1.:smoothstep(.00,.24,age)+.22;
        fading=(1.-tail)*life.w*dim*distanceDamp*(1.-smoothstep(4.69,5.,clock));
        phase=a;rand=life.y;fragile=life.z==3.?1.:0.;
       }`,
      fragmentShader:`varying vec3 hue;varying float fading,phase,rand,fragile,edge;
       void main(){
         float stria=fract(sin(floor(phase*(110.+rand*183.))*13.17+rand*174.2)*4859.39);
         float sparks=mix(.46+.66*stria,2.*step(.65,stria),fragile);
         float core=exp(-7.*edge*edge);
         gl_FragColor=vec4(hue,clamp(core*fading*sparks,0.,1.));
       }`});
    trails.forceSinglePass=true;
    const lines=mesh(groupSky,geom,trails);lines.frustumCulled=false;lines.renderOrder=-4;
    const dots=new T.BufferGeometry();
    dots.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(3*geom.instanceCount),3));
    for(const [k,[a,n]] of Object.entries(attrs))dots.setAttribute(k,new T.Float32BufferAttribute(a,n));
    const heads=new T.ShaderMaterial({...common,
      vertexShader:`${motion}
      varying vec3 hue;varying float weight;
      void main(){
        float age=clock-origin.w;
        bool shoot=life.z==2.;
        float unit=shoot?age+flight.w:age;
        if(unit<0.||unit>flight.w){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        float dim=1.-smoothstep(.42,1.,unit/flight.w);
        float blink=.76+.24*sin(34.*unit+life.y*6.28);
        weight=(shoot?1.:smoothstep(.0,.135,unit))*dim*blink*life.w*(1.-smoothstep(4.69,5.,clock));
        hue=tint;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(positionAt(age),1.);
        gl_PointSize=max(4.,size*.013)*(.56+.63*life.w)*(shoot?1.4:1.);
      }`,
      fragmentShader:`varying vec3 hue;varying float weight;
       void main(){
        vec2 v=gl_PointCoord-.5;float d=length(v);
        float hot=exp(-115.*d*d);
        gl_FragColor=vec4(hue+.7*hot,clamp(weight*(1.73*hot+.42*exp(-21.*d*d)),0.,1.));
       }`});
    const beads=new T.Points(dots,heads);beads.frustumCulled=false;beads.renderOrder=-3;groupSky.add(beads);
    const flashGeo=new T.InstancedBufferGeometry();
    // A billboard for each cloud avoids driver-dependent point-size limits.
    const face=new T.PlaneGeometry(2,2);
    flashGeo.setIndex(face.index);flashGeo.instanceCount=corona.length/4;
    flashGeo.setAttribute('position',face.attributes.position);
    flashGeo.setAttribute('origin',new T.InstancedBufferAttribute(new Float32Array(corona),4));
    flashGeo.setAttribute('aura',new T.InstancedBufferAttribute(new Float32Array(aura),4));
    const flashMat=new T.ShaderMaterial({...common,
      vertexShader:`${locate}
      attribute vec4 origin,aura;varying float t;varying vec3 hue;varying vec2 uvFlash;
      void main(){
        uvFlash=.5*position.xy;t=clock-origin.w;
        if(t<-.01||t>1.53||clock>=5.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
        hue=aura.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(locate(origin),1.);
        gl_Position.xy+=position.xy*(1.26+.57*smoothstep(0.,.41,t))*aura.w*gl_Position.w*vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
      }`,
      fragmentShader:`varying float t;varying vec3 hue;varying vec2 uvFlash;
      float cloud(vec2 p){
        vec2 q=floor(p);
        vec4 k=dot(q,vec2(3.,31.))+vec4(0.,3.,31.,34.);
        vec4 n=fract(sin(k)*1734.813);
        vec2 u=smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(n.x,n.y,u.x),mix(n.z,n.w,u.x),u.y);
      }
      void main(){
        float d=length(uvFlash); if(d>.50)discard;
        vec2 q=uvFlash+vec2(-.025,-.047)*t;
        float noise=.56*cloud(q*22.)+.31*cloud(q*43.)+.13*cloud(q*104.);
        float pulse=exp(-max(0.,t)*7.);
        float glow=(.23+.53*noise)*exp(-17.*d*d)*exp(-2.16*t);
        float flame=exp(-d*d*835.);
        gl_FragColor=vec4(hue+flame*.67,clamp(glow+pulse*(.60*exp(-73.*d*d)+.89*flame),0.,.91));
      }`});
    const flash=new T.Mesh(flashGeo,flashMat);flash.frustumCulled=false;flash.renderOrder=-6;groupSky.add(flash);
    return groupSky;
  }
  // Soft valley echoes heard through a closed window. The shared sound
  // switch still controls the effect. No separate audio context is opened.
  let track=null;
  function valleyEchoes(){
    const hz=22050;
    const clip=audioContext.createBuffer(2,hz*duration,hz);
    const left=clip.getChannelData(0),right=clip.getChannelData(1);
    let seed=58942;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(const [at,x,,r,z] of cue){
      const offset=Math.floor((at+z*.005)*hz);
      const level=(.31+r*1.97)*.185;
      const pan=x*.59;
      let fast=0,low=0,sparks=0,diffuse=0;
      const pitch=45+26*random();
      for(let i=0;i<hz*.86&&i+offset<left.length;i++){
        const t=i/hz,noise=2*random()-1;
        fast+=.225*(noise-fast);low+=.034*(fast-low);
        diffuse+=.025*(low-diffuse);
        sparks*=.986;
        if(t>.085&&random()<.0031)sparks=.32*random();
        const thump=Math.sin(tau*(pitch*t-8*t*t))*.34*Math.exp(-14*t);
        const depth=(low*3.1-diffuse*2.3)*Math.exp(-5.1*t);
        const flutter=fast*(.34*Math.exp(-23*t)+sparks*Math.exp(-4*t));
        const sample=level*(thump+depth+flutter)*smooth(0,.004,t)*(1-smooth(.64,.86,t));
        left[offset+i]+=sample*(1-pan);
        right[offset+i]+=sample*(1+pan);
      }
    }
    return clip;
  }
  function hush(){
    if(rumble){rumble.stop();rumble.disconnect();rumble=null;}
  }
  function sound(t){
    if(!ambientEnabled||document.hidden||t>=duration){hush();return;}
    if(rumble||!audioContext||audioContext.state!=='running'||t<-.22)return;
    track??=valleyEchoes();
    const source=audioContext.createBufferSource();
    source.buffer=track;source.connect(audioContext.destination);
    source.start(audioContext.currentTime+Math.max(0,-t),Math.max(0,t));
    rumble=source;
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hush()});
  function cancel(){
    if(!saved)return;
    hush();Object.assign(pose,saved);saved=null;groupSky.visible=false;
    if(lamp){lamp.color.copy(winterLight);lamp.intensity=brightness;}
    delete document.body.dataset.fireworks;
    updateCamera();recordActivity();
  }
  function start(){
    if(saved)return;
    stopMotion();keystrokes.clear();hold=null;mouse=null;spinVelocity=0;hoverPhoto=-1;
    byId('target').hidden=true;
    saved={...pose};time=0;art??=build();art.visible=true;recordActivity();tick(0);
  }
  function tick(dt){
    if(!saved)return;
    time+=Math.max(0,dt);
    const t=time-rise;
    sound(t);
    if(t>=duration+returnTime){cancel();return;}
    const phase=t<0?'approach':t<duration?'show':'return';
    if(document.body.dataset.fireworks!==phase)document.body.dataset.fireworks=phase;
    const u=phase==='approach'?time/rise:phase==='show'?1:1-(t-duration)/returnTime;
    const turn=smooth(.03,.92,u),lean=smooth(.1,1,u);
    const portrait=1-smooth(.54,1.11,camera.aspect);
    const setback=.96-.276*portrait;
    groupSky.position.z=rear+setback;
    pose.x=lerp(saved.x,wx,lean);
    pose.z=lerp(saved.z,rear+setback,lean);
    pose.y=lerp(saved.y,groupSky.position.y,turn);
    pose.yaw=saved.yaw+wrap(-saved.yaw)*turn;
    pose.pitch=lerp(saved.pitch,groupSky.rotation.x,turn);
    updateCamera();
    clock.value=t;narrow.value=portrait;size.value=renderer.domElement.height;
    dusk.value=smooth(.02,.95,u);
    if(lamp){
      let energy=0;
      const light=wash.value.set(0,0,0);
      for(const [at,,,r,,k] of cue)if(at<t){
        const [red,green,blue]=palette[k][0],f=r*.40*Math.exp(-3.9*(t-at));
        light.x+=red*f;light.y+=green*f;light.z+=blue*f;
        energy+=r*3.45*Math.exp(-5.4*(t-at));
      }
      lamp.intensity=brightness*(1-.59*dusk.value+.66*energy);
      lamp.color.copy(winterLight);
      if(energy>.001){
        const f=1/Math.max(.003,light.x,light.y,light.z);
        lamp.color.lerp({r:light.x*f,g:light.y*f,b:light.z*f},Math.min(1,energy*.85));
      }
    }
  }
  return {prepare(){art??=build()},start,cancel,tick,get active(){return saved!==null;}};
})();
