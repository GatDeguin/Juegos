import assert from 'node:assert/strict'
import {fresh} from '../src/torrente/course.mjs'
import {buoyancy,surfaceLevel} from '../src/torrente/waves.mjs'

// The hull follows the same swell at different display refresh rates.
function hullAt(hz){
 const probe=buoyancy(),f=fresh(8)
 probe(f,0,true)
 for(let i=1;i<=hz;i++){
  f.t=i/hz
  f.s=8+f.t*3
  probe(f,1/hz,false)
 }
 return probe(f,0,false)
}
const fast=hullAt(120),slow=hullAt(30)
for(const key of ['roll','pitch','heave']){
 assert.ok(Math.abs(fast[key]-slow[key])<.045,key+' drift')
}
function rms(start){
 let power=0
 for(let i=0;i<1200;i++)power+=surfaceLevel(0,start+i/30,i/60)**2
 return Math.sqrt(power/1200)
}
assert.ok(rms(8)>4*rms(990))
const probe=buoyancy(),f=fresh(49)
const start={...probe(f,0,true)}
assert.ok(Math.abs(start.heave)+Math.abs(start.pitch)+Math.abs(start.roll)>.01)
f.air={t:0}
for(let i=0;i<90;i++)probe(f,1/60,false)
assert.ok(Object.values(probe(f,0,false)).every(v=>Math.abs(v)<.00001))
f.air=null
assert.deepEqual(probe(f,0,true),start)
console.log('Flotación verificada a 30 y 120 Hz, en rápidos, lago, vuelo y reinicio.')
