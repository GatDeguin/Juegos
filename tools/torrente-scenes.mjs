import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const [game,dir,job='both']=process.argv.slice(2)
mkdirSync(dir,{recursive:true})
const errors=[]
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('WARNING:')){errors.push(m.text().slice(0,1100));console.log(errors.at(-1))}})
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await p.addInitScript(()=>{
   window.requestAnimationFrame=fn=>{window.cb=fn;return 1}
   window.ms=0
   window.tick=(dt=1000/60)=>window.cb(window.ms+=dt)
 })
 await p.goto(pathToFileURL(game).href+'#qa')
 const snap=async name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
 await p.evaluate(async()=>await document.fonts.ready)
 await snap('inicio')
 await p.evaluate(()=>document.querySelector('#keys').click())
 await p.waitForFunction(()=>torrente.mode==='start',null,{polling:100,timeout:60000})
 await p.evaluate(()=>{
   for(let i=0;i<35&&torrente.mode==='start';i++)tick(100)
   if(torrente.mode!=='ride')throw Error('load')
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
   tick(2)
 })
 if(job!=='film'){
  for(const [name,s,n] of [['remada',26,12],['orilla',55,25],['gruta',526,22],['ventana',581,25],['lago',982,24],['hielo',1378,18],['aire',2126,54],['golpe',2126,78],['austral',2256,16]]){
   await p.evaluate(([s,n])=>{torrente.seek(s);for(let i=0;i<n;i++)tick()},[s,n])
   await snap(name)
  }
 }
 if(job!=='still'){
  await p.setViewportSize({width:960,height:540})
  const ff=process.env.LOCALAPPDATA+'/ms-playwright/ffmpeg-1011/ffmpeg-win64.exe'
  for(const [name,s] of [['rio',12],['cueva',519],['salto',2106]]){
   const proc=spawn(ff,['-loglevel','error','-f','image2pipe','-r','24','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libvpx','-deadline','realtime','-cpu-used','5','-b:v','4400k','-g','24','-y',dir+'/'+name+'.webm'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
   const ended=once(proc,'close')
   proc.stdin.on('error',e=>errors.push(e.message))
   await p.evaluate(s=>torrente.seek(s),s)
   for(let i=0;i<96;i++){
    // Render at 48 Hz and sample every other frame. Ticking at 24 Hz
    // triggered the game's automatic resolution reduction during capture.
    const frame=await p.evaluate(()=>{
     tick(1000/48);tick(1000/48)
     const screen=document.querySelector('#world')
     if(screen.width!==960||screen.height!==540)throw Error('Unexpected video resolution')
     return screen.toDataURL('image/jpeg',.94).split(',')[1]
    })
    if(!proc.stdin.write(Buffer.from(frame,'base64'))){if(proc.stdin.destroyed)break;await once(proc.stdin,'drain')}
   }
   proc.stdin.end()
   const [status]=await ended;assert.equal(status,0)
   console.log(name,await p.evaluate(()=>[torrente.state.s,torrente.state.t]))
  }
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
