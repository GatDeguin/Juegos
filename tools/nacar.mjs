import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {copiarPortatil} from './biblioteca.mjs'

const read=file=>fs.readFileSync(file,'utf8').replace(/\r\n?/g,'\n')
const assets=['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/face.task','models/hand.task']

export function buildNacar({esbuild,modules,pack}){
  const compile=file=>esbuild.buildSync({entryPoints:['src/nacar/'+file],nodePaths:[path.resolve(modules)],
    format:'iife',target:'es2022',bundle:true,write:false,minify:true,legalComments:'inline',charset:'utf8',
    loader:{'.woff2':'dataurl','.webp':'dataurl','.mp3':'dataurl'}}).outputFiles[0].text
  // Both editions are self-contained, including the worker. No server required for file://.
  const resources=assets.map(key=>pack?.[key]||gzipSync(fs.readFileSync('docs/'+key),{level:7}).toString('base64'))
  const worker=read('docs/vision/tasks.js')+'\n'+read('src/nacar/worker.js')
  const script=s=>s.replace(/<\/script/gi,'<\\/script')
  const html=read('src/nacar/index.html')
    .replace('/*CSS*/',()=>compile('style.css'))
    .replace('/*HABITAT*/',()=>script(compile('habitat.js')))
    .replace('/*WORKER*/',()=>script(worker))
    .replace('/*ASSETS*/',()=>JSON.stringify(resources))
    .replace('/*GAME*/',()=>script(compile('main.js')))
  fs.writeFileSync('docs/Nacar.html',html)
  if(pack)copiarPortatil('Nacar.html')
  console.log('Nacar.html',Math.round(Buffer.byteLength(html)/1024),'KiB')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules'
  const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  buildNacar({esbuild,modules,pack:process.argv.includes('--web')?null:{}})
}
