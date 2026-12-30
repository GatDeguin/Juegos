// Una planta por puesto, incluidos los dos itinerarios del asalto.
// Vector: material, descenso y desplazamiento lateral, distancia al borde (cm).
// Patrulla: superficie, perfil, ancho y cotas izquierda, centro y derecha (cm), resistencia.
const sites=[
 ['concrete',46,-19,167, 'concrete','ramp',145,107,95,77,3],  // Andén
 ['alloy',41,21,153, 'alloy','wing',176,78,132,141,3],
 ['steel',37,6,172, 'steel','port',191,134,84,128,4],
 ['steel',52,-6,149, 'timber','low',129,94,98,85,2],        // Vías
 ['alloy',44,10,165, 'steel','ramp',198,86,118,145,4],
 ['steel',46,23,157, 'polymer','wing',150,132,123,74,2],
 ['polymer',38,-7,151, 'polymer','port',143,123,71,116,2],   // Pasajeros
 ['steel',43,-20,164, 'steel','wing',163,138,133,85,4],
 ['alloy',45,13,158, 'alloy','low',135,94,106,96,3],
 ['alloy',50,5,175, 'steel','ramp',184,141,116,79,4],        // Carga
 ['steel',44,-10,153, 'alloy','port',147,134,86,145,3],
 ['steel',36,-6,160, 'polymer','low',165,96,90,101,2],
 ['concrete',48,18,171, 'concrete','wing',213,73,129,141,5], // Talleres
 ['timber',51,-4,155, 'steel','ramp',152,89,117,137,4],
 ['timber',42,-21,167, 'timber','port',189,116,68,125,2],
 ['steel',44,0,154, 'timber','low',157,91,94,86,2],          // Comisaría
 ['alloy',52,7,163, 'polymer','port',182,144,86,145,3],
 ['polymer',39,19,159, 'glass','wing',163,78,125,129,2],
 ['timber',37,-8,170, 'timber','ramp',193,128,101,67,2],     // Dársena
 ['steel',47,18,151, 'steel','wing',148,83,135,143,4],
 ['alloy',43,-24,167, 'alloy','port',211,139,78,131,3],
 ['alloy',40,11,152, 'alloy','ramp',166,71,103,142,3],       // Fábrica
 ['steel',52,-5,161, 'steel','wing',155,144,137,88,5],
 ['polymer',44,-19,158, 'polymer','low',142,82,93,97,2],
 ['alloy',36,4,171, 'steel','port',204,144,82,145,5],        // Operadores
 ['timber',46,22,153, 'glass','wing',187,79,137,141,2],
 ['steel',51,5,167, 'alloy','ramp',155,139,106,68,3],
 ['polymer',38,-9,150, 'alloy','wing',194,128,117,81,3],     // Núcleo
 ['alloy',47,14,168, 'steel','low',171,99,104,89,4],
 ['steel',42,-23,161, 'glass','port',214,145,73,138,2],
 ['concrete',49,-18,163, 'polymer','wing',179,140,126,72,3], // Azotea
 ['alloy',37,7,154, 'steel','port',153,145,92,132,4],
 ['steel',45,22,170, 'alloy','ramp',187,81,111,144,3]
]
export function coverPlan(index,route){
 const slot=route===2&&index>=18&&index<=20?index+12:index
 const [surface,drop,lean,depth]=sites[slot]
 return {slot,surface,drop:drop/100,lean:lean/100,depth:depth/100}
}

