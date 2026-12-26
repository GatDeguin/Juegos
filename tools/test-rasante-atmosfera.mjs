import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {run} from './rasante-flight.mjs'
import {path,wall} from '../src/rasante/flight.mjs'
import {waves,buoyancy,fracture} from '../src/rasante/swell.mjs'
import {membraneGrid} from '../src/rasante/fabric.mjs'

// No overturning, finite analytic response and no dependence on play order.
assert.ok(waves.reduce((total,w)=>total+w.k*w.travel,0)<1)
const buoy=buoyancy(7,-4210,3,1.2)
const first=buoy(80,{})
assert.ok(Object.values(first).every(Number.isFinite))
assert.ok(Math.abs(buoy(82,{}).y-first.y)>.01)
assert.deepEqual(buoy(80,{}),first)
const outline=[[0,0],[8,0],[8,3],[0,3]]
const cells=fracture(outline,[[1,1],[2,2],[5,1],[7,2]])
const area=poly=>poly.reduce((s,[x,y],i)=>{
 const [a,b]=poly[(i+1)%poly.length]
 return s+(x*b-y*a)*.5
},0)
assert.ok(cells.every(c=>area(c)>0))
assert.ok(Math.abs(cells.reduce((a,c)=>a+area(c),0)-area(outline))<1e-7)
const grid=membraneGrid(16,7,true)
grid.solve(77,1,0,0)
const start=grid.sample(.81,1)
grid.solve(77,1,1,0)
assert.ok(grid.sample(.81,1)<start-.2)
assert.equal(grid.sample(.81,0),0)
grid.solve(77,1,0,.41)
assert.ok(grid.sample(.91,1)<grid.sample(.09,1)-.05)
grid.solve(77,1,0,0)
assert.equal(start,grid.sample(.81,1))

