import fs from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {sections} from '../src/torrente/course.mjs'
const root=process.argv[2]||'qa/torrente/20261226-RSI01'
const read=f=>JSON.parse(fs.readFileSync(join(root,f),'utf8'))
const sets=['antes','despues'].map(key=>{
 const {errors,results}=read(key+'/rendimiento-alto.json')
 assert.deepEqual(errors,[])
 assert.equal(results.length,3)
 return results.map((r,i)=>{
  const raw=read(key+'/datos-alto-'+i+'.json')
  assert.ok(r.spans.slice(1).every(s=>s.seconds>=20))
  assert.ok(r.passed===27&&r.hit===0)
  return {spans:r.spans,raw}
 })
})
const html=`<!doctype html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Torrente · Rendimiento de los descensos</title>
<style>
*{box-sizing:border-box}body{font:16px/1.5 system-ui;color:#ebf8fa;background:#06151c;margin:0}main{max-width:1160px;margin:auto;padding:20px 4vw 56px}h1{font-size:clamp(26px,4vw,42px);letter-spacing:-.045em;line-height:1.1;margin:24px 0 8px}h2{font-size:20px;margin:20px 0 0}nav,header,.legend{display:flex;justify-content:space-between;gap:12px;align-items:center;flex-wrap:wrap}header{padding-bottom:12px;border-bottom:1px solid #31505b}strong{font-weight:950;font-size:22px;font-style:italic;letter-spacing:-.055em}a{color:#dcfa75}p,small{color:#b5cbd4;max-width:80ch;margin:.55em 0 1em}select{color:inherit;background:#0c252e;border:1px solid #628087;font:inherit;border-radius:6px;padding:5px 7px}.legend{justify-content:flex-start;margin:16px 0 0}label{display:flex;align-items:center;gap:.6em}.scroller{overflow-x:auto}table{font-size:15px;font-variant-numeric:tabular-nums;border-collapse:collapse;width:100%;white-space:nowrap}td,th{padding:8px 11px;text-align:right;border-bottom:1px solid #2b4653}th:first-child,td:first-child{text-align:left;padding-left:0}th{font-weight:500;color:#bad4dc}strong,.after{color:#ff884b}.before{color:#83d9e1}canvas{display:block;width:100%;height:266px;cursor:crosshair}output{font-variant-numeric:tabular-nums;display:block;min-height:3em;font-size:.95em}input{width:100%;accent-color:#ff884b}b{font-weight:740}
</style><main>
<header><strong>TORRENTE</strong><nav><a href="comparar.html">Comparar las tomas</a><a href="RSI.md">Informe</a></nav></header>
<h1>Tiempo por cuadro en el río</h1>
<p>Las líneas muestran cuánto tardó cada cuadro en aparecer. Un cuadro de 16,7 ms corresponde a 60 FPS. Las subidas indican demoras. El eje vertical es logarítmico para mostrar también las pausas largas.</p>
<nav><label>Pasada <select id="run"><option>1</option><option>2</option><option>3</option></select></label>
<label>Tramo <select id="region"><option>Todo el río</option><option>0 – 600 m</option><option>600 – 1200 m</option><option>1200 – 1800 m</option><option>1800 – 2400 m</option></select></label></nav>
<div class="legend"><b class="before">━ Antes</b><b class="after">━ Después</b></div>
<canvas aria-label="Tiempo por cuadro en milisegundos por posición en la carrera"></canvas>
<input id="distance" aria-label="Distancia en metros" type="range" min="0" max="2400" value="320">
<output></output>
<div class="scroller"><table><thead><tr><th>Pasada</th><th>FPS</th><th>1 % bajo</th><th>p50</th><th>p95</th><th>p99</th><th>Peor</th><th>&gt; 33,4 ms</th></tr></thead><tbody></tbody></table></div>
<h2>Cómo leer la prueba</h2>
<p>La tabla reúne las tres pasadas para el tramo que elegiste. p95 es el tiempo en milisegundos que cubre el 95 % de los cuadros. El 1 % bajo expresa en FPS el ritmo del 1 % de los cuadros más lentos. La última columna cuenta intervalos largos.</p>
<p>Chrome 159 · Windows · GeForce RTX 3060 Ti · 1280 × 720 · Gráficos completos. Tres partidas por versión con la misma estrategia automática, sin webcam y con la red desactivada. Las demoras incluyen el navegador y la carga del equipo durante la prueba.</p>
</main>
<script>
const sets=${JSON.stringify(sets)},sections=${JSON.stringify(sections)}
const get=s=>document.querySelector(s),canvas=get('canvas'),ctx=canvas.getContext('2d'),range=get('#distance'),run=get('#run'),region=get('#region')
const fmt=n=>n.toFixed(1).replace('.',','),x0=46
let w=0,h=0,from=0,to=2400
function draw(){
 const a=region.selectedIndex
 from=a?600*(a-1):0;to=a?from+600:2400
 range.min=from;range.max=to
 const pos=+range.value, pass=run.selectedIndex
 w=canvas.clientWidth;h=canvas.clientHeight
 const ratio=devicePixelRatio||1
 canvas.width=w*ratio;canvas.height=h*ratio;ctx.scale(ratio,ratio)
 const x=m=>x0+(w-x0-21)*(m-from)/(to-from), y=t=>h-30-Math.log2(Math.max(4,t)/4)*(h-55)/9
 ctx.font='12px system-ui';ctx.lineWidth=1
 const line=(ax,ay,bx,by,col)=>{ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.strokeStyle=col;ctx.stroke()}
 ctx.fillStyle='#bcd5dc';ctx.textAlign='right'
 for(const t of [8,16.7,33.4,66.7,125,250,500,1000,2000]){
  line(x0,y(t),x(to),y(t),t===16.7?'#a6c0c8':'#203c46')
  ctx.fillText(String(t).replace('.',','),x0-6,y(t)+4)
 }
 ctx.textAlign='center'
 for(let i=0;i<=4;i++){
  const m=from+i*(to-from)/4
  ctx.fillText(m,x(m),h-7)
 }
 const readings=[]
 sets.forEach((group,idx)=>{
  const values=group[pass].raw
  ctx.beginPath();ctx.lineWidth=1
  let highest=0
  for(const [m,t] of values){
   if(m<from||m>to)continue
   if(Math.abs(m-pos)<=2)highest=Math.max(highest,t)
   ctx.lineTo(x(m),y(t))
  }
  ctx.strokeStyle=idx?'#ff884bd9':'#83d9e1b8';ctx.stroke()
  readings.push(highest?fmt(highest)+' ms':'sin muestras')
 })
 line(x(pos),10,x(pos),h-26,'#fff')
 get('output').textContent=pos+' m · '+sections.findLast(([m])=>m<=pos)[1]+' · Máximo a ±2 m · Antes '+readings[0]+' · Después '+readings[1]
 get('tbody').innerHTML=sets.flatMap((group,j)=>group.map(({spans},i)=>{
  const s=spans[a]
  return '<tr><td class="'+(j?'after':'before')+'">'+(j?'Después':'Antes')+' '+(i+1)+'</td>'+[s.fps,s.low1,s.p50,s.p95,s.p99,s.max].map(v=>'<td>'+fmt(v)+'</td>').join('')+'<td>'+s.over33+'</td></tr>'
 })).join('')
}
function locate(e){range.value=Math.round(from+(to-from)*(e.offsetX-x0)/(w-x0-21));draw()}
canvas.onpointerdown=locate;canvas.onpointermove=e=>{if(e.pointerType==='mouse'||e.buttons)locate(e)}
range.oninput=run.onchange=region.onchange=window.onresize=draw
draw()
</script></html>`
fs.writeFileSync(join(root,'metricas.html'),html)
