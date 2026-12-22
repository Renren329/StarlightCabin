// Smooth upholstery, turned wood and draped linen are modeled as surfaces in the room.
function gridSurface(parent,columns,rows,position,mat){
  const coords=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,v=j/rows;coords.push(...position(u,v));uv.push(u,v);
    if(i===columns||j===rows)continue;
    const a=j*(columns+1)+i,b=a+1,c=a+columns+1;
    indices.push(a,b,c,b,c+1,c);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();return mesh(parent,geometry,mat);
}
function turned(parent,x,y,z,profile,material,sides=26){
  return mesh(parent,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),sides),material,x,y,z);
}
function pipingCurve(parent,points,radius,mat,closed=false){
  const path=new T.CatmullRomCurve3(points.map(p=>V(...p)),closed,'centripetal');
  return mesh(parent,new T.TubeGeometry(path,Math.max(12,points.length*3),radius,6,closed),mat);
}
function sewPillow(parent,x,y,z,w,h,depth,mat){
  const object=group(parent,x,y,z);
  const surface=(u,v,front)=>{
    const sx=u*2-1,sy=v*2-1;
    const nx=sx*(1-.105*Math.pow(Math.abs(sy),4)),ny=sy*(1-.105*Math.pow(Math.abs(sx),4));
    const loft=Math.pow(Math.max(0,(1-sx*sx)*(1-sy*sy)),.42);
    const wrinkle=.0055*Math.cos(sx*24+sy*3)*Math.pow(Math.abs(sy),2);
    return [nx*w/2,ny*h/2,(front?1:-1)*(depth*.042+depth*.50*loft+wrinkle*loft)];
  };
  gridSurface(object,28,22,(u,v)=>surface(u,v,true),mat);
  gridSurface(object,28,22,(u,v)=>surface(1-u,v,false),mat);
  const seam=[];
  for(let i=0;i<9;i++)seam.push(surface(i/9,0,true));
  for(let i=0;i<9;i++)seam.push(surface(1,i/9,true));
  for(let i=0;i<9;i++)seam.push(surface(1-i/9,1,true));
  for(let i=0;i<9;i++)seam.push(surface(0,1-i/9,true));
  pipingCurve(object,seam,.0065,mat,true);return object;
}
function readingChair(parent){
  const chair=group(parent,-2.68,0,-.08);chair.rotation.y=.47;
  // glTF uses upper-left UVs. Keep its varnished frame and upholstered seat in one atlas.
  for(const key of ['bergere','bergere-normal','bergere-rough','heirloom-cushion','heirloom-cushion-normal']){
    tex[key].flipY=false;
  }
  const upholstery=standard(0xfffaf1,{map:tex.bergere,normalMap:tex['bergere-normal'],
    normalScale:new T.Vector2(.92,-.92),roughnessMap:tex['bergere-rough'],roughness:.91,envMapIntensity:.62});
  mesh(chair,chairGeometry('frame'),upholstery);
  const cushion=standard(0xe8dfca,{map:tex['heirloom-cushion'],normalMap:tex['heirloom-cushion-normal'],
    normalScale:new T.Vector2(.57,-.57),roughness:.94});
  const pillow=mesh(chair,chairGeometry('cushion'),cushion,-.116,.572,-.059);
  pillow.rotation.set(-.48,.08,.082);
  const wool=standard(0xfff8e6,{map:tiledTexture(tex['heirloom-plaid'],1.16,3.05),
    normalMap:tiledTexture(tex['heirloom-plaid-normal'],1.16,3.05),
    normalScale:new T.Vector2(.47,.47),side:T.DoubleSide,roughness:.98});
  mesh(chair,chairGeometry('throw'),wool);
  const fringe=[0x766345,0x5a3932,0x485344].map(color=>standard(color,{roughness:1}));
  for(let i=0;i<throwFringeEdge.length;i++){
    const [x,y,z]=throwFringeEdge[i],fall=.031+.016*Math.sin(i*7.78)**2;
    const dx=.008*Math.cos(i*2.5),dz=.009*Math.sin(i*3.8);
    const mid=[x+.002+dx*.33,y-fall*.49,z+dz*.67];
    const end=[x-.002+dx,y-fall,z+dz];
    rod(chair,[x,y,z],mid,.0027,fringe[i%3],.0022,5);
    rod(chair,mid,end,.0022,fringe[i%3],.0008,5);
  }
  contact(-2.68,-.08,1.57,1.42);return chair;
}
function clothCurtain(x,sign){
  const panel=group(room,x,0,rear+.241);
  const material=standard(0xd5c7af,{map:tiledTexture(tex.wool,.75,2.63),side:T.DoubleSide,roughness:.97});
  const lining=standard(0xd4c6aa,{roughness:.98,side:T.DoubleSide});
  const tieY=sign===1?1.71:1.84,hemY=sign===1?.866:.92;
  const top=2.97, phase=sign===1?.24:.87;
  function pleats(u,v){
    const y=lerp(hemY,top,v),distance=Math.abs(y-tieY);
    const spread=Math.min(1,distance/(y>tieY?top-tieY:tieY-hemY));
    const width=.091+(y>tieY?.32:sign===1?.30:.24)*Math.pow(spread,.81);
    const bias=phase+v*.86+Math.sin(v*3.9+phase)*.31;
    const fold=Math.cos(u*9.5*Math.PI+bias)+.18*Math.sin(u*19*Math.PI+bias);
    const scallop=(.022*fold+.044*(u-.18)**2)*Math.pow(1-v,5);
    return [sign*(u*width-.065+.032*Math.sin(v*3.3+phase)),y+scallop,
      fold*(.014+.034*spread)+.027*Math.sin(v*4.5+phase)+.039*spread*u*u];
  }
  gridSurface(panel,46,42,pleats,material);
  // The turned hem catches the side light; it follows the weight of each fold.
  gridSurface(panel,46,2,(u,v)=>{
    const a=pleats(u,.008+v*.010);return [a[0],a[1],a[2]+.0018];
  },lining);
  const cord=([xx,yy,zz])=>[sign*xx,tieY+yy,zz];
  pipingCurve(panel,[[-.059,.015,.018],[-.006,-.008,.040],[.049,-.006,.049],[.088,.012,.015]].map(cord),.0064,gold);
  pipingCurve(panel,[[.050,-.008,.045],[.065,-.040,.058],[.063,-.100,.056]].map(cord),.0036,gold);
  turned(panel,sign*.063,tieY-.149,.056,[[.010,0],[.018,.006],[.006,.040],[.007,.052]],gold,14);
}

