import fs from 'node:fs'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
const read=f=>fs.readFileSync(f,'utf8')
export function buildRasante({esbuild,modules,pack}){
 const opts={nodePaths:[path.resolve(modules)],bundle:true,minify:true,charset:'utf8',target:'es2022',write:false,loader:{'.woff2':'dataurl','.webp':'dataurl','.jpg':'dataurl'}}
 const bundle=entry=>esbuild.buildSync({...opts,entryPoints:['src/rasante/'+entry]}).outputFiles[0].text.replace(/[ \t]+$/gm,'')
 const css=bundle('game.css')+'\n'+bundle('precision.css'),js=bundle('main.js')
 const worker=read('docs/vision/tasks.js')+'\n'+read('src/rasante/worker.js')
 const esc=s=>s.replace(/<\/script/gi,'<\\/script')
 for(const portable of pack?[false,true]:[false]){
  const assets=portable?Object.fromEntries(Object.entries(pack).filter(([p])=>/vision_wasm_internal|models\/pose/.test(p))):null
  const out=portable?'Rasante-Offline.html':'docs/Rasante.html'
  fs.writeFileSync(out,`<!doctype html><html lang="es-AR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Rasante · Patagonia</title><link rel="icon" href="data:,"><style>${css}</style></head>
<body><canvas id="world" aria-label="Vuelo en traje de alas"></canvas><div id="light"></div>
<main></main><div id="ui"></div><aside hidden><div id="live"><video autoplay playsinline muted></video><canvas id="bones" width="640" height="360"></canvas></div><footer>WEBCAM <b id="angle">CENTRO</b></footer></aside>
<div role="status" id="toast"></div>
<script type="text/plain" id="tracker">${esc(worker)}</script>
<script type="application/json" id="assets">${JSON.stringify(assets)}</script>
<script>const libraryPath='${portable?'Jugar':'index'}.html';${esc(js)}</script></body></html>`)
  console.log(out,Math.round(fs.statSync(out).size/1024),'KiB')
 }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const modules=process.env.GAMES_DEPS||'node_modules',esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
 const pack=process.argv.includes('--web')?null:{}
 if(pack)for(const p of ['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/pose.task'])pack[p]=gzipSync(fs.readFileSync('docs/'+p),{level:7}).toString('base64')
 buildRasante({modules,esbuild,pack})
}
