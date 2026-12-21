// Test the capture loop with a synthetic stream and a simulated Web Worker.
import assert from 'node:assert/strict'
import {Webcam} from '../src/desnivel/camera.js'
let tick,callback
globalThis.setInterval=f=>{tick=f;return 1}
globalThis.clearInterval=()=>tick=null
globalThis.createImageBitmap=async()=>({close(){}})
globalThis.Worker=class{postMessage(x){if(x.image)this.sent=(this.sent||0)+1}terminate(){}}
const rows=[]
for(const modern of [true,false]){
 const video={play:async()=>{},currentTime:.1,readyState:4}
 callback=null
 if(modern)Object.assign(video,{requestVideoFrameCallback(f){callback=f;return 1},cancelVideoFrameCallback(){callback=null}})
 globalThis.document={createElement:()=>video,getElementById:()=>({textContent:'null'}),hidden:false}
 let stop=false,draws=0
 const track={stop(){stop=true}}
 Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getVideoTracks:()=>[track],getTracks:()=>[track]})}})
 const canvas={isConnected:true,closest:()=>({hidden:true}),getContext:()=>({clearRect(){}})}
 let error=''
 const c=new Webcam(canvas,msg=>error=msg)
 c.draw=()=>draws++
 await c.start()
 const reply=data=>c.worker.onmessage({data:{time:performance.now(),...data}})
 reply({ready:true})
 const notify=async()=>{(callback||tick)();await new Promise(ok=>setImmediate(ok))}
 const activeCallback=!!callback
 await notify()
 await notify()
 reply({})
 const hiddenDraws=draws
 video.currentTime=.2
 canvas.closest=()=>({hidden:false})
 await notify()
 reply({})
 c.last=performance.now()-7000
 tick()
 rows.push({modern,activeCallback,hiddenDraws,draws,sent:c.worker.sent,stop,expired:!!error,released:!callback&&!tick})
}
console.log(JSON.stringify(rows,null,2))
for(const r of rows)assert.ok(r.modern===r.activeCallback&&!r.hiddenDraws&&r.draws===1&&r.sent===2&&r.stop&&r.expired&&r.released)
