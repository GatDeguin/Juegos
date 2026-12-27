import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {ride,tick,footing,grade,stride,beats,center} from '../src/crecida/trayecto.js'
const before=process.argv.includes('--antes')
const root='qa/crecida/contraste',dir=root+'/'+(before?'A':'B')
fs.mkdirSync(dir,{recursive:true})
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const path='Riendas.html',files=[path,'docs/Riendas.html',...fs.readdirSync('src/crecida').filter(x=>/\.(js|css|html)$/.test(x)).map(x=>'src/crecida/'+x)]
const sign=()=>Object.fromEntries(files.map(x=>[x,hash(x)]))
const report={hash:sign(),air:{},frames:[],camera:{},screens:[]}
const save=()=>fs.writeFileSync(dir+'/medidas.json',JSON.stringify(report,null,2))
if(before&&!fs.existsSync(root+'/base.html'))fs.copyFileSync(path,root+'/base.html')
for(const [k,v] of [['paso',2.18],['trote',5.2],['galope',9.75]]){
  const step=stride(v)
  report.air[k]={length:step.length,hz:v/step.length,beats:beats(v)}
}
const b=await chromium.launch({channel:'chrome'})
try{
  const p=await b.newPage({offline:true,viewport:{width:1280,height:720},deviceScaleFactor:1})
  const errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,150))})
  await p.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{throw new Error('Sin cámara')}
    let seed=811
    Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const gl=WebGL2RenderingContext.prototype,locations=new WeakMap()
    const uniform=gl.getUniformLocation
    gl.getUniformLocation=function(program,key){const u=uniform.call(this,program,key);if(u)locations.set(u,key);return u}
    const matrix=gl.uniformMatrix4fv
    gl.uniformMatrix4fv=function(u,t,arr,...args){
      if(locations.get(u)==='viewMatrix')window.view=Array.from(arr)
      return matrix.call(this,u,t,arr,...args)
    }
    const raf=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=cb=>raf(t=>cb(window.freezeTime?0:t))
    window.freezeTime=true
  })
  await p.goto(pathToFileURL(path).href+'?qa')
  await p.waitForFunction(()=>window.rideState,{},{polling:100})
  await p.evaluate(()=>document.fonts.ready)
  report.browser=b.version()
  const stage=async(m,s,dir=false)=>p.evaluate(([m,s,d])=>inspectRide(m,s,d),[m,s,dir])
  const snap=async name=>{
    await p.waitForTimeout(180)
    await p.screenshot({path:dir+'/'+name+'.jpg',quality:95})
    report.screens.push(name)
  }
  const step=async(t,i={})=>p.evaluate(([i,t])=>advanceRide(i,t),[i,t])
  for(const [scene,m,start,dir,dt,inp] of [
    ['freno','rescate',89,false,4,{}],['paso','rescate',89,false,4.8,{slow:true}],
    ['puente','rescate',178,false,3.2,{slow:true}],['orilla','rescate',211,true,2.2,{slow:true}],
    ['monte','rescate',45,false,.7,{x:.87,fast:true}],['roca','botiquin',43,false,4,{}],
    ['arena','botiquin',233,false,1.2,{slow:true}],['ocaso','botiquin',476,false,.6,{fast:true}],
    ['entrega','botiquin',640,false,0,{}],['subida','rescate',384,false,0,{}]]){
    await stage(m,start,dir)
    if(scene==='ocaso')await p.evaluate(()=>rideState().g.clock=110)
    if(!dt){await step(.12);await step(1.1,{down:true});await step(scene==='entrega'?1.39:2.28)}
    else await step(dt,inp)
    await snap(scene)
  }
  for(const [name,v] of [['paso',2.18],['trote',5.2],['galope',9.75]]){
    await stage('rescate',46)
    const frames=await p.evaluate(async v=>{
      let g=rideState().g
      g.speed=v
      const out=[]
      for(let i=0;i<65;i++){
        g.pace=i/32
        advanceRide({},0)
        const a=window.view
        const y=-(a[4]*a[12]+a[5]*a[13]+a[6]*a[14])
        out.push({y,pitch:Math.asin(a[6]),roll:Math.atan2(a[4],a[5])})
        if(i%8===0)await new Promise(requestAnimationFrame)
      }
      return out
    },v)
    const y=frames.map(f=>f.y)
    report.camera[name]={mm:(Math.max(...y)-Math.min(...y))*1000,peaks:y.filter((v,i)=>i&&v>y[i-1]&&v>=y[i+1]).length,frames}
  }
  for(const m of ['rescate','botiquin']){
    await stage(m,44)
    const times=await p.evaluate(async()=>{
      let last,dt=[]
      window.freezeTime=false
      for(let i=0;i<152;i++){
        const now=await new Promise(requestAnimationFrame)
        if(i>30)dt.push(now-last)
        last=now
        advanceRide({fast:true,x:.8},1/60)
      }
      return dt
    })
    const sort=times.slice().sort((x,y)=>x-y)
    report.frames.push({m,p50:sort[60],p95:sort[114],max:sort.at(-1),times})
  }
  report.errors=errors;save()
  assert.deepEqual(errors,[]);assert.deepEqual(report.hash,sign())
  console.log(dir,report.air,report.frames.map(f=>[f.m,f.p50,f.p95,f.max]),Object.values(report.camera).map(c=>[c.mm,c.peaks]))
}finally{await b.close()}
