// Mensajes en la proyección de cada contacto. Los rebotes pueden tumbar
// dos figuras de distinta puntuación durante un único paso de Rapier.
export function boleteria(G,q,control){
 const panel=document.createElement('div')
 panel.id='tickets'
 panel.setAttribute('aria-live','polite')
 document.getElementById('hud').append(panel)
 const guia=document.getElementById('hhelp'),marcas=[]
 const tirar='Mantené el botón, apuntá y soltá mientras movés el mouse hacia arriba.'
 const ayuda={
   aros:tirar,canasta:tirar,dianas:tirar+' Cada figura suma. Estrella 50 · Pato 20 · Diana 10.',
   latas:tirar+' Tres pelotas por ronda.',
   martillo:'Subí el puntero y bajalo de golpe. Cuanto más rápido, más sube el disco.',
   patitos:'Apuntá con el mouse y hacé clic para disparar. Los patos de goma valen 25.',
   latigo:'Mové el mouse de un lado a otro y cambiá de dirección de golpe para hacer chasquear la punta.',
   topo:'Apuntá al topo y hacé clic para golpear. El dorado vale 30.'
 }
 let anterior
 function instruccion(puesto){
  const texto=control.source==='hand'?puesto.help:ayuda[puesto.id]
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
  const zonas=[]
  for(let i=marcas.length-1;i>=0;i--){
   const {v,ini,el}=marcas[i],t=q.t-ini
   if(t>1.52){el.remove();marcas.splice(i,1);continue}
   const punto=v.clone().project(q.camera)
   const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
   const x=clamp((1+punto.x)*.5*innerWidth,75,innerWidth-75)
   let y=clamp((1-punto.y)*.5*innerHeight-t*26,innerHeight*.23,innerHeight*.82)
   for(let j=0;j<zonas.length;j++)if(zonas.some(z=>Math.abs(z.x-x)<91&&Math.abs(z.y-y)<32))y-=35
   zonas.push({x,y})
   el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-75%)'
   el.style.opacity=clamp((1.5-t)*2.6,0,1)
  }
 }
 return {ticket,update,reset,instruccion}
}
