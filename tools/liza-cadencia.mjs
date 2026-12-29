// Bucle de juego a tiempo real con entrada por reloj y control de perfil.
// node tools/liza-cadencia.mjs anterior.html docs/Liza.html informes/liza/fluidez ultra
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const [a,b,out='informes/liza/fluidez',perfil='ultra',ancho='1280',alto='720']=process.argv.slice(2)
const width=+ancho,height=+alto
const versiones=b==='-'?[a]:[a,b]
const browser=await chromium.launch({channel:'chrome'})
const pages=[],result={browser:browser.version(),perfil,width,height,files:[],series:[],errors:[]}
mkdirSync(out,{recursive:true})
const save=()=>writeFileSync(out+'/cadencia-'+perfil+'-'+width+'.json',JSON.stringify(result,null,2))
// El pulso es independiente de Chrome. Sólo da contexto, nunca se
// restan pausas ni se elimina una vuelta por la duración de un cuadro.
let previo=performance.now(),pulso=[]
const reloj=setInterval(()=>{
 const ahora=performance.now(),dt=ahora-previo
 if(dt>35)pulso.push([Date.now(),+dt.toFixed(1)])
 previo=ahora
},10)
reloj.unref()
try{
 for(const file of versiones){
  const page=await browser.newPage({offline:true,viewport:{width,height}})
  pages.push(page)
  page.on('pageerror',e=>result.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,650))})
  await page.addInitScript(perfil=>{
   window.PERFIL=perfil
   window.seed=n=>{let s=n;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
   seed(323215)
  },perfil)
  const start=performance.now()
  await page.goto(pathToFileURL(file).href+'#quieto')
  await page.waitForFunction(()=>window.LISTO,null,{timeout:150000})
  const gpu=await page.evaluate(()=>{
   document.addEventListener('click',()=>Snd.init(),{once:true})
   return Game.gpu
  })
  await page.mouse.click(1,1)
  result.files.push({file,gpu,load:performance.now()-start,sha:createHash('sha256').update(readFileSync(file)).digest('hex')})
 }
 const climas=(process.env.LIZA_CLIMAS||'lluvia,ocaso').split(',')
 for(const clima of climas)for(let round=0;round<3;round++)for(const v of versiones.length===1?[0]:round%2?[1,0]:[0,1]){
  const page=pages[v]
  await page.bringToFront()
  pulso=[]
  const stats=await page.evaluate(async amb=>{
   const inicio=performance.now()
   const id=amb==='lluvia'?1:6
   seed(4100+id)
   Game.run=START();Game.lec=null;Game.modo='torneo'
   input.mode='mouse';input.keys={};input.mx=input.sx=.32;input.my=input.sy=.1;input.lean=input.duck=0
   input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8);input.lmb=input.rmb=false;input.tt=0
   Post.grano=1;Opc.sangre=true
   Game.st='fight';Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
   Game.nuevo(RIVALS[id],{...RIVALS[2].gear},'armas',{amb})
   Game.fv=1;Game.en.zz=1.25;Game.en.set('guardia');Game.en.next=.32;Game.en.colocar()
   Post.golpe=0;Post.foco=0;Post.warm=1;Game.show(null)
   Game.lec={i:0,fil:0,par:0,pun:0,hit:0,med:0}

   const entrada=k=>{
    seed(784+k)
    Game.lec.fil=0
    const p=Game.pl,e=Game.en
    input.keys={KeyW:Math.hypot(e.x-p.x,e.zz-p.zz)>1.37,KeyA:k%150>122,KeyD:k%165>95&&k%165<110}
    input.mx=.70*Math.sin(k*.098+.4);input.my=-.12+.43*Math.cos(k*.089)
    input.lmb=k%119>61&&k%119<80;input.rmb=k%119>29&&k%119<51

   }
   const gl=renderer.getContext(),raf=window.requestAnimationFrame
   const siguiente=()=>new Promise(r=>raf.call(window,r))
   for(let i=0;i<32;i++){entrada(i);Game.tick(1/60,Game.clock*1000);dibujar(1/60)}
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
   await siguiente()
   // #quieto deja el reloj en manos del ensayo. Sólo interceptamos el
   // reenvío de loop, para que haya exactamente una llamada por aviso.
   window.requestAnimationFrame=fn=>fn===loop?0:raf.call(window,fn)
   const frames=[],cpu=[],rafMs=[],largos=[],ram=()=>performance.memory?.usedJSHeapSize
   const mem=ram(),n=renderer.info.programs.length
   let ts=await siguiente()
   last=ult=ts
   const t0=performance.now(),base=Date.now()
   let ant=t0,fin=t0,minScale=Post.scale,tri=0,draws=0
   try{
    do{
      const t=await siguiente(),now=performance.now()
      const dt=now-ant
      frames.push(dt);rafMs.push(t-ts)
      if(dt>25)largos.push([+(now-t0).toFixed(1),+dt.toFixed(1),+(cpu.at(-1)||0).toFixed(1),renderer.info.programs.length])
      ant=fin=now;ts=t
      entrada(32+Math.round((now-t0)*.06))
      loop(t)
      cpu.push(performance.now()-now)
      tri+=renderer.info.render.triangles;draws+=renderer.info.render.calls
      minScale=Math.min(minScale,Post.scale)
    }while(fin-t0<20000)
   }finally{window.requestAnimationFrame=raf}
   const sorted=frames.slice().sort((a,b)=>a-b),j=cpu.slice().sort((a,b)=>a-b)
   const pct=(q,a=sorted)=>a[Math.ceil(q*a.length)-1],avg=x=>x.reduce((a,b)=>a+b,0)/x.length
   return {base,ms:fin-t0,warm:t0-inicio,frames:frames.length,fps:1000/avg(frames),p50:pct(.5),p95:pct(.95),
     p99:pct(.99),max:pct(1),low:1000/avg(sorted.slice(-Math.ceil(.01*frames.length))),
     over16:frames.filter(v=>v>1000/60).length,over25:largos.length,over50:frames.filter(v=>v>50).length,
     raf25:rafMs.filter(v=>v>25).length,largos,cpu:avg(cpu),cpuP95:pct(.95,j),cpuMax:pct(1,j),
     memory:[mem,ram()],draws:draws/frames.length,tri:tri/frames.length,programas:[n,renderer.info.programs.length],
     gl:gl.getError(),state:Game.st,size:[canvas.width,canvas.height],minScale,perfil:Post.q.nombre,
     sonido:Snd.ctx?.state,fov:camera.fov,sombra:Mundo.sun.shadow.mapSize.x,msaa:Post.main.samples,
     publico:Mundo.crowd.sets.reduce((s,q)=>s+q.activos,0),charco:Mundo.uG.uRef.value}
  },clima)
  const latidos=pulso.filter(([t])=>t>stats.base&&t<=stats.base+stats.ms).map(([t,d])=>[t-stats.base,d])
  result.series.push({clima,round,v,...stats,latidos});save()
  console.log(clima,round,v,stats.fps.toFixed(2),stats.p95.toFixed(2),stats.max.toFixed(1),stats.over50,stats.raf25,stats.programas,stats.sonido,stats.minScale,latidos.length)
  assert.equal(stats.gl,0);assert.equal(stats.state,'fight');assert.ok(stats.ms>=20000)
  if(v===versiones.length-1){assert.deepEqual(stats.size,[width,height]);assert.equal(stats.minScale,1)}
  assert.deepEqual(result.errors,[])
 }
}finally{clearInterval(reloj);save();await browser.close()}
