// Chrome local sin cámara. La modalidad versus permite muestrear ambos
// modelos, ambos lados y las dos manos dominantes de forma reproducible.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {checkGrip} from './test-tenis-grip.mjs'
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:960,height:540},offline:true,permissions:[],reducedMotion:process.env.TENIS_REDUCIR?'reduce':'no-preference'})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.stack.slice(0,350))})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,400))}})
 page.setDefaultTimeout(120000)
 await page.addInitScript(()=>{
  let seed=77
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 })
 await page.goto(pathToFileURL(resolve(process.argv[2]||'Tenis-Offline.html')).href+'#qa')
 await page.waitForFunction(()=>window.__tenis?.hdr&&!document.querySelector('#load'))
 await page.evaluate(async()=>{
  __tenis.stop()
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  Object.assign(__tenis.S,{mode:'vs',hand0:'right',hand1:'left',voice:false})
  __tenis.startMatch()
  __tenis.tick(90)
 })
 const shot=async name=>{
  if(process.env.TENIS_FRAMES)await page.screenshot({path:process.env.TENIS_FRAMES+'-'+name+'.jpg',quality:93})
 }
 console.log('Agarre',await page.evaluate(checkGrip))
 const serve=await page.evaluate(()=>{
  const t=__tenis,{S}=t,p=S.srv,r=p.rig
  let roll=0,gap=0,drift=0,previous,a,b
  const arm=r.hands.find(h=>h.fixed).o,free=r.hands.find(h=>!h.fixed).o
  const pos=new t.THREE_V()
  for(let i=0;i<=145;i++){
   if(i===0||i===124)S.wantHit=p.slot
   t.tick(1,1/240);t._t.drawPlayer(p,1/240)
   r.g.updateMatrixWorld(true)
   const q=arm.getWorldQuaternion(arm.quaternion.clone())
   if(previous)roll=Math.max(roll,q.angleTo(previous))
   previous=q
   const now=free.getWorldPosition(pos).clone()
   if(a)drift=Math.max(drift,now.distanceTo(a))
   a=now
   p.racket.updateMatrixWorld(true)
   let center=arm.getWorldPosition(pos)
   gap=Math.max(gap,p.racket.worldToLocal(center).distanceTo(new t.THREE_V(0,-p.racket.userData.grip,0)))
  }
  return {roll,gap,drift,phase:S.phase,free:free.geometry.attributes.position.count}
 })
 console.log('Saque',serve)
 assert.equal(serve.phase,'rally')
 assert.ok(serve.gap<.0001&&serve.roll<.18&&serve.drift<.045)
 for(const side of [1,-1]){
  const report=await page.evaluate(side=>{
   const t=__tenis,{S}=t,p=t.players.find(p=>p.side===side),r=p.rig
   const soles=r.g.getObjectByName('shoes')
   const pos=soles.geometry.attributes.position
   const point=new t.THREE_V(),vs=[[],[]],first=[],arm=[],pleat=[],hips=[]
   for(let i=0;i<pos.count;i++)if(pos.getY(i)<.02)vs[+(pos.getX(i)>0)].push(i)
   let min=10,max=-10,slip=0,terrain=0
   const court=t._t.court.geometry,ground=court.attributes.position
   const {widthSegments:n,heightSegments:m}=court.parameters
   // La diagonal de cada celda coincide con PlaneGeometry de Three.js.
   const height=(x,z)=>{
    const s=(x/18+.5)*n,t=(z/36+.5)*m,i=Math.floor(s),j=Math.floor(t)
    const a=j*(n+1)+i,u=s-i,v=t-j,b=a+n+1
    const at=k=>ground.getZ(k)
    return u+v<=1?at(a)*(1-u-v)+at(a+1)*u+at(b)*v:
     at(b+1)*(u+v-1)+at(a+1)*(1-v)+at(b)*(1-u)
   }
   t._t.celebrate(side)
   if(['#split','#tag0','#tag1'].some(k=>!document.querySelector(k).classList.contains('hide')))throw Error('Divisor sobre el cierre')
   for(let j=0;j<=276;j++){
    if(j)S.gt+=1/60
    S.confT=j/60
    t._t.fillVis(p,1/60)
    t._t.drawPlayer(p,1/60)
    r.g.updateMatrixWorld(true)
    const wrist=r.A.bi['wrist.'+(p.hand==='right'?'L':'R')]
    arm.push(r.P[wrist].y);hips.push(r.P[r.A.bi.root].x);pleat.push(r.hem.value.x)
    for(const [k,list] of vs.entries()){
     let y=Infinity,local=Infinity
     for(const i of list){
      soles.getVertexPosition(i,point).applyMatrix4(soles.matrixWorld)
      y=Math.min(y,point.y)
      local=Math.min(local,point.y-height(point.x,point.z))
     }
     terrain=Math.max(terrain,Math.abs(local))
     min=Math.min(min,y);max=Math.max(max,y)
     const foot=r.bones[r.A.bi['foot.'+(k?'L':'R')]].getWorldPosition(point)
     if(!j)first.push(foot.clone())
     else slip=Math.max(slip,first[k].distanceTo(foot))
    }
   }
   const range=a=>Math.max(...a)-Math.min(...a)
   const crowd=t._t.crowd.filter(o=>o.geometry.attributes.aPhase)
   return {sex:r.sex,vertices:vs.map(v=>v.length),arm:range(arm),weight:range(hips),pleat:range(pleat),min,max,slip,terrain,
    conf:t._t.cd.filter(x=>x.life>.01).length,gfx:S.gfx,venue:S.venue,instances:crowd.reduce((n,o)=>n+o.count,0)}
  },side)
  console.log('Cierre',report)
  assert.equal(report.sex,side===1?'m':'f')
  assert.ok(report.vertices.every(n=>n>0))
  assert.ok(report.terrain<.001&&report.slip<.0001&&Math.max(Math.abs(report.min),Math.abs(report.max))<.0001)
  assert.ok(report.arm>.1&&report.weight>.025&&report.pleat>.1)
  assert.equal(report.conf,process.env.TENIS_REDUCIR?0:25)
  assert.ok(report.instances>200)
  if(side<0){
   for(const at of [.48,2.12,3.85]){
    const state=await page.evaluate(at=>{
     const t=__tenis,{S}=t,p=t.players[1]
     S.dbgCam={p:[p.x-(at>3?4.1:.91),1.31,p.z+(at>3?2.7:5)],l:[p.x,1.02,p.z],fov:31}
     S.confT=at;p.ceremony.time=S.gt-at;S.cheer=Math.max(.1,1-.45*at)
     t.frame(performance.now()+50)
     return [t.renderer.getContext().getError(),t._t.crowdU.uCheer.value]
    },at)
    assert.equal(state[0],0)
    if(at===.48)assert.equal(state[1]>0,!process.env.TENIS_REDUCIR)
    await shot('final-'+at)
   }
  }
 }
 if(process.env.TENIS_FRAMES){
  await page.evaluate(()=>{
   const t=__tenis,{S}=t
   S.dbgCam=null;S.mode='single';t.startMatch();t.tick(90)
   S.wantHit=0;t.tick(25,1/240);t.frame(performance.now()+50)
  })
  await shot('saque')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
