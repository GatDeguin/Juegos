import {rng} from './course.mjs'
const elements={
 cam:'<rect x="2" y="5.5" width="13" height="13" rx="2"/><path d="m15 10 7-4v12l-7-4z"/>',
 keyboard:'<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M8 15.4h8"/>',
 route:'<circle cx="5" cy="18.5" r="2.6"/><circle cx="19" cy="5.5" r="2.6"/><path d="M7.6 18.5h9a3.25 3.25 0 1 0 0-6.5H7.4a3.25 3.25 0 1 1 0-6.5h9"/>',
 fall:'<path d="M2 3h10c4 0 6 3 6 6v6M2 7h8c3 0 4 1 4 4v4M2 11h6c2 0 2 1 2 4M2 19q2-2 5 0t5 0 5 0 5 0"/>',
 gate:'<path d="M5 21V4m0 0c6-4 9 4 15 0v10c-6 4-9-4-15 0"/>',
 arrow:'<path d="M3 12h17m-7-7 7 7-7 7" stroke-width="2.5"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9q2 3 0 6m3-10q6 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.4 9a2.7 2.7 0 1 1 4.3 2.2q-1.7 1-1.7 2.3m0 3.3h.01"/>',
 settings:'<path d="M3 7h3m4 0h11M3 17h11m4 0h3"/><circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',
 full:'<path d="M9 4H4v5M15 4h5v5M4 15v5h5m11-5v5h-5"/>',
 exit:'<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
 clock:'<circle cx="12" cy="13.5" r="8"/><path d="M10 2h4m-2 0v3m6 2 2-2m-8 5v4l2 1"/>',
 pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
 touch:'<path d="M9 13V4a2 2 0 0 1 4 0v7-3l5 2q3 1 2 6l-1 5H9L3 13q0-3 3-1l3 3"/>'
}
export const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+elements[name]+'</svg>'
export function artwork(touch){
 if(touch){
  document.querySelector('#keyText').textContent='Jugar con pantalla táctil'
  document.querySelector('[data-icon=keyboard]').dataset.icon='touch'
 }
 document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
 drawTitle()
}
async function drawTitle(){
 const c=document.querySelector('#title'),ctx=c.getContext('2d')
 const font='italic 900 540px Barlow, Arial, sans-serif'
 try{await document.fonts.load(font)}catch{}
 ctx.font=font
 const m=ctx.measureText('TORRENTE'),r=rng(9082)
 ctx.save()
 const h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
 ctx.transform((c.width-50)/(m.actualBoundingBoxRight+m.actualBoundingBoxLeft),-.005,-.075,(c.height-33)/h,7,15)
 ctx.fillStyle='#fff'
 ctx.fillText('TORRENTE',m.actualBoundingBoxLeft,m.actualBoundingBoxAscent)
 ctx.restore()
 ctx.globalCompositeOperation='destination-out'
 // Screen-printed distress at two scales, with flecks clustered along dry streaks.
 for(let i=0;i<11200;i++){
  const x=r()*c.width,y=r()*c.height
  ctx.globalAlpha=r()*.73
  ctx.fillRect(x,y,r()*4+.7,r()*2.9+.7)
 }
 for(let i=0;i<355;i++){
  const x=r()*c.width,y=r()*c.height
  for(let j=0;j<14;j++){
   ctx.globalAlpha=r()*.94
   const d=r()**2*56
   ctx.fillRect(x+d,y+r()*11-d*.18,(r()**3)*12+1,1+r()**2*5)
  }
 }
}
