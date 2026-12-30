import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import vm from 'node:vm'
import {buildTennis} from './tenis.mjs'
import {buildFreeKick} from './tiro-libre.mjs'
import {buildGolf} from './golf.mjs'
import {buildRasante} from './rasante.mjs'
import {buildBrava} from './brava.mjs'
import {buildFilo} from './filo.mjs'
import {buildLiza} from './liza.mjs'
import {buildDardos} from './dardos.mjs'
import {buildPique} from './pique.mjs'
import {buildPolvareda} from './polvareda.mjs'
import {buildPeralte} from './peralte.mjs'
import {buildNacar} from './nacar.mjs'
import {buildRiendas} from './crecida.mjs'
import {buildTorrente} from './torrente.mjs'
import {buildApogeo} from './apogeo.mjs'
import {buildTercerToque} from './tercer-toque.mjs'
import {copiarPortatil} from './biblioteca.mjs'
import {buildArcade} from './feria-esgrima.mjs'
import {buildDesnivel,localMenu} from './desnivel.mjs'
import {portadas} from './fichines.mjs'
import {manosPulso} from './pulso-glove/manos.mjs'
import {buildVector02} from './vector02.mjs'

const modules=process.env.GAMES_DEPS||'node_modules'
const esbuild=createRequire(import.meta.url)(path.resolve(modules,'esbuild'))
const portable=!process.argv.includes('--web')
const selection=[['--pulso','pu','pulso'],['--vuelo','vu','vuelo-salvaje'],['--vector','ve','vectorzero']].filter(([flag])=>process.argv.includes(flag))
const partial=selection.length>0
const read=f=>fs.readFileSync(f,'utf8')
const games={pu:'Pulso.html',ve:'VectorZero-Webcam.html',vu:'Vuelo-Salvaje-Webcam.html'}
const times=JSON.parse(read('src/voces/duraciones.json'))
const scripts={}
let chapter,id
for(const line of read('src/guion.txt').split(/\r?\n/)){
  if(line.startsWith('# ')){id=line.slice(2);scripts[id]=[];continue}
  if(!line)continue
  const [who,es,en]=line.split('|')
  if(!isNaN(+who)){chapter={no:+who,title:es,en,lines:[]};scripts[id].push(chapter);continue}
  const k=createHash('sha1').update(line).digest('hex').slice(0,12)
  // Partes de operaciones de Contravía. Dejá explícitas las líneas
  // escritas, de modo que una voz extraviada aún falle la compilación.
  if(id==='ve'&&['Parte 04','Soto'].includes(who)){
    chapter.lines.push({who,es,en,time:Math.max(es.length,en.length)*.047,dispatch:true})
    continue
  }
  const audio='data:audio/ogg;base64,'+fs.readFileSync('src/voces/'+k+'.ogg').toString('base64')
  if(!(times[k]>0))throw Error('Falta duración '+line)
  chapter.lines.push({who,es,en,audio,time:times[k]})
}
const radio={pu:{},ve:{},vu:{}}
for(const row of read('src/radio.txt').split(/\r?\n/)){
  if(!row)continue
  if(row.startsWith('# ')){id=row.slice(2);continue}
  const [cue,who,es,en]=row.split('|')
  const key=createHash('sha1').update([who,es,en].join('|')).digest('hex').slice(0,12)
  radio[id][cue]={who,es,en,audio:'data:audio/ogg;base64,'+fs.readFileSync('src/voces/'+key+'.ogg').toString('base64')}
}
const bundles={}
const runtime=k=>bundles[k==='pu'?1:0]??=esbuild.buildSync({define:{__OTHER_SPORT__:String(k!=='pu')},entryPoints:['src/story.js'],nodePaths:[path.resolve(modules)],target:'es2022',format:'iife',globalName:'JuegosTV',bundle:true,write:false,minify:true,legalComments:'inline',charset:'utf8'}).outputFiles[0].text
const style=read('src/story.css')
let offline=''
const pack=portable?{}:null
if(portable){
  if(!partial)fs.writeFileSync('Jugar.html',localMenu())
  for(const f of ['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/hand.task','models/face.task','models/pose.task']){
    pack[f]=gzipSync(fs.readFileSync('docs/'+f),{level:7}).toString('base64')
  }
  const worker=read('docs/vision/tasks.js')+'\n'+read('docs/tracker.js')
    .replace("const asset=path=>new URL(path,self.location.href).href","const urls={}, asset=path=>urls[path]")
    .replace("importScripts(asset('vision/tasks.js'))",'')
    .replace('async function setup(role){',`async function setup(role,pack){
      for(const [key,value] of Object.entries(JSON.parse(pack))){
        if((role==='view'||role==='ring')&&key.includes('hand.task')||role==='hands'&&/face|pose/.test(key)||
           role==='corner'&&key.includes('pose.task')||role==='strike'&&/face|hand/.test(key))continue
        const body=new Blob([Uint8Array.from(atob(value),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))
        const type=key.endsWith('.js')?'text/javascript':key.endsWith('.wasm')?'application/wasm':'application/octet-stream'
        urls[key]=URL.createObjectURL(new Blob([await new Response(body).arrayBuffer()],{type}))
      }`)
    .replace("await FilesetResolver.forVisionTasks(asset('vision/wasm'))","{wasmLoaderPath:asset('vision/wasm/vision_wasm_internal.js'),wasmBinaryPath:asset('vision/wasm/vision_wasm_internal.wasm')}")
    .replace('image,time,role','image,time,role,pack').replace('setup(role).catch','setup(role,pack).catch')
  offline='<script id="offline-worker" type="text/plain">'+worker.replaceAll('</script','<\\/script')+'</script><script id="offline-models" type="application/json">'+JSON.stringify(pack)+'</script>'
}
if(!partial){
buildTennis({modules,esbuild,pack})
buildFreeKick({modules,esbuild,pack})
buildGolf(portable,esbuild)
buildArcade({modules,pack})
buildFilo({esbuild,modules,pack})
buildBrava({esbuild,modules,pack})
buildRasante({esbuild,modules,pack})
buildDesnivel({modules,esbuild,pack})
buildLiza({modules,esbuild,pack})
buildDardos({modules,esbuild,pack:portable?{}:null})
buildPique({modules,esbuild,pack})
buildTercerToque({pack})
buildPolvareda({modules,esbuild,pack})
buildPeralte({modules,esbuild,pack})
buildNacar({modules,esbuild,pack})
buildRiendas({modules,esbuild,pack})
buildTorrente({modules,esbuild,pack})
buildApogeo({pack:portable})
if(portable)copiarPortatil('Chuza.html')
}
for(const [k,name] of Object.entries(games)){
  if(partial&&!selection.some(([,id])=>id===k))continue
  if(k==='ve'&&!process.argv.includes('--beta01')){
    buildVector02({esbuild,offline,portable,modules,chapters:scripts.ve,radio:radio.ve})
    continue
  }
  const raw=read('src/base/'+k+'.js')
  const base=esbuild.transformSync(raw,{minify:true,target:'es2022',charset:'utf8',legalComments:'inline'}).code
  const model=fs.readFileSync('src/props/'+k+'.glb').toString('base64')
  const boxer=k==='pu'?'const PLATEA_MAP="data:image/webp;base64,'+fs.readFileSync('src/props/platea.webp').toString('base64')+'",PULSO_FX="'+fs.readFileSync('src/props/pulso-fx.mp3').toString('base64')+'",RING_KIT="'+fs.readFileSync('src/props/esquina.bin').toString('base64')+'",RING_MESH="'+fs.readFileSync('src/props/ring.bin').toString('base64')+'",RING_SKIN='+read('src/props/ring-textures.json')+';':''
  const track=k==='pu'?'/*! '+read(path.resolve(modules,'meshoptimizer/LICENSE.md'))+' */\nconst PULSO_RX="'+fs.readFileSync('src/props/pulso-rx.bin').toString('base64')+'",PULSO_HAND='+manosPulso()+',PULSO_CLUB="'+fs.readFileSync('src/props/pulso-club.ogg').toString('base64')+'";':''
  const js=boxer+track+runtime(k)+'\nconst createStory=JuegosTV.createStory,CHAPTERS='+JSON.stringify(scripts[k])+',RADIO='+JSON.stringify(radio[k])+',PROP="'+model+'";\n'+base
  new vm.Script(js,{filename:name})
  const html=read('src/base/'+k+'.html').replace('</style>',()=>'</style><style>'+style+'</style>')
  const code='<script>'+js.replaceAll('</script','<\\/script')+'</script>'
  if(k==='ve'){
    if(!portable)throw Error('La beta 0.1 se conserva como edición local')
    fs.writeFileSync('VectorZero-0.1.html',html.replace('<!--MODULE-->',()=>offline+code))
    continue
  }
  fs.writeFileSync('docs/'+name,html.replace('<!--MODULE-->',()=>code))
  if(portable)fs.writeFileSync(name,html.replace('<!--MODULE-->',()=>offline+code))
  console.log(name,scripts[k].length,'escenas',Math.round(fs.statSync('docs/'+name).size/1024),'KiB web')
}
portadas({portable,ids:selection.map(([, ,id])=>id)})
