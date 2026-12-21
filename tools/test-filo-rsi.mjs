import * as T from 'three'
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const src=process.argv[2]||'src/filo'
const mod=f=>import(pathToFileURL(resolve(src,f+'.js')).href)
const {course,slideAmount,initial,simulate,dt,frameStep,bestTurn,rnd,routeLine:moduleRouteLine}=await mod('mountain')
const {powder}=await mod('powder')
const {Coach}=await mod('pose')
const idle={turn:0,tuck:0,brake:0,grab:false,jump:false,spin:0,assist:true,skid:0}
const checks={}
const test=(name,fn)=>{try{checks[name]=fn();console.log('OK',name,checks[name])}catch(e){console.error('FALLÓ',name,e.message);process.exitCode=1}}
test('01 Contacto, emisiones y estela discontinua',()=>{
 const fx=powder(new T.Scene()),c=course(0)
 // Flat reference at fixed speed. Invert the known vertical ballistic term to measure distinct source heights.
 const hist=Array.from({length:31},(_,i)=>({...initial(),t:i/30,d:i*.5,v:15,lean:.92,edge:1}))
 const now=hist.at(-1)
 c.y=d=>d*.1
 fx.update(c,now,hist,30,c.climate(15),720,false)
 const p=fx.snow.geometry.attributes.position
 const sample=new Set()
 for(let i=0;i<1740;i++){
  const t=(now.t*2.15+rnd(i))%1*.465
  if(t>.24)continue
  const height=p.getY(i)-.035-t*((1.9+8.6*rnd(i*11+17))-10.9*t)
  if(Math.abs(height-(1-t)*1.5)<.0001)sample.add(Math.round(1000*height))
 }
 let visible=0
 for(let i=0;i<9;i++){const f=hist[30-i];f.airTime=.41;f.air=1.25}
 fx.update(c,now,hist,30,c.climate(15),720,false)
 visible=fx.trail.geometry.drawRange.count
 assert.ok(visible>0&&sample.size>40,'índices previos al vuelo '+visible+', alturas verificadas '+sample.size)
 const indices=fx.trail.geometry.index.array.slice(0,visible)
 assert.ok(Math.min(...indices)>=9*4)
 return {visible,origins:sample.size}
})
test('03 Vuelo libre y labio',()=>{
 const c=course(2),s=initial()
 Object.assign(s,{d:155,v:20,next:1})
 const events=[],flight=[]
 for(let i=0;i<359;i++){
  simulate(c,s,{...idle,jump:i===0},dt,(msg,e)=>events.push(e))
  if(s.airTime)flight.push([s.d,c.y(s.d,s.x)+s.air])
  else if(flight.length)break
 }
 const accel=flight.slice(2).map((v,i)=>(v[1]-2*flight[i+1][1]+flight[i][1])/dt**2)
 const err=Math.max(...accel.map(v=>Math.abs(v+9.81)))
 const count=events.filter(e=>e==='jump').length
 const data={pulsos:count,error:+err.toFixed(4),m175:+flight.find(f=>f[0]>=175)?.[1]?.toFixed(2),duracion:+(flight.length*dt).toFixed(2)}
 assert.ok(count===1&&err<.005&&flight.length>65&&flight.length<350&&events.includes('land'),JSON.stringify(data))
 return data
})
const {rider}=await mod('rider')
test('04 Indy en ambas posturas',()=>{
 const model=rider(new T.Scene(),new T.Texture(),new T.Texture())
 let max=0,armLength=0
 for(const side of [-1,1])for(const lean of [-.55,0,.55]){
  model.pose({...initial(),airTime:.85,air:3,grip:1,lean},side)
  const {hand,arm,fore}=model.arms.find(o=>o.k===side)
  const finger=hand.localToWorld(new T.Vector3(0,.145,0))
  const edge=model.deck.localToWorld(new T.Vector3(side*.13,.036,0))
  max=Math.max(max,finger.distanceTo(edge))
  armLength=Math.max(armLength,arm.scale.y+fore.scale.y)
 }
 const data={errorCm:+(max*100).toFixed(2),brazoCm:+(armLength*100).toFixed(2)}
 assert.ok(max<.03&&armLength<.66,JSON.stringify(data))
 return data
})
test('06 Pose recuperada, ruido y saltos intencionales',()=>{
 const times=[]
 for(const seated of [false,true])for(const hz of [12,24,30,60]){
  const a=new Coach(seated),ms=1000/hz
  let t=10,jumps=0,jitter=0
  function feed(dx=0,dy=0){
   const pose=Array.from({length:33},()=>({x:.5,y:.37,z:0,v:1}))
   for(const [i,x,y] of [[11,.62,.25],[12,.38,.25],[23,.57,.51],[24,.43,.51],[25,.58,.74],[26,.42,.74]])Object.assign(pose[i],{x:x+dx,y:y+(i<13?dy:0)})
   if(seated)pose.length=17
   t+=ms;a.feed(pose,t)
   const u=a.read(t)
   if(u.jump)jumps++
   return u
  }
  function hold(n,x,y){for(let i=0;i<n;i++)feed(x,y)}
  hold(hz*2);hold(hz,.13);hold(hz,-.13);hold(hz)
  assert.equal(a.step,3)
  for(let i=0;i<hz;i++)jitter=Math.max(jitter,Math.abs(feed(.003*Math.sin(i)).turn))
  assert.ok(jitter<.03)
  const start=t
  while(feed(.13).turn<.5)assert.ok(t-start<200)
  times.push(Math.round(t-start));hold(hz)
  hold(hz,0,.156)
  t+=400
  assert.equal(a.read(t).brake,1)
  hold(hz)
  assert.equal(jumps,0,'salto al recuperar la pose a '+hz+' Hz')
  feed(0,.167);hold(hz)
  assert.equal(jumps,0,'salto por un cuadro espurio')
  hold(hz,0,.156);hold(hz)
  assert.equal(jumps,1,'salto real')
  assert.equal(a.read(t+1900).turn,0)
 }
 return times
})
test('Frecuencia de presentación y simulación',()=>{
 const trace=hz=>{
  const c=course(2),s=initial()
  for(let i=0;i<17*hz;i++)for(let j=0;j<120/hz;j++)
   simulate(c,s,{...idle,turn:i/hz<1?-.43:i/hz<2?.38:0,grab:true},dt,()=>{})
  return [s.d,s.x,s.score,s.won,s.airTime]
 }
 assert.deepEqual(trace(30),trace(120))
 assert.deepEqual(trace(60),trace(120))
 return trace(120)
})
test('08 Mapa y velocidad',()=>{
 const make=moduleRouteLine
 const c=course(0),fast=[],slow=[]
 for(let d=0;d<=c.length;d+=4){
  const s={d,x:Math.sin(d/20)*4}
  fast.push(s);slow.push(s)
  if(d<1000)slow.push(s,{d:d+1,x:s.x})
 }
 const one=make(c,fast),two=make(c,slow),empty=make(c)
 assert.deepEqual(one,two)
 assert.ok(one.some((v,i)=>Math.abs(v[0]-empty[i][0])>5))
 assert.ok(one.every(([x,y])=>x>490&&x<1000&&y>40&&y<510))
 return one.length
})

