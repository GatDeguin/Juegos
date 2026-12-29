// Dos hilos de MediaPipe reales con fotogramas del avatar de pruebas de Pulso.
// Sin acceso a una cámara física. No se guardan fotogramas del video.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {createServer} from 'node:http'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {preparePoseSource} from './test-pulso-video-gestos.mjs'
import {buildSync} from 'esbuild'

// El guante de boxeo no tiene dedos visibles. Preparar otra entrada con
// la mano articulada de BRAVA y comprobar el detector de palmas por separado.
const bareHand=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {hand} from './src/brava/hands.js'
  window.palmasPrueba=()=>{
    const scene=new T.Scene(), cam=new T.PerspectiveCamera(40,4/3,.01,4)
    const r=new T.WebGLRenderer({antialias:true})
    r.setSize(640,480)
    scene.background=new T.Color(0x576778)
    const sun=new T.DirectionalLight(0xfff5ed,2.15)
    sun.position.set(-1,2,3)
    scene.add(new T.HemisphereLight(0xffeeee,0x908482,1.33),sun)
    const palm=hand(scene,1,()=>new T.MeshStandardMaterial())
    const skin=new T.MeshStandardMaterial({color:0xcf906c,roughness:.75})
    palm.group.traverse(o=>{if(o.isMesh)o.material=skin})
    const arm=new T.Mesh(new T.CylinderGeometry(.027,.049,.24,24),skin)
    arm.rotation.x=Math.PI/2;arm.position.z=.153
    palm.group.add(arm)
    cam.position.set(0,0,.44)
    const result=[]
    for(const y of [0,Math.PI])for(let i=0;i<8;i++){
      palm.flex(.07+.2*i/7,.86,0,i*.3)
      palm.group.rotation.set(Math.PI/2,y+.22*Math.sin(i*.62),-.21+i*.06,'YXZ')
      palm.group.position.set(-.044+i*.012,-.039,0)
      r.render(scene,cam);result.push(r.domElement.toDataURL('image/jpeg',.95))
    }
    r.dispose()
    return result
  }`},bundle:true,format:'iife',write:false,minify:true}).outputFiles[0].text

const server=createServer((req,res)=>{
 const file=req.url.slice(1)
 if(!['Liza.html','liza/vision.js','liza/vision_wasm_internal.js','liza/vision_wasm_internal.wasm',
       'models/hand.task','models/pose.task','models/liza-face.tflite'].includes(file)){
  res.writeHead(404);res.end();return
 }
 const type={html:'text/html',js:'text/javascript',wasm:'application/wasm'}[file.split('.').at(-1)]
 res.writeHead(200,{'Content-Type':type||'application/octet-stream'})
 res.end(readFileSync('docs/'+file))
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
const data=[]
try{
 const p=await browser.newPage({offline:true,viewport:{width:960,height:640}})
 await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('Sin cámara')}})
 await p.goto(pathToFileURL('Pulso.html').href+'#qa')
 await p.waitForFunction(()=>window.storyTest&&window.pulso,null,{timeout:180000})
 const rig=await preparePoseSource(p,true)
 const images=await p.evaluate(({frame,canvas})=>{
   const frames=[]
   for(const i of [0,1])for(const a of [0,.3,.65,.95,.62,.3]){
     frame(a,i);frames.push(canvas.toDataURL('image/jpeg',.95))
   }
   return frames
 },rig)
 await p.addScriptTag({content:bareHand})
 const palmas=await p.evaluate(()=>window.palmasPrueba())
 await p.close()
 for(const offline of [true,false]){
   const page=await browser.newPage({offline})
   page.on('console',m=>{if(process.argv.includes('--trace'))console.log(offline,m.type(),m.text().slice(0,220))})
   page.setDefaultTimeout(180000)
   const url=offline?pathToFileURL('Liza-Offline.html').href:'http://127.0.0.1:'+server.address().port+'/Liza.html'
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.goto(url+'#quieto')
   await page.waitForFunction(()=>window.LISTO)
   const result=await page.evaluate(async ({images,palmas})=>{
     images=images.concat(images,images,palmas)
     const frames=await Promise.all(images.map(async src=>{
       const im=new Image();im.src=src;await im.decode();return im
     }))
     const c=document.createElement('canvas');c.width=640;c.height=480
     const g=c.getContext('2d'),stream=c.captureStream(30)
     navigator.mediaDevices.getUserMedia=async()=>stream
     const pintar=setInterval(()=>g.drawImage(frames[0],0,0),33)
     try{
       await Cam.start('mano',()=>{})
       await Cam.cargaPose
     }finally{clearInterval(pintar)}
     if(!Cam.wk||!Cam.wPose)throw Error(Cam.errorPose||Cam.err||'Falta un detector')
     const wait=t=>new Promise(r=>setTimeout(r,t))
     const res={posturas:0,codos:0,manos:0,cuadros:0,ultimo:-1,palmas:0}
     for(let i=0;i<frames.length;i++){
       const n=Cam.n
       g.drawImage(frames[i%frames.length],0,0);await wait(68)
       Cam.poll(performance.now())
       const start=performance.now()
       while(Cam.ocupadoPose||Cam.busy){
         if(performance.now()-start>90000)throw Error('Detector sin respuesta '+[i,Cam.busy,Cam.ocupadoPose])
         await wait(5)
       }
       if(i%6===0)console.log('Muestra',i,Cam.n,Cam.tPose,Math.round(performance.now()-start))
       if(i>=36){
         if(Cam.n>n&&Cam.dots?.length&&Cam.last?.t===Cam.pt)res.palmas++
         continue
       }
       if(Cam.brazos&&Cam.brazos.t>res.ultimo){
         res.posturas++
         if(Cam.brazos.par.every(a=>a.polo))res.codos++
       }
       res.ultimo=Cam.tPose
       if(Cam.dots?.length)res.manos++
       res.cuadros=Cam.n
     }
     Cam.stop()
     res.cierre=!Cam.wPose&&!Cam.wk&&!Cam.brazos&&stream.getTracks().every(t=>t.readyState==='ended')
     return res
   },{images,palmas})
   console.log({offline,...result,errors});data.push({offline,result,errors})
   await page.close()
 }
 for(const {result,errors} of data){
   assert.deepEqual(errors,[])
   assert.ok(result.cuadros>=12&&result.codos>=6&&result.palmas>=4&&result.cierre)
 }
}finally{
 mkdirSync('informes/liza/forja-luz',{recursive:true})
 writeFileSync('informes/liza/forja-luz/postura.json',JSON.stringify(data,null,2))
 await browser.close();server.close()
}
