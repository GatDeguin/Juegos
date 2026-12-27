import {clamp,smooth,mix,dxy,nrm,sub,cross,dot} from './util.js'

// Margen de encuadre según el plano que ocupa cada referencia. Se calcula
// después del resorte, incluso al correr transversalmente o al cambiar de lado.
export function lentePartido(ojo,mira,jugador,aspecto,base){
 const rumbo=nrm(sub(mira,ojo)),lateral=nrm(cross(rumbo,[0,0,1]))
 const arriba=cross(lateral,rumbo)
 let medio=Math.tan(base*Math.PI/360)
 function incluye(p,ancho,alto){
  const v=sub(p,ojo),z=Math.max(.05,dot(v,rumbo))
  medio=Math.max(medio,(Math.abs(dot(v,lateral))+ancho)/(z*aspecto*.88),(Math.abs(dot(v,arriba))+alto)/(z*.92))
 }
 incluye([0,0,3.05],.28,.22)
 incluye(jugador.r.eyes(),.27,.16)
 incluye([jugador.pos[0],jugador.pos[1],jugador.z+.18],.24,.11)
 return Math.min(116,2*Math.atan(medio)*180/Math.PI)
}

// Resolver la trayectoria de los dos antes de deducir el agarre y la pose.
// Las piernas del que vuela siguen ocupando espacio aunque los torsos suban.
// La entrada al aro compromete una trayectoria. El otro jugador cede el paso.
function limites(p){
 p[0]=clamp(p[0],-11.5,1.4)
 p[1]=clamp(p[1],-7.4,7.4)
 // El parante más cercano está en X=1.95. Respeta los 55 cm de retiro.
}
function enVuelo(j){
 return j.colg>0||j.est==='bandeja'||(j.est==='volcada'&&!j.met)
}
export function separar(j,k){
 const a=j.a.pos,b=k.a.pos,va=j.a.vel,vb=k.a.vel
 limites(a);limites(b)
 const m=mix(1,.76,smooth(.10,.76,Math.abs(j.a.z-k.a.z)))
 const av=enVuelo(j),bv=enVuelo(k)
 let golpe=0
 for(let i=0;i<3;i++){
  const d=dxy(a,b)
  if(d>=m-1e-6)break
  const nx=d>1e-5?(a[0]-b[0])/d:1,ny=d>1e-5?(a[1]-b[1])/d:0
  const ca=av===bv?.5:av?0:1
  const hueco=m-d
  a[0]+=nx*ca*hueco;a[1]+=ny*ca*hueco
  b[0]-=nx*(1-ca)*hueco;b[1]-=ny*(1-ca)*hueco
  const v=(va[0]-vb[0])*nx+(va[1]-vb[1])*ny
  if(v<0&&i===0){
   // El movimiento restante, tangente, mantiene el deslizamiento defensivo.
   const k=av||bv?ca:.6
   va[0]-=nx*v*k;va[1]-=ny*v*k
   vb[0]+=nx*v*(1-k);vb[1]+=ny*v*(1-k)
   golpe=-v
  }
  limites(a);limites(b)
  // Si la línea de fondo o la banda ya no permiten ceder más,
  // recuperar el resto con el jugador que sí dispone de espacio.
  if(dxy(a,b)<m-.0001){
   const falta=m-dxy(a,b)
   const ax=a[0],ay=a[1]
   a[0]+=nx*falta;a[1]+=ny*falta;limites(a)
   const saldo=falta-(a[0]-ax)*nx-(a[1]-ay)*ny
   b[0]-=nx*saldo;b[1]-=ny*saldo;limites(b)
  }
 }
 return golpe
}
