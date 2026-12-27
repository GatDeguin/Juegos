// Mensajes en la proyección de cada contacto. Los rebotes pueden tumbar
// dos figuras de distinta puntuación durante un único paso de Rapier.
export function boleteria(G,q,control){
 const panel=document.createElement('div')
 panel.id='tickets'
 panel.setAttribute('aria-live','polite')
 document.getElementById('hud').append(panel)
 const guia=document.getElementById('hhelp'),marcas=[]
 let tactil=matchMedia('(pointer: coarse)').matches
 window.addEventListener('pointerdown',e=>{tactil=e.pointerType==='touch'})
 const tirar='Mantené el botón, apuntá y soltá mientras movés el mouse hacia arriba.'
 const ayuda={
   aros:tirar,canasta:tirar,dianas:tirar+' Cada figura suma. Estrella 50 · Pato 20 · Diana 10.',
   latas:tirar+' Tres pelotas por ronda.',
   martillo:'Subí el puntero y bajalo de golpe. Cuanto más rápido, más sube el disco.',
   patitos:'Apuntá con el mouse y hacé clic para disparar. Los patos de goma valen 25.',
   latigo:'Mové el mouse de un lado a otro y cambiá de dirección de golpe para hacer chasquear la punta.',
   topo:'Apuntá al topo y hacé clic para golpear. El dorado vale 30.'
 }
 const ancho={dianas:1.02,latigo:1.26,patitos:1.15,topo:.88,aros:.44,martillo:.65}
 function encuadre(puesto,fase){
  const cobertura=ancho[puesto?.id]
  return cobertura?1+(Math.min(1,q.camera.aspect/cobertura)-1)*fase:1
 }
 const deslizar='Apoyá el dedo, apuntá y soltá mientras deslizás hacia arriba.'
 const tacto={
   ...ayuda,aros:deslizar,canasta:deslizar,
   dianas:deslizar+' Estrella 50 · Pato 20 · Diana 10.',
   latas:deslizar+' Tres pelotas por ronda.',
   martillo:'Deslizá el dedo hacia arriba y bajalo de golpe.',
   patitos:'Tocá el pato para disparar. Los de goma valen 25.',
   latigo:'Deslizá el dedo de lado a lado. Cambiá de dirección de golpe para hacer chasquear la punta.',
   topo:'Tocá al topo para golpear. El dorado vale 30.'
 }
 let anterior
 function instruccion(puesto){
  const texto=control.source==='hand'?puesto.help:(tactil?tacto:ayuda)[puesto.id]
  if(texto!==anterior){guia.textContent=texto;anterior=texto}
 }
 function reset(){
  marcas.length=0;panel.replaceChildren();anterior=null
  const f=document.getElementById('flash')
  clearTimeout(f._t);f.className=''
 }
 function ticket(texto,p,altura=0,acierto=true){
  const el=document.createElement('span')
  el.className=acierto?'premio':'intento'
  el.textContent=texto
  const v=new G.Vector3(p.x,p.y+altura,p.z)
  marcas.push({el,v,ini:q.t});panel.append(el)
 }
 function update(puesto){
  if(puesto)instruccion(puesto)
  if(!marcas.length)return
  const zonas=[]
  const mira={x:control.x*innerWidth,y:control.y*innerHeight,w:42,h:42}
  if(puesto?.showCursor!==false)zonas.push(mira)
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
  for(let i=marcas.length-1;i>=0;i--){
   const {v,ini,el}=marcas[i],t=q.t-ini
   if(t>1.52){el.remove();marcas.splice(i,1);continue}
   const punto=v.clone().project(q.camera)
   const marca=marcas[i]
   if(marca.vw!==innerWidth||marca.vh!==innerHeight){
    marca.vw=innerWidth;marca.vh=innerHeight
    marca.w=el.offsetWidth;marca.h=el.offsetHeight
    marca.top=Math.max(...Array.from(document.querySelectorAll('#hud .top>*'),e=>e.getBoundingClientRect().bottom))
    marca.lado=0
   }
   // Reservar la mira y el tablero. Mantener el lado elegido mientras la
   // cifra sube para que no vuelva a saltar cuando se mueve el puntero.
   const {w,h}=marca
   const x=clamp((1+punto.x)*.5*innerWidth,w*.5+6,innerWidth-w*.5-6)
   const limite=Math.min(marca.top+7+h*.5,innerHeight*.52)
   const origen=clamp((1-punto.y)*.5*innerHeight-t*26-h*.25,limite,innerHeight*.86)
   let y=origen
   for(const lado of [marca.lado,0,-1,1,-2,2,-3,3,-4,4]){
    const centro=origen+lado*(h+12)
    if(centro<limite||centro>innerHeight-h*.5-6)continue
    if(zonas.some(z=>Math.abs(z.x-x)<(z.w+w)*.5+4&&Math.abs(z.y-centro)<(z.h+h)*.5+4))continue
    y=centro;marca.lado=lado;break
   }
   zonas.push({x,y,w,h})
   el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
   el.style.opacity=clamp((1.5-t)*2.6,0,1)
  }
 }
 return {ticket,update,reset,instruccion,encuadre}
}
