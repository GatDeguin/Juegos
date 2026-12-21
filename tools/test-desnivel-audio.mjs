import {RideAudio} from '../src/desnivel/audio.js'
import assert from 'node:assert/strict'
const audio=new RideAudio()
assert.equal(audio.ctx,undefined)
const param=()=>({setTargetAtTime(value){this.value=value}})
audio.ctx={currentTime:0}
for(const layer of ['wind','road','rumble'])audio[layer]={gain:param(),hz:param()}
for(const [s,hz] of [[15,370],[150,650],[610,190],[952,370]]){
 audio.drive({v:18,s,x:0})
 assert.equal(audio.road.hz.value,hz)
 assert.ok(audio.road.gain.value>0&&audio.rumble.gain.value>0)
}
audio.drive({v:17,s:751,air:true})
assert.equal(audio.rumble.gain.value+audio.road.gain.value,0)
assert.ok(audio.wind.gain.value>0)
audio.drive(null)
assert.equal(audio.wind.gain.value+audio.rumble.gain.value+audio.road.gain.value,0)
console.log('Rodadura, vuelo y pausa OK')
