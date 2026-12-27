import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

// Exercise the actual geometry, both shader passes and school movement without
// mounting the game, requesting a camera or rebuilding either HTML edition.
function checkFauna(){
  const {make,uniforms}=lighting(Array.from({length:3},()=>new Uint8Array(512*512*4)))
  const scene=new T.Scene(),swim=shoals(scene,make),eye=new T.Vector3()
  const fish=scene.children.filter(o=>o.material.defines.FISH)
  const ray=scene.children.find(o=>o.material.defines.RAY)
  const bait=scene.children.find(o=>o.material.defines.BAIT)
  const species=fish.filter((m,i)=>fish.findIndex(o=>o.geometry===m.geometry)===i)
  const fins=species.map(m=>{
    const {fan,position}=m.geometry.attributes
    return fan.count===position.count&&fan.array.some(v=>v>0)&&fan.array.some(v=>v<0)
  })

  const rates=[]
  for(const hz of [25,60,144]){
    let rise=0,turn=0,heave=0
    const prev=new Map(),ys=new Float32Array(bait.count).fill(NaN)
    for(let i=0;i<=hz*24;i++){
      const t=i/hz
      eye.set(3.6*Math.sin(t*1.7),2.3*Math.cos(t*1.4),0)
      swim(t,4.3*t,eye)
      for(const m of [...fish,ray]){
        if(!m.visible){prev.delete(m);continue}
        let p=prev.get(m)
        if(p){
          const dy=Math.abs(p.y-m.position.y)*hz
          if(m===ray)heave=Math.max(heave,dy)
          else{
            rise=Math.max(rise,dy)
            turn=Math.max(turn,p.q.angleTo(m.quaternion)*hz)
          }
        }else prev.set(m,p={q:new T.Quaternion()})
        p.y=m.position.y
        p.q.copy(m.quaternion)
      }
      const matrices=bait.instanceMatrix.array
      for(let j=0;j<bait.count;j++){
        const y=matrices[j*16+14]===4?NaN:matrices[j*16+13]
        if(Number.isFinite(y+ys[j]))rise=Math.max(rise,Math.abs(y-ys[j])*hz)
        ys[j]=y
      }
    }
    rates.push({hz,rise,turn,heave})
  }

  // A fixed pose, fixed camera and a transparent background isolate silhouette
  // changes due to vertex deformation from lighting, rotation and translation.
  const renderer=new T.WebGLRenderer({alpha:true})
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,40)
  const stage=new T.Scene(),target=new T.WebGLRenderTarget(192,192)
  renderer.setRenderTarget(target)
  uniforms.toSun.value.set(0,1,0)
  bait.count=1
  bait.setMatrixAt(0,new T.Matrix4())
  bait.instanceMatrix.needsUpdate=true
  const animation=[...species,ray,bait].map(m=>{
    m.position.set(0,0,0)
    m.rotation.set(0,0,0)
    m.visible=true
    stage.add(m)
    camera.position.set(m===ray?0:1,1.8,4)
    camera.lookAt(0,0,0)
    camera.zoom=(m===ray?.38:m===bait?5.6:1.08)/m.scale.x
    camera.updateProjectionMatrix()
    renderer.render(stage,camera)
    m.material=m.material.sunMaterial
    function alpha(time){
      uniforms.time.value=time
      renderer.render(stage,camera)
      const pixels=new Uint8Array(192*192*4)
      renderer.readRenderTargetPixels(target,0,0,192,192,pixels)
      return pixels.filter((v,i)=>i%4===3)
    }
    const a=alpha(0),b=alpha(.27),c=alpha(.73)
    stage.remove(m)
    return a.filter((v,i)=>v!==b[i]||v!==c[i]).length
  })
  target.dispose()
  renderer.dispose()
  return {fins,rates,animation}
}

const script=buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {lighting} from './src/nacar/water.js'
  import {shoals} from './src/nacar/creatures.js'
  window.checkFauna=${checkFauna}
`},bundle:true,write:false}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({offline:true})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  await page.addScriptTag({content:script})
  const {fins,rates,animation}=await page.evaluate(()=>window.checkFauna())
  console.table(rates)
  console.log('Cambios de silueta por especie, raya y cardumen (px)',animation)
  assert.deepEqual(errors,[])
  assert.deepEqual(fins,[true,true,true,true])
  for(const r of rates){
    assert.ok(r.rise>0&&r.rise<=2.001)
    assert.ok(r.turn>0&&r.turn<=4.201)
    assert.ok(r.heave>.2&&r.heave<.6)
  }
  assert.ok(animation.every(v=>v>40))
}finally{await browser.close()}
