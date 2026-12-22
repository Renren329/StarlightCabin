function vintageBookMaterials(){
  const pageTexture=canvasTexture(192,384,(ctx,w,h)=>{
    ctx.fillStyle='#c7b693';ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y++){
      const fibre=.10+.12*Math.pow(Math.cos(y*1.719+Math.sin(y*.217)),4);
      ctx.fillStyle='rgba(78,57,35,'+fibre+')';ctx.fillRect(0,y,w,.6);
    }
  });
  return {
    spines:standard(0xe7ddc9,{map:tex.bindings,roughness:.76,envMapIntensity:.57}),
    pages:standard(0xe1d3b5,{map:pageTexture,roughness:.92}),
    boards:['#572f29','#414d37','#493530','#35454a','#815a37','#a69978','#29463f','#59323d'].map(c=>standard(c,{roughness:.77}))
  };
}
const vintageBooks=vintageBookMaterials();
// Curved bindings sit forward of the inset page block between the two real covers.
function boundVolume(parent,width,height,depth,edition){
  const board=vintageBooks.boards[edition],thick=.0029;
  box(parent,0,height*.5,-.006,width-2*thick,height-.008,depth-.016,vintageBooks.pages);
  for(const side of [-1,1])box(parent,side*(width-thick)/2,height*.5,-.005,thick,height,depth,board);
  const spine=gridSurface(parent,8,14,(u,v)=>{
    const arc=Math.sin(u*Math.PI),cap=.0014*Math.pow(Math.abs(2*v-1),9);
    return [(u-.5)*width,v*height,depth*.5-.004+arc*(width*.17+cap)];
  },vintageBooks.spines);
  const uv=spine.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(edition+.035+.93*uv.getX(i))/8,.008+.984*uv.getY(i));
}
function shelvedBooks(parent,width,height){
  for(let row=0;row<4;row++){
    const shelf=.13+row*(height-.15)/4+.034,available=(height-.15)/4-.068;
    const end=width*(row===2&&width>1.8?.035:row%2?.09:.40);
    let x=-width/2+.076,index=row*3;
    while(x<end-.045){
      const w=rand(.036,.075),h=Math.min(available-.016,rand(.236,.355)*(row===0?1.13:1));
      const edition=(index*3+Math.floor(index/2)+row)%8;
      const b=group(parent,x+w/2,shelf,rand(.007,.05)),d=rand(.151,.219);
      boundVolume(b,w,h,d,edition);
      x+=w+rand(.0012,.005);index++;
      if(index%7===0){b.rotation.z=-.067;x+=h*.069;}
    }
    if(row%2){
      let y=shelf;
      for(let i=0;i<(row===1?3:2);i++){
        const thickness=.031+(i%2)*.014,h=.285+(row-i)*.012;
        const b=group(parent,width*.315-h/2,y+thickness/2,rand(.021,.055));
        b.rotation.order='YXZ';b.rotation.y=rand(-.12,.12);b.rotation.z=-Math.PI/2;
        boundVolume(b,thickness,h,.19,(row*2+i)%8);y+=thickness;
      }
    }
  }
}
function musicMechanism(){
  // A walnut case with a hollow well. The pins and comb clear the lid
  // when it closes, and only the lid, drum and key need moving parts.
  const model=group(scene,fireX+.65,1.795,rear+.57);
  const enamel=standard(0x194440,{roughness:.27,metalness:.26});
  const satin=standard(0xe6b665,{metalness:.51,roughness:.24,emissive:0xbe7b33,emissiveIntensity:.16});
  const walnut=timber(0xba805a,.55);
  const item=musicBox;
  for(const s of [-1,1]){
    box(item,0,.087,.100*s,.318,.135,.021,walnut,.006);
    box(item,s*.148,.087,0,.022,.135,.206,walnut,.006);
    box(item,0,.153,.100*s,.319,.004,.021,satin,.001);
    box(item,s*.149,.153,0,.021,.004,.188,satin,.001);
    for(const side of [-1,1]){
      turned(item,s*.129,0,side*.083,[[.015,0],[.012,.006],[.016,.014],[.013,.019]],gold,15);
      box(item,s*.145,.086,side*.110,.014,.127,.004,gold,.0013);
      for(const y of [.047,.129])ellipsoid(item,.145*s,y,.112*side,.0027,.0027,.0027,satin);
    }
    for(const y of [.038,.136])box(item,0,y,s*.110,.311,.003,.002,satin);
  }
  box(item,0,.023,0,.328,.019,.227,darkOak,.005);
  box(item,0,.032,0,.323,.003,.222,satin,.001);
  box(item,0,.085,0,.277,.011,.178,enamel,.002);
  const ornament=canvasTexture(640,176,(c,w,h)=>{
    c.translate(w/2,h/2);
    c.lineWidth=2;c.strokeStyle='#ffd59c';c.fillStyle='#eec084';
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.beginPath();c.moveTo(48,2);c.bezierCurveTo(118,57,202,-63,299,2);c.stroke();
      for(let i=0;i<11;i++){
        const x=81+i*17,y=15*Math.cos((i-1)*.369),turn=i%2?-1:1;
        c.beginPath();c.ellipse(x,y+turn*8,14,4,-.29+turn*.59,0,tau);c.fill();
        if(i%3===0){c.beginPath();c.arc(x+6,y-turn*11,5,0,tau);c.fill();}
      }
      c.restore();
    }
  });
  plane(item,0,.087,.1109,.258,.076,plain(0xffe0a6,{map:ornament,transparent:true,depthWrite:false}));
  ellipsoid(item,0,.087,.113,.027,.027,.004,satin);
  ellipsoid(item,0,.087,.116,.023,.023,.004,enamel);
  const points=[];
  for(let i=0;i<16;i++){const r=i%2?.004:i%4?.011:.018;points.push(new T.Vector2(Math.cos(i*tau/16)*r,Math.sin(i*tau/16)*r));}
  mesh(item,new T.ShapeGeometry(new T.Shape(points)),satin,0,.087,.121);
  const brass=standard(0xc18c45,{metalness:.43,roughness:.35});
  const roller=group(model,-.020,.123,-.026);
  cyl(roller,0,0,0,.023,.023,.166,brass,28).rotation.z=Math.PI/2;
  for(const s of [-1,1]){
    rod(item,[-.02+s*.094,.095,-.026],[-.02+s*.094,.122,-.026],.011,gold);
    rod(item,[-.02+s*.074,.12,-.026],[-.02+s*.102,.12,-.026],.005,satin);
  }
  const pins=new T.InstancedMesh(spheres[0],antique,48),pin=new T.Object3D();
  for(let i=0;i<48;i++){
    const a=i*2.38;
    pin.position.set(-.079+(i%16)*.0105,.024*Math.cos(a),.024*Math.sin(a));
    pin.scale.set(.0019,.0024,.0024);pin.updateMatrix();pins.setMatrixAt(i,pin.matrix);
  }
  roller.add(pins);
  for(let i=0;i<16;i++){
    const x=-.099+i*.0105;
    box(item,x,.124,.034,.006,.003,.059-.0005*i,brass).rotation.x=.085;
  }
  box(item,-.02,.11,.061,.18,.014,.019,gold,.003);
  for(const x of [-.09,.048])cyl(item,x,.119,.061,.005,.005,.003,antique,12);
  const lid=group(model,0,.157,-.101);
  box(lid,0,.017,.10,.328,.034,.229,polished,.009);
  box(lid,0,-.001,.10,.297,.005,.198,satin,.002);
  // The underside of the lid carries a miniature of the valley outside.
  const night=canvasTexture(640,392,(c,w,h)=>{
    const dusk=c.createLinearGradient(0,0,0,h);
    dusk.addColorStop(0,'#121e35');dusk.addColorStop(.64,'#405170');dusk.addColorStop(1,'#cd8d59');
    c.fillStyle=dusk;c.fillRect(0,0,w,h);
    c.fillStyle='#ffebad';
    for(let j=0;j<92;j++){
      const x=(j*218.13)%w,y=(j*j*37.36)%(h*.74);
      c.beginPath();c.arc(x,y,j%8===0?2.1:1,0,tau);c.fill();
    }
    c.strokeStyle='#ffd99f';c.lineWidth=2;c.strokeRect(10,10,w-20,h-20);
    const line=[[179,122],[340,77],[425,105],[451,148]];
    c.beginPath();for(const xy of line)c.lineTo(...xy);c.stroke();
    for(const [x,y] of line){
      const glow=c.createRadialGradient(x,y,0,x,y,36);glow.addColorStop(0,'#fff7be');glow.addColorStop(1,'#ffae4100');
      c.fillStyle=glow;c.fillRect(x-36,y-36,72,72);c.fillStyle='#fff9cf';c.beginPath();
      for(let i=0;i<8;i++){const r=i%2?3:19;c.lineTo(x+r*Math.cos(i*tau/8),y+r*Math.sin(i*tau/8));}c.fill();
    }
    for(let j=0;j<3;j++){
      c.fillStyle=['#d6b989','#8e7561','#1c2a38'][j];c.beginPath();c.moveTo(0,h);
      for(let i=0;i<=28;i++)c.lineTo(i*w/28,245+j*37+47*Math.sin(i*.55+j)+21*Math.sin(i*1.43)+9*Math.cos(i*7.1));
      c.lineTo(w,h);c.fill();
    }
    c.strokeStyle='#ffcf81';c.lineWidth=4;c.strokeRect(10,10,w-20,h-20);
  });
  plane(lid,0,-.004,.1,.277,.176,plain(0xffe6c5,{map:night})).rotation.x=Math.PI/2;
  flat(lid,0,.0346,.1,.255,.156,standard(0xe6d5a6,{map:tex.painting,roughness:.46}));
  for(const s of [-1,1])rod(item,[s*.077,.155,-.11],[s*.128,.155,-.11],.006,gold);
  cyl(item,.179,.090,.020,.009,.009,.057,gold,12).rotation.z=Math.PI/2;
  const key=group(model,.201,.09,.02);
  for(const sign of [-1,1])mesh(key,new T.TorusGeometry(.021,.0055,7,16),satin,0,sign*.020,0).rotation.y=Math.PI/2;
  return {lid,roller,key};
}
function windowBench(){
  const g=group(room,wx,0,rear+.42),w=2.12;
  for(const x of [-.94,.94])for(const z of [-.13,.19]){
    turned(g,x,.018,z,[[.030,0],[.041,.024],[.027,.168],[.046,.241],[.041,.338]],darkOak,16);
  }
  box(g,0,.32,.025,w,.080,.42,oak,.019);
  box(g,0,.267,.202,w-.045,.083,.040,polished,.011);
  const mat=standard(0x909681,{map:tex.velvet,roughness:1,side:T.DoubleSide});
  const pad=sewPillow(g,0,.392,.028,w-.061,.416,.106,mat);pad.rotation.x=-Math.PI/2;
  const lower=box(g,0,.128,0,w-.12,.037,.30,darkOak);
  for(let k=0;k<3;k++){
    const b=group(g,-.67,.160+.030*k,.018);b.rotation.y=.05*k-.06;
    box(b,0,0,0,.30-k*.015,.027,.19,vintageBooks.boards[k+1],.004);
  }
}
function entryDetails(){
  const rack=group(room,3.30,1.56,front-.16);rack.rotation.y=Math.PI;
  box(rack,0,.21,0,.87,.13,.05,oak,.017);
  for(const x of [-.29,0,.29]){
    pipingCurve(rack,[[x,.22,.02],[x,.182,.069],[x,.21,.105],[x,.25,.11]],.012,antique);
    ellipsoid(rack,x,.25,.11,.021,.021,.021,gold);
  }
  const scarf=standard(0xab6f63,{map:tiledTexture(tex.wool,.7,1.95),roughness:.99,side:T.DoubleSide});
  gridSurface(rack,12,26,(u,v)=>[-.33+u*.134+.051*Math.sin(v*6.6),-.62+v*.85+.014*Math.sin(u*7)*(1-v),.07+.015*Math.cos(u*10+v*2.1)+.047*v],scarf);
  const table=group(room,-2.53,0,front-.34);table.rotation.y=Math.PI;
  const top=.855;
  // The firelight and its glass sit within a few centimetres of the real
  // point source. Shade the metal by reflected bands rather than exposing
  // the bulb to its own inverse-square illumination.
  function relief(surface,extras={}){
    const m=plain(0xffffff,{toneMapped:false,...extras});
    m.onBeforeCompile=s=>{
      s.vertexShader='varying vec3 charmNormal,charmEye;varying vec2 charmUV;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        charmNormal=normalMatrix*normal;
        charmEye=-mvPosition.xyz;
        charmUV=uv;`);
      s.fragmentShader='varying vec3 charmNormal,charmEye;varying vec2 charmUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 n=normalize(charmNormal),eye=normalize(charmEye);
        vec3 ray=reflect(-eye,n);
        float rim=clamp(1.-abs(dot(n,eye)),0.,1.);
        float goldBand=pow(max(0.,dot(ray,normalize(vec3(-.45,.17,.86)))),18.);
        float sillBand=pow(max(0.,dot(ray,normalize(vec3(.72,.16,.58)))),30.);
        float angle=atan(ray.x,ray.z);
        float pin=pow(.5+.5*cos(angle*6.+1.61+1.2*ray.y),28.);
        ${surface}
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=>surface;
    return m;
  }
  function alloy(bright){
    return relief(`
      vec3 metal=vec3(${bright?'0.82,.413,.132':'.113,.055,.031'});
      float fres=pow(rim,2.);
      float wear=.058*sin(787.*charmUV.x+16.*sin(14.*charmUV.y))+.034*sin(836.*charmUV.y);
      float stripe=pow(max(.0,cos(26.*ray.y+.35*sin(4.*angle))),14.);
      outgoingLight=metal*(.045+.124*max(.0,n.y)+.176*rim+.076*stripe+.09*wear+
        .57*goldBand+pin*(.147+.26*fres))+
        vec3(.53,.50,.44)*sillBand*.36+vec3(1.,.77,.44)*(.048*fres+.13*goldBand*goldBand+.161*stripe*pin);
    `);
  }
  const brassTrim=alloy(true),smokedBronze=alloy(false);
  function bead(g,y,r,t,finish=brassTrim,n=28){
    const loop=mesh(g,new T.TorusGeometry(r,t,5,n),finish,0,y,0);loop.rotation.x=Math.PI/2;return loop;
  }
  const shade=glowMat(0x1d0e0a,.82,false),falloff=glowMat(0x28150d,.48,false);
  const halo=glowMat(0xff9e40,.34),wash=glowMat(0xffa344,.163);
  // A steep falloff at the reservoir foot and a second, softer penumbra.
  // Its footprint stays inside the bevel of the desk even on the corners.
  const footprint=plain(0x1c0c06,{
    transparent:true,opacity:.76,depthWrite:false,map:canvasTexture(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      for(const [r,a] of [[0,.94],[.67,.91],[.72,.79],[.78,.52],[.86,.18],[1,0]])
        g.addColorStop(r,'rgba(255,255,255,'+a+')');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    })
  });
  function cast(x,z,rx,rz){
    flat(table,x,top+.0005,z,rx,rz,footprint);
    flat(table,x-.006,top+.0008,z+.012,rx*1.21,rz*1.22,falloff);
  }
  // Keep the original timber carcass intact for the room's baked light.
  // A darker recessed bead separates the overhanging slab and apron.
  const walnut=timber(0xd2aa7d,.57),ebony=timber(0x705949,.71);
  for(const x of [-.59,.59])for(const z of [-.13,.13]){
    turned(table,x,.021,z,[[.032,0],[.046,.033],[.031,.37],[.053,.47],[.044,.58],[.044,.74]],darkOak,18);
    const leg=group(table,x,.019,z);
    turned(leg,0,0,0,[[.033,0],[.039,.004],[.042,.017],[.05,.027],[.05,.04],[.047,.049],[.048,.061],[.043,.075],[.046,.084],[.043,.096]],walnut,16);
    turned(leg,0,.345,0,[[.033,0],[.038,.012],[.037,.026],[.042,.032],[.042,.046],[.051,.058],[.056,.085],[.058,.123],[.055,.148],[.059,.155],[.059,.166],[.051,.183],[.055,.195],[.051,.208],[.055,.221],[.057,.24]],walnut,16);
    for(const [h,r] of [[.042,.05],[.083,.045],[.38,.041],[.513,.057]])bead(leg,h,r,.00165,brassTrim,16);
    flat(table,x,.023,z,.232,.211,shade);
  }
  flat(table,0,.022,0,1.64,.63,falloff);
  box(table,0,.80,0,1.41,.11,.41,polished,.022);box(table,0,.68,0,1.28,.15,.34,oak,.012);
  for(const [y,w,h,d,mat] of [[.816,1.42,.011,.42,walnut],[.805,1.418,.003,.417,brassTrim],
    [.789,1.417,.024,.418,ebony],[.769,1.414,.017,.414,walnut],[.742,1.342,.009,.378,ebony],
    [.611,1.311,.016,.355,walnut],[.602,1.298,.006,.353,ebony],[.595,1.288,.012,.344,walnut]]){
    box(table,0,y,0,w,h,d,mat,Math.min(.0045,h*.37));
  }
  for(const x of [-.31,.31]){
    box(table,x,.691,.184,.59,.105,.025,darkOak,.011);
    const drawer=group(table,x,.691,.195);
    box(drawer,0,0,0,.535,.068,.009,walnut,.003);
    for(const s of [-1,1]){
      box(drawer,0,s*.039,.004,.558,.007,.01,ebony,.0018);
      box(drawer,s*.276,0,.004,.007,.08,.01,ebony,.0018);
      box(drawer,0,s*.032,.006,.536,.0017,.002,brassTrim);
      box(drawer,s*.267,0,.006,.0017,.066,.002,brassTrim);
    }
    // Turned rosette, spindle and a gently hanging bail pull.
    const boss=group(drawer,0,0,.005);boss.rotation.x=Math.PI/2;
    turned(boss,0,0,0,[[.027,0],[.027,.003],[.021,.005],[.018,.003],[.012,.008],[.009,.013],[.012,.018],[.021,.021],[.021,.027],[.017,.034],[0,.039]],brassTrim,28);
    bead(boss,.004,.023,.0016,smokedBronze,20);
    const ring=mesh(drawer,new T.TorusGeometry(.029,.0039,6,32),brassTrim,0,-.027,.023);
    ring.rotation.x=-.19;
    plane(drawer,0,-.010,.007,.15,.083,falloff);
  }
  for(const x of [-.625,0,.625])box(table,x,.686,.184,.021,.122,.024,walnut,.003);
  placeDoorBouquet(table);
  // All three wicks share the fireplace clock. Only their tips bend, so
  // the bases stay planted even when looking down on the melted wax.
  const fire=plain(0xfff7d5,{toneMapped:false,side:T.DoubleSide});
  fire.onBeforeCompile=s=>{
    s.uniforms.wickTime=firePhase;
    s.vertexShader='uniform float wickTime; varying vec2 flameUV; varying vec3 flameN,flameV;\n'+s.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        flameUV=uv;
        float w=wickTime*6.4+position.z*2.1+position.x*4.7;
        transformed.x+=uv.y*uv.y*(.0039*sin(w)+.0018*sin(2.17*w)+.001);
        transformed.y+=uv.y*uv.y*(.003*sin(w*1.39));
      `).replace('#include <project_vertex>',`
        #include <project_vertex>
        flameN=normalMatrix*normal;
        flameV=-mvPosition.xyz;
      `);
    s.fragmentShader='varying vec2 flameUV; varying vec3 flameN,flameV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float v=flameUV.y,face=abs(dot(normalize(flameN),normalize(flameV)));
      float core=smoothstep(.08,.69,face)*smoothstep(.02,.29,v)*(1.-smoothstep(.39,.94,v));
      outgoingLight=mix(vec3(.28,.19,.32),vec3(1.,.36,.035),smoothstep(0.,.22,v));
      outgoingLight+=vec3(0.,.34,.11)*face;
      outgoingLight=mix(outgoingLight,vec3(1.,.966,.74),core);
      #include <opaque_fragment>`);
  };
  const wick=plain(0x38231a);
  function flame(g,y,h,r){
    cyl(g,0,y+.003,0,.0011,.0018,.010,wick,8);
    gridSurface(g,14,13,(u,v)=>{
      const radius=r*Math.pow(Math.max(0,Math.sin(Math.PI*v)),.64)*(1.64-1.42*v);
      return [radius*Math.sin(tau*u)+.003*v*v,y+.005+h*v,radius*Math.cos(tau*u)];
    },fire);
    const flare=group(g,0,y+h*.41,0);
    for(const a of [0,Math.PI*.5]){
      const glow=plane(flare,0,0,0,h*3.5,h*4.3,halo);glow.rotation.y=a;
    }
  }
  const waxBody=relief(`
    float lit=smoothstep(.21,.84,charmUV.y),face=max(0.,n.y);
    float path=.58+.19*n.x+.15*rim+.043*sin(51.*charmUV.x);
    float fleck=.009*sin(418.*charmUV.x+141.*charmUV.y);
    outgoingLight=vec3(.59,.404,.265)*(path+fleck)*(.86+.14*smoothstep(.10,.31,charmUV.y))+lit*vec3(.58,.218,.034)+face*vec3(.136,.097,.044);
  `);
  const melt=plain(0xffca80,{toneMapped:false});
  for(const [x,z,r,h,base] of [[-.603,-.042,.041,.134,.061],[-.510,-.124,.027,.094,.029]]){
    const cup=group(table,x,top,z),k=r/.041;
    cast(x,z,.159*k,.156*k);
    turned(cup,0,0,0,[[0,0],[r*1.30,0],[r*1.36,.005],[r*1.30,.009],[r*.78,.014],[r*.51,base*.5],[r*.79,base*.70],[r*1.35,base-.007],[r*1.37,base+.005],[r*1.24,base+.009],[r*1.12,base],[0,base]],brassTrim,30);
    bead(cup,.009,r*1.26,.0017,smokedBronze);
    bead(cup,base+.003,r*1.36,.0021);
    const waxRim=a=>.0031*Math.sin(3*a+.45)+.0022*Math.sin(7*a-.52)-.002*Math.sin(4*a-.21);
    const body=turned(cup,0,base,0,[[0,0],[r*.97,0],[r,.006],[r,h*.43],[r*.99,h-.020],[r,h-.006],[r*.96,h],[r*.84,h+.001],[r*.73,h-.002],[r*.58,h-.011],[0,h-.011]],waxBody,44);
    const pos=body.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=Math.atan2(pos.getX(i),pos.getZ(i)),v=pos.getY(i);
      const q=Math.hypot(pos.getX(i),pos.getZ(i))/r;
      pos.setY(i,v+smooth(h-.025,h,v)*waxRim(a)*smooth(.56,.90,q));
    }
    body.geometry.computeVertexNormals();
    cyl(cup,0,base+h-.010,0,r*.57,r*.57,.0015,melt,26);
    for(const [a,q,w] of [[-.88,.38,.056],[-.75,.17,.066],[.29,.14,.053],[.73,.28,.049],[1.76,.36,.051],[-2.52,.24,.051]]){
      const drop=h*q,b=base+h+waxRim(a)-.005;
      turned(cup,r*.983*Math.sin(a),b-drop,r*.983*Math.cos(a),[[0,0],[r*w,.002],[r*w,.006],[r*w*.59,drop*.57],[r*w*.84,drop*.89],[r*w*1.42,drop+.003],[0,drop+.004]],waxBody,8);
    }
    flame(cup,base+h-.009,r*1.12,r*.20);
    plane(table,x,top+base+h,-.245,.66*k,.79*k,wash);
    flat(table,x,top+.0016,z,.29*k,.24*k,wash);
  }
  const lantern=group(table,.522,top,-.05);
  cast(.522,-.05,.257,.254);
  for(const side of [-1,1]){
    flat(table,.522+side*.106,top+.0007,-.043,.109,.048,falloff);
  }
  // A continuous reservoir, crimped shoulder and fluted wick gallery.
  turned(lantern,0,0,0,[[0,0],[.081,0],[.09,.004],[.096,.009],[.097,.014],[.096,.021],[.088,.025],
    [.085,.033],[.073,.044],[.068,.049],[.068,.057],[.058,.062],[.04,.061],[.033,.055],[0,.055]],smokedBronze,44);
  for(const [h,r,t] of [[.009,.096,.0022],[.022,.094,.0012],[.051,.068,.002],[.06,.059,.0019]])bead(lantern,h,r,t);
  turned(lantern,0,.055,0,[[0,0],[.044,0],[.047,.005],[.046,.014],[.033,.022],[.028,.028],[.019,.031],[.012,.036],[.011,.043],[0,.043]],brassTrim,32);
  for(let i=0;i<20;i++){
    const a=i*tau/20;
    cyl(lantern,.043*Math.cos(a),.069,.043*Math.sin(a),.002,.002,.008,smokedBronze,6);
  }
  flame(lantern,.098,.058,.011);
  const chimney=relief(`
    float v=charmUV.y;
    float border=smoothstep(.0,.07,v)*(1.-smoothstep(.86,1.,v));
    float pane=pow(rim,2.1),glint=pow(max(.0,cos(angle*3.+1.23)),85.);
    float tongue=exp(-pow(abs(v-.425)*4.3,2.))*pow(.5+.5*cos(angle*4.-2.),13.);
    float foot=exp(-pow(abs(v-.19)*15.,2.))*(.24+.63*rim);
    float reflection=pow(max(.0,cos(angle*2.-.43)),28.)*exp(-pow(abs(v-.39)*12.,2.));
    outgoingLight=vec3(.237,.14,.076)+pane*vec3(.43,.35,.27)+goldBand*vec3(.47,.33,.145)+sillBand*vec3(.29,.42,.63)+glint*vec3(.83,.71,.51)+tongue*vec3(1.,.48,.08);
    outgoingLight+=foot*vec3(.73,.58,.43)+reflection*vec3(1.,.46,.06);
    diffuseColor.a=clamp(.078+.34*pane+.41*glint*border+.17*goldBand+.08*sillBand+.21*tongue+.29*foot+.21*reflection,.08,.78);
  `,{transparent:true,depthWrite:false});
  turned(lantern,0,.058,0,[[.051,0],[.054,.010],[.063,.025],[.068,.038],[.070,.053],[.069,.078],[.064,.101],[.056,.131],[.048,.168],[.048,.198],[.052,.209]],chimney,48);
  for(const side of [-1,1]){
    const tube=[[side*.072,.030,0],[side*.09,.063,0],[side*.098,.15,0],[side*.097,.242,0],[side*.061,.302,0],[side*.033,.315,0]];
    pipingCurve(lantern,tube,.009,smokedBronze);
    for(const [h,x] of [[.072,.09],[.229,.097]]){
      const collar=group(lantern,x*side,h,0);collar.rotation.z=-side*(h<.1?.20:-.10);
      bead(collar,0,.010,.0016,brassTrim,14);
    }
    const rivet=cyl(lantern,side*.088,.258,.005,.009,.009,.023,brassTrim,18);rivet.rotation.x=Math.PI/2;
    mesh(lantern,new T.TorusGeometry(.008,.002,5,16),smokedBronze,side*.088,.258,.018);
  }
  // Bent wire crosses only the lower and upper thirds of the chimney.
  for(const face of [-1,1])for(const high of [false,true]){
    const y=high?.233:.086;
    pipingCurve(lantern,[[-.097,y,0],[-.063,y+.005,face*.047],[0,y+.007,face*(high?.059:.078)],[.064,y+.005,face*.046],[.097,y,0]],.0019,brassTrim);
  }
  turned(lantern,0,.254,0,[[0,0],[.056,0],[.076,.006],[.077,.012],[.065,.018],[.055,.032],[.048,.035],
    [.045,.044],[.044,.066],[.052,.072],[.052,.078],[.035,.084],[.022,.086],[.015,.095],[0,.095]],smokedBronze,40);
  for(const [h,r] of [[.266,.077],[.288,.05],[.301,.044],[.319,.044],[.331,.052]])bead(lantern,h,r,.0021);
  for(let i=0;i<18;i++){
    const a=i*tau/18;
    const slot=group(lantern,.044*Math.sin(a),.31,.044*Math.cos(a));slot.rotation.y=a;
    box(slot,0,0,0,.006,.010,.001,wick);
  }
  const bail=group(lantern,0,.258,.02);
  bail.rotation.x=-.31;
  pipingCurve(bail,[[-.088,0,0],[-.097,.038,0],[-.084,.108,0],[-.044,.151,0],[0,.160,0],[.044,.151,0],[.084,.108,0],[.097,.038,0],[.088,0,0]],.0031,brassTrim);
  const grip=relief(`
    float band=.96+.045*sin(81.*charmUV.x+3.*sin(6.*charmUV.y));
    outgoingLight=vec3(.142,.051,.017)*(.24+.57*abs(n.y)+.33*rim)*band
      +vec3(.31,.16,.054)*(goldBand+.33*sillBand+.23*pin);
  `);
  const handle=turned(bail,0,.159,0,[[.004,-.039],[.009,-.034],[.007,-.029],[.010,-.017],[.011,0],[.010,.017],[.007,.029],[.009,.034],[.004,.039]],grip,16);handle.rotation.z=Math.PI/2;
  for(const side of [-1,1])cyl(bail,side*.034,.159,0,.009,.009,.004,brassTrim,14).rotation.z=Math.PI/2;
  plane(table,.522,top+.161,-.245,.636,.782,wash);
}

