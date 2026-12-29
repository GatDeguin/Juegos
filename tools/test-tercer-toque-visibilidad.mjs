// Misma escena, huesos, hora y luces. Variar sólo el descarte por cámara.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
const [out='qa/tercer-toque/visibilidad',file='docs/Tercer-Toque.html']=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
 const errores=[]
 p.on('pageerror',m=>errores.push(m.message))
 p.on('console',m=>{if(m.type()==='error')errores.push(m.text().slice(0,250))})
 await p.addInitScript(()=>{localStorage.setItem('tercer-toque-1',JSON.stringify({calidad:'Alto',tuto:true,efectos:2}));let seed=199;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)})
 await p.goto(pathToFileURL(file).href)
 await p.waitForFunction(()=>window.__listo,null,{timeout:100000})
 await p.evaluate(()=>{TT.r.setAnimationLoop(null);TT.J.ctl='mouse';window.relojQA=performance.now()+1000})
 const informe={}
 for(const sede of ['galpon','estadio','playa','terraza']){
   const datos=await p.evaluate(async sede=>{
     const {J,r,img}=TT,gl=r.getContext()
     await TT.jugar(sede,{semilla:1})
     const pub=J.mundo.pub,grande=pub.grande
     const lista=TT.eq.flatMap(c=>c.g.children).filter(o=>o.frustumCulled&&o.isSkinnedMesh)
     const copia=img.dibujar,rows=[]
     let escena
     img.dibujar=(...a)=>{escena=a}
     try{
       const a=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4),b=new Uint8Array(a.length)
       function pintar(d){
         r.info.reset()
         copia.apply(img,escena)
         gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,d)
         return [r.info.render.triangles,r.info.render.calls]
       }
       for(let i=1;i<=520;i++){
         J.cam=i<150?0:i<235?2:i<330?1:i<395?0:2
         TT.paso(relojQA+=1000/60)
         const act=J.P.acc
         if(act&&!act.usado&&act.t-J.P.t<.041)TT.golpear()
         if(![6,61,122,165,230,258,320,368,397,443,490,519].includes(i))continue
         const despues=pintar(a)
         pintar(b)
         let control=0,maxControl=0
         for(let j=0;j<a.length;j++){
           const d=Math.abs(a[j]-b[j])
           if(d){control++;maxControl=Math.max(maxControl,d)}
         }
         // Para el control, restaurar los datos originales de las instancias.
         for(const o of lista)o.frustumCulled=false
         pub.grande=false
         for(const {im,tramo} of pub.L)if(tramo){
           for(const {att} of tramo.datos){att.clearUpdateRanges();att.needsUpdate=true}
           tramo.usados=-1
         }
         const antes=pintar(a)
         for(const o of lista)o.frustumCulled=true
         pub.grande=grande
         // Contraste entre el segundo y el tercer dibujo. El primero y el
         // segundo registran la propia variación al repintar la misma escena.
         let dif=0,max=0
         for(let j=0;j<a.length;j++){
           const d=Math.abs(a[j]-b[j])
           if(d){dif++;max=Math.max(max,d)}
         }
         rows.push({i,cam:J.cam,antes,despues,dif,max,control,maxControl,error:gl.getError()})
       }
     }finally{img.dibujar=copia}
     return rows
   },sede)
   informe[sede]=datos
   console.log(sede,datos[1],datos.filter(d=>d.dif>0).length)
   fs.writeFileSync(out+'/visibilidad.json',JSON.stringify(informe))
 }
 assert.deepEqual(errores,[])
 // La propia GPU difiere en el bit menos significativo al repetir el
 // mismo pase MSAA. Acotar el error absoluto y la fracción de canales
 // afectados en ambos pares, incluido el control sin cambios.
 const limite=1280*720*4/100000
 for(const d of Object.values(informe).flat()){
   assert.equal(d.error,0)
   assert.ok(d.max<=1&&d.maxControl<=1&&d.dif<limite&&d.control<limite,JSON.stringify(d))
 }
}finally{await b.close()}