// The holiday foliage is made of overlapping curved fir cuttings. Each cutting has
// its own silhouette in the alpha channel, so there are real gaps between needles.
function holidayMaterials(){
  let seed=123524;
  function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  // Two trimmed fir sprays from Poly Haven's CC0 Fir Tree 01 twig atlas.
  tex['fir-coverage'].colorSpace=T.NoColorSpace;
  const knit=canvasTexture(256,256,(c,w,h)=>{
    c.fillStyle='#e2dace';c.fillRect(0,0,w,h);
    for(let j=0;j<64;j++)for(let i=-1;i<65;i++){
      const x=i*4+(j%2)*2,y=j*4;
      c.strokeStyle=noise()>.5?'#c9c1b6':'#f4ede0';c.lineWidth=1;
      c.beginPath();c.moveTo(x-1.7,y-.7);c.lineTo(x,y+2);c.lineTo(x+1.5,y-.7);c.stroke();
    }
  });
  const ribbon=standard(0x72202c,{map:knit,bumpMap:knit,bumpScale:.0007,roughness:.76,side:T.DoubleSide});
  const fir=plain(0xacc9a8,{map:tex['fir-sprigs'],alphaMap:tex['fir-coverage'],alphaTest:.38,side:T.DoubleSide,toneMapped:false});
  return {noise, fir, ribbon, knit,
    needlesShadow:standard(0x244534,{roughness:1}),
    berry:standard(0x8b2831,{roughness:.38}),berryDark:standard(0x66222c,{roughness:.43}),
    brass:standard(0xd4a55d,{metalness:.80,roughness:.29,envMapIntensity:.75,side:T.DoubleSide}),
    coneScales:standard(0x815e41,{roughness:.94,side:T.DoubleSide}),
    copper:standard(0x764631,{metalness:.48,roughness:.38})};
}

function firCutting(parent,start,end,width,roll=0){
  const stem=V().subVectors(end,start),dir=stem.clone().normalize();
  const side=V(-dir.y,dir.x,0).normalize().applyAxisAngle(dir,roll);
  const face=V().crossVectors(dir,side).normalize();
  const pt=V();
  const spray=gridSurface(parent,4,2,(u,v)=>{
    const rise=Math.sin(u*Math.PI)*(.35+.65*(1-Math.abs(v*2-1)))*width*.13;
    return pt.copy(start).addScaledVector(stem,u).addScaledVector(side,(v-.5)*width).addScaledVector(face,rise).toArray();
  },holiday.fir);
  const uv=spray.geometry.attributes.uv,variant=holiday.noise()<.48?0:.5;
  for(let i=0;i<uv.count;i++)uv.setY(i,variant+.004+uv.getY(i)*.492);
}