const dir=process.env.RASANTE_FRAMES||'qa/rasante/atmosfera/'
const base=process.argv.includes('--base')
const file=base?dir+'base.html':process.argv.includes('--web')?'docs/Rasante.html':'Rasante-Offline.html'
const prefix=base?'antes':'ahora'
fs.mkdirSync(dir,{recursive:true})
const {frames}=run('valley')
const cases=[
 [315],[1160,'pov'],[1650,'pov'],[1670],[1912,'pov'],[2092],[3135],[3450,'pov'],
 [3880,'pov'],[3900],[4000,'chase',.91],[4000,'chase',2],[4000,'chase',6],[4000,'chase',6,1],[4000,'chase',6,0,'lite'],
 [1650,'pov',0,0,'lite'],[4000,'chase',6,0,'high',true]
]
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(/error|warning/.test(m.type())&&/GL_|THREE|WebGL.*error/i.test(m.text()))errors.push(m.text().slice(-1200))})
 await page.goto(pathToFileURL(file)+'?qa=1')
 await page.evaluate(async()=>{__flight.act('valley');await __flight.prepare(false);__flight.act('home')})
 if(!base){
  // Compare adjacent chunks vertex by vertex. Check the separation from
  // the flight line on the actual rendered mesh, not only in the sampler.
  const sections=await page.evaluate(()=>{
   const scene=__flight.current.view.cam.parent
   const banks=(s,j)=>scene.getObjectByName('Ladera-'+j+'-'+s).geometry.attributes.position
   const sections=[]
   for(const [begin,end] of [[300,900],[2200,3650]])for(let s=begin;s<end;s+=50){
    const crests=[]
    for(const j of [0,1]){
     const p=banks(s,j),q=banks(s+50,j)
     let n=1
     while(n<p.count&&p.getZ(n)!==p.getZ(0))n++
     let high=-Infinity
     const mid=[]
     for(let i=0;i<p.count;i+=n){
      for(const axis of ['getX','getY','getZ']){
       if(p[axis](i+n-1)!==q[axis](i))throw Error('Junta abierta en '+(s+50)+' · '+j)
      }
      const k=i+Math.floor(n/2)
      high=Math.max(high,p.getY(k))
      mid.push([p.getX(k),p.getY(k)])
     }
     crests.push({high,mid})
    }
    sections.push({s:s+25,crests})
   }
   return sections
  })
  for(const {s,crests} of sections)for(const [j,{mid}] of crests.entries()){
   const belt=mid.filter(([,y])=>Math.abs(y-path(s))<2.1)
   assert.ok(belt.length>=3)
   for(const [x,y] of belt)assert.ok(Math.abs(x-wall(s,j,y-path(s)))<.55,'Contacto en '+s)
  }
  const distinct=sections.filter(({crests:[a,b]})=>Math.abs(a.high-b.high)>12)
  assert.ok(distinct.length>sections.length/2,'Demasiadas crestas coincidentes')
  console.log('Laderas · secciones verificadas',sections.length,'con desnivel >12 m',distinct.length)
 }
 for(const [s,mode='chase',q=0,brake=0,quality='high',vertical=false] of cases){
  if(vertical)await page.setViewportSize({width:420,height:840})
  const f=frames.find(f=>f.s>=s)||frames.at(-1)
  const name=[s,mode,q,brake,quality,vertical?'mobile':'pc'].join('-')
  const result=await page.evaluate(({f,q,mode,quality,brake})=>{
   const {view}=__flight.current,canvas=view.engine.domElement
   view.resize(quality)
   const draw=()=>view.render(f,mode,false,q,{sail:{bank:brake*.24,heading:brake*.31,x:0,s:0,drop:0,brake}})
   draw()
   const probe=document.createElement('canvas')
   probe.width=320;probe.height=180
   const ctx=probe.getContext('2d',{willReadFrequently:true})
   const pixels=()=>{
    ctx.drawImage(canvas,0,0,320,180)
    return ctx.getImageData(0,0,320,180).data
   }
   const image=canvas.toDataURL('image/jpeg',.94),first=pixels()
   view.render({...f,t:f.t+2},'chase',false,q*.35)
   draw()
   const repeat=+((pixels().reduce((a,v,i)=>a+Math.abs(v-first[i]),0)/first.length).toFixed(4))
   const objs={}
   view.cam.parent.traverseVisible(o=>{
    if(o.name?.startsWith('RS-'))objs[o.name]=o.geometry?.instanceCount||o.count||1
   })
   const scene=view.cam.parent
   const lines=scene.getObjectByName('RS-Suspentes')
   let lineError=0
   if(q&&lines){
    const gloves=[]
    scene.traverseVisible(o=>{if(o.name==='30_glove')gloves.push(o.parent)})
    if(gloves.length!==2)throw Error('Faltan guantes')
    for(let i=0;i<2;i++){
     const local=lines.position.clone().fromBufferAttribute(lines.geometry.attributes.fromPoint,36+i)
     const grip=gloves[i].localToWorld(local.clone().set(.092,-.02,0))
     lineError=Math.max(lineError,lines.localToWorld(local).distanceTo(grip))
    }
   }
   return {image,repeat,objs,lineError,gl:view.engine.getContext().getError()}
  },{f,q,mode,quality,brake})
  fs.writeFileSync(dir+prefix+'-'+name+'.jpg',Buffer.from(result.image.split(',')[1],'base64'))
  console.log(name,result.repeat,result.objs)
  assert.deepEqual(errors,[])
  assert.equal(result.gl,0)
  if(!base){
   assert.ok(result.repeat<.5,'Cambió la repetición en '+name)
   assert.equal(result.objs['RS-Chalten'],s>3000?1:undefined,'Relieve de la cuenca en '+name)
   if(q>0){
    assert.equal(result.objs['RS-Vela'],1)
    assert.equal(result.objs['RS-Tempano'],1)
    assert.equal(result.objs['RS-Lago'],1)
    assert.equal(result.objs['RS-Suspentes'],38)
    assert.ok(result.lineError<.002,'Líneas despegadas de las manos '+result.lineError)
   }
   if(s===3450)assert.ok(Object.keys(result.objs).some(key=>key.startsWith('RS-Coiron-')))
  }
 }
}finally{await browser.close()}
