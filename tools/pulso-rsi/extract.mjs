import {createServer} from 'node:http'
import {writeFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {execFileSync} from 'node:child_process'
import {clips} from './clips.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
const server=createServer((req,res)=>{
  if(req.url==='/blank'){res.setHeader('Content-Type','text/html');res.end('<title>QA</title>');return}
  if(/^\/\d+(-\w+)?\/\d{4}\.jpg$/.test(req.url)){res.setHeader('Content-Type','image/jpeg');res.end(readFileSync(folder+req.url));return}
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

try{
 const p=await browser.newPage()
 await p.goto(base+'blank')
 for(const {id:name,fps,seconds,start=0} of clips){
   if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue
   const count=fps*seconds
   mkdirSync(folder+'/'+name,{recursive:true})
   execFileSync(process.env.FFMPEG||'ffmpeg',['-y','-loglevel','error','-ss',String(start),
     '-i',resolve(folder,name.split('-')[0]+'.mp4'),'-t',String(seconds),
     '-vf','fps='+fps+',scale=-2:360,pad=640:360:(ow-iw)/2:(oh-ih)/2:color=0x323232',
     '-q:v','2','-start_number','0',resolve(folder,name,'%04d.jpg')],{windowsHide:true})
   assert.ok(existsSync(resolve(folder,name,String(count-1).padStart(4,'0')+'.jpg')),'Video corto '+name)
   const result=await p.evaluate(async({name,count,fps})=>{
     const worker=new Worker('./tracker.js')
     const run=(arg,transfer=[])=>new Promise((ok,no)=>{
       worker.onmessage=e=>e.data.error?no(Error(e.data.error)):ok(e.data)
       worker.onerror=e=>no(Error(e.message))
       worker.postMessage(arg,transfer)
     })
     await run({role:'boxing'})
     const rows=[]
     for(let j=0;j<count;j++){
       const image=await createImageBitmap(await (await fetch('/'+name+'/'+String(j).padStart(4,'0')+'.jpg')).blob())
       rows.push(await run({image,time:1000+Math.round(1000*j/fps)},[image]))
     }
     worker.terminate()
     return rows
   },{name,count,fps})
   writeFileSync(folder+'/'+name+'.json',JSON.stringify(result))
   console.log(name,count,result.filter(x=>x.pose).length,result.filter(x=>x.hands.length>0).length)
 }
}finally{await browser.close();server.close()}
