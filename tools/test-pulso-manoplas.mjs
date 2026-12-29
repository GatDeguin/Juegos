// Run against the station's own 60 Hz Ring and the webcam landmark solver.
// Synthetic input only. Never open a video device or write a recording.
import assert from 'node:assert/strict'
import {Mitts} from '../src/vision/manoplas.mjs'
import {GymCircuit} from '../src/vision/gym-circuit.mjs'
import {run} from './test-pulso-webcam.mjs'

const keys=[1,2,4,8,513,514,516,520,1025,1026,1028,1032,4097,4098,8196,8200]
const rates=[15,20,30,60]
const aim=bits=>({bits,side:bits&5?-1:1,high:!(bits&12),technique:bits&~15})
function samples(g,hz,options){
  const kind=[0,512,1024,4096,8192].indexOf(g.technique)
  return run(kind,g.side,!g.high,hz,{rotation:.15,...options}).rows
}
function setup(southpaw=false,simple=false){
  const bag=new GymCircuit('pads',40,southpaw,simple)
  const f={bag,frame:0,opts:{arm3d:1,impulse:1,respuesta:1,contacto:1,southpaw},
    player:{},enemy:{},move:{id:0},events:[],stats:{thrown:0,landed:0},
    emit(){},end(){this.done=true}}
  const step=(key=0,sample)=>{f.frame++;bag.tick(f,key,sample)}
  return {f,bag,step,c:bag.circuit}
}

// Present each target independently, including additional techniques not
// featured in the three sets. A hit must reach the correct physical mitt.
function target(bits,hz=0,options={}){
  const {f,bag,step,c}=setup()
  const g=c.goal=aim(bits)
  c.equipment=new Mitts()
  c.equipment.step(0,g)
  const tag=JSON.stringify({bits,hz,...options})
  if(hz){
    for(const row of samples(g,hz,options))for(let i=0;i<60/hz;i++){
      step(0,row.frame)
      if(bag.impact&&bag.frame===bag.impact.frame+1)
        assert.equal(c.equipment.hands[g.side<0?0:1].repeated,hz<60,tag)
    }
  }else for(let i=0;i<40;i++)step(i===7?bits:0)
  assert.deepEqual(f.stats,{thrown:1,landed:1},tag)
  assert.equal(bag.last.correct,true,tag)
  assert.equal(bag.last.technique,g.technique,tag)
  assert.equal(bag.impact.mitt,g.side,tag)
  assert.equal(bag.impact.zone,g.high?'head':'body',tag)
  const offset=Math.hypot(...bag.impact.offset)
  assert.ok(offset<(hz?.052:.045),tag)
  return offset
}

// Run the actual order, requiring all transitions, rests and named changes
// of level and hand. Feed the same sample twice at 30 Hz, four at 15 Hz.
function circuit(southpaw,simple,hz){
  const {f,bag,step,c}=setup(southpaw,simple)
  for(let j=0;j<16&&!c.completed;j++){
    const g=c.goal
    if(!g){
      assert.equal(c.action,'g')
      const guard=hz?samples(aim(1),hz)[0].frame:null
      for(let i=0;i<13;i++)step(128,guard)
    }else if(!hz){
      while(bag.frame<Math.max(c.ready+18,c.due-5))step()
      step(g.bits)
      for(let i=0;i<18;i++)step()
    }else{
      const rows=samples(g,hz,{reach:.86})
      while(bag.frame<Math.max(c.ready+7,c.due-17))step(0,rows[0].frame)
      for(const row of rows)if(row.ms>=0&&row.ms<650)
        for(let i=0;i<60/hz;i++)step(0,row.frame)
    }
  }
  assert.deepEqual([f.done,c.completed,c.success,c.steps,c.errors,c.tempo,f.stats.thrown],
    [true,true,9,3,0,6,9],JSON.stringify({southpaw,simple,hz}))
}

