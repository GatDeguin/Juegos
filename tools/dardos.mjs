import fs from 'node:fs'
import {conBiblioteca} from './biblioteca.mjs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {localMenu} from './desnivel.mjs'

const base='src/dardos/'
const gz=data=>gzipSync(data,{level:9}).toString('base64')
const tag=(id,data)=>`<script type="application/octet-stream" id="${id}">${data}</script>`

// La web descarga el detector de manos recién al encender la cámara. Comparte los archivos con Liza.
const tracker={'a-wjs':'liza/vision_wasm_internal.js','a-wasm':'liza/vision_wasm_internal.wasm','a-hand':'models/hand.task'}

export function buildDardos({esbuild,modules,pack}){
  const bundle=(entry,extra={})=>esbuild.buildSync({entryPoints:[base+entry],nodePaths:[path.resolve(modules)],alias:{three:'three-dardos'},
    bundle:true,minify:true,format:'iife',target:'es2022',write:false,legalComments:'none',charset:'utf8',...extra}).outputFiles[0].text
  const game=bundle('main.js').replace(/<\/script/gi,'<\\/script')
  const worker=bundle('tracker.worker.js',{define:{'import.meta.url':'""'}})
  const index=JSON.parse(fs.readFileSync(base+'pack/geo.json','utf8'))
  const offsets={},images=[];let at=0
  for(const name of Object.keys(index.tex)){
    const image=fs.readFileSync(`${base}pack/${name}.webp`)
    offsets[name]=[at,image.length];at+=image.length;images.push(image)
  }
  const head=Buffer.from(JSON.stringify(offsets)),size=Buffer.alloc(4);size.writeUInt32LE(head.length)
  const assets=[tag('a-json',gz(JSON.stringify(index))),tag('a-geo',gz(fs.readFileSync(base+'pack/geo.bin'))),
    tag('a-tex',Buffer.concat([size,head,...images]).toString('base64')),tag('a-wk',gz(worker))]
  const face=(family,file,weight=400)=>`@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(modules,'@fontsource',file+'.woff2'),'base64')}) format('woff2')}`
  const fonts=[face('OleoS','oleo-script-swash-caps/files/oleo-script-swash-caps-latin-400-normal'),face('Oleo','oleo-script/files/oleo-script-latin-400-normal'),
    face('Barlow','barlow-condensed/files/barlow-condensed-latin-500-normal',500),face('Barlow','barlow-condensed/files/barlow-condensed-latin-700-normal',700),
    face('Tiza','gochi-hand/files/gochi-hand-latin-400-normal'),face('Lime','limelight/files/limelight-latin-400-normal')].join('\n')
  const page=fs.readFileSync(base+'page.html','utf8').replace('/*FONTS*/',()=>fonts)
  function write(file,offline){
    const camera=Object.entries(tracker).map(([id,url])=>offline
      ?tag(id,pack[url]||gz(fs.readFileSync('docs/'+url)))
      :`<script type="application/octet-stream" id="${id}" data-url="${url}"></script>`)
    const html=page.replace('<!--ASSETS-->',()=>[...assets,...camera].join('\n')).replace('<!--JS-->',()=>`<script>${game}</script>`)
    fs.writeFileSync(file,conBiblioteca(html,'ultima-ronda',offline))
    console.log(file,Math.round(fs.statSync(file).size/1024),'KiB')
  }
  write('docs/Ultima-Ronda.html',false)
  if(pack)write('Ultima-Ronda-Offline.html',true)
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules',esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  const web=process.argv.includes('--web')
  buildDardos({esbuild,modules,pack:web?null:{}})
  if(!web)fs.writeFileSync('Jugar.html',localMenu())
}
