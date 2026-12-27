import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import * as T from 'three'
import {CIRCUITOS} from '../src/polvareda/src/circuitos.js'
import {Pista,Terreno} from '../src/polvareda/src/pista.js'
import {protecciones} from '../src/polvareda/src/protecciones.js'
import {Moto,entrada,DT} from '../src/polvareda/src/fisica.js'
import {BRUTO,mallas} from '../src/polvareda/src/recursos.js'
import {Rig,discoRueda} from '../src/polvareda/src/moto3d.js'
import {Juego} from '../src/polvareda/src/juego.js'

// Escenarios aislados de Escuela en El Cañadón. Sin carrera ni entrada de cámara.
const p=new Pista(CIRCUITOS[0]),t=new Terreno(p)
for(const _ of t.generar()){}
const circuito=protecciones(t),pila=circuito.curvas.find(o=>o.s>145)
assert.equal(pila.tipo,'gomas')
const gas={...entrada(),gas:1}
function curva(d,altura=0){
  const m=new Moto(t,{asist:.55}).poner(pila.s-2.6,d,35/3.6)
  m.y+=altura
  let antes,despues,recorrido=0
  for(let i=0;i<112;i++){
    const v=m.vel
    m.paso(gas)
    if(!antes&&m.ev.length){antes=v;despues=m.vel}
    recorrido=Math.max(recorrido,m.horquilla)
    assert.ok(m.cf<=.3&&m.cf>=0)
  }
  assert.equal(m.horquilla,0)
  return {m,antes,despues,recorrido}
}
const roce=curva(-5.32),frente=curva(-5.65)
assert.ok(roce.despues<roce.antes*.85&&frente.despues<roce.despues)
assert.ok(roce.recorrido>.04&&frente.recorrido>roce.recorrido)
assert.equal(curva(-4.6).m.ev.length,0)
assert.equal(curva(-5.65,2).m.ev.length,0)
assert.deepEqual(roce.m.ev.map(e=>e.tipo),['gomas'])
const juego=new Juego(null,{}),senales=[]
juego.yo=roce
juego.cam={c:{position:new T.Vector3()},golpe:f=>senales.push(['cam',f])}
juego.polvo={impacto:(m,f)=>senales.push(['polvo',f])}
juego.snd={golpe:f=>senales.push(['sonido',f])}
juego.suceso(roce,roce.m.ev[0])
assert.deepEqual(senales.map(s=>s[0]),['cam','sonido','polvo'])
assert.ok(senales.every(s=>Math.abs(s[1])>0))
console.log('Roce, km/h antes y después, carrera de horquilla (m)',roce.antes*3.6,roce.despues*3.6,roce.recorrido)

for(const k of ['moto.bin','props.bin'])BRUTO[k]=gzipSync(readFileSync('src/polvareda/assets/'+k)).toString('base64')
const R=await mallas('props.bin'),P=R.gomas.attributes.position
for(let i=0;i<P.count;i++){
  assert.ok(Math.hypot(P.getX(i),P.getZ(i))<=pila.radio+.001)
  assert.ok(P.getY(i)<=pila.alto+.001)
}
const moto=await mallas('moto.bin')
for(const lado of [-1,1]){
  const m=new Moto(t,{asist:.55}).poner(18,lado*6.1,35/3.6)
  m.yaw+=.25*lado
  const rig=new Rig(moto,new T.MeshStandardMaterial(),discoRueda())
  let min=Infinity,apoyo=0
  for(let j=0;j<176;j++){
    m.paso({...gas,giro:lado})
    apoyo=Math.max(apoyo,m.apoyo*lado)
    if(j%4!==3)continue
    rig.actualizar(m,DT*4,{pov:true});rig.ubicar(m);rig.sellar()
    const k=lado>0?'R':'L'
    const puntos=[rig.J['mu'+k],rig.J['co'+k],new T.Vector3(...moto._.grips[k][0]).applyMatrix4(rig.mFr)]
    for(const punto of puntos){
      const v=punto.clone().applyMatrix4(rig.raiz.matrixWorld)
      for(const o of circuito.vallas){
        const x=v.x-o.a.x,z=v.z-o.a.z
        const u=Math.max(0,Math.min(1,(x*o.dx+z*o.dz)/(o.l*o.l)))
        min=Math.min(min,Math.hypot(x-u*o.dx,z-u*o.dz))
      }
    }
  }
  assert.ok(m.ev.some(e=>e.tipo==='valla')&&apoyo>.7)
  assert.ok(min>.12)
  console.log('Valla, lado y separación mínima en articulaciones y puño (m)',lado,min)
}
