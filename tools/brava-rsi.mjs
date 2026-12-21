// Reproduce the visual controls and the frame timing series from the local build.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import {run} from './brava-cases.mjs'
import {create,step} from '../src/brava/surf.mjs'
import assert from 'node:assert/strict'

const dir='qa/brava/'+(process.argv[2]||'validacion')
if(!/^qa\/brava\/[\w-]+$/.test(dir))throw Error('Nombre de prueba inválido')
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 await p.goto(pathToFileURL('docs/Brava.html').href+'#qa')
 await p.waitForFunction(()=>window.brava,null,{timeout:5000})
 await p.evaluate(()=>{document.querySelector('main').hidden=true})
 const frames=run(),histories={normal:frames,dificil:run('dificil'),reserva:run('reserva')}
 const neutral=create()
 for(let i=0;i<540;i++)step(neutral,{turn:i>=240&&i<316?-1:0})
 const grab=run('grab')
 assert.equal(grab.at(-1).grabs,3)
 async function render(s,pov,name,check=false,cinema=false){
   const result=await p.evaluate(([s,p,check,cinema])=>{
     brava.draw(s,p,cinema)
     const c=document.querySelector('canvas')
     let sunset=0
     if(check){
       const tmp=document.createElement('canvas')
       tmp.width=1280;tmp.height=720
       const g=tmp.getContext('2d');g.drawImage(c,0,0,tmp.width,tmp.height)
       const pixels=g.getImageData(200,150,460,190).data
       for(let i=0;i<pixels.length;i+=4)if(pixels[i]>207&&pixels[i+1]>73&&pixels[i+1]<220&&pixels[i+2]<108)sunset++
     }
     return {data:c.toDataURL('image/jpeg',.945).split(',')[1],sunset}
   },[s,pov,check,cinema])
   writeFileSync(dir+'/'+name+'.jpg',Buffer.from(result.data,'base64'))
   if(check)assert.ok(result.sunset>1000,'La salida queda tapada en '+name)
   return result.sunset
 }
 const report={}
 for(const [name,list] of Object.entries(histories)){
   const s=list.at(-1)
   report[name]={tick:s.tick,score:s.score,touchSeconds:s.graze,tube:s.best,aerials:s.landed,perfect:s.lines,longest:s.longest/60}
   assert.ok(s.done&&!s.failed)
 }
 for(const time of [6,9,12,15.37,16]){
   for(const pov of [false,true]){
     const key=time+(pov?'-pov':'-3')
     const visible=await render(frames[Math.round(60*time)],pov,key,time===9)
     if(visible)report[key]=visible
   }
 }
 for(const pov of [false,true]){
   for(const [id,s] of [['exterior',neutral],['dificil',histories.dificil[540]],['reserva',histories.reserva[540]]]){
     await render(s,pov,id+(pov?'-pov':'-3'))
   }
 }
 for(const [i,label] of [[902,'despegue'],[923,'grab'],[960,'recepcion']]){
   for(const pov of [false,true])await render(grab[i],pov,label+(pov?'-pov':'-cine'),false,!pov)
 }
 // Optional capture of the library previews straight from the live renderer.
 if(process.argv.includes('--portadas')){
   await p.setViewportSize({width:912,height:756})
   await p.waitForFunction(()=>document.querySelector('canvas').width===912)
   for(const pov of [true,false]){
     const image=await p.evaluate(([s,pov])=>{
       brava.draw(s,pov,!pov)
       return document.querySelector('canvas').toDataURL('image/webp',.88).split(',')[1]
     },[pov?frames[540]:grab[923],pov])
     writeFileSync('docs/brava-'+(pov?'pov':'tubo')+'.webp',Buffer.from(image,'base64'))
   }
   await p.setViewportSize({width:1280,height:720})
   await p.waitForFunction(()=>document.querySelector('canvas').width===1280)
 }
 const perf=await p.evaluate(async frames=>{
   const wait=()=>new Promise(r=>requestAnimationFrame(r))
   const gl=document.querySelector('canvas').getContext('webgl2'),gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
   const results=[]
   for(let k=-1;k<3;k++){
     const list=[],swaps=[]
     let last=await wait()
     for(let i=0;i<(k<0?45:135);i++){
       brava.draw(frames[i*2%frames.length],i%60>=30)
       const t=await wait()
       list.push(t-last);if(i&&i%30===0)swaps.push(t-last);last=t
     }
     list.sort((a,b)=>a-b)
     if(k>=0)results.push({p50:list[67],p95:list[128],slow:list.filter(x=>x>33.3).length*100/list.length,swaps})
   }
   return {gpu,ua:navigator.userAgent,results}
 },frames.slice(360,660))
 writeFileSync(dir+'/tiempos.json',JSON.stringify({...perf,report},null,2))
 console.log(perf.results,report)
 for(const [w,h] of [[1920,1080],[390,844]]){
   await p.setViewportSize({width:w,height:h})
   await p.waitForFunction(([w,h])=>{const c=document.querySelector("canvas");return c.width===w&&c.height===h},[w,h])
   for(const pov of [false,true])await render(frames[540],pov,'tubo-'+w+(pov?'-pov':'-3'),w>1000)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
