import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {writeFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
const [reference,label]=process.argv.slice(2)
for(const k of [reference,label])assert.match(k||'',/^[a-zA-Z0-9_-]+$/)
assert.notEqual(reference,label)
const output=resolve(folder,'compare-'+reference+'-'+label)
const build=name=>resolve(folder,'game-'+name+'.html')
for(const k of [reference,label])assert.ok(existsSync(build(k)),build(k))
mkdirSync(output,{recursive:true})
const server=createServer((req,res)=>{
  if(req.url==='/duo'){
    res.setHeader('Content-Type','text/html;charset=UTF-8')
    res.end(`<!doctype html><style>
      *{margin:0;border:none;box-sizing:border-box}body{background:#081427;color:#fae6ba;display:flex}
      h3{font:700 17px/44px Arial;letter-spacing:2.4px;padding-left:24px}
      section+section{border-left:4px solid #f1b460}section+section h3{color:#ffc463}
      iframe{display:block;width:800px;height:450px}</style>
      <section><h3>ANTES &nbsp; / &nbsp; PULSO  /  RING</h3><iframe src="/Pulso.html?baseline#qa"></iframe></section>
      <section><h3>AHORA &nbsp; / &nbsp; PULSO  /  RING</h3><iframe src="/Pulso.html?actual#qa"></iframe></section>`)
    return
  }
  let name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  if(name===resolve('docs','Pulso.html'))name=build(req.url.includes('baseline')?reference:label)
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

const errors=[]

try{
 const p=await browser.newPage({viewport:{width:1604,height:494}})
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 await p.goto(base+'duo')
 await p.waitForFunction(()=>frames.length===2&&frames[0].storyTest&&frames[1].storyTest)
 await p.evaluate(()=>{for(let j=0;j<2;j++)frames[j].storyTest.practice()})
 await p.waitForFunction(()=>[0,1].every(j=>frames[j].pulso.fight?.state==='fight'))
 await p.evaluate(()=>{for(let i=0;i<2;i++){
   const w=frames[i],f=w.pulso.fight
   w.stepQA=f.step.bind(f);f.step=()=>{}
 }})
 for(const [name,side,start,key,id] of [['jab',0,29,41,'8477582'],['combinacion',1,61,70,'8477582'],['derecha',0,178,187,'8477582-c']]){
   const rows=[reference,label].map(version=>JSON.parse(readFileSync(folder+'/'+id+'-'+version+'.json')))
   const enc=spawn(process.env.FFMPEG||'ffmpeg',
      ['-hide_banner','-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r','30','-i','pipe:0','-c:v','libvpx','-b:v','2900k','-threads','6','-pix_fmt','yuv420p',output+'/'+name+'.webm'],{windowsHide:true})
   enc.stderr.on('data',x=>console.log(x.toString().slice(-500)))
   const done=once(enc,'exit')
   enc.stdin.on('error',console.error)
   await p.evaluate(([side,rows,start])=>{for(let j=0;j<2;j++){
     const w=frames[j]
     w.storyTest.story.options.pov=side?0:2
     const f=w.pulso.fight;f.rng=211;f.ready(180);f.enemy.high=false
     f.open=150;f.duel?.reset(f);f.opts.fixedMove=0
     const clips=rows[j].map(row=>row.frame)
     w.motionQA=k=>w.stepQA(0,clips[start+Math.floor(k*25/60)])
     for(let k=0;k<10;k++)w.motionQA(0)
   }},[side,rows,start])
   for(let i=0;i<76;i++){
     await p.evaluate(key=>new Promise(ok=>{for(let j=0;j<2;j++)frames[j].motionQA(key)
       requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))
     }),i)
     if(i===Math.ceil((key-start)*60/25)){
       await p.screenshot({path:output+'/study-'+name+'.jpg',clip:{x:804,y:44,width:800,height:450},quality:95})
       const canvas=await p.evaluate(()=>frames[1].pulso.view.renderer.domElement.toDataURL('image/jpeg',.93))
       if(canvas.length>20000)writeFileSync(output+'/image-'+name+'.jpg',Buffer.from(canvas.split(',')[1],'base64'))
     }
     const img=await p.screenshot({type:'jpeg',quality:91,...(i===Math.ceil((key-start)*60/25)?{path:output+'/'+name+'.jpg'}:{})})
     if(!enc.stdin.write(img))await once(enc.stdin,'drain')
   }
   enc.stdin.end()
   assert.equal((await done)[0],0)
   console.log(name,await p.evaluate(()=>[frames[0].pulso.fight.stats.landed,frames[1].pulso.fight.stats.landed]))
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
