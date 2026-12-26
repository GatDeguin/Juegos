import fs from 'node:fs'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'

const read=p=>fs.readFileSync(p,'utf8')
export function buildDesnivel({esbuild,modules,pack}){
  const base='src/desnivel/'
  const opts={bundle:true,write:false,minify:true,charset:'utf8',legalComments:'inline',nodePaths:[path.resolve(modules)],target:'es2022'}
  const js=esbuild.buildSync({...opts,entryPoints:[base+'main.js'],loader:{'.webp':'dataurl','.hdr':'dataurl','.bin':'binary'}}).outputFiles[0].text
  const css=esbuild.buildSync({...opts,entryPoints:[base+'game.css'],loader:{'.woff2':'dataurl'}}).outputFiles[0].text
  const tracker=read('docs/vision/tasks.js')+'\n'+read(base+'worker.js')
  function write(file,assets,home){
    const script=s=>s.replace(/<\/script/gi,'<\\/script')
    fs.writeFileSync(file,`<!doctype html><html lang="es-AR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Desnivel · Praga</title><link rel="icon" href="data:,"><style>${css}</style></head>
<body><canvas id="world" hidden></canvas><main></main>
<script id="tracker" type="text/plain">${script(tracker)}</script>
<script id="assets" type="application/json">${JSON.stringify(assets)}</script>
<script>const libraryPath='${home}';${script(js)}</script></body></html>`)
    console.log(file,Math.round(fs.statSync(file).size/1024),'KiB')
  }
  write('docs/Desnivel.html',null,'index.html')
  if(pack)write('Desnivel-Offline.html',Object.fromEntries(Object.entries(pack).filter(([f])=>/pose\.task|vision_wasm_internal/.test(f))),'Jugar.html')
}

export function localMenu(){
  const menu=read('docs/index.html')
  return menu.replace(/href="([\w_-]+)\.html"/g,(full,k)=>{
    const map={Tenis:'Tenis',Golf:'Golf',Feria_Nocturna:'Feria-Nocturna',esgrima:'Esgrima','tiro-libre':'Tiro-Libre',Desnivel:'Desnivel',Brava:'Brava',Rasante:'Rasante',FILO:'FILO',Liza:'Liza','Ultima-Ronda':'Ultima-Ronda',Pique:'Pique',Torrente:'Torrente'}
    return map[k]?'href="'+map[k]+'-Offline.html"':full
  }).replace(/[\w-]+\.(?:jpg|webp|woff2|png)/g,file=>{
    const mime=file.endsWith('.jpg')?'image/jpeg':file.endsWith('.webp')?'image/webp':file.endsWith('.png')?'image/png':'font/woff2'
    return 'data:'+mime+';base64,'+fs.readFileSync('docs/'+file).toString('base64')
  })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules',esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  const pack={}
  if(!process.argv.includes('--web'))for(const f of ['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/pose.task'])
    pack[f]=gzipSync(fs.readFileSync('docs/'+f),{level:7}).toString('base64')
  buildDesnivel({esbuild,modules,pack:process.argv.includes('--web')?null:pack})
  if(!process.argv.includes('--web'))fs.writeFileSync('Jugar.html',localMenu())
}
