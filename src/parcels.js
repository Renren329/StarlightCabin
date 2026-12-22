// Build the doubled paper and turned-under seams as surfaces so their ridges
// remain visible from the back of a parcel as well as from the tree.
function foldParcelEnds(parent, width, height, depth, paper) {
  const positions=[], uvs=[];
  for (const end of [-1,1]) {
    const seam=.15*end, ridge=.47;
    function flap(edge,peak,phase) {
      const ring=[...edge,edge[0]];
      const vertex=([u,v,lift])=>{
        positions.push((u-.5)*width*end, .005+height*v, end*(depth*.5+lift));
        uvs.push(u*width/.32+phase, v*height/.32+.23*phase);
      };
      for(let i=0;i<edge.length;i++){
        vertex(ring[i]);vertex(ring[i+1]);vertex(peak);
      }
    }
    flap([[.006,.008,.0008],[.43+seam*.13,ridge,.005],[.006,.992,.0008]],[.09,.52,.0063],.22);
    flap([[.994,.992,.0008],[.60+seam*.09,ridge+.02,.005],[.994,.008,.0008]],[.91,.47,.0044],.83);
    flap([[.006,.992,.0018],[.427+seam*.13,.472,.0053],[.604+seam*.09,.482,.0053],[.994,.992,.0018]],[.48,.83,.0032],.53);
    flap([[.006,.008,.0022],[.994,.008,.0022],[.777,.403,.0048],[.249,.41,.0062]],[.51,.22,.0069],.07);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  g.computeVertexNormals();mesh(parent,g,paper);
}

function giftTag(parent,x,y,z,angle,tagMat,cord){
  const tag=group(parent,x,y,z);tag.rotation.y=angle;
  const shape=new T.Shape();
  shape.moveTo(-.027,.042);shape.lineTo(-.016,.054);shape.lineTo(.015,.054);
  shape.lineTo(.027,.042);shape.lineTo(.027,-.048);shape.lineTo(-.027,-.048);shape.closePath();
  const hole=new T.Path();hole.absarc(0,.039,.0035,0,tau,true);shape.holes.push(hole);
  const geo=new T.ShapeGeometry(shape,12),pos=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+.027)/.054,(pos.getY(i)+.048)/.102);
  const label=mesh(tag,geo,tagMat);label.rotation.x=-Math.PI*.5;
  const eyelet=mesh(tag,new T.TorusGeometry(.0039,.00065,5,14),cord,0,.0004,-.039);
  eyelet.rotation.x=-Math.PI*.5;
  const knot=V(0,0,-.039).applyAxisAngle(V(0,1,0),angle);
  return [x+knot.x,y+.002,z+knot.z];
}

function wrappingSupplies(){
  const paperTag=canvasTexture(192,360,(ctx,w,h)=>{
    ctx.fillStyle='#d9c3a2';ctx.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++){
      const x=(i*1741)%w,y=(i*3433)%h;
      ctx.fillStyle=i%4?'rgba(255,241,208,.13)':'rgba(85,58,40,.14)';
      ctx.fillRect(x,y,1+i%4,1);
    }
    ctx.strokeStyle='#987f61';ctx.lineWidth=2;ctx.strokeRect(12,69,w-24,h-84);
    ctx.textAlign='center';ctx.fillStyle='#974c3e';ctx.font='23px Georgia';ctx.fillText('N O Ë L',w/2,126);
    ctx.fillStyle='#564439';ctx.font='52px "Kaiti SC", STKaiti, serif';ctx.fillText('给你',w/2,221);
    ctx.beginPath();ctx.moveTo(56,248);ctx.lineTo(136,244);ctx.stroke();
    ctx.font='20px Georgia';ctx.fillText('25 · XII',w/2,294);
  });
  return {
    tag:standard(0xf6eadb,{map:paperTag,roughness:.95,side:T.DoubleSide}),
    linen:standard(0xceb38a,{roughness:.96}),
    wax:standard(0x8e3635,{roughness:.47,side:T.DoubleSide}),
    tape:standard(0xc2ac80,{roughness:.52,metalness:.03,side:T.DoubleSide})
  };
}

