// The cabin, including its window, fire and furniture, always keeps its depth.
// Only lower the exposure a little while the tree gives off its own light.
function makeRoomExposure(amount){
  return new T.ShaderMaterial({
    uniforms:{amount,extraShade:{value:0}},transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy*2.,0.,1.);}`,
    fragmentShader:`uniform float amount,extraShade;varying vec2 coord;
      void main(){
        float edge=smoothstep(.06,.71,length(coord-.50));
        vec3 dusk=mix(vec3(.056,.027,.014),vec3(.035,.051,.131),amount);
        float shade=extraShade+amount*(.165+.132*edge);
        gl_FragColor=vec4(dusk,min(.33,shade));
      }`
  });
}
