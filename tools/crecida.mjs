import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {copiarPortatil} from './biblioteca.mjs'

const read=p=>fs.readFileSync(p,'utf8')
export function buildRiendas({modules,esbuild,pack}){
  const compile=file=>esbuild.buildSync({entryPoints:['src/crecida/'+file],nodePaths:[path.resolve(modules)],
    format:'iife',target:'es2022',bundle:true,write:false,minify:true,legalComments:'inline',charset:'utf8',
    loader:{'.woff2':'dataurl','.webp':'dataurl','.jpg':'dataurl','.png':'dataurl','.glb':'binary','.pcm':'binary'}}).outputFiles[0].text
  const keys=['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/face.task']
  const resources=keys.map(k=>pack?.[k]||gzipSync(fs.readFileSync('docs/'+k),{level:7}).toString('base64'))
  const escape=s=>s.replace(/<\/script/gi,'<\\/script')
  const html=read('src/crecida/index.html')
    .replace('/*STYLE*/',()=>compile('estilo.css'))
    .replace('/*WORKER*/',()=>escape(read('docs/vision/tasks.js')+'\n'+read('src/crecida/rostro.js')))
    .replace('/*MODELS*/',()=>JSON.stringify(resources))
    .replace('/*GAME*/',()=>escape(compile('juego.js')))
  fs.writeFileSync('docs/Riendas.html',html)
  if(pack)copiarPortatil('Riendas.html')
  console.log('Riendas.html',Math.round(Buffer.byteLength(html)/1024),'KiB')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules'
  buildRiendas({esbuild:createRequire(import.meta.url)(path.resolve(modules,'esbuild')),modules,pack:process.argv.includes('--web')?null:{}})
  const {portadas}=await import('./fichines.mjs')
  portadas({portable:!process.argv.includes('--web'),ids:['riendas']})
}
