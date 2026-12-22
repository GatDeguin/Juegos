import assert from 'node:assert/strict'
import {sunlight} from '../src/rasante/skylight.mjs'
import {path} from '../src/rasante/flight.mjs'

// Check a blocker on each slope and at the lip. A point on the same solar
// ray projects to the same texel. A parallel ray to the side must miss.
const stations=[0,340,1050,1630,2140,3080,3560]
function plate(s){
 const points=[[-7,-7],[7,-7],[7,7],[-7,7]].flatMap(([x,d])=>[x,path(s),-s-d])
 return {start:s-7,m:{geometry:{
  attributes:{position:{array:Float32Array.from(points)}},
  index:{array:Uint16Array.from([0,1,2,0,2,3])}
 }}}
}
const {depth,width,height}=sunlight(stations.map(plate))
assert.equal(depth.length,width*height)
function sample(x,y,s){
 const h=(y+.36*s+147)/(1+.36*36/65)
 const u=width/2+x+66*h/65,v=144+s-36*h/65
 const col=Math.floor(u),row=Math.floor(v)
 assert(col>=0&&col<width-1&&row>=0&&row<height-1)
 const xMix=i=>depth[i]+(depth[i+1]-depth[i])*(u-col)
 const i=row*width+col
 return xMix(i)+(xMix(i+width)-xMix(i))*(v-row)-h
}
for(const s of stations){
 const y=path(s)
 assert(Math.abs(sample(0,y,s))<.001)
 assert(Math.abs(sample(66,y-65,s-36)-65)<.001)
 assert(sample(-66,y+65,s+36)<-64)
 assert(sample(32,y-65,s-36)<-100)
}
console.log('Sombra y sol verificados en',stations.length,'estaciones')
