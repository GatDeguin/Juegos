import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'

const base='src/liza/'
const read=file=>fs.readFileSync(base+'src/'+file,'utf8')
const parts=['a-base','r-render','retrato','r-material','r-trazado','atmosfera','agua','lumbres','pabellon','m-mundo','c-cuerpo','vestuario','c2-rival','g-gente','miembros','x-efectos','s-sonido','brazos','d-camara','pose','e-jugador','f-juego']

export function buildLiza({esbuild,modules,pack,preview,offlineFile}){
  const gnm=esbuild.buildSync({entryPoints:['src/gnm/gestos.js'],bundle:true,format:'iife',globalName:'GNM',minify:true,write:false}).outputFiles[0].text
  const game=gnm+'\n'+parts.map(name=>read(name+'.js')).join('\n')
  const used=new Set(Array.from(game.matchAll(/THREE\.(\w+)/g),m=>m[1]))
  used.delete('mergeGeometries')
  const three=esbuild.buildSync({
    stdin:{contents:`export { ${[...used].join(',')} } from 'three-liza'; export {mergeGeometries} from 'three-liza/addons/utils/BufferGeometryUtils.js'`,resolveDir:process.cwd()},
    nodePaths:[path.resolve(modules)],bundle:true,minify:true,format:'iife',globalName:'THREE',
    write:false,target:'es2022',legalComments:'none'
  }).outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
  const font=(name,weight)=>fs.readFileSync(path.join(modules,'@fontsource',name,'files',`${name}-latin-${weight}-normal.woff2`),'base64')
  const assets=fs.readdirSync(base+'pack').sort().map(name=>
    `<script type="text/plain" data-r="${name}">${fs.readFileSync(base+'pack/'+name,'base64')}</script>`
  ).join('\n')

  // El rastreador se carga únicamente al elegir «Tu mano».
  const vision=path.join(modules,'@mediapipe/tasks-vision')
  if(!preview){
    fs.mkdirSync('docs/liza',{recursive:true})
    fs.copyFileSync(path.join(vision,'vision_bundle.mjs'),'docs/liza/vision.js')
    for(const ext of ['js','wasm']){
      const file='vision_wasm_internal.'+ext
      fs.copyFileSync(path.join(vision,'wasm',file),'docs/liza/'+file)
    }
  }
  const tracker={js:'liza/vision.js',loader:'liza/vision_wasm_internal.js',wasm:'liza/vision_wasm_internal.wasm',mano:'models/hand.task',cara:'models/liza-face.tflite',pose:'models/pose.task'}
  const template=read('page.html')
  const common={F1:font('grenze-gotisch',700),F2:font('grenze',400),F3:font('grenze',600),THREE:three,GAME:game}
  function write(file,offline){
    const resources=Object.entries(tracker).map(([key,url])=>{
      if(!offline)return `<script type="text/plain" data-v="${key}" data-url="${url}"></script>`
      const data=pack[url]||gzipSync(fs.readFileSync('docs/'+url),{level:7}).toString('base64')
      return `<script type="text/plain" data-v="${key}">${data}</script>`
    })
    const fields={...common,HOME:offline?'Jugar.html':'index.html',RECURSOS:[assets,...resources].join('\n')}
    fs.writeFileSync(file,template.replace(/__([A-Z0-9]+)__/g,(_,key)=>fields[key]))
    console.log(file,Math.round(fs.statSync(file).size/1024),'KiB')
  }
  write(preview||'docs/Liza.html',false)
  if(pack)write(offlineFile||'Liza-Offline.html',true)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules'
  const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  buildLiza({esbuild,modules,pack:process.argv.includes('--web')?null:{}})
}