function recoil(){
  const {f,c,step}=setup(),m=c.equipment
  const snapshot=m.shape(),before=JSON.stringify(snapshot)
  let deepest=0,compression=0
  for(let i=0;i<50;i++){
    step(i===3?1:0)
    const [caught,other]=m.hands
    assert.equal(other.compression,0)
    assert.equal(m.squeeze(1),0)
    assert.ok(Math.abs(caught.compression-.024*m.squeeze(-1))<1e-8)
    assert.ok(m.squeeze(-1)>=0&&m.squeeze(-1)<=1)
    if(caught.compression){
      assert.ok(f.ring.player.arms[0].fist[2]<caught.center[2]-.14)
      compression=Math.max(compression,caught.compression)
    }
    deepest=Math.max(deepest,caught.recoil[2])
  }
  assert.equal(JSON.stringify(snapshot),before)
  assert.ok(deepest>.06&&deepest<.12)
  assert.ok(compression>.015)
  assert.ok(Math.hypot(...m.hands[0].recoil)<.001)
  assert.equal(m.squeeze(-1),0)
  assert.equal(m.hands[1].ready,1)
  const second=m.hands[1].face
  const cross=m.press({side:-1,point:second,power:.75,zone:'head',speed:2},m.frame)
  assert.equal(cross.mitt,1)
  assert.ok(m.squeeze(-1)>0)
  assert.equal(m.squeeze(1),0)
}
// The low hook at 15 Hz can sweep past the printed circle between samples.
// Neither a frozen sample nor a drop to no input may retrigger or pin it.
function release(hz,side,timeout){
  const {f,step,bag,c}=setup(side>0)
  const g=c.goal=aim(side<0?516:520),hand=side<0?0:1
  const m=c.equipment=new Mitts()
  m.step(0,g)
  let last
  capture:for(const row of samples(g,hz))for(let i=0;i<60/hz;i++){
    step(0,row.frame)
    if(bag.impact){last=row.frame;break capture}
  }
  assert.ok(last)
  const swept=f.ring.hands[hand].touch.center
  const raw=f.ring.raw.arms[hand].fist.slice()
  const caught=f.ring.player.arms[hand].fist
  assert.ok(Math.hypot(...caught.map((x,i)=>x-swept[i]))<.036)
  for(let age=1;age<=24;age++){
    step(0,age<=timeout?last:null)
    const sensed=f.ring.raw.arms[hand].fist
    if(age<=timeout)assert.deepEqual(sensed,raw)
    if(age>3)assert.equal(m.hands[hand].repeated,false)
    if(age>timeout||age>=6)assert.deepEqual(f.ring.player.arms[hand].fist,sensed)
  }
  assert.equal(m.squeeze(side),0)
  assert.deepEqual(f.stats,{thrown:1,landed:1})
}
// Do not "help" a miss by moving the opposite mitt, substituting
// the requested hand or relabelling a different trajectory.
for(const [bits,why] of [[2,'hand'],[4,'miss'],[513,'shape']]){
  const {step,c}=setup()
  for(let i=0;i<36;i++)step(i===7?bits:0)
  assert.equal(c.info,why)
  assert.equal(c.success,0)
  assert.equal(c.index,0)
}
recoil()
for(const hz of rates)for(const side of [-1,1])for(const ticks of [0,5,Infinity])release(hz,side,ticks)
const keyboard=keys.map(key=>target(key))
const webcam=[]
for(const hz of rates)for(const distance of [1.8,1.95,2.55,3.5,4.5])
  for(const reach of [.86,1])for(const key of keys)webcam.push(target(key,hz,{distance,reach}))
for(const hz of [0,...rates])for(const southpaw of [false,true])
  for(const simple of [false,true])circuit(southpaw,simple,hz)
console.log('Manoplas OK', {keyboard:keyboard.length,synthetic:webcam.length,circuits:20,
  maxOffsetMm:[keyboard,webcam].map(a=>Math.round(1000*Math.max(...a)))})
