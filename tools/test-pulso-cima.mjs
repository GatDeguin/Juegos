// Pulso · recta final. Real campaign clock, no synthetic HP, motion from
// the same projected landmark samples used in the regular webcam suite.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as ring from '../src/vision/ring.mjs'
import {solveArm,shoulderAt} from '../src/vision/arm.mjs'
import {cartel} from '../src/vision/cartel.mjs'
import {fallPose} from '../src/vision/caida.mjs'
import {run} from './test-pulso-webcam.mjs'
const src=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
let save
const {Yr,zs,qt,ui,hd,dd,puPunch}=new Function('JuegosTV','matchMedia','localStorage',
  src.slice(src.indexOf('var Ge ='),src.indexOf('var Uh ='))+
  src.slice(src.indexOf('var cd = "pulso.boxing.v1"'),src.indexOf('var jo ='))+
  'return {Yr,zs,qt,ui,hd,dd,puPunch}')({...ring,cartel},()=>({matches:false}),{getItem:()=>save,setItem:(k,v)=>save=v})
// Use the actual options constructor up to the point before the renderer
// takes over. Replays load their own options, never this function.
const start=new Function('JuegosTV','Y','story','ui',
  src.slice(src.indexOf('function ji(i, e ='),src.indexOf('leaveReel();impactReel.reset()'))+
  'return s} return ji')
const ids=[13,14,15,16,17]
function options(rival,difficulty=1,seed=1029,mode='campaign'){
  const y={difficulty,rounds:3,seconds:60,assist:true,cleared:rival,wins:rival}
  return start({cartel},y,{options:{southpaw:false}},ui)(mode,rival,-1,seed)
}
function monotone(values,sign=1){
  for(let n=1;n<values.length;n++)assert.ok(sign*(values[n]-values[n-1])>0,JSON.stringify(values))
}
for(let i=0;i<13;i++){
  assert.equal(options(i).cima,undefined)
  assert.equal(options(i).cerco,undefined)
  assert.equal(options(i).cadencia,undefined)
}
for(const i of ids){
  for(const mode of ['practice','arcade','trial']){
    const f=new Yr(options(i,1,1029,mode))
    assert.equal(f.opts.cima,undefined)
    assert.equal(f.opts.cerco,undefined)
    assert.equal(f.opts.cadencia,undefined)
    assert.equal(f.duel.card,cartel[i])
  }
  assert.equal(options(i).cima,1)
  assert.equal(options(i).cerco,1)
  assert.equal(options(i).cadencia,1)
  const card=cartel[i].campaign
  assert.ok(card.bio.every(s=>s.length>40)&&card.bio[0]!==card.bio[1])
  const profile=new Function('JuegosTV','qt','Y','CHAPTERS','knowsRival','cornerText',
    src.slice(src.indexOf('const rivalCityEn='),src.indexOf('  function w_()'))+'return rivalProfile')
  for(const lang of [0,1]){
    const scene={lines:[{who:'Inés',es:'Consejo',en:'Advice'}]}
    const view=profile({cartel},qt,{lang},Array(18).fill(scene),()=>true,(a,b)=>lang?b:a)
    const rendered=view(i,true)
    for(const text of [card.bio[lang],card.country[lang],card.height+' cm',card.kg+' kg',lang?'Advice':'Consejo'])assert.ok(rendered.includes(text),text)
    assert.ok(view(i).includes(cartel[i].height+' cm'))
  }
}
for(const field of ['height','kg','build','stature','force','pace','hp'])
  monotone(ids.map(id=>cartel[id].campaign[field]))
for(const key of ['hip','chest','head'])monotone(ids.map(id=>new Yr(options(id)).duel.pose[key][1]))
// The old simulations were measured before the new profiles were introduced.
const old=[
  [1851,0,81,37,219,4193917406,4,3,11,0,3],[1549,0,54,66,219,2380446013,7,0,10,0,3],
  [2095,0,19,94,219,1651525563,9,3,12,0,3],[1977,0,32,93,219,3318132941,8,3,11,0,3],
  [1852,0,63,75,219,1695920563,8,2,10,0,3]]
