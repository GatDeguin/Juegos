// node tools/fichines.mjs [--web] [--check] [id...] · no recompila partidas.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'

const start='<!--FICHINES:portada-->', end='<!--/FICHINES:portada-->'
const corner='position:fixed;z-index:20;top:max(10px,env(safe-area-inset-top));left:max(14px,env(safe-area-inset-left))'
const center=corner+';left:50%;translate:-50% 0'
// La clave indica la portada. El enlace nuevo queda fuera del árbol que se redibuja en el juego.
const additions={
 pulso:['body[data-page=home] #ui .home',corner+';top:max(10px,4.45vh,env(safe-area-inset-top));left:max(14px,3.8vw,env(safe-area-inset-left))'],
 vectorzero:['#ui section.home',center],
 'vuelo-salvaje':['body.home #ui',corner+';top:auto;bottom:max(12px,env(safe-area-inset-bottom))'],
 tenis:['#menu:not(.hide) .panel header','margin-left:auto;flex-shrink:0','#menu .panel header'],
 'tiro-libre':['#intro.ov.on',corner],
 golf:['#title:not(.gpEditing)',corner],
 'feria-nocturna':['#menu.on',corner],
 esgrima:['#menu:not(.hide) .pan','float:right;margin:0 0 6px 8px','#menu .pan'],
 filo:['body[data-page=intro] #intro',corner],
 apogeo:['#home:not([hidden])',center,'#home'],
 torrente:['body[data-mode=home] #home',center,'#home']
}
const dynamic={desnivel:'a.brand',brava:'a.library',rasante:'a.brand'}

