// Simulated two-link limbs, perspective projected into the live webcam landmark contract.
// No recording, camera or remote assets are needed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {Boxing} from '../src/vision/boxing.mjs'
import * as physics from '../src/vision/ring.mjs'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'
import {shoulderAt} from '../src/vision/arm.mjs'

const {packPose,unpackPose}=physics
const norm=v=>Math.hypot(...v)
const sub=(a,b)=>a.map((x,i)=>x-b[i])
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const add=(a,b,t=1)=>a.map((x,i)=>x+b[i]*t)
const unit=v=>v.map(x=>x/norm(v))
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

export function clip(kind,side,low,{aspect=16/9,distance=2.55,rotation=.24,speed=1,offset=0,armScale=1,cross=null,reach=1,cover=null}={}){
  const guard=[.146,.098,.196]
  const y=low?-.24:.188
  const [load,finish]=[
    [[.155,y*.37,.191],[.008,y,.568]],
    [[.402,y,.243],[-.064,y,.487]],
    [[.146,low?-.466:-.214,.224],[.027,y+.02,.487]],
    [[.258,.398,.24],[.007,.112,.544]],
    [[.374,-.454,.214],[-.025,-.203,.488]]
  ][kind]
  // Shorten the approach before projecting into the camera. Preserve
  // target height and both physical segment lengths. Interpolating Y
  // from the guard would turn a partial horizontal hook into a shovel.
  const end=reach===1?finish:lerp(guard,finish,reach)
  if(reach!==1)end[1]=finish[1]
  return ms=>{
    const phase=cross==null&&!cover?ms*speed:-1
    const wind=smooth(phase/158),thrust=smooth((phase-158)/203)
    const back=smooth((phase-361)/270)
    const pose=[],world=[]
    function put(index,[x,y,z]){
      world[index]={x,y:-y,z:-z,visibility:1}
      const f=1.04/(distance-z)
      pose[index]={x:.5+(x+offset)*f/aspect,y:.44-y*f,z:-z*f,visibility:1}
    }
    const torso=side*rotation*thrust*(1-back)
    const front=thrust*(1-back)*.034*reach
    put(0,[0,.205,front+.088])
    for(const s of [-1,1]){
      const j=s===1?1:0
      const active=side===s
      const h=[.195*s*Math.sqrt(1-torso*torso),0,front+s*.195*torso]
      put(11+j,h)
      put(23+j,[.128*s,-.456,front-.035])
      const arm=active?lerp(lerp(lerp(guard,load,wind),end,thrust),guard,back):guard
      // Both hands come up to the temples after normal calibration.
      const target=cover?lerp([s*guard[0],guard[1],guard[2]],
        [s*cover[0],cover[1],cover[2]],smooth(ms*speed/260)):[s*arm[0],arm[1],arm[2]+front]
      if(cross!=null){
        const u=smooth(ms/316)*(1-smooth((ms-510)/300))
        target[0]-=s*.24*u
        target[2]+=s*cross*Math.sin(Math.PI*u)
      }
      const wrist=lerp(h,target,armScale)
      const u=.31*armScale,f=.301*armScale
      const a=unit(sub(wrist,h)),d=Math.min(norm(sub(wrist,h)),u+f-.002)
      const m=(u*u-f*f+d*d)/(2*d)
      const lateral=active&&[1,3,4].includes(kind)?wind*(1-back):0
      const pole=[s*(.08+.52*lateral),-.7+.68*lateral,.085]
      const normal=unit(add(pole,a,-dot(a,pole)))
      const elbow=add(add(h,a,m),normal,Math.sqrt(u*u-m*m))
      const joint=add(h,a,d)
      put(13+j,elbow);put(15+j,joint);put(19+j,add(joint,unit(sub(joint,elbow)),.048*armScale))
    }
    return {pose,world,time:ms+1000}
  }
}

function noise(s,mag=1){
  for(const j of [0,11,12,13,14,15,16,19,20,23,24]){
    const p=s.pose[j],w=s.world[j]
    for(const [u,k] of ['x','y','z'].entries()){
      const n=Math.sin(s.time*.193*(1+u)+j*4.419)+Math.cos(s.time*.0289+j*.23*(u+1))
      p[k]+=n*.00065*mag
      w[k]+=n*(k==='z' ? .004 : .0016)*mag
    }
  }
}