for(const i of ids){
  const o=options(i)
  delete o.cima
  delete o.cerco
  delete o.cadencia
  const f=new Yr({...o,seconds:45,rounds:1})
  for(let t=0;t<3600&&f.state!=='end';t++){
    const k=f.state==='count'?1:t%68===22?1:t%56===3?4:t%121===3?16384:t%137>92?128:0
    f.step(k)
  }
  assert.deepEqual([f.frame,f.player.hp,f.enemy.hp,f.player.points,f.enemy.points,f.rng,
    f.stats.landed,f.stats.blocks,f.stats.received,f.enemy.drops,f.player.drops],old[i-13])
}
// Time each wind through the actual impact, including sweep contacts before
// full extension. Only this isolation grid selects a particular move.
const stationary=ring.packPose({head:[0,1.68,0],chest:[0,1.47,0],hip:[0,1,-.04],arms:[null,null],yaw:0},34)
function timed(i,d,camera,move){
  const f=new Yr(options(i,d,1519)),pose=camera?stationary:null
  while(f.frame<108)f.step(0,pose)
  f.move=move;f.warning()
  const start=f.frame
  while(f.frame-start<125){
    f.step(0,pose)
    const e=f.events.find(e=>e.kind==='hurt')
    if(e)return {ticks:f.frame-start,damage:e.value,flight:f.enemy.flight,force:e.blow.force}
  }
  assert.fail('Missing contact '+i)
}
for(const d of [0,1,2])for(const camera of [false,true])for(const move of ui){
  const group=ids.map(i=>timed(i,d,camera,move))
  monotone(group.map(r=>r.flight),-1)
  if(!camera||move.id===0){
    monotone(group.map(r=>r.damage))
    monotone(group.map(r=>r.force))
  }
  assert.ok(group.every(r=>r.ticks>=[42,33,25][d]))
  if(d===1&&move.id===0){
    monotone(group.map(r=>r.ticks),-1)
    console.log(camera?'3D':'Teclado',group.map(r=>[Math.round(r.ticks*1000/60),r.damage]))
  }
}
function replay(session){
  const profile=hd()
  const before=profile.cleared
  session.commit(profile)
  assert.equal(profile.cleared,session.f.winner==='player'?Math.max(before,session.f.opts.rival+1):before)
  const recording=hd().replay
  assert.equal(recording.opts.cima,1)
  assert.equal(recording.opts.cadencia,session.f.opts.cadencia)
  assert.ok(dd(recording))
}
const poses=[-1,1,1].map((side,j)=>run(0,side,j!==1,30,{reach:.91,rotation:.15}).rows.filter(r=>r.ms>=0).map(r=>r.frame))
const neutral=poses[0][0]
// Exercise each physical hand through the real key mapping and the same
// two-link poses as the tracking pipeline. A moving target can intercept
// a high swing with its forearm, so classify motion and contact separately.
for(const i of ids)for(const southpaw of [false,true])for(let n=1;n<=10;n++){
  for(const body of n<=6?[true,false]:[false]){
    const f=new Yr({...options(i),southpaw}),key=puPunch(n,body,southpaw)
    while(f.frame<96)f.step(0)
    f.step(key)
    assert.equal(f.player.side,(n%2?-1:1)*(southpaw?-1:1))
    assert.equal(f.player.technique,[0,512,1024,4096,8192][(n-1)>>1])
    assert.equal(f.player.high,n<=8&&!body)
    for(let t=0;t<21;t++)f.step(key)
    assert.equal(f.stats.thrown,1)
  }
}
for(const side of [-1,1])for(let type=0;type<5;type++){
  for(const low of type<3?[true,false]:[type===4]){
    const trace=run(type,side,low,30).rows.filter(r=>r.ms>=0)
    for(const i of ids){
      const f=new Yr(options(i))
      while(f.frame<96)f.step(0,trace[0].frame)
      const swings=[]
      for(const {frame} of trace)for(let t=0;t<2;t++){
        f.step(0,frame)
        if(f.events.some(e=>e.kind==='swing'&&e.who==='player'))swings.push([f.player.side,f.player.technique])
      }
      assert.deepEqual(swings,[[side,[0,512,1024,4096,8192][type]]])
    }
  }
}

