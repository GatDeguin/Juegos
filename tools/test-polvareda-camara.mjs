import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {readFileSync,mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {pathToFileURL} from 'node:url'

// El ejercicio grabado de vóley empieza a moverse antes de los 3,2 s
// de espera de esta calibración. Mantener la postura de brazos bajos cinco segundos.
const src=readFileSync('tools/tercer-toque/camara.mjpeg')
const dir=mkdtempSync(resolve(tmpdir(),'polvareda-camara-'))
const clip=resolve(dir,'secuencia.mjpeg')
const finJPEG=Buffer.from([255,217])
let inicio=0
for(let j=0;j<196;j++)inicio=src.indexOf(finJPEG,inicio)+2
const primer=src.subarray(inicio,src.indexOf(finJPEG,inicio)+2)
writeFileSync(clip,Buffer.concat([...Array(193).fill(primer),src,src,src]))
const b=await chromium.launch({channel:'chrome',args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+clip]})
try{
 const p=await b.newPage({viewport:{width:1024,height:576},offline:true})
 const err=[]
 p.on('pageerror',e=>err.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))err.push(r.url())})
 await p.addInitScript(()=>localStorage.setItem('polvareda.op',JSON.stringify({calidad:'eco',dif:'cachorro'})))
 await p.goto(pathToFileURL(process.env.FILE||'Polvareda.html').href)
 await p.locator('#carga').waitFor({state:'detached',timeout:65000})
 await p.click('[data-a=webcam]')
 await p.waitForFunction(()=>APP.B.activo&&APP.B.hz>1,null,{timeout:40000})
 await p.waitForFunction(()=>APP.B.ref&&APP.pant==='portada',null,{timeout:24000}).catch(()=>{})
 const ref=await p.evaluate(()=>({cal:APP.B.cal,hz:APP.B.hz,estado:APP.B.estado,toma:APP.B.m?.ab,muestreo:APP.B.S.length}))
 console.log(ref)
 assert.equal(ref.estado,'listo')
 await p.click('[data-v=gestos]')
 await p.click('[data-v=escuela]')
 await p.waitForFunction(()=>APP.J.tipo==='escuela'&&APP.pant==='juego')
 const datos=await p.evaluate(async()=>{
  const D={giro:0,gas:0,freno:0,comp:0,latencia:0,hz:0,pierde:0,n:0}
  await new Promise(ok=>{
    const t=performance.now()
    function f(){
      D.n++;D.latencia+=APP.B.lat;D.hz+=APP.B.hz
      if(APP.B.perdido)D.pierde++
      for(const k of ['giro','gas','freno','comp'])D[k]=Math.max(D[k],Math.abs(APP.J.inp[k]))
      if(performance.now()-t<9000)requestAnimationFrame(f)
      else ok()
    }
    requestAnimationFrame(f)
  })
  D.hz/=D.n;D.latencia/=D.n
  D.fuente=APP.C.fuente;D.avance=APP.J.yo.m.s-2
  const tracks=APP.B.st.getTracks()
  APP.B.apagar()
  D.pistas=tracks.map(t=>t.readyState)
  return D
 })
 console.log(datos)
 assert.equal(datos.fuente,'cuerpo')
 assert.ok(datos.gas>.1&&datos.avance>2&&datos.giro>.1)
 assert.deepEqual(datos.pistas,['ended'])
 assert.deepEqual(err,[])
}finally{await b.close();unlinkSync(clip);rmdirSync(dir)}