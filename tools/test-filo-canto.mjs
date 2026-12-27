import assert from 'node:assert/strict'
import * as T from 'three'
import {initial,course} from '../src/filo/mountain.js'
import * as player from '../src/filo/rider.js'
const a=player.rider(new T.Scene(),new T.Texture(),new T.Texture())
function read(c,s,side=1){
 player.place(a,c,s,side)
 a.root.updateMatrixWorld(true)
 const geo=a.deck.children[0].geometry.attributes.position
 let min=Infinity
 const p=new T.Vector3()
 for(let i=0;i<geo.count;i++){
  p.fromBufferAttribute(geo,i).applyMatrix4(a.deck.matrixWorld)
  const diff=p.y-c.y(-p.z,p.x-c.center(-p.z))
  min=Math.min(min,diff)
 }
 return min
}
for(let group of ['recta','giro','freno','contacto','cajon']){
 const c=course(group==='cajon'?2:0),tests=[]
 for(let i=0;i<120;i++){
  const sign=i%2?-1:1,lean=group==='recta'?0:Math.sin(i*.31)*.81,d=group==='cajon'?56+i*.1:19.8+31*i
  const s={...initial(),v:21,d,x:group==='cajon'?0:1.71*Math.sin(i*.5),t:d/21,next:c.features.findIndex(f=>f.d>d),lean,ang:lean*.34,edge:Math.abs(lean),brake:group==='freno'?.89:0,land:group==='contacto'?.9:0,grip:group==='contacto'?.96:0,align:group==='contacto'?.23:0,rail:group==='cajon'?69:0}
  tests.push(Math.round(1000*read(c,s,sign)))
 }
 tests.sort((a,b)=>a-b)
 assert.ok(tests[0]>=-13&&tests.at(-1)<=3,group+' perdió el apoyo')
 console.log(group,'mm min/med/p95/max',[0,60,114,119].map(k=>tests[k]))
}
