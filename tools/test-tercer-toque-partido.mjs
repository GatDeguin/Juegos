import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {medirSonido} from './medir-sonido.mjs'

const out=process.argv[2]||'qa/tercer-toque/prueba', file=process.argv[3]||'docs/Tercer-Toque.html'
const b=await chromium.launch({channel:'chrome'})
const errors=[]
const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
fs.mkdirSync(out,{recursive:true})
try{
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,320))})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,480))}})
  await p.addInitScript(medirSonido)
  await p.addInitScript(()=>{
    window.__prueba=1
    localStorage.setItem('tercer-toque-1',JSON.stringify({tuto:true,calidad:'Alto',nivel:0}))
  })
  await p.goto(pathToFileURL(file).href)
  await p.waitForFunction(()=>window.__listo,null,{timeout:90000})
  await p.evaluate(()=>{TT.r.setAnimationLoop(null);window.T0=performance.now()})
  await p.click('#p-portada [data-a="mouse"]')
  // A fixed seed only for the simulation. The venue, controls and results use the UI.
  await p.click('#g-l [data-v="galpon"]')
  await p.waitForFunction(()=>TT.J.pant==='juego'&&!document.querySelector('#velo').classList.contains('ve'))
  assert.equal(await p.evaluate(()=>TT.J.sede),'galpon')
  await p.evaluate(seed=>TT.jugar('galpon',{semilla:seed}),Number(process.env.TT_SEED||1))
  await p.mouse.move(640,348)
  await p.evaluate(()=>{
    const {J,cam}=TT, P=J.P
    const saved=window.saved={},record=window.report={eventos:{},mandos:{},festejo:10,minCam:10,minNuestros:12,minBanda:10,maxBanda:0,video:[],puntos:[],total:0}
    const hit=P.e.bind(P)
    P.e=(k,x)=>{hit(k,x);const type=k==='toque'?x.kind:k;record.eventos[type]=(record.eventos[type]||0)+1;if(k==='punto')record.puntos.push(P.pts.join('-'))}
    window.cuadros=(final=false)=>{
      const render=TT.img.dibujar
      TT.img.dibujar=()=>{}
      try{
        for(let i=0;i<800;i++){
          const f=J.pant
          TT.paso(T0+=1000/60)
          record.total++
          if(record.total>60000)throw Error('Sin fin '+f+' '+JSON.stringify(P.pts))
          const a=P.acc,me=P.yo,rep=J.rep
          if(J.pant==='fin'&&!rep)return {fin:true}
          let shot=''
          function mark(k){if(!saved[k]&&!shot){shot=k;saved[k]=[P.t,...P.pts]}}
          if(rep){
            const q=rep.i/rep.g.length
            if(q>.38)mark('rep1')
            if(q>.57)mark('rep2')
            if(q>.77)mark('rep3')
            if(q>.94)mark('rep4')
            if(rep.i<rep.g.length)record.video.push([rep.i,cam.position.x,cam.position.y,cam.position.z,P.B.p[0],P.B.p[1],P.B.p[2]])
            if(shot)return {shot}
            continue
          }
          if(final)return J.pant==='fin'?{fin:true}:{wait:true}
          const teammates=P.eq(0).slice(1)
          for(const j of teammates){
            const d=Math.hypot(j.x-cam.position.x,j.y-cam.position.y)
            record.minCam=Math.min(record.minCam,d)
            record.minNuestros=Math.min(record.minNuestros,Math.hypot(j.x-me.x,j.y-me.y))
            if(P.fase==='punto'){
              record.festejo=Math.min(record.festejo,d)
              if(d<.6)mark('cruce')
              if(d<.25)mark('camiseta')
              if(P.t-P.tf>1.32&&j.a==='fes')mark('festejo')
              if(P.t-P.tf>1.87&&j.a==='fes')mark('festejo2')
            }
          }
          if(a?.k==='blo'){
            const y=Math.abs(cam.position.y)
            record.minBanda=Math.min(record.minBanda,y)
            const band=cam.position.clone().set(me.x,0,P.S.red-.022)
            const pies=band.clone();pies.z-=.07
            const h=Math.abs(band.project(cam).y-pies.project(cam).y)/2
            if(Math.abs(band.y)<1&&h>record.maxBanda){record.maxBanda=h;if(h>.23)mark('banda')}
            if(a.t-P.t<.42)mark('aprox')
            if(a.t-P.t<.15)mark('bloqueo')
            if(a.t-P.t<.034)mark('contacto')
          }
          let cmd=null
          if(a){
            const dt=a.t-P.t
            if(a.k==='saq'){
              if(a.est==='listo'&&P.t>P.tf+.49){cmd='presionar';mark('saque')}
              else if(a.car>.86&&TT.mouse.d)cmd='soltar'
            }else if(a.k==='blo'){if(dt<.353&&!a._test){cmd='espacio';a._test=true}}
            else if(dt<.045&&!a.usado&&!a._test){cmd='clic';a._test=true}
            if(dt<.31&&a.k!=='blo')mark(a.k)
            if(cmd)record.mandos[a.k]=(record.mandos[a.k]||0)+1
          }
          if(P.t>.33)mark('inicio')
          if(shot||cmd)return {shot,cmd}
        }
        return {}
      }finally{TT.img.dibujar=render}
    }
  })
  async function foto(k){
    await p.evaluate(()=>TT.paso(T0+=.02))
    await p.screenshot({path:out+'/'+k+'.jpg',quality:93})
  }
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(()=>TT.J.pant),'pausa')
  await p.keyboard.press('Escape')
  assert.equal(await p.evaluate(()=>TT.J.pant),'juego')
  let photo=false
  const objeto=()=>p.evaluate(()=>{const {p,v,w,apl,apln}=TT.J.P.B;return [p,v,w,apl,apln,TT.J.P.t]})
  const run=async(final=false)=>{
    for(let k=0;k<800;k++){
      const {shot,cmd,fin,wait}=await p.evaluate(f=>cuadros(f),final)
      if(fin)return
      if(wait){await p.waitForTimeout(30);continue}
      if(shot)await foto(shot)
      if(!photo&&shot==='rec'){
        photo=true
        await p.keyboard.press('Escape')
        const anterior=await objeto()
        await p.click('#p-pausa [data-a="foto"]')
        await p.evaluate(()=>{document.querySelector('#s-mom').value=4})
        await foto('foto')
        assert.notDeepEqual(await objeto(),anterior)
        await p.keyboard.press('Escape')
        assert.deepEqual(await objeto(),anterior)
        await p.keyboard.press('Escape')
      }
      if(cmd==='espacio')await p.keyboard.press('Space')
      if(cmd==='presionar')await p.mouse.down()
      if(cmd==='soltar')await p.mouse.up()
      if(cmd==='clic')await p.mouse.click(642,346)
    }
    throw Error('No terminó')
  }
  await run()
  await p.waitForTimeout(425)
  await foto('fin')
  const result=()=>p.evaluate(()=>[TT.J.P.pts,TT.J.P.est,document.querySelector('#f-e').innerText])
  const antes=await result()
  const n=await p.evaluate(()=>TT.J.guard?.length||0)
  if(n){
    await p.click('#p-fin [data-a="rep"]')
    await run(true)
    await p.waitForFunction(()=>TT.J.pant==='fin'&&!TT.J.rep&&document.querySelector('#f-e').innerText.length>0)
    assert.deepEqual(await result(),antes)
    await p.waitForTimeout(425)
    await foto('vuelta')
  }
  const data=await p.evaluate(()=>({...report,saved,sonido:__audioPrueba.data}))
  fs.writeFileSync(out+'/resultado.json',JSON.stringify({...data,antes,n,errors}))
  const {video,...compact}=data
  console.log({...compact,video:video.length,antes,n})
  assert.equal(antes[0].join('-'),data.puntos.at(-1))
  assert.ok(Math.max(...antes[0])>=11&&Math.abs(antes[0][0]-antes[0][1])>=2)
  assert.ok(data.sonido.some(d=>d.pico>0))
  assert.ok(data.minNuestros>.86)
  if(data.mandos.blo){
    assert.ok(data.minBanda>.54)
    assert.ok(data.maxBanda<.16)
  }
  if(n)assert.ok(video.length>10)
  assert.deepEqual(errors,[])
}finally{await b.close()}