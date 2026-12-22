import assert from 'node:assert/strict'
import {iceBridge} from '../src/rasante/icebridge.mjs'
import {archGap,eye,path} from '../src/rasante/flight.mjs'
import {noise} from '../src/rasante/range.js'
const {p,ix}=iceBridge(noise)
let count=0,worst=0,at,roof=0
const edges=new Map()
for(let i=0;i<ix.length;i+=3){
 let x=0,h=0,z=0
 for(let k=0;k<3;k++){
  const a=ix[i+k],b=ix[i+(k+1)%3],code=Math.min(a,b)*p.length+Math.max(a,b)
  edges.set(code,(edges.get(code)||0)+1)
  x+=p[a*3]/3;h+=p[a*3+1]/3;z+=p[a*3+2]/3
 }
 h-=path(eye)
 if(Math.abs(h)<3){
  count++
  const d=Math.abs(archGap(x,h,-z))
  if(d>worst){worst=d;at=[x,h,z+eye]}
 }
 if(x>2&&x<29&&Math.abs(z+eye)<1&&h>=12&&h<25)roof++
}
// Checkerboard cells can join four faces on a remote ridge. Keep those
// pinches outside both the collision band and the visible wing clearance.
const junctions=[...edges].filter(([,n])=>n>2).map(([code])=>{
 const h=i=>Math.abs(p[3*i+1]-path(eye))
 return Math.min(h(Math.floor(code/p.length)),h(code%p.length))
})
const nearest=Math.min(...junctions)
console.log({triangles:ix.length/3,count,worst,at,roof,open:[...edges.values()].filter(n=>n===1).length,
 junctions:junctions.length,nearest})
assert(nearest>3,'Contacto entre pliegues dentro de la banda de vuelo')
assert(roof>0,'Falta la bóveda sobre el paso')
assert(count>2000)
assert(worst<.023,'Desfase del hielo en la banda de vuelo')
assert.equal([...edges.values()].filter(n=>n===1).length,0,'Superficie abierta')
