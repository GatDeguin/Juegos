// Comparación del render con el mismo guion de combate. Sin cámara física.
// node tools/liza-duelo-ab.mjs A.html B.html [directorio]
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const [a,b,out='informes/liza/forja-luz']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome'})
const pages=[],result={browser:browser.version(),files:[],series:[],errors:[]}
mkdirSync(out,{recursive:true})
const save=()=>writeFileSync(out+'/duelo-ab.json',JSON.stringify(result,null,2))
try{
 for(const file of [a,b]){
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  pages.push(page)
  page.on('pageerror',e=>result.errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,650))})
  await page.addInitScript(()=>{
   window.PERFIL='alto'
   window.seed=n=>{let s=n;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
   seed(323215)
  })
  await page.goto(pathToFileURL(file).href+'#quieto')
  await page.waitForFunction(()=>window.LISTO,null,{timeout:150000})
  const gpu=await page.evaluate(()=>Game.gpu)
  result.files.push({file,gpu,sha:createHash('sha256').update(readFileSync(file)).digest('hex')})
 }
 for(const clima of ['lluvia','ocaso'])for(let round=0;round<3;round++)for(const v of round%2?[1,0]:[0,1]){
  const page=pages[v]
  await page.bringToFront()
  const stats=await page.evaluate(async amb=>{
   const id=amb==='lluvia'?1:6
   seed(4100+id)
   Game.run=START();Game.lec=null;Game.modo='torneo'
   input.mode='mouse';input.keys={};input.mx=input.sx=.32;input.my=input.sy=.1;input.lean=input.duck=0
   input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8);input.lmb=input.rmb=false;input.tt=0
   Post.grano=0;Opc.sangre=false
   Game.st='fight';Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
   Game.nuevo(RIVALS[id],{...RIVALS[2].gear},'armas',{amb})
   Game.fv=1;Game.en.zz=1.25;Game.en.set('guardia');Game.en.next=.32;Game.en.colocar()
   Post.golpe=0;Post.foco=0;Post.warm=1;Game.show(null)
   Game.lec={i:0,fil:0,par:0,pun:0,hit:0,med:0}
   let k=0
   const paso=()=>{
    seed(784+k)
    Game.lec.fil=0
    const p=Game.pl,e=Game.en
    input.keys={KeyW:Math.hypot(e.x-p.x,e.zz-p.zz)>1.37,KeyA:k%150>122,KeyD:k%165>95&&k%165<110}
    input.mx=.70*Math.sin(k*.098+.4);input.my=-.12+.43*Math.cos(k*.089)
    input.lmb=k%119>61&&k%119<80;input.rmb=k%119>29&&k%119<51
    Game.tick(1/60,Game.clock*1000);k++
   }
   const gl=renderer.getContext(),raf=()=>new Promise(r=>requestAnimationFrame(r))
   const inicio=performance.now()
   for(let i=0;i<32;i++){paso();dibujar(1/60)}
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
   await raf();await raf()
   const t0=performance.now(),frames=[],cpu=[],ram=()=>performance.memory?.usedJSHeapSize
   let last=t0,mem=ram()
   do{
    await raf()
    const now=performance.now()
    frames.push(now-last);last=now
    while(k<32+Math.min(1200,Math.round((now-t0)*.06)))paso()
    dibujar(1/60)
    cpu.push(performance.now()-now)
   }while(last-t0<20000)
   const sorted=frames.slice().sort((x,y)=>x-y)
   const p=q=>sorted[Math.ceil(q*sorted.length)-1],avg=x=>x.reduce((a,b)=>a+b,0)/x.length
   return {ms:last-t0,warm:t0-inicio,frames:frames.length,fps:1000/avg(frames),p50:p(.5),p95:p(.95),
     p99:p(.99),max:p(1),low:1000/avg(sorted.slice(-Math.ceil(.01*frames.length))),over50:frames.filter(v=>v>50).length,
     cpu:avg(cpu),memory:[mem,ram()],draws:renderer.info.render.calls,tri:renderer.info.render.triangles,
     gl:gl.getError(),state:Game.st,size:[canvas.width,canvas.height],steps:k,tip:Game.pl.blade.t.toArray()}
  },clima)
  result.series.push({clima,round,v,...stats});save()
  console.log(clima,round,v,stats.fps,stats.p95,stats.state,stats.gl)
  assert.equal(stats.gl,0);assert.equal(stats.state,'fight');assert.deepEqual(stats.size,[1280,720])
  assert.deepEqual(result.errors,[])
 }
}finally{save();await browser.close()}
