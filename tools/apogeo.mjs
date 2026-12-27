import {buildSync} from 'esbuild'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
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
  // Four independently cached pieces. Remain usable over file:// inside
  // the web folder as well as in the standalone, inlined portable edition.
  const sections={mapas:{},estacion:{},radio:{},manos:vision}
  for(const [name,value] of Object.entries(assets)){
    const key=name.endsWith('.glb')?'estacion':name.endsWith('.wav')?'radio':'mapas'
    sections[key][name]=value
  }
  const files={}
  fs.mkdirSync('docs/apogeo',{recursive:true})
  for(const [key,payload] of Object.entries(sections)){
    const path='apogeo/'+key+'.js',out='docs/'+path
    const json=JSON.stringify(payload)
    const source=(key==='manos'?'window.orbitPack.vision='+json:'Object.assign(window.orbitPack.assets,'+json+')')+
     ';window.orbitPack.ready.'+key+'=true;'
    if(!fs.existsSync(out)||read(out)!==source)fs.writeFileSync(out,source)
    files[key]=path+'?v='+createHash('sha256').update(source).digest('hex').slice(0,12)
  }
  const credits=['gnm','Apache-2.0'].map(name=>read('docs/licencias/'+name+'.txt')).join('\n\n')
  const template=read(dir+'index.html')
    .replace('</body>',()=>'<script type="text/plain" id="licencia-gnm">'+credits+'</script></body>')
    .replace('@font@',()=>b64('docs/archivo-latin-standard-normal.woff2'))
    .replace('@css@',()=>read(dir+'style.css'))
    .replace('@cover@',()=>b64(dir+'assets/portada.png'))
  const page=payload=>template.replace('<!--app-->',()=>'<script>window.orbitPack='+JSON.stringify(payload).replaceAll('<','\\u003c')+';\n'+script.replace(/<\/script/gi,'<\\/script')+'</script>')
  const write=(file,payload)=>{
   const html=page(payload)
   fs.writeFileSync(file,html)
   console.log(file+' · '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
  }
  write('docs/Apogeo.html',{assets:{},ready:{},files,partition})
  if(pack)write('Apogeo.html',{assets,vision,partition})
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)buildApogeo({pack:!process.argv.includes('--web')})
