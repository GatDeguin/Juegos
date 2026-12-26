import fs from 'node:fs'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
const read=file=>fs.readFileSync(file,'utf8')
const assets=['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/pose.task']
export function buildTorrente({esbuild,modules,pack}){
 const bundle=file=>esbuild.buildSync({entryPoints:['src/torrente/'+file],nodePaths:[path.resolve(modules)],
    format:'iife',target:'es2022',bundle:true,write:false,minify:true,legalComments:'inline',charset:'utf8',
    loader:{'.woff2':'dataurl','.webp':'dataurl','.wav':'binary'}}).outputFiles[0].text
 const worker=read('docs/vision/tasks.js')+'\n'+read('src/rasante/worker.js')
 const js=bundle('main.js'),css=bundle('style.css')
 const embedded=Object.fromEntries(assets.map(key=>[key,pack?.[key]??gzipSync(fs.readFileSync('docs/'+key),{level:7}).toString('base64')]))
 const escape=s=>s.replace(/<\/script/gi,'<\\/script')
 for(const portable of pack?[false,true]:[false]){
  const html=read('src/torrente/index.html')
    .replace('index.html#torrente',portable?'Jugar.html#torrente':'index.html#torrente')
    .replace('/*CSS*/',()=>css)
    .replace('/*WORKER*/',()=>escape(worker))
    .replace('/*ASSETS*/',()=>JSON.stringify(embedded))
    .replace('/*GAME*/',()=>escape(js))
  const out=portable?'Torrente-Offline.html':'docs/Torrente.html'
  fs.writeFileSync(out,html)
  console.log(out,Math.round(Buffer.byteLength(html)/1024),'KiB')
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const modules=process.env.GAMES_DEPS||'node_modules'
 const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
 buildTorrente({esbuild,modules,pack:process.argv.includes('--web')?null:{}})
}
