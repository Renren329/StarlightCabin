// This function is serialized into a local blob Worker together with its frame reader.
const handDetectionOptions={runningMode:'VIDEO',numHands:2,
  minHandDetectionConfidence:.36,minHandPresenceConfidence:.37,minTrackingConfidence:.40};

function makeHandFrameReader(detector,createCanvas){
  let canvas=null,ctx=null,activeView=null,misses=0,lastTime=0,rechecks=0;
  function detect(image,time){
    lastTime=Math.max(time,lastTime+1);
    const found=detector.detectForVideo(image,lastTime).landmarks;
    return found.length?found:null;
  }
  function framed(image,view,time){
    const w=image.videoWidth||image.width,h=image.videoHeight||image.height;
    if(!w||!h)return null;
    if(!canvas){
      canvas=createCanvas();ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx)return null;
    }
    if(!ctx)return null;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    // A zoom helps distant hands, while a full-frame contrast boost also covers
    // the edges. Keep both dimensions uniformly scaled for the landmark model.
    if('filter' in ctx)ctx.filter='brightness(1.48) contrast(1.6)';
    ctx.drawImage(image,view.x*w,view.y*h,view.scale*w,view.scale*h,0,0,w,h);
    const points=detect(canvas,time);
    if(!points)return null;
    const nearInnerEdge=view.scale<1&&points.some(hand=>hand.some(p=>
      (view.x>0&&p.x<.055)||(view.x+view.scale<.999&&p.x>.945)||
      (view.y>0&&p.y<.055)||(view.y+view.scale<.999&&p.y>.945)));
    activeView=nearInnerEdge?null:view;
    return points.map(hand=>hand.map(p=>({...p,x:view.x+p.x*view.scale,y:view.y+p.y*view.scale,z:p.z*view.scale})));
  }
  const recoveryViews=[{x:.2,y:.2,scale:.6},{x:0,y:0,scale:1},{x:0,y:.2,scale:.6},{x:.4,y:.2,scale:.6}];
  return (image,time)=>{
    if(activeView){
      // A second hand can be outside a recovery crop. Revisit the whole frame.
      if(activeView.scale<1&&++rechecks%5===0){
        const wide=detect(image,time);
        if(wide?.length===2){activeView=null;misses=0;return wide;}
      }
      const recovered=framed(image,activeView,time);
      if(recovered)return recovered;
      activeView=null;
    }
    const points=detect(image,time);
    if(points){misses=0;return points;}
    ++misses;
    if(misses%3!==2)return null;
    // First try the two views that cover small centred hands and dark edge
    // cases. Scan the side crops only if the hand stays missing longer.
    const attempt=Math.floor(misses/3);
    const view=recoveryViews[attempt%(attempt<6?2:recoveryViews.length)];
    const recovered=framed(image,view,time);
    if(recovered)misses=0;
    return recovered;
  };
}
function handWorkerMain(){
  let frame=null;
  self.onmessage=async({data})=>{
    if(data.kind==='start'){
      try{
        const {HandLandmarker}=CabinHandLib;
        const [wasmBinary,modelAssetBuffer]=await Promise.all([unpackHand(data.binary),unpackHand(data.model)]);
        self.Module={wasmBinary};
        const detector=await HandLandmarker.createFromOptions({wasmLoaderPath:'',wasmBinaryPath:'vision_wasm_internal.wasm'},{
          baseOptions:{modelAssetBuffer,delegate:'CPU'},
          ...data.options
        });
        frame=makeHandFrameReader(detector,()=>new OffscreenCanvas(1,1));
        self.postMessage({kind:'ready'});
      }catch(error){self.postMessage({kind:'fail',message:String(error?.message||error)});}
      return;
    }
    if(data.kind==='frame'){
      try{
        self.postMessage({kind:'result',points:frame(data.bitmap,data.time)});
      }catch(error){self.postMessage({kind:'fail',message:String(error?.message||error)});}
      finally{data.bitmap.close();}
    }
  };
}
function workerTracker(resources,signal){
  return new Promise((resolve,reject)=>{
    // A local file and its worker can have different opaque origins. Include the classic bundle
    // in the worker script and give Emscripten the bytes directly so it never fetches another blob.
    const script=['const CabinHandLib=(()=>{const exports={};\n',resources.classic,'\n;return exports;})();\n',resources.loaderBytes,'\n;',unpackHand.toString(),'\n;',makeHandFrameReader.toString(),'\n;(',handWorkerMain.toString(),')();'];
    const url=URL.createObjectURL(new Blob(script,{type:'text/javascript'}));
    let worker;
    try{worker=new Worker(url);}catch(error){URL.revokeObjectURL(url);reject(error);return;}
    let closed=false,ready=false,pending=null;
    const timeout=setTimeout(()=>fail(new Error('Worker initialization timed out')),12500);
    function close(){
      if(closed)return;closed=true;clearTimeout(timeout);
      worker.terminate();URL.revokeObjectURL(url);signal.removeEventListener('abort',abort);
      if(pending){pending.reject(new DOMException('Tracker closed','AbortError'));pending=null;}
    }
    function fail(error){
      if(!ready)reject(error);
      if(pending){const p=pending;pending=null;p.reject(error);}
      close();
    }
    function abort(){fail(new DOMException('Tracker closed','AbortError'));}
    signal.addEventListener('abort',abort,{once:true});
    if(signal.aborted){abort();return;}
    worker.onerror=e=>{e.preventDefault();fail(new Error(e.message||'Worker failed'));};
    worker.onmessage=({data})=>{
      if(data.kind==='fail'){fail(new Error(data.message));return;}
      if(data.kind==='ready'){
        ready=true;clearTimeout(timeout);
        resolve({kind:'worker',close,async frame(video,now){
          const bitmap=await createImageBitmap(video);
          if(closed){bitmap.close();throw new DOMException('Tracker closed','AbortError');}
          return new Promise((res,rej)=>{
            pending={resolve:res,reject:rej};
            try{worker.postMessage({kind:'frame',bitmap,time:now},[bitmap]);}
            catch(error){bitmap.close();pending=null;rej(error);}
          });
        }});return;
      }
      if(data.kind==='result'&&pending){const p=pending;pending=null;p.resolve(data.points);}
    };
    worker.postMessage({kind:'start',model:resources.model,binary:resources.wasm,options:handDetectionOptions});
  });
}
async function openDetector(resources,signal,useWorker=true){
  if(useWorker&&window.Worker&&window.OffscreenCanvas&&window.createImageBitmap){
    try{return await workerTracker(resources,signal);}catch(error){if(signal.aborted)throw error;}
  }
  // Only older browsers or a failed worker need a second JS bundle.
  if(!resources.moduleURL){
    const [module,wasm,model]=await Promise.all([handArchive('module').then(unpackHand),unpackHand(resources.wasm),unpackHand(resources.model)]);
    const blob=(bytes,type)=>URL.createObjectURL(new Blob([bytes],{type}));
    resources.moduleURL=blob(module,'text/javascript');
    resources.files={wasmLoaderPath:blob(resources.loaderBytes,'text/javascript'),wasmBinaryPath:blob(wasm,'application/wasm')};
    resources.modelBytes=model;
  }
  const {HandLandmarker}=await import(resources.moduleURL);
  if(signal.aborted)throw new DOMException('Tracker closed','AbortError');
  const model=await HandLandmarker.createFromOptions(resources.files,{baseOptions:{modelAssetBuffer:resources.modelBytes,delegate:'CPU'},...handDetectionOptions});
  if(signal.aborted){model.close();throw new DOMException('Tracker closed','AbortError');}
  return {kind:'main',frame:makeHandFrameReader(model,()=>document.createElement('canvas')),close:()=>model.close()};
}
