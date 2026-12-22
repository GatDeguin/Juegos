import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {centro,escala,distancia,statsFile} from './liza-fotometria.mjs'
import {admitirRetrato} from './liza-retrato.mjs'

const refs=JSON.parse(fs.readFileSync(statsFile,'utf8'))
test('Ajuste y control no comparten fotografías',()=>{
  const rows=refs.train.concat(refs.hold)
  assert.equal(refs.train.length,4)
  assert.equal(refs.hold.length,2)
  assert.equal(new Set(rows.map(v=>v.sha256)).size,6)
  assert.equal(new Set(rows.map(v=>v.url)).size,6)
  assert.deepEqual(centro(refs.train.map(r=>r.vector)),refs.ajuste)
  assert.deepEqual(centro(refs.hold.map(r=>r.vector)),refs.reserva)
})

test('Las siete medidas intervienen y las entradas incompletas fallan',()=>{
  const x=refs.ajuste
  assert.equal(distancia(x,x),0)
  assert.equal(Object.keys(escala).length,7)
  for(const key of Object.keys(escala)){
    assert.ok(Math.abs(distancia({...x,[key]:x[key]+escala[key]},x)-1/7)<1e-8)
    assert.throws(()=>distancia({...x,[key]:undefined},x))
  }
  assert.throws(()=>centro([]))
})

test('El control descarta mejoras medias que degraden un plano, empates y datos corruptos',()=>{
  const initial={mean:1,per:[1,1,1]}
  assert.ok(admitirRetrato(initial,{mean:.9,per:[.9,.8,1]}))
  assert.ok(!admitirRetrato(initial,{mean:.85,per:[.7,.8,1.05]}))
  assert.ok(!admitirRetrato(initial,initial))
  assert.ok(!admitirRetrato(initial,{mean:.9,per:[.7,.9,NaN]}))
  assert.throws(()=>admitirRetrato(initial,{mean:.9,per:[.8,1]}))
})
