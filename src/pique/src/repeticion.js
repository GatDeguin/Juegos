import {lerp,mix,clamp,len,sub} from './util.js'
import {Matrix4,Quaternion} from 'three'

// La repetición tiene un reloj propio. El render nunca escribe sobre el
// integrador de la red, los pies ni el tiempo restante del partido.
const A=new Quaternion(),B=new Quaternion(),M=new Matrix4()
function giro(a,b,t){
 const desde=(r,q)=>q.setFromRotationMatrix(M.set(r[0],r[1],r[2],0,r[3],r[4],r[5],0,r[6],r[7],r[8],0,0,0,0,1))
 const e=M.makeRotationFromQuaternion(desde(a,A).slerp(desde(b,B),t)).elements
 return [e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]]
}
const entre=(a,b,t,dest)=>{
 if(!a||!b||a.length!==b.length)return a
 if(!dest||dest.length!==a.length)dest=new Float32Array(a.length)
 for(let i=0;i<a.length;i++)dest[i]=mix(a[i],b[i],t)
 return dest
}
export function postura(j){
 const a=j.a,r=a.r
 return {ojo:r.eyes(),cabeza:r.r('head').slice(),cuello:r.r('neck01').slice(),vel:j.a.c.velocidad||0,
  pies:['L','R'].map(k=>{const f=a.pie[k];return [f.p[0],f.p[1],f.alto]})}
}
const pose=(a,b,t)=>!a||!b?a:{
 ojo:lerp(a.ojo,b.ojo,t),cabeza:giro(a.cabeza,b.cabeza,t),cuello:giro(a.cuello,b.cuello,t),
 vel:mix(a.vel,b.vel,t),pies:a.pies.map((p,i)=>lerp(p,b.pies[i],t))
}
const salida={}
export function muestra(rec,t){
 const x=clamp(t,0,rec.k-1),i=Math.floor(x),u=x-i
 const a=rec.f[(rec.i-rec.k+i+rec.n)%rec.n]
 if(!u||i>=rec.k-1)return a
 const b=rec.f[(rec.i-rec.k+i+1+rec.n)%rec.n]
 // No atravesar posiciones ni mezclar esqueletos en un cambio de turno.
 if(!!a.b!==!!b.b||len(sub(a.y,b.y))>.5||a.p.length!==b.p.length)return a
 const s=salida
 for(const k of ['a','b','n'])s[k]=entre(a[k],b[k],u,s[k])
 s.y=lerp(a.y,b.y,u)
 s.e=lerp(a.e,b.e,u)
 s.t=mix(a.t,b.t,u)
 s.per=pose(a.per,b.per,u)
 s.riv=pose(a.riv,b.riv,u)
 s.tablero=a.tablero
 s.dedos=a.dedos.map((p,i)=>lerp(p,b.dedos[i],u))
 s.p=a.p.map((q,i)=>{
  const v=b.p[i]
  if(q[2]!==v[2]||len(sub(q[0],v[0]))>1.25)return q
  return [lerp(q[0],v[0],u),giro(q[1],v[1],u),q[2],mix(q[3],v[3],u)]
 })
 return s
}