// A flat ribbon has two selvedges, a shallow hollow in its face and a
// twisting tail. Moving the knot off the centre leaves its tag readable.
function silkParcelBow(parent,x,y,z,width,side,material){
  const g=group(parent,x,y,z);g.rotation.y=side*.37;
  const length=width*4.5, across=V();
  function silk(path,tailed,hand){
    const curve=new T.CatmullRomCurve3(path.map(p=>V(...p).multiplyScalar(length)));
    gridSurface(g,22,5,(u,v)=>{
      const p=curve.getPoint(u),tangent=curve.getTangent(u);
      across.set(-tangent.z,0,tangent.x).normalize();
      const twist=tailed?hand*(.4+1.45*Math.sin(3.6*u)):hand*(-.56+2.35*u);
      across.applyAxisAngle(tangent,twist);
      p.addScaledVector(across,width*(v-.5)*(.65+.35*Math.sin(Math.PI*u)));
      p.y+=width*.09*Math.sin(Math.PI*v)*Math.sin(Math.PI*u);
      if(tailed)p.addScaledVector(tangent,-width*.34*Math.sin(Math.PI*v)*u**18);
      return p.toArray();
    },material);
  }
  silk([[0,.03,0],[-.42,.33,-.24],[-.91,.40,-.34],[-.97,.18,-.09],[-.61,.12,.10],[-.02,.03,.025]],false,-1);
  silk([[0,.04,0],[.35,.28,.12],[.75,.50,.09],[.86,.36,-.105],[.60,.15,-.19],[.025,.046,-.01]],false,1);
  silk([[.04,.07,0],[.31,.10,.28],[.58,.02,.62],[.89,.02,.64]],true,1);
  silk([[-.03,.04,0],[-.17,.14,.33],[-.26,.07,.68],[-.52,.025,.96]],true,-1);
  const knot=ellipsoid(g,0,.006,0,width*.52,width*.39,width*.46,material);knot.rotation.y=-.52;
}

// Two turns of unbleached butcher's twine close the small red parcel. The
// cord sits on the upper edge, follows the two folds and finally loops back
// through a knot, instead of vanishing into the paper at the corners.
function tieWithString(parent,w,h,d,x,z,linen){
  const y=h+.009,curveRadius=.007;
  for(const axis of ['x','z'])for(const strand of [-.0036,.0036]){
    const span=(axis==='x'?w:d)*.5+.004;
    const cross=(axis==='x'?z:x)+strand;
    const across=(length,level)=>axis==='x'?V(length,level,cross+length*.025):V(cross-length*.015,level,length);
    const a=across(-span,.007),b=across(-span,y-curveRadius),c=across(-span+curveRadius,y);
    const e=across(span-curveRadius,y),f=across(span,y-curveRadius),g=across(span,.007);
    const path=new T.CurvePath();path.add(new T.LineCurve3(a,b));
    path.add(new T.QuadraticBezierCurve3(b,across(-span,y),c));path.add(new T.LineCurve3(c,e));
    path.add(new T.QuadraticBezierCurve3(e,across(span,y),f));path.add(new T.LineCurve3(f,g));
    mesh(parent,new T.TubeGeometry(path,78,.00175,6,false),linen);
  }
  const knot=group(parent,x,y+.003,z);knot.rotation.y=.47;
  for(const k of [-1,1]){
    pipingCurve(knot,[[0,.006,0],[k*.019,.017,-.004],[k*.038,.030,-.012],
      [k*.052,.023,-.002],[k*.042,.011,.016],[k*.021,.006,.014],[0,.005,.001]],.0019,linen);
    pipingCurve(knot,[[0,.004,0],[k*.017,.006,.017],[k*.029,.002,.029],
      [k*.033,.001,.048],[k*(k>0?.051:.067),.001,.070]],.0018,linen);
  }
  ellipsoid(knot,0,.005,0,.0052,.004,.0068,linen);
}

function sealingWax(parent,x,y,z,wax){
  // The thumbprint and the uneven rim share a continuous radial profile.
  const outline=[[0,.0031],[.43,.0031],[.55,.0022],[.69,.0026],[.79,.0041],[.91,.0049],[1,.0026],[.97,.0002]];
  gridSurface(parent,56,outline.length-1,(u,v)=>{
    const at=u*tau,[s,puff]=outline[Math.round(v*(outline.length-1))];
    const irregular=1+.073*Math.sin(3*at+.7)+.047*Math.sin(7*at)+.032*Math.cos(11*at);
    return [x+Math.cos(at)*s*irregular*.016,y+Math.sin(at)*s*irregular*.015,z+puff];
  },wax);
  const waxRidge=group(parent,x,y,z+.0032);
  pipingCurve(waxRidge,[[-.004,-.006,0],[.000,.001,0],[.004,.006,0]],.00065,wax);
  for(let j=0;j<3;j++)for(const side of [-1,1]){
    const base=(j-1)*.0025;
    rod(waxRidge,[base*.5,base,0],[base*.5+side*.0031,base+.0019,0],.00048,wax,.00023,4);
  }
}