function patternedStocking(p,x,y,z,side,colour){
  const g=group(p,x,y,z);g.rotation.z=side*.105;g.rotation.y=side*.10;
  const yarn=canvasTexture(192,256,(c,w,h)=>{
    const n=holiday.noise;c.fillStyle=colour;c.fillRect(0,0,w,h);
    for(let row=0;row<85;row++)for(let col=-1;col<65;col++){
      const px=col*3+(row%2)*1.5,py=row*3;
      c.strokeStyle=n()>.44?'rgba(255,242,206,.12)':'rgba(18,13,15,.20)';
      c.lineWidth=1;c.beginPath();c.moveTo(px,py);c.lineTo(px+1.3,py+2);c.lineTo(px+2.7,py);c.stroke();
    }
    // Fair Isle diamonds and fir motifs are knitted into the fabric.
    c.fillStyle='#c8ba98';
    for(const band of [45,55,111,120])for(let k=0;k<49;k++)c.fillRect(k*4,band+(k%2),3,3);
    for(let k=-1;k<6;k++){
      const cx=k*43+8,cy=83;
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
        if((Math.abs(i)===Math.abs(j) && Math.abs(i)<4) || (i===0||j===0) && Math.abs(i+j)<=4)
          c.fillRect(cx+i*3.8,cy+j*3.8,3.3,3.3);
      }
    }
  });
  const weave=standard(0xffffff,{map:yarn,bumpMap:yarn,bumpScale:.0009,roughness:.97});
  const sock=new T.Shape();
  sock.moveTo(-.070,0);sock.lineTo(.073,0);sock.bezierCurveTo(.058,-.098,.082,-.172,.079,-.222);
  sock.bezierCurveTo(.083,-.266,.057,-.282,.003,-.292);sock.lineTo(-.106,-.328);
  sock.bezierCurveTo(-.163,-.337,-.199,-.301,-.185,-.265);sock.bezierCurveTo(-.179,-.238,-.129,-.224,-.096,-.219);
  sock.bezierCurveTo(-.066,-.202,-.063,-.161,-.069,-.108);sock.closePath();
  const geo=new T.ExtrudeGeometry(sock,{depth:.040,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.012,bevelThickness:.010,curveSegments:10});
  const uv=geo.attributes.uv,pos=geo.attributes.position;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(pos.getX(i)+.19)/.28,(pos.getY(i)+.342)/.35);
  mesh(g,geo,weave);
  const cuff=standard(0xd8cbb0,{map:holiday.knit,bumpMap:holiday.knit,bumpScale:.0018,roughness:.97});
  box(g,0,-.024,.018,.171,.084,.084,cuff,.017);
  for(let i=0;i<16;i++){
    rod(g,[-.074+i*.01,-.057,.061],[-.074+i*.01,-.003,.061],.002,cuff,.002,4);
  }
  pipingCurve(g,[[-.041,.011,.02],[-.036,.075,.031],[-.012,.086,.036],[.007,.005,.026]],.0075,weave);
  ellipsoid(g,-.031,.071,.019,.015,.015,.013,holiday.brass);
}

