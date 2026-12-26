import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {newDive,update,goal,height,maxAir,rangeX,rangeY} from '../src/nacar/game.js'
import {steering} from '../src/nacar/tracking.js'

const still={x:0,y:0,fast:false}
const origin={x:.5,y:.5,size:.25}
assert.deepEqual(steering(origin,origin),still)
assert.equal(steering({x:.66,y:.5,size:.31},origin).fast,true)
for(const hz of [25,60,144]){
  for(const win of [true,false]){
    const g=newDive(),events=[]
    const advance=type=>events.push(type)
    for(let i=0;i<hz*120&&!g.result;i++){
      const p=g.objects.find(p=>p.kind!=='jelly'&&!p.done)
      const aim=win?{x:p.x/rangeX,y:height(p,g.time)/rangeY,fast:hz===144}:still
      update(g,1/hz,aim,advance)
    }
    assert.equal(g.result,win?'won':'lost')
    if(win){
      assert.equal(g.pearls,goal)
      assert.equal(g.zone,2)
      assert.ok(events.includes('air'))
      assert.ok(!events.includes('miss'))
    }else{
      assert.ok(events.includes('sting')&&events.includes('miss'))
      assert.ok(g.time<maxAir)
    }
  }
}
const out='qa/nacar/'
fs.mkdirSync(out,{recursive:true})
const file=process.argv.includes('--web')?'docs/Nacar.html':'Nacar.html'
const url=pathToFileURL(file).href+'?qa=1'
const errors=[]
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
async function browser(opts={}){
  const page=await b.newPage({viewport:{width:1280,height:720},offline:true,...opts})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('INFO: Created TensorFlow Lite'))errors.push(m.text().slice(0,255))})
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
  page.setDefaultTimeout(16000)
  return page
}
const shot=(p,name)=>p.screenshot({path:out+name+'.jpg',quality:92})
const waitState=(p,name)=>p.waitForFunction(s=>diveState().state===s,name)
try{
  // Feed a generated fixture through a MediaStream and the real local FaceLandmarker.
  const p=await browser()
  await p.addInitScript(src=>{
    window.tracks=[]
    window.pose={x:0,y:0,zoom:1}
    navigator.mediaDevices.getUserMedia=async opts=>{
      if(opts.audio!==false)throw Error('Unexpected mic')
      if(window.denied)throw new DOMException('No','NotAllowedError')
      const c=document.createElement('canvas'),ctx=c.getContext('2d')
      c.width=640;c.height=480
      const image=new Image()
      image.src=src
      await image.decode()
      function render(){
        ctx.fillStyle='black'
        ctx.fillRect(0,0,640,480)
        const {x,y,zoom,off}=window.pose
        if(!off)ctx.drawImage(image,315-105/zoom+x,66-78.75/zoom+y,210/zoom,157.5/zoom,0,0,640,480)
      }
      render()
      const stream=c.captureStream(30)
      tracks.push(stream)
      const id=setInterval(()=>stream.active?render():clearInterval(id),33)
      return stream
    }
  },'data:image/jpeg;base64,'+fs.readFileSync('tools/rasante-pose/neutral.jpg','base64'))
  await p.goto(url)
  assert.equal(await p.evaluate(()=>tracks.length),0)
  await p.click('#webcam')
  await p.waitForSelector('#preview.found')
  await shot(p,'calibracion')
  await waitState(p,'play')
  await p.evaluate(()=>Object.assign(pose,{x:24,y:13}))
  await p.waitForFunction(()=>diveState().game.x>2&&diveState().game.y>1)
  await p.evaluate(()=>Object.assign(pose,{x:-21,y:-14,zoom:1.29}))
  await p.waitForFunction(()=>diveState().game.x< -2&&diveState().game.y< -1&&diveState().control.fast)
  await p.evaluate(()=>pose.off=true)
  await waitState(p,'lostFace')
  await p.click('#actions .outline')
  await waitState(p,'play')
  assert.ok(await p.evaluate(()=>!tracks[0].active))
  await p.keyboard.press('Escape')
  await waitState(p,'pause')
  const t=await p.evaluate(()=>diveState().game.time)
  await p.waitForTimeout(300)
  assert.equal(await p.evaluate(()=>diveState().game.time),t)
  await p.click('#actions button:last-child')
  await p.evaluate(()=>window.denied=true)
  await p.click('#webcam')
  await waitState(p,'error')
  await shot(p,'permiso')
  await p.click('#actions .outline')
  await waitState(p,'play')
  await p.keyboard.down('ArrowRight')
  await p.waitForFunction(()=>diveState().game.x>1.8)
  await p.keyboard.up('ArrowRight')
  await p.mouse.move(175,470)
  await p.waitForFunction(()=>diveState().game.x< -1.8)
  if(!process.argv.includes('--quick')){
    await p.keyboard.press('Escape')
    await p.click('#actions button:last-child')
    await p.evaluate(()=>{
      window.denied=false
      Object.assign(pose,{x:0,y:0,zoom:1,off:false})
    })
    await p.click('#webcam')
    await waitState(p,'play')
    await p.evaluate(()=>{
      const samples=window.faceSamples=[]
      let last=0
      const track=()=>{
        const {state,tracking}=diveState()
        if(state!=='play')return
        if(tracking.frames!==last){
          if(last)samples.push([tracking.gap,tracking.age])
          last=tracking.frames
        }
        requestAnimationFrame(track)
      }
      track()
    })
    // Move the image in the camera feed, without injecting steering or changing simulation state.
    for(let i=0;i<20;i++){
      const {game,state}=await p.evaluate(()=>diveState())
      if(state==='end')break
      const target=game.objects.find(o=>o.kind==='pearl'&&!o.done)
      await p.evaluate(({x,y})=>Object.assign(pose,{x,y}),{x:target.x/rangeX*26,y:target.y/rangeY*14})
      await p.waitForFunction(z=>diveState().game.objects.some(o=>o.kind==='pearl'&&o.z===z&&o.done)||
        diveState().state==='end',target.z)
    }
    await waitState(p,'end')
    assert.equal(await p.evaluate(()=>diveState().game.result),'won')
    assert.ok(await p.evaluate(()=>tracks.every(stream=>!stream.active)))
    const tracking=await p.evaluate(()=>faceSamples)
    const stats=tracking.map(row=>row[1]).sort((a,b)=>a-b)
    const ms=tracking.reduce((sum,row)=>sum+row[0],0)
    const info={count:tracking.length,hz:1000*tracking.length/ms,p50:stats[Math.floor(.5*stats.length)],p95:stats[Math.floor(.95*stats.length)],p99:stats[Math.floor(.99*stats.length)]}
    fs.writeFileSync(out+'seguimiento.json',JSON.stringify({info,tracking},null,1))
    console.log('Inmersión completa por seguimiento facial OK',info)
  }
  await p.close()
  console.log('Webcam, seguimiento, pausa, permisos y controles manuales OK')
  const m=await browser({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  await m.goto(url)
  await m.tap('#manual')
  await waitState(m,'play')
  await m.touchscreen.tap(280,258)
  await m.waitForFunction(()=>diveState().game.x>1&&diveState().game.y>.9)
  await m.tap('#pause')
  await waitState(m,'pause')
  await m.close()
  if(!process.argv.includes('--quick')){
    const q=await browser()
    await q.goto(url)
    await q.click('#manual')
    await waitState(q,'play')
    await q.mouse.down()
    let collected=-1
    await q.evaluate(()=>{
      window.historyFrames=[]
      function frame(ts){if(diveState().state==='play'){historyFrames.push(ts);requestAnimationFrame(frame)}}
      requestAnimationFrame(frame)
    })
    for(let i=0;i<24;i++){
      const s=await q.evaluate(()=>diveState())
      if(s.state==='end')break
      const target=s.game.objects.find(p=>!p.done&&p.kind==='pearl')
      await q.mouse.move(1280*(.5+target.x/rangeX*.4),720*(.5-target.y/rangeY*.4))
      if(collected!==s.game.pearls){
        collected=s.game.pearls
        await q.waitForTimeout(840)
        await shot(q,'perla'+collected)
      }
      await q.waitForFunction(z=>diveState().state==='end'||diveState().game.objects.find(p=>p.z===z&&p.kind==='pearl').done,target.z)
    }
    await q.mouse.up()
    const stats=await q.evaluate(()=>({result:diveState().game.result,seconds:diveState().game.time,frames:historyFrames.length}))
    console.log('Recorrido con mouse',stats)
    assert.equal(stats.result,'won')
    await shot(q,'ganar')
    await q.click('#actions .primary')
    await waitState(q,'play')
    assert.equal(await q.evaluate(()=>diveState().game.pearls),0)
    await q.waitForFunction(()=>diveState().state==='end',null,{timeout:95000})
    assert.equal(await q.evaluate(()=>diveState().game.result),'lost')
    await shot(q,'perder')
    await q.close()
  }
  assert.deepEqual(errors,[])
  console.log(file,'OK')
}finally{
  if(errors.length)console.error(errors)
  await b.close()
}
