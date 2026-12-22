import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {blocks} from '../src/desnivel/race.mjs'
const path=process.env.DESNIVEL_QA||'qa/desnivel/rsi/'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const retry=process.argv.includes('--retry')
const reverse=process.argv.includes('--reverse')
const file=path+(reverse?'rendimiento-BA':'rendimiento')+'.json'
const metrics=retry?JSON.parse(fs.readFileSync(file,'utf8')):[]
try{
 for(const web of (process.argv.includes('--camara')?[true]:[false,true]))for(let pass=1;pass<=3;pass++)for(const version of (reverse?['B','A']:['A','B'])){
  if(retry&&metrics.some(m=>m.web===web&&m.pass===pass&&m.version===version&&m.s>=791&&!m.falls&&m.frames.n))continue
  const p=await b.newPage({viewport:{width:1280,height:720}})
  await p.context().setOffline(true)
  p.on('pageerror',console.error)
  await p.goto(pathToFileURL(version==='A'?(process.env.DESNIVEL_BASE||path+'00-base/Desnivel-Offline.html'):'Desnivel-Offline.html').href+'#qa')
  if(web){
   await p.evaluate(async src=>{
     const img=new Image();img.src=src;await img.decode()
     navigator.mediaDevices.getUserMedia=async()=>{
       const c=document.createElement('canvas');c.width=640;c.height=480
       const ctx=c.getContext('2d')
       setInterval(()=>{
         ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,640,480)
         ctx.drawImage(img,img.width/4,0,img.width/4,img.height,217,6,206,464)
       },42)
       return c.captureStream(24)
     }
   },'data:image/webp;base64,'+fs.readFileSync('src/desnivel/poses.webp').toString('base64'))
   await p.click('#cam');await p.click('#start');await p.click('#continue');await p.click('#go')
  }else{await p.click('#keyboard');await p.click('#start')}
  await p.waitForTimeout(1300)
  await p.waitForFunction(()=>['ride','pause','error'].includes(__dh.page))
  if(await p.isVisible('#resume'))await p.click('#resume')
  if(await p.isVisible('#activate')){
    const report=await p.evaluate(()=>[__dh.page,document.querySelector('[role=alert]')?.textContent])
    if(report[0]==='error')throw Error('No se completó la preparación '+report.join(' '))
  }
  await p.waitForFunction(()=>__dh.page==='ride')
  await p.keyboard.down('w')
  const stats=await p.evaluate(async blocks=>{
    const canvas=document.querySelector('#world'),gl=canvas.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info')
    const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'N/D'
    const frames=[],consume=[],inference=[]
    let lastPose=-1
    __dh.simulate(r=>{
      const next=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20)
      return {turn:Math.max(-1,Math.min(1,((next?(next[1]<0?1:-1)*1.9:0)-r.x)*.66)),go:1,brake:0,jump:false}
    },695)
    const cam=__dh.camera
    if(cam){
      const pose=cam.pose,take=pose.take.bind(pose)
      pose.take=now=>{
        if(__dh.r.s>=696&&pose.observed&&lastPose!==pose.at){
          consume.push(performance.now()-pose.at);lastPose=pose.at
        }
        return take(now)
      }
      cam.worker.addEventListener('message',e=>{if(__dh.r.s>=696&&e.data.time)inference.push(performance.now()-e.data.time)})
    }
    let last=0,switched=false,pressed=false
    const key=(k,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:k}))
    await new Promise(resolve=>{
      function tick(now){
        const r=__dh.r
        if(r.s>=696&&last)frames.push(now-last)
        last=now
        if(r.s>731&&!pressed){pressed=true;key(' ',true);key(' ',false)}
        if(r.s>745&&!switched){switched=true;key('c',true);key('c',false)}
        if(r.s>=791||r.reset||__dh.page!=='ride')resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    const measure=a=>{
      a.sort((x,y)=>x-y)
      const q=t=>a.length?+a[Math.floor(a.length*t)].toFixed(2):null
      return {n:a.length,p50:q(.5),p95:q(.95)}
    }
    return {gpu,canvas:[canvas.width,canvas.height],s:__dh.r.s,falls:__dh.r.falls,
      frames:measure(frames),durationMs:frames.reduce((a,b)=>a+b,0),slow:frames.filter(v=>v>33.3).length,arrivalToInput:measure(consume),videoToWorkerResult:measure(inference)}
  },blocks)
  metrics.push({version,pass,web,retry,browser:b.version(),...stats})
  fs.writeFileSync(file,JSON.stringify(metrics,null,2))
  console.log(version,pass,web,stats.frames,stats.s.toFixed(1),stats.arrivalToInput.p50)
  await p.close()
 }
}finally{await b.close()}
