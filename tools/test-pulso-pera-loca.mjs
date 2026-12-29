// node tools/test-pulso-pera-loca.mjs [--malla]
// Synthetic poses and the actual Ring sweep. The optional test inspects
// the compiled web game's deformed meshes in memory, without camera access.
import assert from 'node:assert/strict'
import {DoubleEnd} from '../src/vision/pera-loca.mjs'
import {GymCircuit} from '../src/vision/gym-circuit.mjs'
import {packPose,unpackPose,Ring} from '../src/vision/ring.mjs'
import {run} from './test-pulso-webcam.mjs'

function drive(speed,dx=0){
  const bag=new DoubleEnd(),origin=bag.center.slice()
  for(let i=0;i<120;i++)bag.step(i,{side:i%2?1:-1,high:true,technique:0})
  assert.deepEqual(bag.center,origin)
  const before=bag.shape(),z=origin[2]-bag.radius
  assert.ok(before.bag&&before.top[1]>before.bottom[1]&&before.pads[0][3]==='head')
  const impact=bag.press({point:[dx,origin[1],z],side:-1,speed,power:1.1,
    normal:[0,0,-1],direction:[0,0,1],zone:'head',high:true},119)
  const eta=bag.eta,prediction=bag.arrival
  assert.equal(bag.squeeze(1),0)
  assert.deepEqual(impact.dv,bag.v)
  let closest=Infinity,peak=0,returns=0,turn=0
  for(let age=1;age<=400;age++){
    const frame=119+age
    bag.step(frame,null)
    assert.ok(bag.center.every(Number.isFinite))
    assert.ok(Math.abs(Math.hypot(...bag.axis)-1)<1e-8)
    assert.equal(bag.eta,Math.max(0,eta-age))
    if(bag.returning&&!turn)turn=age
    closest=Math.min(closest,bag.center[2])
    peak=Math.max(peak,bag.center[2])
    if(bag.threat){
      returns++
      assert.deepEqual(bag.threat,prediction)
      assert.equal(bag.threat.hitFrame,119)
      assert.equal(bag.threat.age,age)
      assert.ok(age>=27&&age<=68&&age>turn&&turn>=8)
    }
  }
  assert.equal(returns,eta?1:0)
  if(eta)assert.ok(Math.abs(closest-prediction.center[2])<.003)
  assert.deepEqual(before.center,origin,'previous shape moved')
  assert.equal(bag.squeeze(-1),0)
  assert.ok(Math.abs(bag.center[2]-origin[2])<.0001&&Math.abs(bag.twist)<.001)
  return {impact,eta,closest,peak}
}
const weak=drive(.7),regular=drive(3,.023),hard=drive(5)
assert.ok(!weak.eta&&regular.eta&&hard.eta)
assert.ok(hard.closest<regular.closest&&regular.closest<weak.closest)
assert.ok(hard.peak>regular.peak&&hard.impact.compression>regular.impact.compression)
assert.ok(hard.closest>.17)

