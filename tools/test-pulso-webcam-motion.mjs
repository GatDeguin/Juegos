// Synthetic moving guard through the live hand filter and 3D pose solver.
// Compare phase, amplitude and recovery on the capture clock. This does
// not include camera exposure, detector execution or presentation latency.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {buildSync} from 'esbuild'
import {Boxing} from '../src/vision/boxing.mjs'
import {unpackPose} from '../src/vision/ring.mjs'
import {shoulderAt} from '../src/vision/arm.mjs'
const entry=fileURLToPath(new URL('../src/vision/tracking.ts',import.meta.url))
const code=buildSync({entryPoints:[entry],bundle:true,write:false,format:'cjs'}).outputFiles[0].text
const {Tracking}=new Function('module',code+';return module.exports')({})
const norm=v=>Math.hypot(...v)
const unit=v=>v.map(x=>x/norm(v))
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const sum=(a,b,t=1)=>a.map((x,i)=>x+b[i]*t)
const sub=(a,b)=>sum(a,b,-1)
const mix=(a,b,t)=>sum(a,sub(b,a),t)
const angle=(s,e,w)=>Math.acos(Math.max(-1,Math.min(1,dot(unit(sub(s,e)),unit(sub(w,e))))))*180/Math.PI

// Simulate a human arm with fixed segments and a rotating elbow pole.
function buildSample(ms,kind,{period=1400,side=-1,noise=0}={}){
 const a=Math.max(0,ms)*2*Math.PI/period
 const v=ms>0?Math.sin(a):0
 const jab=ms>0?.5-.5*Math.cos(a):0
 const torso=kind==='lean'?.077*v:0
 const pose=[],world=[],arms=[]
 function put([x,y,z],index){
   const f=1.04/(2.55-z)
   const p={x:.5+(x+torso)*f/(16/9),y:.44-y*f,z:-z*f,visibility:1}
   if(index!=null){
     const n=axis=>noise*(Math.sin(ms*.193*(1+axis)+index*4.419)+Math.cos(ms*.0289+index*.23*(axis+1)))
     p.x+=n(0)*.00065;p.y+=n(1)*.00065
     pose[index]=p
     world[index]={x:x+torso+n(0)*.0016,y:-y+n(1)*.0016,z:-z+n(2)*.004,visibility:1}
   }
   return p
 }
 put([0,.205,.088],0)
 for(const dir of [-1,1]){
   const i=dir>0?1:0,h=[dir*.195,0,0],active=dir===side
   const t=active?v:0,e=active?jab:0
   put(h,11+i)
   put([dir*.128,-.456,-.035],23+i)
   const guard=[dir*.153,.108,.19]
   let w=guard
   if(kind==='lateral')w=sum(w,[.063*t,0,0])
   if(kind==='vertical')w=sum(w,[0,.061*t,0])
   if(kind==='protract')w=sum(w,[0,0,.064*t])
   if(kind==='jab')w=mix(guard,[dir*.035,.165,.548],e)
   if(kind==='small')w=sum(w,[.018*t,0,0])
   if(kind==='slow')w=mix(guard,[dir*.062,.134,.407],e)
   const u=.31,f=.301,axis=unit(sub(w,h)),d=norm(sub(w,h))
   const m=(u*u-f*f+d*d)/(2*d)
   const pole=[dir*(kind==='elbow'?.22+.19*t:.12),-.7,.085]
   const n=unit(sum(pole,axis,-dot(axis,pole)))
   const elbow=sum(sum(h,axis,m),n,Math.sqrt(u*u-m*m))
   const axisW=unit(sub(w,elbow))
   const off=kind==='wrist'?[.038*t,.048-.01*t*t,.004]:axisW.map(q=>q*.047)
   const tip=sum(w,off)
   put(elbow,13+i)
   const wr=put(w,15+i);put(sum(w,off,2),19+i)
   const hand=[];hand[0]={...wr}
   for(const j of [5,9,13,17])hand[j]=put(sum(tip,[(j-11)*.006,0,0]))
   arms.push({elbow,w,tip,h,hand,flex:angle(h,elbow,w)})
 }
 return {world,pose,arms,torso,time:ms+1000}
}
function motion(kind,mode='pose',opts={}){
 const {hz=30,period=1400,side=-1,cycles=4,handHz=15,age=0,latency=18}=opts
 const b=new Boxing(),track=new Tracking({videoWidth:1280,videoHeight:720}),rows=[]
 const idx=side<0?0:1
 let last=-Infinity
 for(let frame=-Math.ceil(hz*.8);frame<Math.ceil(hz*period*cycles/1000);frame++){
  const ms=frame*1000/hz,s=buildSample(ms,kind,opts),a=s.arms[idx]
  const stamp=mode==='full'?ms:Math.floor((ms-age)*handHz/1000+.0001)*1000/handHz
  if(mode!=='pose'&&stamp>last){
    const points=buildSample(stamp,kind,opts)
    for(const [i,{hand}] of points.arms.entries()){
      track.filtered[i]=track.filter(i,hand,points.time,latency,!Number.isFinite(last))
      track.points[i]=hand;track.sampleAt[i]=points.time
    }
    last=stamp
  }
  if(opts.gap&&opts.gap.some(([lo,hi])=>ms>=lo&&ms<hi)){
    if(opts.swap){
      for(const j of opts.elbowDrop?[13,15,19]:[15,19]){
        const flip=list=>{const left=list[j];list[j]=list[j+1];list[j+1]=left}
        if(opts.swap!=='world')flip(s.pose)
        if(opts.swap!=='pose')flip(s.world)
      }
    }else{
      // During occlusion a low-confidence wrist can lie directly on
      // its partner, disappear completely or leave the elbow visible.
      s.pose[15+idx]=opts.absent?null:{...s.pose[16-idx],visibility:.05}
      s.pose[19+idx].visibility=.01
      if(opts.elbowDrop)s.pose[13+idx].visibility=.01
    }
  }
  const tracking=opts.reverse?{points:track.points.slice().reverse(),
    filtered:track.filtered.slice().reverse(),sampleAt:track.sampleAt.slice().reverse()}:track
  b.ingest(s,16/9,1,mode==='pose'?null:tracking)
  const sample=b.snapshot(s.time)
  if(!sample)continue
  const p=unpackPose(sample),arm=p.arms[idx]
  const flex=arm?angle(shoulderAt(p,side),arm.elbow,arm.fist):NaN
  const axis=kind==='vertical'?1:kind==='protract'||kind==='jab'||kind==='slow'?2:0
  const actual=kind==='elbow'?a.elbow[0]:a.tip[axis]+s.torso
  const shown=arm?(kind==='elbow'?arm.elbow[0]:arm.fist[axis]):NaN
  rows.push({ms,arm,p,actual,shown,flex,realFlex:a.flex})
 }
 return {rows}
}
function phaseLag(rows,period=1400,source='actual',target='shown'){
 const sample=rows.filter(r=>r.ms>=period&&Number.isFinite(r[target]))
 function signal(key){
   let sin=0,cos=0
   const mean=sample.reduce((n,r)=>n+r[key],0)/sample.length
   for(const r of sample){
      const v=r[key]-mean,angle=r.ms*2*Math.PI/period
      sin+=v*Math.sin(angle);cos+=v*Math.cos(angle)
   }
   return {phase:Math.atan2(cos,sin),amp:2*Math.hypot(cos,sin)/sample.length}
 }
 const ref=signal(source),measured=signal(target)
 const ms=((ref.phase-measured.phase)*period/(2*Math.PI)+period*1.5)%period-period*.5
 const ratio=measured.amp/ref.amp
 return [Math.round(ms),Math.round(100*ratio)]
}

