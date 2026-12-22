import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const name=process.argv[2]||'rsi7'
assert(/^[a-z0-9_-]{1,48}$/i.test(name))
const folder='qa/rasante/'+name+'/'
const sections=[['1652-chase','Ojo de Hielo'],['1652-pov','Casco'],['1605-chase','Giro'],['1907-chase','Espejo'],['2095-pov','Cascada'],['3100-chase','Las Lengas'],['4000-chase','Lago']]
if(['625-pov','2270-chase'].every(id=>['A','B'].every(tag=>fs.existsSync(folder+tag+'-'+id+'.jpg'))))
 sections.push(['625-pov','Nieve'],['2270-chase','Río'])
if(['1495-pov','1685-pov'].every(id=>['A','B'].every(tag=>fs.existsSync(folder+tag+'-'+id+'.jpg'))))
 sections.push(['1495-pov','Grieta'],['1685-pov','Salida'])
if(fs.existsSync(folder+'fit.json')&&JSON.parse(fs.readFileSync(folder+'fit.json')).subject==='rock')
 sections.unshift(['310-chase','La Aguja'],['55-chase','Despegue'])
if(fs.existsSync(folder+'fit.json')&&['firn','daylight'].includes(JSON.parse(fs.readFileSync(folder+'fit.json')).subject))
 sections.push(['1050-chase','Glaciar'],['0-pov','Fitz Roy'],['3790-chase','Valle'])
