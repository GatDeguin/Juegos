// The piecewise inputs below are deliberately independent from the route used for captures.
import assert from 'node:assert/strict'
import {newDive,advance,rangeX,rangeY,ranking} from '../src/nacar/game.js'
import {faceControl} from '../src/nacar/tracking.js'
import fs from 'node:fs'
const out=process.argv[2]||'qa/nacar/physics.json'
const runs=[]
const rates=[30,60,120]
const rounded=v=>Number(v.toFixed(5))
for(const route of ['classic','calm','current']){
  for(const mode of ['mixed','still','accurate']){
    let first
    for(const hz of rates){
      const g=newDive(route),events=[]
      let control
      for(let i=0;i<115*hz&&!g.result;i++){
        if(i%(hz/10)===0){
          const t=i/hz
          const target=g.objects.find(o=>o.kind!=='jelly'&&!o.done)
          control=mode==='mixed'?{x:.73*Math.sin(2.18*t)+.21*Math.sin(4.2*t),y:.84*Math.cos(1.68*t),fast:Math.floor(t*1.21)%3===1}:
            mode==='still'?{x:0,y:0,fast:false}:{x:target.x/rangeX,y:target.y/rangeY,fast:Math.floor(t/3)%2===0}
        }
        advance(g,1/hz,control,key=>events.push([key,rounded(g.time)]))
      }
      assert.ok(g.result)
      if(mode==='accurate')assert.equal(g.result,'won')
      if(mode==='still')assert.equal(g.result,'lost')
      const result={route,mode,events,result:g.result,time:rounded(g.time),air:rounded(g.air),
        distance:rounded(g.distance),x:rounded(g.x),y:rounded(g.y),pearls:g.pearls,points:g.points,chain:g.longest}
      if(!first)first=result
      else assert.deepEqual(result,first)
      runs.push({hz,...result})
    }
  }
}
const center={x:.57,y:.39,size:.23}
const face=faceControl(center)
let now=0,rests=0,accel=0
function sample(dx=0,dy=0,zoom=1,ms=33){
  now+=ms
  return face({x:center.x+dx,y:center.y+dy,size:center.size*zoom},now)
}
for(let i=0;i<120;i++){
  const r=sample(.004*Math.sin(i*7),.0041*Math.cos(i*9),1+.025*Math.sin(i),i%2?17:45)
  if(r.x===0&&r.y===0&&!r.fast)rests++
}
assert.equal(rests,120)
assert.equal(sample(.1,.07,1.37).fast,false)
const burst=sample(.09,.062,1.32)
assert.ok(burst.x>.56&&burst.y>.55)
for(let i=0;i<6;i++)if(sample(-.084,-.053,1.27).fast)accel++
assert.ok(accel>=4)
assert.ok(sample(0,0,1.137).fast)
assert.equal(sample(0,0,1,350).fast,false)
assert.equal(face(null,now+40),null)
assert.equal(face({x:NaN,y:0,size:0},now+60),null)
assert.equal(face({x:.01,y:.21,size:.1},now+100),null)
assert.equal(face({x:.31,y:.5,size:.63},now+120),null)
assert.ok(ranking({pearls:9,points:960,time:40},{pearls:8,points:1200,time:40})<0)
assert.equal(ranking({pearls:9,points:1400,time:50},{pearls:9,points:1400,time:50}),0)
fs.mkdirSync(new URL('.',(await import('node:url')).pathToFileURL(out)),{recursive:true})
fs.writeFileSync(out,JSON.stringify({rates,runs,face:{rests,accel,burst}},null,2))
console.log('OK ·',runs.length,'recorridos a 30, 60 y 120 Hz · tres rutas, reposo, oclusión, impulso y empate')
