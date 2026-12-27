import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {createRace,step,surface,half,railReach} from '../src/desnivel/race.mjs'
import {airbornePitch,fitBike,suspension,tread} from '../src/desnivel/contact.mjs'
import {fallFrame} from '../src/desnivel/fall.mjs'

const dt=1/120,ride={go:1,brake:0,turn:0}
for(const [s,kind] of [[21,'manual'],[88,'ramp'],[733,'tram']]){
  const r={...createRace(),s,y:surface(s,0),t:1,v:17}
  let first,compression=0,rebound=0
  for(let i=0;i<360&&!r.reset;i++){
    const event=step(r,{...ride,jump:i===0&&kind!=='ramp'},dt)
    if(event==='jump'){
      assert.equal(r.takeoff.kind,kind)
      first=airbornePitch(r,false)
      assert.equal(suspension(r,null).frontSag,0)
    }
    if(!r.touchdown)continue
    const support=suspension(r,fitBike(r))
    if(event==='land')assert.ok(support.lift>0)
    compression=Math.max(compression,r.shock)
    rebound=Math.max(rebound,support.rebound)
    if(r.t-r.touchdown.at>.38)break
  }
  assert.ok(r.touchdown&&r.falls===0&&compression>.2&&rebound>.001)
  assert.ok(kind==='manual'?Math.abs(first)<.001:first>.15)
  console.log(kind,r.flight.toFixed(2),'m de recorrido, extensión',Math.round(1000*rebound),'mm')
}
const brake={...createRace(),s:35,v:15}
for(let i=0;i<25;i++)step(brake,{...ride,brake:1},dt)
const held=brake.transfer
step(brake,ride,dt)
assert.ok(held>.7&&brake.transfer<held&&brake.transfer>.5)
const sus=suspension(brake,fitBike(brake))
assert.ok(sus.frontSag>sus.rearSag)
assert.ok(tread({x:0,z:-611})<tread({x:0,z:-611.1}))
for(const side of [-1,1])for(const v of [11,17]){
  const s=618,r={...createRace(),s,x:side*(half(s)-railReach(s,0,side)-.01),v,vx:side*6,y:surface(s,0)}
  assert.equal(step(r,{...ride,turn:side},dt),'fall')
  assert.ok(Math.abs(fallFrame(r).bike.y-r.y)<.01)
  assert.ok(half(r.s)-Math.abs(r.x)>=railReach(r.s,r.lean,side)-1e-6)
}
if(process.argv.includes('--sim'))process.exit()

// Medir la manga y el manillar que Three envía al renderizador en las dos
// vistas. El gálibo del pasamanos se aproxima por una envolvente conservadora.
const code=buildSync({stdin:{contents:`
import {Scene,Vector3} from 'three'
import {makeBike} from './src/desnivel/bike.js'
import {createRace,step,center,half,elevation} from './src/desnivel/race.mjs'
const scene=new Scene(),p=new Vector3()
const bike=makeBike(scene,{back:{value:p.clone()},front:{value:p.clone()},slide:{value:0},strength:{value:0}})
const bar=scene.getObjectByName('potencia').parent,person=bar.userData.gloves[0].parent
window.margin=(side,pov)=>{
  let min=Infinity,count=0
  const r=createRace()
  for(let i=0;i<1900&&r.s<54;i++){
    step(r,{go:+(r.s<22),brake:+(r.v>7&&r.s>21),turn:r.s>36?side:0},1/120)
    if(!r.graze||i%4)continue
    bike(r,pov,null,false)
    scene.updateMatrixWorld(true)
    count++
    for(const group of [person,bar.parent.parent])group.traverseVisible(node=>{
      const pos=node.geometry?.attributes.position
      if(!pos)return
      for(let i=0;i<pos.count;i++){
        const {x,y,z}=p.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld)
        const h=y-elevation(-z)
        if(h>1.19||h<0)continue
        min=Math.min(min,half(-z)-side*(x-center(-z))-(h>.98?.056:.034))
      }
    })
  }
  return {count,min}
}
`,resolveDir:process.cwd()},target:'es2022',write:false,bundle:true,loader:{'.webp':'dataurl','.hdr':'dataurl','.bin':'binary'}}).outputFiles[0].text
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
  const page=await browser.newPage({offline:true})
  await page.addScriptTag({content:code})
  for(const pov of [false,true])for(const side of [-1,1]){
    const {count,min}=await page.evaluate(([side,pov])=>margin(side,pov),[side,pov])
    console.log(side,pov?'POV':'persecución',count,'cuadros de roce, margen mínimo',Math.round(1000*min),'mm')
    assert.ok(count>0&&min>0&&min<.12)
  }
}finally{await browser.close()}
