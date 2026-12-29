// Cruces con muestras de mano y postura sintéticas. Sin cámara física.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const data=[]
try{
 for(const file of ['docs/Liza.html','Liza-Offline.html']){
  const page=await browser.newPage({offline:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(file).href+'#quieto')
  await page.waitForFunction(()=>window.LISTO,null,{timeout:150000})
  const result=await page.evaluate(()=>{
   Game.run=START();Game.st='fight';Game.modo='torneo';Game.show(null)
   Game.nuevo(RIVALS[0],{...RIVALS[0].gear},'armas',{amb:'manana'})
   const pl=Game.pl,asp=4/3,mid=asp*.5,rows=[]
   const coord=(u,v)=>({x:1-u/asp,y:v,z:0,visibility:.99})
   function muestra(u,v){
     const w=Array.from({length:21},()=>V())
     for(let j=0;j<4;j++)for(let k=0;k<4;k++)
       w[5+4*j+k].set((j-1.5)*.022,-.08-(k===3?-.024:0),0)
     return {l:w.map(q=>coord(u+q.x,v+q.y)),w}
   }
   for(const hz of [15,30,60,120])for(const lefty of [false,true]){
    const dt=1/hz,s=lefty?-1:1
    Cam.stop();Cam.reset();Cam.mode='mano';Cam.lefty=lefty;Cam.seen=true;Cam.lost=0
    Cam.cal=null;Cam.vac=false;input.mode='cam'
    let t=1000,fallos=0,robos=0,muestras=0,reusos=0
    const enviar=(u,oculta=false,lateral=.31,swap=false)=>{
      const a=muestra(mid+s*u,.5),b=muestra(mid-s*u,.57)
      let manos=oculta?[b]:muestras%2?[b,a]:[a,b]
      const p=Array(33)
      for(const lado of [-1,1]){
        const i=lado===1?12:11
        p[i]=coord(mid+.2*lado,.45)
        p[i+2]=coord(mid+lateral*lado,.65)
        p[i+4]=lado===s?(oculta?null:a.l[0]):b.l[0]
      }
      if(swap)[p[15],p[16]]=[p[16],p[15]]
      t+=dt*1000;Cam.pt=t
      // Los brazos se actualizan a menor frecuencia que las manos. Forzar
      // además la lectura del cuadro que intercambia ambas muñecas.
      if(!Cam.brazos||swap||t-Cam.brazos.t>=52){
        Cam.brazos=lecturaDeBrazos(p,asp,t,Cam.brazos)
      }else reusos++
      const ok=Cam.doHand({l:manos.map(q=>q.l),w:manos.map(q=>q.w),f:null},dt,t)
      if(oculta){if(ok)robos++;return}
      muestras++
      if(!ok||Cam.last.l!==a.l)fallos++
      if(!Cam.cal)Cam.setNeutral(Cam.raw)
      input.update(dt);pl.draw(dt)
    }
    for(let i=0;i<hz;i++)enviar(.21)
    enviar(.21,false,.31,true)
    for(let i=0;i<=hz;i++)enviar(.21-.42*i/hz)
    for(let i=0;i<6;i++)enviar(-.21,true)
    for(let i=0;i<=hz;i++)enviar(-.21+.42*i/hz)
    const codo=pl.pa[8].clone(),h=pl.pa[9].clone()
    for(let i=0;i<hz;i++)enviar(.21,false,.07)
    const codoMm=codo.distanceTo(pl.pa[8])*1000,desvioMm=h.distanceTo(pl.pa[9])*1000
    const longitudes=[7,8].map(i=>Math.abs(pl.pa[i].distanceTo(pl.pa[i+1])-pl.cu.rest[i-3].distanceTo(pl.cu.rest[i-2])))
    const pt=Cam.pt
    Cam.llega({l:[],w:[]},pt-1)
    const orden=Cam.pt===pt
    Cam.actualizarFormato(asp);Cam.actualizarFormato(9/16)
    const giro=!Cam.brazos&&!Cam.last&&!Cam.otra&&!Cam.seen&&!Cam.two&&!Cam.vel.length()
    rows.push({hz,lefty,muestras,fallos,robos,reusos,codoMm,desvioMm,longitudes,orden,giro})
   }
   return rows
  })
  data.push({file,result,errors});console.log(file);console.table(result)
  assert.deepEqual(errors,[])
  for(const row of result){
   assert.equal(row.fallos+row.robos,0)
   if(row.hz>15)assert.ok(row.reusos>0)
   assert.ok(row.giro&&row.orden&&row.codoMm>5&&row.desvioMm<.1&&Math.max(...row.longitudes)<.001)
  }
  await page.close()
 }
}finally{
 if(!process.env.MEMORIA){
  mkdirSync('informes/liza/forja-luz',{recursive:true})
  writeFileSync('informes/liza/forja-luz/brazos.json',JSON.stringify(data,null,2))
 }
 await browser.close()
}
