// Chrome sin red. Incluir el primer cuadro interactivo y las transiciones.
// node tools/test-tercer-toque-ritmo.mjs archivo directorio sede perfil repeticiones segundos ancho
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
const [archivo='docs/Tercer-Toque.html',out='qa/tercer-toque/ritmo',sede='galpon',perfil='Alto',n=3,segundos=20,ancho=1280]=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const detalle=process.env.TT_PERFIL==='1'
const b=await chromium.launch({channel:'chrome'})
const datos={archivo,sede,perfil,ancho,detalle,version:b.version(),hash:createHash('sha256').update(fs.readFileSync(archivo)).digest('hex'),cpu:os.cpus()[0].model,ram:os.totalmem(),libre:os.freemem(),pruebas:[],errores:[]}
const p=await b.newPage({viewport:{width:+ancho,height:Math.round(ancho*9/16)},offline:true})
p.on('pageerror',e=>datos.errores.push(e.message.slice(0,400)))
p.on('console',m=>{if(m.type()==='error')datos.errores.push(m.text().slice(0,500))})
await p.addInitScript(k=>{localStorage.setItem('tercer-toque-1',JSON.stringify({calidad:k,tuto:true,efectos:2,todas:true}));let seed=199;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)},perfil)
const resumen=(a,fps=false)=>{
 const ord=a.filter(Number.isFinite).sort((x,y)=>x-y),q=p=>ord[Math.ceil(p*ord.length)-1],slow=ord.slice(-Math.ceil(.01*ord.length))
 const media=v=>v.reduce((x,y)=>x+y,0)/v.length,round=x=>Math.round(x*100)/100
 return {p50:round(q(.5)),p95:round(q(.95)),p99:round(q(.99)),max:round(q(1)),...(fps?{fps:round(1000/media(a)),low:round(1000/media(slow)),sobre25:a.filter(x=>x>25).length,sobre33:a.filter(x=>x>33.34).length}:{})}
}
try{
 const start=Date.now()
 await p.goto(pathToFileURL(archivo).href)
 await p.waitForFunction(()=>window.__listo,null,{timeout:100000})
 datos.inicio=Date.now()-start
 datos.entorno=await p.evaluate(async detalle=>{
   TT.r.setAnimationLoop(null);TT.J.ctl='mouse'
   const {r,img}=TT,gl=r.getContext(),gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
   const ext=detalle&&gl.getExtension('EXT_disjoint_timer_query_webgl2')
   const frame=window.siguiente=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
   const reposo=[]
   let t=await frame()
   for(let i=0;i<35;i++){const t1=await frame();reposo.push(t1-t);t=t1}
   const dib=img.dibujar.bind(img)
   window.costo=0
   const pendientes=[]
   img.dibujar=(...a)=>{
     const pre=performance.now()
     let query
     if(ext&&window.registro){
       while(pendientes.length&&gl.getQueryParameter(pendientes[0][0],gl.QUERY_RESULT_AVAILABLE)){
          const [q,m]=pendientes.shift()
          if(!gl.getParameter(ext.GPU_DISJOINT_EXT))m.gpu=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
          gl.deleteQuery(q)
       }
       query=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
     }
     dib(...a)
     if(query){gl.endQuery(ext.TIME_ELAPSED_EXT);pendientes.push([query,registro])}
     window.costo=performance.now()-pre
   }
   if(detalle){
     const draw=r.renderBufferDirect
     const mapa=window.mapa={}
     r.renderBufferDirect=function(cam,sc,geo,mat,obj,...args){
       if(window.registro?.indice===47){
         const nombre=TT.eq.find(c=>c.malla===obj)?'cuerpo':TT.eq.find(c=>c.cara?.mesh===obj)?'rostro':obj.isSkinnedMesh?'piel':obj.isInstancedMesh?'instancias':obj.type
         const k=nombre+' '+(mat.type||'')+' '+(cam===TT.cam?'main':cam===TT.img.vc?'ref':'otro')
         const g=mapa[k]??={n:0,tris:0}
         g.n++;g.tris+=((args[0]?.count||geo.index?.count||geo.attributes.position.count)/3)*(obj.count||1)
       }
       return draw.call(this,cam,sc,geo,mat,obj,...args)
     }
   }
   return {gpu,timer:!!ext,memoria:performance.memory?.usedJSHeapSize,reposo}
 },detalle)
 console.log(datos.inicio,datos.entorno.gpu,datos.entorno.timer,datos.libre,resumen(datos.entorno.reposo,true))
 for(let i=0;i<n;i++){
   const r=await p.evaluate(async ([s,sec,detalle])=>{
     const {r,img,J}=TT,frame=window.siguiente
     const inicio=performance.now()
     await TT.jugar(s,{semilla:1})
     const carga=performance.now()-inicio
     const info=()=>({mem:performance.memory?.usedJSHeapSize,programas:r.info.programs.length,...r.info.memory})
     // Origen fijo para que el redondeo de 1/60 no cruce el límite de
     // un paso de 1/240 en cuadros distintos de una pasada a otra.
     let last=await frame()
     const start=last,datos=[],hist=[],previo=info()
     do{
       const d=window.registro={indice:datos.length}
       const t=performance.now()
       TT.paso(1000000+d.indice*1000/60)
       const act=J.P.acc
       if(act&&!act.usado&&act.t-J.P.t<.041)TT.golpear()
       d.cpu=performance.now()-t;d.render=window.costo
       d.tris=r.info.render.triangles;d.llamadas=r.info.render.calls
       d.t=J.P.t;d.fase=J.P.fase;d.programas=r.info.programs.length
       if(detalle||d.indice%60===0)hist.push([...J.P.B.p,...J.P.B.v,...J.P.pts])
       const sig=await frame()
       d.ms=sig-last;last=sig;datos.push(d)
     }while(last-start<sec*1000)
     window.registro=null
     return {ms:last-start,carga,previo,fin:info(),perfil:J.cal,tam:[img.A.width,img.A.height],mapa:window.mapa,datos,hist}
   },[sede,+segundos,detalle])
   const a=r.datos.map(x=>x.ms)
   const s=r.resumen={...resumen(a,true),cpu:resumen(r.datos.map(x=>x.cpu)),render:resumen(r.datos.map(x=>x.render)),gpu:resumen(r.datos.map(x=>x.gpu)),caliente:resumen(a.slice(60),true)}
   datos.pruebas.push(r)
   console.log(sede,i,Math.round(r.carga),r.fin,JSON.stringify(s),r.datos.filter(d=>d.ms>28).slice(0,12).map(d=>[d.indice,Math.round(d.ms),+d.cpu.toFixed(1),+d.render.toFixed(1),d.programas]))
   fs.writeFileSync(out+'/'+sede+'-'+perfil+'-'+ancho+'.json',JSON.stringify(datos))
   if(datos.errores.length)throw Error(datos.errores.join(' '))
   if(r.perfil!==perfil||r.ms<segundos*1000)throw Error('Perfil o duración')
 }
}finally{await b.close()}
