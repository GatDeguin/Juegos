import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {followBall} from '../src/golf/camaras.mjs'
import {startTrace,traceFrame,MAX_TRACE} from '../src/golf/estela.mjs'
const V=(...a)=>new Vector3(...a)
const stats=[]
for(const len of [.1,.8,1.4,11]){
 const d={sim:{end:[0,.02,len]},addrBall:V(),putt:true,T:V(0,0,1),golfer:{F:V(1,0,0)},cam:{aspect:1.6},tPos:V(),tLook:V(),cuts:0,cut(){this.cuts++}}
 let travel=0,prev=null
 for(let i=0;i<=100;i++){
  followBall(d,V(0,.02,len*i/100),()=>0)
  if(prev)travel+=prev.distanceTo(d.tPos)
  prev=d.tPos.clone()
 }
 assert.equal(d.cuts,1)
 assert.ok(Math.abs(travel-Math.max(0,len-.96))<1e-6)
 stats.push({len,travel:+travel.toFixed(2)})
}
const samples=Array.from({length:900},(_,i)=>[i/120,i*.3,3,5,0,0,0,0,+(i<760)])
const a={hudOn:true,sim:{samples,events:[{type:'land',t:6.33}]},state:'flight'}
let total=0,old=0,bytes=0,n,opacity,offset
const line={update(cam,size,alpha,begin=0){n=size;opacity=alpha;offset=begin}}
startTrace(a,false)
for(let i=0;i<450;i++){
 a.playT=i/60
 traceFrame(a,line,null)
 const expected=samples.filter(s=>s[0]<=a.playT&&s[8]===1).length
 assert.equal(n,Math.min(expected,74))
 assert.equal(offset+n,expected)
 if(n>=2&&opacity>.001){bytes+=n*32;old+=2400*32}
 if(i&&opacity>0)assert.ok(opacity<=.32)
 total+=expected
}
assert.equal(opacity,0)
a.playT=.25
traceFrame(a,line)
assert.equal(a.traceN,31)
a.hudOn=false
traceFrame(a,line)
assert.equal(n,0)
a.hudOn=true
startTrace(a,true)
traceFrame(a,line)
assert.equal(n,0)
console.log({putts:stats,frames:450,samplesBefore:450*900,samplesAfter:samples.length,bytes,old,MAX_TRACE})

if(process.argv[2]){
 const {chromium}=await import('playwright')
 const {pathToFileURL}=await import('node:url')
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage({viewport:{width:800,height:450},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))})
  await p.goto(pathToFileURL(process.argv[2]).href+'?test&q=low',{timeout:180000})
  await p.waitForFunction(()=>window.GOLF?.ready,null,{timeout:180000})
  const first=await p.evaluate(()=>{
   const game=GOLF
   const scene=game.view('tee',{camMode:'third'})
   const feet=game.plus.st.api.golfer.footShadows
   const shot=game.shot(.99)
   return {scene,shot,separate:feet[0].material!==feet[1].material}
  })
  assert.ok(first.separate&&first.shot.carry>50)
  const trace=()=>p.evaluate(()=>{
   const {state}=GOLF.advance(.15)
   let line
   GOLF.scene.traverse(m=>{if(m.geometry?.attributes?.aT&&m.geometry.attributes.aSide)line=m})
   return {state,hud:GOLF.G.hudOn,trace:line?.visible,capacity:line?.geometry.attributes.aT.count/2,n:GOLF.G.traceN}
  })
  const before=await trace()
  await p.keyboard.press('h')
  const clean=await trace()
  await p.keyboard.press('h')
  const visible=await trace()
  console.log({first,before,clean,visible,errors})
  assert.equal(before.capacity,74)
  assert.ok(before.trace&&!clean.hud&&!clean.trace&&visible.hud&&visible.trace)
  const mid=await p.evaluate(()=>{GOLF.advance(2);return [GOLF.director._cutDone,GOLF.camera.fov,GOLF.G.traceN]})
  assert.ok(mid[0]&&Number.isFinite(mid[1])&&mid[2]>74)
  console.log({mid,end:await p.evaluate(()=>GOLF.advance(GOLF.G.sim.duration+2))})
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
