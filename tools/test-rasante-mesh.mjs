import {build} from 'esbuild'
import {chromium} from 'playwright'
import path from 'node:path'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {run} from './rasante-flight.mjs'

const {outputFiles:[bundle]}=await build({entryPoints:['src/rasante/flight.mjs'],bundle:true,write:false,format:'iife',globalName:'wallTest'})
const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--mute-audio']})
const out=process.env.RASANTE_FRAMES||'qa/rasante/mesh'
fs.mkdirSync(out,{recursive:true})
try{
 const p=await b.newPage({viewport:{width:1152,height:648}})
 const errors=[],records={}
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-240))})
 await p.goto(pathToFileURL(path.resolve('Rasante-Offline.html')).href+'?qa=1')
 await p.addScriptTag({content:bundle.text})
 await p.evaluate(async()=>{__flight.act('valley');await __flight.prepare(false);__flight.act('home')})
 const sample=run('valley').frames.find(v=>v.s>=1560)
 for(const mode of ['lite','high']){
  records[mode]=await p.evaluate(({mode,sample})=>{
   const {view}=__flight.current,{engine}=view
   const {path,wall,rng}=wallTest
   view.resize(mode)
   const old=engine.render
   let scene
   engine.render=function(target,...args){
    if(!scene&&target.getObjectByName('Ladera-0-300'))scene=target
    return old.call(engine,target,...args)
   }
   try{view.render(sample,'chase',false,0)}finally{engine.render=old}
   const r={mode,meshes:0,triangles:0,vertices:0,checks:0,over:0,sum:0,max:0,mean:0,worst:null,edges:0,seam:0}
   const rand=rng(mode==='high'?313:1921)
   const ends={}
   scene.traverse(obj=>{
    const g=obj.geometry,d=g?.userData.contact
    if(!d)return
    const pos=g.attributes.position,index=g.index.array
    r.meshes++;r.vertices+=d.nx*d.ny
    ends[d.s0+d.side]={pos,...d}
    for(let i=0;i<index.length;i+=3){
     const a=index[i],b=index[i+1],c=index[i+2]
     if(a<d.base||b<d.base||c<d.base)continue
     r.triangles++
     let u=rand(),v=rand()
     if(u+v>1){u=1-u;v=1-v}
     const weights=mode==='high'?[u,v,1-u-v]:[.5,0,.5]
     const [U,V,W]=weights
     const x=pos.getX(a)*U+pos.getX(b)*V+pos.getX(c)*W
     const y=pos.getY(a)*U+pos.getY(b)*V+pos.getY(c)*W
     const s=-pos.getZ(a)*U-pos.getZ(b)*V-pos.getZ(c)*W
     const h=y-path(s)
     const error=Math.abs(wall(s,d.side,h)-x)
     if(error>r.max){r.max=error;r.worst={name:obj.name,s,x,y,h,error}}
     if(error>.03)r.over++
     r.sum+=error;r.checks++
    }
   })
   for(const d of Object.values(ends)){
    const z=ends[d.s0+50+d.side]
    if(!z)continue
    for(let j=0;j<d.ny;j++){
     const a=d.base+j*d.nx+d.nx-1,b=z.base+j*z.nx
     r.seam=Math.max(r.seam,Math.hypot(...['getX','getY','getZ'].map(fn=>d.pos[fn](a)-z.pos[fn](b))))
     r.edges++
    }
   }
   r.mean=r.sum/r.checks
   return r
  },{mode,sample})
  console.log(records[mode])
 }
 fs.writeFileSync(path.join(out,'mesh.json'),JSON.stringify({...records,errors},null,2))
 assert.deepEqual(errors,[])
 for(const d of Object.values(records)){
  assert.equal(d.meshes,140)
  assert.equal(d.over,0)
  assert(d.max<.03)
  assert.equal(d.seam,0)
  assert(d.checks>1500000)
 }
}finally{await b.close()}