function driedCitrus(){
  const skin=canvasTexture(192,192,(c,w,h)=>{
    const n=holiday.noise;c.translate(w/2,h/2);
    for(const [radius,col] of [[94,'#a74e1b'],[90,'#e49841'],[84,'#eac58a'],[77,'#b75f29']]){
      c.fillStyle=col;c.beginPath();c.arc(0,0,radius,0,tau);c.fill();
    }
    for(let s=0;s<10;s++){
      const a=s*tau/10+.038,b=(s+1)*tau/10-.04;
      const g=c.createRadialGradient(0,0,0,0,0,80);
      g.addColorStop(0,'#eab275');g.addColorStop(.58,s%2?'#ca752f':'#d3893e');g.addColorStop(1,'#b66625');
      c.fillStyle=g;c.beginPath();c.moveTo(0,0);c.arc(0,0,78-4*n(),a,b);c.closePath();c.fill();
    }
    for(let k=0;k<1150;k++){
      const a=n()*tau,r=Math.sqrt(n())*80; c.fillStyle=n()>.46?'rgba(255,217,148,.30)':'rgba(113,59,22,.18)';
      c.beginPath();c.ellipse(Math.cos(a)*r,Math.sin(a)*r,1.7,0.7,a,0,tau);c.fill();
    }
  });
  return standard(0xfff0d5,{map:skin,roughness:.79,side:T.DoubleSide});
}

