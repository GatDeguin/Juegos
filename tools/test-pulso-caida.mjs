import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
import {fallPose} from '../src/vision/caida.mjs'
// Exercise the shipping fight and tape reader with an isolated in-memory save.
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const {zs,dd,hd}=new Function('JuegosTV','story','matchMedia','localStorage',
  source.slice(source.indexOf('var Ge ='),source.indexOf('var Uh ='))+
  source.slice(source.indexOf('var cd = "pulso.boxing.v1"'),source.indexOf('var jo ='))+
  'return {zs,dd,hd}')(physics,{options:{southpaw:false}},()=>({matches:false}),{getItem(){return null},setItem(){}})
const rig=readFileSync(new URL('../src/ring-poses.js',import.meta.url),'utf8')
const classic=new Function(rig.slice(rig.indexOf('const clamp='),rig.indexOf("function extend("))+"\nreturn classic")()
function action(f,stand){
 if(stand||f.state!=='fight')return 0
 const p=f.player,e=f.enemy
 if(!['idle','guard'].includes(p.action)&&!(p.action==='dodge'&&f.open))return 0
 if(e.action==='wind'&&e.duration-e.t<=7)return f.move.dodge
 if(p.stamina<15)return 0
 if(f.open>10)return p.side===1?1025:1026
 if(e.action==='stun'&&f.stars>0&&p.stamina>=21)return 256
 if(e.action==='idle'&&e.duration-e.t>=18&&p.stamina>=75)return e.high?4:1
 return 0
}
const opts={mode:'campaign',fixedMove:-1,duel:1,southpaw:false,arm3d:1,impulse:1,esquina:1,respuesta:1,contacto:1,cuerpo:1,corner:true,rhythm:true}
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))

// Synthetic normalized pose, delivered only while the referee counts.
const guard=physics.packPose({head:[0,1.665,.01],chest:[0,1.48,-.055],hip:[0,.99,-.127],yaw:.21,arms:[-1,1].map(s=>({elbow:[.22*s,1.23,.09],fist:[.15*s,1.55,.2]}))},33)

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' != '+y)
function verify(a,stature=1){
  near(Math.hypot(...a.forward),1)
  near(Math.hypot(...a.up),1)
  near(a.up.reduce((v,x,i)=>v+x*a.forward[i],0),0)
  for(const i of [0,1]){
    const {hip,knee,ankle}=a.legs[i],{shoulder,elbow,fist}=a.arms[i]
    near(dist(hip,knee),.426*stature);near(dist(knee,ankle),.426*stature)
    near(dist(shoulder,elbow),.405);near(dist(elbow,fist),.444)
    assert.ok(knee[1]>.066&&ankle[1]>.12&&elbow[1]>.084&&fist[1]>.132)
    assert.ok(dist(fist,knee)>.22&&dist(fist,ankle)>.22)
  }
}

let frames=0,rises=0,tapes=0
function bout(rival,{stand=false,manual=false,press=()=>true,camera=false,legacy=false,southpaw=false}={}){
  const tape=new zs({...opts,rival,seed:175,southpaw,holdRise:!manual,...legacy?{}:{cuentaPropia:1}})
  const f=tape.f
  let prev,knee,glove,peak=0
  assert.equal(fallPose(f),null)
  for(let i=0;i<15000&&!tape.done;i++){
    const count=f.state==='count'
    const key=count&&!camera&&f.down==='player'&&press(f.timer)?128:action(f,stand)
    tape.tick(key,count&&camera?guard:null)
    if(f.state!=='count'){
      if(prev&&f.state==='fight'){
        assert.ok(prev.down<.004&&prev.blend<.04)
        assert.ok(knee&&glove)
        rises++
      }
      prev=null
      continue
    }
    const hero=f.down==='player',t=f[f.down].t
    const p=hero?classic(f,f.duel.pose,0,false):f.duel.pose
    const a=fallPose(f,hero,0,false,p)
    verify(a,hero?1:p.stature)
    if(t===0){
      knee=glove=false
      near(a.blend,0)
      const snapshot=JSON.stringify([p,f.player,f.enemy,f.duel.last,f.duel.homeHit])
      const first=fallPose(f,hero,0,false,p)
      const at=n=>fallPose({...f,[f.down]:{...f[f.down],t:n}},hero,0,false,p)
      const landing=at(a.impactFrame)
      near(landing.hip[1],.239)
      assert.ok(at(a.impactFrame+3).hip[1]>.26)
      near(at(16).hip[1]-2*at(15).hip[1]+at(14).hip[1],-9.81/3600)
      const quiet=fallPose({...f,[f.down]:{...f[f.down],t:34}},hero,0,true,p)
      near(quiet.hip[1],.239)
      assert.deepEqual(first,a)
      assert.equal(JSON.stringify([p,f.player,f.enemy,f.duel.last,f.duel.homeHit]),snapshot)
    }
    if(prev)peak=Math.max(peak,dist(a.eye,prev.eye))
    knee||=a.legs.some(l=>l.knee[1]<.09)
    glove||=a.arms.some(l=>l.support>.98&&l.fist[1]<.16)
    frames++
    prev=a
  }
  assert.ok(tape.done)
  const profile=hd()
  tape.commit(profile)
  assert.ok(dd(profile.replay))
  tapes++
  if(f.reason==='KO'||f.reason==='TKO'){
    const end=fallPose(f,f.down==='player')
    assert.equal(end.blend,1)
    assert.ok(end.chest[1]<.32)
  }
  return {result:[f.winner,f.reason,f.frame],peak}
}

// Each match uses normal actions. Exercise a final KO as well as the third
// knockdown that stops the live clock immediately, for all rival shapes.
const foes=Array.from({length:18},(_,r)=>bout(r))
assert.ok(foes.every(f=>f.peak<.16))
assert.ok(foes.some(f=>f.result[1]==='TKO'))
assert.ok(foes.some(f=>f.result[1]==='KO'))
const fresh=bout(4,{camera:true}),legacy=bout(4,{camera:true,legacy:true})
assert.deepEqual(fresh.result,foes[4].result)
assert.notDeepEqual(legacy.result,fresh.result)
for(const config of [{},{southpaw:true},{camera:true},
  {manual:true,press:t=>t%17===0},
  {manual:true,press:t=>[235,241,247,249,252,261,263,272,275,277].includes(t)}]){
  const trial=bout(4,{stand:true,...config})
  assert.ok(trial.peak<.34)
  assert.equal(trial.result[1],'TKO')
}
assert.ok(bout(4,{stand:true,manual:true,press:t=>t>=251&&t%2===1}).peak<.34)
console.log('Pulso · caídas, apoyos y recuperación', {frames,rises,tapes})
