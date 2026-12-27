import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Ring,packPose} from '../src/vision/ring.mjs'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'

const src=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {Session}=new Function('JuegosTV','Wn',
  src.slice(src.indexOf('var Ge ='),src.indexOf('var Uh ='))+
  src.slice(src.indexOf('var ud ='),src.indexOf('var jo ='))+
  'return {Session:zs}')({Ring,HeavyBag},()=>{})
function game(mode='bag'){
  const s=new Session({rival:0,mode,seconds:30,rounds:2})
  for(let i=0;i<35;i++)s.tick(0)
  assert.equal(s.f.bag.elapsed,0)
  return s
}
const hold=(s,n,code=0)=>{for(let k=0;k<n;k++)s.tick(code)}
for(let i=0;i<4;i++){
  const s=game(),b=s.f.bag
  hold(s,32,1<<i)
  assert.equal(s.f.stats.landed,1)
  assert.equal(b.last.side,i%2?1:-1)
  assert.equal(b.last.high,i<2)
  assert.ok(b.offset[1]>.01&&Math.abs(b.twist)>.001)
  hold(s,1000)
  assert.ok(Math.hypot(...b.offset)<.0001)
  assert.equal(s.f.player.hp,100)
  assert.equal(b.chain,0)
  assert.equal(b.best,1)
  assert.equal(s.tape.keys.length,0)
  assert.equal(s.tape.motion,undefined)
  assert.ok(s.f.training)
}
console.log('Cuatro controles, un impacto por extensión, oscilación, torsión y amortiguación OK')

for(let i=0;i<4;i++){
  const s=game('bagDummy'),b=s.f.bag
  assert.equal(b.shape().pads.length,3)
  assert.deepEqual(b.hanger,new HeavyBag().anchor)
  assert.ok(b.hanger[1]>b.shape().top[1])
  const base=b.anchor.slice()
  let travel=0
  for(let k=0;k<36;k++){
    hold(s,1,1<<i)
    const hinge=b.point(-.73)
    assert.ok(Math.hypot(...base.map((v,j)=>v-hinge[j]))<1e-6)
    travel=Math.max(travel,b.offset[1])
  }
  assert.ok(travel>.01&&travel<.19)
  assert.equal(s.f.stats.landed,1)
  assert.equal(b.last.high,i<2)
  assert.equal(b.last.side,i%2?1:-1)
  hold(s,260)
  assert.ok(Math.hypot(...b.offset)<.0001&&Math.abs(b.twist)<.0001)
}
console.log('Muñeco, apoyo fijo, cuatro controles, altura, recuperación y contacto único OK')

// Same arm and height as the requested mark, first between two stamps,
 // then on the centre line. Only the second contact should earn points.
const testBag=new HeavyBag(true)
const edge={point:[.165,1.655,.721],power:1,direction:[0,0,1],normal:[.84,0,-.54],side:-1}
assert.equal(testBag.hit(edge).correct,false)
assert.equal(testBag.hit({...edge,point:[0,1.655,.629]}).correct,true)
const free=game()
hold(free,1,1)
hold(free,5500)
assert.equal(free.done,false)
assert.equal(free.f.stats.received,0)
const record={wins:20,draws:1,losses:2,bagBest:0,replay:'antecedente'}
const drill=game('bagDrill'),b=drill.f.bag
hold(drill,1,2);hold(drill,65)
assert.equal(b.score,0)
assert.equal(b.correct,0)
assert.equal(b.last.wrongHand,true)
hold(drill,1,4);hold(drill,69)
assert.equal(b.score,0)
assert.equal(b.last.wrongHand,false)
for(let i=0;i<16;i++){
  hold(drill,1,1<<b.goal)
  hold(drill,65)
  assert.equal(b.correct,i+1,JSON.stringify(b.last))
}
assert.equal(b.best,16)
assert.ok(b.score>160)
while(!drill.done&&drill.f.frame<4000)drill.tick(0)
assert.equal(drill.done,true)
assert.equal(b.elapsed,3600)
drill.commit(record)
assert.deepEqual(record,{wins:20,draws:1,losses:2,bagBest:b.score,replay:'antecedente'})
console.log('Libre, precisión, mano y altura incorrectas, 16 aciertos, 60 s y récord aislado OK')

function camera(rate,x,reach,mode='bag'){
 const s=game(mode),f=s.f
 let frame
 for(let i=0;i<55;i++){
   if(i%(60/rate)===0){
     const t=Math.min(1,Math.max(0,(i-15)/10))
     frame=packPose({head:[0,1.68,0],chest:[0,1.47,-.05],hip:[0,1,-.09],yaw:0,
       arms:[{elbow:[-.18,1.32+.2*t,.05+.22*t],fist:[-.15+(x+.15)*t,1.56+.1*t,.17+reach*t]},null]},1000/rate)
   }
   s.tick(0,frame)
 }
 assert.equal(f.previous,0)
 return f
}
for(const rate of [15,20,30,60]){
 assert.equal(camera(rate,0,.52).stats.landed,1)
 const target=camera(rate,0,.52,'bagDummy')
 assert.equal(target.stats.landed,1)
 assert.ok(target.bag.last.high)
 assert.equal(camera(rate,-.5,.54,'bagDummy').stats.landed,0)
 assert.equal(camera(rate,.02,.18).stats.landed,0)
 assert.equal(camera(rate,-.5,.54).stats.landed,0)
}
console.log('Puño 3D simulado a 15, 20, 30 y 60 Hz, contacto, golpe corto y desviado OK')