function mount({href,create,host,selector,watch}){
 function decorate(a){
  if(a.hasAttribute('data-fichines'))return
  a.href=href
  a.title='Volver a la biblioteca de FICHINES'
  a.setAttribute('aria-label',a.title)
  a.setAttribute('data-fichines','')
  const logo=document.createElement('span')
  logo.setAttribute('aria-hidden','true')
  a.replaceChildren(logo)
  a.addEventListener('keydown',e=>{if(e.key==='Enter')e.stopPropagation()})
 }
 if(create){
  const a=document.createElement('a')
  decorate(a)
  const parent=document.querySelector(host)
  if(host==='#menu .pan')parent.prepend(a)
  else parent.append(a)
 }else{
  const refresh=()=>document.querySelectorAll(selector).forEach(decorate)
  refresh()
  if(watch)new MutationObserver(refresh).observe(document.querySelector('main'),{childList:true})
 }
}
function badge(word,tone){
 const svg=`<svg viewBox="0 0 664 112" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="c" x2="0" y2="1">
 <stop stop-color="#b8eafa"/><stop offset=".18" stop-color="#fff"/><stop offset=".49" stop-color="#ebfaff"/>
 <stop offset=".5" stop-color="#98b3cf"/><stop offset=".55" stop-color="#fff7df"/><stop offset="1" stop-color="${tone}"/>
 </linearGradient>${word}</defs>
 <path fill="none" stroke="${tone}" stroke-width="14" stroke-linejoin="round" stroke-linecap="round" d="M99 54H16m37-37L16 54l37 37"/>
 <path stroke="#fff" stroke-opacity=".45" stroke-width="5" d="M150 9l-20 90"/>
 <use href="#word" x="158" y="11" fill="${tone}" opacity=".44"/>
 <use href="#word" x="158" y="4" fill="url(#c)" stroke="#fff" stroke-width="1.4"/>
 </svg>`
 return Buffer.from(svg).toString('base64')
}
function block(id,tone,word,menu){
 const [visible,css,host='body']=additions[id]||[]
 // Cuando el juego publica el estado en body, conservarlo fuera de :has().
 const scope=visible?.startsWith('body')?visible.replace(' ',':has(')+')':'body:has('+visible+')'
 const config={href:menu+'#'+id,create:!!visible,host,
  selector:dynamic[id]||(id==='liza'?'#carga a.lnk,#menu a.lnk':'a.library'),watch:!!dynamic[id]}
 const a='body a[data-fichines][href]'
 const radius=['vuelo-salvaje','chuza','ultima-ronda','nacar','brava','riendas','golf'].includes(id)?'26px':'7px'
 const compact={
  pulso:a+'{top:max(76px,10vh);left:5vw}',
  'tiro-libre':a+'{top:max(68px,10vh)}',
  torrente:a+'{top:max(76px,9vh);left:max(6vw,env(safe-area-inset-left));translate:none}',
  golf:'body #title h1{margin-left:108px;font-size:clamp(19px,6vw,29px)}',
 }[id]||''
 const icon=id==='vuelo-salvaje'?'<link rel="icon" href="data:image/png;base64,'+fs.readFileSync('docs/arcade-64.png','base64')+'">':''
 const title=id==='vectorzero'?'document.title=document.title.replace(/Arcade$/i,"FICHINES");':''
 return `${start}${icon}<style>
${a}{box-sizing:border-box;width:clamp(116px,17vmin,172px);height:clamp(38px,5.6vmin,52px);min-width:0;min-height:0;padding:0;line-height:1;border:1px solid color-mix(in srgb,${tone} 55%,transparent);border-radius:${radius};text-decoration:none;background:linear-gradient(#1d2134eb,#090d19ef);box-shadow:0 2px 9px #0004,inset 0 1px #ffffff1c;pointer-events:auto;cursor:pointer;${css||''}}
${a}::before,${a}::after{content:none}
${a}>span{display:block;width:100%;height:100%;background:center/83% auto no-repeat url(data:image/svg+xml;base64,${badge(word,tone)});pointer-events:none}
${a}:hover,${a}:focus-visible{border-color:${tone};background:#20263a;box-shadow:0 0 0 2px #0a0d16,0 0 0 4px ${tone}}
${a}:focus-visible{outline:2px solid white;outline-offset:3px}
${visible?`${a}{display:none}${scope} a[data-fichines][href]{display:block}`:''}
@media(max-width:580px),(max-height:450px){${a}{width:104px;height:34px}}
${compact?'@media(max-width:610px){'+compact+'}':''}${id==='desnivel'?a+'{width:calc(126px / var(--scale,1));height:calc(40px / var(--scale,1))}':''}</style><script>${title}(${mount.toString()})(${JSON.stringify(config)})</script>${end}`
}
const digest=buf=>createHash('sha256').update(buf).digest('hex')
function update(file,html,check){
 const raw=fs.readFileSync(file)
 const body=raw.lastIndexOf('</body>'), from=raw.lastIndexOf(start), to=raw.lastIndexOf(end)
 if(body<0||raw.length-body>100||((from<0)!==(to<0))||from>=0&&(to+end.length!==body||raw.indexOf(start)!==from))throw Error('Revisar final de '+file)
 const content=Buffer.from(html)
 const changed=!raw.subarray(from>=0?from:body,body).equals(content)
 const base=raw.subarray(0,from>=0?from:body), tail=raw.subarray(body)
 const result={file,sha256:digest(raw),base:createHash('sha256').update(base).update(tail).digest('hex'),changed}
 if(!changed)return result
 if(check)throw Error('Portada desactualizada en '+file)
 const tmp=file+'.fichines-'+process.pid
 const next=Buffer.concat([base,content,tail])
 fs.writeFileSync(tmp,next,{flag:'wx'})
 try{
  if(!fs.readFileSync(file).equals(raw))throw Error('Cambio concurrente en '+file)
  fs.renameSync(tmp,file)
 }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}
 result.sha256=digest(next)
 return result
}
export function portadas({portable=true,check=false,ids=[]}={}){
 const results=[]
 for(const menu of portable?['docs/index.html','Jugar.html']:['docs/index.html']){
  const source=fs.readFileSync(menu,'utf8')
  const word=source.match(/<g id="word"[\s\S]*?<\/g>/)[0].replace(/\s+/g,' ')
  const cards=[...source.matchAll(/<a href="([\w-]+\.html)"[^>]+data-story=/g)]
  const seen=new Set()
  for(const [tag,file] of cards){
   const id=tag.match(/ id="([\w-]+)"/)[1], tone=tag.match(/--tone:(#[\da-f]{6})/i)[1]
   if(seen.has(id))throw Error('ID repetido '+id)
   seen.add(id)
   if(ids.length&&!ids.includes(id))continue
   const web=menu.startsWith('docs/')
   results.push({id,...update((web?'docs/':'')+file,block(id,tone,word,web?'index.html':menu),check)})
  }
  if(!cards.length||ids.some(id=>!seen.has(id)))throw Error('Revisar selección en '+menu)
 }
 console.log('FICHINES ·',results.length,'portadas ·',results.filter(r=>r.changed).length,'cambios')
 return results
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2)
 const results=portadas({portable:!args.includes('--web'),check:args.includes('--check'),ids:args.filter(s=>!s.startsWith('--'))})
 if(args.includes('--report')){
  fs.mkdirSync('qa/fichines-23',{recursive:true})
  fs.writeFileSync('qa/fichines-23/versiones.json',JSON.stringify(results,null,2))
 }
}


