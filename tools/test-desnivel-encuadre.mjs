// Verificar la geometría realmente enviada a la cámara del juego.
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const js=buildSync({stdin:{contents:`
import {makeView} from './src/desnivel/view.js'
import {createRace,step,blocks,clamp} from './src/desnivel/race.mjs'
import {Vector3,Matrix4} from 'three'
const canvas=document.querySelector('canvas')
const view=makeView(canvas)
let camera,helmet,tree
view.engine.render=(scene,cam)=>{
  if(!cam.isPerspectiveCamera)return
  camera=cam
  if(!helmet)scene.traverse(o=>{
    if(o.geometry?.attributes.finish&&o.parent.parent?.parent)helmet=o
    if(o.material?.userData?.foliage)tree=o
  })
}
const world=new Matrix4(),xyz=new Vector3()
function bounds(r,mode){
  view.render(r,mode)
  if(!tree||tree.material.userData.foliage.clock.value!==r.t)throw Error('fase del viento')
  helmet.updateWorldMatrix(true,false)
  const a=helmet.geometry.attributes.position
  world.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(helmet.matrixWorld)
  let top=1,left=1,right=0
  for(let i=0;i<a.count;i++){
    xyz.fromBufferAttribute(a,i).applyMatrix4(world)
    top=Math.min(top,.5-.5*xyz.y)
    left=Math.min(left,.5+.5*xyz.x)
    right=Math.max(right,.5+.5*xyz.x)
  }
  return {top,left,right,s:r.s}
}
window.track=({width,height,bridge})=>{
  canvas.style.width=width+'px'
  canvas.style.height=height+'px'
  view.resize('high')
  const r=createRace(),rows=[]
  for(let j=0;j<12000&&!r.done;j++){
    const block=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20)
    const goal=block?(block[1]<0?1:-1)*1.9:bridge&&r.s>=700&&r.s<760?-3:0
    step(r,{go:1,brake:0,turn:clamp((goal-r.x)*.66,-1,1),jump:!bridge&&r.s>=733&&r.s<733.2&&!r.hold},1/120)
    if(j%30===0||r.s>732&&r.s<784){
      const b=bounds(r,'chase')
      if(j%120===0){
        view.render(r,'pov')
        const again=bounds(r,'chase')
        if(b.top!==again.top)throw Error('Cambio de cámara no reversible')
      }
      rows.push(b)
    }
  }
  if(!r.done||r.falls)throw Error('recorrido incompleto')
  return {width,height,bridge,count:rows.length,top:rows.sort((a,b)=>a.top-b.top)[0],
    left:Math.min(...rows.map(r=>r.left)),right:Math.max(...rows.map(r=>r.right))}
}
`,resolveDir:process.cwd()},target:'es2022',write:false,bundle:true,loader:{'.webp':'dataurl','.hdr':'dataurl','.bin':'binary'}}).outputFiles[0].text
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage()
 await p.context().setOffline(true)
 await p.setContent('<canvas></canvas>')
 await p.addScriptTag({content:js})
 const checks=[]
 for(const [width,height,bridge] of [[1280,720,false],[844,390,false],[390,844,false],[1280,720,true]]){
   const row=await p.evaluate(v=>track(v),{width,height,bridge})
   console.log(width,height,bridge,row.count,'margen superior',Math.round(height*row.top.top),'px en',row.top.s.toFixed(2),'m')
   checks.push(row)
 }
 if(process.env.DESNIVEL_QA)fs.writeFileSync(process.env.DESNIVEL_QA+'/encuadre.json',JSON.stringify(checks,null,2))
 assert.ok(checks.every(m=>m.top.top>.02&&m.left>.02&&m.right<.98),'El casco sale del encuadre')
}finally{await b.close()}
