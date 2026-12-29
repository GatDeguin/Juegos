// Chrome + the actual offline Pose Landmarker. The input is a synthetic
// animation of Pulso's own boxer. No physical camera, data file or screenshots.
// node tools/test-pulso-video-gestos.mjs [--trace] [--slow] [--video]
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {Boxing} from '../src/vision/boxing.mjs'
import {shoulderAt} from '../src/vision/arm.mjs'
import * as physics from '../src/vision/ring.mjs'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'

const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  'return Yr')({...physics,HeavyBag})

// Construct the same calibrated rig for both offline landmark checks and
// live through-the-browser latency tests. Keep the WebGL scene in the page.
export async function preparePoseSource(page,slow=false){
  return page.evaluateHandle(slow=>{
    const {world,story}=storyTest
    story.options.pov=0
    storyTest.practice()
    const f=storyTest.fight
    f.resume();f.ready(160)
    world.draw(1/60,f,0)
    const rig=new f.constructor({...f.opts,mode:'practice',seed:716})
    rig.resume();rig.ready(600)
    const template=rig.duel.pose
    const {renderer:r,scene}=world
    const root=scene.children.find(x=>x.name.startsWith(slow?'Vega ·':'Rival'))
    const camera=world.camera.clone()
    camera.clearViewOffset()
    camera.fov=45;camera.aspect=4/3
    camera.position.set(0,1.2,slow?-1.68:3.14)
    camera.lookAt(0,1.1,slow?1.46:.1)
    camera.updateProjectionMatrix()
    const canvas=document.createElement('canvas')
    canvas.width=640;canvas.height=480
    const g=canvas.getContext('2d')
    const bg=scene.children.find(x=>x.isLight).color.clone().set(0xbab8b3)
    const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)
    const span=(i,from,duration,hold)=>smooth((i-from)/duration)-smooth((i-from-duration-hold)/duration)
    function frame(u,hand){
      const torso=slow?{head:[0,1.68,0],chest:[0,1.47,-.05],hip:[0,1,-.08]}:template
      const arms=[-1,1].map((side,i)=>{
        const q=i===hand?u:0
        const fist=[side*(.196-.118*q),1.57+.09*q,slow?.182+.44*q:.6-.44*q]
        if(!slow)return {...template.arms[i],fist}
        // Controlled two-link source. Vega's rig accepts an explicit
        // elbow, whereas the opponent places its elbow automatically.
        const shoulder=[side*.195,1.47,-.05]
        const axis=fist.map((x,j)=>x-shoulder[j]),d=Math.hypot(...axis)
        const line=axis.map(x=>x/d)
        const along=(.326**2-.391**2+d*d)/(2*d),h=Math.sqrt(.326**2-along**2)
        const pole=[side*.18,-1,-.06],dot=line.reduce((s,x,j)=>s+x*pole[j],0)
        const n=pole.map((x,j)=>x-dot*line[j])
        const elbow=shoulder.map((x,j)=>x+along*line[j]+h*n[j]/Math.hypot(...n))
        return {elbow,fist}
      })
      const model={...torso,yaw:0,arms}
      rig.ring={foe:slow?template:model,player:slow?model:template,hands:[{},{}]}
      story.stage.fighters(world,rig,!slow,0,true)
      const previous=scene.children.map(x=>x.visible),background=scene.background
      for(const x of scene.children)x.visible=x===root||!!x.isLight
      scene.background=bg
      r.render(scene,camera)
      g.drawImage(r.domElement,0,0,640,480)
      scene.children.forEach((x,i)=>x.visible=previous[i])
      scene.background=background
      return slow?model:null
    }
    return {frame,canvas,span}
  },slow)
}

export async function capture({slow=false,video=false}={}){
  const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:960,height:640},offline:true})
    await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('No camera')}})
    await page.goto(new URL('../Pulso.html#qa',import.meta.url).href)
    await page.waitForFunction(()=>window.storyTest&&window.pulso)
    const source=await preparePoseSource(page,slow)
    return await page.evaluate(async({slow,video,source})=>{
      const {frame,canvas,span}=source
      const src=document.getElementById('offline-worker').textContent
      const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
      const worker=new Worker(url)
      URL.revokeObjectURL(url)
      const call=data=>new Promise((resolve,reject)=>{
        worker.onerror=e=>reject(Error(e.message))
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data)
        worker.postMessage(data,data.image?[data.image]:[])
      })
      const player=document.createElement('video')
      const stream=video?canvas.captureStream(0):null
      if(video){
        player.muted=true;player.playsInline=true;player.srcObject=stream
        player.play()
      }
      try{
        const {delegate}=await call({role:'strike',pack:document.getElementById('offline-models').textContent})
        const rows=[]
        for(let j=0;j<(slow?104:73);j++){
          const hand=slow||j<46?0:1
          const q=slow?.86*span(j,18,32,11):hand?span(j,47,7,4):span(j,19,9,5)
          const model=frame(q,hand)
          if(video)await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('No synthetic video frame')),5000)
            player.requestVideoFrameCallback(()=>{clearTimeout(timer);resolve()})
            stream.getVideoTracks()[0].requestFrame()
          })
          const image=await createImageBitmap(video?player:canvas)
          const obs=await call({time:1000+j*1000/30,image})
          rows.push({j,i:slow?hand:1-hand,q,obs,model})
        }
        return {rows,delegate}
      }finally{
        worker.terminate()
        stream?.getTracks().forEach(t=>t.stop())
      }
    },{slow,video,source})
  }finally{await browser.close()}
}

