// Generate a self-contained, silent, synchronized A/B room. Render identical
// game states in independent contexts. No retiming or exposure correction.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {run} from './rasante-flight.mjs'

const name=process.argv[2]
assert(/^[a-z0-9_-]{1,48}$/i.test(name||''))
const dir='qa/rasante/'+name+'/',build='Rasante-Offline.html',base=dir+'base.html'
const id=name.toUpperCase(),file='informes/rasante/Prueba-'+id+'.html'
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const images=[base,build].map(hash)
const rock=fs.existsSync(dir+'fit.json')&&JSON.parse(fs.readFileSync(dir+'fit.json')).subject==='rock'
const firn=fs.existsSync(dir+'fit.json')&&JSON.parse(fs.readFileSync(dir+'fit.json')).subject==='firn'
const daylight=fs.existsSync(dir+'fit.json')&&JSON.parse(fs.readFileSync(dir+'fit.json')).subject==='daylight'
const tests=daylight?[
 ['La grieta · casco',1375,'pov',false],
 ['Ojo de Hielo · tercera persona',1588,'chase',false],
 ['Espejo · tercera persona',1864,'chase',false]
]:firn?[
 ['El glaciar · casco',975,'pov',false],
 ['Ojo de Hielo · tercera persona',1588,'chase',false],
 ['El Fitz Roy · tercera persona',3845,'chase',false]
]:rock?[
 ['La Aguja · tercera persona',332,'chase',false],
 ['Ojo de Hielo · casco',1559,'pov',false],
 ['Las Lengas · tercera persona',2985,'chase',false]
]:[['Grieta · casco',1440,'pov',false],['Arco · tercera persona',1588,'chase',false],
 ['Paso exterior · casco',1610,'pov',true]]
const scenes=tests.map(([label,s,camera,outside])=>{
 const {frames,f,dt}=run('valley',outside)
 assert(f.done&&!f.crashes&&dt===1/120)
 const start=frames.findIndex(a=>a.s>=s)
 return {label,camera,states:Array.from({length:48},(_,i)=>frames[start+i*5]),takes:[]}
})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
try{
 for(const src of [base,build]){
  const p=await browser.newPage({viewport:{width:960,height:540}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-350))})
  await p.goto(pathToFileURL(src).href+'?qa=1')
  await p.evaluate(async()=>{
   __flight.act('ice');await __flight.prepare(false);__flight.act('home')
   __flight.current.view.resize('high')
  })
  for(const {label,camera,states,takes} of scenes){
   const frames=await p.evaluate(({camera,states})=>{
    const c=document.createElement('canvas'),source=document.querySelector('#world')
    c.width=640;c.height=360
    const ctx=c.getContext('2d')
    return states.map(f=>{
     __flight.current.view.render(f,camera)
     ctx.drawImage(source,0,0,640,360)
     return c.toDataURL('image/jpeg',.88)
    })
   },{camera,states})
   assert(frames.every(f=>f.length>2500)&&new Set(frames).size===48)
   takes.push(frames)
   console.log(label,takes.length,frames.length)
  }
  await p.close()
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(images,[base,build].map(hash))
 const data={id,images,scenes:scenes.map(({label,takes})=>({label,takes}))}
 const template=fs.readFileSync('tools/rasante-motion.html','utf8')
 fs.mkdirSync('informes/rasante',{recursive:true})
 fs.writeFileSync(file,template.replace('/*DATA*/null',()=>JSON.stringify(data)))
 fs.writeFileSync(dir+'motion.json',JSON.stringify({images,hash:hash(file),frames:288,scenes:scenes.map(({label,camera,states})=>({label,camera,stations:states.map(f=>+f.s.toFixed(3))}))},null,2))
 console.log(file,(fs.statSync(file).size/1e6).toFixed(2),'MB')
}finally{await browser.close()}
