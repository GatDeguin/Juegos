import * as T from 'three'
import assert from 'node:assert/strict'
import {sampleSea} from '../../src/puerto/sea.js'
import {chalkCells,chalk} from '../../src/puerto/chalk.js'
import {clothSolver} from '../../src/puerto/cloth.js'
import {leatherNormal,leatherAO} from '../../src/hide.js'
import {ringWorld} from '../../src/vision/ring.mjs'

const polygonArea=cell=>cell.reduce((area,[x,y],i)=>{
  const [u,v]=cell[(i+1)%cell.length]
  return area+.5*(x*v-y*u)
},0)
const cells=chalkCells([[0,0],[.23,.26],[-.65,.51],[.48,-.43],[-.39,-.65]])
assert.ok(cells.every(c=>polygonArea(c)>0))
assert.ok(Math.abs(cells.reduce((a,c)=>a+polygonArea(c),0)-12*Math.sin(Math.PI/12))<1e-8)
const scene=new T.Scene(),trigger=chalk(scene)
const bag={frame:3,impact:{frame:3,point:[.124,1.61,.75],side:1,dv:[.22,0,.44],power:1}}
const cloud=scene.children[0]
trigger(bag,true);assert.equal(cloud.visible,true)
assert.deepEqual(cloud.position.toArray(),ringWorld(bag.impact.point))
trigger(bag,false);assert.equal(cloud.visible,false)
bag.frame+=30;trigger(bag,true);assert.equal(cloud.visible,false)
trigger(null,true);assert.equal(cloud.visible,false)

const close=(a,b,eps=1e-4)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`)
for(let t=0;t<30;t+=.23){
  const sample=(x,z)=>sampleSea(x,z,t,new T.Vector3())
  const point=sample(5.36,-10.15)
  close(point.dx,(sample(5.3601,-10.15).y-sample(5.3599,-10.15).y)/.0002)
  close(point.dz,(sample(5.36,-10.1499).y-sample(5.36,-10.1501).y)/.0002)
  assert.ok(Math.abs(point.y+.62)<.22)
}
function towel(fps){
  const geom=new T.PlaneGeometry(.55,.83,10,16)
  const a=geom.attributes.position.array,rest=a.slice()
  const simulate=clothSolver(geom)
  for(let i=0;i<fps*2;i++)simulate(1/fps,true,false)
  assert.ok(a.every(Number.isFinite)&&geom.attributes.normal.array.every(Number.isFinite))
  assert.ok(Math.abs(a.at(-1))>.001)
  for(let i=0;i<33;i+=3){close(a[i],rest[i]);close(a[i+1],rest[i+1])}
  const final=a.slice()
  simulate(0,true,true)
  assert.deepEqual(a.slice(-3,-1),rest.slice(-3,-1))
  return final
}
const ref=towel(60)
for(const fps of [30,120])towel(fps).forEach((n,i)=>close(n,ref[i],.0003))
const leather=leatherNormal(11)
assert.equal(leather.repeat.x,11)
assert.equal(leatherNormal().repeat.x,1)
assert.equal(leatherAO(11).repeat.y,11)
const data=leather.image.data
for(let i=0;i<data.length;i+=4)close(Math.hypot(data[i]-128,data[i+1]-128,data[i+2]-128),127,1)
console.log('OK · Voronoi, contacto, oleaje, normales, oclusión y tela a 30/60/120 Hz')
