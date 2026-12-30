import * as T from 'three'
import {shelter} from './shelter.js'
import {marksOn} from './cover-marks.js'
import {fracture} from './fracture.js'
import {postX} from './cover-run.js'

// Puestos vecinos del mismo lugar, antes de cualquier impacto. Las tapas,
// herrajes y laterales cambian, el material del frente corresponde al foley.
const wings=[
 [2,5],[6,8],[1,7],[5,7],[3,19],[2,3],[1,7],[6,8],[1,9],[7,10],[9,11],
 [5,7],[13,0],[12,15],[15,18],[14,17],[17,15],[16,20],[14,19],[18,20],
 [19,32],[22,23],[21,24],[22,26],[23,26],[17,27],[24,28],[26,28],[27,29],
 [28,26],[31,20],[30,32],[31,20]
]
const finishes={
 steel:[0x455762,0xb8c9cf,.59,.4],alloy:[0x879196,0xc4d2d2,.5,.36],
 timber:[0x835336,0xf3ba75,.01,.87],concrete:[0x847f75,0xc8bfaa,0,.94],
 polymer:[0x234454,0x8d9a97,.08,.68]
}
const ease=T.MathUtils.smoothstep
export function redoubt(game,q){
 const root=new T.Group(),plan=game.shelter
 const [paint,cut,metalness,roughness]=finishes[plan.surface]
 const posts=[plan.slot,...wings[plan.slot]].map((slot,i)=>{
   const node=new T.Group(),model=shelter(slot,q),casework=model.root
   casework.scale.x=.364
   const skin=new T.Group(),h=.51
   skin.position.set(0,-.514,-.072)
   node.add(casework,skin);root.add(node)
   node.position.set(postX(game,i),i===1?.038:i===2?-.047:0,i===1?-.113:i===2?-.068:0)
   node.rotation.y=i?-.074*Math.sign(node.position.x):0
   const plate={near:true,owner:slot*3+i,max:10,hp:10,breakAge:0,surface:plan.surface,panels:[{x:0,z:0,h,w:1.165}]}
   const face=fracture(skin,plate,{paint,cut,metalness,roughness,weather:casework.children[0].material.map})
   const marks=marksOn(node,plan)
   return {model,casework,node,skin,face,plate,marks,top:node.position.y,broken:-1}
 })
 function at(serial){return posts.find(p=>Math.abs(p.node.position.x-postX(game,serial))<.01)}
 function dent(e){
   const post=at(e.post),b=post.plate
   const point=post.marks.dent(e)
   const hit=post.skin.worldToLocal(point.clone())
   b.hitX=hit.x;b.hitY=hit.y;b.hitZ=hit.z
   b.hp=e.left
   if(e.shatter){post.broken=game.t;post.marks.clear()}
   post.face.update(b,game.reduced)
   return point
 }
 function update(g){
   const b=g.plate
   for(const p of posts){
     if(p.broken<0)continue
     const age=g.t-p.broken
     // El bastidor pierde un apoyo y vuelca. Los pedazos de la cara
     // conservan su propio momento una vez que se parten los anclajes.
     const fall=g.reduced?1:ease(age,.018,.49)
     p.casework.position.y=-.97*fall
     p.casework.rotation.set(-fall*.57,0,fall*(p.node.position.x<0?-.22:.22))
     p.casework.visible=fall<1
     p.plate.breakAge=age
     if(age<1.1&&!g.reduced)p.face.update(p.plate,false)
     p.skin.visible=age<.68&&!g.reduced
     // Al quedar una estación libre, el carril levanta el siguiente
     // módulo en el hueco. Nunca se repara el que ocupa el jugador.
     const next=p===at(b.serial+1)||p===at(b.serial)
     if(!next||p!==at(b.serial)&&(b.age<b.duration||age<.69))continue
     const rise=g.reduced||p===at(b.serial)?1:ease(b.age-b.duration,0,.58)
     p.casework.visible=p.skin.visible=true
     p.casework.rotation.set(0,0,0)
     p.casework.position.y=0;p.plate.hp=10;p.plate.breakAge=0
     p.face.update(p.plate,g.reduced)
     p.node.position.y=p.top-(1-rise)*1.12
     if(rise===1)p.broken=-1
   }
 }
 return {root,posts,update,dent,dispose(){
   for(const p of posts){p.marks.dispose();p.face.dispose();p.model.dispose()}
   root.clear()
 }}
}