test('Control reservado · salida del hielo con cambio de canto',()=>{
 const c=course(0),s=initial(),events=[]
 Object.assign(s,{d:3092,x:1.2,v:17,next:c.features.findIndex(o=>o.d>=3092)})
 for(let i=0;i<840;i++){
  simulate(c,s,{...idle,turn:i<78?-.61:i<170?.45:0,brake:i>220&&i<283?.56:0,tuck:i>312?.34:0},dt,(_,e)=>events.push(e))
  assert.ok(Number.isFinite(s.v)&&Math.abs(s.x)<=c.half(s.d)+.1)
 }
 assert.ok(!events.includes('fall')&&s.d>3170)
 return {metros:Math.round(s.d),v:+s.v.toFixed(2)}
})
test('Pérdida parcial y control de baja confianza',()=>{
 const a=new Coach(false)
 const points=Array.from({length:33},()=>({x:.5,y:.3,z:0,v:1}))
 points[11].x=.64;points[12].x=.36;points[23].y=points[24].y=.58
 for(let t=2;t<2000;t+=40)a.feed(points,t)
 assert.equal(a.step,1)
 const last=a.last
 points[11].v=.38
 for(let i=0;i<12;i++)a.feed(points,last+40*(i+1))
 assert.equal(a.last,last)
 assert.equal(a.read(last+500).brake,1)
 return 'OK'
})

test('Giro progresivo en la entrada y salida del cajón',()=>{
 const c=course(2),s=initial()
 Object.assign(s,{v:26,d:48})
 let max=0,last=0,center=0
 while(s.d<80){
  for(let j=0;j<4;j++)simulate(c,s,idle,dt,()=>{})
  const a=slideAmount(c,s)*1.43*180/Math.PI
  max=Math.max(max,Math.abs(a-last))
  if(s.d>60&&s.d<65)center=Math.max(center,a)
  last=a
 }
 assert.ok(max<15&&center>75&&last===0,JSON.stringify({max,center,last}))
 return {max,center}
})
test('Reanudación tras una pausa del navegador',()=>{
 for(const hz of [20,24,30,60,90,120,144]){
  assert.ok(Math.abs(frameStep(1000/hz)*hz-1)<1e-8)
 }
 for(const delay of [60,120,300,950,2500])assert.equal(frameStep(delay),6*dt)
 assert.equal(frameStep(-1),0)
 return {limiteMs:frameStep(950)*1000}
})

test('Mejor curva selecciona un apoyo real en ambas posturas',()=>{
 const track=course(1)
 for(const direction of [-1,1]){
  const frames=Array.from({length:122},(_,i)=>{
   const f=initial()
   f.d=30+i*.61;f.v=18
   f.lean=direction*(i<33?-.89:i<47?.51:i<59?.94:0)
   f.edge=Math.abs(f.lean);f.ang=f.lean*.32
   if(i>76){
    f.lean=-direction;f.edge=1
    if(i<91)f.airTime=.34
    else f.rail=103
   }
   return Object.freeze(f)
  })
  Object.freeze(frames)
  const i=bestTurn(track,frames)
  assert.ok(i>=47&&i<59,'Se esperaba un giro con apoyo, se eligió '+i)
  assert.equal(bestTurn(track,frames),i)
  assert.equal(bestTurn(track,frames.slice(0,1)),0)
 }
 return 'Sin mutar la repetición ni elegir una maniobra en el aire o sobre metal'
})
