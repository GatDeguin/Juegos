// Chrome local con entradas de teclado. Reloj adelantado con los pasos de
// simulación normales; se dibujan sólo los cuadros de interés.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
const out=process.env.ESTUDIO_OUT||'qa/polvareda'
mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const w=1366,p=await b.newPage({viewport:{width:w,height:768},offline:true})
 const err=[]
 p.on('pageerror',e=>{err.push(e.message);console.error(e.stack?.slice(0,500))})
 p.on('console',m=>{if(m.type()==='error')err.push(m.text().slice(-500))})
 p.setDefaultTimeout(60000)
 await p.addInitScript(()=>{
   window.__MANUAL=true
   localStorage.setItem('polvareda.op',JSON.stringify({dif:'cachorro',calidad:'alto',vol:0}))
   let seed=31
   Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 })
 const shot=async name=>p.screenshot({path:out+'/'+name+'.jpg',quality:94})
 await p.goto(pathToFileURL(process.env.FILE||'Polvareda.html').href)
 await p.locator('#carga').waitFor({state:'detached'})
 await p.click('[data-v=circuito]')
 await p.click('[data-a=correr][data-v=carrera]')
 await p.waitForSelector('body[data-p=juego]')
 await p.evaluate(()=>{
   window.tick=()=>APP.lazo(APP.ta+1000/60)
   window.correr=(hasta,objetivo='')=>{
     const A=APP,J=A.J
     let vueltas=0
     while(A.pant==='juego'&&J.tC<hasta&&vueltas++<18000){
       if(J.fase==='fin'||(objetivo==='vuelo'&&J.yo.m.s>445&&J.yo.m.s<490)||objetivo==='cartel'||J.tC>hasta-.36){
         tick()
         const m=J.yo.m
         if(objetivo==='vuelo'&&m.tAire>.74&&m.s>464&&m.s<502)break
         if(objetivo==='cartel'&&J.eventos.at(-1)?.d?.tajo)break
         if(objetivo==='cruce'&&J.yo.fin)break
         continue
       }
       A.navegar()
       if(A.pant!=='juego')break
       J.inp=A.C.leer(1/60,J.yo.m,J.fase==='gatera')
       J.avanzar(1/60);A.hud(1/60)
       const m=J.yo.m
       if(objetivo==='vuelo'&&m.tAire>.74&&m.s>464&&m.s<502)break
       if(objetivo==='cartel'&&J.eventos.at(-1)?.d?.tajo)break
       if(objetivo==='cruce'&&J.yo.fin)break
     }
     if(A.pant==='juego')tick()
     const m=J.yo.m
     const datos={t:J.tC,s:m.s,estado:A.pant,cam:J.cam.modo,fase:J.fase,d:m.d,aire:m.tAire,marcador:document.querySelector('#gr').textContent,vol:A.op.vol}
     return datos
   }
   tick()
 })
 const avanzar=(t,obj)=>p.evaluate(([t,obj])=>correr(t,obj),[t,obj])
 const key=async k=>{await p.keyboard.press(k);await p.evaluate(()=>tick())}
 await p.keyboard.down('ArrowUp')
 let ini=await avanzar(1.33);assert.ok(ini.vol>0&&ini.s>11);console.log(ini)
 await shot('manubrio')
 await key('c')
 assert.equal(await p.evaluate(()=>APP.J.cam.modo),'persecucion')
 await avanzar(1.87);await shot('peloton')
 await key('Escape')
 assert.equal(await p.evaluate(()=>APP.pant),'pausa')
 await p.click('[data-a=repe]')
 await p.evaluate(()=>{APP.fo.v=0;APP.fo.f=APP.J.cinta.c-6;APP.fo.d=5.2;APP.fo.a=-.22;APP.fo.b=.47;APP.fo.lente=19;tick()})
 await shot('largada-repeticion')
 await p.click('[data-a=volverfoto]')
 await key('Escape')
 assert.equal(await p.evaluate(()=>APP.pant),'juego')
 for(let i=0;i<3;i++)await key('c')
 const aire=await avanzar(67,'vuelo')
 console.log(aire)
 await shot('tajo')
 console.log(await avanzar(68,'cartel'));await shot('aterrizaje')
 const fin=await avanzar(238,'cruce')
 assert.equal(fin.fase,'fin')
 const ranking=()=>p.evaluate(()=>APP.J.orden().map(c=>[c.n,c.fin,c.pts,c.faltan]))
 await shot('meta')
 const foto=await ranking()
 await p.keyboard.up('ArrowUp')
 const final=await avanzar(247)
 assert.equal(final.estado,'fin')
 await shot('clasificacion')
 const detalle=await p.evaluate(()=>({
   eventos:APP.J.eventos.map(e=>[e.t,e.d.tajo||false,e.d.dist||0,e.d.pts||0]),
   vs:APP.J.yo.vs,tiempo:APP.J.yo.fin,puesto:APP.J.orden().indexOf(APP.J.yo)+1,
   lineas:[...document.querySelectorAll('.tb .f:not(.hd)')].map(e=>e.textContent)
 }))
 const r={ini,aire,fin,final,foto,...detalle}
 console.log(detalle.lineas,detalle.vs,detalle.tiempo)
 writeFileSync(out+'/partida.json',JSON.stringify(r,null,2))
 assert.equal(detalle.vs.length,4)
 assert.ok(Math.abs(detalle.vs.reduce((a,b)=>a+b,0)-detalle.tiempo)<1e-6)
 assert.deepEqual(await ranking(),foto)
 assert.equal(detalle.lineas.length,foto.length)
 assert.equal(detalle.eventos.at(-1)[0],'fin')
 for(const [i,[nombre,t,pts,distancia]] of foto.entries()){
   assert.ok(detalle.lineas[i].includes(nombre))
   if(!t)assert.ok(detalle.lineas[i].includes(distancia+' m'))
 }
 await p.click('[data-a=repe]');await p.evaluate(()=>{for(let i=0;i<4;i++)tick()})
 await shot('llegada-repeticion')
 await p.click('[data-a=volverfoto]')
 assert.deepEqual(await ranking(),foto)
 await p.click('[data-a=reiniciar]')
 await avanzar(2.8)
 await key('r');assert.ok(await p.evaluate(()=>APP.J.yo.m.inmune>.35))
 assert.deepEqual(err,[])
 console.log('Clasificación, repeticiones de largada y final, revancha y R OK')
}finally{await b.close()}