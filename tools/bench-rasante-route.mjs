import {chromium} from 'playwright'
import {run} from './rasante-flight.mjs'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
// Complement the pose benchmark with first visits to the expensive surfaces.
// Use an existing test folder (with base.html), or run with --candidate.
const dir=process.env.RASANTE_FRAMES||'qa/rasante/route/'
fs.mkdirSync(dir,{recursive:true})
const {frames}=run('valley')
const shots=[310,1050,1625,1880,3070,3860,4000].map(s=>{
 const start=frames.findIndex(f=>f.s>=s)
 return Array.from({length:151},(_,i)=>[frames[Math.min(frames.length-1,start+i*2)],s===4000?2+i/60:0])
})
const b=await chromium.launch({channel:'chrome'})
try {
 for(const [name,file] of [['A',dir+'base.html'],['B','Rasante-Offline.html']]){
  if(name==='A'&&(process.argv.includes('--candidate')||!fs.existsSync(file)))continue
  const errors=[]
  const page=await b.newPage({viewport:{width:1280,height:720}})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-350))})
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(file).href+'?qa=1')
  const result=await page.evaluate(async shots=>{
   __flight.act('valley')
   const start=performance.now()
   await __flight.prepare(false)
   __flight.act('home')
   const {view}=__flight.current
   view.resize('high')
   const out={load:Math.round(performance.now()-start)},slow=[]
   for(const scene of shots){
    let prev,ms=[]
    for(let i=-27;i<scene.length;i++){
     const time=await new Promise(requestAnimationFrame)
     if(i>0)ms.push(time-prev)
     prev=time
     const [f,q]=scene[Math.max(i,0)]
     view.render(f,'chase',false,q)
    }
    for(let j=0;j<ms.length;j++)if(ms[j]>32)slow.push([Math.round(scene[j][0].s),Math.round(ms[j])])
    const key=Math.floor(scene[0][0].s)
    ms.sort((a,b)=>a-b)
    out[key]={fps:+(1000*ms.length/ms.reduce((a,b)=>a+b)).toFixed(1),p95:+ms[142].toFixed(1),p99:+ms[148].toFixed(1)}
   }
   return {...out,slow}
  },shots)
  if(errors.length)throw Error(errors.join('\n'))
  console.log(name,result)
  fs.writeFileSync(dir+'route-'+name+'.json',JSON.stringify(result,null,2))
  await page.close()
 }
}finally{await b.close()}
