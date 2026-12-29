// Camera reach at the actual bell. No forced opening, guard, timed bonus
// or frozen rival. Reuse the same landmark samples in bag and arcade.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Boxing} from '../src/vision/boxing.mjs'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'
import * as physics from '../src/vision/ring.mjs'
import {clip,run} from './test-pulso-webcam.mjs'

const src=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const Fight=new Function('JuegosTV',src.slice(src.indexOf('var Ge ='),src.indexOf('var Uh ='))+
  'return Yr')({...physics,HeavyBag})
const opts={seconds:60,rounds:2,difficulty:1,arm3d:1,impulse:1,respuesta:1,contacto:1,cuerpo:1,esquina:1}
const seeds=[724,812,45678]
const delays=[0,36,72,108]
function battle(frames,modern,rival,delay){
  const f=new Fight({...opts,rival,seed:seeds[rival],mode:'arcade',duel:1,...(modern?{distancia:1}:{})})
  for(let n=0;n<90;n++)f.step(0,frames[0])
  assert.equal(f.state,'fight')
  assert.equal(f.enemy.duration,45)
  for(let n=0;n<delay;n++)f.step(0,frames[0])
  const hits=[]
  for(const frame of frames)for(let n=0;n<2;n++){
    const before=f.stats.thrown,clean=f.stats.landed
    f.step(0,frame)
    if(before===f.stats.thrown)continue
    const h=f.ring.notice
    hits.push({side:h.side,blocked:!!h.blocked,miss:!!h.miss,
      clean:f.stats.landed>clean})
  }
  return hits
}
function bag(frames){
  const f=new Fight({...opts,rival:0,seed:724,mode:'bag',bagMass:40})
  for(const frame of frames)for(let n=0;n<2;n++)f.step(0,frame)
  return f.stats.landed
}
function sequence(seq,{side,reach,kind}){
  const b=new Boxing(),frames=[],hz=30,interval=700
  const takes=seq.map((low,i)=>clip(kind,i%2?-side:side,!!low,{reach,rotation:.15}))
  for(let n=-Math.round(.75*hz);n<seq.length*interval*hz/1000;n++){
    const t=n*1000/hz,j=Math.max(0,Math.floor(t/interval))
    const row=takes[j](t-j*interval)
    row.time=t+1000
    b.ingest(row,16/9)
    const frame=b.snapshot(row.time)
    if(frame)frames.push(frame)
  }
  return frames
}

const fresh=()=>({attempts:0,clean:0,blocked:0,air:0,none:0})
function tally(t,h){
  t.attempts++
  if(!h)t.none++
  else if(h.clean)t.clean++
  else if(h.blocked)t.blocked++
  else if(h.miss)t.air++
  else assert.fail('Unclassified '+JSON.stringify(h))
}

function matrix(){
  const previous=fresh(),live=fresh()
  const levels=new Map(),techniques=new Map()
  let bagHits=0
  for(const reach of [.75,.85,.95,1])for(const side of [-1,1]){
    for(const kind of [0,1,2,3,4])for(const low of kind<3?[false,true]:[kind===4]){
      const {rows}=run(kind,side,low,30,{reach,rotation:.15})
      const frames=rows.map(r=>r.frame),gymHits=bag(frames)
      const key=kind+(low?'B':'A')
      if(!techniques.has(key))techniques.set(key,fresh())
      if(!levels.has(reach))levels.set(reach,fresh())
      for(const delay of delays)for(const rival of [0,1,2]){
        const a=battle(frames,false,rival,delay),b=battle(frames,true,rival,delay)
        assert.ok(a.length<=1&&b.length<=1,'Double scoring on '+key)
        bagHits+=gymHits
        tally(previous,a[0]);tally(live,b[0])
        tally(levels.get(reach),b[0]);tally(techniques.get(key),b[0])
      }
    }
  }
  assert.ok(live.clean>previous.clean,'Short reaches should improve')
  assert.ok(live.air+live.none<previous.air+previous.none,'Measured gestures should register')
  for(const [reach,t] of levels){
    if(reach>=.85)assert.ok(t.air+t.none<t.attempts*.05,'Reach '+reach)
  }
  for(const [key,t] of techniques){
    assert.ok(t.clean>0&&t.blocked>0,'Neither automatic damage nor total guard '+key)
  }
  console.log('Bolsa',bagHits,'de',live.attempts,'· combate anterior',previous,'· actual',live)
}

function combinations(){
  const totals={}
  for(const seq of [[0,0],[0,1],[1,0],[1,1]]){
    const previous=fresh(),live=fresh()
    const stats=totals[seq.join('')]={previous,live,firstBlocked:0,nextClean:0,bothBlocked:0}
    for(const side of [-1,1])for(const reach of [.75,.85,.95])for(const kind of [0,1]){
      const frames=sequence(seq,{side,reach,kind})
      for(const delay of delays)for(const rival of [0,1,2]){
        const a=battle(frames,false,rival,delay),b=battle(frames,true,rival,delay)
        for(const hits of [a,b]){
          assert.ok(hits.length<=2)
          if(hits.length===2)assert.deepEqual(hits.map(h=>h.side),[side,-side])
        }
        for(const arm of [side,-side]){
          tally(previous,a.find(h=>h.side===arm))
          tally(live,b.find(h=>h.side===arm))
        }
        if(b[0]?.side===side&&b[0].blocked){
          stats.firstBlocked++
          if(b[1]?.clean)stats.nextClean++
          if(b[1]?.blocked)stats.bothBlocked++
        }
      }
    }
  }
  // 0 = head, 1 = body. Compare identical first strikes against
  // identical opponents before diverging on the second gesture.
  for(const [pair,t] of Object.entries(totals)){
    assert.ok(t.live.clean>t.previous.clean&&t.live.air<t.previous.air,pair)
    assert.ok(t.nextClean>0&&t.bothBlocked>0,'Counter window '+pair)
    console.log(pair,'· segundo limpio después de bloqueo',t.nextClean,'de',t.firstBlocked)
  }
  const high=totals['00'],switchLow=totals['01']
  assert.equal(high.firstBlocked,switchLow.firstBlocked)
  assert.ok(switchLow.nextClean>high.nextClean,'Switching to the body should help')
}

function proportions(){
  const counts={}
  for(const armScale of [.85,1,1.15]){
    const total=counts[armScale]=fresh()
    for(const distance of [1.95,2.55,3.5])for(const reach of [.75,.85,.95])for(const side of [-1,1]){
      const frames=run(0,side,false,30,{distance,armScale,reach}).rows.map(r=>r.frame)
      for(const delay of delays)for(const rival of [0,1,2]){
        const strikes=battle(frames,true,rival,delay)
        assert.ok(strikes.length<=1)
        tally(total,strikes[0])
      }
    }
  }
  for(const t of Object.values(counts)){
    assert.ok(Math.abs(t.clean-counts[1].clean)<t.attempts*.04)
    assert.ok(t.air+t.none<t.attempts*.05)
  }
  console.log('Tres longitudes de brazo y tres encuadres ·',counts[1].attempts,'intentos por talla')
}

function hookHeight(){
  for(const side of [-1,1])for(const hz of [15,20,30,60]){
    for(const distance of [1.8,1.95,2.55,3.5,4.5]){
      const {results}=run(1,side,true,hz,{distance,reach:.86})
      assert.deepEqual(results.map(h=>[h.technique,h.high,h.side]),[[512,false,side]])
    }
  }
}
matrix()
combinations()
proportions()
hookHeight()
