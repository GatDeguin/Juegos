// Sin inyectar colisiones ni resultados. El controlador recorre dos
// trayectorias repetibles en el paso físico fijo del HTML compilado.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1184,height:666}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))})
  await page.addInitScript(()=>{let seed=48;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
  await page.goto(pathToFileURL(process.argv[2]||'docs/esgrima.html').href+'?test&q=2')
  await page.waitForFunction(()=>window.__ready,null,{timeout:150000})
  const readings=await page.evaluate(()=>{
    const g=__G,m=__mouse,rival=__opp
    __S.lefty=false;__S.difficulty=1
    function action(dist,windup,reply=true){
      m.reset();__resetFoil()
      m.my=windup?0:-.31
      rival.root.z=2-dist
      Object.assign(g.ai,{cool:100,dist,distT:50,engage:0,engT:100})
      __stepFoil(m,100)
      Object.assign(g.ai,{mode:windup?'windup':'attack',t:0,feint:0,line:0,lunged:false,cool:1})
      let contact=-1,opened=0,shift=0,farthest=0,signalled=false,touch
      for(let i=0;i<215;i++){
        if(i===12)m.mx=.39
        if(i===(windup?25:18))m.mx=windup?-.45:-.4
        if(i===40){m.mx=-.04;m.my=.06}
        if(i===46&&reply)m.down=true
        if(i===59&&reply)m.lungeQ=true
        __stepFoil(m)
        if(g.ai.mode==='open'){
          const x=__bl[1].tip().x
          if(contact<0){
            contact=i;shift=x
            signalled=g.parried==='pl'&&g.priority==='pl'&&!document.querySelector('#cruce').hidden
          }
          opened++
          farthest=Math.max(farthest,Math.abs(x-shift))
        }
        if(g.hits.length){
          const hit=g.hits[0]
          touch=[i,hit.who,hit.part,g.priority]
          for(let j=0;j<43;j++)__pasoGuardia()
          break
        }
      }
      return {dist,contact,opened,farthest,signalled,touch,score:[...g.score],state:g.ai.mode}
    }
    return [action(2.28,true),action(2.45,false),action(2.28,true,false),action(3.7,true)]
  })
  console.log(readings)
  for(const r of readings.slice(0,2)){
    assert.ok(r.contact>0&&r.signalled&&r.farthest>.4)
    assert.deepEqual(r.touch.slice(1),['pl','torso','pl'])
    assert.ok(r.touch[0]>r.contact+15)
  }
  assert.deepEqual(readings[1].score,[2,0])
  assert.ok(readings[2].opened>75&&readings[2].state!=='open'&&!readings[2].touch)
  assert.ok(readings[3].contact===-1&&!readings[3].touch)
  // Mismo cruce con muestras corporales y de palma simuladas a 30 Hz.
  const pose=await page.evaluate(()=>{
    function webcam(y,base=28,timing=64,lefty=false,hz=30){
      const T=__THREE,vec=(...args)=>new T.Vector3(...args),source=new __PoseInput(),g=__G
      const mirror=p=>({x:-p.x,y:-p.y,z:p.z})
      Object.assign(source,{VW:1280,VH:720,fpx:1000,lefty})
      let time=0
      function frame(x=0,y=0,z=0){
        const w=Array.from({length:33},()=>vec())
        const sign=lefty?-1:1,arm=lefty?11:12
        w[11]=vec(-.19,.30,0);w[12]=vec(.19,.30,0)
        w[23]=vec(-.14,-.19,0);w[24]=vec(.14,-.19,0)
        w[arm+4]=w[arm].clone().add(vec(.03*sign+x,-.04+y,-.36+z))
        w[arm+2]=w[arm+4].clone().sub(vec(0,0,-.25))
        const lm=w.map(p=>({x:.5-p.x*1000/(2.6+p.z)/1280,y:.5-p.y*1000/(2.6+p.z)/720,z:p.z,visibility:1}))
        const hand=Array.from({length:21},()=>vec()),rot=new T.Quaternion().setFromAxisAngle(vec(0,1,0),-x*1.1)
        for(let i=0;i<4;i++)hand[5+4*i]=vec((1.5-i)*sign*.02,.01,-.078).applyQuaternion(rot)
        return {t:time+=1000/hz,lm,w:w.map(mirror),hand:{w:hand.map(mirror),lm:[lm[arm+4]]}}
      }
      __S.lefty=lefty;__S.difficulty=1;source.latest=frame();source.calibrate();__stepFoil(source,0);__resetFoil()
      Object.assign(g.ai,{cool:100,dist:2.28,distT:50,engage:0,engT:100})
      for(let i=0;i<hz;i++){source.latest=frame();__stepFoil(source,120/hz)}
      Object.assign(g.ai,{mode:'windup',t:0,feint:0,line:0,lunged:false,cool:1})
      let bind=-1,lunge=-1,hit
      for(let i=0;i<192;i++){
        if(!(i%(120/hz))){
          const x=i<base?.115:i<base+16?.115-.017*(i-base):i<timing?-.145:(lefty?-.026:.026)
          const z=-.205*Math.min(1,Math.max(0,(i-timing-12)/20))
          source.latest=frame(x,i<timing?y:.055,z)
        }
        __stepFoil(source)
        if(bind<0&&g.ai.mode==='open')bind=i
        if(lunge<0&&g.pl.lungeT>=0)lunge=i
        if(g.hits.length){hit=[i,g.hits[0].who,g.hits[0].part];break}
      }
      return {lefty,hz,bind,lunge,hit}
    }
    return [webcam(0,28,64,false),webcam(0,28,64,true)]
  })
  console.log(pose)
  for(const result of pose){
    assert.ok(result.bind>0&&result.lunge>result.bind&&result.hit[0]>result.lunge)
    assert.deepEqual(result.hit.slice(1),['pl','torso'])
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
