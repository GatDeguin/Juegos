// Partido sin datos previos. Impulsos de teclado con el reloj de simulación
// acelerado. La segunda mitad del ensayo prepara dos posesiones de desempate.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {FILE='Pique-Offline.html',ESTUDIO_OUT='qa/pique-partido',SEMILLA=842}=process.env
mkdirSync(ESTUDIO_OUT,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-220))})
 await page.goto(pathToFileURL(FILE).href+'?q=alto')
 await page.waitForFunction(()=>window.PIQUE?.listo,null,{timeout:100000})
 await page.evaluate(async seed=>{
   const g=PIQUE
   g.manual=true;g.ctl='kb'
   const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   Math.random=rng;g.semilla(rng)
   await g.inicia('club',()=>new g.Tutorial())
   await g.temporada(0)
   window.estado=()=>{const p=g.P,j=g.yo,r=g.riv
    return {q:p.q,balon:j.tiene,t:+p.t.toFixed(2),rel:+p.rel.toFixed(2),p24:+p.p24.toFixed(2),pa:p.pa,pb:p.pb,f:p.fase,modo:g.modo,oro:p.oro,pose:j.est,otro:r.est,rival:p.rival,
     d:Math.hypot(j.a.pos[0]-r.a.pos[0],j.a.pos[1]-r.a.pos[1]),ar:Math.hypot(...j.a.pos),fuera:p.pausa>0,cam:g.cam,k:g.REC.k,rep:g.rep?.c,stats:p.s}
   }
 },Number(SEMILLA))
 const shoot=async name=>{await page.evaluate(()=>PIQUE.pinta(0));await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('#velo')).opacity)<.01);await page.screenshot({path:ESTUDIO_OUT+'/'+name+'.jpg',quality:92})}
 const input=page.keyboard
 const paso=async s=>page.evaluate(t=>{const g=PIQUE;g.pinta(0);g.avanza(t);g.pinta(0);return estado()},s)
 const est=()=>page.evaluate(()=>estado())
 await input.press('c')
 let q=await paso(.75);assert.equal(q.cam,'tv');assert.equal(q.rival,'r8')
 await shoot('abre')
 await input.press('p');assert.equal((await est()).modo,'pausa')
 await page.getByRole('button',{name:'Seguir',exact:true}).click()
 const marcadores=[],reps=[],muestras=[]
 const revisar=async()=>{
   const nombres=[]
   const previo=await page.evaluate(()=>({m:[PIQUE.P.pa,PIQUE.P.pb,PIQUE.P.rel],red:PIQUE.sede.red.P.map(p=>p.slice())}))
   if(!reps.length){
     await page.locator('#repp').click()
     await page.evaluate(()=>{
       const g=PIQUE,buf=g.REC
       let best=100,at=0
       for(let i=0;i<buf.k;i++){
         const p=buf.f[(buf.i-buf.k+i+buf.n)%buf.n].p[0][0]
         const d=Math.hypot(p[0],p[1],p[2]-3.05)
         if(d<best){at=i;best=d}
       }
       const el=document.querySelector('#rept')
       el.value=at;el.dispatchEvent(new Event('input'))
     })
     const integridad=await page.evaluate(()=>{
       const g=PIQUE,r=g.rep,t=r.t
       const lee=t=>{r.t=t;g.pinta(0);return {p:g.fr.p[0][0].slice(),red:g.sede.red.P.map(a=>a.slice()),m:g.fr.tablero?.pa}}
       const medio=lee(t-.5),a=lee(t-1),b=lee(t)
       const err=Math.hypot(...medio.p.map((x,i)=>x-(a.p[i]+b.p[i])*.5))
       return {err,moneda:b.m,red:medio.red}
     })
     console.log('Interpolación del balón, error en metros',integridad.err,'tablero',integridad.moneda,
       'máx. desplazamiento de la red viva al rebobinar',Math.max(...integridad.red.flatMap((a,i)=>a.map((x,j)=>Math.abs(x-previo.red[i][j])))))
     if(!process.env.MEDIR){
       assert.ok(integridad.err<1e-6)
       assert.notEqual(integridad.moneda,undefined)
       assert.deepEqual(integridad.red,previo.red)
     }
     for(let i=0;i<5;i++){
       nombres.push((await est()).rep)
       await shoot('rep-'+nombres.at(-1))
       await page.locator('#repc').click()
     }
     assert.equal(new Set(nombres).size,5)
     await page.locator('#repv').click()
     await page.locator('#repp').click()
   }
   reps.push((await est()).rep)
   await page.locator('#repx').click()
   assert.deepEqual(await page.evaluate(()=>[PIQUE.P.pa,PIQUE.P.pb,PIQUE.P.rel]),previo.m)
   return paso(.02)
 }
 let asegura=0,intentos=0
 for(let i=0;i<590;i++){
    muestras.push(q)
    const m=q.pa+'–'+q.pb
    if(marcadores.at(-1)!==m){console.log(m,q.t,q.rel);marcadores.push(m)}
    if(q.modo==='fin'||q.f==='fin')break
    if(q.modo==='rep'){q=await revisar();continue}
    if(q.f==='corte'){await page.waitForFunction(()=>PIQUE.P.fase!=='corte');q=await paso(.64);continue}
    if(q.f==='vivo'&&!q.fuera&&q.balon&&q.pose==='dribla'){
      if(intentos===0){await input.press('e');await paso(.73)}
      await input.down('Space')
      q=await paso(34/60)
      if(intentos===0)await shoot('tiro')
      await input.up('Space')
      q=await paso(.20);intentos++
    }else if(q.f==='vivo'&&!q.fuera&&!q.balon){
      if(!asegura){await shoot('marca');asegura=1}
      if(q.otro==='tiro'){await input.down('Space');await paso(.3);await input.up('Space')}
      if(q.d<1.8)await input.press('e')
      await input.down('w');await paso(.2);await input.up('w')
      q=await paso(.12)
    }else q=await paso(q.f==='muerta'?.23:.235)
 }
 await page.waitForFunction(()=>PIQUE.modo==='fin',null,{timeout:4200})
 await page.evaluate(()=>PIQUE.pinta(.45))
 await shoot('fin')
 const fin=await page.locator('#finp').innerText()
 console.log('Fin',fin,marcadores,reps)
 assert.ok(fin.includes(q.pa+'')&&fin.includes(q.pb+''))
 assert.ok(q.stats.tiros>0&&q.stats.goles<=q.stats.tiros)
 assert.ok(q.oro||Math.max(q.pa,q.pb)>=11||q.rel===0)
 writeFileSync(ESTUDIO_OUT+'/partido.json',JSON.stringify({fin,marcadores,reps,muestras}))
 // Dos lanzamientos reales tras preparar cada posesión. Sin tocar la pelota
 // en vuelo, el indicador de gol ni la puntuación posterior a los tiros.
 await page.evaluate(async()=>{const g=PIQUE;await g.temporada(0);g.cam='tv';g.P.pa=2;g.P.pb=4;g.P.rel=1.1})
 for(let i=0;i<2;i++){
   await page.evaluate(()=>{const g=PIQUE;g.P.posesion('yo',true);g.riv.pon(-2,-4,0);g.semilla(()=>.5)})
   await paso(.65); await input.down('Space')
   await paso(34/60);await input.up('Space')
   for(let t=0;t<50;t++){
     q=await paso(.2)
     if(q.modo==='rep')q=await revisar()
     if(q.f==='fin'||q.modo==='fin'||q.f==='corte')break
   }
   console.log('Cierre',q.pa,q.pb,q.oro,q.f,q.rel)
   if(!i){
     assert.ok(q.pa===4&&q.pb===4&&q.oro&&q.rel===0)
     await page.waitForFunction(()=>PIQUE.P.fase!=='corte')
     await shoot('oro')
   }
 }
 assert.ok(q.oro&&q.pa===6&&q.pb===4)
 await page.waitForFunction(()=>PIQUE.modo==='fin',null,{timeout:4200})
 await shoot('fin-oro')
 assert.ok((await page.locator('#finp').innerText()).includes('Ganaste'))
 assert.ok(reps.length&&reps.includes('red'))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
