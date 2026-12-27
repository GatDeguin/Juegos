import path from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const file=process.argv[2]||'docs/Tercer-Toque.html'
const clip=path.resolve('tools/tercer-toque/camara.mjpeg')
const b=await chromium.launch({channel:'chrome',args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+clip]})
try{
 const p=await b.newPage({viewport:{width:960,height:540},offline:true})
 const errors=[],net=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())})
 await p.addInitScript(()=>{
   localStorage.setItem('tercer-toque-1',JSON.stringify({tuto:true,calidad:'Eco',nivel:0}))
 })
 await p.goto(pathToFileURL(file).href)
 await p.waitForFunction(()=>window.__listo,null,{timeout:90000})
 await p.evaluate(async()=>{
   TT.r.setAnimationLoop(null)
   await TT.conCamara(()=>{window.calibrado=true})
   const dibujar=TT.img.dibujar
   window.iv=setInterval(()=>{
     TT.img.dibujar=()=>{}
     try{TT.paso(performance.now())}finally{TT.img.dibujar=dibujar}
   },1000/60)
 })
 await p.waitForFunction(()=>window.calibrado,null,{timeout:65000})
 console.log('Cámara simulada, detector real, calibración completa')
 for(const k of ['recepcion','armado','remate','bloqueo','saque']){
   await p.evaluate(async k=>{
     await TT.practica(k)
     const P=TT.J.P,hit=P.e.bind(P),me=P.yo
     const c=window.datos={pelotas:0,saltos:0,listo:0,contactos:[]}
     P.e=(tipo,e)=>{
       if(tipo==='toque'&&e.j===me)c.contactos.push([e.kind,Number((e.q??1).toFixed(2))])
       if(tipo==='punto')c.pelotas++
       if(tipo==='salta'&&e.j===me)c.saltos++
       if(tipo==='tuya'||tipo==='tuSaque')c.listo++
       hit(tipo,e)
     }
   },k)
   await p.waitForFunction(()=>datos.pelotas>=5&&(datos.contactos.length||datos.saltos),null,{timeout:31000}).catch(()=>{})
   const r=await p.evaluate(()=>({...datos,modo:TT.J.ctl,ve:TT.web.s.ve}))
   console.log(k,JSON.stringify(r))
   assert.equal(r.modo,'cam')
   assert.ok(r.pelotas>0)
 }
 const cierre=await p.evaluate(()=>{
   clearInterval(iv)
   const tr=TT.web.v.srcObject.getVideoTracks()
   TT.web.cerrar()
   return tr.map(t=>t.readyState)
 })
 assert.deepEqual(cierre,['ended'])
 assert.deepEqual(errors,[]);assert.deepEqual(net,[])
 console.log('Sin solicitudes externas, pista cerrada')
}finally{await b.close()}