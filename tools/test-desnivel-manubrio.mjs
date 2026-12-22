// Ensamble real en coordenadas de la potencia, con el manubrio animado.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

const code=buildSync({stdin:{contents:`
import {Scene,Vector3} from 'three'
import {makeBike} from './src/desnivel/bike.js'
import {barProfile} from './src/desnivel/controls.js'
import {createRace} from './src/desnivel/race.mjs'
const v=()=>new Vector3()
const scene=new Scene()
const bike=makeBike(scene,{back:{value:v()},front:{value:v()},slide:{value:0},strength:{value:0}})
const mount=scene.getObjectByName('potencia')
const bar=mount.parent
const pos=mount.geometry.attributes.position
let clearance=1,pressureTravel=0,shift=0,worst=0
for(let i=0;i<pos.count;i++){
  const x=pos.getX(i)
  if(Math.abs(x)<.06)continue
  const [y,d,r]=barProfile(x*1000)
  clearance=Math.min(clearance,Math.hypot(pos.getY(i)-y,pos.getZ(i)+d)-r)
}
const hoses=bar.getObjectByName('hidraulica').geometry.attributes.position
const initial=[]
const tips=[]
let count=0
for(const pov of [true,false])for(const steer of [-1,0,1])for(const brake of [0,.5,1]){
  const r={...createRace(),steer,brake,lean:steer*.27,v:14,shock:brake*.44}
  bike(r,pov,null,false)
  scene.updateMatrixWorld(true)
  for(let i=0;i<2;i++){
    const wrist=bar.userData.gloves[i].getWorldPosition(v())
    const goal=bar.localToWorld(new Vector3((i?1:-1)*.41,.03,.103))
    worst=Math.max(worst,wrist.distanceTo(goal))
    const start=v().fromBufferAttribute(hoses,i*hoses.count/2)
    initial[i]??=start
    shift=Math.max(shift,start.distanceTo(initial[i]))
    const finger=bar.userData.gloves[i].children[0].children.find(c=>c.isGroup)
    const distal=finger.children.find(c=>c.isGroup)
    const contact=bar.worldToLocal(distal.localToWorld(new Vector3(0,-.031,-.031)))
    if(brake===0)tips[i]=contact
    if(brake===1)pressureTravel=Math.max(pressureTravel,contact.z-tips[i].z)
    count++
  }
}
window.measurements={count,clearance,pressureTravel,shift,worst}
`,resolveDir:process.cwd()},target:'es2022',write:false,bundle:true,loader:{'.webp':'dataurl','.hdr':'dataurl','.bin':'binary'}}).outputFiles[0].text
const b=await chromium.launch({channel:'chrome'})
try{
  const p=await b.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.context().setOffline(true)
  await p.addScriptTag({content:code})
  const m=await p.evaluate(()=>window.measurements)
  assert.deepEqual(errors,[])
  console.log(m)
  assert.equal(m.count,36)
  assert.ok(m.clearance>.002&&m.clearance<.05)
  assert.ok(m.pressureTravel>.008&&m.pressureTravel<.03)
  assert.ok(m.worst<1e-5&&m.shift<1e-5)
}finally{await b.close()}
