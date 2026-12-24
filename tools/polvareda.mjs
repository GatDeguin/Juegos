import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'
import {conBiblioteca,copiarPortatil} from './biblioteca.mjs'

const base='src/polvareda/'
const read=file=>fs.readFileSync(file,'utf8')
const encoded=(file,compress=false)=>{
  const data=fs.readFileSync(file)
  return (compress?gzipSync(data,{level:9}):data).toString('base64')
}
const serialize=value=>JSON.stringify(value).replaceAll('<','\\u003c')

export function buildPolvareda({modules,esbuild,pack}){
  const resources={}
  for(const file of fs.readdirSync(base+'assets').sort()){
    resources[file]=encoded(base+'assets/'+file,file.endsWith('.bin'))
  }
  resources.mpjs=encoded('docs/vision/wasm/vision_wasm_internal.js',true)
  resources.mpwasm=encoded('docs/vision/wasm/vision_wasm_internal.wasm',true)
  resources.mppose=encoded('docs/models/pose.task',true)

  const fonts=fs.readdirSync(base+'fonts').sort().map(file=>{
    const [,variant,weight]=/^saira-(extra|semi)-condensed-(\d+)\.woff2$/.exec(file)
    const family=variant==='extra'?'Saira Extra Condensed':'Saira Semi Condensed'
    return `@font-face{font-family:'${family}';font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${encoded(base+'fonts/'+file)}) format('woff2')}`
  }).join('')
  const compile=(entry,options={})=>esbuild.buildSync({
    entryPoints:[base+entry],write:false,minify:true,legalComments:'none',...options
  }).outputFiles[0].text
  const css=fonts+compile('src/estilo.css')
  const js=compile('main.js',{bundle:true,format:'iife',target:'es2022',nodePaths:[path.resolve(modules)]})
  const data=`globalThis.__POLV=${serialize(resources)};
globalThis.__TAREAS=${serialize(read('docs/vision/tasks.js'))};
globalThis.__OBRERO=${serialize(read(base+'src/obrero.js'))};`
  const html=read(base+'plantilla.html')
    .replace('/*ESTILO*/',()=>css)
    .replace('<!--CODIGO-->',()=>`<script>${data}</script>\n<script>${js.replace(/<\/script/gi,'<\\/script')}</script>`)
  fs.writeFileSync('docs/Polvareda.html',conBiblioteca(html,'polvareda'))
  if(pack)copiarPortatil('Polvareda.html')
  console.log('Polvareda.html',Math.round(fs.statSync('docs/Polvareda.html').size/1024),'KiB')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const modules=process.env.GAMES_DEPS||'node_modules'
  const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
  buildPolvareda({esbuild,modules,pack:!process.argv.includes('--web')})
}
