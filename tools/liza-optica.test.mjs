import assert from 'node:assert/strict'
import test from 'node:test'
import {vecinos,balance,admite} from './liza-optica.mjs'

const start={detalle:.31,suavizado:0,radio:.75}
const step={detalle:.24,suavizado:.28,radio:.27}
const sample=(ratio=1,detalle=1)=>({error:.014*ratio,gradiente:.02*ratio,temporal:.018*ratio,detalle})
const control=balance([sample(),sample()])

test('La búsqueda respeta el dominio y cambia un parámetro por candidato',()=>{
  const points=vecinos(Object.freeze(start),step)
  assert.equal(points.length,4)
  for(const p of points){
    assert.equal(Object.keys(start).filter(k=>p[k]!==start[k]).length,1)
    assert.ok(p.detalle>=-.2&&p.detalle<=.4&&p.suavizado>=0&&p.suavizado<=.6&&p.radio>=.45&&p.radio<=1.1)
  }
})

test('Una mejora minúscula o un empate conservan el ajuste anterior',()=>{
  assert.equal(admite(control,control),false)
  assert.equal(admite(control,balance([sample(.999)])),false)
  assert.equal(admite(control,balance([sample(.8)])),true)
})

test('Rechaza el desenfoque o el exceso de realce en cualquier plano',()=>{
  for(const d of [.879,1.651])assert.equal(admite(control,balance([sample(.7,d),sample(.7)])),false)
})

test('Un error menor no compensa bordes degradados o parpadeo',()=>{
  for(const k of ['gradiente','temporal']){
    const result={...sample(.4),[k]:sample(1.06)[k]}
    assert.equal(admite(control,balance([result])),false)
  }
})

test('Una prueba vacía, corrupta o imposible no se puede promover',()=>{
  assert.throws(()=>balance([]))
  for(const k of ['error','temporal','gradiente','detalle']){
    assert.throws(()=>balance([{...sample(),[k]:NaN}]))
    assert.equal(admite(control,balance([{...sample(),[k]:-1}])),false)
  }
})
