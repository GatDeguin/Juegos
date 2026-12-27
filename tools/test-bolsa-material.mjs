import {chromium} from 'playwright'
import {build} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
// Optional path to a snapshot of src/bag-view.js from before the change.
const old=process.argv[2],out=process.argv[3]
const scene=(await build({stdin:{contents:`
import * as T from 'three'
import {createBag} from './src/bag-view.js'
import {HeavyBag} from './src/vision/heavy-bag.mjs'
${old?"import {createBag as before} from 'before'":"const before=null"}
window.mods={createBag,HeavyBag,T,before}
`,resolveDir:process.cwd()},plugins:old?[{name:'prior',setup(b){b.onResolve({filter:/^before$/},()=>({path:'before',namespace:'prior'}));b.onLoad({filter:/.*/,namespace:'prior'},()=>({contents:fs.readFileSync(old,'utf8'),resolveDir:process.cwd()+'/src'}))}}]:[],bundle:true,write:false})).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
 const p=await browser.newPage({offline:true})
 await p.addScriptTag({content:scene})
 const result=await p.evaluate(()=>{
  const {T,createBag,HeavyBag,before}=mods
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(320,504)
  const cam=new T.PerspectiveCamera(38,320/504,.03,12)
  cam.position.set(1.21,1.5,2.4);cam.lookAt(0,1.47,.16)
  const snaps={}
  function setup(create){
   const scene=new T.Scene()
   scene.background=new T.Color(0x151623)
   const update=create(scene,{enabled:false,receive(){}})
   scene.add(new T.HemisphereLight(0xffe1c6,0x759eda,1.56))
   for(const [x,y,z,c,s] of [[-3,2,1,0xffecd8,3],[1,2,-3,0x85dfff,4],[3,1,2,0xffddaa,1.2]]){
    const lamp=new T.DirectionalLight(c,s);lamp.position.set(x,y,z);scene.add(lamp)
   }
   const geo=scene.children[0].children[0].children[0].geometry
   return {scene,update,geo}
  }
  const now=setup(createBag),prior=before&&setup(before)
  function blow(height,speed=5){
   const m=new HeavyBag()
   m.hit({direction:[0,0,1],normal:[0,0,-1],point:[0,1.42+height,.629],speed,power:1,transfer:.7,side:-1})
   return m
  }
  function test(obj,h,speed,name){
   const {scene,update,geo}=obj
   update(new HeavyBag(),false)
   const pos=geo.attributes.position.array,base=pos.slice(),normal=geo.attributes.normal.array,rest=normal.slice()
   const m=blow(h,speed),series=[]
   for(let t=0;t<=23;t++){
    update(m,false)
    let depth=0,y=0,rim=0
    for(let i=0;i<base.length;i+=3){
     const d=Math.hypot(base[i],base[i+2])-Math.hypot(pos[i],pos[i+2])
     if(d>depth){depth=d;y=base[i+1]}
     rim=Math.max(-d,rim)
    }
    if([0,2,6,12,23].includes(t)){
     series.push([t,+depth.toFixed(5),+y.toFixed(4),+rim.toFixed(5)])
     if(name&&(t===2||t===23||t===6)){
       renderer.render(scene,cam);snaps[name+t]=renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
     }
    }
    m.advance()
   }
   return {series,recovered:normal.every((n,i)=>n===rest[i])&&pos.every((n,i)=>n===base[i]),verts:pos.length/3}
  }
  const high=test(now,.235,5,'alta'),low=test(now,-.204,5,'baja'),light=test(now,.235,1.3,null)
  const old=prior&&test(prior,.235,5,'antes')
  const frames=Array.from({length:24},(_,i)=>{const m=blow(.235);for(let j=0;j<i;j++)m.advance();return m})
  const bench=({update})=>{
    const t=performance.now();for(let i=0;i<10;i++)for(const f of frames)update(f,false)
    return (performance.now()-t)/240
  }
  const a=[],b=[]
  for(let i=0;i<10;i++){
    if(i%2)a.push(bench(now))
    if(prior)b.push(bench(prior))
    if(i%2===0)a.push(bench(now))
  }
  const median=times=>times.slice(1).sort((a,b)=>a-b)[4]
  return {high,low,light,old,ms:[median(b),median(a)],snaps}
 })
 const {snaps,...stats}=result
 console.log(JSON.stringify(stats))
 if(out)for(const [id,base64] of Object.entries(snaps))fs.writeFileSync(out+'/'+id+'.jpg',Buffer.from(base64,'base64'))
 for(const [hit,height] of [[stats.high,.235],[stats.low,-.204]]){
   const [instant,peak,fade,tail]=hit.series
   assert.ok(hit.recovered&&peak[1]>.07&&peak[1]>instant[1]&&peak[1]>fade[1]&&fade[1]>tail[1]&&peak[3]>.005)
   assert.ok(Math.abs(peak[2]-height*1.48)<.015&&peak[1]>stats.light.series[1][1]*1.5)
 }
}finally{await browser.close()}
