import assert from 'node:assert/strict'
import {physics,pad} from '../src/peralte/ragdoll.js'
import {impacts} from '../src/peralte/fall.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
let count=0,error=0,min=1,max=0,shortest=1
for(const kind of ['edge','cone'])for(const side of [-1,1])for(const speed of [9,11,15,20,26]){
  for(const tuck of [0,.35,.67,1]){
    const f={kind,side,speed,tuck}
    const rig=physics(f)
    const touching=[0,0]
    for(let i=1;i<=194;i++){
      const p=rig.sample(i/120)
      for(const d of [-1,1]){
        const hand=p['hand'+d],elbow=p['elbow'+d],shoulder=p['shoulder'+d]
        assert.ok(hand.y>=pad-1e-8)
        if(hand.y<pad+.001)touching[d===1?0:1]++
        if(i>3)error=Math.max(error,Math.abs(distance(hand,elbow)-.396),
          Math.abs(distance(elbow,shoulder)-.354),Math.abs(distance(p['knee'+d],p['foot'+d])-.433))
      }
      assert.ok(p.head.y>=.161-1e-8)
    }
    shortest=Math.min(shortest,...touching.map(n=>n/120))
    assert.deepEqual(rig.contacts.map(c=>c.side),[side,-side])
    min=Math.min(min,rig.contacts[0].t);max=Math.max(max,rig.contacts[1].t)
    for(const hz of [8,24,60,144]){
      const hits=[]
      for(let i=0;i<hz;i++)impacts(f,i/hz,(i+1)/hz,(name,h)=>hits.push([name,h.side]))
      assert.deepEqual(hits,[['land',side],['palm',-side]])
    }
    const again=physics({...f})
    for(const t of [.917,.351,.006,.497,1.55]){
      assert.deepEqual(rig.sample(t),again.sample(t))
    }
    count++
  }
}
console.log({count,error,min,max,shortest})
assert.ok(error<.008)
assert.ok(max<.61)
assert.ok(shortest>.85)
