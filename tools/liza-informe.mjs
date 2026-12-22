import fs from 'node:fs'

export function informe(trace,a,b,h,j) {
 const folder=(process.env.LIZA_REPORTS||'informes/liza')+'/'+trace.label+'/'
 fs.mkdirSync(folder,{recursive:true})
 const names={rostro:'Rostro',duelo:'Ocaso',metal:'Visera',perfil:'Repetición',tome:'Mañana',bruna:'Lluvia',malla:'Nieve',noche:'Noche',portada:'Portada'}
 for(const [id,label] of [['antes',trace.base],['ahora',trace.capturas||trace.label]]){
   fs.mkdirSync(folder+id,{recursive:true})
   for(const name of Object.keys(names))fs.copyFileSync((process.env.LIZA_QA||'qa/liza-rsi')+'/'+label+'/'+name+'.jpg',folder+id+'/'+name+'.jpg')
 }
 fs.writeFileSync(folder+'pruebas.json',JSON.stringify({trace,antes:a,ahora:b,reservaAntes:h,reservaAhora:j},null,2)+'\n')
 const reportFace=!!(trace.rostroBase&&trace.rostroFinal)
 const portraits=['Tomé · Cubierto','Bruna · Mañana','Fray · Niebla','Fray · Ocaso','Bruna · Cubierto','Tomé · Mañana']
 if(reportFace){
   fs.copyFileSync('tools/liza-referencias.json',folder+'referencias.json')
   portraits.forEach((title,i)=>{
     names['luz'+i]=title
     for(const [id,label] of [['antes',trace.base],['ahora',trace.capturas||trace.label]]){
       const src=(process.env.LIZA_QA||'qa/liza-rsi')+'/'+label+'-referencia/'+(i<3?'serie':'control')+(i%3)+'-0.jpg'
       fs.copyFileSync(src,folder+id+'/luz'+i+'.jpg')
     }
   })
 }
 if(trace.macro)names.detalle='Empuñadura'
 if(trace.motion)names.mov='En movimiento'
 const fmt=n=>n.toLocaleString('es-AR',{maximumFractionDigits:2})
 const score=x=>x.toLocaleString('es-AR',{minimumFractionDigits:3,maximumFractionDigits:3})
 const progress=(name,a,b)=>'<tr><th>'+name+'</th><td>'+score(a)+'</td><td>'+score(b)+'</td><td>'+fmt((b/a-1)*100)+' %</td></tr>'
 const faceRows=reportFace?['before','reserve'].map((key,n)=>{
   const a=trace.rostroBase[key],b=trace.rostroFinal[key]
   return a.per.map((x,i)=>progress(portraits[n*3+i],x,b.per[i])).join('')+
     '<tr class="promedio">'+progress(n?'Media de control':'Media de ajuste',a.mean,b.mean).slice(4)
 }).join(''):''
 const row=(title,m,unit='')=>'<tr><th>'+title+'</th>'+[a,b,h,j].map(o=>'<td>'+m(o.total)+unit+'</td>').join('')+'</tr>'
 const rows=[row('Cuadros',t=>fmt(t.frames)),row('Cruces de más de 3 cm',t=>t.deep),row('Profundidad máxima',t=>fmt(t.maxDepth*100),' cm'),row('Desvío al retroceder',t=>fmt(t.repeat*100),' cm'),row('Golpes dados y recibidos',t=>t.hits+' / '+t.taken)].join('')
 const opt=trace.inicial?.optica||trace.optica
 const optics=opt=>opt?['error','gradiente','temporal','nitidez'].map((k,i)=>{
    const value=n=>i===3?fmt(n*100)+' %':fmt(n*1000)
    const change=(opt.after[k]/opt.before[k]-1)*100
    return '<tr><th>'+['Luminancia','Bordes','Variación temporal','Detalle relativo'][i]+'</th><td>'+value(opt.before[k])+'</td><td>'+value(opt.after[k])+'</td><td>'+(i===3?'—':(change>0?'+':'')+fmt(change)+' %')+'</td></tr>'
 }).join(''):''
 fs.writeFileSync(folder+'comparar.html',`<!doctype html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Liza · Prueba de cámara</title>
<style>
*{box-sizing:border-box}body{background:#121411;color:#f3eddf;font:16px/1.5 system-ui;margin:0}main{max-width:1180px;margin:auto;padding:1.2em 3vw 4em}
header,nav,footer{display:flex;align-items:center;justify-content:space-between;gap:.6em;flex-wrap:wrap}
h1,h2{font:normal clamp(27px,4vw,46px)/1.1 Georgia,serif;margin:.3em 0}h2{font-size:29px;margin-top:1em}
[hidden]{display:none!important}.promedio{color:#f2d7a4;background:#312d23}.promedio td{font-weight:600}
#prefer{display:flex;gap:.45em;align-items:center;flex-wrap:wrap}#prefer span{margin-right:auto}
#result{color:#e5c183}
button,a{color:inherit}button{font:inherit;background:none;cursor:pointer;border:1px solid #49483f;padding:.45em .8em;border-radius:5px;font-size:14px}
button[aria-pressed=true],button:hover{color:#15140e;background:#e5c183}nav{justify-content:start;gap:5px;margin:.9em 0}
small,a{color:#e5c183}figure{position:relative;aspect-ratio:16/9;margin:0;overflow:hidden;background:#191813;--pc:49%}
figure img{position:absolute;width:100%;inset:0;pointer-events:none}#after{clip-path:inset(0 0 0 var(--pc))}
#bar{position:absolute;left:var(--pc);height:100%;width:2px;background:#ffe7b3;box-shadow:0 0 6px #000}
#bar:after{content:'‹  ›';white-space:pre;position:absolute;top:50%;transform:translate(-50%,-50%);background:#211e18db;border:1px solid #ffe7b3;border-radius:2em;padding:.28em .6em}
figure input{margin:0;position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize}
figure:focus-within{outline:2px solid #efcc8a}footer{padding:.6em 0}p,footer{color:#cdc8bb;font-size:14px}
table{border-collapse:collapse;width:100%;white-space:nowrap}th,td{padding:.55em;text-align:right;border-bottom:1px solid #413f34;font-variant-numeric:tabular-nums}
#movie{align-items:center;gap:14px;margin:.4rem 0}
#movie:not([hidden]){display:flex}#movie input{min-width:0;flex:1;accent-color:#e5c183}
#movie output{font:14px monospace;white-space:nowrap}
footer>span:nth-child(2){text-align:center}
@media(max-width:580px){footer>span:nth-child(2){order:3;width:100%}th,td{font-size:13px}}
th{text-align:left;font-weight:400}thead{color:#e5c183}td:nth-child(odd){background:#262720}
</style>
<main><header><div><small>LIZA &nbsp; / &nbsp; ESTUDIO DE LUZ Y MOVIMIENTO</small><h1>El duelo, plano a plano</h1></div>
<button id="swap" aria-pressed="false">Ocultar versiones</button></header>
<nav aria-label="Planos"></nav>
<figure><img id="before" alt="Vista izquierda"><img id="after" alt="Vista derecha"><div id="bar"></div><input aria-label="Dividir la imagen" type="range" min="0" max="100" value="49"></figure>
<footer><span id="left"></span><span>Arrastrá la línea para comparar</span><span id="right"></span></footer>
<div id="movie" hidden><button id="play">Reproducir</button><input type="range" min="0" value="0" max="${trace.motion?.count-1||0}" id="time" aria-label="Cuadro de la secuencia"><output id="frame" for="time"></output></div>
<div id="prefer" hidden><span>¿Qué lado parece más real?</span><button data-vote="A">A</button><button data-vote="igual">Empate</button><button data-vote="B">B</button></div>
<p id="result" aria-live="polite"></p>
<section>
${reportFace?`<h2>Luz del rostro</h2>
<p>El ensayo mide siete rasgos de luz y color en la cara. Cuatro retratos fotográficos dieron la referencia para ajustar los materiales y dos más para el control. Una distancia menor indica una coincidencia mayor en esas medidas. El porcentaje expresa el cambio de distancia y no equivale a un nivel de realismo.</p>
<div style="overflow:auto"><table><thead><tr><th>Plano</th><td>Antes</td><td>Ahora</td><td>Cambio</td></tr></thead><tbody>${faceRows}</tbody></table></div>
<p>${trace.rostro.accepted?'El ajuste automático superó la comparación de control.':'Se descartó el ajuste automático y se conservaron los valores iniciales del material nuevo.'} Las dos columnas comparan las compilaciones completas. <a href="referencias.json">Consultar fuentes y medidas fotográficas</a>.</p>`:''}
${opt?`<h2>Calibración de imagen</h2>${trace.inicial?' <p>La primera tabla muestra el ajuste de cámara. La segunda repite la calibración tras el pulido del acero y el cuero. Cada tabla compara filtros sobre una misma versión del juego.</p>':''}
<p>${opt.accepted?'Se aceptó el ajuste.':'Se conservó el ajuste inicial.'} Se compararon los filtros sobre la misma escena nueva en lluvia, nieve y noche. El objetivo es acercar cada cuadro a una referencia de 16 muestras. Un valor menor indica menos error en las tres primeras filas. La última mide cuánto detalle conserva el filtro. La referencia equivale al 100 %.</p>
<div style="overflow:auto"><table><thead><tr><th>Medida</th><td>Filtro inicial</td><td>Candidato</td><td>Cambio</td></tr></thead><tbody>${optics(opt)}</tbody></table></div>
${trace.inicial?`<p>Segunda vuelta · ${trace.optica.accepted?'Se aceptó el nuevo filtro.':'El candidato no alcanzó el umbral. Se conservó el filtro anterior.'}</p>
<div style="overflow:auto"><table><thead><tr><th>Medida</th><td>Filtro inicial</td><td>Candidato</td><td>Cambio</td></tr></thead><tbody>${optics(trace.optica)}</tbody></table></div>` : ''}
<p>Las tres primeras filas muestran la raíz del error cuadrático medio en milésimas de luminancia perceptual. La variación temporal se midió entre dos posiciones de cámara separadas por una fracción de píxel. Es una comparación entre renders del juego. No mide el parecido con una fotografía.</p>` : ''}
${trace.motion?'<p>La secuencia «En movimiento» usa 48 cuadros de cada compilación a 30 Hz. <a href="movimiento.json">Ver posiciones de la cabeza y la punta del arma</a>.</p>':''}
<h2>Pruebas de combate</h2><p>Diez duelos a 60 Hz y otros siete con entradas reservadas entre 30 y 120 Hz. La profundidad se mide contra una cápsula de 16,5 cm de radio entre la pelvis y el pecho. El desvío es la mayor diferencia al volver al mismo instante en las 17 posiciones del jugador.</p>
<div style="overflow:auto"><table><thead><tr><th>Medida</th><td>Base · 10</td><td>Nueva · 10</td><td>Base · 7</td><td>Nueva · 7</td></tr></thead><tbody>${rows}</tbody></table></div>
<p>Capturas de WebGL a 1280 × 720 en perfil Alto, con el grano y la interfaz desactivados. Se repiten entradas y cámaras. El movimiento, el público y algunos detalles pueden variar entre versiones. Las pruebas físicas no certifican fotorrealismo.</p>
<a href="pruebas.json">Consultar mediciones y ajustes</a></section></main>
<script>
const q=s=>document.querySelector(s), names=${JSON.stringify(names)}
let scene=names.luz4?'luz4':'rostro',blind=false,running=false,start=0,timer=0
const motion=${JSON.stringify(trace.motion||null)}
let loaded=false
const cache=[]
async function preload(){
 if(loaded||!motion)return
 loaded=true
 play.disabled=true
 play.textContent='Cargando…'
 try{
  for(const dir of ['antes','ahora'])for(let i=0;i<motion.count;i++){
   const pic=new Image()
   pic.src=dir+'/'+i+'.webp'
   cache.push(pic)
  }
  await Promise.all(cache.map(p=>p.decode()))
  play.disabled=false;play.textContent='Reproducir'
 }catch{play.textContent='Faltan cuadros'}
}
const time=q('#time'),play=q('#play')
function still(){
 running=false;cancelAnimationFrame(timer)
 play.textContent='Reproducir'
}
function frame(){
 const flip=blind&&flips[scene]
 const name=scene==='mov'?time.value+'.webp':scene+'.jpg'
 q('#before').src=(flip?'ahora':'antes')+'/'+name
 q('#after').src=(flip?'antes':'ahora')+'/'+name
 if(motion)q('#frame').textContent=String(+time.value+1).padStart(2,'0')+' / '+motion.count
}
time.oninput=()=>{still();frame()}
function advance(now){
 if(!running)return
 const index=Math.max(0,Math.floor((now-start)*motion.fps/1000))
 if(index>=motion.count){time.value=motion.count-1;frame();still();return}
 if(+time.value!==index){time.value=index;frame()}
 timer=requestAnimationFrame(advance)
}
play.onclick=()=>{
 if(running)return still()
 if(+time.value===motion.count-1)time.value=0
 frame();running=true;play.textContent='Pausar'
 start=performance.now()-time.value*1000/motion.fps
 timer=requestAnimationFrame(advance)
}
const flips=Object.fromEntries(Object.keys(names).map(k=>[k,Math.random()<.5]))
const votes={}
function vote(){
 q('#prefer').hidden=!blind
 q('#result').hidden=blind
 for(const b of q('#prefer').querySelectorAll('button'))b.setAttribute('aria-pressed',String(votes[scene]===b.dataset.vote))
 const count=Object.keys(votes).length
 if(count&&!blind){
   const win=Object.entries(votes).filter(([k,v])=>v===(flips[k]?'A':'B')).length
   const equal=Object.values(votes).filter(v=>v==='igual').length
   q('#result').textContent='Tu evaluación en '+count+' planos · Nueva '+win+' · Anterior '+(count-win-equal)+' · Empates '+equal
 }
}
for(const b of q('#prefer').querySelectorAll('button'))b.onclick=()=>{
 if(blind){votes[scene]=b.dataset.vote;vote()}
}
function render(){
 still()
 q('#movie').hidden=scene!=='mov'
 if(scene==='mov')preload()
 frame()
 q('#left').textContent=blind?'A':'Versión de referencia'
 q('#right').textContent=blind?'B':'Nueva versión'
 q('section').hidden=blind
 vote()
 q('#swap').textContent=blind?'Revelar versiones':'Ocultar versiones'
 q('#swap').setAttribute('aria-pressed',blind)
 for(const b of q('nav').children)b.setAttribute('aria-pressed',b.dataset.id===scene)
}
for(const [key,name] of Object.entries(names)){
 const b=document.createElement('button')
 b.textContent=name;b.dataset.id=key;b.onclick=()=>{scene=key;render()};q('nav').append(b)
}
q('#swap').onclick=()=>{
 if(blind) {
   // Identificar las letras del orden anterior al restaurar los rótulos.
   const reversed=flips[scene]
   blind=false;render()
   q('#left').textContent+=' · '+(reversed?'B':'A')
   q('#right').textContent+=' · '+(reversed?'A':'B')
 } else {blind=true;render()}
}
q('figure input').oninput=e=>q('figure').style.setProperty('--pc',e.target.value+'%')
render()
</script></html>`)
}