function guard(side=0,height=1.68,width=.137,z=.178){
  const body=ring.unpackPose(neutral)
  body.arms=body.arms.map((arm,i)=>{
    const dir=i===0?-1:1
    if(side&&dir!==side)return null
    return solveArm(shoulderAt(body,dir),[width*dir,height,z],arm.elbow,dir)
  })
  return ring.packPose(body,34)
}
for(const i of ids)for(const d of [0,1,2])for(const move of ui){
  for(const side of [move.side,-move.side,0]){
    const f=new Yr(options(i,d)),pose=guard(side,1.74,.137,.228)
    while(f.frame<108)f.step(0,pose)
    f.move=move;f.warning()
    while(f.frame<224&&!f.stats.blocks&&!f.stats.received)f.step(0,pose)
    const cover=side!==-move.side
    assert.equal(f.stats.blocks,Number(cover))
    assert.equal(f.stats.received,Number(!cover))
    if(cover)assert.equal(f.duel.homeHit.guardArm,Number(move.side===1))
    assert.equal(f.stats.thrown,0)
  }
}

// Authentic opening combinations. Guard after 18 ticks, with no attack.
// Even the last, deliberately late hand must preserve the warning floor.
for(const i of ids)for(const d of [0,1,2]){
  const f=new Yr(options(i,d)),moves=[],hits=[]
  assert.equal(f.enemy.maxHp,cartel[i].campaign.hp)
  let shown=0
  while(f.frame<700&&hits.length<f.duel.title.chains[0].length){
    f.step(f.enemy.action==='wind'&&f.frame-shown>=18?128:0)
    for(const ev of f.events){
      if(ev.kind==='warn'){shown=f.frame;moves.push(f.move.id)}
      if(ev.kind==='block'){
        hits.push(f.frame)
        assert.ok(f.frame-shown>=[42,33,25][d])
      }
    }
  }
  assert.deepEqual(moves,f.duel.title.chains[0])
  assert.equal(hits.length,moves.length)
  assert.equal(f.player.hp,100)
  if(i===17)assert.ok(hits[2]-hits[1]>hits[1]-hits[0])
}

// Single early low straight, then no change to the high shell for three
// rounds. Old tapes must replay the nine-point win. New bouts should
// reward a player who reads the body attack and actually closes the gap.
const shell=guard()
let defended=0
for(const i of ids)for(const d of [0,1,2]){
  for(const active of [false,true]){
    const opts=options(i,d)
    if(!active){delete opts.cerco;delete opts.cadencia}
    const session=new zs(opts),f=session.f
    const straight=poses[i===15?0:2]
    while(!session.done&&f.frame<15000){
      const tick=f.frame-96
      session.tick(0,tick<0?neutral:straight[Math.floor(tick/2)]||shell)
    }
    assert.ok(session.done)
    assert.equal(f.stats.thrown,1)
    assert.equal(f.player.points,9)
    assert.equal(f.winner,active?'enemy':'player')
    if(!active)assert.equal(f.stats.received,0)
    replay(session)
  }
  for(const repeat of d===2?[false,true]:[false])for(const defense of ['lower','occluded','reacquired']){
    const f=new Yr(options(i,d,repeat?217:1029))
    let start=0,shown=0,finished=false,gap=false
    let hp=100,points=0,theirs=0
    while(f.frame<1800&&!finished){
      let sample=repeat?neutral:shell
      if(repeat&&!start&&f.state==='fight'){
        const tick=f.frame-90
        sample=poses[Math.floor(tick/60)%2?0:2][Math.floor(tick%60/2)]
      }
      if(start&&defense==='lower'){
        // React in 250 ms. Move from brow to sternum over 150 ms.
        const k=Math.min(1,Math.max(0,(f.frame-shown-15)/9))
        sample=guard(0,1.68-.26*k,.137-.057*k,.178+.069*k)
      }else if(start&&defense==='occluded'&&f.ring.shot?.inside&&!gap){
        sample=guard(-1);gap=true
      }else if(start&&defense==='reacquired'&&f.frame-start===9){
        sample=shell.slice();sample[0]=0;gap=true
      }
      f.step(0,sample)
      if(!start&&f.ring?.inside&&(!repeat||f.ring.inside.series)){
        start=f.frame
        hp=f.player.hp;points=f.player.points;theirs=f.enemy.points
        assert.equal(f.move.high,false)
        if(repeat)assert.ok(f.duel.series.run>=2)
        else assert.ok(f.stats.blocks>=4-d)
      }
      for(const e of f.events){
        if(e.kind==='warn')shown=f.frame
        if(start&&e.who==='enemy'&&e.kind==='swing')finished=true
      }
    }
    assert.ok(finished)
    assert.ok(f.frame-shown>=[42,33,25][d])
    assert.equal(f.player.hp,hp)
    if(!repeat)assert.equal(f.stats.thrown,0)
    if(defense==='lower'){
      assert.ok(f.events.some(e=>e.kind==='block'))
      defended++
    }else{
      assert.ok(gap)
      assert.equal(f.player.points,points)
      assert.equal(f.enemy.points,theirs)
      if(repeat)assert.equal(f.duel.series,null)
      if(defense==='reacquired')assert.equal(f.ring.shot.inside,false)
    }
  }
}
console.log('Pulso · guardia', {staticBouts:30,defended,occlusions:40})
// The old, fully automatic one-straight-per-second script won every bout.
// Retain those precise clocks on tapes recorded before the cadence read.
const oldPressure=[[2618,2498,2798],[2078,2198,2438],[2916,2678,3516],[2496,2616,2916],[2993,3355,3233]]
const motions=[0,1,2].map(kind=>[-1,1].map(side=>[false,true].map(low=>
  run(kind,side,low,30,{reach:.91,rotation:.15}).rows.filter(r=>r.ms>=0).map(r=>r.frame))))
