// During the overture, the room sends a little of its light to the tree.
// A single draw call. The outer trails follow curved paths in object space.
const birthAir=(()=>{
  const count=2630,geometry=new T.BufferGeometry();
  const seed=new Float32Array(count*4),start=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    const a=layoutNoise(i,4)*tau,r=2.65+layoutNoise(i,5)*2.95;
    start.set([Math.sin(a)*r,.14+4.18*layoutNoise(i,6),Math.cos(a)*r],i*3);
    seed.set([layoutNoise(i,7),layoutNoise(i,8),layoutNoise(i,9),layoutNoise(i,10)],i*4);
  }
  geometry.setAttribute('position',new T.BufferAttribute(start,3));
  geometry.setAttribute('seed',new T.BufferAttribute(seed,4));
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{beat:{value:0},pixels:treePixelScale},
    vertexShader:`
      uniform float beat,pixels;
      attribute vec4 seed;
      varying vec3 hue;
      varying float alpha;
      ${risingPathGLSL}
      void main(){
        float t=seed.x;
        float a=seed.z*6.283185;
        vec3 p=position;
        float fire=0.;
        float size=.007+.011*seed.w;
        if(seed.y<.62){
          float value=.085+.852*t;
          float fly=(beat-value*7.+1.18+seed.w*.32)/2.18;
          fly=clamp(fly,.0,1.);
          float turn=smoothstep(.0,1.,fly);
          vec3 tip=risingPath(value);
          float curl=sin(turn*3.14159);
          p=mix(p,tip,turn)+curl*vec3(.38*position.z,.21+.46*seed.w,-.38*position.x);
          p+=vec3(sin(a+turn*4.),cos(a+turn*7.),.64*sin(a))*seed.x*.22;
          fire=smoothstep(.0,.27,fly)*(1.-smoothstep(.65,1.,fly));
          hue=mix(vec3(.42,.82,1.),vec3(1.,.80,.51),seed.w);
        }else{
          // The first and last chimes shed fine sparks down the outside.
          float u=beat-mix(6.94,15.96,step(.791,seed.y))-t*.56;
          float duration=mix(1.93,1.54,step(.791,seed.y));
          float f=clamp(u/duration,.0,1.);
          float r=(.48+2.31*seed.w)*sin(f*2.17);
          float phi=a+f*(.27+.72*seed.x);
          p=vec3(r*sin(phi),5.77+f*(.61+1.44*t)-f*f*(6.13+1.82*seed.w),r*cos(phi));
          hue=mix(vec3(1.,.53,.21),vec3(1.,.98,.72),t);
          fire=smoothstep(.0,.16,f)*(1.-smoothstep(.38,1.,f));
          size*=1.43;
        }
        vec4 m=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*m;
        float sparkle=pow(.5+.5*cos(beat*(4.+t*4.)+a),4.);
        alpha=fire*(.19+.64*sparkle)*smoothstep(.0,.64,beat+.40)*(1.-smoothstep(16.81,17.48,beat));
        gl_PointSize=clamp(size*pixels*(1.06+sparkle*.84)/max(.46,-m.z),1.55,13.);
      }`,
    fragmentShader:`
      varying vec3 hue;varying float alpha;
      void main(){
        vec2 c=(gl_PointCoord-.5)*2.;
        float r=dot(c,c);
        if(r>1.)discard;
        float s=exp(-r*7.)+.16*exp(-r*2.4);
        gl_FragColor=vec4(hue,alpha*s);
      }`
  });
  const points=new T.Points(geometry,material);points.frustumCulled=false;points.renderOrder=4;
  tree.add(points);
  return points;
})();
function lightBloom(color){
  const m=new T.SpriteMaterial({map:radialMap,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const s=new T.Sprite(m);tree.add(s);s.renderOrder=5;return s;
}
const crownBloom=lightBloom(0xffaf48),emberBloom=lightBloom(0xffac4b);
const openingHalo=plane(tree,0,.017,0,4.73,4.73,glowMat(0xffad4c));
openingHalo.rotation.x=-Math.PI/2;openingHalo.renderOrder=1;
const roomExposure={value:0};
duskM.uniforms.extraShade=roomExposure;
function choreographLight(beat,p,flare,burst,reduced){
  const live=!reduced&&p>0&&p<1;
  birthAir.visible=live;birthAir.material.uniforms.beat.value=beat;
  roomExposure.value=live?.18*smooth(0,.122,p)*(1-smooth(.77,1,p)):0;
  const strike=Math.exp(-9*(beat-Math.round(beat))**2);
  crownBloom.position.copy(crown.position);
  crownBloom.visible=crown.visible;
  crownBloom.scale.setScalar(.74+.68*flare+.31*(1-smooth(.095,.44,p)));
  crownBloom.material.opacity=(.125+.158*flare+(live?.027*strike:0))*(1-smooth(.03,.59,burst))*smooth(0,.032,p);
  emberBloom.visible=live&&goldTip.visible;
  emberBloom.position.copy(goldTip.position);
  emberBloom.scale.setScalar(.85+.24*strike);
  emberBloom.material.opacity=.129*smooth(7.,7.32,beat)*(1-smooth(15.88,16.35,beat));
  openingHalo.visible=live;
  if(live){
    const flash=.23*Math.exp(-((beat-.11)**2)*1.12)+.16*Math.exp(-((beat-9.06)**2)*2.55)+.115*Math.exp(-((beat-16.72)**2)*5.4);
    openingHalo.material.opacity=flash*smooth(0,.034,p)*(1-smooth(.962,1,p));
  }
}
