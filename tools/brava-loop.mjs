// node tools/brava-loop.mjs [commit de referencia] [nombre de la ronda]
// The candidate stays in QA until the developer reviews both views and promotes it.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import * as esbuild from 'esbuild'
import {buildBrava} from './brava.mjs'
import {motion,checkMotion,segments,samples,aerial} from './brava-motion.mjs'
import {blind} from './brava-blind.mjs'
import {drive} from './brava-cases.mjs'

const [base='HEAD',name='serie-'+Date.now()]=process.argv.slice(2)
assert.match(base,/^(?:HEAD|[a-f0-9]{7,40})$/i)
assert.match(name,/^[\w-]+$/)
const dir='qa/brava/'+name+'/'
const git=(...args)=>execFileSync('git',args,{maxBuffer:24*1024*1024})
const ref=git('rev-parse','--verify',base+'^{commit}').toString().trim()
const old=git('show',ref+':docs/Brava.html')
mkdirSync('qa/brava',{recursive:true})
mkdirSync(dir)
writeFileSync(dir+'antes.html',old)
buildBrava({esbuild,modules:process.env.GAMES_DEPS||'node_modules',webFile:dir+'ahora.html'})
const routeNames=['normal','dificil','reserva','grab']
const cases=[[360,'Giro'],[450,'Entrada'],[540,'Tubo'],[690,'Salida'],[901,'Despegue'],[923,'Grab'],[960,'Recepción'],[1320,'Segundo tubo'],[2100,'Último tubo']]
const errors=[],runs=[]
const browser=await chromium.launch({channel:'chrome'})
try{
 for(const id of ['antes','ahora']){
   const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
   await p.goto(pathToFileURL(dir+id+'.html').href+'#qa')
   await p.waitForFunction(()=>window.brava)
   const traces={}
   for(const mode of routeNames){
     const route=await p.evaluate(([source,mode])=>{
       const sample=eval('('+source+')')
       if(brava.mode==='home'){
         document.querySelector('#keyboard').click()
         document.querySelector('#start').click()
       }else document.querySelector('#restart').click()
       for(let n=0;n<2700&&brava.mode==='ride';n++)brava.advance(sample(brava.state,mode))
       // Only compare the physical trajectory and scoring. Rendering may add pose fields.
       return brava.history.map(s=>[s.tick,s.x,s.d,s.speed,s.air,s.touch,s.landed,s.grabs,s.score,s.failed,s.done])
     },[String(drive),mode])
     assert.equal(route.length,2701,mode)
     assert.equal(route.at(-1).at(-1),true,mode)
     traces[mode]=createHash('sha256').update(JSON.stringify(route)).digest('hex')
   }
   const {pictures,replay,shutter}=await p.evaluate(({cases,id})=>{
     const canvas=document.querySelector('#world')
     const gl=canvas.getContext('webgl2')
     const read=()=>{
       const rgba=new Uint8Array(canvas.width*canvas.height*4)
       gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
       return rgba
     }
     const grab=(tick,pov)=>{
       brava.draw(brava.history[tick],pov)
       return canvas.toDataURL('image/jpeg',.94).split(',')[1]
     }
     const shots=cases.flatMap(([tick])=>[grab(tick,false),grab(tick,true)])
     // Hardware MSAA and alpha blending vary slightly even between consecutive
     // draws of the same state. Compare the raw samples before JPEG compression.
     grab(540,true)
     const first=read()
     grab(540,true)
     const control=read()
     grab(923,false)
     grab(540,true)
     const replay=read()
     function error(rgba){
       let sum=0,large=0
       for(let i=0;i<first.length;i++){
         const d=Math.abs(first[i]-rgba[i])
         sum+=d
         if(d>8)large++
       }
       return {mean:sum/first.length,large}
     }
     // Independent CPU integration in linear light. Test the output of
     // the actual export shader after rendering an unrelated camera.
     const shutter=[]
     if(id==='ahora')for(const [tick,pov] of [[540,true],[923,false]]){
       const a=brava.history[tick],b=brava.history[tick+1]
       const light=Array.from({length:256},(_,j)=>{
         const v=j/255
         return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
       })
       const sum=new Float64Array(Math.ceil(canvas.width*canvas.height/47)*3)
       for(let j=0;j<8;j++){
         brava.draw(brava.between(a,b,(j+.5)/32),pov,true)
         const data=read()
         let k=0
         for(let m=0;m<data.length;m+=4*47)for(let c=0;c<3;c++)sum[k++]+=light[data[m+c]]/8
       }
       grab(pov?923:540,!pov)
       brava.expose(a,b,pov,true)
       const data=read()
       let k=0,delta=0,large=0
       for(let m=0;m<data.length;m+=4*47)for(let c=0;c<3;c++){
         const v=sum[k++],target=255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)
         const difference=Math.abs(data[m+c]-target)
         delta+=difference
         if(difference>2)large++
       }
       shutter.push({tick,pov,channels:k,mae:delta/k,large})
       shots.push(canvas.toDataURL('image/jpeg',.94).split(',')[1])
     }
     return {pictures:shots,replay:{consecutive:error(control),afterSeek:error(replay)},shutter}
   },{cases,id})
   pictures.forEach((jpg,i)=>{
     const bytes=Buffer.from(jpg,'base64')
     assert.ok(bytes.length>50000,'Imagen vacía')
     writeFileSync(dir+id+'-'+i+'.jpg',bytes)
   })
   runs.push({id,p,traces,replay,shutter,timings:[]})
 }
 // Alternate which build runs first to avoid always measuring the same one cold.
 for(const order of [[0,1],[1,0],[0,1]]){
   for(const index of order){
     const {p,timings}=runs[index]
     await p.bringToFront()
     timings.push(await p.evaluate(async()=>{
       const next=()=>new Promise(requestAnimationFrame)
       const dt=[]
       let previous=await next()
       for(let i=-45;i<135;i++){
         const n=i+45
         brava.draw(brava.history[336+n*2],n%60>=30)
         const t=await next()
         if(i>=0)dt.push(t-previous)
         previous=t
       }
       dt.sort((a,b)=>a-b)
       return {p50:+dt[67].toFixed(1),p95:+dt[128].toFixed(1),over33:dt.filter(t=>t>33.3).length}
     }))
   }
 }
 for(const run of runs)run.motion=await motion(run,dir)
 await blind(browser,dir,ref)
}finally{await browser.close()}
const median95=run=>run.timings.map(t=>t.p95).sort((a,b)=>a-b)[1]
const report={ref,errors,runs:runs.map(({id,traces,timings,replay,motion,shutter})=>({id,traces,timings,replay,motion,shutter}))}
writeFileSync(dir+'serie.json',JSON.stringify(report,null,2))
writeFileSync(dir+'comparar.html',`<!doctype html><html lang="es"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>BRAVA · Comparación de cámaras</title>
<style>
*{box-sizing:border-box}body{background:#071b21;color:#f8f4e9;font:16px system-ui;margin:2.4vw auto;width:min(95vw,1280px)}
header,nav,footer{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header{justify-content:space-between}
h1{font:bold italic clamp(1.6rem,4vw,3rem) system-ui;margin:0}nav{margin:15px 0;gap:5px}
button{border:1px solid #76939966;color:inherit;background:#0a282f;border-radius:7px;padding:10px;font:bold 14px system-ui;cursor:pointer}
button[aria-pressed=true]{background:#9ef2d8;color:#07242c}figure{position:relative;margin:0;aspect-ratio:16/9;overflow:hidden}
img,figure input{width:100%;position:absolute;inset:0}figure input{margin:0;height:100%;opacity:0;cursor:ew-resize}
figure:focus-within{outline:3px solid #ff7648}#line{position:absolute;height:100%;width:2px;background:white;pointer-events:none}
figcaption{position:absolute;top:10px;background:#00171fbb;padding:6px 10px;font-weight:bold}
footer{margin-top:10px;justify-content:space-between;color:#c2d5d7;font-size:14px}
section{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:15px}#timeline{flex:1;min-width:130px;accent-color:#ff7452}
[hidden]{display:none!important}#crops{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#crops div{aspect-ratio:16/9;background-size:400% 400%;border-radius:4px;position:relative}
#crops small{position:absolute;inset:auto auto 0 0;background:#00171fdd;padding:4px}
#area{position:absolute;outline:2px solid #9ef2d8;width:25%;height:25%;pointer-events:none}
#crops div:nth-child(3n+2){outline:2px solid #ff7452}#readout{max-width:78ch}
@media(max-width:600px){#crops small{font-size:10px;padding:2px}}
</style><header><h1>BRAVA</h1><div><button id="third">Tercera persona</button> <button id="first">POV</button></div></header>
<nav></nav><figure><img id="after" alt="Versión actual"><img id="before" alt="Versión anterior"><figcaption style="left:10px">Antes</figcaption>
<figcaption style="right:10px">Ahora</figcaption><div id="line"></div><div id="area" hidden></div><input aria-label="Porcentaje de imagen anterior" type="range" value="50"></figure>
<section><button id="mode" aria-pressed="false">En movimiento</button><span id="shots"></span><button id="play" hidden>Reproducir</button>
<button id="exitView" hidden>Ver menor apertura</button><button id="peak" hidden>Revisar cambio local</button><input id="timeline" aria-label="Fotograma" type="range" value="0" min="0" max="${samples-1}" hidden></section>
<aside id="review" hidden><p id="readout"></p><div id="crops"></div></aside>
<footer><strong></strong><a style="color:#8bf2d9" href="ciega.html">Prueba a ciegas</a><span>Arrastrá para comparar · Controles simulados</span></footer>
<script>
const apertures=${JSON.stringify(runs[1].motion.map(s=>s.openingTick))}
const exitView=document.getElementById('exitView')
exitView.onclick=()=>{
 stop()
 timeline.value=(apertures[shot*2+view]-clips[shot][0])/4
 show()
}
const markers=${JSON.stringify(runs[1].motion.map(s=>s.worstLocal))}
const review=document.getElementById('review'),area=document.getElementById('area'),peak=document.getElementById('peak')
const frames=${JSON.stringify(cases)},nav=document.querySelector('nav'),slider=document.querySelector('input')
const clips=${JSON.stringify(segments)},total=${samples}
const mode=document.querySelector('#mode'),timeline=document.querySelector('#timeline')
const play=document.querySelector('#play'),shots=document.querySelector('#shots')
let view=0,frame=2,timer=null,moving=false,shot=1
const stop=()=>{clearInterval(timer);timer=null;play.textContent='Reproducir'}
clips.forEach(([,title],j)=>{
 const button=document.createElement('button')
 button.textContent=title
 button.onclick=()=>{shot=j;timeline.value=0;show()}
 shots.append(button)
})
mode.onclick=()=>{stop();moving=!moving;show()}
play.onclick=()=>{
 if(timer){stop();return}
 play.textContent='Pausa'
 timer=setInterval(()=>{timeline.value=(+timeline.value+1)%total;show()},1000/15)
}
timeline.oninput=()=>{stop();show()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
peak.onclick=()=>{
 stop()
 if(!review.hidden){show();return}
 const id=shot*2+view,{i,x,y,value}=markers[id]
 timeline.value=i;show()
 const left=Math.min(.75,Math.max(0,(x+.5)/16-.125))
 const top=Math.min(.75,Math.max(0,(y+.5)/12-.125))
 area.style.left=left*100+'%';area.style.top=top*100+'%'
 review.hidden=area.hidden=false;peak.textContent='Cerrar detalle'
 document.querySelector('#readout').textContent='Mayor variación local de esta toma en la versión actual. Se desvió '+value.toFixed(1).replace('.',',')+' niveles de brillo respecto de los dos cuadros vecinos. Revisá si pasa algo por delante o si la luz parpadea.'
 const crops=document.getElementById('crops')
 crops.replaceChildren()
 for(const which of ['antes','ahora'])for(const j of [i-1,i,i+1]){
   const cell=document.createElement('div'),label=document.createElement('small')
   cell.style.backgroundImage='url('+which+'-motion-'+id+'-'+j+'.jpg)'
   cell.style.backgroundPosition=(left/.75*100)+'% '+(top/.75*100)+'%'
   label.textContent=(which==='antes'?'Antes':'Ahora')+' · '+(j+1)
   cell.append(label);crops.append(cell)
 }
 review.scrollIntoView({block:'nearest'})
}
function show(){
 review.hidden=area.hidden=true;peak.hidden=!moving
 exitView.hidden=!moving||clips[shot][0]===${aerial}
 peak.textContent='Revisar cambio local'
 const index=moving?'motion-'+(shot*2+view)+'-'+timeline.value:frame*2+view
 mode.setAttribute('aria-pressed',moving)
 nav.style.display=moving?'none':'flex'
 shots.hidden=timeline.hidden=play.hidden=!moving
 const [tick,title]=moving?clips[shot]:frames[frame]
 Array.from(shots.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===shot))
 document.querySelector('#after').src='ahora-'+index+'.jpg'
 document.querySelector('#before').src='antes-'+index+'.jpg'
 document.querySelector('strong').textContent=title+'  ·  '+((tick+(moving?4*timeline.value:0))/60).toFixed(2).replace('.',',')+' s'
 Array.from(nav.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===frame))
 for(const [i,b] of document.querySelectorAll('header button').entries())b.setAttribute('aria-pressed',i===view)
}
frames.forEach(([,label],i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>{frame=i;show()};nav.append(b)})
document.querySelector('#first').onclick=()=>{view=1;show()}
document.querySelector('#third').onclick=()=>{view=0;show()}
slider.oninput=()=>{document.querySelector('#before').style.clipPath='inset(0 '+(100-slider.value)+'% 0 0)';document.querySelector('#line').style.left=slider.value+'%'}
show();slider.oninput()
</script></html>`)
console.log(dir+'comparar.html',runs.map(r=>[r.id,r.timings,median95(r)]))
assert.deepEqual(errors,[])
for(const {replay} of runs){
 for(const sample of Object.values(replay)){
   assert.ok(sample.mean<.005&&sample.large<250,'La imagen de la repetición no es estable')
 }
}
assert.equal(runs[1].shutter.length,2)
for(const sample of runs[1].shutter){
 assert.ok(sample.mae<.5&&sample.large<sample.channels*.001,'Exposición incorrecta al cambiar de vista')
}
checkMotion(runs.map(r=>r.motion))
assert.deepEqual(runs[0].traces,runs[1].traces,'Cambió la trayectoria o el puntaje')
assert.ok(median95(runs[1])<=1.15*median95(runs[0]),'Revisar coste de renderizado')
for(const test of ['test-brava.mjs','test-brava-agua.mjs','test-brava-grab.mjs','test-brava-realismo.mjs','test-brava-ola.mjs','test-brava-contacto.mjs']){
 execFileSync(process.execPath,['tools/'+test,'--unit'],{stdio:'inherit'})
}
console.log('Controles críticos aprobados. Revisá ambas cámaras antes de integrar la ronda.')
