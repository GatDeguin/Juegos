import {createServer} from 'node:http'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
// Feed exactly the same tracked frames to both builds. This isolates rendering
// from any difference in the tracking algorithm or the camera sampling rate.
const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
const versions=process.argv.slice(2)
assert.equal(versions.length,2,'Indicá las dos versiones del ciclo')
for(const tag of versions)assert.match(tag,/^[a-z0-9_-]+$/i)
const out=resolve(folder,'fotos-'+versions.join('-'))
mkdirSync(out,{recursive:true})
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(name===resolve('docs','Pulso.html')){
    const index=Number(new URL(req.url,'http://localhost').searchParams.get('version'))
    if(index===0||index===1){
      res.setHeader('Content-Type','text/html; charset=utf-8')
      res.end(readFileSync(resolve(folder,'game-'+versions[index]+'.html')))
      return
    }
  }
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

const errors=[]
try{
 for(const [index,test] of versions.entries()){
  const p=await browser.newPage({viewport:{width:1504,height:846}})
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,410));errors.push(m.text().slice(0,250))}})

  await p.goto(base+'Pulso.html?version='+index+'#qa')
  await p.waitForFunction(()=>window.storyTest)

  p.setDefaultTimeout(11500)

  await p.evaluate(()=>storyTest.practice())
  await p.waitForFunction(()=>!!storyTest.story.stage.fighters)
  const rows=JSON.parse(readFileSync(resolve(folder,'8477582-'+versions[0]+'.json')))
  const events=await p.evaluate(rows=>{
    const f=pulso.fight,box=storyTest.story.cam.box
    f.rng=672;f.resume();f.ready(180);f.enemy.high=false;f.open=150;f.opts.fixedMove=0
    box.reset()
    window.cue=i=>{
      const row=rows[i]
      const frame=row.frame
      if(!frame)return
      for(let j=0;j<2;j++)window.doStep(0,frame)
    }
    window.doStep=f.step.bind(f)
    f.step=()=>{}
    for(let i=0;i<=33;i++)cue(i)
    return [f.frame,f.opts.arm3d]
  },rows)
  console.log(test,events)
  for(const [a,b] of [[33,33],[34,40],[41,57],[58,82]]){
    console.log(b,await p.evaluate(([a,b])=>{
      if(b!==33)for(let i=a;i<=b;i++)cue(i)
      const f=pulso.fight;return [f.stats.landed,f.stats.thrown,f.ring?.notice?.zone]
    },[a,b]))
    for(const view of (b===40||b===82?[0,2]:[2])){
      await p.evaluate(view=>storyTest.story.options.pov=view,view)
      await p.waitForTimeout(285)
      await p.screenshot({path:resolve(out,test+'-'+view+'-'+b+'.jpg'),quality:96})
    }
  }

  await p.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
