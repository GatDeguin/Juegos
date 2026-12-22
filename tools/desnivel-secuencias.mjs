// node tools/desnivel-secuencias.mjs obturador base final
import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {versionOf} from './desnivel-observaciones.mjs'
import {signal} from './desnivel-senal.mjs'

const [name,a,b]=process.argv.slice(2)
for(const arg of [name,a,b])assert.match(arg||'',/^[\w-]+$/)
assert.notEqual(a,b)
const root='qa/desnivel/rsi/'+name+'/',out=root+b+'/secuencias/'
const read=version=>JSON.parse(fs.readFileSync(root+version+'/trace.json','utf8'))
const trace=read(a),compare=read(b)
for(const key of ['initial','dt','steps','shots'])assert.deepEqual(trace[key],compare[key],key)
const shots=[['Escalinata',139,'pov'],['Jardín',291,'chase'],['Pasaje',383,'pov'],
  ['Tejados',592,'chase'],['Despegue',730,'pov'],['Tranvía',742,'chase'],['Recepción',763,'chase'],['Ribera',937,'pov']]
const length=48,fps=30
assert.equal(trace.dt,1/120)
// Las ventanas de despegue, vuelo y recepción se superponen. Avanzar siempre
// hacia adelante y cambiar de cámara en el mismo estado cuando corresponda.
const frames=shots.flatMap(([,s,mode])=>{
  const start=trace.steps.findIndex(state=>state[0]>=s)
  return Array.from({length},(_,j)=>({s,j,mode,mark:trace.steps[start+4*j][0]}))
}).sort((x,y)=>x.mark-y.mark)
const folder=out+'tomas/'
fs.mkdirSync(folder,{recursive:true})
if(!process.argv.includes('--visor'))await capture()
const html=fs.readFileSync('tools/desnivel-ciega.html','utf8')
const font=fs.readFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2').toString('base64')
for(const id of ['a','b'])for(const {s,j} of frames)assert.ok(fs.statSync(folder+id+s+'-'+j+'.jpg').size>9000)
const version=versionOf(root+b+'/Desnivel.html')
const signals=await analyze()
fs.writeFileSync(out+'index.html',html.replace('/*TOMAS*/ null',JSON.stringify({shots,length,fps,version,signals}))
  .replace('/*SENSOR*/',String(signal)).replace('/*RACE*/',font))
console.log(out+'index.html')

// Al abrir con file://, el navegador puede impedir leer píxeles de otros
// archivos en un canvas. Precalcular sólo los cuatro valores del juego.
async function analyze(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
  const values={}
  try{
    const p=await browser.newPage()
    await p.context().setOffline(true)
    await p.addScriptTag({content:String(signal)})
    for(const [,s] of shots){
      const urls=Array.from({length},(_,i)=>'data:image/jpeg;base64,'+fs.readFileSync(folder+'b'+s+'-'+i+'.jpg','base64'))
      values[s]=await p.evaluate(async urls=>signal(await Promise.all(urls.map(async url=>{
        const img=new Image();img.src=url;await img.decode();return img
      }))),urls)
      assert.ok(Object.values(values[s]).every(Number.isFinite))
    }
  }finally{await browser.close()}
  return values
}

async function capture(){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
  try{
    const errors=[]
    for(const [version,id] of [[a,'a'],[b,'b']]){
      const p=await browser.newPage({viewport:{width:960,height:540}})
      await p.context().setOffline(true)
      p.on('pageerror',err=>errors.push(err.message))
      p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
      await p.goto(pathToFileURL(root+version+'/Desnivel.html').href+'#qa')
      await p.click('#keyboard');await p.click('#pov');await p.click('#start')
      await p.waitForTimeout(1100)
      await p.evaluate(steps=>{
        if(!__dh||__dh.page!=='ride')throw Error('No inició el recorrido')
        window.requestAnimationFrame=()=>1
        let cursor=0
        window.photo=(mark,mode)=>{
          if(__dh.view!==mode)document.querySelector('#swap').click()
          __dh.simulate(r=>{
            const [s,turn,go,brake,jump]=steps[cursor++]
            if(Math.abs(s-r.s)>1e-7)throw Error('Paso fuera de sincronía')
            return {turn,go,brake,jump}
          },mark-.000001)
          if(__dh.r.falls||Math.abs(__dh.r.s-mark)>.00001)throw Error('Toma desfasada')
          return document.querySelector('#world').toDataURL('image/jpeg',.92).split(',')[1]
        }
      },trace.steps)
      await p.waitForTimeout(120)
      for(const {s,mode,mark,j} of frames){
        const data=await p.evaluate(([m,view])=>photo(m,view),[mark,mode])
        assert.ok(data.length>12000,'Fotograma vacío')
        fs.writeFileSync(folder+id+s+'-'+j+'.jpg',Buffer.from(data,'base64'))
        assert.deepEqual(errors,[])
        if(j===length-1)console.log(id,s,mode)
      }
      await p.close()
    }
  }finally{await browser.close()}
}
