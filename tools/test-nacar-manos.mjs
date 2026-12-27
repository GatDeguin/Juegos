import {manos,accionManual} from '../src/vision/manos.mjs'
import {findChest,workLock} from '../src/nacar/lock.js'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import path from 'node:path'

function palma(x,y,pinch,tag){
 return {x,y,scale:.111,pinch,tag,roll:.12,fingers:[0,0,0,0,0]}
}
for(const rate of [15,30,60]){
 const h=manos(),action=accionManual(),c=findChest(),events=[]
 const dt=1/rate
 let t=0
 function frame(left,right){
  h.receive([right,left],t,c.time<1)
  const a=h.sample(t)
  const input=action.sample(a,c)
  workLock(c,dt,input.force,input.tap,e=>events.push(e))
  t+=dt*1000
  return a
 }
 const left=(x=.2)=>palma(x,.41,.97,'A'),right=(x=.8,y=.45,pinch=.96)=>palma(x,y,pinch,'B')
 for(let i=0;i<rate*2;i++){
  const a=frame(left(.2+i*.3/rate),right(.8-i*.3/rate))
  assert.equal(a[0].tag,'A')
  assert.equal(a[1].tag,'B')
 }
 h.reset()
 while(c.phase==='approach')frame(left(),right())
 const move=(y,pinch=.12,n=.5)=>{
  for(let i=0;i<Math.ceil(rate*n);i++)frame(left(),right(.8,y,pinch))
 }
 move(.42);move(.45)
 for(let i=0;i<rate*.7;i++)frame(left(),null)
 assert.equal(c.strokes,0)
 move(.75)
 assert.equal(c.strokes,0,'No completar por reaparición')
 for(let i=1;i<=3;i++){
  move(.36,.84,.4);move(.36);move(.64);move(.64)
  assert.equal(c.strokes,i,'Un solo tirón por pinza')
 }
 while(c.phase!=='lift'&&c.time<20)frame(left(),right())
 assert.equal(c.phase,'lift')
 move(.67,.92);move(.67);move(.34)
 assert.equal(c.phase,'opening')
 for(let i=0;i<rate*3;i++)frame(null,null)
 assert.equal(c.phase,'treasure')
 assert.equal(events.filter(e=>e==='strain').length,3)
 console.log(rate,'Hz · cruce, oclusión, tres tirones y apertura')
}

// Opcional. Imagen de prueba right_hands.jpg del conjunto de Google MediaPipe.
// Se mueve en un flujo de vídeo local que procesa el detector real del juego.
const source=process.env.MANOS_PRUEBA
if(source){
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({offline:true,viewport:{width:1328,height:747}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const jpeg=f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64')
  await p.addInitScript(({face,hands})=>{
   window.red={y:[0,0],show:[1,1]}
   navigator.mediaDevices.getUserMedia=async opts=>{
    if(opts.audio!==false)throw Error('Micrófono inesperado')
    const c=document.createElement('canvas');c.width=640;c.height=480
    const ctx=c.getContext('2d')
    const f=new Image(),h=new Image()
    f.src=face;h.src=hands
    await Promise.all([f.decode(),h.decode()])
    function render(){
     ctx.fillStyle='#dadad8';ctx.fillRect(0,0,640,480)
     ctx.drawImage(f,210,-12.75,210,157.5,32,7,575,429)
     for(let i=0;i<2;i++)if(red.show[i]){
      ctx.save()
      ctx.translate(i?535:105,279+red.y[i])
      ctx.rotate(i?0:Math.PI)
      ctx.drawImage(h,i*360,0,360,382,-112,-119,224,238)
      ctx.restore()
     }
    }
    render()
    const stream=c.captureStream(30)
    window.canal=stream
    const id=setInterval(()=>stream.active?render():clearInterval(id),33)
    return stream
   }
  },{face:jpeg('tools/rasante-pose/neutral.jpg'),hands:jpeg(source)})
  await p.goto(pathToFileURL(process.argv[2]||'Nacar.html').href+'?qa=1')
  await p.click('#webcam')
  const wait=fn=>p.waitForFunction(fn,null,{timeout:14000})
  const trace=()=>p.evaluate(()=>diveState().game?.palms?.map(h=>[h.fresh,h.x,h.y]))
  await wait(()=>diveState().state==='play'&&diveState().game.palms?.every(h=>h.fresh))
  const start=await trace()
  console.log('Reposo',start)
  await p.evaluate(()=>{red.y[0]=-84})
  await wait(()=>diveState().game.palms[1].fresh&&diveState().game.palms[1].y<.51)
  const moved=await trace()
  console.log('Un guante elevado',moved)
  assert.ok(Math.abs(moved[0][2]-start[0][2])<.045)
  assert.ok(start[1][2]-moved[1][2]>.08)
  await p.evaluate(()=>{red.show[1]=0})
  await wait(()=>!diveState().game.palms[0].fresh&&diveState().game.palms[1].fresh)
  await p.evaluate(()=>{red.show[1]=1})
  await wait(()=>diveState().game.palms.every(h=>h.fresh))
  if(process.env.NACAR_TEST_OUT)await p.screenshot({path:path.join(process.env.NACAR_TEST_OUT,'manos.jpg')})
  await p.keyboard.press('Escape')
  await p.click('#actions button:last-child')
  await wait(()=>!canal.active)
  assert.deepEqual(errors,[])
  console.log('Ambos detectores locales, independencia, oclusión, recuperación y cierre OK')
 }finally{await b.close()}
}
