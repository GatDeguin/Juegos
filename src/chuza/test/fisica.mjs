import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import {Aceite,BOLAS,DT,GW,HP,LW,Mesa,RB,lanzar,pasoBola,trayectoria} from '../src/fisica.js'

const cerca=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
await R.init()
const pista=new Aceite()
const original=pista.g.slice()
pista.gastar([[0,1,'aire'],[.1,2,'canaleta']])
assert.deepEqual(pista.g,original)
const suma=g=>g.reduce((a,b)=>a+b,0)
pista.gastar(trayectoria({eje:0},pista).puntos)
assert.ok(pista.g.some((v,i)=>v>original[i])&&suma(pista.g)<=suma(original)+1e-5)

for(const bola of Object.keys(BOLAS)){
  const chico=bola==='chica',m=new Mesa(R,chico)
  m.armar()
  const s=lanzar({bola,chico,x:.067,z:.19,v:7.45,rpm:340,eje:0})
  let apoyo=false,rueda=0
  while(s.y<17.75&&s.t<5){
    pasoBola(s,null)
    if(s.golpe)apoyo=true
    if(s.fase==='rueda'){
      cerca(s.vy+s.wx*s.R,0,1e-9)
      cerca(s.vx-s.wy*s.R,0,1e-9)
      rueda++
    }
  }
  assert.ok(apoyo&&s.y>=17.75)
  if(bola==='corrientes')assert.ok(rueda>100)
  const q={x:.5,y:-.5,z:.5,w:.5}
  m.bola(s,q)
  const rot=m.b.rotation()
  for(const eje of ['x','y','z','w'])cerca(rot[eje],q[eje])
  cerca(m.b.mass(),s.b.m,1e-5)
  cerca(m.b.principalInertia().x,s.b.m*s.b.k*s.R**2)
  cerca(m.b.angvel().x,s.wx,1e-5)
  const eventos=[],ultima=new Map()
  for(let i=0;i<240;i++){
    m.paso()
    for(const c of m.contactos){
      const id=[c.p,c.q].sort().join('/')
      assert.ok(c.t-(ultima.get(id)??-1)>.033-1e-8)
      ultima.set(id,c.t)
      cerca(Math.hypot(c.nx,c.ny,c.nz),1,.001)
      assert.ok(c.impulso>0&&c.f>0)
      eventos.push(c)
    }
  }
  const primero=eventos.find(c=>c.tipo==='bola')
  assert.ok(primero&&primero.p===0&&primero.z>0&&primero.y<HP)
  assert.ok(eventos.some(c=>c.tipo==='palo'))
  assert.ok(m.enPie().length<10)
  m.eq.free();m.w.free()
}

for(const chico of [false,true]){
  const a=lanzar({x:.48,chico,ang:5,eje:0,viento:.06})
  const b=lanzar({x:-.48,chico,ang:-5,eje:0,viento:-.06})
  for(let i=0;i<3/DT;i++){
    pasoBola(a,null);pasoBola(b,null)
    cerca(a.x,-b.x);cerca(a.z,b.z)
    assert.ok(a.z>=a.R-.0891&&a.x+a.R<LW/2+GW+.0001)
  }
  assert.equal(a.canaleta,1);assert.equal(b.canaleta,-1)
  cerca(a.x,(LW+GW)/2,.012)
}
// Aislar el choque entre dos pinos. El segundo debe salir en el sentido
// del golpe y adquirir giro sin crear energía cinética en el impacto.
for(const chico of [false,true]){
  const m=new Mesa(R,chico)
  m.armar([2,3,4,5,6,7,8,9],[[0,HP],[0,HP+.23]])
  const [a,b]=m.p
  const energia=p=>{
    const v=p.linvel(),w=p.angvel(),I=p.principalInertia()
    const r=p.rotation(),ax=2*(r.x*r.z+r.w*r.y),ay=2*(r.y*r.z-r.w*r.x),az=1-2*(r.x*r.x+r.y*r.y)
    return .5*(p.mass()*(v.x*v.x+v.y*v.y+v.z*v.z)+I.x*(w.x*w.x+w.y*w.y+w.z*w.z)
      +(I.z-I.x)*(w.x*ax+w.y*ay+w.z*az)**2)
  }
  a.setLinvel({x:0,y:3,z:0},true)
  const inicial=energia(a)
  let golpe
  for(let i=0;i<30&&!golpe;i++){
    m.paso()
    golpe=m.contactos.find(c=>c.tipo==='palo')
  }
  assert.ok(golpe?.impulso>0)
  assert.ok(b.linvel().y>1&&b.linvel().y>a.linvel().y)
  assert.ok(Math.abs(b.angvel().x)>1)
  assert.ok(energia(a)+energia(b)<inicial)
  m.eq.free();m.w.free()
}
const recta=lanzar({z:RB,v:7.1,ang:0,rpm:0})
pasoBola(recta,null)
assert.ok(recta.vy<7.1&&recta.wx<0)
console.log('CHUZA OK · aceite, rodadura, giro, inercia, impactos y canaletas en ambos tamaños')