function fixture(){
  return {bag:new HeavyBag(),opts:{arm3d:1,impulse:1,respuesta:1,contacto:1},
    frame:0,player:{},enemy:{},move:{id:0},emit(){},stats:{thrown:0,landed:0}}
}

export function run(kind,side,low,hz,opts={}){
  const b=new Boxing(),sample=clip(kind,side,low,opts),f=fixture(),results=[],rows=[]
  const hand=side<0?0:1
  for(let i=Math.round(-hz*.75);i<=hz*.98;i++){
    const ms=i*1000/hz,s=sample(ms)
    if(opts.noise)noise(s,opts.noise)
    if(opts.unmirrored)for(const point of s.world)if(point)point.x=-point.x
    b.ingest(s,opts.aspect||16/9)
    const frame=b.snapshot(s.time)
    if(!frame)continue
    let hit
    const before=f.bag.last
    f.frame++
    f.bag.tick(f,0,frame)
    if(f.bag.last!==before){
      hit=f.bag.last
      results.push(hit)
    }
    const p=unpackPose(frame),a=p.arms[hand]
    rows.push({ms,a,p,s,hit,frame})
  }
  return {rows,results}
}

// Actual guide and 60 Hz fight logic. Only the page controls are stubbed.
function game(){
  const src=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
  const part=(first,last)=>{
    const a=src.indexOf(first),b=src.indexOf(last,a)
    assert.ok(a>=0&&b>a,'Missing guide section '+first)
    return src.slice(a,b)
  }
  const story={options:{southpaw:false}}
  return new Function('JuegosTV','story',`
    const Y={lang:false},Je={status:'ready',spatial:true},qe={}
    const cornerText=es=>es,ji=(mode,rival,move,seed,exercise,lesson)=>{
      qe.f=new Yr({...options,rival,mode,southpaw:story.options.southpaw})
      ${part('if(lesson)qe.f.bag.guide=lesson','hi.lesson=0;hi.finishAt=null')}
    }
    const options={arm3d:1,impulse:1,respuesta:1,contacto:1,cuerpo:1,esquina:1}
    ${part('var Ge =','var Uh =')}
    ${part('function puTechniqueName(','function zoneName(')}
    ${part('function bagLesson(','function at(')}
    return {story,qe,Fight:Yr,options,punch:puPunch,lesson:bagLesson,check:checkPunch}
  `)({...physics,HeavyBag},story)
}

const angle=(s,e,w)=>Math.acos(Math.max(-1,Math.min(1,dot(unit(sub(s,e)),unit(sub(w,e))))))*180/Math.PI
function verifyGeometry(row,side){
  const {p,s,frame}=row
  assert.deepEqual(packPose(p,frame[0]),frame)
  for(const [i,arm] of p.arms.entries()){
    assert.ok(arm)
    const at=j=>[s.world[j].x,-s.world[j].y,-s.world[j].z]
    const shoulder=shoulderAt(p,i?1:-1)
    assert.ok(Math.abs(norm(sub(shoulder,arm.elbow))-.326)<.003)
    assert.ok(Math.abs(norm(sub(arm.fist,arm.elbow))-.391)<.003)
    const actual=angle(at(11+i),at(13+i),at(15+i)),rendered=angle(shoulder,arm.elbow,arm.fist)
    assert.ok(rendered>=17&&rendered<=174)
    if(i===(side>0?1:0))row.error=Math.abs(actual-rendered)
  }
}
const mask=h=>h.miss?-1:h.technique|((h.high?1:4)<<(h.side>0?1:0))
const handFor=(digit,southpaw)=>(digit%2?-1:1)*(southpaw?-1:1)
const kindFor=digit=>Math.floor((Math.abs(digit)-1)/2)

