// MediaPipe Hand Landmarker en un hilo aparte: los cuadros se procesan localmente y se descartan
import{HandLandmarker,FilesetResolver}from'@mediapipe/tasks-vision';
let L=null;
self.onmessage=async e=>{const d=e.data;
 if(d.init){try{const u=(b,t)=>URL.createObjectURL(new Blob([b],{type:t}));const fs={wasmLoaderPath:u(d.js,'text/javascript'),wasmBinaryPath:u(d.wasm,'application/wasm')};
   const mk=g=>HandLandmarker.createFromOptions(fs,{baseOptions:{modelAssetBuffer:new Uint8Array(d.model),delegate:g},runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:.45,minHandPresenceConfidence:.4,minTrackingConfidence:.4});
   L=await mk(d.gpu?'GPU':'CPU');postMessage({ready:1})}catch(x){postMessage({err:String(x&&x.message||x)})}return}
 if(d.bmp){const t0=performance.now();let r=null;try{r=L.detectForVideo(d.bmp,d.t)}catch(x){postMessage({err:String(x)})}d.bmp.close();const h=r&&r.landmarks&&r.landmarks[0];postMessage({t:d.t,ms:performance.now()-t0,lm:h?h.map(p=>[p.x,p.y,p.z]):null,wl:h?r.worldLandmarks[0].map(p=>[p.x,p.y,p.z]):null,hd:h?(r.handedness?.[0]?.[0]?.categoryName):null,sc:h?(r.handedness?.[0]?.[0]?.score):0})}
};