function centerCitrus(p,x,y,z,r,surface){
  const g=group(p,x,y,z);g.rotation.set(.04,holiday.noise()*.7-.3,holiday.noise()*.6-.3);
  const rind=cyl(g,0,0,0,r,r,.009,holiday.copper,26);rind.rotation.x=Math.PI/2;
  for(const side of [-1,1]){
    const disc=mesh(g,new T.CircleGeometry(r*.99,28),surface,0,0,side*.0052);
    if(side<0)disc.rotation.y=Math.PI;
  }
}

function hearthWreath(p,x,y,z,r){
  const g=group(p,x,y,z);
  const path=t=>V(Math.cos(t*tau)*r,(Math.sin(t*tau)*r)*1.04,.014*Math.sin(t*tau*3));
  // Two bound layers fill the ring; the upper layer catches light between sprays.
  pineSwag(g,t=>{const v=path(t+.015);v.multiplyScalar(.93);v.z+=r*.07;return v;},Math.round(52*r+11),r*.42,true);
  pineSwag(g,path,Math.round(65*r+12),r*.54,true);
  for(const [a,s] of [[2.76,1],[.67,.78],[-.23,.69]]){
    const pos=path(a/tau);pos.z+=r*.34;
    pineCone(g,pos,r*.26*s);
  }
  velvetBow(g,[-r*.18,-r*.76,r*.43],r*.96);
  for(const s of [-1,1]){
    const top=[r*(s*.028-.16),-r*.86,r*.41];
    const bottom=[r*(s*.27-.16),-r*(s<0?1.19:1.31),r*.44];
    rod(g,top,bottom,r*.008,holiday.brass,r*.007,5);
    hangingBell(g,...bottom,r*(s<0?.93:.72),s*.31);
  }
  return g;
}