const styles=['oldLow','oldHigh','low','high','cam','varied']
const results=Object.fromEntries(styles.map(name=>[name,[0,0,0]]))
let bouts=0,falls=0,camWins=0
const dist=(a,b)=>Math.hypot(...a.map((x,j)=>x-b[j]))
function bout(i,d,style,seed=217){
  const spatial=styles.includes(style)
  const opts=options(i,d,spatial?seed:1029)
  if(style.startsWith('old'))delete opts.cadencia
  const session=new zs(opts),f=session.f
  let press=0,hand=1,pose=null,at=-1,slip=false,counter=false,react=-1
  const history=[]
  let take,run=0,previous=null,guards=0
  let min=1e9
  while(!session.done&&f.frame<20000){
    let key=0
    if(spatial){
      if(f.state==='fight'&&press===0&&f.player.stamina>=15){
        let low=style==='oldLow'||style==='low'||style==='cam'&&!hand,kind=0
        if(style==='varied'){
          // Read the visible glove on this side with 250 ms of latency.
          // Change the arc on repeated openings instead of mashing low.
          low=history.length<=15||history.at(-15)[hand]>1.52
          kind=run
          run=low===previous?(run+1)%3:0
          previous=low
        }
        take=motions[kind][hand][Number(low)]
        press=1
      }
      if(f.state!=='fight'){press=run=history.length=0}
      pose=press?take[Math.floor((press-1)/2)]:neutral
      if(press&&++press>2*take.length){press=0;hand=1-hand}
    }else if(f.state==='count'&&f.down==='player')key=128
    else if(f.state==='fight'){
      if(f.enemy.action==='wind'&&f.frame-at>=18){
        if(style==='guard')key=128
        else if(style==='slip'&&!slip&&f.enemy.duration-f.enemy.t<=16){key=f.move.dodge;slip=true}
      }
      if(f.open&&!counter&&f.frame-react>=(style==='guard'?10:9)){
        key=style==='guard'?1:f.stars>=2?256:(f.stats.counters%2?4:1)
        counter=true
      }
    }
    session.tick(key,pose)
    if(style==='varied'){
      history.push(f.duel.pose.arms.map(a=>a.fist[1]))
      if(history.length>16)history.shift()
    }
    for(const e of f.events){
      if(e.kind==='parry')guards++
      if(e.kind==='warn'){at=f.frame;slip=false}
      if(['dodge','block','hurt'].includes(e.kind)){
        min=Math.min(min,f.frame-at)
        react=f.frame;counter=false
      }
    }
    if(style==='slip'&&f.state==='count'&&f.down==='enemy'&&f.timer%4===0){
      const body=fallPose(f,false),stature=f.duel.card.stature
      const reach=1+.8*(stature-1)
      for(const {hip,knee,ankle} of body.legs){
        assert.ok(Math.abs(dist(hip,knee)-.426*stature)<1e-6)
        assert.ok(Math.abs(dist(knee,ankle)-.426*stature)<1e-6)
        assert.ok(knee[1]>.066&&ankle[1]>.12)
      }
      for(const {shoulder,elbow,fist} of body.arms){
        assert.ok(Math.abs(dist(shoulder,elbow)-.405*reach)<1e-6)
        assert.ok(Math.abs(dist(elbow,fist)-.444*reach)<1e-6)
        assert.ok(elbow[1]>.084&&fist[1]>.132)
      }
      falls++
    }
  }
  assert.ok(session.done)
  assert.ok(min>=[42,33,25][d],i+' early contact '+min)
  if(seed===217){
    if(style==='oldLow')assert.equal(f.frame,oldPressure[i-13][d])
    if(style==='cam'&&i===17&&d)assert.ok(f.enemy.drops>0)
    else if(style==='low'||style==='high'){
      assert.ok(guards>1&&f.stats.landed>0)
      if(d===2||i===17)assert.equal(f.winner,'enemy')
    }else if(style!=='oldHigh')assert.equal(f.winner,style==='idle'?'enemy':'player',i+' '+d+' '+style)
    if(spatial||style==='guard')replay(session)
  }
  if(spatial&&f.winner==='player'){results[style][d]++;camWins++}
  bouts++
}
for(const i of ids)for(const d of [0,1,2]){
  for(const t of ['idle','slip',...styles])bout(i,d,t)
  if(!d)bout(i,d,'guard')
}
if(process.argv.includes('--balance')){
  for(const seed of [1029,73,81,88,1501,981,2026,721,42])
    for(const i of ids)for(const d of [0,1,2])for(const t of styles)bout(i,d,t,seed)
}
for(const t of ['low','high']){
  if(process.argv.includes('--balance'))monotone(results[t],-1)
  assert.ok(results[t][2]<results[t][0])
  assert.ok(results[t][2]<results[t==='low'?'oldLow':'oldHigh'][2])
  assert.ok(results[t][2]<results.varied[2])
}
assert.ok(results.varied[2]>=.8*results.oldLow[2])
console.log('Pulso · recta final', {bouts,falls,camWins,results})

