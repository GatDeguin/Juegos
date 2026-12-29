import assert from 'node:assert/strict'
import {RitmoCorporal} from '../src/vision/ritmo.mjs'

// La serie no le dice al sensor qué mano viene. Incluso al cruzarse los
// guantes, las señales nacen en 15 (izquierda) y 16 (derecha).
function sample(t,a=0,b=0,rise=0,head=rise,cropped=false){
 const p=Array.from({length:33},()=>({x:.5,y:.4,z:0,visibility:.97}))
 p[0].y=.21-head
 for(const [i,tap] of [a,b].entries()){
  const sign=i?1:-1
  p[11+i].x=.5+sign*.095;p[11+i].y=.41-rise
  p[13+i].x=.5+sign*.105;p[13+i].y=.56-rise-.085*tap
  p[15+i].x=.5+sign*(.085-.071*tap);p[15+i].y=.39-.061*tap-rise;p[15+i].z=-.08-.09*tap
  p[23+i].y=.69-rise;p[27+i].y=.94-rise
  if(cropped)p[23+i].visibility=p[27+i].visibility=0
 }
 return {points:p,last:t,fresh:now=>now-t<230,
  base:{sx:.5,span:.312},body:{chest:[0,1.44,0]},
  arms:[a,b].map(f=>({fist:[.1,1.24,.29+.228*f]}))}
}
let n=0
for(const mode of ['soga','perita'])for(const fps of [15,24,30,48,60])for(const crop of [true,false]){
 const sensor=new RitmoCorporal(mode)
 const events=[]
 let t=0
 const give=(...v)=>{
  const box=sample(t,...v),result=sensor.sample(box,t+35)
  if(result.event)events.push(result.event.key)
  assert.ok(!sensor.sample(box,t+49).event)
  t+=1000/fps
 }
 for(let i=0;i<fps;i++)give(0,0,0,0,crop)
 assert.equal(sensor.progress,1)
 for(let i=0;i<fps;i++)give(0,0,0,.083*Math.sin(i/fps*12),crop)
 assert.deepEqual(events,[])
 for(let j=0;j<6;j++){
  const duration=j<2?1:.52,hz=duration*fps
  for(let i=0;i<hz;i++){
   const f=i/hz<.12?0:i/hz>.54?0:Math.sin((i/hz-.12)/.42*Math.PI)
   const rise=mode==='soga'?f*.048:0
   give(mode==='perita'&&j%3!==1?f:0,mode==='perita'&&j%3===1?f:0,rise,rise,crop)
  }
 }
 assert.equal(events.join(''),mode==='soga'?'SSSSSS':'LRLLRL')
 assert.ok(!sensor.sample(sample(t),t+400).valid)
 t+=400
 for(let j=0;j<fps*2;j++)give(1,0,.048,.048,crop)
 assert.equal(events.length,6)
 n+=events.length
}
console.log(n,'acciones en dos encuadres, de 15 a 60 Hz. Sin puntos por cabeceo, muestras repetidas, pérdida ni pose sostenida.')