function winterBerries(parent,at,scale){
  const n=holiday.noise;
  for(let j=0;j<7;j++){
    const a=j*2.4+n()*.35,rad=(.010+.027*n())*scale;
    const x=at.x+rad*Math.cos(a),y=at.y+rad*Math.sin(a),z=at.z+n()*.017*scale;
    const m=j===1?holiday.berryDark:holiday.berry;
    const r=(.0064+.0041*n())*scale;
    ellipsoid(parent,x,y,z,r,r*1.07,r,m);
  }
}

// Distribute sheaves in different planes; the outer shoots splay clear of the backing binding.
function pineSwag(parent,path,count,size,closed=false){
  const n=holiday.noise;
  const stem=Array.from({length:count+1},(_,i)=>path(i/count));
  pipingCurve(parent,(closed?stem.slice(0,-1):stem).map(v=>v.toArray()),size*.115,holiday.needlesShadow,closed);
  for(let i=0;i<count;i++){
    const u=(i+.4)/count,base=path(u);
    const tangent=path(Math.min(.9999,u+.001)).sub(path(Math.max(.0001,u-.001))).normalize();
    const radial=V(-tangent.y,tangent.x,0).normalize();
    for(const side of [-1,1]){
      const end=base.clone().addScaledVector(tangent,size*(1.02+n()*.54))
        .addScaledVector(radial,side*size*(.35+.53*n()));
      end.z+=size*(n()*.64+.08);
      firCutting(parent,base,end,size*(.73+n()*.26),side*(.25+n()*.85));
    }
    if(i%2===0){
      const end=base.clone().addScaledVector(tangent,size*.76);
      end.z+=size*(.48+.28*n());
      firCutting(parent,base,end,size*.78,n()-.5);
    }
    if(i%5===1){
      const pos=base.clone().addScaledVector(radial,size*(.04+.42*n()));
      pos.z+=size*.59;winterBerries(parent,pos,size/.16);
    }
  }
}

function velvetBow(parent,at,size,fabric=holiday.ribbon){
  const g=group(parent,...at);g.scale.setScalar(size);
  for(const s of [-1,1]){
    const curl=new T.CatmullRomCurve3([
      V(s*.01,.015,.01),V(s*.35,.25,.14),V(s*.79,.37,-.015),
      V(s*.72,.13,-.18),V(s*.38,-.035,-.10),V(0,.005,0)
    ]);
    gridSurface(g,25,5,(u,v)=>{
      const p=curl.getPoint(u),normal=curl.getTangent(u),w=(.073+.22*Math.sin(Math.PI*u))*(v-.5);
      p.x-=normal.y*w;p.y+=normal.x*w;p.z+=w*.70*Math.sin(tau*u)+.032*Math.cos(v*tau)*Math.sin(Math.PI*u);
      return p.toArray();
    },fabric);
    const tail=new T.CatmullRomCurve3([V(s*.03,.005,.03),V(s*.22,-.32,.03),
      V(s*.19,-.62,-.04),V(s*(s<0?.40:.34),s<0?-.94:-1.14,.04)]);
    gridSurface(g,16,5,(u,v)=>{
      const p=tail.getPoint(u),w=.20*(.52+.48*Math.min(1,u*4));
      p.x+=(v-.5)*w;p.y+=Math.max(0,1-Math.abs(v*2-1))*.095*Math.pow(u,22);
      p.z+=.056*Math.sin(3.5*u+(v-.5)*2)+.018*Math.cos(v*tau);
      return p.toArray();
    },fabric);
  }
  const knot=ellipsoid(g,0,0,.08,.13,.115,.106,fabric);knot.rotation.z=-.23;
  return g;
}

function hangingBell(p,x,y,z,size,angle){
  const bell=group(p,x,y,z);bell.rotation.z=angle;bell.scale.setScalar(size);
  const ring=mesh(bell,new T.TorusGeometry(.065,.012,5,13),holiday.brass,0,-.062,0);
  ring.rotation.y=.2;
  turned(bell,0,-.44,0,[[.218,0],[.225,.020],[.197,.055],[.156,.118],[.139,.211],[.119,.271],[.056,.311],[.013,.315]],holiday.brass,24);
  ellipsoid(bell,0,-.443,0,.040,.045,.040,holiday.copper);
}

