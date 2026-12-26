import fs from 'node:fs'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
const read=f=>fs.readFileSync(f,'utf8')
const escapeScript=s=>s.replace(/<\/script/gi,'<\\/script')
export function buildBrava({esbuild,modules,pack,webFile='docs/Brava.html'}){
  const opts={bundle:true,minify:true,write:false,target:'es2022',nodePaths:[path.resolve(modules)],loader:{'.mp3':'binary','.webp':'dataurl','.woff2':'dataurl'}}
  const build=file=>esbuild.buildSync({...opts,entryPoints:['src/brava/'+file]}).outputFiles[0].text
  const js=build('main.js'),css=build('style.css'),worker=read('docs/vision/tasks.js')+'\n'+read('src/brava/worker.js')
  function write(file,models,home){
    fs.writeFileSync(file,`<!doctype html><html lang="es-AR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>BRAVA · Punta Aguja</title><link rel="icon" href="data:,"><style>${css}</style>
<body><canvas id="world"></canvas><main></main><video muted playsinline hidden></video>
<script id="tracker" type="text/plain">${escapeScript(worker)}</script>
<script id="assets" type="application/json">${JSON.stringify(models)}</script>
<script>const libraryPath='${home}';${escapeScript(js)}</script></body></html>`)
  }
  write(webFile,null,'index.html')
  if(pack)write('Brava-Offline.html',Object.fromEntries(Object.entries(pack).filter(([k])=>/pose\.task|vision_wasm_internal/.test(k))),'Jugar.html')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules',esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  const pack=process.argv.includes('--web')?null:{}
  if(pack)for(const f of ['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/pose.task'])
    pack[f]=gzipSync(fs.readFileSync('docs/'+f),{level:7}).toString('base64')
  buildBrava({esbuild,modules,pack})
}
