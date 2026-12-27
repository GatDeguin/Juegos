import * as T from 'three'
import {perfilGrada} from '../../gnm/grada.js'

// Sustituir sólo la cabeza de la tribuna. El cuerpo mantiene sus posiciones,
// paletas y el atributo del brazo que usa el movimiento de cada espectador.
export function vestir(g,k){
 const out=new T.BufferGeometry(),v=g.attributes
 const bajo=k===3||k===4,h=bajo?1.55:1.69,S=bajo?.94:1
 const p=Array.from(v.position.array),normal=Array.from(v.normal.array),M=Array.from(v.aM.array)
 const I=[],C=Array.from(v.aC.array)
 const cara=i=>Math.abs(v.aM.getZ(i)-.5)<.1&&v.aC.getW(i)>.61&&v.position.getY(i)>h-.25
 for(let j=0;j<g.index.count;j+=3){
   const a=g.index.getX(j),b=g.index.getX(j+1),c=g.index.getX(j+2)
   if(cara(a)||cara(b)||cara(c))continue
   I.push(a,b,c)
 }
 for(let i=0;i<p.length/3;i++)C.fill(170,i*4,i*4+3)
 const pieza=(geo,tipo,tinte=[1,1,1])=>{
   const inicio=p.length/3
   const {position,normal:n,color}=geo.attributes
   for(let j=0;j<position.count;j++){
     p.push(.059*S+position.getZ(j)*S,h+position.getY(j)*S,-position.getX(j)*S)
     normal.push(Math.round(n.getZ(j)*127),Math.round(n.getY(j)*127),-Math.round(n.getX(j)*127),0)
     for(let b=0;b<3;b++)C.push(Math.max(0,Math.min(255,Math.round(170*tinte[b]*(color?.array[3*j+b]??1)))))
     C.push(tipo*60)
     M.push(235,204,128,0)
   }
   for(const q of geo.index.array)I.push(q+inicio)
 }
 const oval=(x,y,z,a,b,c,tipo,col,n=8)=>pieza(new T.SphereGeometry(1,n,5).scale(a,b,c).translate(x,y,z),tipo,col)
 pieza(perfilGrada(T,k),3)
 const oscuro=[.056,.059,.076]
 for(const signo of [-1,1]){
   if(k===0||k===4){
     oval(.034*signo,.003,.015,.036,.024,.009,0,[.34,.48,.62])
   }else{
     oval(.031*signo,0,0,.014,.012,.014,3,[.21,.27,.32],6)
   }
 }
 if(k===0||k===2||k===3){
   // Visera arqueada, copa, botón superior y contraste por equipo.
   oval(0,.057,-.072,.099,.078,.129,4,[.88,.8,.75],11)
   oval(0,.041,.055,.084,.006,.084,4,[.74,.67,.57])
   oval(0,.134,-.072,.009,.007,.009,1)
 }else{
   oval(0,.062,-.086,.094,.069,.108,3,oscuro,10)
   if(k===4||k===1){
     oval(0,.024,-.177,.048,.041,.064,3,oscuro)
     oval(.011,-.058,-.205,.042,.094,.031,3,oscuro)
   }
 }
 out.setAttribute('position',new T.Float32BufferAttribute(p,3))
 out.setAttribute('normal',new T.Int8BufferAttribute(normal,4,true))
 out.setAttribute('aM',new T.Uint8BufferAttribute(M,4,true))
 out.setAttribute('aC',new T.Uint8BufferAttribute(C,4,true))
 out.setIndex(I)
 out.computeBoundingSphere()
 return out
}
