const T = THREE;
const byId = id => document.getElementById(id);
const stage = byId('stage');
const clamp = T.MathUtils.clamp;
const tau = Math.PI * 2;
const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
const lerp = T.MathUtils.lerp;
const smooth = (a,b,x) => T.MathUtils.smoothstep(x,a,b);
let randomState = 241225;
function rand(a=0,b=1) {
  randomState = (Math.imul(1664525, randomState)+1013904223) >>> 0;
  return a + (b-a)*randomState/4294967296;
}
// All the local PointLights in this scene use decay=2, no point-shadow maps.
// Use a compact loop on WebGL 2. Skip out-of-range lamps before the physical
// BRDF, keeping the same inverse-square attenuation and smooth cut-off.
// Forward the other materials, shadows and older GL drivers to Three's loop.
function localLampShader(){
  const chunks=T.ShaderChunk,lights=chunks.lights_fragment_begin;
  const a=lights.indexOf('#if ( NUM_POINT_LIGHTS'),b=lights.indexOf('#if ( NUM_SPOT_LIGHTS',a);
  if(a<0||b<a)return;
  const lamps=`
#if NUM_POINT_LIGHTS > 0 && defined( RE_Direct ) && defined( STANDARD ) && NUM_POINT_LIGHT_SHADOWS == 0 && !defined( LEGACY_LIGHTS )
  for(int lamp=0; lamp<NUM_POINT_LIGHTS; ++lamp){
    PointLight bulb=pointLights[lamp];
    vec3 toLamp=bulb.position-geometryPosition;
    float d2=dot(toLamp,toLamp);
    float range2=bulb.distance*bulb.distance;
    if(range2>0. && d2>=range2)continue;
    #ifndef USE_CLEARCOAT
      if(dot(geometryNormal,toLamp)<=0.)continue;
    #endif
    float falloff=1./max(.01,d2);
    if(range2>0.)falloff*=pow2(saturate(1.-pow2(d2/range2)));
    directLight.direction=normalize(toLamp);
    directLight.color=bulb.color*falloff;
    directLight.visible=true;
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
#else
`+lights.slice(a,b)+'\n#endif\n';
  chunks.lights_fragment_begin=lights.slice(0,a)+lamps+lights.slice(b);
}
const renderer = new T.WebGLRenderer({canvas:stage,antialias:true,alpha:false,powerPreference:'high-performance'});
if(renderer.capabilities.isWebGL2)localLampShader();
// Keep the full camera field, CSS controls and opened photos at native size.
// Only change the number of pixels shaded in the 3D canvas. A large external
// monitor should not multiply both dimensions by the Retina scale.
function pixelLimit(budget){
  return Math.min(devicePixelRatio||1,1.75,Math.sqrt(budget/Math.max(1,innerWidth*innerHeight)));
}
// Reserve bandwidth for the full-screen composited controls and MediaPipe.
// Keep the normal budget stable instead of reallocating MSAA surfaces as
// soon as the lights come on or a menu disappears.
const scenePixels=1220000,lowPixels=700000;
let maxPixelRatio=pixelLimit(scenePixels),minPixelRatio=pixelLimit(lowPixels);
const openingRatio=()=>maxPixelRatio;
renderer.setPixelRatio(openingRatio());
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;
const scene = new T.Scene();
scene.background = new T.Color(0x1b2531);
scene.fog = new T.FogExp2(0x39312f,.026);
const camera = new T.PerspectiveCamera(55,1,.035,50);
camera.rotation.order = 'YXZ';
const tx = -.12, tz = -1.18, height = 5.76, floorY=.024;
const architecture = new T.Group();
scene.add(architecture);
const standard = (color,options={}) => new T.MeshStandardMaterial({color,roughness:.78,envMapIntensity:.30,...options});
const plain = (color,options={}) => new T.MeshBasicMaterial({color,...options});
let finishTextures;
const assetsReady=new Promise(resolve=>{finishTextures=resolve;});
const assetManager=new T.LoadingManager(finishTextures);
let loadingQuarter=0;
assetManager.onProgress=(_,done,total)=>{
  const quarter=Math.floor(4*done/Math.max(1,total));
  if(quarter<=loadingQuarter)return;
  loadingQuarter=quarter;
  byId('loading').textContent=quarter>=4?'正在等第一场雪…':'正在布置小屋… '+(quarter*25)+'%';
};
const loader=new T.TextureLoader(assetManager);
const tex = {};
for (const [name, uri] of Object.entries(ASSETS)) {
  if(name.startsWith('photo-'))continue;
  const texture = loader.load(uri);
  texture.colorSpace = name==='occlusion'||name.endsWith('-radiance')||/-(normal|rough)$/.test(name) ? T.NoColorSpace : T.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(),8);
  tex[name] = texture;
}
function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const object = new T.Mesh(geometry,material);
  object.position.set(x,y,z); parent.add(object); return object;
}
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group(); g.position.set(x,y,z); parent.add(g); return g;
}
const cubeGeometry=new T.BoxGeometry(1,1,1);
function box(p,x,y,z,w,h,d,mat,round=0) {
  if(round)return mesh(p,new RoundedBoxGeometry(w,h,d,round<.011?1:2,round),mat,x,y,z);
  const m=mesh(p,cubeGeometry,mat,x,y,z);m.scale.set(w,h,d);return m;
}
function plane(p,x,y,z,w,h,mat) {
  return mesh(p,new T.PlaneGeometry(w,h),mat,x,y,z);
}
function flat(p,x,y,z,w,d,mat) {
  const m=plane(p,x,y,z,w,d,mat);m.rotation.x=-Math.PI/2;return m;
}
function cyl(p,x,y,z,rt,rb,h,mat,n=20) {
  return mesh(p,new T.CylinderGeometry(rt,rb,h,n),mat,x,y,z);
}
const spheres=[new T.SphereGeometry(1,10,6),new T.SphereGeometry(1,17,11),new T.SphereGeometry(1,26,16)];
function ellipsoid(p,x,y,z,rx,ry,rz,mat) {
  const radius=Math.max(rx,ry,rz);
  const m=mesh(p,spheres[radius<.031?0:radius<.19?1:2],mat,x,y,z);
  m.scale.set(rx,ry,rz);return m;
}
function rod(p,a,b,r,mat,endRadius=r,sides=9) {
  const av=V(...a),bv=V(...b),dir=bv.clone().sub(av);
  const m=mesh(p,new T.CylinderGeometry(endRadius,r,dir.length(),sides),mat);
  m.position.copy(av.add(bv).multiplyScalar(.5));
  m.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return m;
}
function tiledTexture(base,u,v) {
  const texture=base.clone();
  texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(u,v);texture.needsUpdate=true;return texture;
}
// Map masonry and wallpaper in metres, so a window opening doesn't restart the pattern.
// On a piece of timber its longest local dimension follows the grain, even on a rotated door.
function materialUVs(piece,geometry,material){
  const layout=material.userData.surfaceLayout;
  if(!layout)return;
  const wood=layout==='timber';
  if(wood&&piece.geometry.type!=='BoxGeometry'&&piece.geometry.type!=='RoundedBoxGeometry')return;
  const pos=geometry.attributes.position,norm=geometry.attributes.normal,uv=geometry.attributes.uv;
  const p=V(),n=V(),span=V(),origin=V().setFromMatrixPosition(piece.matrixWorld);
  let axes,phase;
  if(wood){
    if(!piece.geometry.boundingBox)piece.geometry.computeBoundingBox();
    piece.geometry.boundingBox.getSize(span).multiply(piece.scale);
    axes=['x','y','z'].sort((a,b)=>span[b]-span[a]);
    phase=Math.sin(origin.x*13.71+origin.y*17.23+origin.z*31.87);
  }
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i);n.fromBufferAttribute(norm,i);
    const face=Math.abs(n.y)>.68?'y':Math.abs(n.x)>Math.abs(n.z)?'x':'z';
    if(wood){
      p.multiply(piece.scale);
      const first=axes[0]===face?axes[1]:axes[0];
      const second=axes.find(a=>a!==first&&a!==face);
      uv.setXY(i,p[first]/1.48+phase,p[second]/1.48+phase*.63);
    }else{
      p.applyMatrix4(piece.matrixWorld);
      const size=material.userData.tileMetres;
      uv.setXY(i,(face==='x'?p.z:p.x)/size,(face==='y'?p.z:p.y)/size);
    }
  }
}
function canvasTexture(w,h,draw) {
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'),w,h);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;return texture;
}
const radialMap=canvasTexture(128,128,(c,w,h)=>{
  const grad=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
  for(const [s,a] of [[0,.94],[.23,.79],[.55,.39],[.8,.12],[1,0]])grad.addColorStop(s,'rgba(255,255,255,'+a+')');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
});
function glowMat(color,opacity=1,add=true){
  return new T.MeshBasicMaterial({map:radialMap,color,transparent:true,depthWrite:false,opacity,blending:add?T.AdditiveBlending:T.NormalBlending,toneMapped:false});
}
const contactMat=glowMat(0x170b09,.65,false);
function contact(x,z,w,d,y=.022){return flat(architecture,x,y,z,w,d,contactMat);}
function point(color,power,dist,x,y,z) {
  const l=new T.PointLight(color,power,dist,2);l.position.set(x,y,z);scene.add(l);return l;
}
function consolidate(root) {
  root.updateWorldMatrix(true,true);
  const buckets=new Map(),unique=new Set();
  root.traverse(o=>{
    if(!o.isMesh||Array.isArray(o.material))return;
    let group=buckets.get(o.material);
    if(!group)buckets.set(o.material,group={members:[],vertices:0});
    group.members.push(o);group.vertices+=o.geometry.index?.count??o.geometry.attributes.position.count;
    unique.add(o.geometry);
  });
  const result=new T.Group();result.userData.cabin=true;
  for(const [material,bucket] of buckets){
    const n=bucket.vertices,positions=new Float32Array(n*3),normals=new Float32Array(n*3),uvs=new Float32Array(n*2);
    let offset=0;
    for(const member of bucket.members){
      const source=member.geometry;
      const g=source.index?source.toNonIndexed():source.clone();
      materialUVs(member,g,material);
      g.applyMatrix4(member.matrixWorld);
      positions.set(g.attributes.position.array,offset*3);normals.set(g.attributes.normal.array,offset*3);
      uvs.set(g.attributes.uv.array,offset*2);offset+=g.attributes.position.count;g.dispose();
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setAttribute('normal',new T.BufferAttribute(normals,3));geometry.setAttribute('uv',new T.BufferAttribute(uvs,2));
    if(material.isMeshStandardMaterial&&tex.occlusion){
      geometry.setAttribute('localContact',new T.BufferAttribute(roomVertexContact(positions),1,true));
      material.defaultAttributeValues={...material.defaultAttributeValues,localContact:[1],uv1:[0,0],furnitureLight:[0,0,0,0]};
      const uv1=new Float32Array(n*2);
      for(let v=0;v<n;v++)roomAtlasUV(positions,v*3,normals,uv1,v*2,material.userData);
      geometry.setAttribute('uv1',new T.BufferAttribute(uv1,2));
      tex.occlusion.channel=1;material.aoMap=tex.occlusion;material.aoMapIntensity=.76;
      if(tex.indirect){
        tex.indirect.channel=1;material.lightMap=tex.indirect;material.lightMapIntensity=0;
        material.onBeforeCompile=shader=>{
          projectRoomReflection(shader);
          // A worn wax finish scatters the direct moon highlight across the floor.
          shader.uniforms.minimumRoughness={value:material.userData.minRoughness||0};
          shader.fragmentShader='uniform float minimumRoughness;\n'+shader.fragmentShader.replace(
            '#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=max(roughnessFactor,minimumRoughness);');
          // The same brass and wood also occur on moving objects, whose meshes have
          // no baked UV channel. Three only declares uv1 for geometry that supplies it.
          const neutralBakeUV='#ifndef USE_UV1\n#define uv1 vec2(.0006510417,.001420455)\n#endif\n';
          shader.vertexShader=neutralBakeUV+'attribute float localContact; varying float contactVisibility; attribute vec4 furnitureLight; varying vec4 softLight;\n'+shader.vertexShader.replace(
            '#include <begin_vertex>','#include <begin_vertex>\n contactVisibility=localContact; softLight=vec4(10.*pow(furnitureLight.rgb,vec3(3.)),furnitureLight.a);');
          shader.fragmentShader='varying float contactVisibility; varying vec4 softLight;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
            #include <lights_fragment_end>
            float onShell=step(.0025,vLightMapUv.x),bakedSurface=onShell*.78;
            vec3 bakedLight=texture2D(lightMap,vLightMapUv).rgb*1.97+vec3(.072,.061,.052);
            reflectedLight.directDiffuse*=1.-bakedSurface;
            reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,bakedLight*diffuseColor.rgb,bakedSurface);
            reflectedLight.indirectDiffuse*=mix(.30,1.,contactVisibility);
            reflectedLight.directDiffuse*=mix(.76,1.,contactVisibility);
            float furnishing=(1.-onShell)*softLight.a*.71;
            vec3 practicalLight=softLight.rgb*1.27+vec3(.072,.076,.085);
            reflectedLight.directDiffuse*=1.-furnishing;
            reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,practicalLight*diffuseColor.rgb,furnishing);
          `);
        };
      }
    }
    geometry.computeBoundingSphere();
    const merged=new T.Mesh(geometry,material);merged.castShadow=merged.receiveShadow=!!material.isMeshStandardMaterial&&!material.transparent;
    result.add(merged);
  }
  root.removeFromParent();root.clear();
  for(const geo of unique)if(geo!==cubeGeometry&&!spheres.includes(geo))geo.dispose();
  scene.add(result);return result;
}
const editableFields=['name','place','note'];
function imageData(value){return typeof value==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/i.test(value);}
function readAlbum(payload,requireComplete=false){
  if(payload?.version===2&&Array.isArray(payload.photos)){
    const items=payload.photos.flatMap((entry,i)=>{
      if(!entry)return [];
      const bundled=Number.isInteger(entry.sample)&&entry.sample>=0&&entry.sample<samplePhotos.length;
      if(!imageData(entry.image)&&!bundled)return [];
      const item=imageData(entry.image)?{image:entry.image}:{sample:entry.sample};
      if(imageData(entry.thumb))item.thumb=entry.thumb;
      if(typeof entry.spot==='string'&&(entry.spot==='tree'||Object.prototype.hasOwnProperty.call(window.cabinSpots,entry.spot)))item.spot=entry.spot;
      else if(entry.bookmark===true)item.bookmark=true;
      item.name=typeof entry.name==='string'&&entry.name.trim()?entry.name:'照片 '+(i+1);
      item.place=typeof entry.place==='string'?entry.place:'';
      item.note=typeof entry.note==='string'?entry.note:'';
      const w=Number(entry.width),h=Number(entry.height);
      if(Number.isFinite(w)&&Number.isFinite(h)&&w>0&&h>0){item.width=w;item.height=h;}
      return [item];
    });
    if(requireComplete&&(!items.length||items.length!==payload.photos.length))throw new Error('Incomplete album');
    const totals=new Map();
    for(const item of items){
      const limit=window.cabinSpots[item.spot]?.count;
      if(!limit)continue;
      const n=(totals.get(item.spot)||0)+1;totals.set(item.spot,n);
      if(n>limit)item.spot='tree';
    }
    if(items.length)return items;
  }
  // Single-file gifts saved by the first edition have six optional overrides.
  if(requireComplete&&!Array.isArray(payload))throw new Error('Unrecognized album');
  return samplePhotos.map((sample,i)=>{
    const entry=Array.isArray(payload)?payload[i]:null;
    const item={sample:i,...sample};
    if(imageData(entry?.image)){delete item.sample;item.image=entry.image;}
    for(const key of editableFields)if(typeof entry?.[key]==='string')item[key]=entry[key];
    return item;
  });
}
function photoSource(photo){return photo.image||ASSETS['photo-'+photo.sample];}
const giftData=JSON.parse(byId('albumData').textContent);
const photos=readAlbum(giftData);
function giftPhotoAt(position){
  const i=photos.findIndex(p=>p.displayPlace===position);
  if(i>=0)return i;
  return position==='bookmark'?photos.findIndex(p=>p.bookmark):-1;
}
