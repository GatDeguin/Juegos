// La estructura se construye en ejes locales (+X sigue el recorrido).
import * as T from 'three'
import {brumar} from './luz.js'
import {lote,giro} from './taller.js'
const V=(...p)=>new T.Vector3(...p),X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)
const hierro=[0x374046,.49,.68],aluminio=[0xc8cbca,.4,.74],negro=[0x171d24,.73,.08]
const lona=[0x087072,.72,0],coral=[0xf65532,.47,.05],marfil=[0xfff1ce,.65,0]
function pintar(){
 const m=new T.MeshStandardMaterial({vertexColors:true})
 return brumar(m,{clave:'estructura',previo:s=>{
  s.vertexShader='attribute vec3 acabado;varying vec2 vAM;\n'+s.vertexShader
   .replace('#include <begin_vertex>','#include <begin_vertex>\nvAM=acabado.xy;')
  s.fragmentShader='varying vec2 vAM;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=vAM.x;')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=vAM.y;')
 }})
}
export function prepararArco(world,en){
 const e=en(36,0),W=world.t.p.w/2+4.2,H=6.6
 const group=new T.Group();group.name='Meta y control de carrera'
 group.position.set(e.x,e.y,e.z);group.rotation.y=-Math.atan2(e.tz,e.tx);world.g.add(group)
 const {cil,caja,parte,tubo,armar}=lote()

 // Casquillos de sujeción, lastres y riendas tensadas hacia la banquina.
 for(const k of [-1,1]){
  const z=k*W
  caja([0,.38,z],[1.65,1.36,1.72],negro)
  for(const y of [.15,.86])caja([0,y,z],[1.68,.13,1.75],coral)
  for(const y of [1.1,1.42,3.93,4.17])cil([0,y,z],Y,.673,.16,y<2?marfil:lona,24)
  for(const y of [1.27,4.05])cil([0,y,z],Y,.696,.083,negro,28)
  for(const d of [-1,1]){
   tubo([[d*.5,4.05,z+k*.43],[d*1.81,1.92,z+k*1.11],[d*3.19,.04,z+k*1.86]],.033,marfil)
   caja([d*3.19,.1,z+k*1.86],[.58,.56,.6],negro)
   caja([d*3.19,.34,z+k*1.86],[.61,.085,.64],coral)
   // Panel lateral del inflable con damero de llegada y costura.
   for(let i=0;i<3;i++)for(let j=0;j<6;j++){
    const a=(i-1)*.48
    caja([d*.652*Math.cos(a),1.82+j*.322,z+.652*Math.sin(a)],[.033,.321,.32],(i+j)%2?negro:marfil,giro(Y,-a*d))
   }
   for(const y of [1.58,3.73])caja([d*.669,y,z],[.08,.1,.68],coral)
  }
  // Cierres del tubo superior.
  for(const z1 of [2.75,2.94,5.48,5.72])cil([0,H,z1*k],Z,.663,.109,z1<4?lona:marfil,32)
  for(let i=0;i<5;i++)caja([-.686,H,k*(3.58+i*.304)],[.045,.78,.16],i===4?coral:marfil,giro(X,.45*k))
  caja([-.14,H-.85,1.16*k],[.18,1.4,.125],hierro)
 }
 caja([-.145,5.47,0],[.45,.83,3.48],negro)
 for(const y of [5.08,5.88])caja([-.167,y,0],[.49,.055,3.56],aluminio)
 const lenses=lote()
 for(let i=-2;i<=2;i++){
  const z=i*.65
  cil([-.37,5.485,z],X,.29,.165,hierro,26)
  cil([-.47,5.485,z],X,.253,.09,negro,26)
  caja([-.53,5.774,z],[.38,.044,.59],negro)
  for(const j of [-1,1])cil([-.385,5.17,z+j*.21],X,.031,.035,aluminio,6)
  lenses.cil([-.521,5.485,z],X,.212,.027,marfil,26)
  parte(new T.TorusGeometry(.237,.009,5,30),V(-.517,5.485,z),giro(Y,Math.PI/2),aluminio)
 }
 const frame=new T.Mesh(armar(),pintar())
 frame.castShadow=frame.receiveShadow=true;group.add(frame)
 const bulbs=new T.Mesh(lenses.armar(),new T.MeshBasicMaterial())
 bulbs.name='Semáforo';group.add(bulbs)
 world.signal=(phase,time)=>{
  const stop=phase==='gatera',go=phase==='corre'&&time<3.25
  const gain=world.def.noche?1.65:4.1
  if(stop)bulbs.material.color.setRGB(gain,.055,.014)
  else if(go)bulbs.material.color.setRGB(.09,gain,.48)
  else bulbs.material.color.setRGB(.03,.047,.055)
 }
 world.signal('',0)
}

// Cuerpo independiente de la lona para conservar el color de cada equipo.
export function equiparBoxes(world,places){
 const {cil,caja,armar}=lote()
 for(const k of [-1,1]){
  caja([k*2.21,1.882,0],[.057,.071,4.5],marfil)
  caja([0,1.882,k*2.21],[4.5,.071,.057],marfil)
  for(const t of [-1,1]){
   const x=k*2.2,z=t*2.2
   cil([x,.9,z],Y,.041,2.62,aluminio,8)
   cil([x,.23,z],Y,.108,.51,negro,10)
   cil([x,.43,z],Y,.111,.089,coral,10)
   cil([x,1.69,z],Y,.065,.2,negro,10)
   cil([x-k*.44,1.68,z],V(1,k*.79,0),.031,1.09,aluminio,6)
   cil([x,1.66,z-t*.47],V(0,t*.88,1),.031,1.28,aluminio,6)
   cil([x*.5,2.8,z*.5],V(x,-1.2,z),.043,3.34,marfil,6)
  }
 }
 // Mesa plegable, valijas de herramientas y bidones de combustible.
 caja([0,.86,-.86],[2.65,.072,1.04],marfil)
 for(const k of [-1,1]){
  for(const f of [-1,1])cil([k*.97,.41,-.86+f*.31],V(0,1,.28*f),.042,.95,aluminio,6)
  caja([k*.51,1.04,-.91],[.87,.29,.57],negro)
  caja([k*.51,1.14,-.91],[.89,.045,.58],k===1?coral:lona)
  for(const t of [-1,1])caja([k*.51+t*.29,1.09,-1.209],[.09,.135,.032],aluminio)
  cil([k*1.64,.416,-1.06],Y,.337,.864,k===1?coral:lona,20)
  for(const y of [.216,.68,.858])cil([k*1.64,y,-1.06],Y,.35,.046,marfil,20)
 }
 for(let i=0;i<3;i++){
  cil([-1.4,.114+i*.22,.91],Y,.4,.21,negro,24)
  cil([-1.4,.159+i*.22,.91],Y,.407,.03,hierro,24)
 }
 world.sembrar(armar(),pintar(),places.map(({x,y,z,ry})=>({x,y,z,ry})),{dist:122})
}