function holidayBiscuits(p){
  const g=group(p,.224,.678,.141);g.rotation.y=.3;
  const porcelain=standard(0xf1e2c6,{roughness:.30});
  turned(g,0,.006,0,[[.068,0],[.084,.006],[.099,.018],[.101,.024],[.093,.024],[.077,.015],[.022,.012]],porcelain,32);
  const dough=standard(0xb57643,{map:tex.plaster,roughness:.93}),icing=standard(0xf4e5bd,{roughness:.92});
  for(const [i,pos] of [[0,[-.022,.023,-.012]],[1,[.023,.031,.004]]]){
    const cookie=group(g,...pos);cookie.rotation.y=i*1.2-.14;
    const sh=new T.Shape(),edge=[];
    for(let k=0;k<10;k++){
      const a=(k+0.5)*Math.PI/5,r=k%2?.022:.045,px=Math.cos(a)*r,py=Math.sin(a)*r;
      if(k)sh.lineTo(px,py);else sh.moveTo(px,py);edge.push([px*.76,.011,-py*.76]);
    }
    sh.closePath();const biscuit=mesh(cookie,new T.ExtrudeGeometry(sh,{depth:.007,bevelEnabled:true,bevelSegments:1,bevelSize:.0014,bevelThickness:.0015}),dough);
    biscuit.rotation.x=-Math.PI/2;pipingCurve(cookie,edge,.0013,icing,true);
  }
}