for(const hz of [15,30,60])for(const side of [-1,1]){
  const profile=[]
  for(const kind of ['lateral','vertical','small','protract','wrist','elbow','lean','slow','jab']){
    const rate=[]
    for(const mode of ['pose','full','dual']){
      const {rows}=motion(kind,mode,{hz,side,age:23})
      const [lag,amplitude]=phaseLag(rows)
      const id=JSON.stringify({kind,mode,hz,side,lag,amplitude})
      assert.ok(lag>=-2&&lag<=(kind==='wrist'||kind==='lean'?52:39),id)
      assert.ok(amplitude>=80&&amplitude<=115,id)
      if(kind==='slow'||kind==='jab'){
        const [bend,gain]=phaseLag(rows,1400,'realFlex','flex')
        assert.ok(bend>=0&&bend<=23&&gain>92&&gain<105,id+' bend '+bend+'/'+gain)
      }
      rate.push(lag)
    }
    profile.push(kind+' '+rate.join('/'))
  }
  if(side===-1)console.log(hz+' Hz · pose / dos detectores juntos / manos a 15 Hz, demora en ms · '+profile.join(' · '))
}

for(const side of [-1,1])for(const hz of [20,30,60])for(const elbowDrop of [true,false])
for(const absent of [true,false])for(const reverse of [true,false]){
  const {rows}=motion('lateral','dual',{hz,side,age:23,cycles:2,elbowDrop,absent,reverse,gap:[[1380,1540]]})
  let prev
  for(const r of rows.filter(r=>r.ms>1250&&r.ms<1780)){
    const id=JSON.stringify({side,hz,elbowDrop,absent,reverse,ms:r.ms})
    assert.ok(r.arm&&side*r.shown>.07,id+' missing or switched')
    const other=r.p.arms[side<0?1:0]
    assert.ok(other&&-side*other.fist[0]>.12,id+' opposite hand')
    if(prev){
      assert.ok(norm(sub(r.arm.elbow,prev.arm.elbow))<.049,id+' elbow jump')
      assert.ok(norm(sub(r.arm.fist,prev.arm.fist))<.044,id+' wrist jump')
    }
    prev=r
  }
}
console.log('Oclusión con muñecas solapadas, manos en orden inverso y codo oculto OK')

for(const side of [-1,1])for(const hz of [15,30,60]){
  const opts={side,hz,age:23,cycles:2}
  const clean=motion('lateral','dual',opts).rows
  for(const swap of ['pose','world','both'])for(const elbowDrop of [true,false]){
    const broken=motion('lateral','dual',{...opts,swap,elbowDrop,gap:[[1380,1540]]}).rows
    assert.deepEqual(broken.map(r=>r.p.arms),clean.map(r=>r.p.arms),JSON.stringify({side,hz,swap,elbowDrop}))
  }
}
console.log('Etiquetas de muñeca y codo invertidas en 2D, 3D o ambas OK')

for(const hz of [15,30,60])for(const side of [-1,1]){
 const {rows}=motion('rest','dual',{hz,side,noise:1,age:23,cycles:2})
 const seq=rows.filter(r=>r.ms>=500)
 const avg=seq.reduce((v,{arm})=>sum(v,arm.fist,1/seq.length),[0,0,0])
 const jitter=seq.map(({arm})=>norm(sub(arm.fist,avg))).sort((a,b)=>a-b)
 assert.ok(jitter[Math.floor(.95*jitter.length)]<.014&&jitter.at(-1)<.018,'Guard jitter '+hz+'/'+side)
}
console.log('Guardia inmóvil con ruido de medición OK')