if(process.argv.includes('--full')){
 const extra=[['0-pov','Salida'],['55-chase','Despegue'],['310-chase','La Aguja'],['1050-chase','Glaciar'],['1915-front','Visera'],['3510-pov','Bosque'],['3790-chase','Valle']]
 for(const pair of extra)if(!sections.some(([id])=>id===pair[0]))sections.push(pair)
 sections.sort(([a],[b])=>parseInt(a)-parseInt(b))
}
const photos=sections.map(([id])=>['A','B'].map(key=>'data:image/jpeg;base64,'+fs.readFileSync(folder+key+'-'+id+'.jpg','base64')))
const file='informes/rasante/Comparar-'+name.toUpperCase()+'.html'
fs.writeFileSync(file,`<!doctype html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RASANTE · Antes y después</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0b1019;color:#f8fafc;font:15px system-ui}main{width:min(96%,1280px,147vh);margin:auto;padding:2vh 0}header,nav,footer{display:flex;align-items:center;flex-wrap:wrap;gap:7px}header,footer{justify-content:space-between}h1{font:italic 1000 clamp(22px,3.6vw,34px) Arial;letter-spacing:-1px;margin:0}i{color:#ffbb21}nav{padding:10px 0;max-width:100%}nav button{font-size:12px;padding:7px 11px}button{font:600 14px system-ui;padding:8px 15px;border:none;color:inherit;background:#202b3a;border-radius:22px;cursor:pointer}button[aria-pressed=true]{background:#ffbb21;color:#061020}
figure{width:100%;position:relative;aspect-ratio:16/9;margin:0;overflow:hidden;border-radius:8px}figure:focus-within{outline:2px solid #ffbb21}img,input{position:absolute;inset:0;width:100%;height:100%;margin:0}#a{clip-path:inset(0 calc(100% - var(--pos)) 0 0)}
span{position:absolute;top:4%;left:2%;background:#070e1dda;font-weight:700;padding:5px 10px;border-radius:4px}span+span{left:auto;right:2%}b{position:absolute;left:var(--pos);height:100%;border-left:2px solid white;filter:drop-shadow(0 0 4px #0006)}b:after{content:'‹  ›';display:grid;place-items:center;position:absolute;left:-21px;top:calc(50% - 20px);width:40px;height:40px;border-radius:50%;background:white;color:#101622;font-size:21px}
input{opacity:0;cursor:ew-resize;touch-action:pan-y}footer{margin-top:10px;font-size:14px;color:#b9c9de}a{color:#ffca56;text-decoration:none;font-weight:bold}
</style><main><header><h1>RASANTE<i> /</i></h1><nav>${sections.map(([,name])=>'<button>'+name+'</button>').join('')}</nav></header>
<figure style="--pos:36%"><img id="b" alt="Versión actual"><img id="a" alt="Versión anterior"><span>Antes</span><span>Ahora</span><b></b><input type="range" value="36" aria-label="Porcentaje de la versión anterior"></figure>
<footer><div id="caption" role="status"></div><div id="vote" hidden><button>Izquierda</button> <button>Empate</button> <button>Derecha</button></div><button id="blind">Comparar a ciegas</button><a href="../../Rasante-Offline.html">Jugar RASANTE ↗</a></footer></main>
<script>
const frames=${JSON.stringify(photos)},pick=document.querySelectorAll('nav button')
const $=id=>document.getElementById(id),labels=document.querySelectorAll('figure span')
const slider=document.querySelector('input'),caption=$('caption')
let session=null
function show(i){
 const flip=session&&session.swap[i]?1:0
 pick.forEach((btn,j)=>btn.setAttribute('aria-pressed',i===j))
 $('a').src=frames[i][flip]
 $('b').src=frames[i][1-flip]
 const left=session?'Izquierda':'Antes',right=session?'Derecha':'Ahora'
 labels[0].textContent=$('a').alt=left
 labels[1].textContent=$('b').alt=right
 slider.setAttribute('aria-label','Porcentaje visible de la imagen de la izquierda')
 if(session){
  slider.value=50;slider.oninput({target:slider})
  caption.textContent=(i+1)+' / '+frames.length+' · ¿Qué lado parece más real?'
 }else caption.textContent='Arrastrá la línea para comparar el mismo instante del vuelo.'
}
function mode(on){
 session=on?{i:0,swap:frames.map(()=>Math.random()<.5),votes:[]}:null
 $('blind').textContent=on?'Salir de la prueba':'Comparar a ciegas'
 $('vote').hidden=!on
 document.querySelector('nav').hidden=on
 document.querySelector('nav').style.display=on?'none':''
 show(0)
}
$('blind').onclick=()=>mode(!session)
document.querySelectorAll('#vote button').forEach((button,side)=>button.onclick=()=>{
 if(!session)return
 const {i,swap,votes}=session
 votes.push(side===1?'empate':(side===0)===swap[i]?'ahora':'antes')
 if(++session.i<frames.length){show(session.i);return}
 mode(false)
 const score=key=>votes.filter(v=>v===key).length
 caption.textContent='Tu elección · '+score('ahora')+' ahora · '+score('antes')+' antes · '+score('empate')+' empates'
})
pick.forEach((btn,i)=>btn.onclick=()=>show(i))
document.querySelector('input').oninput=e=>document.querySelector('figure').style.setProperty('--pos',e.target.value+'%')
mode(location.hash==='#prueba')
</script></html>`)
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1280,height:850}})
 await p.goto(pathToFileURL(file).href)
 for(const w of [1280,390]){
  await p.setViewportSize({width:w,height:850})
  await p.screenshot({path:folder+'compare'+w+'.jpg'})
  for(let i=0;i<sections.length;i++){
   await p.locator('button').nth(i).click()
   await p.evaluate(()=>Promise.all([...document.images].map(el=>el.decode())))
   assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth&&[...document.images].every(im=>im.naturalWidth===1280)))
  }
  await p.locator('input').press('End')
  assert.equal(await p.locator('figure').evaluate(el=>el.style.getPropertyValue('--pos')),'100%')
  await p.locator('input').press('Home')
  await p.locator('button').first().click()
  await p.locator('input').fill('36')
  await p.locator('#blind').click()
  for(const _ of sections)await p.locator('#vote button').nth(1).click()
  assert((await p.locator('#caption').innerText()).includes(sections.length+' empates'))
  await p.locator('nav button').first().click()
 }
 console.log('Comparador ·',sections.length,'pares, escritorio y móvil OK')
}finally{await browser.close()}
