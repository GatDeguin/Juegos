import {createServer} from 'node:http'
import {readFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
mkdirSync('qa/pulso-ring',{recursive:true})
const server=createServer((req,res)=>{
  const name=resolve('docs','.'+new URL(req.url,'http://localhost').pathname)
  if(!name.startsWith(resolve('docs')+sep)||!existsSync(name)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',name.endsWith('.wasm')?'application/wasm':name.endsWith('.js')?'text/javascript':name.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream')
  res.end(readFileSync(name))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const base='http://127.0.0.1:'+server.address().port+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})

const errors=[]
try{
 for (const offline of process.env.PUB?[false]:[true,false]){
  const p=await browser.newPage({viewport:{width:1120,height:630}})
  p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,110))})
  await p.addInitScript(url=>{
    let feed
    window.streams=[]
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.audio!==false)throw Error('No necesitamos micrófono')
      if(window.rejectVideo)throw new DOMException('Denied','NotAllowedError')
      const c=document.createElement('canvas');c.width=640;c.height=480
      const ctx=c.getContext('2d'),img=new Image();img.src=url;await img.decode()
      clearInterval(feed)
      feed=setInterval(()=>{
        ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,640,480)
        if(!window.blank)ctx.drawImage(img,img.width/4,0,img.width/4,img.height,217,6,206,464)
      },42)
      const stream=c.captureStream(24)
      streams.push(stream)
      return stream
    }
  },'data:image/webp;base64,'+readFileSync('src/desnivel/poses.webp').toString('base64'))
  if(offline)await p.context().setOffline(true)

  const prefix=process.env.PUB?'https://gatdeguin.github.io/Juegos/':base
  const file=offline?pathToFileURL('Pulso.html').href:prefix+'Pulso.html'
  await p.goto(file+'?prueba=ring-'+Date.now()+'#qa')
  await p.waitForFunction(()=>window.storyTest)
  await p.evaluate(async()=>{await storyTest.cam.start();storyTest.cam.calibrate()})
  await p.waitForFunction(()=>storyTest.cam.status==='ready'&&storyTest.story.cam.box.ready,null,{timeout:45000}).catch(async e=>{
    console.log(await p.evaluate(()=>[storyTest.cam.status,storyTest.story.cam.ready,storyTest.story.cam.failed,storyTest.story.cam.box.samples.length,!!storyTest.story.cam.second]));throw e})
  const data=await p.evaluate(()=>{
    const b=storyTest.story.cam.box
    storyTest.practice()
    return [b.points.length,!!b.base,b.arms.filter(Boolean).length]
  })
  console.log(file,data)
  assert.equal(data[0],33)
  await p.waitForFunction(()=>storyTest.fight?.state==="fight",null,{timeout:18000})
  await p.waitForTimeout(320)
  // Pose calibration above uses real MediaPipe on simulated video. From here
  // we inject a deterministic trajectory at the normalized pose boundary.
  await p.screenshot({path:'qa/pulso-ring/pose-'+offline+'.jpg'})
  console.log('golpe espacial',await p.evaluate(()=>{
    const {cam,story,fight:f}=storyTest,box=story.cam.box
    if(!f.ring)throw Error('No hay ring activo')
    cam.sensors.read(new Uint8Array(160*90*4),performance.now(),1,true)
    if(cam.sensors.mask!==0)throw Error('teclas en modo 3D')
    const pose=[33,3,0,1680,0,0,1470,-52,0,1000,-90,-222,1260,57,-122,1580,188,222,1260,50,136,1580,163,0]
    f.enemy.action='idle';f.enemy.t=0;f.enemy.duration=1000;f.enemy.high=false
    f.player.action='idle';f.player.stamina=100;f.ring=null;f.open=60
    let step=0
    box.snapshot=now=>{
      if(!box.fresh(now))return null
      const i=Math.min(5,Math.max(0,Math.floor((step++-10)/2)))
      if(!i)return pose
      const next=pose.slice()
      next.splice(11,6,-192,1260+62*i,60+i*44,-122+i*24,1580+i*20,188+i*100)
      return next
    }
    return f.enemy.hp
  }))
  await p.waitForFunction(()=>storyTest.fight.stats.landed===1,null,{timeout:7000})
  await p.screenshot({path:'qa/pulso-ring/contacto-'+offline+'.jpg'})
  console.log('contacto',await p.evaluate(()=>{
    const {story,fight:f}=storyTest
    const box=story.cam.box
    if(f.enemy.hp>=f.enemy.maxHp||f.previous||!f.ring.notice||f.ring.notice.zone!=='head')throw Error('impacto sin botón')
    const pose=[33,3,0,1680,0,0,1470,-52,0,1000,-90,-222,1260,57,-122,1580,188,222,1260,50,136,1580,163,0]
    box.snapshot=now=>box.fresh(now)?pose:null
    return [f.stats,f.ring.notice]
  }))
  await p.waitForTimeout(340)
  await p.screenshot({path:'qa/pulso-ring/pulso-'+offline+'.jpg'})
  await p.evaluate(()=>{storyTest.story.options.pov=0})
  await p.waitForTimeout(310)
  await p.screenshot({path:'qa/pulso-ring/lateral-'+offline+'.jpg'})
  console.log('combate',await p.evaluate(()=>{
    const {story,fight:f}=storyTest,box=story.cam.box
    const pose=[33,3,0,1680,0,0,1470,-52,0,1000,-90,-222,1260,57,-62,1650,185,222,1260,50,265,1370,162,0]
    box.snapshot=now=>box.fresh(now)?pose:null
    f.opts.fixedMove=0;f.ready(5)
    return [f.player.hp,f.previous]
  }))
  await p.waitForFunction(()=>storyTest.fight.stats.blocks>0,null,{timeout:9000})
  await p.screenshot({path:'qa/pulso-ring/bloqueo-'+offline+'.jpg'})
  await p.evaluate(()=>{
    const {story,fight:f}=storyTest,box=story.cam.box
    story.options.pov=2
    const pose=[33,0,0,1680,0,0,1470,-52,0,1000,-90,0,0,0,0,0,0,0,0,0,0,0,0,0]
    f.ready(6)
    box.snapshot=now=>{
      if(!box.fresh(now))return null
      const s=pose.slice()
      if(f.enemy.action==='wind'&&f.enemy.duration-f.enemy.t<13||f.enemy.action==='hit'){s[2]=345;s[5]=155}
      return s
    }
  })
  await p.waitForFunction(()=>storyTest.fight.stats.dodges>0,null,{timeout:9000})
  await p.screenshot({path:'qa/pulso-ring/esquiva-'+offline+'.jpg'})
  console.log(await p.evaluate(()=>[storyTest.fight.stats,storyTest.fight.history.slice(-2)]))
  await p.evaluate(()=>{window.blank=true})
  await p.waitForTimeout(950)
  const lost=await p.evaluate(()=>[storyTest.fight.lost,storyTest.fight.frame])
  console.log('tracking perdido',lost)
  assert.equal(lost[0],true)
  await p.waitForTimeout(180)
  assert.equal(await p.evaluate(()=>storyTest.fight.frame),lost[1])
  await p.evaluate(()=>{window.blank=false})
  await p.waitForFunction(()=>!storyTest.fight.lost,null,{timeout:10000})
  await p.evaluate(()=>storyTest.cam.stop())
  assert.equal(await p.evaluate(()=>streams[0].active),false)
  await p.close()
 }
 assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
