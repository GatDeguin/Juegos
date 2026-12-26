import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {copiarPortatil} from './biblioteca.mjs'

const read=file=>fs.readFileSync(file,'utf8')
const src='src/peralte/'
export function buildPeralte({modules,esbuild,pack}){
  const compile=file=>esbuild.buildSync({
    entryPoints:[src+file],nodePaths:[path.resolve(modules)],format:'iife',target:'es2022',
    bundle:true,write:false,minify:true,legalComments:'inline',charset:'utf8',loader:{'.woff2':'dataurl','.wav':'binary'}
  }).outputFiles[0].text
  const model=file=>pack?.[file]||gzipSync(fs.readFileSync('docs/'+file),{level:7}).toString('base64')
  const assets={js:model('vision/wasm/vision_wasm_internal.js'),wasm:model('vision/wasm/vision_wasm_internal.wasm'),pose:model('models/pose.task')}
  const inline=file=>'data:image/png;base64,'+fs.readFileSync(src+file).toString('base64')
  const script=code=>code.replace(/<\/script/gi,'<\\/script')
  const html=read(src+'index.html')
    .replace('/*CSS*/',()=>compile('style.css'))
    .replace('COVER_DATA',()=>inline('portada.png'))
    .replace('/*WORKER*/',()=>script(read('docs/vision/tasks.js')+'\n'+read('src/polvareda/src/obrero.js')))
    .replace('/*MODELS*/',()=>JSON.stringify(assets))
    .replace('/*GAME*/',()=>script(compile('main.js')))
  fs.writeFileSync('docs/Peralte.html',html)
  if(pack)copiarPortatil('Peralte.html')
  console.log('Peralte.html',Math.round(Buffer.byteLength(html)/1024),'KiB')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules'
  const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  buildPeralte({esbuild,modules,pack:process.argv.includes('--web')?null:{}})
}
