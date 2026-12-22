import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'

const out=process.env.RASANTE_FRAMES||'qa/rasante/rsi5/'
fs.mkdirSync(out,{recursive:true})
const before=process.argv.includes('--before'),opening=process.argv.includes('--canopy')
const stage=process.argv.find(value=>/^--stage=[1-8]$/.test(value))?.slice(-1)
const tag=stage?'v'+stage:opening?'brake':before?'A':'B'
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(-650));console.log(errors.at(-1))}})
 await p.goto(pathToFileURL(stage?out+tag+'.html':before?out+'base.html':'Rasante-Offline.html').href+'?qa=1')
 await p.evaluate(async()=>{__flight.act('valley');await __flight.prepare(false);__flight.act('home')})
 // Save fixed states for inspecting a different build at the exact same instant.
 const photos=[[0,'pov'],[55],[310],[625,'pov'],[1050],[1495,'pov'],[1605],[1652],[1652,'pov'],[1907],[2095,'pov'],[2270],[3100],[3510,'pov'],[3790],[4000,'chase',2.5],[1915,'front'],[1685,'pov']]
 const {frames}=run('valley')
 const fixtures=photos.map(([s,mode='chase',fin=0])=>({s,mode,fin,f:frames.find(v=>v.s>=s)}))
 if(before)fs.writeFileSync(out+'states.json',JSON.stringify(fixtures))
 const moments=[0,.04,.08,.12,.16,.2,.24,.28,.32,.36,.4,.5,.6,.7,.8,.95,1.1,1.45]
 const samples=opening?moments.map(fin=>({s:Math.round(fin*100),mode:'chase',fin,f:frames.at(-1)})):!before&&fs.existsSync(out+'states.json')?JSON.parse(fs.readFileSync(out+'states.json')):fixtures
 for(const {s,mode,fin,f} of samples){
  const result=await p.evaluate(({mode,fin,f,library})=>{
   const {view}=__flight.current,canvas=document.querySelector('#world')
   const init=JSON.stringify(f)
   view.render(f,mode,false,fin)
   if(JSON.stringify(f)!==init)throw Error('La cámara modificó la simulación')
   if(!view.cam.projectionMatrix.elements.concat(view.cam.matrixWorld.elements).every(Number.isFinite))throw Error('Cámara inválida')
   const url=canvas.toDataURL('image/jpeg',.95)
   return {url,webp:library?canvas.toDataURL('image/webp',.94):null}
  },{f,mode,fin,library:s===1652&&tag==='B'&&process.argv.includes('--library')})
  if(result.webp)fs.writeFileSync('docs/rasante-'+(mode==='pov'?'pov':'arco')+'.webp',Buffer.from(result.webp.split(',')[1],'base64'))
  // The old river looked like a solid stripe despite passing the full-frame
  // exposure checks. Measure local variation below the boots, away from HUD,
  // silhouette and cliff. Ignore the strongest edges of the river itself.
  if(s===2270&&!opening&&mode==='chase'){
   const detail=await p.evaluate(async url=>{
    const img=new Image();img.src=url;await img.decode()
    const c=document.createElement('canvas');c.width=192;c.height=104
    const g=c.getContext('2d')
    g.drawImage(img,-544,-600)
    const data=g.getImageData(0,0,192,104).data,tiles=[]
    for(let y=0;y<104;y+=8)for(let x=0;x<192;x+=8){
     let sum=0,sq=0
     for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const l=data[4*((y+j)*192+x+i)+1]
      sum+=l;sq+=l*l
     }
     tiles.push(Math.sqrt(Math.max(0,sq/64-(sum/64)**2)))
    }
    return tiles.sort((a,b)=>a-b)[tiles.length/2]
   },result.url)
   console.log('Contraste local del río',tag,detail.toFixed(2))
   // Control at 720p measured 2.61 with flat water, 8.47 with scree.
   if(!before)assert(detail>4,'El lecho bajo el piloto perdió el relieve')
  }
  const jpg=Buffer.from(result.url.split(',')[1],'base64')
  assert(jpg.length>30000,'Captura sin detalle en '+s+' '+mode)
  fs.writeFileSync(out+tag+'-'+s+'-'+mode+'.jpg',jpg)
 }
 await p.setContent('<style>body{margin:0;display:grid;grid-template-columns:repeat(3,400px)}img{display:block;width:400px}</style>'+samples.map(({s,mode})=>'<img src="'+pathToFileURL(out+tag+'-'+s+'-'+mode+'.jpg').href+'">').join(''))
 await p.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth))
 await p.setViewportSize({width:1200,height:1350})
 await p.screenshot({path:out+tag+'-overview.jpg',quality:94})
 assert.deepEqual(errors,[])
 console.log(tag,samples.length,'encuadres sin errores de WebGL')
}finally{await b.close()}
