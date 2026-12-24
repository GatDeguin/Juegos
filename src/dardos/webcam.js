// Cámara: permiso, hilo de seguimiento, reconexión y vista previa. Nada sale del navegador.
import{blobAsset}from'./assets.js';import{Gesture}from'./gesture.js';
const BN=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
export class Webcam{
 constructor(on){this.on=on;this.G=new Gesture;this.state='off';this.lat=0;this.hz=0;this.lum=1;this.video=document.createElement('video');this.video.playsInline=true;this.video.muted=true}
 async start(cv,say){if(this.state==='on'||this.state==='wait')return true;this.cv=cv;this.state='wait';
  if(!navigator.mediaDevices?.getUserMedia){this.state='off';throw new Error('Este navegador no permite usar la cámara desde este archivo. Probá con Chrome o Edge.')}
  say('Esperando el permiso de la cámara…');
  try{this.stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:60,min:15},facingMode:'user'},audio:false})}catch(e){this.state='off';throw new Error({NotAllowedError:'No diste permiso para la cámara. Podés habilitarla desde el ícono del candado y volver a intentar.',NotFoundError:'No encontré ninguna cámara conectada.',NotReadableError:'Otra aplicación está usando la cámara.'}[e.name]||'No pude abrir la cámara: '+e.message)}
  this.stream.getVideoTracks()[0].onended=()=>{this.stop();this.on({k:'desconectada'})};
  this.video.srcObject=this.stream;await this.video.play();
  if(!this.w){say('Preparando el seguimiento de la mano…');try{await this.boot()}catch(e){this.stop();throw e}}
  this.state='on';this.busy=false;this.last=-1;this.loop();return true}
 async boot(){const[wk,js,wasm,model]=await Promise.all(['a-wk','a-wjs','a-wasm','a-hand'].map(i=>this.cache?.[i]||blobAsset(i)));if(!wk)throw new Error('Esta copia no incluye el seguimiento de manos.');
  const go=gpu=>new Promise((ok,no)=>{const w=new Worker(URL.createObjectURL(new Blob([wk],{type:'text/javascript'})));const to=setTimeout(()=>no(new Error('El seguimiento tardó demasiado en arrancar.')),45000);w.onmessage=e=>{if(e.data.ready){clearTimeout(to);w.onmessage=m=>this.msg(m.data);ok(w)}else if(e.data.err){clearTimeout(to);w.terminate();no(new Error(e.data.err))}};w.onerror=e=>{clearTimeout(to);no(new Error(e.message||'No arrancó el seguimiento'))};w.postMessage({init:1,js,wasm,model,gpu})});
  this.w=await go(false)}
 loop(){if(this.state!=='on')return;const v=this.video;const next=()=>v.requestVideoFrameCallback?v.requestVideoFrameCallback(()=>this.loop()):setTimeout(()=>this.loop(),16);
  if(!this.busy&&v.readyState>=2&&v.currentTime!==this.last){this.last=v.currentTime;this.busy=true;const t=performance.now();createImageBitmap(v,{resizeWidth:480,resizeHeight:Math.round(480*v.videoHeight/v.videoWidth)}).then(b=>this.w.postMessage({bmp:b,t},[b])).catch(()=>this.busy=false)}next()}
 msg(d){this.busy=false;if(d.err){this.err=d.err;return}const n=performance.now();this.lat+=(n-d.t-this.lat)*.1;if(this.pt)this.hz+=(1000/(n-this.pt)-this.hz)*.1;this.pt=n;this.seen=!!d.lm;if(d.lm){this.hd=d.hd;this.lm=d.lm}
  const ev=this.G.push(d.t,d.lm,d.wl,this.video.videoWidth/this.video.videoHeight||1.333);this.draw(d.lm);for(const e of ev)this.on(e);this.on({k:'cuadro',seen:this.seen})}
 draw(lm){const c=this.cv;if(!c)return;const g=c.getContext('2d',{willReadFrequently:true}),W=c.width,H=c.height,v=this.video;g.save();g.translate(W,0);g.scale(-1,1);g.filter='brightness(.75) saturate(.7) sepia(.25)';g.drawImage(v,0,0,W,H);g.filter='none';if((this.fc=(this.fc||0)+1)%20===0){const d=g.getImageData(0,0,W,H).data;let s=0;for(let i=0;i<d.length;i+=64)s+=d[i]+d[i+1]+d[i+2];this.lum=s/(d.length/64)/765}
  if(lm){const h=this.G.st==='held'||this.G.st==='swing';g.strokeStyle=h?'#f0b43c':'rgba(244,228,190,.75)';g.lineWidth=2.4;g.lineCap='round';g.beginPath();for(const[a,b]of BN){g.moveTo(lm[a][0]*W,lm[a][1]*H);g.lineTo(lm[b][0]*W,lm[b][1]*H)}g.stroke();const x=(lm[4][0]+lm[8][0])/2*W,y=(lm[4][1]+lm[8][1])/2*H;g.fillStyle=h?'#e2412e':'#f4e4be';g.beginPath();g.arc(x,y,h?6:4,0,7);g.fill()}g.restore()}
 stop(){this.state='off';this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;this.video.srcObject=null;this.G.st='none'}
}
