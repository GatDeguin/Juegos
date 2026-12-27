// Sólo avanza con observaciones nuevas de la mano. Un cuadro congelado,
// una pinza o el gesto de soltar el dardo no pueden elegir una opción.
export function handMenu(marker) {
 let last, x, y, latch, target, held=0
 function reset() {
  last=target=latch=null
  held=0
  marker.hidden=true
 }
 function update(w,layer) {
  const point=w?.lm?.[8], now=w?.G.T
  if(!layer||document.hidden||!w?.seen||!point||w.G.st!=='open'||now<w.G.cool||!Number.isFinite(now))return reset()
  if(last!=null&&now===last)return
  if(last!=null&&(now-last>.24||now<last))reset()
  const dt=last==null?0:Math.min(.125,now-last)
  last=now
  const project=(v,n)=>Math.min(n-2,Math.max(1,(v-.16)/.68*n))
  const u=project(1-point[0],innerWidth),v=project(point[1],innerHeight)
  const a=1-Math.exp(-dt*22)
  x=dt?x+(u-x)*a:u
  y=dt?y+(v-y)*a:v
  const root=document.getElementById(layer)
  if(!root?.classList.contains('on'))return reset()
  // No dar permisos, guardar fotos ni activar botones de un panel de fondo.
  let item=document.elementFromPoint(x,y)?.closest('button,input[type=range]')
  if(!root.contains(item)||item?.disabled||(layer==='hud'&&item?.id!=='bpau'))item=null
  const box=root.querySelector('.centro')
  if(box&&box.scrollHeight>box.clientHeight){
   const edge=y<innerHeight*.055?-1:y>innerHeight*.945?1:0
   if(edge){
    const old=box.scrollTop
    box.scrollTop+=edge*dt*340
    if(box.scrollTop!==old)item=null
   }
  }
  if(latch&&Math.hypot(latch.x-x,latch.y-y)>32)latch=null
  if(item!==target||latch){held=0;target=item}
  else if(item)held+=dt
  const delay=item?.matches('[data-a=salir],[data-a=reiniciar],#soff,#camno')?2:1.05
  marker.hidden=layer==='hud'&&!item
  marker.style.transform='translate3d('+x+'px,'+y+'px,0)'
  marker.style.setProperty('--wait',Math.min(360,held*360/delay)+'deg')
  if(held<delay||!item)return
  held=0
  latch={x,y}
  if(item.type==='range'){
   const r=item.getBoundingClientRect()
   item.value=+item.min+(+item.max-Number(item.min))*Math.min(1,Math.max(0,(x-r.left-8)/(r.width-16)))
   item.dispatchEvent(new Event('input',{bubbles:true}))
  }else item.click()
 }
 return {update,reset}
}
