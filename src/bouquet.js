// The bouquet is drawn in the sideboard's local frame. Keep the sampler pure
// so the offline visibility pass and the web player share exactly one mesh.
function bouquetSurfaces(){
  const {sin,cos,PI,abs,sqrt,min,max,pow}=Math, tau=2*PI;
  let seed=8206221;
  const rnd=(a=0,b=1)=>a+(b-a)*(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const add=(p,v,s=1)=>[p[0]+v[0]*s,p[1]+v[1]*s,p[2]+v[2]*s];
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
  const sub=(p,v)=>add(p,v,-1),scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const unit=v=>scale(v,1/(Math.hypot(...v)||1));
  const smooth=x=>{const t=max(0,min(1,x));return t*t*(3-2*t)};
  const arc=t=>max(0,sin(t*PI));
  function frame(p,n,roll=0){
    const w=unit(n),a=unit(cross(abs(w[1])>.98?[1,0,0]:[0,1,0],w)),b=cross(w,a);
    const u=add(scale(a,cos(roll)),b,sin(roll)),v=cross(w,u);
    return (x,y,z)=>add(add(add(p,u,x),v,y),w,z);
  }
  const bins=Object.fromEntries(['petal','leaf','paper','satin','seed','fluff'].map(k=>[k,{pos:[],uv:[],tint:[],indices:[]}]));
  function sheet(type,n,m,shape,pigment){
    const {pos,uv,tint,indices}=bins[type],start=pos.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m;
      pos.push(...shape(u,v));uv.push(u,v);
      tint.push(...(typeof pigment==='function'?pigment(u,v):pigment));
      if(i<n&&j<m){
        const k=start+i+j*(n+1);
        indices.push(k,k+1,k+1+n,k+1+n,k+1,k+2+n);
      }
    }
  }
  function tube(start,end,r0,r1,c,n=6){
    const axis=sub(end,start),f=frame(start,axis),len=Math.hypot(...axis);
    sheet('seed',n,1,(u,v)=>{
      const r=r0+(r1-r0)*v;
      return f(r*cos(u*tau),r*sin(u*tau),v*len);
    },c);
  }
  function oval(f,x,y,z,a,b,c,color,n=10,m=6){
    sheet('seed',n,m,(u,v)=>f(x+a*cos(u*tau)*arc(v),y+b*sin(u*tau)*arc(v),z-c*cos(v*PI)),color);
  }
  // Stems converge at the bound neck. Different lengths and pitches give a
  // flower its own outline even when looking straight down from the doorway.
  const knot=[.133,.083,.004],stem=[79,89,56];
  function head(p,n,roll,r){
    const f=frame(p,n,roll);
    tube(knot,f(0,0,-.66*r),.0034,.0024,stem);
    oval(f,0,0,-r*.47,.55*r,.55*r,.33*r,[48,69,45],9,5);
    return f;
  }
  const tones=[
    [[156,49,78],[245,154,177],[255,225,221]],
    [[169,69,81],[251,185,184],[255,243,224]],
    [[195,91,97],[255,204,188],[255,250,227]],
    [[140,45,68],[234,136,164],[255,195,205]]
  ];
  function rose(p,r,n,shade,openness=1){
    const f=head(p,n,rnd(-PI,PI),r);
    const [heart,base,tip]=tones[shade];
    // Receptacle and rolled centre cover the back of a bloom at grazing angles.
    oval(f,0,0,-r*.222,.756*r,.756*r,.525*r,mix(heart,base,.51),19,11);
    oval(f,0,0,r*.225,.391*r,.391*r,.318*r,mix(heart,base,.32),12,8);
    // The bud is wound around one axis. Outer petals flare and turn down
    // along the rim, each with a different lip, notch and overlap.
    const count=openness<.6?15:26;
    for(let i=0;i<count;i++){
      const t=(i+.55)/count,d=pow(t,.91),turn=i*2.39996+rnd(-.21,.21);
      const spread=(2.02-.98*d)*rnd(.95,1.09),skew=rnd(-.28,.28),rise=rnd(-.072,.073);
      const flared=(.06+.94*openness)*d,lip=rnd(.52,1.32),crease=rnd(-.55,.55);
      const tint=mix(base,tip,rnd(.04,.25)+d*.26);
      sheet('petal',15,10,(u,v)=>{
        const q=2*u-1,bend=arc(u),end=v*v*v*v,creaseDepth=Math.exp(-((q-crease)**2)*74);
        const a=turn+q*spread*(.56+.44*sqrt(v))+(1.04-.95*t)*v+skew*v*arc(v);
        const rim=(.55+.45*arc(u))*(1+.14*cos(8*q+turn)+.06*sin(15*q+turn));
        const furrow=.015*sin(q*10+turn+v*1.1)+.009*cos(19*q-turn);
        const rho=.018+d*(.23+.54*v+.084*arc(v))+.116*q*v*(1-.6*d)+.066*(1-d)*v
           +(.29*lip*flared*flared*rim-.062*(1-flared))*end+furrow*d*v+.025*d*creaseDepth*end;
        const z=-.64+v*(1.35-.178*d+rise*1.28-.174*q*q+.087*q+skew*q*.31)+.050*sin(4*q+turn)*end
           +(.043-.103*flared*lip)*end*rim-.065*end*creaseDepth+.04*furrow*end-.015*cos(q*16+turn)*end;
        return f(r*rho*cos(a),r*rho*sin(a),r*z);
      },(u,v)=>{
        const light=smooth((v-.56)/.45);
        const c=mix(heart,tint,smooth(v*1.16));
        return mix(c,tip,light*(.18+.44*d+.39*smooth((v-.87)*9))*(.72+.28*arc(u)));
      });
    }
  }
  for(const args of [
    [[-.336,.218,.055],.059,[-.61,.77,.69],0,.76],
    [[-.239,.268,.062],.062,[-.27,.91,.69],1],
    [[-.155,.279,.046],.055,[.23,.94,.84],0,.56],
    [[-.281,.225,.11],.036,[-.38,.86,.74],3,.45],
    [[-.301,.123,.108],.048,[-.68,.12,.96],1],
    [[-.235,.098,.070],.042,[-.37,-.19,1],0,.81],
    [[-.166,.149,.145],.060,[-.038,.12,1],0],
    [[-.063,.201,.109],.057,[.19,.44,1],2],
    [[.026,.163,.075],.063,[.51,.29,.88],1],
    [[-.153,.065,.160],.048,[-.05,-.24,1],1],
    [[-.024,.065,.117],.046,[.4,-.18,1],2],
    [[-.071,.238,.017],.039,[.61,.79,.35],0,.7]
  ])rose(...args);
  // Phalaenopsis. Three narrow sepals sit behind two asymmetrical wings.
  // Paired curled side lobes frame the spotted throat and two fine tendrils.
  function orchid(p,r,n,roll){
    const f=head(p,n,roll,r);
    for(const [a,w,l,h] of [[.08,.36,.89,-.13],[2.46,.29,.92,-.17],[-2.48,.33,.85,-.10],[1.17,.576,1,.09],[-1.26,.575,1.01,.025]]){
      const wing=w>.4,s=a>0?1:-1;
      sheet('petal',23,20,(u,v)=>{
        const q=2*u-1,border=pow(abs(q),6)+pow(v,8);
        const width=pow(arc(v),wing?.51:.67)*(.67+.46*v);
        const x=w*q*width*(1+border*(.023*sin(v*19+a)+.012*cos(q*14)))+s*.053*sin(PI*v);
        const y=l*v-.065*q*q*arc(v);
        const curl=.18*q*q*width+.014*border*cos(q*15+v*14)+.005*sin(q*21+v*17)*v;
        const z=h*v+.13*arc(v)+.074*v*v+curl-.17*pow(v,4)+.12*q*v*s;
        return f(r*(x*cos(a)+y*sin(a)),r*(y*cos(a)-x*sin(a)),r*z);
      },(u,v)=>mix([238,153,115],[255,249,240],smooth(.48+v*.68+.15*cos(PI*u)-.16*arc(u))));
    }
    oval(f,0,.018*r,.132*r,.067*r,.092*r,.142*r,[255,244,206]);
    for(const s of [-1,1]){
      sheet('petal',11,11,(u,v)=>{
        const a=v*1.95+.17;
        return f(s*r*(.046+.109*sin(a)),r*(-.093+(u-.4)*.241*sqrt(arc(v))-.053*v),
          r*(.147+.24*v+.043*cos(PI*u)-.058*sin(v*PI)));
      },(u,v)=>mix([242,153,13],[255,248,232],smooth(v+u-.66)));
      let prev=f(0,-r*.24,r*.31);
      for(let i=1;i<=8;i++){
        const t=i/8,next=f(s*r*(.145*sin(t*2.8)),r*(-.24+.137*pow(t,2)),r*(.306+.10*t));
        tube(prev,next,.00085-i*.000065,.0008-i*.000065,[255,239,207],4);prev=next;
      }
      for(let i=0;i<9;i++)oval(f,s*r*rnd(.013,.061),-r*rnd(.095,.156),.264*r,.00075,.001,.0008,[156,46,39],5,3);
    }
    sheet('petal',10,12,(u,v)=>f(r*(2*u-1)*.13*arc(v),r*(-.09-.165*v),r*(.24+.051*v+.045*(2*u-1)**2)),(u,v)=>mix([247,168,21],[255,254,216],v));
  }
  orchid([-.249,.196,.186],.080,[-.19,.47,1],-.38);
  orchid([.010,.119,.192],.078,[.30,.21,1],.51);
  // Two globular seed heads with hundreds of small florets.
  function globe(p,r,dark){
    const f=head(p,[0,.25,1],0,r),base=dark?[38,49,39]:[172,73,56],tip=dark?[137,155,127]:[254,164,119];
    oval(f,0,0,0,.92*r,.92*r,.92*r,base,20,11);
    for(let i=0;i<364;i++){
      const z=1-i/282,b=sqrt(1-z*z),a=i*2.39996,n=[b*cos(a),b*sin(a),z],l=r*rnd(.96,1.09);
      const q=f(...scale(n,l)),g=frame(q,sub(q,p));
      const k=r*rnd(.046,.084),tint=mix(base,tip,rnd(.5,1));
      sheet('seed',5,2,(u,v)=>g(k*cos(u*tau)*(.45+.55*v),k*sin(u*tau)*(.45+.55*v),k*(v*1.9-1.4)),(u,v)=>mix(base,tint,v));
    }
  }
  globe([-.092,.11,.165],.037,true);
  globe([-.114,.235,.085],.032,false);
  // Fern pinnae and waxy ruscus leaves share a central vein but have
  // different twist, serration and fall at the edges.
  function blade(p,end,width,n,colors,fern=false){
    const axis=sub(end,p),dir=unit(axis),side=unit(cross(dir,n)),out=cross(side,dir),twist=rnd(-.7,.67);
    sheet('leaf',fern?4:8,fern?14:12,(u,v)=>{
      const q=u*2-1,s=arc(v),t=width*pow(s,fern?.62:.82);
      const serrate=fern?(1-.18*(Math.round(v*14)%2)):(1+.055*cos(v*26)*q);
      const z=t*(.37-.28*abs(q)+twist*q*v-.36*v*v*v);
      return add(add(add(p,axis,v),side,q*t*serrate),out,z);
    },(u,v)=>scale(mix(colors[0],colors[1],smooth(v*1.3)),.81+.17*abs(2*u-1)+(abs(u-.5)<.05?.3:0)));
  }
  const sage=[[66,80,70],[122,133,105]],dusty=[[99,67,75],[224,167,176]],winter=[[54,64,59],[195,179,183]];
  function branch(p,end,count,width,n,colors,fern){
    const axis=sub(end,p),dir=unit(axis),side=unit(cross(dir,n));
    tube(p,end,.00155,.00035,colors[0]);
    for(let j=0;j<count;j++)for(const s of [-1,1]){
      const v=(j+.23+.18*s)/count,a=add(p,axis,v),k=width*(.48+.62*arc(.27+.76*v))*rnd(.82,1.14);
      const b=add(add(add(a,side,s*k),dir,k*rnd(.58,1.28)),n,rnd(-.009,.012));
      blade(a,b,k*(fern?.225:.39),n,colors,fern);
    }
    blade(add(p,axis,.92),add(end,dir,width*.7),width*.25,n,colors,fern);
  }
  for(let j=0;j<16;j++){
    const a=j*2.4,p=[-.16+.138*cos(a),.17+.08*sin(a),-.011],end=[-.18+.215*cos(a),.19+.11*sin(a),rnd(-.06,.027)];
    blade(p,end,rnd(.02,.045),[.22,.51,1],sage);
  }
  branch([-.169,.264,.048],[-.296,.359,.033],12,.054,[.04,.65,1],winter,true);
  branch([-.236,.274,.035],[-.364,.326,.037],10,.038,[.12,.92,.75],sage,true);
  branch([-.135,.21,.024],[-.137,.349,.011],8,.024,[.45,.44,1],dusty,true);
  branch([-.232,.073,.134],[-.335,.042,.178],10,.037,[.16,.56,1],sage,true);
  branch([-.042,.192,.068],[.024,.307,-.022],5,.036,[0,.45,1],dusty,false);
  branch([-.21,.113,.13],[-.355,.091,.155],4,.033,[-.1,.25,1],dusty,false);
  branch([.085,.145,.05],[.107,.23,.112],4,.03,[.25,.46,1],sage,false);
  // Pink spathe with a raised centre line and a stippled spadix.
  const fan=head([-.079,.268,-.03],[.26,.62,.94],-.12,.04);
  sheet('leaf',16,18,(u,v)=>{
    const q=u*2-1,b=arc(v)**.59;
    return fan(.053*q*b,.117*v-.025*abs(q)*b,-.008*(1-abs(q))*b+.019*q*q*b+.009*v*v);
  },(u,v)=>mix([158,69,82],[248,165,163],.3+.34*v+.36*abs(2*u-1)));
  tube(fan(0,.01,.003),fan(.008,.101,.019),.0078,.0022,[241,185,180],12);
  // Feathers and finely branched preserved asparagus. Each strip follows
  // a curved rachis and has its own fine, cut-out filament texture.
  function plume(start,end,w,c,lean){
    const axis=sub(end,start),dir=unit(axis),side=unit(cross(dir,[.02,.36,1]));
    sheet('fluff',4,10,(u,v)=>{
      const q=u*2-1;
      return add(add(add(start,axis,v),side,w*(q+lean*arc(v))),[0,0,1],w*(.26*q*q+.58*sin(v*PI)));
    },c);
  }
  const ivory=[250,238,232],blush=[245,167,184];
  for(const [a,b,w,lean] of [
    [[-.354,.176,.02],[-.45,.355,.056],.043,.61],[[-.33,.17,.04],[-.396,.367,.003],.04,-.73],
    [[-.345,.188,.012],[-.436,.256,.066],.028,.14],[[.045,.132,.01],[.142,.316,.014],.035,-.53],
    [[.042,.155,.018],[.168,.238,.033],.027,.5],[[-.123,.055,.184],[.001,.037,.214],.019,.65]
  ])plume(a,b,w,ivory,lean);
  for(const [p,q,color] of [
    [[-.37,.121,.081],[-.438,.173,.109],blush],[[-.361,.113,.101],[-.399,.211,.097],blush],
    [[-.255,.077,.128],[-.292,.047,.207],ivory],[[-.216,.075,.157],[-.195,.122,.199],blush],
    [[-.079,.236,.053],[-.046,.355,.082],blush],[[.054,.169,.081],[.080,.233,.052],ivory]
  ]){
    const axis=sub(q,p);
    tube(p,q,.00096,.00038,color);
    for(let k=0;k<11;k++){
      const a=add(p,axis,k/12),b=add(a,[rnd(-.028,.025),rnd(-.009,.035),rnd(.006,.027)]);
      plume(a,b,.011,color,rnd(-.4,.4));
    }
  }
  // Florist paper doubles back behind the blooms. Low pleats rest on
  // the table. The upper sheets leave dark, uneven points between the ferns.
  const charcoal=[35,34,38],pearl=[232,214,207],inside=[61,55,60];
  for(let j=0;j<11;j++){
    const theta=j*tau/11,reach=rnd(.43,.536),flare=rnd(.39,.52),fold=rnd(-.67,.73);
    const paper=j===4||j===7?pearl:j%3===2?inside:charcoal;
    sheet('paper',22,17,(u,v)=>{
      const q=2*u-1,a=theta+q*flare+v*.24,back=cos(a),up=sin(a);
      const bend=.007*sin(a*16-v)+.004*cos(a*39-.7*v)+.003*cos(19*q+fold)*v;
      const k=.049+(.139+.01*up)*v**1.24+bend+.008*abs(q)+.017*abs(q-fold)*v;
      const len=reach-.066*abs(q-fold*.48)-.114*max(0,back)*v;
      return [.147-v*len,max(.003,.076+.106*v+up*k),.011+k*back*.73-.071*v-.069*v*max(0,back)-.049*max(0,up)*v];
    },(u,v)=>scale(paper,.76+.19*arc(u)+.28*v));
  }
  sheet('paper',72,16,(u,v)=>{
    const a=tau*u,r=.048+.024*v+.004*sin(a*13+.36*v)+.003*cos(a*7-v);
    return [.134+v*(.214+.013*sin(5*a)+.012*cos(a*3)),max(.002,.078+r*sin(a)),.007-.053*v+r*cos(a)];
  },(u,v)=>mix(charcoal,inside,.46*arc(u)+.22*v));
  for(let i=0;i<14;i++){
    const a=tau*i/14;
    tube([.29,.068,-.028],[rnd(.358,.395),.07+.039*sin(a),-.051+.039*cos(a)],.0047,.0039,[92,102,66]);
  }
  // A satin ribbon has a lighter selvage on either side, and the broad
  // highlight follows the twist of each loop as the visitor walks past it.
  const silk=(u,v)=>mix([237,173,188],[255,239,217],.14+.16*arc(v)+.45*pow(abs(2*u-1),15));
  sheet('satin',10,48,(u,v)=>[.126+.038*u,.084+.058*sin(v*tau),.004+.072*cos(v*tau)],silk);
  function ribbon(points,width,angle,turn){
    const at=t=>{
      let p=points;
      while(p.length>1)p=p.slice(1).map((b,i)=>mix(p[i],b,t));
      return p[0];
    };
    sheet('satin',8,36,(u,v)=>{
      const p=at(v),t=unit(sub(at(min(1,v+.001)),at(max(0,v-.001))));
      const side=unit(cross(t,[0,.06,1])),normal=cross(t,side),a=angle+turn*v,q=2*u-1;
      const w=width*(.75+.25*arc(v));
      return add(add(p,side,w*q*cos(a)),normal,w*(q*sin(a)+.21*q*q+.033*cos(8*q)));
    },silk);
  }
  const tie=[.149,.118,.092];
  for(const s of [-1,1]){
    ribbon([tie,[.159+s*.134,.205,.135],[.145+s*.124,.056,.194],tie],.017,s*.16,s*2.84);
    ribbon([tie,[.147+s*.092,.113,.221],[.145+s*.071,-.006,.262],[.109+s*.133,-.126,.25],[.156+s*.055,-.162+s*.037,.229]],.014,s*.2,s*3.22);
  }
  oval(frame(tie,[0,.43,1]),0,0,.006,.019,.012,.012,[235,164,185]);
  const top=[.079,.312,.025];
  ribbon([[-.192,.225,-.012],[-.16,.375,.11],[.026,.386,.031],top],.011,.04,1.32);
  ribbon([top,[.184,.24,.183],[.094,.199,.171],[.059,.144,.169]],.013,.60,1.96);
  ribbon([top,[-.031,.386,.078],[.064,.405,-.023],top],.013,.42,2.42);
  ribbon([top,[.172,.30,.012],[.134,.206,.021],top],.013,.11,-2.62);
  oval(frame(top,[.18,.51,1]),0,0,.007,.011,.009,.008,[234,153,167]);
  // Small pink hydrangea florets tucked below the main flowers. Their
  // shorter stems cover the gaps without flattening the front silhouette.
  for(const [x,y,z] of [[-.185,.23,.101],[-.11,.174,.086],[-.052,.156,.104],[-.208,.114,.098],[-.086,.068,.090],[-.293,.181,.074],[-.011,.221,.057]]){
    for(let j=0;j<8;j++){
      const a=2.4*j,k=.038*sqrt(j/8),point=[x+k*cos(a),y+k*sin(a),z+rnd(.003,.03)];
      const f=frame(point,[rnd(-.7,.7),rnd(.07,.91),1],j);
      tube([x+.029,y-.032,z-.06],point,.0011,.0008,stem,4);
      const rad=rnd(.013,.026),color=mix([218,102,136],[255,201,208],rnd(.1,.85));
      for(let l=0;l<4;l++){
        const angle=l*1.5708+rnd(-.16,.16);
        sheet('petal',6,6,(u,v)=>{
          const q=2*u-1,w=.596*q*sqrt(arc(v));
          return f(rad*(v*cos(angle)-w*sin(angle)),rad*(v*sin(angle)+w*cos(angle)),rad*(.47*v+.24*w*w+.115*q+.084*cos(8*q)*v));
        },(u,v)=>mix([157,57,96],color,smooth(v*1.4)));
      }
      oval(f,0,0,.002,.002,.002,.002,[239,183,141],5,3);
    }
  }
  return bins;
}
// The embedded bake stores visibility to the room, the soft key and the
// lantern. Keep petals indexed and render only six batches, including silk.
function placeDoorBouquet(table){
  const data=atob(BOUQUET_LIGHT),bins=bouquetSurfaces();
  const root=group(scene);table.updateWorldMatrix(true,false);
  root.matrix.copy(table.matrixWorld).multiply(new T.Matrix4().makeTranslation(0,.856,0));
  root.matrixAutoUpdate=false;
  let seed=831;
  const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  function texture(label){
    const map=canvasTexture(256,384,(c,w,h)=>{
      if(label==='fluff'){
        c.lineCap='round';c.strokeStyle='#fff4e9';c.lineWidth=2.2;
        c.beginPath();c.moveTo(128,h);c.lineTo(128,26);c.stroke();
        for(let i=0;i<480;i++){
          const t=random(),side=i%2?-1:1,y=h*(.97-t*.83);
          const x=(.38+.6*random())*(23+Math.sin(t*Math.PI)*103)*side,dy=(21+random()*103)*(1-.51*t);
          c.lineWidth=.48+1.13*random();c.strokeStyle=i%3?'#fff9ed':'#ffebdf9c';
          c.beginPath();c.moveTo(128,y);c.bezierCurveTo(128+x*.6,y-dy*.2,128+x*.6,y-dy*.83,128+x,y-dy);c.stroke();
        }
        return;
      }
      c.fillStyle='#fff';c.fillRect(0,0,w,h);
      if(label==='petal'){
        for(let j=0;j<182;j++){
          const x=random()*w,y=random()*h*.22;
          c.strokeStyle=j%7?'#7137340a':'#84485713';c.lineWidth=.6+random();
          c.beginPath();c.moveTo(w*.5+(x-w*.5)*.62,h);c.quadraticCurveTo(x+6*Math.sin(j),h*.34,x,-y);c.stroke();
        }
      }
      if(label==='leaf'){
        c.lineWidth=3;c.strokeStyle='#1e261e29';
        for(const side of [-1,1])for(let j=0;j<16;j++){
          const y=h*(j+.4)/15;
          c.beginPath();c.moveTo(128,y);c.quadraticCurveTo(128+side*81,y-23,128+side*130,y-74);c.stroke();
        }
      }
      if(label==='satin'){
        c.fillStyle='#69265219';
        for(let i=0;i<128;i++)c.fillRect(i*2,0,1,h);
      }
      if(label==='paper'){
        c.strokeStyle='#35303a24';c.lineWidth=1;
        for(let i=0;i<2000;i++){
          const x=random()*w,y=random()*h;
          c.beginPath();c.moveTo(x,y);c.lineTo(x+random()*4,y+6);c.stroke();
        }
      }
      for(let i=0;i<14000;i++){
        c.fillStyle=i%2?'#74484716':'#5e395615';c.fillRect(random()*w,random()*h,.8,1.1);
      }
    });
    map.anisotropy=4;return map;
  }
  let offset=0;
  for(const [key,b] of Object.entries(bins)){
    const geometry=new T.BufferGeometry(),value=new Uint8Array(b.pos.length);
    if(key!=='fluff'){
      for(let i=0;i<value.length;i++)value[i]=data.charCodeAt(offset++);
    }else value.fill(221);
    geometry.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    geometry.setAttribute('light',new T.BufferAttribute(value,3,true));
    geometry.setAttribute('pigment',new T.Uint8BufferAttribute(b.tint.map(x=>clamp(x,0,255)),3,true));
    geometry.setIndex(b.indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const material=new T.ShaderMaterial({
      uniforms:{fabric:{value:texture(key)}},
      side:T.DoubleSide,toneMapped:false,
      defines:{[key.toUpperCase()]:1},
      vertexShader:`
        attribute vec3 light,pigment;
        varying vec3 N,P,V,c,vis;
        varying vec2 tex;
        void main(){
          P=position; N=normal; c=pigment; vis=light; tex=uv;
          // An orthonormal frame makes the eye and both lights local.
          V=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-P;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D fabric;
        varying vec3 N,P,V,c,vis;
        varying vec2 tex;
        void main(){
          vec4 sampleColor=texture2D(fabric,tex);
          vec3 albedo=pow(c,vec3(2.2))*sampleColor.rgb;
          vec3 view=normalize(V),n=normalize(N+vec3(.00001));
          if(dot(view,n)<0.)n=-n;
          vec3 soft=normalize(vec3(-.62,1.05,.66)-P);
          vec3 lamp=vec3(.51,.16,.06)-P;
          float nearness=.13/(.08+dot(lamp,lamp));
          lamp=normalize(lamp);
          float room=vis.r,sky=smoothstep(.015,.98,vis.g),warm=vis.b,thin=.14;
          #ifdef PETAL
            thin=.46;
          #endif
          #ifdef SATIN
            thin=.36;
          #endif
          float key=sky*(.27+.73*max(dot(n,soft),-thin*dot(n,soft)));
          float fill=warm*(.31+.69*max(dot(n,lamp),-thin*dot(n,lamp)))*nearness;
          vec3 ambient=vec3(.10,.072,.078)+room*vec3(.66,.612,.64);
          vec3 radiance=ambient+vec3(.83,.787,.76)*key+vec3(.95,.58,.31)*fill;
          float grazing=pow(1.-max(0.,dot(view,n)),3.);
          vec3 halfDir=normalize(view+soft);
          float sheen=sky*pow(max(0.,dot(halfDir,n)),17.);
          vec3 spec=vec3(.031,.024,.022)*(sheen+grazing*room);
          #ifdef PETAL
            radiance+=vec3(.12,.078,.042)*max(0.,dot(soft,n))+vec3(.154,.072,.065)*(1.-room)+vec3(.27,.21,.19)*pow(tex.y,9.);
            spec+=vec3(.055,.038,.032)*sky*grazing;
          #endif
          #ifdef SATIN
            spec+=vec3(.61,.51,.44)*(sheen+.54*grazing+.54*warm*pow(max(0.,dot(normalize(view+lamp),n)),29.));
          #endif
          #ifdef PAPER
            spec+=vec3(.02)*sheen;
          #endif
          #ifdef FLUFF
            if(sampleColor.a<.21)discard;
            radiance=vec3(.74,.71,.72)+.39*tex.y;
          #endif
          vec3 col=albedo*radiance+spec;
          // Soft shoulder for the white orchid in the lantern highlight.
          col=min(col,vec3(.7))+.3*(1.-exp(-max(vec3(0.),col-.7)*3.3));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    });
    mesh(root,geometry,material);
  }
  // Broad shadow from the white diffuser and a smaller contact shadow on the paper.
  const shade=glowMat(0x180e0b,.63,false);
  plane(root,-.171,.137,-.331,1.14,.79,shade);
  plane(root,-.412,.104,-.329,.56,.507,glowMat(0x1c0c09,.48,false));
  if(offset!==data.length)throw Error('Rebuild bouquet-light.bin after editing the floral mesh.');
  for(const [x,z,w,d,a] of [[-.163,.009,.86,.377,.98],[-.17,.039,.63,.316,.93],[.198,-.025,.52,.264,.86],[.117,.040,.295,.19,.75]]){
    flat(root,x,.001,z,w,d,glowMat(0x14080e,a,false));
  }
}