function paperStar(p,x,y,z,r,material){
  const a=[],uv=[];const tip=i=>{const theta=Math.PI/2+i*Math.PI/5,rad=i%2?r*.42:r;return [Math.cos(theta)*rad,Math.sin(theta)*rad,0];};
  for(let i=0;i<10;i++){
    a.push(0,0,r*.29,...tip(i),...tip(i+1),0,0,-r*.19,...tip(i+1),...tip(i));
    uv.push(.5,.5,0,0,1,1,.5,.5,1,1,0,0);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  return mesh(p,geo,material,x,y,z);
}

// A low-resolution view from the sash captures the actual furnished room. Project
// it onto the glazing at a finite depth, so the reflection shifts as you walk.
function winterWindowGlass(){
  const lens=new T.PerspectiveCamera(110,1.75,.39,18);
  lens.position.set(wx,wy,rear+.19);
  lens.lookAt(wx,wy,rear+3);lens.updateMatrixWorld(true);
  const viewProjection=new T.Matrix4().multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
  // The previous single exposure used to interrupt the opening walk while
  // compiling a second set of materials. Rebuild it with qa/bake-glazing.cjs.
  const exposure=tex['window-radiance'];
  if(exposure){
    exposure.minFilter=exposure.magFilter=T.LinearFilter;
    exposure.generateMipmaps=false;exposure.anisotropy=1;
  }
  const glass=new T.ShaderMaterial({
    uniforms:{inside:{value:exposure||null},projection:{value:viewProjection},ready:{value:exposure?1:0},
      sash:{value:new T.Vector2(ww,wh)},frostMap:{value:tex.frost}},
    transparent:true,depthWrite:false,side:T.FrontSide,
    vertexShader:`varying vec3 pane;varying vec2 paneUV;
      void main(){paneUV=uv;pane=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pane,1.);}`,
    fragmentShader:`varying vec3 pane;varying vec2 paneUV;uniform sampler2D inside,frostMap;
      uniform mat4 projection;uniform float ready;uniform vec2 sash;
      void main(){
        vec2 paneId=floor(paneUV*vec2(3.,2.)),cell=fract(paneUV*vec2(3.,2.));
        vec2 glassSize=sash/vec2(3.,2.),putty=vec2(.029,.030);
        vec2 paneCoord=clamp((cell*glassSize-putty)/(glassSize-2.*putty),0.,1.);
        vec2 edgeDist=min(paneCoord,1.-paneCoord);
        float grain=sin(pane.y*13.+paneId.x*1.7)*.0009+sin(pane.x*8.+pane.y*3.)*.0008;
        vec3 normal=normalize(vec3(grain,.0013*sin(pane.y*11.+pane.x*2.),1.));
        vec3 ray=reflect(normalize(pane-cameraPosition),normal);
        // Project the reflected ray to the real reading lamp's depth. Its
        // double image is the weak rear-surface reflection of a 3 mm pane.
        float distanceToLamp=(-.94-pane.z)/max(.04,ray.z);
        vec4 clip=projection*vec4(pane+ray*distanceToLamp,1.);
        vec2 uv=.5+.5*clip.xy/clip.w;
        float coverage=smoothstep(0.,.07,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
        vec3 roomLight=mix(texture2D(inside,uv).rgb,texture2D(inside,uv+ray.xy*.0019).rgb,.18);
        float grazing=1.-clamp(ray.z,0.,1.);
        float reflectance=.115+.40*pow(grazing,4.);
        // Condensation forms a broad, uneven lens at each cold corner and
        // individual frost crystal fronds closer to the wooden glazing bead.
        vec2 cold=edgeDist*vec2(1.2,.93);
        float patchNoise=.97+.10*sin(pane.x*16.+pane.y*9.)+.07*sin(pane.y*29.-pane.x*11.);
        float mist=.265*exp(-dot(cold,cold)*150.*patchNoise);
        mist+=.073*exp(-min(edgeDist.x,edgeDist.y)*30.)*(.75+.25*sin(pane.x*13.+pane.y*7.));
        vec2 frondUV=mod(paneId.x+paneId.y,2.)>.5?1.-paneCoord:paneCoord;
        float crystals=texture2D(frostMap,frondUV).g;
        float frost=clamp(mist+crystals*.41,0.,.64);
        vec3 reflection=mix(vec3(.10,.135,.17),roomLight*1.65,ready*coverage);
        float alpha=reflectance+frost*(1.-reflectance);
        vec3 frostLight=mix(vec3(.32,.38,.45),vec3(.49,.49,.44),.25*(1.-paneUV.y));
        vec3 result=(reflection*reflectance*(1.-frost)+frostLight*frost)/alpha;
        gl_FragColor=vec4(result,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  return glass;
}
