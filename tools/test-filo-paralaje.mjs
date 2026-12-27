// Deterministic projection test in an isolated renderer, without QA hooks in the game.
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const js=buildSync({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {createView} from './src/filo/view.js'
 import {initial,course} from './src/filo/mountain.js'
 import {horizonRadius} from './src/filo/valley.js'
 window.probe=async assets=>{
  let camera,hills
  const c=course(0),v=createView(document.querySelector('canvas'),assets)
  const render=v.r.render
  v.r.render=function(scene,cam){
   if(cam.isPerspectiveCamera)camera=cam
   scene.traverse(o=>{if(o.material?.uniforms?.grade&&o.geometry.attributes.position.count>40000)hills=o})
   return render.call(this,scene,cam)
  }
  const o={quality:'alta',stance:'regular',coat:'#d62e12',board:'#fff2d9',stable:false}
  v.resize(o);await v.ready
  const out=[]
  for(const mode of [0,1]){
   const snap=(d,x,lean,ang)=>{
    const s={...initial(),d,x,v:80/3.6,t:d/22,lean,ang,vx:22*ang}
    v.draw(c,s,o,mode,[],-1)
    return camera.clone()
   }
   const a=snap(41,0,0,0)
   const gate=c.gates[0], gx=gate.x+gate.w
   const near=new T.Vector3(c.center(gate.d)+gx,c.y(gate.d,gx)+2,-gate.d)
   const pos=hills.geometry.attributes.position
   let mid,dist=Infinity
   for(let i=0;i<pos.count;i++){
    const p=new T.Vector3().fromBufferAttribute(pos,i)
    p.y+=p.z*c.drop/c.length
    const q=p.clone().project(a)
    const error=Math.hypot(q.x-.65,q.y-.36)
    if(error<dist&&p.z<-200&&p.z>-510&&p.x>145){mid=p;dist=error}
   }
   const az=(.271-.55)/.412,alt=(.731-.607)/.935
   const far=new T.Vector3(Math.sin(az)*Math.cos(alt),Math.sin(alt),-Math.cos(az)*Math.cos(alt)).multiplyScalar(horizonRadius)
   const points=[near,mid,far]
   const screen=(p,cam)=>{
    const q=p.clone().project(cam)
    return new T.Vector2((q.x+1)*innerWidth/2,(1-q.y)*innerHeight/2)
   }
   const start=points.map(p=>screen(p,a))
   for(const [action,b] of [['avance',snap(43,0,0,0)],['giro',snap(41,1.6,.85,.28)]]){
    const fixed=a.clone();fixed.position.copy(b.position);fixed.updateMatrixWorld()
    const motion=cam=>points.map((p,i)=>+screen(p,cam).distanceTo(start[i]).toFixed(4))
    const q=far.clone().sub(b.position).normalize()
    const dot=b.position.dot(q)
    const travel=Math.sqrt(horizonRadius**2+dot*dot-b.position.lengthSq())-dot
    const ray=q.multiplyScalar(travel).add(b.position).normalize()
    const error=Math.hypot(.55+.412*Math.atan2(ray.x,-ray.z)-.271,.607+.935*Math.asin(ray.y)-.731)
    out.push({mode,action,meters:points.map(p=>Math.round(p.distanceTo(a.position))),total:motion(b),translation:motion(fixed),error})
   }
  }
  return out
 }`},format:'iife',bundle:true,write:false}).outputFiles[0].text
const assets={}
for(const key of ['alba','noche','material','lenga','tela','meta','pliegues','rama']){
 const ext=['lenga','meta','rama'].includes(key)?'png':'jpg'
 assets[key]='data:image/'+(ext==='png'?'png':'jpeg')+';base64,'+readFileSync('docs/filo/'+key+'.'+ext).toString('base64')
}
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:960,height:540},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.setContent('<canvas></canvas>')
 await p.addScriptTag({content:js})
 const results=await p.evaluate(a=>probe(a),assets)
 assert.deepEqual(errors,[])
 for(const r of results){
  console.log(r)
  const [a,b,c]=r.translation
  assert.ok(a>b&&b>c&&c>0)
  assert.ok(r.error<1e-6&&r.total.every(Number.isFinite))
  assert.ok(r.total[2]>c)
 }
}finally{await b.close()}