function angle(s,e,w){
  if(!s||!e||!w)return null
  const a=s.map((x,i)=>x-e[i]),b=w.map((x,i)=>x-e[i])
  const cos=a.reduce((n,x,i)=>n+x*b[i],0)/Math.hypot(...a)/Math.hypot(...b)
  return Math.round(Math.acos(Math.min(1,Math.max(-1,cos)))*180/Math.PI)
}
const xyz=p=>p&&[p.x,p.y,p.z]
const bend=(p,i)=>p?.arms[i]?angle(shoulderAt(p,i?1:-1),p.arms[i].elbow,p.arms[i].fist):null

// Re-run the current source over identical observations, without rebuilding
// the HTML and without rounding detections before they reach Boxing.ingest.
export function analyze({rows,delegate},Estimator=Boxing){
  const box=new Estimator()
  const options={rival:0,seed:724,arm3d:1,impulse:1,respuesta:1,contacto:1}
  const bag=new Fight({...options,mode:'bag'})
  const ring=new Fight({...options,mode:'practice',duel:1,esquina:1,cuerpo:1,distancia:1})
  ring.resume();ring.ready(360);ring.open=350;ring.enemy.high=false
  const data=[],contacts=[]
  for(const {j,i,q,obs,model} of rows){
    box.ingest(obs,4/3,1)
    const sample=box.snapshot(obs.time)
    if(!sample)continue
    for(let k=0;k<2;k++){
      const before=ring.stats.thrown
      bag.step(0,sample);ring.step(0,sample)
      if(ring.stats.thrown!==before){
        const {side,zone,contact,technique}=ring.ring.notice
        contacts.push({j,side,zone,contact,technique})
      }
    }
    const w=obs.world
    const sensed=w&&angle(xyz(w[11+i]),xyz(w[13+i]),xyz(w[15+i]))
    const visibility=Math.min(...[13,14,15,16].map(n=>obs.pose?.[n]?.visibility??0))
    data.push({j,i,q:Math.round(100*q),visibility:+visibility.toFixed(3),source:bend(model,i),sensed,
      raw:bend(bag.ring.raw,i),bag:bend(bag.ring.player,i),ring:bend(ring.ring.player,i),
      z:sample[1]&(1<<i)?sample[16+6*i]:null})
  }
  const jumps=[]
  for(let k=1;k<data.length;k++){
    const a=data[k-1],b=data[k]
    if(a.i!==b.i||a.j!==b.j-1||Math.min(a.visibility,b.visibility)<.8)continue
    if([a.sensed,b.sensed,a.raw,b.raw].some(x=>!Number.isFinite(x)))continue
    const change=Math.abs(a.raw-b.raw),detector=Math.abs(a.sensed-b.sensed)
    if(detector<=12)jumps.push({change,detector,mm:Math.abs(a.z-b.z),a,b})
  }
  jumps.sort((a,b)=>b.change-a.change)
  return {data,jumps,summary:{delegate,frames:data.length,bag:bag.stats.landed,
    ring:ring.stats.landed,attempts:ring.stats.thrown,contacts,worst:jumps[0]}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const trace=process.argv.includes('--trace'),slow=process.argv.includes('--slow')
  const result=analyze(await capture({slow,video:process.argv.includes('--video')}))
  console.log(JSON.stringify(result.summary))
  assert.ok(result.data.length>=50&&result.jumps.length,'Calibración o detección insuficiente')
  if(trace)console.table(result.data)
  else{
    assert.ok(result.jumps[0].change<=45,'Salto de flexión con codos y muñecas visibles')
    if(slow){
      // This clip deliberately stops at 86% extension. An estimator
      // locking out at 170 degrees could otherwise pass the speed test.
      const seen=result.data.filter(r=>Number.isFinite(r.source)&&Number.isFinite(r.raw))
      const held=seen.filter(r=>r.q===86)
      const mae=rows=>rows.reduce((n,r)=>n+Math.abs(r.source-r.raw),0)/rows.length
      assert.ok(seen.length>=70&&held.length>=8,'Tramo sostenido insuficiente')
      assert.ok(mae(seen)<16&&mae(held)<19,'Flexión parcial confundida con extensión plena')
    }else{
      assert.equal(result.summary.bag,2)
      assert.equal(result.summary.attempts,2)
    }
  }
}