function testGuide(api){
  const profiles=[
    [15,{}],[20,{}],[25,{}],[30,{}],[60,{}],[90,{}],[120,{}],
    [30,{aspect:4/3}],[30,{distance:1.95}],[30,{distance:3.5}],
    [30,{offset:-.35}],[30,{offset:.35}],[30,{armScale:.85}],[30,{armScale:1.15}],
    [20,{speed:.8}],[30,{speed:1.3}],[30,{noise:3}],[30,{unmirrored:true}]
  ]
  const errors=[]
  let tests=0
  for(const southpaw of [false,true])for(let n=1;n<=10;n++)for(const low of n<=6?[false,true]:[n>8]){
    const side=handFor(n,southpaw),expected=api.punch(n%10,low,southpaw)
    for(const [hz,opts] of profiles){
      const {rows,results}=run(kindFor(n),side,low,hz,opts)
      const id=JSON.stringify({n,southpaw,low,hz,opts})
      assert.deepEqual(results.map(mask),[expected],id)
      for(const row of rows){
        verifyGeometry(row,side)
        if(!Object.keys(opts).length&&row.ms>=0&&row.ms<640)errors.push(row.error)
      }
      if(!Object.keys(opts).length&&hz===30&&n===5&&!low){
        const load=rows.find(r=>r.ms===200).a.fist
        const drive=rows.find(r=>Math.abs(r.ms-267)<1).a.fist
        assert.ok(load[2]<.32&&drive[2]>load[2]+.065,'Uppercut must not recoil during lift')
      }
      tests++
    }
  }
  const p95=errors.sort((a,b)=>a-b)[Math.floor(.95*errors.length)]
  assert.ok(p95<12&&errors.at(-1)<21,'Revisar flexión de codo')
  console.log(tests,'golpes sintéticos · errores absolutos de flexión p95',p95.toFixed(1),'grados')
}

// The guide consumes the same most-recent capture repeatedly on a 60 Hz clock.
// A new hit is allowed only after retraction, even when two shots use the same hand.
function testSeries(api){
  for(const southpaw of [false,true])for(const hz of [15,20,25,30,40,60]){
    api.story.options.southpaw=southpaw
    api.lesson(1,false,true)
    const f=api.qe.f,g=f.bag.guide,seq=g.seq.flat(),b=new Boxing()
    assert.deepEqual(seq,[1,2,1,2,3,1,2,-3,2])
    const samples=seq.map(d=>clip(kindFor(d),handFor(d,southpaw),d<0))
    const hits=[],interval=700
    let capture=-Math.round(.75*hz)
    for(let tick=-45;tick<seq.length*interval*.06;tick++){
      const now=tick*1000/60
      while(capture*1000/hz<=now+.01){
        const t=capture++*1000/hz
        const j=Math.max(0,Math.floor(t/interval))
        const s={...samples[j](t-j*interval),time:t+1000}
        // Deliberately deliver the hand detector in reverse order. The wrist,
        // not the order of callback results, determines the physical glove.
        if(hz===25||hz===40){
          s.paths=[19,20].map(n=>({...s.pose[n],quality:.82}))
          const filtered=[1,0].map(i=>{
            const h=[],tip=s.pose[19+i]
            h[0]=s.pose[15+i]
            h[5]={...tip,x:tip.x-.011};h[17]={...tip,x:tip.x+.011}
            return h
          })
          b.ingest(s,16/9,1,{filtered,sampleAt:[s.time,s.time]})
        }else b.ingest(s,16/9)
      }
      const frame=b.snapshot(now+1000)
      if(!frame)continue
      const prev=f.bag.last
      f.step(0,frame)
      api.check(f.bag)
      if(f.bag.last!==prev)hits.push(mask(f.bag.last))
    }
    assert.deepEqual(hits,seq.map(d=>api.punch(Math.abs(d),d<0,southpaw)))
    assert.deepEqual([g.level,g.index],[0,0])
    assert.match(g.note,/Circuito completo/)
  }
  console.log('Guía · tres series completas con ambas guardias y seis frecuencias de captura')
}

function testCalibration({Fight,options}){
  for(const hz of [15,20,30,60])for(const side of [-1,1]){
    for(const distance of [1.8,1.95,2.55,3.5,4.5]){
      const {rows}=run(1,side,true,hz,{distance})
      const f=new Fight({...options,mode:'arcade',rival:0,seconds:14,rounds:2,seed:724,duel:1})
      f.resume();f.ready(240);f.open=200;f.enemy.high=true
      for(const {frame} of rows)for(let k=0;k<60/hz;k++)f.step(0,frame)
      assert.deepEqual([f.stats.thrown,f.stats.landed,f.duel.last?.zone],[1,1,'body'])
    }
  }
  // The measured elbow must flare upwards on a hook, independent of
  // whether world landmarks were horizontally mirrored with the pixels.
  for(const side of [-1,1])for(const unmirrored of [true,false]){
    const {rows}=run(1,side,false,30,{unmirrored})
    const {p,a,s}=rows.find(r=>Math.abs(r.ms-167)<1)
    const i=side>0?1:0
    const expected=p.chest[1]+(s.world[11+i].y-s.world[13+i].y)*.326/.31
    assert.ok(Math.abs(a.elbow[1]-expected)<.065)
    assert.ok(side*a.elbow[0]>.45)
  }
  console.log('Proyección cercana y lejana y elevación del codo OK')
}

