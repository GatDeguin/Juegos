// node tools/test-chuza-inmersion.mjs
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {ALTO,LUGARES,RB,lanzar,pasoBola} from '../src/chuza/src/fisica.js'
import {CICLO,crearMaquina,moverMaquina} from '../src/chuza/src/maquina.js'
import {Persona} from '../src/chuza/src/cuerpo.js'

// Representar seis derribados y uno de los cuatro en pie fuera de su marca.
const parados=[3,6,8,9]
const j={
  simple:()=>new T.MeshBasicMaterial(),
  m:{esc:new T.Scene,palos:LUGARES.map(()=>new T.Object3D)},
  bar:{parados,nuevo:false,faltan:[],t:0},
  verPalos(){
    this.m.palos.forEach((p,i)=>{
      p.visible=true
      const parado=parados.includes(i)
      p.position.set(...LUGARES[i],parado?.0004:.061)
      if(i===3)p.position.x-=.04
      p.rotation.set(parado?0:Math.PI/2,0,0)
    })
  }
}
j.maquina=crearMaquina(j)
for(let n=0;n<=254;n++){
  const t=j.bar.t=n*CICLO/254
  moverMaquina(j)
  const b=j.maquina.barra.position
  j.m.palos.forEach((p,i)=>{
    const {eje}=j.maquina.pinzas[i]
    if(!parados.includes(i)){
      if(t>1.32)assert.ok(!p.visible)
      return
    }
    assert.ok(p.visible&&eje.visible)
    assert.equal(p.position.x,LUGARES[i][0]-(i===3?.04:0))
    assert.equal(eje.position.x,p.position.x)
    assert.equal(eje.position.y,p.position.y)
    assert.ok(p.position.z+ALTO()<.6)
    if(Math.abs(b.y-p.position.y)<.1)assert.ok(p.position.z>b.z+.07)
    if(t>=2.13)assert.ok(Math.abs(p.position.z-.0004)<1e-6)
  })
}
j.bar.nuevo=true
j.bar.faltan=[0,1,2]
moverMaquina(j)
assert.equal(j.m.palos.filter(p=>p.visible).length,7)

// Contacto, deslizamiento y transición a rodadura sin patinar en el tramo seco.
const s=lanzar({eje:0,v:6.5,rpm:455,z:.115})
let impacto=false,rodadura=0
while(s.y<16&&s.t<5){
  pasoBola(s,null)
  assert.ok(s.z>=RB)
  if(s.golpe)impacto=true
  if(s.fase==='rueda'){
    assert.equal(s.z,RB)
    assert.ok(Math.abs(s.vy+s.wx*RB)<.021)
    rodadura++
  }
}
assert.ok(impacto&&rodadura>100&&s.y>=16)

// Al terminar de prepararse debe coincidir exactamente con el clip original.
const pack=ext=>readFileSync(new URL('../src/chuza/pack/mallas.'+ext,import.meta.url))
const rival=new Persona(pack('bin').buffer,JSON.parse(pack('json')),'zurda')
const pose=()=>rival.H.r.map(q=>q.toArray())
rival.poner('tiro',0,{preparar:.26})
const espera=pose()
assert.ok(rival.mat.uniforms.uRostro.value.z>.95)
rival.poner('tiro',0,{preparar:.77})
assert.notDeepEqual(pose(),espera)
rival.poner('tiro',0,{preparar:1})
const inicio=pose()
rival.poner('tiro',0,{preparar:.26,variante:1.74})
assert.notDeepEqual(pose(),espera)
rival.poner('tiro',0,{preparar:1,variante:1.74})
assert.deepEqual(pose(),inicio)
rival.poner('tiro',4.1,{seguir:-.33})
const izquierda=pose()
rival.poner('tiro',4.1,{seguir:.33})
assert.notDeepEqual(pose(),izquierda)
rival.poner('tiro',5.3,{seguir:0})
rival.poner('tiro',4.1,{seguir:-.33})
assert.deepEqual(pose(),izquierda)
rival.poner('tiro',0)
assert.deepEqual(pose(),inicio)
console.log('CHUZA OK: barrido, reposición, contacto, rodadura y preparación de La Zurda')
