// A worker finishing after a video callback must not defer the next
// distinct 30 Hz capture. No camera, browser permissions or system timers.
import assert from 'node:assert/strict'

let now=100,deliver,worker
const sent=[]
Object.defineProperty(globalThis,'performance',{value:{now:()=>now}})
const video={readyState:4,videoWidth:640,videoHeight:360,play:async()=>{},
 requestVideoFrameCallback(fn){deliver=fn;return 1},cancelVideoFrameCallback(){}}
const canvas={getContext(){return {clearRect(){}}}}
const fields={video,'#bones':canvas,'#angle':{},'#tracker':{textContent:''},'#assets':{textContent:'null'}}
globalThis.document={querySelector:s=>fields[s]}
const camera={getTracks:()=>[],getVideoTracks:()=>[{}]}
Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getUserMedia:async()=>camera}}})
globalThis.VideoFrame=class{}
globalThis.Worker=class{
 constructor(){worker=this}
 postMessage(data){if(data.image)sent.push(data.time)}
 terminate(){}
}
const {tracker}=await import('../src/rasante/webcam.js')
const t=tracker(message=>{throw Error(message)})
await t.open(false)
worker.onmessage({data:{ready:true}})
function frame(time){now=time;deliver(time)}
function done(time,stamp){now=time;worker.onmessage({data:{time:stamp}})}
frame(100)
frame(133)
done(152,100)
assert.deepEqual(sent,[100,133])
done(164,133)
frame(166)
assert.deepEqual(sent,[100,133,166])
frame(199)
frame(232)
done(245,166)
assert.deepEqual(sent,[100,133,166,232])
done(249,232)
frame(250)
assert.equal(sent.length,4)
frame(265)
frame(298)
done(505,265)
assert.deepEqual(sent,[100,133,166,232,265])
frame(529)
assert.equal(sent.at(-1),529)
t.stop()
assert(!t.active)
console.log('Cadencia · cuadro diferido, descarte de intermedios y de muestras vencidas OK')
