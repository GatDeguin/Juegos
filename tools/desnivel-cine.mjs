// Genera un solo archivo transportable con los pares de una misma carrera.
import fs from 'node:fs'
import assert from 'node:assert/strict'

const root=process.argv[2]||'qa/desnivel/cine'
const trace=dir=>JSON.parse(fs.readFileSync(root+'/'+dir+'/trace.json','utf8'))
const run=trace('final')
assert.deepEqual(run,trace('base'),'Las dos bajadas tienen que usar la misma simulación')
const sectors=['Mirador','Tejados','Ribera']
const data=Object.keys(run.shots).map(key=>{
  const s=parseInt(key)
  const jpg=dir=>{
    const file=fs.readFileSync(root+'/'+dir+'/'+key+'.jpg')
    assert.ok(file.length>42000,key+' no tiene suficiente contenido')
    return 'data:image/jpeg;base64,'+file.toString('base64')
  }
  const before=jpg('base'),after=jpg('final')
  assert.notEqual(before,after,key+' no cambió')
  return {s,zone:sectors[s<372?0:s<883?1:2],view:key.endsWith('p')?'POV':'3.ª persona',before,after}
})
const html=`<!doctype html>
<html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Desnivel · Praga, antes y después</title>
<style>
*{box-sizing:border-box}body{background:#0b0e10;color:#fafaf5;font:15px system-ui;margin:0;min-height:100dvh;display:grid;place-items:center}
main{width:min(96vw,1420px,max(720px,calc((100dvh - 208px)*16/9)));padding:14px 0}
header,footer,nav{display:flex;align-items:center;gap:10px}header,footer{justify-content:space-between;flex-wrap:wrap}
header{margin-bottom:15px}footer{margin-top:13px}
h1{font:italic 1000 clamp(24px,3vw,39px) system-ui;letter-spacing:-.06em;margin:0}h1 span{color:#d9ff28}
#info{color:#c2cbce;font-weight:600;font-variant-numeric:tabular-nums}
section{--split:46%;aspect-ratio:16/9;position:relative;overflow:hidden;isolation:isolate;background:#151b21}
section img{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;user-select:none}
#after{clip-path:inset(0 0 0 var(--split))}
section b{position:absolute;top:3%;background:#101315de;padding:4px 10px;font-size:clamp(10px,1.3vw,14px);font-style:italic;text-transform:uppercase}
.left{left:23%}.right{right:23%;color:#d9ff28}
#track{position:absolute;height:100%;width:2px;left:var(--split);background:white;box-shadow:0 0 8px #000}
#track:after{content:"↔";position:absolute;top:50%;left:50%;display:grid;place-items:center;transform:translate(-50%,-50%);width:38px;height:38px;border-radius:50%;color:#111;background:#d9ff28;font:bold 22px system-ui}
input{width:100%;height:100%;margin:0;opacity:0;position:absolute;inset:0;cursor:ew-resize}
section:focus-within{outline:2px solid #d9ff28}
button{font:bold 14px system-ui;background:#24292c;color:white;cursor:pointer;border:0;min-height:41px;padding:6px 12px;border-radius:5px}
button:hover,button:focus-visible,button[aria-pressed=true]{background:#d9ff28;color:#121419}
output{font-variant-numeric:tabular-nums}small{color:#98a4ac}#strip{display:flex;gap:6px;margin-top:16px;overflow-x:auto;scrollbar-width:thin}
#strip button{flex:1 0 47px;padding:0;overflow:hidden;border:2px solid transparent;min-height:33px;opacity:.64}
#strip img{width:100%;height:100%;object-fit:cover;display:block}#strip button[aria-current=true]{border-color:#d9ff28;opacity:1}
@media(max-width:760px){header,footer{gap:7px}nav{gap:4px}button{font-size:12px;padding:5px 9px}small{display:none}#info{font-size:13px}section b{top:19%}}
</style>
<main><header><h1>DESNIVEL <span>/ PRAGA</span></h1><div id="info" aria-live="polite"></div></header>
<section><img id="before" alt="Versión anterior"><img id="after" alt="Versión nueva">
<b class="left">Antes</b><b class="right">Después</b><div id="track"></div>
<input type="range" min="0" max="100" value="46" aria-label="Porcentaje visible de la versión anterior"></section>
<footer><nav><button data-x="100">Antes</button><button data-x="50">Dividir</button><button data-x="0">Después</button></nav>
<small>Arrastrá el divisor para comparar</small>
<nav><button id="prev" aria-label="Captura anterior">←</button><output></output><button id="next" aria-label="Captura siguiente">→</button></nav></footer>
<nav id="strip" aria-label="Recorrido"></nav></main>
<script>
const shots=${JSON.stringify(data)},el=id=>document.querySelector(id),slider=el('input')
let current=0
function split(x){
  slider.value=x
  el('section').style.setProperty('--split',x+'%')
  el('.left').hidden=x<39
  el('.right').hidden=x>61
  el('#track').hidden=x==0||x==100
  document.querySelectorAll('[data-x]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.x==x||b.dataset.x==50&&x>0&&x<100))
}
function show(i){
  current=(i+shots.length)%shots.length
  const s=shots[current]
  el('#before').src=s.before;el('#after').src=s.after
  el('#info').textContent=[s.zone,s.s+' m',s.view].join('   ·   ')
  el('output').textContent=(current+1)+' / '+shots.length
  const list=el('#strip').children
  for(const b of list)b.setAttribute('aria-current',b===list[current])
  list[current].scrollIntoView({block:'nearest',inline:'nearest'})
}
shots.forEach((s,i)=>{
  const b=document.createElement('button'),img=new Image()
  b.title=img.alt=s.zone+' · '+s.s+' m · '+s.view
  img.src=s.after;b.append(img);b.onclick=()=>show(i);el('#strip').append(b)
})
el('#prev').onclick=()=>show(current-1);el('#next').onclick=()=>show(current+1)
document.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>split(b.dataset.x))
slider.oninput=()=>split(slider.value)
document.onkeydown=e=>{
  if(e.target===slider)return
  if(e.key==='ArrowLeft')show(current-1)
  if(e.key==='ArrowRight')show(current+1)
}
split(46);show(Math.max(0,shots.findIndex(s=>s.s===935)))
</script></html>`
fs.writeFileSync(root+'/Comparar.html',html)
console.log(data.length,'pares con',run.steps.length,'pasos idénticos')
