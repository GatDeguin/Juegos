import * as T from 'three'
import {fixtures} from './architecture.js'
import {opening} from './portal.js'

// Señales y herrajes de las puertas integradas a la arquitectura. Nada se
// coloca en medio del recorrido ni se inventan pasadizos delante de la pared.
export function bays(scene,g){
 const d=g.access,{m,s,index}=g.sector
 if(!g.sector.waves.length||m===9)return {update(){},dispose(){}}
 const {x,z,w}=d
 const {add,assemble}=fixtures(scene,m,s)
 for(const a of [-1,1]){
  add('guide',x+a*(w*.5+.431),1.65,z+.574,1,1.36,1)
  if(m!==2&&m!==4){
   for(let j=0;j<2;j++){
    const width=w*.25
    add('slat',x+a*(j+.5)*width,.82,z+.411-j*.133,
     (width-.087)/1.6,.92,.48,0,0,0,m<4?0xdac7b3:0x90bbce,p=>{
       const clear=g.phase==='clear'?(g.reduced?1:T.MathUtils.smoothstep(g.transition,0,.74)):0
       p.position.x+=a*((2-j)*width+.032)*opening(index,g,clear)
     })
   }
  }
 }
 const hardware=assemble()
 // El pestillo comparte centro y ancho con el punto de disparo en trace.
 const signal=new T.Mesh(new T.BoxGeometry(.714,.224,.084),new T.MeshBasicMaterial())
 signal.name='Línea 07 · bloqueo de puerta'
 signal.position.set(x,3.372,z+.616)
 if(d.canLock)scene.add(signal)
 function update(){
  hardware.update(g.t,0,g.progress,0,g)
  const held=g.t<d.held
  signal.material.color.setRGB(...(held?[.12,2.5,3.8]:d.live?[5.6,1.26,.033]:[.028,.058,.064]))
 }
 update()
 return {update,dispose(){
  signal.removeFromParent();signal.geometry.dispose();signal.material.dispose();hardware.dispose()
 }}
}
