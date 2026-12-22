import assert from 'node:assert/strict'
import {decision,scenes,search,reserved,settings,checkPerformance,focus,unseen} from './desnivel-obturador.mjs'

const row=(view,name)=>({name,view,tone:5,edge:4,motion:6,center:5,detail:1,flicker:1.2})
const runs=[false,true].flatMap(web=>['A','B'].flatMap(version=>[1,2,3].map(pass=>({
  web,version,pass,s:792,falls:0,frames:{n:290,p95:16.9},slow:0,canvas:[1280,720],gpu:'misma',browser:'igual',arrivalToInput:{n:60}
}))))
assert.equal(checkPerformance(runs).length,2)
assert.throws(()=>checkPerformance(runs.slice(1)))
for(const bad of [{falls:1},{frames:{n:240,p95:33.4}},{slow:18},{canvas:[800,600]},{arrivalToInput:{n:0}}])
  assert.throws(()=>checkPerformance(runs.map(m=>m.web&&m.version==='B'?{...m,...bad}:m)))
const a=[row('pov','calle'),row('chase','torre')]
const b=a.map(r=>({...r,tone:4,edge:3,motion:5}))
assert.ok(decision(a,b).accept)
assert.ok(!decision(a,a).accept)
for(const bad of [{motion:6.7},{center:6},{detail:.73},{detail:1.57},{tone:8},{flicker:1.3}]){
  assert.ok(!decision(a,[{...b[0],...bad},b[1]]).accept)
}
assert.throws(()=>decision(a,b.slice(1)))
assert.throws(()=>decision(a,[b[1],b[0]]))
assert.throws(()=>decision(a,[{...b[0],motion:NaN},b[1]]))
assert.throws(()=>decision(a,[{...b[0],flicker:NaN},b[1]]))
assert.throws(()=>decision(a,[{...b[0],s:764},b[1]]))
const start={ms:3.5,limit:12,mix:.82,edge:.08,sharp:.34,aa:0}
const loop=search(start)
assert.equal(loop.next().value.candidate.ms,4.9)
assert.equal(loop.next(false).value.candidate.ms,2.1)
assert.equal(loop.next(true).value.candidate.ms,2.1)
for(const trial of [true,false]){
  const gen=search(start)
  let runs=0
  for(let item=gen.next();!item.done;item=gen.next(trial)){
    runs++
    for(const [k,[lo,hi]] of Object.entries(settings)){
      const v=item.value.candidate[k]
      assert.ok(v>=lo&&v<=hi)
    }
  }
  assert.ok(runs>9&&runs<=21)
}
assert.deepEqual(unseen(13),unseen(13))
assert.notDeepEqual(unseen(51),unseen(13))
const prior=unseen(51)
assert.ok(unseen(51,prior).every(([,s],i)=>Math.abs(s-prior[i][1])>=4))
assert.throws(()=>unseen(-1))
assert.throws(()=>unseen(1.2))
assert.deepEqual(focus({priorities:[180,310,139,139,1279].map(s=>({s,view:'chase',reason:'Ciudad'}))}),
  [['observación-139-chase',139,'chase']])
assert.equal(new Set([...scenes,...reserved].map(row=>row[0])).size,scenes.length+reserved.length)
for(const [name,s,view] of scenes){
  assert.ok(!reserved.some(r=>r[0]===name||r[1]===s&&r[2]===view))
}
console.log('Búsqueda acotada, rechazo de desenfoque, pérdida de centro, tirones, faltantes y mezclas OK')
