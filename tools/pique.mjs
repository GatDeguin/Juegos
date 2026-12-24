import fs from 'node:fs'
import {conBiblioteca} from './biblioteca.mjs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'

const base=process.env.PIQUE_BASE||'src/pique/'

// Un solo gzip con índice: [largo del índice][índice JSON][archivos alineados a 16 bytes]
export function empaqueta(dir){
  const ix={},partes=[]
  let o=0
  for(const n of fs.readdirSync(dir).sort()){
    const b=fs.readFileSync(path.join(dir,n)),z=(16-b.length%16)%16
    ix[n]=[o,b.length];partes.push(b,Buffer.alloc(z));o+=b.length+z
  }
  const j=Buffer.from(JSON.stringify(ix)),h=Buffer.alloc(4)
  h.writeUInt32LE(j.length)
  const z=(16-(4+j.length)%16)%16
  const crudo=Buffer.concat([h,j,Buffer.alloc(z),...partes])
  return {n:crudo.length,b64:gzipSync(crudo,{level:9}).toString('base64')}
}

export function buildPique({esbuild,modules,pack,preview,offlineFile,docs='docs/'}){
  const js=esbuild.buildSync({entryPoints:[base+'src/juego.js'],nodePaths:[path.resolve(modules)],bundle:true,minify:!process.env.PIQUE_DEV,
    format:'iife',target:'es2022',write:false,legalComments:'none',charset:'utf8'}).outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
  const font=(name,w)=>fs.readFileSync(base+`fuentes/${name}-latin-${w}-normal.woff2`,'base64')
  const pk=empaqueta(base+'pack')
  const vision=path.join(modules,'@mediapipe/tasks-vision')
  // Reutiliza los archivos de seguimiento que ya publica Liza y el modelo de cuerpo de la biblioteca.
  const local={js:path.join(vision,'vision_bundle.mjs'),loader:path.join(vision,'wasm/vision_wasm_internal.js'),wasm:path.join(vision,'wasm/vision_wasm_internal.wasm'),pose:docs+'models/pose.task'}
  const url={js:'liza/vision.js',loader:'liza/vision_wasm_internal.js',wasm:'liza/vision_wasm_internal.wasm',pose:'models/pose.task'}
  const plantilla=fs.readFileSync(base+'src/page.html','utf8')
  const campos={F9:font('big-shoulders-display',900),F7:font('big-shoulders-display',700),A5:font('archivo',500),A7:font('archivo',700),JS:js}
  function write(file,offline){
    const rec=[`<script type="text/plain" id="pk" data-n="${pk.n}">${pk.b64}</script>`,...Object.keys(url).map(k=>offline
      ?`<script type="text/plain" data-v="${k}">${gzipSync(fs.readFileSync(local[k]),{level:7}).toString('base64')}</script>`
      :`<script type="text/plain" data-v="${k}" data-url="${url[k]}"></script>`)].join('\n')
    const html=plantilla.replace(/__([A-Z0-9]+)__/g,(m,k)=>k==='REC'?rec:campos[k]??m)
    fs.writeFileSync(file,conBiblioteca(html,'pique',offline))
    console.log(file,Math.round(fs.statSync(file).size/1024),'KiB')
  }
  write(preview||docs+'Pique.html',false)
  if(pack)write(offlineFile||'Pique-Offline.html',true)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules'
  const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  buildPique({esbuild,modules,pack:process.argv.includes('--web')?null:{},preview:process.env.PIQUE_WEB,offlineFile:process.env.PIQUE_OFF,docs:process.env.PIQUE_DOCS})
}
