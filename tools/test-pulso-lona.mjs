import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3,Euler,Quaternion} from 'three'
import * as physics from '../src/vision/ring.mjs'
import {fallPose} from '../src/vision/caida.mjs'
import {standingGuard} from '../src/vision/standing-guard.mjs'
import {blendPose} from '../src/vision/impact-replay.mjs'

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url))
const source=read('base/pu.js').toString()
const Fight=new Function('JuegosTV',source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+'return Yr')(physics)
const rig=read('ring-poses.js').toString()
const {classic,afterRise}=new Function('standingGuard','blendPose',
  rig.slice(rig.indexOf('const clamp='),rig.indexOf('function giveSpace('))+'return {classic,afterRise}')(standingGuard,blendPose)
function bout(rival,southpaw=false){
  const f=new Fight({rival,southpaw,mode:'arcade',seconds:60,rounds:1,seed:724,duel:1,esquina:1,
    respuesta:1,arm3d:1,impulse:1,cuerpo:1,contacto:1,distancia:1,amarre:1,cartel:1,cuentaPropia:1})
  f.resume()
  return f
}
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const mm=x=>Math.round(1e3*x)
const bytes=read('props/ring.bin')
const {joints}=JSON.parse(bytes.subarray(4,4+bytes.readUInt32LE()))
const joint=key=>new Vector3(...joints[key]).multiplyScalar(.159)
const offset=joint('neck').sub(joint('l-shoulder'))
offset.x=0
const bind=joint('neck').distanceTo(joint('face'))
const world=p=>new Vector3(...physics.ringWorld(p))

// The face bone starts at the base of the neck, not the torso centre.
// Lean Vega's head independently of his ribcage, across both shoulders.
let holds=0,downs=0,planted=0,seam=0,maxNeck=0,maxTilt=0
for(let id=0;id<18;id++)for(const southpaw of [true,false])for(const side of [-1,1]){
  const f=bout(id,southpaw),c=f.duel.clinch
  Object.assign(c,{side,phase:'hold',age:19,duration:57})
  for(const delta of [[0,.21,.05],[.08,.21,.05],[-.08,.21,.05],[.08,.26,-.04],[-.08,.16,.14]]){
    const home=classic(f,f.duel.pose,0,false)
    home.chest[0]=side*.045
    home.head=home.chest.map((x,i)=>x+delta[i])
    const {foe,player}=c.pose(home,f.duel.pose)
    const chest=world(foe.chest),hip=world(foe.hip)
    const lean=Math.min(.48,Math.max(-.48,(hip.x-chest.x)*1.3))
    const q=new Quaternion().setFromEuler(new Euler(.056+(foe.fold||0),foe.yaw,lean,'YXZ'))
    const axis=world(foe.head).sub(chest).applyQuaternion(q.invert()).sub(offset)
    const length=axis.length(),angle=axis.angleTo(new Vector3(0,1,0))*180/Math.PI
    assert.ok(length>.144&&length<=bind&&angle<42)
    assert.ok(dist(player.head,foe.head)>=.242-1e-9)
    maxNeck=Math.max(maxNeck,length)
    maxTilt=Math.max(maxTilt,angle)
    holds++
  }
}

for(let id=0;id<18;id++){
  const paths=new Set()
  for(const key of [1,2,4,8,513,514,1025,1026]){
    const f=bout(id,key%2===0)
    f.enemy.hp=1
    f.open=33
    for(let j=0;j<47&&f.state!=='count';j++)f.step(j===9?key:0)
    assert.equal(f.state,'count')
    const p=f.duel.pose,link=.426*p.stature
    const sample=(t,stop=false)=>fallPose({...f,enemy:{...f.enemy,t:Math.floor(t),drops:stop?3:1},
      rise:stop?0:Math.floor(t)/150},false,t%1)
    paths.add(sample(18).chest.map(mm).join(','))
    const rest=sample(54,true),recovery=sample(92,true)
    assert.ok(dist(rest.eye,recovery.eye)>.01)
    assert.ok(rest.head[1]>.15&&rest.head[1]<.235)
    assert.ok(rest.chest[1]>.217&&rest.chest[1]<.31)
    assert.deepEqual(rest,sample(54,true))
    let prior,loaded=0
    for(let t=0;t<150;t+=.5){
      const a=sample(t)
      for(let i=0;i<2;i++){
        const {hip,knee,ankle}=a.legs[i],{shoulder,elbow,fist}=a.arms[i]
        assert.ok(Math.abs(dist(hip,knee)-link)+Math.abs(dist(knee,ankle)-link)<1e-6)
        assert.ok(Math.abs(dist(shoulder,elbow)-.405)+Math.abs(dist(elbow,fist)-.444)<1e-6)
        assert.ok(knee[1]>.066&&ankle[1]>.12&&elbow[1]>.084&&fist[1]>.132)
        if(prior&&knee[1]<.06701&&prior.legs[i].knee[1]<.06701){
          assert.ok(dist(prior.legs[i].knee,knee)<.001)
          loaded++
        }
      }
      prior=a
    }
    assert.ok(loaded>4)
    planted+=loaded
    const target=standingGuard(f,p)
    const cross={...p,yaw:p.yaw+.61}
    const before=afterRise({...f,rise:149/150},cross,0)
    for(let i=0;i<2;i++){
      const foot=target.steps[i]
      const goal=[1.58*foot.x,.121,1.46-1.58*foot.z]
      seam=Math.max(seam,dist(prior.legs[i].ankle,goal))
    }
    f.resume()
    assert.deepEqual(f.duel.afterRise.pose,target)
    const after=afterRise(f,f.duel.pose,0)
    assert.ok(Math.abs(before.yaw-after.yaw)<1e-6)
    downs++
  }
  assert.ok(paths.size>=4)
}
assert.ok(seam<.004)
console.log('Pulso · amarre y lona',{holds,neck:mm(maxNeck),tilt:Math.ceil(maxTilt),downs,planted,seam:mm(seam)})