function shelfChristmas(p,w,h){
  pineSwag(p,t=>V(-w*.50+t*w,h-.02-.072*Math.sin(Math.PI*t)+.018*Math.sin(t*tau),.30),20,.105);
  for(const s of [-1,1])velvetBow(p,[s*w*.48,h-.04,.33],.105);
  const candleStick=standard(0xaf8a59,{metalness:.68,roughness:.36});
  for(const [x,s] of [[-.63,1.16],[-.50,.72]]){
    turned(p,x,h+.073,-.04,[[.060,0],[.065,.017],[.039,.032],[.014,.093],[.026,.116],[.021,.134]],candleStick,18);
    candle(p,x,h+.207,-.04,s);
  }
}

function wrappedPaper(base,ink,style){
  const grain=canvasTexture(256,256,(c,w,h)=>{
    const noise=holiday.noise;
    c.fillStyle=base;c.fillRect(0,0,w,h);
    for(let i=0;i<3800;i++){
      c.fillStyle=noise()>.5?'rgba(242,225,175,.065)':'rgba(34,25,24,.075)';
      c.fillRect(noise()*w,noise()*h,1+3*noise(),1);
    }
    c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=1.4;
    for(let j=-1;j<=4;j++)for(let i=-1;i<=4;i++){
      c.save();c.translate(i*64+(j%2)*32,j*64);c.rotate((i+j)%2?.39:-.27);
      if(style==='sprig'){
        c.beginPath();c.moveTo(-6,12);c.lineTo(6,-13);
        for(let k=0;k<6;k++){
          const x=-5+k*1.85,y=9-k*3.6;
          c.moveTo(x,y);c.lineTo(x-4,y-5);c.moveTo(x,y);c.lineTo(x+6,y-2.7);
        }
        c.stroke();
      }else{
        for(let k=0;k<4;k++){
          c.rotate(Math.PI/4);c.beginPath();c.moveTo(-7,0);c.lineTo(7,0);c.stroke();
        }
        c.fillRect(13,18,1.5,1.5);
      }
      c.restore();
    }
  });
  return standard(0xe7ded1,{map:grain,bumpMap:grain,bumpScale:.0012,roughness:.83});
}