function dressParcel(x,z,w,h,d,body,ribbon,rot,style,supplies) {
  const g=group(room,x,0,z);g.rotation.y=rot;
  body.side=T.DoubleSide;body.map.wrapS=body.map.wrapT=T.RepeatWrapping;
  const parcel=box(g,0,h*.5+.005,0,w,h,d,body,.0045);
  const geom=parcel.geometry,pos=geom.attributes.position,norm=geom.attributes.normal,uv=geom.attributes.uv;
  for(let i=0;i<pos.count;i++){
    const nx=Math.abs(norm.getX(i)),ny=Math.abs(norm.getY(i));
    const side=nx>.68,top=ny>.68;
    uv.setXY(i,(side?pos.getZ(i):pos.getX(i))/.32+.48,(top?-pos.getZ(i):pos.getY(i))/.32+.48);
  }
  foldParcelEnds(g,w,h,d,body);
  if(style===1)sealingWax(g,-w*.217,h*.39+.005,d*.5+.006,supplies.wax);
  else {
    const seam=box(g,-w*.217,h*.37+.005,d*.5+.006,.018,.033,.0009,supplies.tape);
    seam.rotation.z=-.13+style*.064;
  }
  const tieX=w*([-.12,.16,-.07,.09][style]),tieZ=d*([.02,-.10,.08,.07][style]);
  const width=Math.min(w,d)*([.078,.052,.102,.065][style]),top=h+.011;
  if(style===1)tieWithString(g,w,h,d,tieX,tieZ,supplies.linen);
  else{
    for(const s of [-1,1]){
      box(g,tieX,h*.5+.006,s*(d*.5+.0067),width,h-.003,.0018,ribbon);
      box(g,s*(w*.5+.0014),h*.5+.006,tieZ,.0018,h-.003,width,ribbon);
    }
    box(g,tieX,top-.001,0,width,.0020,d+.010,ribbon);
    box(g,0,top+.0005,tieZ,w+.003,.0022,width,ribbon);
    silkParcelBow(g,tieX,top+.004,tieZ,width,style%2?-1:1,ribbon);
  }
  const tagX=tieX+w*.21,tagZ=tieZ+d*.15;
  const eye=giftTag(g,tagX,top+.003,tagZ,-.5+style*.20,supplies.tag,supplies.linen);
  pipingCurve(g,[[tieX,top+.010,tieZ],[tieX+w*.04,top+.018,tieZ-.013],
    [tieX+w*.11,top+.005,tieZ+.003],eye],.0013,supplies.linen);
  if(style===2){
    const base=V(tieX-.015,top+.005,tieZ+.005);
    for(const [dx,dz] of [[-.072,-.102],[-.027,-.124],[.013,-.075]]){
      const tip=base.clone().add(V(dx,.013,dz));firCutting(g,base,tip,.032,.70);
      rod(g,base.toArray(),tip.toArray(),.0014,supplies.linen,.0005,5);
    }
  }
  contact(x,z,w*1.30,d*1.36);
}

// A ribbon spool, left beside the two smaller parcels, unwinds into a loose
// curl. Both it and the cut end stay inside the existing gift footprint.
function looseRibbonSpool(x,z,weave){
  const spool=group(room,x,.048,z);spool.rotation.set(.04,-.55,Math.PI*.42,'YXZ');
  const core=standard(0x9a7963,{roughness:.98});
  cyl(spool,0,0,0,.016,.016,.081,core,18);
  cyl(spool,0,-.002,0,.036,.036,.056,weave,36);
  for(const side of [-1,1]){
    cyl(spool,0,side*.033,0,.047,.047,.0019,core,40);
    cyl(spool,0,side*.035,0,.0085,.0085,.002,core,16);
  }
  const tail=group(room,x,0,z);
  const curl=new T.CatmullRomCurve3([V(.011,.042,.018),V(.003,.015,.056),V(-.038,.006,.088),V(-.064,.024,.133),
    V(-.039,.055,.145),V(-.019,.029,.127),V(-.021,.010,.103),V(.006,.004,.126),V(.037,.003,.160)]);
  gridSurface(tail,36,4,(u,v)=>{
    const p=curl.getPoint(u),t=curl.getTangent(u),across=V(-t.z,0,t.x).normalize();
    across.applyAxisAngle(t,Math.sin(u*7)*.8);p.addScaledVector(across,(v-.5)*.014);
    return p.toArray();
  },weave);
}
