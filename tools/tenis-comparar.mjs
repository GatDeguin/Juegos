// Generar después de dos capturas alineadas de test-tenis-tecnica.mjs.
// El archivo portable sólo incluye imágenes del juego y enlaces a las fuentes.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='qa/tenis-tecnica/'
const strokes=['saque','derecha','reves']
function capture(tag,name){
  const path=dir+tag+'/'+name+'/'
  const data=JSON.parse(readFileSync(path+'motion.json')).sample
  const i=data.findIndex(q=>q.strike)
  assert.equal(data[i].n,0,'Se necesita una segunda captura alineada al impacto')
  const speed=(j,key)=>240*Math.hypot(...data[j][key].map((v,k)=>v-data[j-1][key][k]))
  const max=key=>Math.max(...data.slice(i-127).map((_,j)=>speed(i-127+j,key)))
  const arm=max('hand'),racket=max('head')
  const gap=Math.hypot(...data[i].head.map((v,k)=>v-data[i].ball[k]))
  console.log(tag,name,{arm,racket,gap,at:speed(i,'hand'),through:speed(i+1,'head')})
  // Umbrales de regresión para estas tres jugadas controladas.
  if(tag==='final'){
    const serve=name==='saque'
    assert.ok(Math.abs(gap-.0335)<.001)
    assert.ok(arm<(serve?17:14)&&max('free')<11,'Revisar continuidad de muñecas')
    assert.ok(racket<(serve?38:22)&&speed(i+1,'head')>5,'Revisar continuidad del aro')
    if(serve)assert.ok(data[i-20].head[1]<1.75&&data[i].head[1]>2.55)
  }
  const frames=Array.from({length:37},(_,j)=>'data:image/jpeg;base64,'+
    readFileSync(path+String(j).padStart(3,'0')+'.jpg').toString('base64'))
  const measurement=name==='saque'?data[i-20].head[1]:speed(i,'hand')
  return {frames,measurement:measurement.toFixed(name==='saque'?2:1).replace('.',',')}
}
const film=strokes.map(n=>['original','final'].map(tag=>capture(tag,n)))
writeFileSync(dir+'comparar.html',`<!doctype html>
<html lang="es-AR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tenis · Comparación de golpes</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b171a;color:#f1f6f2;font-family:system-ui,sans-serif;line-height:1.5}
main{width:min(95%,1288px);margin:0 auto;padding:22px 0}
header,nav,.controls,.bar,aside{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
header{justify-content:space-between;margin-bottom:18px}
h1{font-size:clamp(20px,2.5vw,31px);margin:0;letter-spacing:-.04em}
h1 span{color:#d6fb62}button,select{cursor:pointer;border:1px solid #41565b;border-radius:9px;color:inherit;font:600 14px system-ui;padding:10px 16px;background:#173035}
button:hover,select:hover{border-color:#d6fb62}
button[aria-pressed=true],#play{background:#d6fb62;color:#102524;border-color:#d6fb62}
.footage{display:grid;grid-template-columns:1fr 1fr;gap:8px}
figure{margin:0;position:relative}img{width:100%;display:block;border-radius:9px;background:#172d32;aspect-ratio:4/3}
figcaption{position:absolute;top:10px;left:10px;letter-spacing:.1em;text-transform:uppercase;font-size:12px;font-weight:700;padding:5px 10px;border-radius:5px;background:#0a1219df}
figure+figure figcaption{color:#d6fb62}
.bar{margin:16px 0 10px}.bar span{width:85px;text-align:center;font:600 15px ui-monospace,monospace}
input{flex:1;accent-color:#d6fb62;cursor:ew-resize;margin:0;height:25px}
#play{min-width:115px}.controls button,.controls select{height:42px}
#stamp{margin-left:auto;color:#b5c9c6;font-variant-numeric:tabular-nums}
aside{border-top:1px solid #30484d;padding-top:13px;margin-top:17px;gap:24px}
aside div{flex:1;min-width:255px}h2{margin:0;font-size:18px}p{font-size:15px;color:#ccdcd9;margin:4px 0 6px}
strong{font-size:23px;font-variant-numeric:tabular-nums;color:#d6fb62}
small,footer{color:#a2b9b6;font-size:13px;display:block}
a{color:#d6fb62;text-underline-offset:3px}footer{margin-top:18px}
@media(max-width:660px){button,select{padding:8px 10px}aside{gap:10px}#stamp{margin:0}figcaption{font-size:10px;top:4px;left:4px;padding:2px 5px}.controls{gap:5px}.bar span{width:66px;font-size:13px}main{padding-top:12px}}
@media(max-width:480px) and (orientation:portrait){.footage{grid-template-columns:1fr}img{max-height:29vh;object-fit:contain}}
</style>
<main>
<header><h1><span>Tenis</span> · Técnica de golpe</h1>
<nav aria-label="Golpe"><button>Saque</button><button>Derecha</button><button>Revés</button></nav></header>
<div class="footage"><figure><img alt="Golpe en la versión anterior"><figcaption>Antes</figcaption></figure><figure><img alt="Golpe en la nueva versión"><figcaption>Ahora</figcaption></figure></div>
<div class="bar"><input id="slider" type="range" min="0" max="36" value="16" aria-label="Cuadro"><span id="clock"></span></div>
<div class="controls">
<button id="play">Reproducir</button>
<button id="prev" aria-label="Cuadro anterior">←</button>
<button id="next" aria-label="Cuadro siguiente">→</button>
<button id="hit">Impacto</button>
<select id="rate" aria-label="Velocidad"><option value=".125">⅛ ×</option><option selected value=".25">¼ ×</option><option value=".5">½ ×</option><option value="1">1 ×</option></select>
<span id="stamp"></span></div>
<aside><div style="flex:2"><h2 id="title"></h2><p id="desc"></p><small>Referencia de técnica · <a id="link" target="_blank" rel="noopener"></a> · <a href="https://commons.wikimedia.org/wiki/File:2018_Davis_Cup_Americas_Zone_-_Uruguay_vs_Mexico_-_04.webm" target="_blank" rel="noopener">Copa Davis, 2,90–3,95 s</a></small></div>
<div><small id="metric"></small><strong id="result"></strong><small id="note"></small></div></aside>
<footer>Dos versiones del juego en arcilla, con el mismo rival y cámara de prueba. Imágenes a 30 cuadros/s, simulación a 240 pasos/s. El cero marca el primer paso del contacto en cada versión. Las medidas provienen del juego. Los videos externos se usaron como referencia visual.</footer>
</main>
<script>
const films=${JSON.stringify(film)}
const $=id=>document.getElementById(id)
const notes=[
 ['Caída de la raqueta y extensión','Seguí el codo mientras la cabeza de la raqueta cae detrás de la espalda. Después del impacto, el peso pasa al pie delantero y la pierna de atrás se eleva.','0SAQUE','Saque, 40,90–41,10 s'],
 ['Derecha con efecto liftado','Mirá la preparación de los hombros y el arco ascendente. En el impacto, el brazo continúa hacia delante y la raqueta termina sobre el hombro contrario.','0DRIVE','Derecha, 36,50–37,31 s'],
 ['Revés a una mano','La mano libre acompaña la preparación y se separa al acelerar. El brazo de la raqueta se extiende y el otro se abre hacia atrás para equilibrar el cuerpo.','0REVES_1_MANO','Revés, 28,44–29,64 s']
]
let idx=0,frame=16,playing=false,t0=0,preview=true
const tabs=Array.from(document.querySelectorAll('nav button'))
function draw(f){
 frame=Math.max(0,Math.min(36,f))
 for(let j=0;j<2;j++)document.images[j].src=films[idx][j].frames[frame]
 $('slider').value=frame
 $('clock').textContent=(frame>16?'+':'')+Math.round((frame-16)*1000/30)+' ms'
 $('stamp').textContent='Cuadro '+(frame+1)+' / 37'
}
function seek(f){playing=false;preview=false;$('play').textContent='Reproducir';draw(f)}
function select(i){
 idx=i
 tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
 const [title,desc,file,link]=notes[i]
 $('title').textContent=title;$('desc').textContent=desc
 $('link').href='https://commons.wikimedia.org/wiki/File:'+file+'.ogv';$('link').textContent=link
 $('metric').textContent=i?'Velocidad de muñeca al contacto':'Altura del centro del aro a −83 ms'
 $('result').textContent=films[i].map(f=>f.measurement).join(' → ')+(i?' m/s':' m')
 $('note').textContent=i?'El pico anterior se debía a un salto de postura.':'La altura menor refleja la caída previa al golpe.'
 seek(i?16:13);preview=true
}
function play(){
 if(playing)return seek(frame)
 if(preview||frame>=36)draw(0)
 preview=false
 playing=true;$('play').textContent='Pausa';t0=performance.now()
}
function loop(t){
 if(playing){
  const step=1000/(30*Number($('rate').value)),n=Math.floor((t-t0)/step)
  if(n>0){t0+=n*step;draw(frame+n);if(frame===36)seek(frame)}
 }
 requestAnimationFrame(loop)
}
tabs.forEach((b,i)=>b.onclick=()=>select(i))
$('play').onclick=play;$('prev').onclick=()=>seek(frame-1);$('next').onclick=()=>seek(frame+1)
$('hit').onclick=()=>seek(16);$('slider').oninput=e=>seek(+e.target.value)
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='SELECT'||e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();seek(frame+(e.code==='ArrowLeft'?-1:1))}
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play()}
})
select(0);requestAnimationFrame(loop)
</script></html>`)
