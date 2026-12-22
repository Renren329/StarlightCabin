// Thirty-six moments of an offline Mantaflow wood-gas simulation. A frame has
// 28 depth slices in the atlas. Interpolating space and time keeps convection
// continuous and the flames can pass behind individual logs and grate bars.
const flameField=tex['fire-volume'];
flameField.colorSpace=T.NoColorSpace;flameField.flipY=false;flameField.generateMipmaps=false;
flameField.minFilter=T.LinearFilter;flameField.magFilter=T.LinearFilter;flameField.anisotropy=1;
const fireSlices=32,fireCloud=new T.BufferGeometry(),sliceVertices=[],sliceIndices=[];
for(let i=0;i<fireSlices;i++){
  const fraction=(i+.5)/fireSlices;
  sliceVertices.push(-1,-1,fraction,1,-1,fraction,1,1,fraction,-1,1,fraction);
  const k=i*4;sliceIndices.push(k,k+1,k+2,k,k+2,k+3);
}
fireCloud.setAttribute('position',new T.Float32BufferAttribute(sliceVertices,3));fireCloud.setIndex(sliceIndices);
const fireVolume=new T.ShaderMaterial({
  uniforms:{field:{value:flameField},t:firePhase},
  transparent:true,depthTest:true,depthWrite:false,
  vertexShader:`
    varying vec3 volumeCoord;varying float interval;
    void main(){
      vec3 halfSize=vec3(.548,.401,.253);
      vec3 view=normalize(cameraPosition-modelMatrix[3].xyz);
      vec3 right=normalize(cross(vec3(0.,1.,0.),view)),up=cross(view,right);
      float depth=dot(abs(view),halfSize);
      vec3 samplePos=(position.z*2.-1.)*depth*view+
        position.x*dot(abs(right),halfSize)*right+position.y*dot(abs(up),halfSize)*up;
      volumeCoord=samplePos/(2.*halfSize)+.5;
      interval=2.*depth/${fireSlices.toFixed(1)};
      gl_Position=projectionMatrix*modelViewMatrix*vec4(samplePos,1.);
    }`,
  fragmentShader:`
    varying vec3 volumeCoord;varying float interval;uniform float t;uniform sampler2D field;
    float layer(float frame,float z,vec2 xy){
      float tile=frame*28.+z;
      vec2 offset=vec2(mod(tile,32.),floor(tile/32.));
      return texture2D(field,(offset+(xy*79.+.5)/80.)/32.).r;
    }
    float flameAt(float frame,vec3 p){
      float z=p.z*27.,low=floor(z);
      return mix(layer(frame,low,p.xy),layer(frame,min(27.,low+1.),p.xy),fract(z));
    }
    void main(){
      vec3 p=volumeCoord;
      if(any(lessThan(p,vec3(.0)))||any(greaterThan(p,vec3(1.))))discard;
      float ripple=.005*sin(43.*p.y-5.2*t+18.*p.z)+.003*sin(85.*p.y+19.*p.x-8.9*t);
      p.x+=ripple*smoothstep(.04,.35,p.y);p.z+=.006*sin(49.*p.y-5.*t+15.*p.x);
      float frame=mod(3.+t*11.5,36.),aFrame=floor(frame);
      float fuel=mix(flameAt(aFrame,p),flameAt(mod(aFrame+1.,36.),p),fract(frame));
      float burn=pow(smoothstep(.16,.96,fuel),1.93);
      float opacity=1.-exp(-interval*burn*49.);
      if(opacity<.0012)discard;
      float bright=smoothstep(.28,1.,fuel)*(1.-.25*smoothstep(.14,.81,p.y));
      vec3 radiance=vec3(1.,mix(.039,.68,bright*bright*bright),mix(.002,.14,pow(bright,6.)));
      gl_FragColor=vec4(radiance,opacity);
      #include <colorspace_fragment>
    }`
});
fireCloud.boundingSphere=new T.Sphere(V(),.73);
const flames=mesh(scene,fireCloud,fireVolume,fireX,.66,rear+.403);
const sparkCount=13,fireAshGeom=new T.BufferGeometry(),ashPos=new Float32Array(sparkCount*3);
fireAshGeom.setAttribute('position',new T.BufferAttribute(ashPos,3));
const ash=new T.Points(fireAshGeom,new T.PointsMaterial({color:0xffa059,size:.007,map:radialMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
ash.frustumCulled=false;scene.add(ash);
const winterPos=new Float32Array(300*3),winterVel=[];
for(let i=0;i<300;i++){winterPos[3*i]=rand(-6,3);winterPos[3*i+1]=rand(-.4,4.8);winterPos[3*i+2]=rand(rear-3.50,rear-.22);winterVel.push(rand(.05,.20));}
const snowGeom=new T.BufferGeometry();snowGeom.setAttribute('position',new T.BufferAttribute(winterPos,3));
const snow=new T.Points(snowGeom,new T.PointsMaterial({color:0xe3efff,size:.015,map:radialMap,transparent:true,opacity:.80,depthWrite:false}));
scene.add(snow);

function updateScene(t,dt,reveal,hoverPhoto,reduced){
  const time=reduced?0:t;
  updateTree(t,dt,reveal,hoverPhoto,reduced);
  const sounding=isHearthTrackPlaying();
  clockwork.lid.rotation.x=lerp(clockwork.lid.rotation.x,sounding?-1.58:boxOpened?-1.25:0,1-Math.exp(-dt*4.9));
  if(sounding&&!reduced){clockwork.roller.rotation.x+=dt*2.3;clockwork.key.rotation.x-=dt*.64;}
  firePhase.value=time;
  cabinLanterns.uniforms.unit.value=renderer.domElement.height*.68/Math.tan(camera.fov*Math.PI/360);
  fireLight.intensity=7.2+Math.sin(time*4.2)*.28+Math.sin(time*8.6)*.11;
  for(let i=0;i<sparkCount;i++){
    const life=(time*(.19+.023*Math.sin(i))+i*.618)%1;
    ashPos[i*3]=fireX+.30*Math.sin(i*4.31)+Math.sin(i+life*5)*life*.074;
    ashPos[i*3+1]=life<.14||life>.76?-5:.31+life*(.59+.20*Math.sin(i*2.25));
    ashPos[i*3+2]=rear+.400+.103*Math.sin(i);
  }
  fireAshGeom.attributes.position.needsUpdate=true;
  if(!reduced) {
    for(let i=0;i<winterVel.length;i++){
      winterPos[i*3+1]-=winterVel[i]*dt;
      winterPos[i*3]+=.031*Math.cos(i+time*.37)*dt;
      if(winterPos[i*3+1]<-.4)winterPos[i*3+1]=4.8;
    }
    snowGeom.attributes.position.needsUpdate=true;
  }
}

// Tungsten filaments, diffraction and a soft glow on the timbers in one draw.
const cabinLanterns=(()=>{
  const loc=[],params=[];
  const add=(p,r,light=1)=>{loc.push(...p.toArray());params.push(r,loc.length*7.119,light);};
  for(let i=0;i<22;i++){
    const a=i*tau/22;
    add(V(fireX+Math.cos(a)*.38,2.71+Math.sin(a)*.393,rear+.608+.016*Math.sin(3*a)),.19,i%3?.79:1);
  }
  for(let i=0;i<9;i++){const p=hearthSwag((i+.5)/9);p.z+=.137;add(p,.346,.91);}
  for(let i=0;i<14;i++){const p=windowPath((i+.5)/14);p.z+=.127;p.y-=.025*Math.sin(i*1.3);add(p,.255);}
  for(const k of [-1,1]){
    for(let i=0;i<=52;i++){
      const s=i/52,y=ceil-.16+(ridge-ceil)*s-.11*Math.abs(Math.sin(s*3.14*3));
      add(V(k*(halfRoom-.11)*(1-s),y,rear+.34),i%6?.235:.30,i%6?.79:1);
    }
    for(let j=0;j<3;j++){
      const len=[.45,.89,.50][j],u=(j+.5)/6;
      const base=V(k*(halfRoom-.11)*(1-u),ceil-.16+(ridge-ceil)*u-.11,rear+.34);
      for(let i=1;i<8;i++)add(base.clone().add(V(0,-i*len/8,0)),.062,.45);
      const centre=base.clone().add(V(0,-len,0));
      for(let a=0;a<10;a++){
        const starPt=i=>V(.18*Math.sin(i*Math.PI/5),.18*Math.cos(i*Math.PI/5),0).multiplyScalar(i%2?.40:1);
        for(let j=0;j<7;j++)add(centre.clone().add(starPt(a).lerp(starPt(a+1),j/7)),.089,.92);
      }
      add(centre,.51,.65);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(loc,3));geo.setAttribute('strand',new T.Float32BufferAttribute(params,3));
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:firePhase,unit:{value:500}},
    vertexShader:`attribute vec3 strand;uniform float unit,time; varying float glow;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(strand.x*unit/max(.45,-p.z),1.9,127.);
        glow=strand.z*(.86+.14*sin(strand.y+time*1.2));
      }`,
    fragmentShader:`varying float glow;
      void main(){
        vec2 p=gl_PointCoord-.5;float d=dot(p,p);if(d>.25)discard;
        float core=exp(-660.*d),flare=exp(-87.*d),mist=exp(-18.*d);
        vec3 c=vec3(1.,.48,.104)*(.25*mist+.55*flare)+vec3(1.,.94,.74)*1.54*core;
        gl_FragColor=vec4(c,glow);
      }`});
  const points=new T.Points(geo,m);scene.add(points);points.renderOrder=4;
  return m;
})();