// Un defensor por relevo. El resto conserva su flanco libre. Se alternan
// los lados y el defensor entre relevos, incluidos los de escolta aérea.
export function defend(g,group,i){
 const slot=g.shelter.slot
 const kind=group.includes('g')?'g':group.includes('d')?'d':'h'
 if(group[i]!==kind)return false
 // En los tres relevos de sabuesos toma la protección el de la
 // calle exterior, para dejar libre el arco de salida del otro.
 if(group.length>3)return i===group.indexOf('g')
 const last=kind==='h'?g.sector.index===16:(slot+g.wave)%2===1
 return i===(last?group.lastIndexOf(kind):group.indexOf(kind))
}
// Cortes y retranqueos según el objeto. Se expresan desde el extremo
// alto en las alas y en las rampas. Las troneras tienen dos apoyos.
function panelPlan(slot,type,width,tops){
 const [l,m,r]=tops
 const high=Math.max(l,r),low=Math.min(l,r)
 let spans
 if(type==='low'){
  spans=slot===3||slot===11?[[1,Math.max(...tops),0]]:
    [[.59,Math.max(l,m),.048],[.41,r,-.088]]
 }else if(type==='wing'){
  spans=slot===1||slot===16||slot===30?
    [[.24,high,-.086],[.35,m,0],[.41,low,.117]]:
    [[.62,high,-.07],[.38,low,.123]]
 }else if(type==='port'){
  spans=width>=1.93?
    [[.24,l,.113],[.19,m,-.022],[.28,m,-.12],[.29,r,.07]]:
    [[.26,l,.095],[.46,m,-.09],[.28,r,.095]]
 }else{
  spans=width>=1.84?
    [[.32,high,-.11],[.19,(high+m)*.5,-.043],[.23,m,.038],[.26,low,.131]]:
    [[.4,high,-.105],[.34,m,.019],[.26,low,.124]]
 }
 if(r>l&&type!=='port')spans.reverse()
 let start=-width/2
 return spans.map(([share,h,z])=>{
   const w=width*share,x=start+w/2
   start+=w
   return {x,z,w,h}
 })
}
export function makeBarricade(g,u){
 const slot=g.shelter.slot
 const [surface,type,w,l,m,r,max]=sites[slot].slice(4)
 const tops=[l/100,m/100,r/100]
 // La cámara Q17 se lee por encima del extremo interior de la rampa.
 if(slot===9?u.anchor>0:g.wave%2)tops.reverse()
 const width=w/100, height=Math.max(...tops),panels=panelPlan(slot,type,width,tops)
 const drone=u.kind==='drone',hound=u.kind==='hound'
 // El perro sale por el espacio libre del lado de su carrera.
 const crest=panels.reduce((a,v)=>v.h>a.h?v:a)
 const z=u.base+(drone?1.34:hound?.9:.8)
 // Alinear la cresta con la línea de visión al rotor, no con la X
 // nominal de la nave. Importa sobre todo junto al borde del corredor.
 const offset=u.line?0:hound?-u.lane*(width/2+.84):drone?u.anchor*(z/u.base-1)-crest.x:
   !slot?-.99:slot===9?u.sign*.13:-u.sign*.12
 const x=Math.max(-3.47,Math.min(3.47,u.anchor+offset))
 return {slot,type,surface,owner:u.id,width,height,tops,panels,x,y:0,base:0,
   z,crestX:crest.x,hp:max,max,breakAge:0}
}

// Mismo contorno para el disparo, los pulsos policiales y los paneles 3D.
// Distancia paramétrica al primer contacto. Recortar el rayo contra el
// espesor completo evita atravesar una jamba al apuntar en diagonal.
export function barrierHit(b,x,y,z,dx,dy,dz,pad=0){
 if(!b.hp)return Infinity
 const depth=.14+pad
 let first=Infinity
 for(let j=0;j<(b.panels?.length??3);j++){
  const panel=b.panels?.[j],plane=b.z+(panel?.z??0)
  let a=0,d=first
  if(Math.abs(dz)<1e-8){
   if(Math.abs(plane-z)>depth)continue
  }else{
   const mid=(plane-z)/dz,r=depth/Math.abs(dz)
   a=Math.max(0,mid-r);d=Math.min(d,mid+r)
   if(a>d)continue
  }
  const w=panel?.w??b.width/3
  const center=b.x+(panel?.x??(j-1)*w),l=center-w/2-pad,r=center+w/2+pad
  const base=b.base??0,lo=base-pad,hi=base+(panel?.h??b.tops?.[j]??b.height)+pad
  if(Math.abs(dx)<1e-8){if(x<l||x>r)continue}
  else{
   a=Math.max(a,((dx>0?l:r)-x)/dx)
   d=Math.min(d,((dx>0?r:l)-x)/dx)
  }
  if(a>d)continue
  if(Math.abs(dy)<1e-8){if(y<lo||y>hi)continue}
  else{
   a=Math.max(a,((dy>0?lo:hi)-y)/dy)
   d=Math.min(d,((dy>0?hi:lo)-y)/dy)
  }
  if(a<=d&&a<first)first=a
 }
 return first
}
