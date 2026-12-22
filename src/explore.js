const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const roomPose={x:.65,z:6.10,y:1.60,yaw:.105,pitch:.139};
const introDuration=15240;
const pose={...roomPose};
let mode='room',overlay='',photoIndex=0,lastFocus=null,place='',spin=-.055,spinVelocity=0;
let walkSpeed=0,targetEye=roomPose.y;
let route=[],endLook=null,arrived=null,hoverPhoto=-1,elapsed=0,reveal=reduceMotion?1:0;
let introStart=performance.now(),lastNow=introStart,mouse=null,hold=null,toastUntil=0,dest=null,focusPose=null;
const keystrokes=new Set();
function notice(message,ms=3200){
  const el=byId('status');el.textContent=message;el.classList.add('on');toastUntil=performance.now()+ms;
}
function setGuide(){
  const atTree=mode==='tree';
  if(!atTree&&starBurstActive())setStarBurst(false);
  const galaxy=atTree&&starBurstActive();
  if(!galaxy)document.body.classList.remove('quiet-sky');
  document.body.dataset.galaxy=String(galaxy);document.body.dataset.mode=mode;
  byId('nav').hidden=atTree;byId('treeNav').hidden=!atTree;
  byId('scatterTree').setAttribute('aria-pressed',String(galaxy));
  byId('scatterTree').querySelector('span').textContent=galaxy?'收回照片':'散开照片';
  byId('return').hidden=galaxy;
  byId('scatterTree').querySelector('use').setAttribute('href',galaxy?'#i-star':'#i-scatter');
  byId('modeName').textContent=atTree?'树前看照片':'房间漫游';
  const hands=document.body.dataset.hand==='on',touch=matchMedia('(pointer:coarse)').matches;
  if(hands)byId('guideText').textContent=touch?'点地面走动 · 指向照片后轻捏':'WASD 走动 · 鼠标环顾 · 指向照片后轻捏';
  else if(touch)byId('guideText').textContent=atTree?'滑动转树 · 轻点照片':'点地面走动 · 拖动环顾 · 轻点照片';
  else byId('guideText').textContent=atTree?'拖动转树 · 点开照片 · WASD 走动':'WASD 走动 · 拖动环顾 · 点照片打开';
  if(atTree&&starBurstActive()){
    byId('modeName').textContent='屋内星河 · '+photos.length+' 张';
    byId('guideText').textContent=hands?'张掌横移 · 张开放大外圈金框照片 · 捏合收回':'左右拖动星河 · 点照片细看';
  }
  document.querySelectorAll('[data-go]').forEach(b=>{b.dataset.selected=String(b.dataset.go===place);});
}
let resting=0,turnStart=null,turnTime=0;
function stopMotion(){waitForOrbit=false;resting=0;turnStart=null;route=[];walkSpeed=0;arrived=null;endLook=null;dest=null;byId('destination').hidden=true;}
function finishIntro(){if(document.body.dataset.journey==="lighting")completeIllumination();}
function restoreRoom(){
  const old=focusPose||roomPose,fromSpace=starBurstActive();
  focusPose=null;mode='room';place='';setGuide();
  targetEye=old.y;hoverPhoto=-1;byId('target').hidden=true;
  // Keep the vanishing point still while the prints converge. An explicit
  // navigation command always takes precedence over the return walk.
  moveTo(old.x,old.z,{yaw:old.yaw,pitch:old.pitch});
  waitForOrbit=fromSpace&&burstLinear>0;
  keystrokes.clear();spinVelocity=0;mouse=null;
}
let waitForOrbit=false;
function orbitTransition(){
  return burstRequested ? burstLinear<.87 : burstLinear>0;
}
let framingX=0,framingY=0;
function updateCamera(){
  const sharing=overlay==='story'||overlay==='ticket',wide=innerWidth>=920||(innerWidth>innerHeight&&innerHeight<=510);
  const showSnow=sharing&&activeMemory==='snow';
  const frac=reduceMotion?1:.24;
  framingX=lerp(framingX,sharing&&wide?Math.min(innerWidth*.216,272):0,frac);
  const lift=showSnow?Math.min(innerHeight*.13,124):Math.min(innerHeight*.19,172);
  framingY=lerp(framingY,sharing&&!wide?lift:0,frac);
  if(Math.abs(framingX)+Math.abs(framingY)>.18)
    camera.setViewOffset(innerWidth,innerHeight,framingX,framingY,innerWidth,innerHeight);
  else if(camera.view?.enabled)camera.clearViewOffset();

  // Follow the first rising spark, then settle before the prints unfold.
  const lifting=document.body.dataset.journey==='lighting'&&!reduceMotion;
  const ascend=lifting?smooth(.018,.408,reveal):1;
  const arc=lifting?Math.sin(smooth(.006,.58,reveal)*Math.PI):0;
  const slide=.34*arc;
  camera.position.set(pose.x-slide,pose.y-.103*arc,pose.z-.145*arc);
  camera.rotation.set(pose.pitch-.252*(1-ascend)+.012*arc,pose.yaw-slide*.136,0,'YXZ');camera.updateMatrixWorld();
}
function aim(p,x,y,z) {
  const dx=x-p.x,dz=z-p.z;
  return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(y-p.y,Math.hypot(dx,dz))};
}
function wrap(x){return Math.atan2(Math.sin(x),Math.cos(x));}
const bodies=[
  [-2.68,-.08,.73,.73],[-2.31,.99,.50,.50],[-2.41,-.94,.42,.42],
  [fireX,rear+.54,1.46,.75],[halfRoom-.26,-.64,.51,1.32],[-halfRoom+.24,-1.64,.54,1.09],
  [1.05,-2.04,.56,.46],[-1.45,-2.19,.32,.32],[wx,rear+.42,1.30,.53],[-2.53,front-.34,.93,.46],
  [3.26,front-.48,.53,.43],
  [-3.82,3.25,1.42,1.36],[-4.70,-3.39,.60,.60],[5.02,1.61,.65,1.30],[2.86,4.03,1.79,1.32]
];
function walkable(x,z){
  if(Math.abs(x)>halfRoom-.39||z<rear+.39||z>front-.39||Math.hypot(x-tx,z-tz)<2.20)return false;
  return !bodies.some(([cx,cz,rx,rz])=>((x-cx)/rx)**2+((z-cz)/rz)**2<1);
}
function walkRelative(sideways,forward){
  const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
  const steps=Math.max(1,Math.ceil(Math.hypot(sideways,forward)/.065));
  const dx=(sideways*c-forward*s)/steps,dz=(-sideways*s-forward*c)/steps;
  for(let i=0;i<steps;i++){
    if(walkable(pose.x+dx,pose.z))pose.x+=dx;
    if(walkable(pose.x,pose.z+dz))pose.z+=dz;
  }
}
function direct(a,b) {
  const d=Math.hypot(a.x-b.x,a.z-b.z),steps=Math.max(1,Math.ceil(d/.072));
  for(let j=1;j<=steps;j++)if(!walkable(lerp(a.x,b.x,j/steps),lerp(a.z,b.z,j/steps)))return false;
  return true;
}
// Connect each walkable floor cell only to its eight neighbours. The wider hall
// adds walkable area without quadratic navigation work during the offline opening.
const nodes=[],neighbours=new Map(),stride=.245;
const sqDist=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
for(let row=0;rear+.40+row*stride<front-.39;row++)for(let col=0;-halfRoom+.40+col*stride<halfRoom-.39;col++){
  const x=-halfRoom+.40+col*stride,z=rear+.40+row*stride;
  if(!walkable(x,z))continue;
  const node={x,z,edges:[]},i=nodes.length;nodes.push(node);
  for(const [dc,dr] of [[-1,0],[-1,-1],[0,-1],[1,-1]]){
    const other=neighbours.get((col+dc)+','+(row+dr));
    if(other!==undefined&&direct(node,nodes[other])){node.edges.push(other);nodes[other].edges.push(i);}
  }
  neighbours.set(col+','+row,i);
}
function nearestVisible(p,reachable){
  let best=-1,dist=Infinity;
  nodes.forEach((q,i)=>{
    const d=sqDist(p,q);
    if(d<dist&&(!reachable||direct(p,q))){best=i;dist=d;}
  });
  return best;
}
function findRoute(start,goal) {
  if(!walkable(goal.x,goal.z)){
    const i=nearestVisible(goal,false);
    if(i<0||sqDist(nodes[i],goal)>.64)return [];
    goal={x:nodes[i].x,z:nodes[i].z};
  }
  if(direct(start,goal))return [goal];
  const s=nearestVisible(start,true),end=nearestVisible(goal,true);
  if(s<0||end<0)return [];
  const open=new Set([s]),came=new Map(),cost=new Map([[s,0]]);
  const estimate=i=>Math.sqrt(sqDist(nodes[i],goal));let ok=false;
  while(open.size) {
    let cur=-1,best=Infinity;
    for(const i of open){const score=cost.get(i)+estimate(i);if(score<best){cur=i;best=score;}}
    if(cur===end){ok=true;break;}
    open.delete(cur);
    for(const other of nodes[cur].edges){
      const c=cost.get(cur)+Math.sqrt(sqDist(nodes[cur],nodes[other]));
      if(c>=(cost.get(other)??Infinity))continue;
      came.set(other,cur);cost.set(other,c);open.add(other);
    }
  }
  if(!ok)return [];
  const raw=[goal];for(let at=end;;at=came.get(at)){raw.unshift(nodes[at]);if(at===s)break;}
  const out=[];let last=start;
  for(let i=0;i<raw.length;){
    let far=raw.length-1;while(far>i&&!direct(last,raw[far]))far--;
    last=raw[far];out.push({x:last.x,z:last.z});i=far+1;
  }
  return out;
}
// Give the near boughs a little clearance on long cross-room walks.
// Use a gentle arc only if all of it is on the walkable floor. Any obstacle
// or a change of destination falls back to the original navigation graph.
function aisleCurve(a,b,path){
  if(path.length!==1||Math.abs(b.z-a.z)<4.6||Math.abs(a.x-b.x)<2.8)return path;
  const dx=b.x-a.x,dz=b.z-a.z,dist2=dx*dx+dz*dz;
  const t=clamp(((tx-a.x)*dx+(tz-a.z)*dz)/dist2,0,1);
  const nearX=a.x+t*dx-tx,nearZ=a.z+t*dz-tz;
  const dist=Math.hypot(nearX,nearZ);
  if(dist>=3.05||t<.15||t>.85)return path;
  const bulge=Math.min(1.85,(3.12-dist)/(2*t*(1-t)));
  const cx=(a.x+b.x)/2+bulge*nearX/dist,cz=(a.z+b.z)/2+bulge*nearZ/dist;
  const curve=[];
  let previous=a;
  for(let i=1;i<=32;i++){
    const u=i/32,v=1-u;
    const point={x:v*v*a.x+2*u*v*cx+u*u*b.x,z:v*v*a.z+2*u*v*cz+u*u*b.z};
    if(!direct(previous,point))return path;
    curve.push(point);previous=point;
  }
  return curve;
}
function moveTo(x,z,look=null,done=null){
  stopMotion();let path=findRoute(pose,{x,z});
  if(!path.length)return false;
  if(reduceMotion) {
    const goal=path[path.length-1];pose.x=goal.x;pose.z=goal.z;pose.y=targetEye;
    if(look)Object.assign(pose,look);updateCamera();if(done)done();return true;
  }
  if(look&&done){
    const dyaw=wrap(look.yaw-pose.yaw);
    const tour=journeyPhase==='ready'&&mode==='room'&&!!roomStops[place];
    const distance=Math.hypot(x-pose.x,z-pose.z);
    if(tour)path=aisleCurve(pose,path[path.length-1],path);
    const ordinary=clamp(.68+Math.abs(dyaw)*.45,.78,1.94);
    const wide=tour?smooth(3,8,distance)*smooth(1.25,2.75,Math.abs(dyaw)):0;
    turnStart={yaw:pose.yaw,pitch:pose.pitch,dyaw,time:lerp(ordinary,2.85,wide),wide};
    turnTime=0;
    if(journeyPhase==='ready')resting=place==='supper'?1.08:place==='flowers'?1.15:.62;
  }
  route=path;endLook=look;arrived=done;return true;
}
const roomStops={
  home:{x:roomPose.x,z:roomPose.z,look:[tx,2.62,tz]},
  window:{x:wx+.32,z:rear+1.74,eye:1.36,look:[wx,1.08,rear+.23]},
  mahjong:{x:-2.10,z:3.82,eye:1.62,look:[-3.82,.78,3.25]},
  snow:{x:-3.75,z:-2.814,eye:1.438,look:[-4.70,1.211,-3.39]},
  bar:{x:3.47,z:1.48,eye:1.54,look:[5.02,1.15,1.61]},
  supper:{x:.62,z:6.10,eye:1.62,look:[2.86,1.58,4.03]},
  chair:{x:-1.78,z:2.08,look:[-2.56,.86,.33],eye:1.35},
  fire:{x:fireX+.25,z:rear+3.10,look:[fireX+.21,1.36,rear+.56]},
  shelves:{x:halfRoom-1.88,z:-.28,look:[halfRoom-.26,1.42,-.56]},
  flowers:{x:-2.31,z:front-1.178,eye:1.33,look:[-2.43,1.02,front-.417]},
  pictures:{x:-1.75,z:2.03,eye:1.59,look:[-5.34,1.75,1.92]},
  entry:{x:.08,z:front-2.35,look:[-.30,1.58,front-.20]}
};
function walkingToCoffee(){return place==='window'&&(route.length>0||!!endLook);}
function besideCoffee(){return Math.hypot(pose.x-wx,pose.z-(rear+.30))<=1.86;}
function gotoLocation(which,after=null) {
  finishIntro();if(overlay)closeOverlay(true);
  if(which==='window'&&walkingToCoffee())return true;
  if(which==='tree'){enterTree();return;}
  const stop={...roomStops[which]};if(!stop.look)return;
  if(innerWidth/innerHeight<.64){
    const mobile={flowers:[-2.35,1.37,front-1.61],pictures:[-1.04,1.65,2.10],mahjong:[-1.31,1.66,4.08],bar:[2.49,1.55,1.45],supper:[1.12,1.69,6.13]};
    if(mobile[which])[stop.x,stop.eye,stop.z]=mobile[which];
  }
  mode='room';focusPose=null;place=which;setGuide();
  targetEye=stop.eye??roomPose.y;
  return moveTo(stop.x,stop.z,aim({...stop,y:targetEye},...stop.look),()=>{
    if(which==='fire'&&!boxOpened&&!after)notice('先打开壁炉上的八音盒，再拆信。',5400);
    if(which in festiveObjects&&!reduceMotion&&!after)triggerFestiveAction(which);
    if(after)after();
  });
}
function enterTree() {
  finishIntro();if(mode==='tree')return;
  focusPose={...pose};const theta=Math.atan2(pose.x-tx,pose.z-tz);
  let coord=null;
  const radius=innerWidth/innerHeight<.63?5.78:5.22;
  for(const delta of [0,.18,-.18,.42,-.42,.72,-.72,1.1,-1.1,1.5,-1.5,2.1,-2.1,Math.PI]){
    const a=theta+delta,x=tx+radius*Math.sin(a),z=tz+radius*Math.cos(a);
    if(walkable(x,z)){coord={x,z};break;}
  }
  coord??={x:tx,z:tz+radius};
  mode='tree';place='tree';targetEye=roomPose.y;setGuide();
  moveTo(coord.x,coord.z,aim({...coord,y:targetEye},tx,2.88,tz));
}
const screenV=V(),ray=new T.Raycaster(),ndc=new T.Vector2(),ground=new T.Plane(V(0,1,0),-.023);
const treePick=mesh(tree,new T.ConeGeometry(2.12,height,44,1,false),invisible,0,height/2,0);
const festiveObjects=typeof buildFestiveHall==='function'?buildFestiveHall():{};
const festiveTargets=Object.entries(festiveObjects);
const propTargets=[
 {id:'flowers',world:V(-2.42,1.22,front-.38),button:byId('flowersHotspot'),radius:.23},
 {id:'landscape',world:V(-2.51,1.946,front-.214),button:byId('landscapeHotspot'),radius:.32},
 {id:'sunset',world:V(-5.341,1.92,3.25),button:byId('sunsetHotspot'),radius:.42},
 {id:'shop',world:V(-5.341,1.72,.57),button:byId('shopHotspot'),radius:.24},
 ...Object.keys(festiveObjects).filter(id=>roomStops[id]).map(id=>({
   id,world:id==='supper'?V(2.08,.962,4.315):V(...roomStops[id].look),button:byId(id+'Hotspot'),radius:id==='snow'?.30:.40
 })),
 {id:'ticket',world:V(wx-.017,winBase+.17,rear+.30),button:byId('ticketHotspot'),radius:.25},
 {id:'book',world:V(-2.17,.733,.88),button:byId('bookHotspot'),radius:.21},
 {id:'letter',world:mantelLetterPoint,button:byId('letterHotspot'),radius:.19},
 {id:'music',world:V(fireX+.65,1.95,rear+.57),button:byId('musicHotspot'),radius:.23}
];
const blockers=[
  [-2.68,.63,-.08,1.14,1.16,1.02],[-2.31,.65,.99,.81,.12,.81],[-2.41,1.18,-.94,.39,.52,.39],
  [fireX,.83,rear+.42,2.22,1.68,.72],[halfRoom-.26,1.18,-.64,.53,2.37,2.06],[-halfRoom+.24,.92,-1.64,.47,1.85,1.59],
  [wx,.22,rear+.43,2.12,.44,.43],[-2.53,.76,front-.34,1.41,.22,.43],
  [0,ceil/2,front,roomW,ceil,.18],[-halfRoom,ceil/2,roomMid,.18,ceil,roomD],[halfRoom,ceil/2,roomMid,.18,ceil,roomD],
  [0,ceil/2,rear,roomW,ceil,.16]
].map(([x,y,z,w,h,d])=>new T.Box3(V(x-w/2,y-h/2,z-d/2),V(x+w/2,y+h/2,z+d/2)));
function pick(x,y) {
  if(orbitTransition())return {type:'empty'};
  ndc.set(x/innerWidth*2-1,1-y/innerHeight*2);ray.setFromCamera(ndc,camera);
  let cut=Infinity;
  for(const b of blockers){const p=ray.ray.intersectBox(b,screenV);if(p)cut=Math.min(cut,ray.ray.origin.distanceTo(p));}
  if(document.body.dataset.journey!=='ready'){
    const g=ray.ray.intersectPlane(ground,screenV);
    if(g&&g.distanceTo(camera.position)<cut+.04&&walkable(g.x,g.z))return {type:'floor',x:g.x,z:g.z};
    return {type:'empty'};
  }
  const cone=mode!=='tree'?ray.intersectObject(treePick,false)[0]:null;
  if(mode!=='tree'){
    // Reject distant station bounds before testing their individual triangles.
    const far=ray.far;
    let nearest=Math.min(4.3,cut,cone?.distance??Infinity),item=null;
    try{
      for(const [id,object] of festiveTargets){
        if(!object?.visible)continue;
        ray.far=Math.min(far,nearest);
        const surface=ray.intersectObject(object,true)[0];
        if(surface&&surface.distance<nearest){nearest=surface.distance;item=id;}
      }
    }finally{ray.far=far;}
    if(item)return {type:item};
  }

  const hit=ray.intersectObjects(hitCards,false).find(h=>h.distance<cut+.015 && h.object.userData.photo>=0 && h.object.parent.visible);
  const charm=ray.intersectObjects(ornamentProxies,false).find(h=>h.object.parent.visible&&h.object.userData.photo>=0&&h.distance<cut+.015);
  if(charm&&(!hit||charm.distance<hit.distance))return {type:'photo',id:charm.object.userData.photo};
  if(hit)return {type:'photo',id:hit.object.userData.photo};
  if(mode==='tree')return {type:'tree'};
  if(readingPrint.mount.visible){
    const bookmark=ray.intersectObject(readingPrint.sheet,false)[0];
    if(bookmark&&bookmark.distance<2.1&&bookmark.distance<cut+.08&&bookmark.uv.y<.46)return {type:'bookmark'};
  }
  for(const prop of propTargets) {
    const v=prop.world;
    if(ray.ray.direction.dot(screenV.subVectors(v,camera.position))>0&&ray.ray.distanceToPoint(v)<prop.radius&&v.distanceTo(camera.position)<cut+.18)return {type:prop.id};
  }
  if(cone && cone.distance<cut)return {type:'tree'};
  const p=ray.ray.intersectPlane(ground,screenV);
  if(p&&p.distanceTo(camera.position)<cut+.04&&Math.abs(p.x)<halfRoom-.16&&p.z>rear+.16&&p.z<front-.16)
    {
      const x=clamp(p.x,-halfRoom+.40,halfRoom-.40),z=clamp(p.z,rear+.40,front-.40);
      if(walkable(x,z))return {type:'floor',x,z};
    }
  return {type:'empty'};
}
const coffeeLabel=byId('ticketHotspot').querySelector('span');
// Fixed destinations only move on screen with the camera or the viewport.
// Do not keep invalidating button styles as the tree turns in a fixed view.
const hotspotView=new T.Matrix4(),hotspotLens=new T.Matrix4(),hotspotSight=new T.Ray(),hotspotHit=V();
let spotsHidden=null,spotWidth=0,spotHeight=0,coffeeState=-1;
function trackRoomButtons(hide,w,h){
  if(hide&&spotsHidden)return;
  const coffee=walkingToCoffee()?0:besideCoffee()?1:2;
  if(!hide&&spotsHidden===false&&w===spotWidth&&h===spotHeight&&coffeeState===coffee&&
      hotspotView.equals(camera.matrixWorld)&&hotspotLens.equals(camera.projectionMatrix))return;
  spotsHidden=hide;spotWidth=w;spotHeight=h;coffeeState=coffee;
  hotspotView.copy(camera.matrixWorld);hotspotLens.copy(camera.projectionMatrix);
  const shortScreen=h<520,topInset=shortScreen?66:83,bottomInset=shortScreen?59:w<=820?94:78;
  hotspotSight.origin.copy(camera.position);
  for(const prop of propTargets){
    const range=prop.id==='book'?2.1:prop.id in festiveObjects?3.1:prop.id==='shop'||prop.id==='sunset'?5.15:3.8;
    const d2=prop.world.distanceToSquared(camera.position);
    let hidden=hide||d2>=range*range||(prop.id==='ticket'&&!coffee),x,y;
    if(!hidden){
      const p=screenV.copy(prop.world);
      p.y+=prop.id==='snow'?-.367:prop.id in festiveObjects?.34:.13;p.project(camera);
      x=(p.x+1)*w/2;y=(1-p.y)*h/2;
      hidden=p.z<0||p.z>1||x<2||x>w-2||y<16||y>h-12;
      if(!hidden&&p.z>0&&p.z<1){
        const distance=Math.sqrt(d2)-.13;
        hotspotSight.direction.subVectors(prop.world,camera.position).normalize();
        for(const b of blockers){
          if(hotspotSight.intersectBox(b,hotspotHit)&&hotspotHit.distanceTo(camera.position)<distance){hidden=true;break;}
        }
      }
    }
    if(prop.button.hidden!==hidden)prop.button.hidden=hidden;
    if(!hidden){
      if(prop.id==='ticket'){
        const label=coffee===1?'看杯底的照片':'走近咖啡杯';
        if(coffeeLabel.textContent!==label)coffeeLabel.textContent=label;
      }
      prop.button.style.left=clamp(x,58,w-58)+'px';
      prop.button.style.top=clamp(y,topInset,h-bottomInset)+'px';
    }
  }
}
function trackHotspots(){
  trackRoomButtons(!!overlay||mode==='tree'||reveal<.72||orbitTransition(),innerWidth,innerHeight);
  if(dest) {
    const p=screenV.set(dest.x,.049,dest.z).project(camera);
    const el=byId('destination');el.hidden=p.z<0||p.z>1;
    el.style.left=(p.x+1)*innerWidth/2+'px';el.style.top=(1-p.y)*innerHeight/2+'px';
  }
}
function activeButton(x,y) {
  const el=document.elementFromPoint(x,y);return el?.closest('button')??null;
}
function aimHover(x,y,source,button=activeButton(x,y),picked=null){
  if(hold?.drag)return;
  if(source==='hand'){
    const previous=document.querySelector('.gesture-over');
    if(previous!==button){previous?.classList.remove('gesture-over');button?.classList.add('gesture-over');}
  }
  if(overlay||button){
    hoverPhoto=-1;byId('target').hidden=true;
    if(source==='hand')byId('handCursor').classList.toggle('aimed',!!button);
    return;
  }
  const target=picked||targetFor(x,y,source);hoverPhoto=target.type==='photo'?target.id:-1;
  const hint=target.type==='photo'?photos[target.id].name:target.type==='tree'&&mode==='room'?(source==='hand'?'用鼠标或地点按钮走近树':'拖动转树 · 点一下靠近'):target.type==='bookmark'?'抽出书签照':target.type==='book'?'抽出书签':target.type==='ticket'?'看看杯底':target.type==='letter'?(boxOpened?'读给你的信':'先打开八音盒'):target.type==='music'?'八音盒':storyHints[target.type]||'';
  if(source==='hand')byId('handCursor').classList.toggle('aimed',target.type==='photo'||target.type==='bookmark');
  const named=propTargets.some(item=>item.id===target.type&&!item.button.hidden);
  const el=byId('target');
  el.hidden=!hint||named||target.type==='tree'||(source==='mouse'&&matchMedia('(hover:none)').matches);
  if(!el.hidden){if(el.textContent!==hint)el.textContent=hint;el.style.left=clamp(x+16,4,innerWidth-130)+'px';el.style.top=clamp(y+17,4,innerHeight-43)+'px';}
  stage.style.cursor=hint?'pointer':target.type==='floor'?'crosshair':'grab';
}
function targetFor(x,y,source){
  const direct=pick(x,y);
  const softAim=source==='hand'||source==='touch'&&direct.type==='tree';
  if(orbitTransition()||document.body.dataset.journey!=='ready'||!softAim||!['tree','floor','empty'].includes(direct.type)||overlay)return direct;
  let best=null,bestDistance=Infinity;
  for(const slot of cardGroups){
    if(!slot.g.visible||slot.id<0)continue;
    const p=locatePrint(slot.id);if(!p)continue;
    const margin=source==='touch'?(burstLinear?11:7):clamp(Math.min(innerWidth,innerHeight)*.019,11,19)+(slot.id===hoverPhoto?5:0);
    const dx=Math.max(0,Math.abs(x-p.x)-p.w*.45),dy=Math.max(0,Math.abs(y-p.y)-p.h*.41);
    const distance=Math.hypot(dx,dy);
    if(distance>margin||distance>=bestDistance)continue;
    const center=pick(p.x,p.y);
    if(center.type==='photo'&&center.id===slot.id){best={type:'photo',id:slot.id};bestDistance=distance;}
  }
  return best||direct;
}
function lookBy(dx,dy){
  if(burstRequested||burstLinear>0)return;
  const gain=clamp(1.95/innerHeight,.0017,.0048);
  pose.yaw=wrap(pose.yaw-dx*gain);
  pose.pitch=clamp(pose.pitch-dy*gain,Math.min(-1.05,pose.pitch),Math.max(1.03,pose.pitch));
  endLook=null;
}
function spinBy(dx,seconds){
  const rotation=dx*clamp(6.45/innerWidth,.0044,.012)*(1-.64*burstMix.value);
  spin+=rotation;
  spinVelocity=lerp(spinVelocity,clamp(rotation/clamp(seconds,.012,.15),-2,2),.4);
}
function grabWorld(target){
  // Spinning during the walk to the tree must not strand the orbit behind a shelf.
  if(!starBurstActive()&&!burstLinear)stopMotion();
  hoverPhoto=-1;byId('target').hidden=true;
  if(place&&mode==='room'){place='';setGuide();}
  return mode==='tree'||burstLinear>0||target?.type==='photo'||target?.type==='tree'?'spin':'look';
}
function activateWorld(target,event){
  if(overlay||!target)return;
  if(target.type==='photo'){openPhoto(target.id,starBurstActive()?'cloud':'tree');return;}
  if(target.type==='tree'){if(mode==='room')enterTree();return;}
  if(target.type==='ticket'){openMemory('window',event);return;}
  if(target.type in festiveObjects){openMemory(target.type);return;}
  if(target.type==='bookmark'){openBook();return;}
  if(wallAlbums[target.type]){openWallPrint(target.type);return;}
  if(target.type==='book'){openBook();return;}
  if(target.type==='letter'){showOverlay('letter');return;}
  if(target.type==='music'){playMusicBox();showOverlay('music');return;}
  if(target.type==='floor'&&mode==='room'){
    finishIntro();place='';targetEye=roomPose.y;setGuide();
    if(moveTo(target.x,target.z)){const last=route[route.length-1];dest=last?{...last}:null;}
  }
}
let pointerId=null;
stage.addEventListener('pointerdown',e=>{
  if(!['wander','ready'].includes(document.body.dataset.journey)||e.button!==0||pointerId!==null||hold||overlay)return;
  finishIntro();pointerId=e.pointerId;stage.setPointerCapture(e.pointerId);
  hold={source:'mouse',target:targetFor(e.clientX,e.clientY,e.pointerType),x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,at:performance.now(),drag:false};
});
stage.addEventListener('pointermove',e=>{
  if(pointerId!==null&&e.pointerId!==pointerId)return;
  const x=e.clientX,y=e.clientY,now=performance.now();mouse={x,y,t:now};
  // A trackpad can emit multiple hover events per draw. The frame loop
  // tests the latest position once. Pointer-down still picks synchronously.
  if(!hold)return;
  if(hold.source!=='mouse')return;
  if(!hold.drag){
    if(Math.hypot(x-hold.x,y-hold.y)<6)return;
    hold.drag=true;hold.action=grabWorld(hold.target);stage.style.cursor='grabbing';
  }
  const dx=x-hold.lastX,dy=y-hold.lastY;
  if(hold.action==='spin')spinBy(dx,(now-hold.at)/1000);else lookBy(dx,dy);
  hold.lastX=x;hold.lastY=y;hold.at=now;
});
function releasePointer(e,cancelled){
  if(pointerId!==e.pointerId)return;pointerId=null;
  if(hold?.source==='mouse'){
    const was=hold;hold=null;spinVelocity=0;stage.style.cursor='grab';
    if(!cancelled&&!was.drag)activateWorld(was.target,e);
  }
  if(e.pointerType==='touch'){mouse=null;hoverPhoto=-1;byId('target').hidden=true;}
}
stage.addEventListener('pointerup',e=>releasePointer(e,false));
stage.addEventListener('pointercancel',e=>releasePointer(e,true));
stage.addEventListener('lostpointercapture',e=>releasePointer(e,true));
stage.addEventListener('pointerleave',()=>{if(!hold){mouse=null;hoverPhoto=-1;byId('target').hidden=true;}});
window.addEventListener('blur',()=>{keystrokes.clear();hold=null;pointerId=null;spinVelocity=0;});

