import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {gates,length} from '../src/torrente/course.mjs'
const [file,dir,loops='3',profile='alto']=process.argv.slice(2)
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const results=[],errors=[]
try{
for(let idx=0;idx<Number(loops);idx++){
 const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,450))})
 await p.addInitScript(eco=>localStorage.setItem('torrente-eco',JSON.stringify(eco)),profile==='eco')
 await p.goto(pathToFileURL(file).href+'#qa')
 await p.click('#keys')
 await p.waitForFunction(()=>torrente.mode==='ride',null,{timeout:90000})
 await p.keyboard.down('Space')
 const result=await p.evaluate(({gates,length})=>new Promise(resolve=>{
  const meta=performance.getEntriesByType('navigation')[0]
  const ctx=document.querySelector('#world').getContext('webgl2')
  const ext=ctx.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown'
  let last=performance.now(),dir=0,frames=[],calls=0,q=1
  const load=last,mem=performance.memory?.usedJSHeapSize
  function control(){
   const now=performance.now(),f=torrente.state
   if(torrente.mode!=='ride'){
    resolve({gpu,userAgent:navigator.userAgent,load,dom:meta.domContentLoadedEventEnd,mem,peakEnd:performance.memory?.usedJSHeapSize,elapsed:now-load,passed:f.passed,hit:f.hit,t:f.t,q,calls,frames})
    return
   }
   frames.push([Math.round(f.s*10)/10,Math.round((now-last)*10)/10])
   calls=Math.max(calls,torrente.stats[0]);q=Math.min(q,torrente.stats[2])
   last=now
   const next=gates[f.next]||{s:length,u:0},prev=gates[f.next-1]||{s:0,u:0}
   const progress=Math.max(0,Math.min(1,(f.s-prev.s+f.speed*.17)/(next.s-prev.s)))
   const diff=prev.u+(next.u-prev.u)*progress-f.u-f.vel*.2
   const target=Math.abs(diff)>.24?Math.sign(diff):0
   if(dir!==target){
    if(dir)window.dispatchEvent(new KeyboardEvent('keyup',{code:dir>0?'ArrowRight':'ArrowLeft'}))
    if(target)window.dispatchEvent(new KeyboardEvent('keydown',{code:target>0?'ArrowRight':'ArrowLeft'}))
    dir=target
   }
   requestAnimationFrame(control)
  }
  requestAnimationFrame(control)
 }),{gates,length})
 await p.close()
 const {frames,...rest}=result
 const stats=from=>{
  const a=frames.filter(([s])=>from<0||s>=from&&s<from+600).map(r=>r[1]).sort((a,b)=>a-b)
  const total=a.reduce((s,v)=>s+v,0),cnt=a.length,percent=p=>a[Math.floor(cnt*p)],tail=a.slice(Math.floor(cnt*.99))
  return {from,seconds:total/1000,fps:cnt*1000/total,p50:percent(.5),p95:percent(.95),p99:percent(.99),low1:1000*tail.length/tail.reduce((s,v)=>s+v,0),max:a.at(-1),over33:a.filter(t=>t>33.4).length}
 }
 const spans=[-1,0,600,1200,1800].map(stats)
 console.log(idx,rest.passed,rest.hit,rest.q,spans[0])
 results.push({...rest,spans})
 writeFileSync(dir+'/datos-'+profile+'-'+idx+'.json',JSON.stringify(frames))
 writeFileSync(dir+'/rendimiento-'+profile+'.json',JSON.stringify({errors,results},null,2))
}
}finally{await b.close()}
