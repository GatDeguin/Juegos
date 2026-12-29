import assert from 'node:assert/strict'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'
import {LivePose} from '../src/vision/live-pose.mjs'
import {shoulderAt,solveArm} from '../src/vision/arm.mjs'
import {contact,ringWorld} from '../src/vision/ring.mjs'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {prop,seatGloveBlock} from '../src/props.js'
import {gloveFrame} from '../src/boxing-arm.js'

// Simula dos relojes distintos. El detector entrega nuevas muestras a
// intervalos desiguales y el juego presenta un fotograma cada 16,67 ms.
for(const bag of [new HeavyBag(),new HeavyBag(true),new HeavyBag(false,40,true)]){
 const a=[33,3],b=[33,3],c=[33,3]
 assert.equal(bag.capture(a,100),a)
 const twice=bag.capture(b,166.7)
 assert.equal(twice[0],67)
 assert.equal(bag.capture(b,166.7),twice)
 assert.equal(bag.capture(c,430)[0],0)
 assert.equal(b[0],33)
}
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const norm=p=>Math.hypot(...p)
const distance=(a,b)=>norm(sub(a,b))
function pose(ms){
 const t=ms/1000
 const p={hip:[.025*Math.sin(t*2),1,-.09],head:[.055*Math.sin(t*2),1.68,0],chest:[.045*Math.sin(t*2),1.47,-.05],yaw:.027*Math.sin(t*4)}
 p.arms=[-1,1].map((d,i)=>{
   const q=5.3*t+i*2
   return solveArm(shoulderAt(p,d),
    [p.chest[0]+d*(.226+.088*Math.sin(q)),1.515+.121*Math.cos(q),.265+.104*Math.cos(q*1.44)],
    [d*(.292+.073*Math.cos(1.58*q)),1.206+.125*Math.sin(q),.113],d)
 })
 return p
}
let comparisons=0
for(const hz of [15,20,24,25,30,45,60]){
 const interval=1000/hz,view=new LivePose(),ring={hands:[{},{}]}
 let time=-Infinity,n=0,from=0,visible,former,prev,rawError=0,shownError=0,held=0,nowHeld=0,travel=0,rawTravel=0
 for(let i=0;i<650;i++){
  const now=i*1000/60
  if(now>=from+18+4*Math.sin(n*4)){
   ring.player=ring.raw=pose(from)
   ring.lastMotion=[Number.isFinite(time)?from-time:0]
   time=from;from+=interval*(1+.126*Math.sin(1.32*n++))
  }
  if(!ring.raw)continue
  const before=JSON.stringify(ring)
  const show=view.sample(ring,time,now)||ring.player
  assert.equal(before,JSON.stringify(ring))
  for(let j=0;j<2;j++){
   const {elbow,fist}=show.arms[j]
   assert.ok(Math.abs(distance(elbow,fist)-.391)<.00001)
   assert.ok(Math.abs(distance(elbow,shoulderAt(show,j?1:-1))-.326)<.00001)
  }
  const target=pose(now).arms[0].fist,raw=ring.raw.arms[0].fist,hand=show.arms[0].fist
  if(prev){
   rawError+=distance(target,raw)
   shownError+=distance(target,hand)
   held+=Number(distance(raw,prev)<1e-6)
   nowHeld+=Number(distance(hand,visible)<1e-6)
   if(former){
    travel+=distance(sub(hand,visible),sub(visible,former.hand))
    rawTravel+=distance(sub(raw,prev),sub(prev,former.raw))
   }
   former={hand:visible,raw:prev}
   comparisons++
  }
  prev=raw;visible=hand
 }
 const ratio=shownError/rawError
 console.log(hz+' Hz',Math.round(rawError/.648)+' → '+Math.round(shownError/.648)+' mm',held,nowHeld,Math.round(travel/rawTravel*100)+'%')
 assert.ok(ratio<.81&&nowHeld<=held&&travel<rawTravel)
 assert.equal(view.sample(ring,time,time+221),null)
 ring.hands[0].touch={frame:1}
 assert.equal(view.sample(ring,time,time+28).arms[0],ring.player.arms[0])
}
// A milímetros de la lona, no adelantar el guante hasta golpear un blanco.
const wall={bag:true,bottom:[0,1.07,.633],top:[0,1.89,.633],radius:.196}
const v=new LivePose(),ring={hands:[{},{}],foe:wall,lastMotion:[33]}
for(const [i,z] of [.281,.311,.34].entries()){
 const p=pose(0)
 p.arms[0]=solveArm(shoulderAt(p,-1),[0,1.49,z],[-.317,1.23,.11],-1)
 ring.player=ring.raw=p
 const projected=v.sample(ring,33*i,33*i+38)
 if(i===2){
  assert.ok(projected)
  const actual=p.arms[0].fist,drawn=projected.arms[0].fist
  assert.ok(contact(actual,[0,1.49,.39],wall,wall,true))
  assert.ok(!contact(actual,drawn,wall,wall,true))
 }
}
console.log(comparisons,'comparaciones sin mutar la física')

