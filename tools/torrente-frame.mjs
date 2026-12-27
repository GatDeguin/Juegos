import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {fresh,advance,step,gates} from '../src/torrente/course.mjs'

const folder=process.env.TORRENTE_CAPTURE_DIR||'qa/torrente/20261226-RSI01'
const [prefix='antes',index='9692',lag='0',offset='0',alt='Torrente-Offline.html']=process.argv.slice(2)
mkdirSync(folder+'/'+prefix,{recursive:true})
const f=fresh(),frames=[]
let dir=0
for(let tick=0;tick<10400;tick++){
 if(tick%2==Number(offset)){
  const prev=gates[f.next-1]||{s:0,u:0},next=gates[f.next]
  const progress=Math.max(0,Math.min(1,(f.s-prev.s+f.speed*.17)/(next.s-prev.s)))
  const diff=prev.u+(next.u-prev.u)*progress-f.u-f.vel*.2
  dir=Math.abs(diff)>.24?Math.sign(diff):0
 }
 if(tick<260||tick>=9490)frames[tick]={state:structuredClone(f),dir}
 advance(f,{turn:dir,paddle:tick>=Number(lag)},step)
}
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const errors=[]
 const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1550))})
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  window.requestAnimationFrame=fn=>{window.cb=fn;return 1}
  window.ms=0
  window.tick=(dt=1000/60)=>window.cb(window.ms+=dt)
 })
 await p.goto(pathToFileURL(alt).href+'#qa')
 await p.evaluate(async()=>{await document.fonts.ready;document.querySelector('#keys').click()})
 await p.waitForFunction(()=>torrente.mode==='start',null,{polling:50})
 await p.evaluate(()=>{
   for(let i=0;i<33&&torrente.mode==='start';i++)tick(100)
   if(torrente.mode!=='ride')throw Error('load')
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))
   window.playSlice=(data)=>{
    for(const {state,dir} of data){
     Object.assign(torrente.state,state)
     for(const [i,key] of [[-1,'ArrowLeft'],[1,'ArrowRight']])
      window.dispatchEvent(new KeyboardEvent(dir===i?'keydown':'keyup',{code:key}))
     tick()
    }
    return torrente.state
   }
   tick(2)
 })
 const snap=async id=>p.screenshot({path:folder+'/'+prefix+'/'+id+'.jpg',quality:94})
 const slice=async(start,end)=>{
  const data=[]
  for(let i=start;i<end;i+=2)data.push(frames[i])
  const s=await p.evaluate(data=>playSlice(data),data)
  console.log(start,end,s.s,s.t,s.impact,s.stroke,s.side)
 }
 await slice(180,200)
 await snap('rapidos')
 await slice(200,234); await snap('cerca'); const target=Number(index)
 if (prefix==='antes'||prefix==='despues'){
 await slice(target-116,target-36)
 await snap('planeo')
 await slice(target-36,target-18)
 await snap('impacto')
 await slice(target-18,target)
 await snap('salida')
 await slice(target,target+32)
 await snap('estela')
 await slice(target+32,target+188)
 await snap('calma')
 }
 if(errors.length)throw Error(errors.slice(0,3).join('\n'))
}finally{await b.close()}
