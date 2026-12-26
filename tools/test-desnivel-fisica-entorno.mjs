import assert from 'node:assert/strict'
import {cells} from '../src/desnivel/fracture.js'
import {simulateCloth} from '../src/desnivel/cloth.js'
import {sampleRiver,riverStrip} from '../src/desnivel/river.js'
import {blocks} from '../src/desnivel/race.mjs'

for(const [s,,half,h] of blocks){
  if(s===527)continue
  for(const x of [.04,half,half*2-.04]){
    const polys=cells(2*half,h,x,.42,s)
    let area=0
    for(const {ring} of polys){
      assert.ok(ring.length>=3)
      for(let i=0;i<ring.length;i++){
        const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length]
        assert.ok(a>=0&&b>=0&&a<=half*2&&b<=h)
        area+=.5*(a*d-b*c)
      }
    }
    assert.ok(Math.abs(area-2*half*h)<1e-7)
  }
}
console.log('Voronoi · paneles sin huecos en 51 impactos')
const cloth=simulateCloth()
let peak=0
for(const [i,frame] of cloth.entries()){
  const next=cloth[(i+1)%cloth.length]
  for(let k=0;k<frame.length;k++){
    if(k%33<3)assert.equal(frame[k],cloth[0][k])
    peak=Math.max(peak,Math.abs(frame[k]-next[k]))
  }
}
assert.ok(peak>.004&&peak<.125)
console.log('Tela · anclajes fijos y máxima variación por paso',peak.toFixed(4))
let min=1,max=0,heave=0
for(let i=0;i<2400;i++){
  const x=26+Math.sin(i*.017),z=-1090-i*.05,t=i/120,eps=.0001
  const p=sampleRiver(x,z,t),a=sampleRiver(x+eps,z,t),b=sampleRiver(x,z+eps,t)
  const determinant=((a.x-p.x)*(b.z-p.z)-(b.x-p.x)*(a.z-p.z))/(eps*eps)
  assert.ok(Math.abs(determinant-p.jacobian)<.0002)
  min=Math.min(min,p.jacobian);max=Math.max(max,p.jacobian)
  heave=Math.max(heave,Math.abs(p.y-p.heave))
}
assert.ok(min>.1&&min<.7&&max>1.15)
assert.ok(heave>.01&&heave<.23)
const A=riverStrip(undefined,1008).geometry.attributes.position
const B=riverStrip(undefined,1056).geometry.attributes.position
assert.deepEqual(A.array.slice(-69*3),B.array.slice(0,69*3))
console.log('Río · continuidad, jacobiano',min.toFixed(2),max.toFixed(2),'y oscilación relativa máxima',heave.toFixed(3),'m')