// The bark and sawn wood use distinct surfaces. Small radial splits interrupt
// the growth rings at the cut end of each log.
function hearthLogRack(x,z){
  const g=group(room,x,0,z);g.rotation.y=-.17;
  const iron=standard(0x3d3e39,{metalness:.66,roughness:.46});
  for(const s of [-1,1]){
    const zz=s*.16;
    pipingCurve(g,[[-.24,.48,zz],[-.21,.28,zz],[-.14,.11,zz],[.02,.086,zz],[.16,.15,zz],[.23,.44,zz]],.013,iron);
    for(const dx of [-.135,.135])rod(g,[dx,.097,zz],[dx*1.30,.019,zz*1.09],.013,iron,.016,8);
  }
  for(const dx of [-.23,.23])rod(g,[dx,.44,-.17],[dx,.44,.17],.012,iron,.012,9);
  addScannedFirewood(g);
  contact(x,z,.73,.63);
}

function pineCone(p,at,length){
  const g=group(p,at.x,at.y,at.z);
  g.rotation.set(1.02,.38,holiday.noise()*2);
  const rind=holiday.copper;
  ellipsoid(g,0,0,0,length*.28,length*.47,length*.28,rind);
  const positions=[],uv=[];const vertex=(a,r,y)=>[Math.cos(a)*r*length,y*length,Math.sin(a)*r*length];
  for(let k=0;k<30;k++){
    const h=k/29,a=k*2.399,span=.16+.12*Math.sin(h*Math.PI);
    const radius=.075+.246*Math.pow(Math.sin(Math.PI*(h*.91+.055)),.78);
    const y=h*.87-.45;
    const base=vertex(a,radius*.69,y-.105),left=vertex(a-span,radius,y+.011),right=vertex(a+span,radius,y+.011),crest=vertex(a,radius*1.24,y+.10);
    for(const tri of [[base,left,crest],[base,crest,right]]){
      for(const v of tri)positions.push(...v);
      uv.push(.5,0,0,1,1,1);
    }
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  mesh(g,geo,holiday.coneScales);
}
