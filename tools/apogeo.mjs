import {buildSync} from 'esbuild'
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'

const dir = 'src/apogeo/'
const read = path => fs.readFileSync(path, 'utf8')
const b64 = (path, gzip=false) => {
  const file=fs.readFileSync(path)
  return (gzip?gzipSync(file,{level:9}):file).toString('base64')
}
export function buildApogeo({pack=true}={}){
  const assets={}
  for(const name of fs.readdirSync(dir+'assets')){
    if(name==='portada.png')continue
    assets[name]=b64(dir+'assets/'+name,name.endsWith('glb'))
  }
  const worker=read('docs/vision/tasks.js')+'\n'+read(dir+'tracking.js')
  const vision={worker, js:b64('docs/vision/wasm/vision_wasm_internal.js',true),
    wasm:b64('docs/vision/wasm/vision_wasm_internal.wasm',true), hand:b64('docs/models/hand.task',true)}
  const bundle=file=>buildSync({entryPoints:[dir+file],bundle:true,write:false,minify:true,legalComments:'inline',target:'es2022',format:'iife'}).outputFiles[0].text
  const script=bundle('main.js')
  const partition=bundle('partitionWorker.js')
  const data=JSON.stringify({assets,vision,partition}).replaceAll('<','\\u003c')
  const html=read(dir+'index.html')
    .replace('@font@',()=>b64('docs/archivo-latin-standard-normal.woff2'))
    .replace('@css@',()=>read(dir+'style.css'))
    .replace('@cover@',()=>b64(dir+'assets/portada.png'))
    .replace('<!--app-->',()=>'<script>window.orbitPack='+data+';\n'+script.replace(/<\/script/gi,'<\\/script')+'</script>')
  fs.writeFileSync('docs/Apogeo.html',html)
  if(pack)fs.writeFileSync('Apogeo.html',html)
  console.log('Apogeo.html · '+(html.length/1048576).toFixed(1)+' MiB')
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)buildApogeo({pack:!process.argv.includes('--web')})
