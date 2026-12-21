import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const dir='qa/desnivel/rsi/',art='propuestas/desnivel/capturas/'
const url=(f,type='image/jpeg')=>'data:'+type+';base64,'+readFileSync(f).toString('base64')
const reference=n=>url(art+readdirSync(art).find(file=>file.startsWith(String(n).padStart(2,'0')+'-')))
const before=JSON.parse(readFileSync(dir+'00-base/trace.json'))
const after=JSON.parse(readFileSync(dir+'final/trace.json'))
assert.deepEqual(before.steps,after.steps)
for(const [key,r] of Object.entries(before.shots))for(const prop of ['t','s','x','y','v','vy','air','falls','impact','lean','steer','tuck'])assert.equal(r[prop],after.shots[key][prop],key+' '+prop)
const pairs=[['750t',14,'Salto · 3.ª persona'],['750p',13,'Salto · POV'],['748s',19,'Repetición'],['144p',7,'Escaleras'],['607t',12,'Tejados'],['735t',12,'Impulso'],['744p',13,'Despegue'],['751t',14,'Punto alto'],['772t',15,'Recepción'],['950p',16,'Bóvedas'],['1260p',18,'Meta']]
const image=(id,version)=>url(dir+(version?(id.endsWith('s')?'12':'final'):'00-base')+'/'+id+'.jpg')
const font=url('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2','font/woff2')
const refs=Object.fromEntries([...new Set(pairs.map(row=>row[1]))].map(n=>[n,reference(n)]))
const css=`@font-face{font-family:Race;src:url(${font});font-weight:900;font-style:italic}*{box-sizing:border-box}body{margin:0;background:#0b0e10;color:#f5f5ee;font:15px Arial,sans-serif;--lime:#d5ff21}main{max-width:1440px;margin:auto;padding:2vw 3vw 28px}header,nav,.row{display:flex;align-items:center;justify-content:space-between;gap:12px}h1,h2,b,button{font:italic 900 26px/1 Race,Impact,sans-serif;margin:0}h1{font-size:clamp(34px,5vw,76px);letter-spacing:-.02em}h2{font-size:clamp(22px,3.1vw,50px)}em,.lime{color:var(--lime)}header{margin-bottom:22px}.num{font:bold 12px/1.5 Arial;letter-spacing:.14em}button{color:white;background:#232a30;padding:10px 15px;border:0;cursor:pointer;font-size:21px}button:hover{background:#444f56}button[aria-pressed=true]{color:#101518;background:var(--lime)}nav{overflow:auto;justify-content:flex-start;gap:6px;padding:0 0 12px}nav button{white-space:nowrap}section{position:relative;overflow:hidden;aspect-ratio:16/9;background:#17191c}section img{position:absolute;inset:0;width:100%}#old{clip-path:inset(0 calc(100% - var(--seam)) 0 0)}#rule{position:absolute;left:var(--seam);width:2px;background:#fff;top:0;bottom:0;pointer-events:none}#rule b{position:absolute;top:50%;transform:translate(-50%,-50%);background:var(--lime);border-radius:50%;color:#060a10;width:42px;line-height:42px;text-align:center;font-family:Arial;font-style:normal}#slide{position:absolute;inset:0;opacity:0;margin:0;width:100%;height:100%;cursor:ew-resize;touch-action:none}section:has(:focus-visible){outline:3px solid var(--lime)}.row{margin:14px 0;flex-wrap:wrap}.row div{display:flex;gap:6px}.row span{color:#bec5c7}p{margin:10px 0;color:#bbc1c7;font-size:15px;line-height:1.48}img{display:block}#ref{max-width:100%;margin:12px 0}summary{cursor:pointer;color:var(--lime);font-weight:bold}@media(max-width:600px){header{margin-top:12px}header .num{font-size:10px;text-align:right}.row span{font-size:13px}button{font-size:18px;padding:10px 12px}.row{gap:8px}}`
const panel=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Desnivel · Antes y después</title><style>${css}</style><main>
<header><h1>DESNIVEL <em>/ PRAGA</em></h1><div class="num">12 VUELTAS<br>ANTES Y DESPUÉS</div></header>
<nav aria-label="Momentos de la carrera">${pairs.map(([,n,s])=>'<button>'+s+'</button>').join('')}</nav>
<section><img id="new" alt="Después"><img id="old" alt="Antes"><div id="rule"><b>↔</b></div><input type="range" min="0" max="100" value="50" aria-label="Proporción visible del antes" id="slide"></section>
<div class="row"><div><button data-pos="100">Antes</button><button data-pos="50">Comparar</button><button data-pos="0">Después</button></div><span class="num" id="stamp"></span></div>
<p>Arrastrá la división para comparar el mismo instante de la partida. Las flechas del teclado también mueven el divisor.</p>
<details><summary>Ver la referencia artística aprobada</summary><img id="ref" alt="Concepto original"></details>
<p>Capturas del juego renderizadas con controles simulados. La referencia artística incluye una webcam ficticia.</p></main>
<script>
const pairs=${JSON.stringify(pairs.map(([k,n])=>[parseInt(k),n,image(k,false),image(k,true)]))},refs=${JSON.stringify(refs)}
const $=s=>document.querySelector(s),slider=$('#slide'),menu=[...document.querySelectorAll('nav button')],tabs=[...document.querySelectorAll('[data-pos]')]
function split(value){
 slider.value=value
 $('section').style.setProperty('--seam',value+'%')
 $('#rule').hidden=value==0||value==100
 tabs.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.pos==value)))
}
function select(i){
 const [m,n,a,b]=pairs[i]
 $('#old').src=a;$('#new').src=b;$('#ref').src=refs[n]
 $('#stamp').textContent='METRO '+m+'   /   TOMA '+String(n).padStart(2,'0')
 menu.forEach((t,j)=>t.setAttribute('aria-pressed',String(i===j)))
}
menu.forEach((t,i)=>t.onclick=()=>select(i))
tabs.forEach(t=>t.onclick=()=>split(t.dataset.pos))
slider.oninput=()=>split(slider.value)
select(0);split(50)
</script></html>`
const file=dir+'Comparar.html'
writeFileSync(file,panel)
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:900}})
 await p.goto(pathToFileURL(file).href)
 await p.click('[data-pos="0"]');await p.locator('nav button').nth(1).click()
 assert.equal(await p.locator('#slide').inputValue(),'0')
 assert.match(await p.innerText('#stamp'),/13/)
 await p.setViewportSize({width:390,height:844})
 await p.click('[data-pos="50"]')
 await p.locator('#slide').press('ArrowRight')
 assert.equal(await p.locator('#slide').inputValue(),'51')
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
 await p.screenshot({path:dir+'comparador-movil.jpg',quality:93})
 for(const full of [false,true]){
   const width=full?2640:1760
   await p.setViewportSize({width,height:1})
   const items=full?pairs.slice(0,3):pairs.slice(0,2)
   const list=items.map(([k,n])=>[...(full?[refs[n]]:[]),image(k,false),image(k,true)])
   const cols=full?3:2
   await p.setContent(`<!doctype html><meta charset="utf-8"><style>${css}body{padding:30px 40px 40px}.grid{display:grid;grid-template-columns:repeat(${cols},1fr);gap:12px}.grid img{width:100%}h1{font-size:70px}.num{font-size:20px}.label{font:italic 900 36px Race;padding:7px 0}header{margin-bottom:10px}</style><header><h1>DESNIVEL <em>/ PRAGA</em></h1><div class="num">12 VUELTAS &nbsp; / &nbsp; ${full?'TRES ÁNGULOS':'METRO 750'}</div></header>
   <div class="grid">${full?'<div class="label">REFERENCIA</div>':''}<div class="label">ANTES</div><div class="label lime">DESPUÉS</div>${list.flat().map(src=>'<img src="'+src+'">').join('')}</div>`)
   await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
   await p.screenshot({path:dir+(full?'Referencia-y-juego':'Antes-y-despues')+'.jpg',quality:96,fullPage:true})
 }
}finally{await b.close()}
