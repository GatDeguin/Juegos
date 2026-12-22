// Sample a fixed trajectory independently of the time spent rendering it.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {run,controls} from './rasante-flight.mjs'
import {ghosts,atTime} from '../src/rasante/ghost.mjs'
const frames=run().frames.filter((_,i)=>i%8===0)
const continuous=process.argv.includes('--continuous')
const duel=process.argv.includes('--ghost')
if(duel){
 const {f,frames:track}=run('ice',false,(s,o)=>({...controls(s,o),dive:+(s>1375&&s<1495)}))
 const book=ghosts(null)
 if(!book.save(f,track))throw Error('El vuelo rival no fue limpio')
 for(const a of frames)a.ghost=atTime(book.get('ice'),a.t)
}
const channel=process.env.CHANNEL||'chrome'
const b=await chromium.launch({channel})
try{
 const page=await b.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>console.error(e))
 await page.addInitScript(src=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const im=new Image();im.src=src;await im.decode()
   const c=document.createElement('canvas');c.width=640;c.height=360
   const g=c.getContext('2d');g.setTransform(-1,0,0,1,640,0)
   const feed=c.captureStream(30)
   const timer=setInterval(()=>{
    if(!feed.active)clearInterval(timer)
    else g.drawImage(im,0,0)
   },33)
   return feed
  }
 },'data:image/jpeg;base64,'+fs.readFileSync('tools/rasante-pose/neutral.jpg','base64'))
 await page.goto(pathToFileURL(process.env.RASANTE_BUILD||'Rasante-Offline.html').href+'?qa=1')
 const info=await page.evaluate(async frames=>{
  window.route=frames
  __flight.act('ice');await __flight.prepare(false);__flight.act('home')
  const {view}=__flight.current
  view.resize('high')
  const gl=view.engine.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
  const hide=document.createElement('style');hide.textContent='main,aside,#ui{display:none!important} #world{filter:none!important;opacity:1!important;visibility:visible!important}'
  document.head.append(hide)
  return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',resolution:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
 },frames)
 info.browser=b.version()
 console.log(info)
 const rows=[]
 const passes=continuous?1:process.argv.includes('--pair')?2:6
 for(let i=0;i<passes;i++){
  const tracking=continuous||!!(i%2)
  if(tracking){
   await page.evaluate(()=>__flight.prepare(true))
   await page.waitForFunction(()=>__flight.current.pose.stage===1,null,{timeout:26000})
  }else await page.evaluate(()=>__flight.act('home'))
  const measures=await page.evaluate(async continuous=>{
   const {view,pose}=__flight.current
   const list=[]
   let prev,stamp
   const length=route.length*(continuous?6:1)
   for(let j=-75;j<=length;j++){
    const now=await new Promise(requestAnimationFrame)
    if(j>0)list.at(-1).delta=now-prev
    if(j===length)break
    prev=now
    const f=route[j<0?3*(j+75):j%route.length]
    const sample=pose.time
    view.render(f,f.s>1656&&f.s<1815?'pov':'chase',false,0,{ghost:f.ghost})
    if(j>=0)list.push({s:Math.round(f.s),age:Number.isFinite(sample)?performance.now()-sample:null,lat:stamp!==sample&&Number.isFinite(sample)?performance.now()-sample:null})
    stamp=sample
   }
   return list
  },continuous)
  if(tracking&&!measures.some(v=>v.lat!=null))throw Error('Faltan lecturas de la webcam')
  if(tracking){
   let elapsed=0,max=0,count=0
   for(const frame of measures){
    if(frame.lat!=null){elapsed=0;count++}
    elapsed+=frame.delta;max=Math.max(elapsed,max)
   }
   const time=measures.reduce((sum,m)=>sum+m.delta,0)
   console.log('Lecturas por segundo',+(count*1000/time).toFixed(1),'Intervalo máximo en ms',+max.toFixed(1))
  }
  rows.push({tracking,measures})
  console.log(i+1,tracking?'pose':'solo',stats(measures))
 }
 for(const tracking of [false,true]){
  const list=rows.filter(r=>r.tracking===tracking).flatMap(r=>r.measures)
  if(!list.length)continue
  console.log(tracking?'Con pose':'Sin pose',stats(list))
  for(const [a,b] of [[1600,1720],[1800,2010],[2010,2141]])console.log(a,b,stats(list.filter(f=>f.s>=a&&f.s<b)))
 }
 fs.mkdirSync('qa/rasante',{recursive:true})
 fs.writeFileSync(process.env.RASANTE_BENCH_OUT||'qa/rasante/'+channel+(duel?'-ghost':'')+'.json',JSON.stringify({info,rows,duel}))
}finally{await b.close()}
function stats(list){
 const vals=list.map(a=>a.delta).sort((a,b)=>a-b)
 const lag=list.map(a=>a.lat).filter(n=>n!=null).sort((a,b)=>a-b)
 const q=(v,p)=>v.length?+(v[Math.ceil(p*v.length)-1]).toFixed(1):null
 return {fps:+(vals.length*1000/vals.reduce((a,b)=>a+b)).toFixed(1),p50:q(vals,.5),p95:q(vals,.95),p99:q(vals,.99),lat50:q(lag,.5),lat95:q(lag,.95),n:lag.length}
}