function fixture(southpaw=false,simple=false){
  const bag=new GymCircuit('double',40,southpaw,simple)
  const f={bag,frame:0,events:[],opts:{arm3d:1,impulse:1,respuesta:1,contacto:1},
    stats:{thrown:0,landed:0,dodges:0,received:0},player:{},enemy:{},move:{id:0},
    emit(){},end(){}}
  function tick(keys=0,row=null){
    f.frame++
    bag.tick(f,keys,row,keys)
  }
  return {f,bag,c:bag.circuit,eq:bag.circuit.equipment,tick}
}
// An off-axis return can travel far yet pass beside Vega. A grazing
// blow can turn the leather without coming near his head at all.
for(const side of [-1,1])for(const [speed,lateral] of [[7,.8],[5,.98]]){
  const {f,bag,c,eq,tick}=fixture(side>0)
  tick()
  const normal=[side*lateral,0,-Math.sqrt(1-lateral*lateral)]
  const point=eq.center.map((x,i)=>x+eq.radius*normal[i])
  bag.attempt(f,{normal,point,direction:[0,0,1],speed,side,zone:'head',technique:0},true)
  assert.ok(eq.impact.slip>4&&!eq.danger&&!eq.eta&&!c.rebound&&!bag.score&&c.info==='edge')
  let closest=eq.center.slice()
  for(let i=0;i<90;i++){
    tick()
    if(eq.center[2]<closest[2])closest=eq.center.slice()
    assert.ok(!eq.threat)
  }
  assert.ok(!f.stats.received&&!f.stats.dodges)
  if(lateral===.8)assert.ok(Math.abs(closest[0])>.205&&closest[2]<.55)
}
// A low punch must not hit the elastic cord or animate the ball.
for(const key of [4,8]){
  const {f,eq,tick}=fixture()
  for(let j=0;j<80;j++)tick(j===5?key:0)
  assert.equal(f.stats.landed,0)
  assert.ok(!eq.impact&&!eq.danger)
}
// A real collision starts a return, not a successful defence. Waiting
// without moving scores the catch against Vega. Return to guard to retry.
{
  const {f,eq,c,tick}=fixture()
  for(let j=0;j<68;j++)tick(j===5?1:0)
  assert.equal(f.stats.received,1)
  assert.ok(!c.defended&&!eq.danger&&c.action==='g')
  for(let j=0;j<15;j++)tick(128)
  assert.equal(c.action,1)
}
// Sudden changes of tempo used to put the second ball beyond the reach
// of both hands. Follow the real trajectory, never move it to the caller.
for(let pause=6;pause<=120;pause++){
  const {bag,eq,f}=fixture()
  let due=4,turns=0
  for(let i=0;i<1200&&turns<6;i++){
    const input=i===due?1<<(turns%2):0
    const row=bag.controls(input)
    eq.step(++f.frame,null)
    f.ring??=new Ring()
    const {attacks}=f.ring.update(f,row)
    for(const hit of attacks){
      assert.ok(!hit.miss&&hit.high&&hit.zone==='head')
      const impact=eq.press(hit,f.frame),hand=f.ring.hands[turns%2]
      if(hand.touch)hand.touch.bagContact=impact
      assert.ok(eq.danger&&eq.eta>=27&&eq.eta<=68)
      due=i+eq.eta+pause
      turns++
    }
  }
  assert.equal(turns,6)
}
console.log('Dos tensores, roces, acierto alto, esquiva omitida y 690 rectos a ritmos distintos OK')

// Play the three stages with virtual fists or projected 3D arms. One
// camera sample can occupy several simulation ticks at lower frame rates.
let count=0
const slowCapture=[]
for(const southpaw of [false,true])for(const simple of [false,true])
for(const back of [false,true])for(const hz of [0,15,20,30,60]){
  const {f,c,tick,bag,eq}=fixture(southpaw,simple)
  let previous,rows,start,last
  for(let i=0;i<650&&!c.completed;i++){
    const {action,goal,rebound}=c,age=f.frame+1-c.ready
    if(!hz){
      const keys=goal&&age===7?goal.bits:action==='g'?128:
        rebound&&eq.eta<=17?(back?64:rebound.exit<0?16:32):0
      tick(keys)
    }else{
      if(goal!==previous&&goal){
        rows=run(0,goal.side,false,hz).rows.map(row=>row.frame)
        previous=goal;start=c.ready
      }
      // Keep tracking through the follow-through until the real release.
      // Changing the cue to "dodge" must not teleport the hand to guard.
      const sample=Math.floor((f.frame+1-start)*hz/60)
      let frame=rows[Math.min(sample,rows.length-1)]
      if(rebound&&eq.eta<=17){
        const p=unpackPose(frame)
        for(const part of [p.head,p.chest,p.hip,...p.arms.flatMap(a=>[a.elbow,a.fist])])
          part[back?2:0]+=back?-.18:rebound.exit*.185
        frame=packPose(p,Math.round(1000/hz))
      }
      if(hz===15&&!southpaw&&!simple&&!back){
        // A held capture retains object identity across simulation ticks.
        slowCapture.push(last===frame?null:frame)
        last=frame
      }
      tick(0,frame)
    }
    if(bag.impact?.frame===f.frame)assert.ok(eq.danger&&bag.squeeze(bag.impact.side)>0)
  }
  assert.ok(c.completed&&c.defended===4&&!c.errors)
  assert.deepEqual(f.stats,{thrown:4,landed:4,dodges:4,received:0})
  count++
}
console.log(count+' circuitos completos · ambas guardias, lateral y atrás, teclado y poses simuladas de 15–60 Hz OK')