// A fast one-two alternating between head and body. A pair forecast
// requires six observed contacts. Swap the level on
// the seventh punch to break the read, keeping reach and tempo identical.
const quick=[-1,1].map(side=>[false,true].map(low=>run(0,side,low,30,
  {reach:1,speed:1.22,rotation:.15}).rows.filter(r=>r.ms>=0).slice(0,20).map(r=>r.frame)))
function pairs(i,d,seed,hand,upper,breakPattern){
  const session=new zs(options(i,d,seed)),f=session.f
  let shot=0,sequence=0,take,recognized=false,contacts=0
  while(!session.done&&f.frame<16000){
    if(f.state!=='fight')shot=0
    else if(!shot&&f.player.stamina>=15){
      const change=breakPattern&&++sequence%7===0
      take=quick[hand][Number((hand!==upper)!==change)]
      shot=1
    }
    const pose=shot?take[Math.floor((shot-1)/2)]:neutral
    if(shot&&++shot>2*take.length){shot=0;hand=1-hand}
    session.tick(0,pose)
    if(f.events.some(e=>['land','counter','parry'].includes(e.kind)))contacts++
    const seen=f.duel.series
    if(seen?.links>=6){
      assert.ok(i>=16&&d===2)
      assert.ok(contacts>=6&&seen.frame+f.duel.delay<=f.frame)
      recognized=true
    }
  }
  assert.ok(session.done)
  if(seed===217&&upper===1)replay(session)
  return {won:Number(f.winner==='player'),recognized}
}
for(const i of ids)for(const d of [0,1,2])if(i<16||d!==2)
  assert.equal(pairs(i,d,217,0,1,false).recognized,false)
const seeds=process.argv.includes('--balance')?
  [1029,73,81,217,88,1501,981,2026,721,42,8892,937,111,999,2043,736,5273,173,2911,7]:[217]
for(const i of [16,17]){
  let pattern=0,changed=0,seen=0
  for(const hand of [0,1])for(const upper of [0,1])for(const seed of seeds){
    const a=pairs(i,2,seed,hand,upper,false),b=pairs(i,2,seed,hand,upper,true)
    pattern+=a.won;changed+=b.won;seen+=Number(a.recognized)
  }
  assert.ok(seen>0)
  if(seeds.length>1)assert.ok(changed>pattern&&pattern<4*seeds.length)
  console.log('Pulso · pares', {i,gamesPerPattern:4*seeds.length,pattern,changed,seen})
}
