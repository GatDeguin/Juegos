import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Aceite,BOLAS,DT,G,RB,apuntar,entrega,lanzar,pasoBola,trayectoria} from '../src/fisica.js'
import {Brazo,Persona} from '../src/cuerpo.js'
import {brazo,ojo} from '../src/tiro.js'

const pack=ext=>readFileSync(new URL('../pack/mallas.'+ext,import.meta.url))
const B=pack('bin').buffer,D=JSON.parse(pack('json')),V=T.Vector3,Q=T.Quaternion
const M={R:new Brazo(B,D,'R'),L:new Brazo(B,D,'L')}
const cerca=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const carga=bola=>entrega({v:7.8,rpm:270,bola})
assert.ok(carga('jade').v>carga('corrientes').v)
assert.ok(carga('jade').tiempo<carga('corrientes').tiempo)
assert.ok(carga('granate').rpm>carga('caucho').rpm)
cerca(carga('granate').v,carga('caucho').v)

for(const bola in BOLAS)for(const mano of [1,-1])for(const eje of [0,40,-32,65]){
  const chico=bola==='chica',ang=1.1*mano,destino=.21
  const tiro={...entrega({v:7.8,rpm:300,eje:eje*mano,bola,chico}),ang,x:mano*destino}
  const s=lanzar(tiro)
  const pose=t=>{
    const p=.93+t*.33/tiro.tiempo
    return brazo(M,p,ojo(p),{chico,tiro,mano,destino,carga:s.b.m})
  }
  const dt=.000001,a=pose(-dt),b=pose(0)
  const v=b.C.clone().sub(a.C).divideScalar(dt)
  cerca(b.C.x*mano,s.x);cerca(b.C.y,s.y);cerca(b.C.z,s.z)
  cerca(v.x*mano,s.vx,.001);cerca(v.y,s.vy,.001);cerca(v.z,s.vz,.001)
  const w=b.G.clone().multiply(a.G.clone().invert())
  cerca(w.x*2/dt,s.wx,.005);cerca(w.y*2*mano/dt,s.wy,.005);cerca(w.z*2*mano/dt,s.wz,.005)
  const t=(s.vz+Math.sqrt(s.vz**2+2*G*(s.z-s.R)))/G
  while(!s.golpe&&s.t<1)pasoBola(s,null)
  assert.ok(s.golpe>0&&s.t>=t&&s.t-t<=DT)
  if(!eje){
    for(let n=0;n<320;n++)pasoBola(s,null)
    cerca(s.x-tiro.x,(s.y-.05)*Math.tan(ang*Math.PI/180))
  }else assert.ok(Math.sign(s.wz)===Math.sign(tiro.eje))
}

// En Estación el gancho abierto de Marea salía por la canaleta desde la
// tabla sugerida. Cambiar de tabla antes de tirar, respetar la elegida al soltar.
for(const mano of [1,-1]){
  const ac=new Aceite('deporte'),s=entrega({bola:'marea',rpm:360,eje:60*mano})
  const x=.17*mano,meta=.078*mano
  const linea=apuntar(x,meta,s,ac,true)
  const q=trayectoria({...s,...linea},ac)
  assert.ok(!q.canaleta&&q.puntos.every(([x])=>Math.abs(x)<.48))
  cerca(q.x,meta,.002)
  cerca(apuntar(x,meta,s,ac).x,x)
}

// En reposo y en el primer empuje las dos manos comparten centro.
const tiro={...carga('corrientes'),ang:1.2,x:.17}
for(const p of [0,.08,.14,.93-.01*.33/tiro.tiempo,.93]){
  const {C}=brazo(M,p,ojo(p),{tiro})
  for(const a of [M.R,M.L]){
    if(a===M.L&&p>.14)continue
    const H=a.H,w=H.ix[a.s+'Hand']
    cerca(a.Cw.bola.clone().applyQuaternion(H.g[w]).add(H.p[w]).distanceTo(C),0)
  }
  const H=M.R.H
  const distancia=dedo=>{
    const i=H.ix['RightHand'+dedo+'3']
    return H.t[i].clone().sub(H.h[i]).applyQuaternion(H.g[i]).add(H.p[i]).distanceTo(C)-RB
  }
  assert.ok(p<.9?distancia('Thumb')<-.017:distancia('Thumb')>.005)
  for(const f of ['Middle','Ring'])assert.ok(p<.93?distancia(f)<-.008:distancia(f)>-.001)
  for(const f of ['Index','Pinky'])assert.ok(distancia(f)>.003)
}

// En tercera persona cada talla entrega en el mismo punto. No desplazar
// el pie de apoyo ni depender del sentido de lectura de la repetición.
for(const id of ['gaston','zurda','inspector','aldo']){
  const g=new Persona(B,D,id)
  for(const signo of id==='gaston'?[1,-1]:[g.mano]){
    g.grupo.matrix.makeScale(signo*g.mano,1,1).setPosition(tiro.x-signo*.20,0,0)
    const C=new V,q=new Q,i=g.mano>0?0:1
    g.poner('tiro',2)
    const pie=g.pies()[i],altura=g.pies()[1-i].z
    for(const t of [2,2.12,1.92,2]){
      g.poner('tiro',t,{tiro});g.bola(C,q)
      if(t===2){
        cerca(C.x,tiro.x);cerca(C.y,.05);cerca(C.z,tiro.z)
        cerca(g.pies()[i].distanceTo(pie),0);cerca(g.pies()[1-i].z,altura)
      }
    }
  }
}
console.log('CHUZA OK · carga, 48 sueltas, ejes, vuelo, dedos, apoyo y cuatro personajes')