function testDropouts(){
  const capture=clip(0,-1,false),clean=new Boxing(),interrupted=new Boxing()
  for(let t=-700;t<=500;t+=33){
    const s=capture(t)
    clean.ingest(s,16/9)
    const partial=[]
    partial[0]=s.pose[15];partial[17]=s.pose[19]
    const tracking={filtered:[partial],sampleAt:[s.time]}
    s.paths=[{x:NaN,y:.4,quality:.9},{x:Infinity,y:.5,quality:.2}]
    interrupted.ingest(s,16/9,NaN,tracking)
    assert.deepEqual(interrupted.snapshot(s.time),clean.snapshot(s.time))
  }
  assert.equal(interrupted.snapshot(interrupted.last+250),null)
  const restarted=capture(850)
  interrupted.ingest(restarted,16/9)
  assert.equal(interrupted.snapshot(restarted.time)[0],0)
  console.log('Datos auxiliares incompletos y reconexión sin impulso inicial OK')
}

function testCrossing(){
  for(const hz of [15,20,30,60,120])for(const cross of [0,.135,-.135]){
    const {rows,results}=run(0,-1,false,hz,{cross})
    assert.equal(results.length,0,'Touching gloves must not generate attacks')
    let crossed=false,prev
    for(const {p} of rows){
      const [{fist:left},{fist:right}]=p.arms
      if(left[0]>right[0])crossed=true
      assert.ok(norm(sub(left,right))>=.172)
      if(prev)assert.ok(norm(sub(left,prev))*hz<2.8,'Glove switched sides in one frame')
      prev=left
    }
    assert.equal(crossed,!!cross)
    assert.ok(prev[0]<-.12)
  }
  console.log('Cruce de manos con y sin separación de profundidad OK')
}

// Pre-existing MediaPipe output over a synthetic boxer at five framings.
// Source labels in 2033f30, informes/pulso/20261221-alcance/README.md.
// Use the current contact flags in addition to the legacy reach test.
function sample(row){
  const pose=[],world=[],paths=[]
  let n=1
  const next=()=>row[n++]/1e5
  for(const j of [0,11,12,13,14,15,16,19,20,23,24]){
    pose[j]={x:next(),y:next(),z:0,visibility:next()}
    world[j]={x:next(),y:next(),z:next()}
  }
  for(let i=0;i<2;i++)paths.push({x:next(),y:next(),quality:next()})
  return {pose,world,paths,time:row[0]}
}

function testLandmarks({Fight,options}){
  const clips=JSON.parse(readFileSync(new URL('pulso-reach.json',import.meta.url),'utf8'))
  let straights=0
  for(const c of clips){
    const b=new Boxing(),zones=[]
    let f
    for(const [j,row] of c.rows.entries()){
      if(j===0||j===37){
        f=new Fight({...options,mode:'practice',fixedMove:0,rival:0,duel:1})
        f.resume();f.enemy.high=false;f.open=500;f.enemy.duration=300
      }
      const s=sample(row)
      b.ingest(s,4/3)
      const frame=b.snapshot(s.time)
      if(!frame)continue
      const prev=f.stats.thrown
      f.step(0,frame);f.step(0,frame)
      if(f.stats.thrown===prev)continue
      const hit=f.ring.notice
      assert.equal(hit.side,j<37?1:-1)
      assert.equal(f.stats.thrown,1,'Duplicate strike at '+c.distance)
      zones.push(hit.zone)
      if(c.kind==='head'){assert.equal(hit.technique,0);straights++}
    }
    assert.deepEqual(zones,c.kind==='short'?['air','air']:c.kind==='head'?['head','head']:['body','glove'])
  }
  assert.equal(straights,10)
  console.log('MediaPipe sobre avatar · diez rectos, dos bajos y dos cortos OK')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const api=game()
  testGuide(api)
  testSeries(api)
  testCrossing()
  testDropouts()
  testCalibration(api)
  testLandmarks(api)
}