if(process.argv.includes('--malla')){
  const {chromium}=await import('playwright')
  const {buildSync}=await import('esbuild')
  const {resolve,sep}=await import('node:path')
  const root=resolve('docs')
  const chrome=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await chrome.newPage({viewport:{width:1280,height:720},offline:true})
    await p.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('No camera')}})
    await p.route('https://pulso.test/**',route=>{
      const path=resolve(root,'.'+decodeURIComponent(new URL(route.request().url()).pathname))
      if(!path.startsWith(root+sep))return route.abort()
      return route.fulfill({path}).catch(()=>route.abort())
    })
    const helper=buildSync({stdin:{resolveDir:process.cwd(),contents:
      "import {Vector3,Triangle} from 'three';window.measure={Vector3,Triangle}"},
      bundle:true,write:false,format:'iife',minify:true})
    await p.addInitScript({content:helper.outputFiles[0].text})
    function inspect(track){
      const {Vector3,Triangle}=window.measure
      const {story,world}=storyTest,stage=story.stage
      for(const id of ['training','circuits','station-double'])
        document.querySelector('[data-act="'+id+'"]').click()
      const f=storyTest.fight,bag=f.bag,c=bag.circuit,eq=c.equipment
      f.resume()
      function gap(side){
        const shell=world.scene.getObjectByName('Cuero · pera de doble extremo')
        const {position}=shell.geometry.attributes,index=shell.geometry.index.array
        const inv=shell.matrixWorld.clone().invert(),points=[],samples=[]
        for(let i=0;i<position.count;i++)points.push(shell.getVertexPosition(i,new Vector3()))
        const hand=stage.firstPerson?stage.gloves[side>0?1:0].hand:stage.fighters.vega.contacts[side>0?2:3]
        hand.updateWorldMatrix(true,true)
        let min=Infinity,best=Infinity
        hand.traverse(m=>{
          if(!m.isMesh||!m.visible)return
          for(let i=0;i<m.geometry.attributes.position.count;i++){
            const v=m.getVertexPosition(i,new Vector3()).applyMatrix4(m.matrixWorld).applyMatrix4(inv)
            const d=Math.hypot(v.x,v.z,Math.max(0,Math.abs(v.y)-eq.half))-eq.radius
            min=Math.min(min,d)
            if(d<=min+.028)samples.push({v,d})
          }
        })
        // Independent closest triangle query on the already deformed
        // surface. A support plane alone misses the concavity of a dent.
        const tri=new Triangle(),near=new Vector3(),normal=new Vector3()
        for(const {v,d} of samples){
          if(d>min+.028)continue
          let close=Infinity,sign=1
          for(let i=0;i<index.length;i+=3){
            const a=points[index[i]]
            if(a.distanceToSquared(v)>(Math.abs(d)+.052)**2)continue
            tri.set(a,points[index[i+1]],points[index[i+2]])
            tri.closestPointToPoint(v,near)
            const dist=v.distanceToSquared(near)
            if(dist<close){
              const n=tri.getNormal(normal)
              sign=Math.sign(n.dot(v)-n.dot(near))
              close=dist
            }
          }
          best=Math.min(best,sign*Math.sqrt(close))
        }
        return best*1000
      }
      const gaps=[]
      let last
      if(!track)for(let j=0;j<11;j++)f.step(0)
      for(let j=0;j<550&&f.state==='fight';j++){
        if(track){
          last=track[j]||last
          f.step(0,last)
        }else{
          const key=c.goal&&bag.frame-c.ready>=6?c.goal.bits:
            c.action==='d'&&eq.eta<=16?(c.rebound.exit<0?16:32):c.action==='g'?128:0
          f.step(key)
        }
        if(!eq.impact||eq.frame-eq.impact.frame>=(track?3:2))continue
        const snapshot=JSON.stringify([f.ring.player,eq.center,eq.v,eq.eta])
        for(const view of [0,1,2]){
          story.options.pov=stage.prefs.pov=view
          world.draw(1/60,f,0)
          gaps.push(gap(eq.impact.side))
        }
        if(JSON.stringify([f.ring.player,eq.center,eq.v,eq.eta])!==snapshot)
          throw Error('Rendering altered the exercise')
      }
      return {gaps,done:c.completed,dodges:c.defended,errors:c.errors}
    }
    for(const track of [null,slowCapture]){
      await p.goto('https://pulso.test/Pulso.html#qa')
      await p.waitForFunction(()=>window.storyTest&&window.pulso)
      const result=await p.evaluate(inspect,track)
      assert.ok(result.done&&result.dodges===4&&!result.errors)
      assert.equal(result.gaps.length,track?36:24)
      assert.ok(result.gaps.every(x=>Math.abs(x)<3.5),JSON.stringify(result.gaps))
      console.log(result.gaps.length,'apoyos ·',track?'15 Hz':'teclado','· distancia a la piel en mm del ring',
        Math.min(...result.gaps).toFixed(2),Math.max(...result.gaps).toFixed(2))
      if(!track)await p.goto('about:blank')
    }
  }finally{await chrome.close()}
}
