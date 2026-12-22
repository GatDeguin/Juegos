// Run without WebGL. All velocities and distances are in SI units.
import assert from 'node:assert/strict'
import {create,contact} from '../src/brava/surf.mjs'
import {cell,columns,rows,left,stepTime,waterField} from '../src/brava/waterfield.mjs'
import {pressureHistory,swell,trains} from '../src/brava/swell.mjs'
import {fingerTrail} from '../src/brava/break.mjs'
import {wipeout} from '../src/brava/wipeout.mjs'
import {run} from './brava-cases.mjs'

for(const {kx,kd,w,steep} of trains){
 const k=Math.hypot(kx,kd)
 assert.ok(Math.abs(w*w-9.81*k*Math.tanh(1.85*k))<1e-9)
 assert.ok(steep<.12)
}
assert.ok(Math.abs(swell(0,0,0))<.01)

function read(field){
 let energy=0,radius=0,volume=0,foam=0,peak=0,load=0
 for(let k=0;k<columns*rows;k++){
   const x=left+(k%columns)*cell,d=field.origin+Math.floor(k/columns)*cell
   const h=field.height[k]
   energy+=h*h;volume+=h*cell*cell;foam+=field.air[k]*cell*cell
   load+=field.pressure[k]
   peak=Math.max(peak,Math.abs(h))
   radius+=h*h*Math.hypot(x+3.25,d)
 }
 return {energy,volume,foam,peak,radius:radius/(energy||1),load}
}
// A single body impact in otherwise still water. Test displacement
// before the wave reaches the absorbing boundary and decay afterwards.
const isolated=waterField(),samples=[]
let events=[]
for(let i=1;i<=120;i++){
 const s={...create(),air:1,d:0,tick:2*i,impact:i===1?.5:0,age:.53,entryX:-3.25,entryD:0,entrySpeed:4}
 events=pressureHistory(events,s)
 isolated.update({pulses:events})
 const m=read(isolated)
 if(i<=29)assert.ok(Math.abs(m.volume)<1e-6,'La perturbación crea volumen neto')
 samples[i]=m
}
const propagation=(samples[28].radius-samples[12].radius)/(16*stepTime)
assert.ok(Math.abs(propagation-Math.sqrt(9.81*.47))<.09)
assert.ok(samples[120].energy<samples[8].energy*.001)
assert.ok(samples[120].foam<samples[8].foam*.05)
console.log('Impulso aislado', {propagation,foamStart:samples[8].foam,foamEnd:samples[120].foam})

const states=run('grab')
const live=waterField(),seek=waterField()
function sameFrame(s){
 const a=new Uint8Array(columns*rows*4),b=a.slice()
 live.pack(a)
 seek.update(s)
 seek.pack(b)
 assert.ok(a.every((v,i)=>v===b[i]),'El agua cambió al buscar el instante '+s.tick)
}
let contacts=0,turns=0,peak=0
for(const s of states){
 live.update(s)
 if(s.tick%2)continue
 if(s.tick%120===0||s.splash===1)sameFrame(s)
 if(s.air>.16){
   assert.equal(read(live).load,0,'La tabla sigue empujando agua en vuelo')
   contacts++
 }
 if(s.splash===1){
   assert.ok(s.slam.descent>4.9&&read(live).load>1)
   turns++
 }
 peak=Math.max(peak,read(live).peak)
}
assert.ok(contacts>60&&turns===3&&peak<.36)
const touch=states.find(s=>s.touch&&s.streak>30)
const released=states.find(s=>s.tick>touch.tick&&!s.touch)
const tail=fingerTrail(released,contact(released),.42)
assert.ok(tail&&tail.strength>.25,'El roce desaparece al retirar la mano')
const later=states[released.tick+26]
assert.equal(fingerTrail(later,contact(later),.42),null)
// The breaker keeps driving the field even with the board out of the water.
const breaker=waterField()
const test={...states[540],air:1}
breaker.update({pulses:pressureHistory([],test)})
assert.ok(read(breaker).load>0&&read(breaker).foam>.08)
const film=wipeout(run('depie'))
const start=film.find(s=>s.origin)
for(const s of film){
 live.update(s)
 if(!s.origin)continue
 assert.equal(s.entryD,start.entryD)
 assert.equal(s.entryX,start.entryX)
 if(s.tick%24===0)sameFrame(s)
}
sameFrame(film.at(-1))
assert.ok(read(live).peak<.36)
console.log('Tres recepciones, vuelo, espuma de los dedos, cresta y caída OK',{contacts,peak})
