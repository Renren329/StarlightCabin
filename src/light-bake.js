// Six planar receivers share a small offline-baked ambient-occlusion atlas.
const tileW=256,tileH=176,pad=3;
function contactKey(positions){
  let hash=2166136261;
  const stride=Math.max(1,Math.floor(positions.length/83));
  for(let i=0;i<positions.length;i+=stride){
    hash=Math.imul(hash^Math.round(positions[i]*1000),16777619);
  }
  return positions.length+'-'+(hash>>>0);
}
function roomVertexContact(positions){
  const count=positions.length/3,values=new Uint8Array(count);
  const packed=BAKED_CONTACTS[contactKey(positions)];
  if(!packed){values.fill(255);return values;}
  const bytes=atob(packed);
  for(let i=0;i<count;i++){
    const pair=bytes.charCodeAt(i>>1);
    values[i]=((i&1)?pair&15:pair>>4)*17;
  }
  return values;
}
function roomAtlasUV(a,i,n,out,offset,surface){
  const x=a[i],y=a[i+1],z=a[i+2],nx=n[i],ny=n[i+1],nz=n[i+2];
  let face=-1,u=0,v=0;
  if(surface.floorReceiver&&ny>.7&&y<.076){face=0;u=x/roomW+.5;v=(z-rear)/roomD;}
  else if(surface.ceilingReceiver&&ny<-.70&&y>ceil-.16){face=5;u=x/roomW+.5;v=(z-rear)/roomD;}
  else if(surface.wallReceiver){
    if(nz>.72&&z<rear+.27){face=1;u=x/roomW+.5;v=y/ridge;}
    else if(nx>.70&&x< -halfRoom+.22){face=2;u=(z-rear)/roomD;v=y/ceil;}
    else if(nx<-.70&&x>halfRoom-.22){face=3;u=(z-rear)/roomD;v=y/ceil;}
    else if(nz<-.70&&z>front-.21){face=4;u=x/roomW+.5;v=y/ridge;}
  }
  if(face<0){out[offset]=.5/(3*tileW);out[offset+1]=.5/(2*tileH);return;}
  out[offset]=(face%3*tileW+pad+.5+clamp(u,0,1)*(tileW-2*pad-1))/(3*tileW);
  out[offset+1]=(Math.floor(face/3)*tileH+pad+.5+clamp(v,0,1)*(tileH-2*pad-1))/(2*tileH);
}
// Reuse only corners whose attributes match bit for bit. The position hash
// is just a short list of candidates. A collision can only cost us a vertex.
function compactStaticMesh(geometry){
  const count=geometry.attributes.position.count;
  if(geometry.index||count<6)return;
  const attrs=geometry.attributes;
  const asWords=a=>a&&new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.byteLength/4);
  const xyz=asWords(attrs.position),normal=asWords(attrs.normal),uv=asWords(attrs.uv);
  const uv1=asWords(attrs.uv1),contact=attrs.localContact?.array,radiance=asWords(attrs.furnitureLight);
  // Positions, normals and UVs are Float32. Four radiance bytes fit in one word.
  const names=Object.keys(attrs);
  if(names.length!==3+!!uv1+!!contact+!!radiance)return;
  const slots=new Uint32Array(1<<Math.min(13,Math.ceil(Math.log2(count)))),mask=slots.length-1;
  const indices=new Uint32Array(count),source=new Uint32Array(count);
  let used=0;
  for(let i=0;i<count;i++){
    const j=i*3;
    const h=Math.imul(xyz[j],73856093)^Math.imul(xyz[j+1],19349663)^Math.imul(xyz[j+2],83492791);
    const slot=(h^(h>>>16))&mask,other=slots[slot]-1;
    const k=other*3,u=i*2,v=other*2;
    if(other>=0&&xyz[j]===xyz[k]&&xyz[j+1]===xyz[k+1]&&xyz[j+2]===xyz[k+2]&&
      normal[j]===normal[k]&&normal[j+1]===normal[k+1]&&normal[j+2]===normal[k+2]&&
      uv[u]===uv[v]&&uv[u+1]===uv[v+1]&&(!uv1||(uv1[u]===uv1[v]&&uv1[u+1]===uv1[v+1]))&&
      (!contact||contact[i]===contact[other])&&(!radiance||radiance[i]===radiance[other])){
      indices[i]=indices[other];
    }
    else{slots[slot]=i+1;source[used]=i;indices[i]=used++;}
  }
  // Keep the original arrays when the index would consume the savings.
  const bytes=names.reduce((sum,name)=>sum+attrs[name].array.byteLength,0)/count;
  if((count-used)*bytes<=count*(used<=65535?2:4))return;
  for(const name of names){
    const attribute=attrs[name],stride=attribute.itemSize;
    const packed=new T.BufferAttribute(new attribute.array.constructor(used*stride),stride,attribute.normalized);
    const words=stride===1?contact:asWords(attribute),out=stride===1?packed.array:asWords(packed);
    if(words.length===count){
      for(let i=0;i<used;i++)out[i]=words[source[i]];
    }else{
      for(let i=0;i<used;i++){
        const from=source[i]*stride,to=i*stride;
        out[to]=words[from];out[to+1]=words[from+1];
        if(stride===3)out[to+2]=words[from+2];
      }
    }
    geometry.setAttribute(name,packed);
  }
  geometry.setIndex(new T.BufferAttribute(used<=65535?new Uint16Array(indices):indices,1));
}
let roomProbe=null;
function bindFurnitureLighting(cabin,image){
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  for(const mesh of cabin.children){
    if(!mesh.material.isMeshStandardMaterial)continue;
    const geometry=mesh.geometry,positions=geometry.attributes.position;
    const offset=FURNITURE_LIGHT_OFFSETS[contactKey(positions.array)];
    if(offset===undefined)continue;
    const colors=new Uint8Array(data.buffer.slice(offset*4,(offset+positions.count)*4));
    geometry.setAttribute('furnitureLight',new T.BufferAttribute(colors,4,true));
  }
}
function applyFurnitureLighting(cabin){
  const image=tex['prop-radiance']?.image;
  if(image)bindFurnitureLighting(cabin,image);
  // The bake exporter reads expanded triangle arrays in their original order.
  // Runtime compaction happens only after both sets of corner lighting are bound.
  if(!window.exportCabinTriangles)for(const mesh of cabin.children)compactStaticMesh(mesh.geometry);
}
// Constant vertex attributes live outside a VAO. On reordered draws a missing
// light channel can otherwise pick up a different mesh's last RGBA value.
// Reuse one neutral buffer per channel for the unbaked copies of a finish.
function bindUnlitChannels(){
  const groups=new Set();
  let count=0;
  scene.traverse(o=>{
    if(!o.material?.defaultAttributeValues?.furnitureLight||!o.geometry)return;
    const g=o.geometry;
    if(g.attributes.furnitureLight)return;
    groups.add(g);count=Math.max(count,g.attributes.position.count);
  });
  if(!count)return;
  const zero=new T.BufferAttribute(new Uint8Array(count*4),4,true);
  const contact=new T.BufferAttribute(new Uint8Array(count).fill(255),1,true);
  const plainUV=new T.BufferAttribute(new Uint8Array(count*2),2,true);
  for(const g of groups){
    g.setAttribute('furnitureLight',zero);
    if(!g.attributes.localContact)g.setAttribute('localContact',contact);
    if(!g.attributes.uv1)g.setAttribute('uv1',plainUV);
  }
}
function cabinReflections(usePhotographed=true){
  const picture=usePhotographed&&tex['cabin-radiance']?.image;
  const w=picture?picture.naturalWidth:128,h=picture?picture.naturalHeight:64;
  const data=new Uint16Array(w*h*4),half=T.DataUtils.toHalfFloat;
  let scan=null;
  if(picture){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const context=canvas.getContext('2d');context.drawImage(picture,0,0);
    scan=context.getImageData(0,0,w,h).data;
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=(i/w-.5)*tau,alt=(j/h-.5)*Math.PI,idx=(j*w+i)*4;
    if(scan){
      // The baked panorama stores fourth-root linear radiance to preserve bright lamps in a JPEG.
      const pixel=((h-1-j)*w+i)*4;
      for(let c=0;c<3;c++)data[idx+c]=half(12*Math.pow(scan[pixel+c]/255,4));
      data[idx+3]=half(1);continue;
    }
    const lobe=(dir,level,wu,wv)=>Math.exp(-((Math.atan2(Math.sin(a-dir),Math.cos(a-dir))/wu)**2)-((alt-level)/wv)**2);
    const window=lobe(-1.96,.15,.45,.36),fire=lobe(-.72,-.28,.28,.23),lamp=lobe(2.47,.23,.17,.20),upper=Math.max(0,Math.sin(alt));
    data[idx]=half(.17+.08*upper+1.17*window+3.1*fire+3.3*lamp);
    data[idx+1]=half(.125+.055*upper+1.49*window+1.01*fire+1.85*lamp);
    data[idx+2]=half(.105+.047*upper+2.14*window+.23*fire+.82*lamp);data[idx+3]=half(1);
  }
  const hdr=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType);hdr.mapping=T.EquirectangularReflectionMapping;hdr.needsUpdate=true;
  const pmrem=new T.PMREMGenerator(renderer);roomProbe?.dispose();roomProbe=pmrem.fromEquirectangular(hdr);scene.environment=roomProbe.texture;hdr.dispose();pmrem.dispose();
}
function shadowRig(light,size,bias,normalBias){
  light.castShadow=true;light.shadow.mapSize.set(size,size);light.shadow.bias=bias;light.shadow.normalBias=normalBias;
}
// Intersect the reflected ray with the walls, then look up that point from the probe.
// A highlight from the hearth can now slide over a board as the visitor walks past.
function projectRoomReflection(shader){
  shader.vertexShader='varying vec3 cabinWorldPoint;\n'+shader.vertexShader.replace(
    '#include <worldpos_vertex>','#include <worldpos_vertex>\n cabinWorldPoint=(modelMatrix*vec4(transformed,1.0)).xyz;');
  const chunk=T.ShaderChunk.envmap_physical_pars_fragment.replace(
    'vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );',`
      vec3 lo=vec3(-5.40,.01,-4.62),hi=vec3(5.40,7.68,6.62);
      vec3 here=clamp(cabinWorldPoint,lo+.018,hi-.018),forward=step(vec3(0.),reflectVec);
      vec3 travel=mix(here-lo,hi-here,forward)/max(abs(reflectVec),vec3(.0001));
      float hit=min(travel.x,min(travel.y,travel.z));
      vec3 fromProbe=here+reflectVec*hit-vec3(.18,1.51,-.48);
      vec4 envMapColor=textureCubeUV(envMap,normalize(fromProbe),roughness);
    `);
  shader.fragmentShader='varying vec3 cabinWorldPoint;\n'+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',chunk);
}
