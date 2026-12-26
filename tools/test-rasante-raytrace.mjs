import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {run} from './rasante-flight.mjs'

const dir=process.env.RASANTE_FRAMES||'qa/rasante/rayos/'
const build=process.argv.includes('--web')?'docs/Rasante.html':'Rasante-Offline.html'
fs.mkdirSync(dir,{recursive:true})
const {frames}=run('valley')
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('console',m=>{if(m.type()==='error'||/THREE.WebGLProgram/.test(m.text()))errors.push(m.text().slice(-500))})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(pathToFileURL(build).href+'?qa=1')
 await p.evaluate(async()=>{
  __flight.act('valley')
  await __flight.prepare(false)
  if(!__flight.current.view.rayTracing)throw Error('Trazado inactivo en calidad automática')
  __flight.act('home')
 })
 const shots=[['pared',315,'chase'],['arco',1650,'pov'],['traje',1670,'chase'],['hielo',1912,'pov'],
  ['vela',4000,'chase',2],['lago',4000,'chase',6],['detalle',4000,'chase',6,true]]
 for(const [name,s,mode,fin=0,zoom=false] of shots){
  const f=frames.find(v=>v.s>=s)||frames.at(-1)
  const result=await p.evaluate(({f,mode,fin,zoom})=>{
   const {view}=__flight.current,c=view.engine.domElement,gl=view.engine.getContext()
   const lake=view.cam.parent.getObjectByName('RS-Lago')
   const u=lake.material.uniforms
   view.resize('high')
   if(zoom)view.cam.setViewOffset(5120,2880,2510,2090,1280,720)
   const picture=on=>{
    view.setRayTracing(on)
    view.render(f,mode,false,fin)
    const pixels=new Uint8Array(c.width*c.height*4)
    gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    return pixels
   }
   const delta=(a,b)=>{
    let changed=0,total=0,peak=0
    for(let i=0;i<a.length;i+=4){
     const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
     if(d>=4)changed++
     total+=d;peak=Math.max(peak,d)
    }
    return {changed,mean:+(total*4/a.length).toFixed(4),peak}
   }
   const off=picture(false),before=c.toDataURL('image/png').split(',')[1]
   const on=picture(true),after=c.toDataURL('image/png').split(',')[1]
   const active=view.rayTracing&&u.traceEnabled.value
   const version=u.iceBVH.value.version
   // Exercise a cut and re-enter the same frame in reverse order.
   view.render({...f,t:f.t+.4},mode,false,fin*.45)
   const repeat=delta(on,picture(true)),update=u.iceBVH.value.version-version
   const restored=delta(off,picture(false))
   view.setRayTracing(true)
   view.cam.clearViewOffset()
   return {before,after,repeat,restored,diff:delta(on,off),active,update,gl:gl.getError()}
  },{f,mode,fin,zoom})
  assert.deepEqual(errors,[])
  assert.equal(result.gl,0)
  assert.ok(result.active)
  assert.ok(result.diff.changed>100,name+' sin respuesta a los rayos')
  assert.ok(result.repeat.mean<.05&&result.restored.mean<.05,name+' no repite')
  if(fin)assert.ok(result.update>0,'El BVH no acompaña el oleaje')
  console.log(name,result.diff,'repetición',result.repeat.mean,'apagado',result.restored.mean)
  fs.writeFileSync(dir+'antes-'+name+'.png',Buffer.from(result.before,'base64'))
  fs.writeFileSync(dir+'final-'+name+'.png',Buffer.from(result.after,'base64'))
 }
 await p.evaluate(async()=>{await __flight.prepare(false);__flight.fly();__flight.act('pause')})
 const rt=p.locator('[data-do=rays]')
 await p.screenshot({path:dir+'pausa.jpg'})
 const enabled=()=>p.evaluate(()=>__flight.current.view.rayTracing)
 assert.equal(await enabled(),true)
 await rt.click()
 assert.equal(await enabled(),false)
 await p.keyboard.press('t')
 assert.equal(await enabled(),true)
 const quality=p.locator('[data-do=quality]')
 await quality.click();await quality.click()
 assert.equal(await enabled(),false)
 assert.ok(await rt.isDisabled())
 await quality.click()
 assert.equal(await enabled(),true)
 await p.setViewportSize({width:390,height:844})
 await p.screenshot({path:dir+'pausa-movil.jpg'})
 assert.ok(await p.evaluate(()=>document.querySelector('main').scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 console.log('Pausa, tecla T, calidad baja y móvil OK')
}finally{await browser.close()}