// Tracked left to the body, with the opposing forearm across the return.
// The captured fist withdraws 98 mm while its supported pose has slipped
// 201 mm from the new target. Repeated camera frames must not hold the blend.
const guard={
 head:[.035,1.602,.651],chest:[.042,1.412,.715],hip:[.079,.97,.788],yaw:.273,
 arms:[{fist:[-.086,1.369,.543],elbow:[-.112,1.154,.61]},
       {fist:[.197,1.459,.55],elbow:[.225,1.205,.61]}]
}
function withdraw(hz=30){
 const view=new LivePose(),free=new LivePose()
 const ring={foe:guard,hands:[{},{}],lastMotion:[1000/hz]}
 const left=fist=>{
  const p=pose(0)
  p.arms[0]=solveArm(shoulderAt(p,-1),fist,[-.19,1.17,.14],-1,1)
  return p
 }
 const support=left([.008,1.287,.406]),target=left([-.106,1.452,.416])
 const step=1000/hz
 for(const [i,p] of [[-.053,1.311,.622],[-.067,1.352,.573],[-.085,1.402,.498]].entries()){
  const stamp=(i-2)*step
  ring.raw=ring.player=left(p)
  free.sample(ring,stamp,stamp+72)
  if(i===2){
   ring.player=support
   ring.hands[0].touch={frame:20}
   ring.hands[0].lock=true
  }
  view.sample(ring,stamp,stamp+72)
 }
 ring.raw=ring.player=target;ring.hands[0]={}
 return {view,free,ring,support,target,left,step}
}
for(const hz of [15,20,30,60])for(const fps of [24,30,48,60,90,120]){
 const {view,free,ring,support,target,step}=withdraw(hz)
 const from=support.arms[0].fist,to=target.arms[0].fist
 assert.equal(contact(to,from,guard,guard,true).zone,'arm')
 const before=JSON.stringify(ring)
 let elapsed=0,last=from,peak=0,initial=0,baseline=0
 for(let j=0;elapsed<93;j++){
  elapsed+=(1000+96*Math.sin(j*1.7))/fps
  const now=72+elapsed,shown=view.sample(ring,step,now),unheld=free.sample(ring,step,now)
  const {fist,elbow}=shown.arms[0]
  if(!j){initial=distance(from,fist);baseline=distance(from,unheld.arms[0].fist)}
  assert.deepEqual(shown.arms[1],unheld.arms[1])
  assert.ok(!contact(to,fist,guard,guard,true))
  assert.ok(Math.abs(distance(elbow,fist)-.391)<.00001)
  assert.ok(Math.abs(distance(elbow,shoulderAt(shown,-1))-.326)<.00001)
  if(elapsed>=54)assert.deepEqual(shown,unheld)
  peak=Math.max(peak,distance(last,fist));last=fist
 }
 assert.equal(JSON.stringify(ring),before)
 assert.ok(initial<baseline&&peak<baseline)
 if(fps>=60)assert.ok(peak<.14)
}
for(const event of ['touch','forward','lost','stale','missing','discontinuity']){
 const {view,free,ring,left,step}=withdraw()
 view.sample(ring,step,89);free.sample(ring,step,89)
 if(event==='lost')assert.equal(view.sample(null,NaN,95),null)
 if(event==='stale')assert.equal(view.sample(ring,step,step+211),null)
 ring.raw=ring.player=left([-.111,1.482,event==='forward'?.482:.389])
 if(event==='touch')ring.hands[0].touch={frame:23}
 if(event==='missing')ring.player.arms[0]=null
 if(event==='discontinuity')ring.lastMotion=[0]
 const next=event==='stale'?step+223:step*2
 const seen=view.sample(ring,next,event==='stale'?next+34:105)
 if(['lost','stale','discontinuity'].includes(event))assert.equal(seen,null)
 else assert.deepEqual(seen,free.sample(ring,next,105))
}
console.log('Salida del contacto en 24 combinaciones de frecuencia, 6 casos de interrupción')