function showOverlay(page,source){
  if(page==='letter'&&!boxOpened){page='hearth';prepareEnvelope();}
  byId('takeBookmark').hidden=page!=='list'||source!=='book';
  if(overlay==='edit'&&page!=='edit')commitAlbum();
  if(!overlay)lastFocus=document.activeElement;
  if(!starBurstActive()&&!burstLinear)stopMotion();
  hold=null;overlay=page;hoverPhoto=-1;spinVelocity=0;byId('target').hidden=true;
  for(const name of ['photo','help','list','ticket','edit','letter','hearth','music','story','places'])byId(name+'Page').hidden=name!==page;
  byId('dialog').className=page;byId('veil').hidden=false;document.body.dataset.overlay=page;
  if(page==='letter')window.lightCabinStar?.('letter');
  if(byId('handPanel').parentNode!==byId('dialog'))byId('dialog').append(byId('handPanel'));
  const title={hearth:'壁炉边有一封信',places:'小屋里的回忆',story:byId('storyTitle').textContent,photo:photos[photoIndex].name,help:'怎么玩',list:'树上的照片',ticket:'杯底的照片',letter:'给你的信',music:'八音盒的歌单',edit:'放入自己的照片'};
  byId('dialogTitle').textContent=title[page];
  document.querySelectorAll('.hud').forEach(el=>el.inert=true);stage.inert=true;
  // Flush layout once after the dialog, hand controls and focus target
  // have all changed. Scrolling earlier forces a second full-panel layout.
  byId(page==='letter'?'letterText':page==='hearth'?'windForLetter':'closeDialog').focus({preventScroll:true});
  if(page==='letter')byId('letterText').scrollTop=0;
  if(page!=='list'&&page!=='story')byId('dialog').scrollTop=0;
}
function replay(){
  closeOverlay();stopMotion();mode='room';place='';focusPose=null;targetEye=roomPose.y;Object.assign(pose,roomPose);spin=-.055;spinVelocity=0;
  toastUntil=0;mouse=null;hoverPhoto=-1;byId('status').classList.remove('on');byId('target').hidden=true;
  setGuide();beginJourney();
}
byId('ticketHotspot').onclick=e=>openMemory('window',e);
function openBook(){
  const set=bookIndices();window.lightCabinStar?.('book');
  if(set.length)openPhoto(set[0],'book');else notice('书里还没有照片。可以在「玩法 → 换照片」里添加。');
}
byId('bookHotspot').onclick=openBook;
byId('takeBookmark').onclick=openBook;
byId('openAlbum').onclick=()=>showOverlay('list');
byId('musicHotspot').onclick=()=>{playMusicBox();showOverlay('music');};
byId('letterHotspot').onclick=()=>showOverlay('letter');
byId('list').onclick=()=>showOverlay('list');byId('return').onclick=restoreRoom;
byId('help').onclick=()=>{finishIntro();showOverlay('help');};byId('skipIntro').onclick=skipJourney;byId('replay').onclick=replay;
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>gotoLocation(b.dataset.go));
let audioContext=null;
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229||document.body.dataset.fireworks)return;
  const k=e.key.toLowerCase();
  if(!['wander','ready'].includes(document.body.dataset.journey)){if(k==='escape')skipJourney();return;}
  if(k==='escape'){
    if(overlay)closeOverlay();
    else if(mode==='tree')restoreRoom();
    return;
  }
  if(overlay==='photo'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&photoKey(k)){e.preventDefault();return;}
  if(overlay&&k==='tab'){
    const btns=[...byId('dialog').querySelectorAll('button,select,input,textarea,a[href],audio[controls],summary,[tabindex="0"]')].filter(b=>!b.disabled&&b.getClientRects().length);
    const first=btns[0],last=btns[btns.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}return;
  }
  if(overlay||e.metaKey||e.ctrlKey||e.altKey)return;
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
    e.preventDefault();
    if(burstRequested||burstLinear){
      if(burstRequested&&['a','d','arrowleft','arrowright'].includes(k))keystrokes.add(k);
      return;
    }
    keystrokes.add(k);finishIntro();
  }
});
document.addEventListener('keyup',e=>keystrokes.delete(e.key.toLowerCase()));
function advance(dt){
  // Panning and walking are intentionally suspended through both halves of
  // the flight. An edge-on photograph can still be rotated into reach.
  if(burstLinear>0){
    if(burstRequested&&!overlay&&!hold){
      const turn=Number(keystrokes.has('d')||keystrokes.has('arrowright'))-
                 Number(keystrokes.has('a')||keystrokes.has('arrowleft'));
      spin+=turn*dt*.59;
    }
    return;
  }
  waitForOrbit=false;
  if(overlay){
    // A tap on the glass during the walk should still give the full close-up.
    if(overlay==='story'&&activeMemory==='snow'){
      const spot=roomStops.snow,step=reduceMotion?1:1-Math.exp(-dt*5.8);
      if(direct(pose,spot)){
        pose.x=lerp(pose.x,spot.x,step);pose.z=lerp(pose.z,spot.z,step);
        targetEye=spot.eye;pose.y=lerp(pose.y,targetEye,step);
      }
      const look=aim(pose,...spot.look);
      pose.yaw+=wrap(look.yaw-pose.yaw)*step;pose.pitch=lerp(pose.pitch,look.pitch,step);
    }
    return;
  }
  pose.y=reduceMotion?targetEye:lerp(pose.y,targetEye,1-Math.exp(-dt*4.7));
  if(keystrokes.size&&!burstRequested){
    const x=Number(keystrokes.has('d')||keystrokes.has('arrowright'))-Number(keystrokes.has('a')||keystrokes.has('arrowleft'));
    const z=Number(keystrokes.has('s')||keystrokes.has('arrowdown'))-Number(keystrokes.has('w')||keystrokes.has('arrowup'));
    if(mode==='tree'){mode='room';place='';focusPose=null;setGuide();}
    stopMotion();targetEye=roomPose.y;if(place){place='';setGuide();}
    const stride=dt*2.18/Math.max(1,Math.hypot(x,z));
    walkRelative(x*stride,-z*stride);
  }
  let distance=0,prior=pose;
  for(const q of route){distance+=Math.hypot(q.x-prior.x,q.z-prior.z);prior=q;}
  const desired=Math.min(mode==='tree'?3.1:2.65,Math.sqrt(5.8*distance));
  walkSpeed=Math.min(desired,walkSpeed+dt*4.6);
  let remaining=distance<.025?distance+.001:dt*walkSpeed;
  while(route.length&&remaining>0){
    const q=route[0],dx=q.x-pose.x,dz=q.z-pose.z,d=Math.hypot(dx,dz);
    if(d<=remaining){pose.x=q.x;pose.z=q.z;route.shift();remaining-=d;}
    else {pose.x+=dx/d*remaining;pose.z+=dz/d*remaining;remaining=0;}
  }
  if(endLook&&turnStart){
    turnTime+=dt;
    const mix=smooth(0,turnStart.time,turnTime);
    pose.yaw=turnStart.yaw+turnStart.dyaw*mix;
    // Look up through the room, then lower the gaze towards the object.
    const tilt=turnStart.wide?lerp(mix,smooth(.34,1,turnTime/turnStart.time),turnStart.wide):mix;
    pose.pitch=lerp(turnStart.pitch,endLook.pitch,tilt);
    if(mix>=1){Object.assign(pose,endLook);endLook=turnStart=null;}
  }else if(endLook){
    const step=1-Math.exp(-dt*4.2);
    pose.yaw+=wrap(endLook.yaw-pose.yaw)*step;pose.pitch=lerp(pose.pitch,endLook.pitch,step);
    if(!route.length&&Math.abs(wrap(endLook.yaw-pose.yaw))<.007&&Math.abs(endLook.pitch-pose.pitch)<.007){pose.yaw=endLook.yaw;pose.pitch=endLook.pitch;endLook=null;}
  }
  if(!route.length){if(dest){dest=null;byId('destination').hidden=true;}if(!endLook&&arrived&&(resting-=dt)<=0){const done=arrived;arrived=null;done();}}
  if(mode==='tree'&&!reduceMotion&&!burstLinear&&!hold&&hoverPhoto<0&&Math.abs(spinVelocity)<.005&&performance.now()-activeSince>2700)spin+=dt*.047;
  if(!hold&&Math.abs(spinVelocity)>.001){spin+=spinVelocity*dt;spinVelocity*=Math.exp(-dt*(hoverPhoto>=0?12:6.8));}
}
