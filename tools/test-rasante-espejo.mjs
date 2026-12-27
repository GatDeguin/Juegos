import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {start,step,frame,envelope,floor,grade,impactPose,impactTicks,mirrorStart,mirrorEnd} from '../src/rasante/flight.mjs'
import {controls,run} from './rasante-flight.mjs'

const clean=run('ice')
assert.ok(clean.f.done&&!clean.f.crashes)
const at=s=>clean.frames.find(f=>f.s>=s)
const f=start('ice')
while(!f.hit&&!f.done)step(f,f.s<mirrorStart?controls(f.s):{dive:1})
assert.equal(f.arc,'Arco')
assert.equal(f.speed,0)
const ice=f.hit.ice
assert.ok(ice.s>=mirrorStart&&ice.s<=mirrorEnd)
assert.equal(ice.y,floor(ice.s,ice.x))
const stopped=[]
for(let i=0;i<impactTicks;i++){
 const sample=frame(f)
 stopped.push(sample)
 for(const [x,y,s,r] of envelope(impactPose(sample).body))
  assert.ok(y>=floor(s,x)+r*Math.hypot(1,grade(s))-1e-7,'El traje atravesó el hielo')
 step(f,{})
}
assert.equal(f.penalty,2)
assert.equal(f.crashes,1)
assert.equal(f.s,f.checkpoint)
const wall=start('ice')
while(!wall.hit&&!wall.done)step(wall,{turn:-1})
assert.ok(wall.reset&&!wall.hit.ice)
console.log('Espejo · paso libre, pared, picada al hielo, postura y recuperación +2 s')

const file=process.argv[2]
if(!file||file==='--sim')process.exit()
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:768,height:432}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-480))})
 await page.goto(pathToFileURL(file).href+'?qa=1')
 await page.evaluate(async()=>{__flight.act('ice');await __flight.prepare(false);__flight.act('home')})
 const cases=[at(1838),at(mirrorStart),at(1915),at(mirrorEnd),at(2047),at(2051),frame(wall),
  stopped[18],stopped[60],frame(f),stopped[18]]
 for(const [mode,quality] of [['chase','high'],['pov','lite']]){
  const result=await page.evaluate(({cases,mode,quality})=>{
   const {view}=__flight.current,scene=view.cam.parent
   view.resize(quality)
   const mirror=scene.getObjectByName('RS-Espejo'),cloud=scene.getObjectByName('RS-Escarcha')
   const checks=cases.map(sample=>{
    __flight.show(sample,mode)
    const point=cloud.visible?cloud.position.toArray():null
    return {point,age:point?cloud.material.uniforms.age.value:null,gl:view.engine.getContext().getError()}
   })
   const edges=[-1,1].map(side=>mirror.localToWorld(mirror.position.clone().set(0,side*mirror.geometry.parameters.height*.5,0)).toArray())
   return {checks,edges}
  },{cases,mode,quality})
  for(const [i,[x,y,z]] of result.edges.entries()){
   assert.ok(Math.abs(-z-[mirrorStart,mirrorEnd][i])<.001)
   assert.ok(Math.abs(floor(-z,x)-y)<.001)
  }
  assert.deepEqual(result.checks.filter(c=>c.point).map(c=>c.point),[[ice.x,ice.y,-ice.s],[ice.x,ice.y,-ice.s]])
  assert.deepEqual(result.checks.at(-1),result.checks[7])
  assert.ok(result.checks.every(c=>!c.gl))
  assert.deepEqual(errors,[])
  console.log('Chrome ·',mode,quality,'· extremos del espejo, escarcha y repetición')
 }
}finally{await browser.close()}
