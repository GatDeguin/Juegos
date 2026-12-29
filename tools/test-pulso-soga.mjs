// node tools/test-pulso-soga.mjs. No camera, rendering or stored frames.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {saltoSoga,giroSoga,cableSoga,serieRitmo} from '../src/ritmo-gimnasio.js'

// Read the actual exported sole. An approximation of the shoe by a
// sphere cannot tell heel-off from a planted toe or measure sliding.
const data=readFileSync(new URL('../src/props/esquina.bin',import.meta.url))
const n=data.readUInt32LE(),meta=JSON.parse(data.subarray(4,4+n))
const [offset,count]=meta.mesh.Bota,sole=[]
for(let i=0,p=4+n+offset;i<count;i++,p+=10){
  const y=data.readInt16LE(p+2)/16000,z=data.readInt16LE(p+4)/16000
  if(y<-.06)sole.push([y,z])
}
const close=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
let min=180,max=0
for(let tick=0;tick<=500;tick++){
  const t=tick/1000
  const {rise,bend,pitch,lift,roll}=saltoSoga(t)
  const c=Math.cos(pitch),s=Math.sin(pitch)
  const ankle=.121+lift
  const distance=Math.hypot(.019-roll*Math.sin(.14),.946+rise-ankle,.018+.028*bend+roll*Math.cos(.14))
  assert.ok(.426**2-distance**2/4>.0015,'El solver estiraría la pantorrilla')
  const angle=360*Math.asin(distance/.852)/Math.PI
  min=Math.min(min,angle);max=Math.max(max,angle)
  let bottom=Infinity
  for(const [y,z] of sole)bottom=Math.min(bottom,ankle+c*y-s*z)
  if(t<=.036||t>=.254){
    close(bottom,0)
    close(roll-.121*s+.269*c,.269)
  }else assert.ok(bottom>0)
  if(tick===145)close(bottom,.0703,.0001)
  assert.deepEqual(saltoSoga(t,true),saltoSoga(0))
}
assert.ok(min<136&&max>162)
console.log('Punta fija, talón, vuelo, recepción y flexión entre',min.toFixed(1),'y',max.toFixed(1),'grados OK')

const {cable,trace}=cableSoga()
const {position,normal}=cable.geometry.attributes
for(const level of [0,1,2]){
  const s=serieRitmo('soga',level)
  let start=giroSoga(0,s.period),speed=0
  for(let i=0;i<s.count;i++){
    const when=s.due(i)
    assert.equal(s.press(when,'S')?.type,'exact')
    const angle=t=>giroSoga(t,s.period,start,speed)
    close(angle(.145),0)
    let last=start
    for(let t=0;t<s.period;t+=1/240){
      const a=angle(t)
      assert.ok(a>=last-1e-7)
      last=a
      if(i>1)continue
      const {rise}=saltoSoga(t)
      const y=.94+.79*rise-.035*Math.cos(a),z=.182+.045*Math.sin(a)
      trace({x:-.49,y,z},{x:.49,y,z},a,s.period)
      for(let j=0;j<position.count;j++){
        assert.ok(position.getY(j)>=.00049)
        close(Math.hypot(normal.getX(j),normal.getY(j),normal.getZ(j)),1,.00001)
      }
    }
    const stop=angle(s.period)
    speed=(stop-angle(s.period-.001))*1000
    start=stop-2*Math.PI
    close(angle(0),start)
  }
  assert.equal(s.hits,s.count)
  console.log(s.bpm,'BPM ·',s.hits,'saltos, lona, continuidad y normales OK')
}
