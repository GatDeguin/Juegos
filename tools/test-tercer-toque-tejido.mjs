import assert from 'node:assert/strict'
import {Red} from '../src/tercer-toque/src/mundo.js'
import {SEDES} from '../src/tercer-toque/src/logica.js'

for(const [k,s] of Object.entries(SEDES)){
  const red=new Red(s,k==='playa'),m=red.tejido
  const max=q=>Math.max(...q.map(Math.abs))
  const probar=hz=>{
    m.reiniciar()
    red.golpe(0,s.red-.5,.42)
    const serie=[]
    for(let i=0;i<hz*3;i++){
      red.paso(1/hz)
      if((i+1)%(hz/30)===0)serie.push(m.y.slice())
      for(let j=0;j<11;j++){
        assert.equal(m.y[j*65],0)
        assert.equal(m.y[j*65+64],0)
      }
    }
    return serie
  }
  const a=probar(30)
  assert.deepEqual(a,probar(60))
  assert.deepEqual(a,probar(120))
  assert.ok(max(a[0])>.19&&max(a[0])<.27)
  assert.ok(a[3][32]>a[0][32]&&a[3][32]>.075)
  assert.ok(max(a.at(-1))<.1)
  if(!s.viento[0])assert.ok(max(a.at(-1))<.001)
  const y=m.y.slice(),v=m.vel.slice()
  m.forma(a[0],a[1],.5)
  const centro=m.piezas[0].p.getY(357)
  assert.ok(Math.abs(centro-(a[0][357]+a[1][357])*.5)<1e-6)
  assert.deepEqual(m.y,y)
  assert.deepEqual(m.vel,v)
  m.forma()
  assert.equal(m.piezas[0].p.getY(357),y[357])
  console.log(k,{pico:max(a[0]),residual:max(a.at(-1))})
}
