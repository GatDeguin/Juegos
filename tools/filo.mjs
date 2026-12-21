import fs from 'node:fs'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'

const read=f=>fs.readFileSync(f,'utf8')
export function buildFilo({esbuild,modules,pack}){
 const files=fs.readdirSync('docs/filo').filter(n=>/\.(jpg|png)$/.test(n))
 const js=esbuild.buildSync({entryPoints:['src/filo/main.js'],nodePaths:[path.resolve(modules)],format:'iife',bundle:true,write:false,target:'es2022',minify:true,charset:'utf8',legalComments:'inline'}).outputFiles[0].text
 const worker=read('docs/vision/tasks.js')+'\n'+read('src/filo/pose-worker.js')
 const escape=s=>s.replaceAll('</script','<\\/script')
 for(const standalone of pack?[false,true]:[false]){
  const asset=f=>standalone?'data:'+(f.endsWith('jpg')?'image/jpeg':f.endsWith('png')?'image/png':'font/woff2')+';base64,'+fs.readFileSync('docs/'+f).toString('base64'):f
  const payload=standalone?{js:pack['vision/wasm/vision_wasm_internal.js'],wasm:pack['vision/wasm/vision_wasm_internal.wasm'],pose:pack['models/pose.task']}:null
  const urls=Object.fromEntries(files.map(n=>[n.split('.')[0],asset('filo/'+n)]))
  const css=read('src/filo/style.css').replace('FONT1',asset('barlow-condensed-latin-800-italic.woff2')).replace('FONT2',asset('space-grotesk-latin-500-normal.woff2'))
  const page=read('src/filo/index.html')
   .replace('/*CSS*/',()=>css).replace('ASSETS',()=>JSON.stringify(urls)).replace('PACK',()=>JSON.stringify(payload))
   .replace('WORKER',()=>escape(worker)).replace('/*MAIN*/',()=>escape(js)).replace(/[ \t]+\n/g,'\n')
  const filename=standalone?'FILO-Offline.html':'docs/FILO.html'
  fs.writeFileSync(filename,page);console.log(filename,Math.round(Buffer.byteLength(page)/1024),'KiB')
 }
}
if(fileURLToPath(import.meta.url)===path.resolve(process.argv[1])){
 const modules=process.env.GAMES_DEPS||'node_modules'
 const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
 const pack=process.argv.includes('--web')?null:{}
 if(pack)for(const f of ['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/pose.task']){
  pack[f]=gzipSync(fs.readFileSync('docs/'+f),{level:7}).toString('base64')
 }
 buildFilo({esbuild,modules,pack})
}