const priorProp=globalThis.PROP
globalThis.PROP=readFileSync(new URL('../src/props/pu.glb',import.meta.url)).toString('base64')
const template=prop()
if(priorProp===undefined)delete globalThis.PROP
else globalThis.PROP=priorProp
const V=(...p)=>new T.Vector3(...p)
function blockRig(side,oblique){
 const a=[side*.0918,1.649,.43544],b=[side*.13086,1.59367,.60867]
 const root=new T.Group(),hand=new T.Group(),away=template.clone()
 root.position.set(...ringWorld(a))
 root.scale.setScalar(.954)
 root.add(hand);hand.add(template.clone())
 const first=V(-side*(.187+oblique),.884,-.426).normalize()
 const second=V(-side*.432,.81,-.396).normalize()
 gloveFrame(hand.quaternion,first,side)
 hand.position.copy(first).multiplyScalar(-.0294)
 hand.scale.set(side*1.013,.976,1.009)
 gloveFrame(away.quaternion,second,-side,true)
 away.position.set(...ringWorld(b)).addScaledVector(second,-.065)
 away.scale.set(-side*1.54,1.31,1.57)
 const index=side<0?0:1
 const gloves=[],own=[],rival=[],contacts=[],hands=[{},{}]
 own[index]={fist:a};rival[index]={fist:b};gloves[index]={root,hand};contacts[index]=away
 hands[index].touch={zone:'glove',blocked:true,guardArm:index}
 const rig={player:{arms:own},foe:{arms:rival},hands}
 return {root,hand,away,rig,index,run:()=>seatGloveBlock(gloves,rig,contacts)}
}
// An independent angular search over the real pad vertices checks both
// separation and excessive overlap, without assuming the contact normal.
function clearance(hand,away){
 const vertices=group=>{
  group.updateWorldMatrix(true,true)
  return ['Cuero','Pulgar'].flatMap(name=>{
   const o=group.getObjectByName(name),p=o.geometry.attributes.position
   return Array.from({length:p.count},(_,j)=>V().fromBufferAttribute(p,j).applyMatrix4(o.matrixWorld))
  })
 }
 const a=vertices(hand),b=vertices(away)
 let gap=-Infinity
 for(let x=-.75;x<=.75;x+=.075)for(let y=-.9;y<=.3;y+=.075){
  const n=V(x,y,-1).normalize()
  let front=-Infinity,back=Infinity
  for(const p of a)front=Math.max(front,n.dot(p))
  for(const p of b)back=Math.min(back,n.dot(p))
  gap=Math.max(gap,back-front)
 }
 return gap
}
for(const side of [-1,1])for(const x of [-.36,0,.55,1.08]){
 const {root,hand,away,rig,index,run}=blockRig(side,x)
 const handStart=hand.position.clone(),angle=hand.quaternion.clone(),anchor=root.position.clone()
 const state=JSON.stringify(rig)
 const gap=clearance(hand,away)
 const saved=rig.hands[index].touch
 for(const touch of [null,{...saved,zone:'arm'},{...saved,blocked:false}]){
  rig.hands[index].touch=touch;run()
  assert.deepEqual(hand.position,handStart)
  assert.ok(hand.quaternion.equals(angle))
 }
 rig.hands[index].touch=saved
 run()
 const final=clearance(hand,away)
 assert.ok(gap>.03&&Math.abs(final)<.004)
 assert.ok(hand.quaternion.angleTo(angle)<.4)
 assert.deepEqual(root.position,anchor)
 assert.equal(JSON.stringify(rig),state)
}
console.log('Apoyo de los guantes de primera persona verificado en ambos lados y cuatro inclinaciones')
