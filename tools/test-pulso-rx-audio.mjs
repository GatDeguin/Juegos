// node tools/test-pulso-rx-audio.mjs [--optimize] [--listen=jaw|arch|rib|chest|cheek] [--old]
// --listen writes a single WAV data URL to stdout. No device or media files.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import {radiograph,fractureRhythm,resonantBends,insertMs,movingMs,contactMs} from '../src/vision/impact-replay.mjs'
import {replayMix} from '../src/puerto/replay-pressure.mjs'
import {branchMap} from '../src/puerto/fisuras.js'

const cases=[
  ['jaw',1024, 1,true ,1.14,.91,1.11],
  ['arch',512,-1,true ,1.25,.94,1.26],
  ['rib',8192,-1,false,1.17,.95,1.07],
  ['cheek',0,  1,true ,1.04,.85,1.08],
  ['chest',0, -1,false,1.16,.94,1.19]
].map(([site,technique,side,high,force,square,soundDepth],i)=>{
  const hit={frame:591+13*i,technique,side,high,force,square,offset:[.116*side,-.128,.06],bodyYaw:0}
  const study=radiograph(hit)
  const fracture=study.kind==='bone'
  const load=Math.min(1.19,Math.max(.68,.45+.57*force*square))
  const seed=hit.frame^(technique<<12)^(side*0x51a3)^(study.index*0x9125)^Math.round((high?1.203:.746)*3e4)
  const a=high?technique===1024?.53:.687:.29
  const bends=fracture?branchMap(new Uint8Array(256*256*4),seed,load,side<0?Math.PI-a:a,high?.127:.149,fractureRhythm(hit,study)):null
  if(fracture){
    assert.ok(bends.length>=6&&bends.length<=13)
    for(const [j,b] of bends.entries()){
      assert.ok(b.t>.09&&b.t<.87&&b.strength>0)
      if(j)assert.ok(b.t-bends[j-1].t>.015)
    }
  }
  return {site,hit,study,fracture,bends,soundX:.5+.14*side,soundDepth}
})
assert.deepEqual(cases.map(s=>s.fracture),[true,true,true,false,false])
// Keep the first audible branch locked to the texture, the short
// releases irregular and the body response slower than the overhead arc.
function branchTrials(){
  const data=new Uint8Array(256*256*4)
  const profiles=[]
  for(const {site,hit} of cases.slice(0,3)){
    const counts=[],unique=new Set()
    let fastest=1
    for(let i=0;i<420;i++){
      const side=i%2?1:-1
      const h={...hit,side,frame:741+i*7,force:.914+.043*(i%18),square:.777+(i%20)/100}
      const study={...radiograph(h),index:i%5}
      const clock=fractureRhythm(h,study)
      assert.ok(clock.fork>.029&&clock.fork<clock.cross&&clock.cross<clock.main&&clock.release<1)
      const seed=h.frame^study.index^(side*0x5a3f)
      const events=branchMap(data,seed,.71+.47*(i%17)/16,side*.432,.137,clock)
      const accent=resonantBends(events,h,study)
      assert.equal(accent[0],events[0])
      assert.ok(accent.length>=3&&accent.length<events.length)
      for(let j=0;j<accent.length;j++){
        assert.ok(events.includes(accent[j]))
        if(j)fastest=Math.min(fastest,accent[j].t-accent[j-1].t)
      }
      unique.add(accent.map(a=>Math.round(a.t*100)).join())
      counts.push(accent.length)
    }
    assert.ok(fastest>.015&&unique.size>380)
    counts.sort((a,b)=>a-b)
    profiles.push({site,low:counts[0],median:counts[210],high:counts[419],distinct:unique.size})
  }
  assert.ok(profiles[2].median<profiles[0].median&&profiles[0].median<profiles[1].median)
  return profiles
}
const optimize=process.argv.includes('--optimize')
const listen=process.argv.find(a=>a.startsWith('--listen='))?.slice(9)
const old=process.argv.includes('--old')
const fx=buildSync({entryPoints:['src/puerto/sound.js'],format:'iife',globalName:'JuegosTV',bundle:true,write:false}).outputFiles[0].text
const source=readFileSync('src/base/pu.js','utf8')
const graph=source.slice(source.indexOf('  var jo = (i)'),source.indexOf('  var Y = hd()'))
assert.match(graph,/club = new JuegosTV\.BoxingAudio/)
const data=readFileSync('src/props/pulso-fx.mp3').toString('base64')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-gpu']})
try{
 const p=await browser.newPage({offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addScriptTag({content:fx+';const PULSO_FX='+JSON.stringify(data)+',Y={harbor:false};'+graph+';window.Mixer=qc;'})
 const result=await p.evaluate(async({cases,tune,optimize,listen,old,contactMs,insertMs,movingMs})=>{
   async function render(base,tune,rate=48000,mode='',before=false){
     let seed=591
     Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
     const shot={...base,scan:mode!=='plain',frozen:false}
     const lag=mode==='lag'?2.35:0
     const duration=(shot.scan?insertMs:movingMs)*.001+lag,impact=contactMs*.001,freeze=shot.study.peak*.001+lag
     const c=new OfflineAudioContext(2,Math.ceil(rate*(duration+.68)),rate)
     const mixer=new Mixer(c),club=mixer.club
     clearInterval(mixer.pollId)
     await club.ready
     if(mode==='fallback')club.bank=null
     mixer.mix(mode==='mute'?0:.85,0,mode==='off'?0:.89)
     mixer.scene('fight',.3)
     if(!listen&&mode!=='room')for(const layer of [...club.levels,mixer.bed]){
       layer.gain.cancelScheduledValues(0);layer.gain.value=0
     }
     const first=c.suspend(.22),rendered=c.startRendering()
     await first
     const start=c.currentTime,at=Math.round(rate*start)
     const wait=async dt=>{
       const mark=c.suspend(start+dt)
       await c.resume();await mark
       shot.ms=1000*(c.currentTime-start)
     }
     const power=Math.min(1,shot.hit.force*.83)
     const call=kind=>club.replay(kind,power,shot.soundX,before?null:shot,tune)
     const hit=shot.hit.high?'head':'body'
     if(mode!=='orphan')call('start')
     await wait(impact)
     const hitAt=Math.round(c.currentTime*rate)-at
     call(hit)
     if(mode==='repeat')call(hit)
     if(mode==='cut'){await wait(.569);call('finish')}
     await wait(freeze)
     const holdAt=Math.round(c.currentTime*rate)-at
     if(lag){
       // The image arrives after the scene bed has already exhausted.
       // Let pending AudioBufferSourceNode.onended callbacks run first.
       await new Promise(resolve=>setTimeout(resolve,0))
       shot.ms=shot.study.peak
     }
     shot.frozen=shot.scan
     if(mode!=='noInjury'&&shot.scan)call(shot.study.kind)
     if(lag&&!club.slow?.held)throw Error('Lost the insert while waiting for a slow frame')
     if(mode==='repeat')call(shot.study.kind)
     if(mode==='skip'||mode==='pause'){
       await wait(freeze+.063)
       if(mode==='pause')club.scene('pause')
       else call('finish')
     }
     await wait(duration-.43)
     if(!before)call('return')
     await wait(duration)
     const recovered=club.focus.gain.value
     call('finish')
     if(club.slow)throw Error('Replay survived finish')
     await c.resume()
     const recording=await rendered
     return {L:recording.getChannelData(0).subarray(at),R:recording.getChannelData(1).subarray(at),
       hitAt,holdAt,rate,duration,recovered}
   }
   function measure(t,a=0,b=t.L.length/t.rate,ref){
     const begin=Math.round(a*t.rate),end=Math.min(t.L.length,Math.round(b*t.rate))
     const alpha=1-Math.exp(-2*Math.PI*160/t.rate)
     let peak=0,at=-1,l=0,r=0,sum=0,tilt=0,lo=0,x1=0,x2=0,last=0
     for(let i=begin;i<end;i++){
       const L=t.L[i]-(ref?.L[i]||0),R=t.R[i]-(ref?.R[i]||0),x=.5*(L+R)
       const sample=Math.max(Math.abs(L),Math.abs(R))
       if(sample>peak){peak=sample;at=(i-begin)*1000/t.rate}
       if(!Number.isFinite(sample))throw Error('Non-finite sample')
       l+=L*L;r+=R*R;sum+=x*x;tilt+=(x-last)**2;last=x
       x1+=alpha*(x-x1);x2+=alpha*(x1-x2);lo+=x2*x2
     }
     return {peak,at,rms:Math.sqrt(sum/(end-begin)),tilt:Math.sqrt(tilt/(sum||1)),low:Math.sqrt(lo/(sum||1)),l,r}
   }
   function stats(t){
     const h=t.hitAt/t.rate,i=t.holdAt/t.rate
     return {hit:measure(t,h,h+.285),weight:measure(t,h+.091,h+.39),
       mask:measure(t,i-.21,i),injury:measure(t,i,i+.23),
       carry:measure(t,i+.238,i+.819),end:measure(t,t.duration+.1).peak,
       peak:measure(t).peak,ready:t.recovered}
   }
   const suite=async(tune,rate=48000,before=false)=>{
     const all=[]
     for(const c of cases)all.push(stats(await render(c,tune,rate,'',before)))
     return all
   }
   function wave(t){
     // 16 kHz PCM stereo. Average three consecutive source samples per channel.
     const count=Math.floor(t.L.length/3),size=44+4*count
     const bytes=new Uint8Array(size),v=new DataView(bytes.buffer)
     const text=(i,str)=>{for(const c of str)bytes[i++]=c.charCodeAt(0)}
     text(0,'RIFF');v.setUint32(4,size-8,true);text(8,'WAVEfmt ');v.setUint32(16,16,true)
     v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,16000,true)
     v.setUint32(28,64000,true);v.setUint16(32,4,true);v.setUint16(34,16,true)
     text(36,'data');v.setUint32(40,size-44,true)
     for(let i=0;i<count;i++)for(const [ch,d] of [[0,t.L],[1,t.R]]){
       const j=3*i
       v.setInt16(44+i*4+2*ch,Math.round((d[j]+d[j+1]+d[j+2])*32767/3),true)
     }
     let data=''
     for(let i=0;i<size;i+=8192)data+=String.fromCharCode(...bytes.subarray(i,i+8192))
     return btoa(data)
   }
   // Relative listening targets for this game, not measurements of a real
   // injury. Keep the contact dominant, reserve headroom for warnings,
   // favour a low chest response, and separate propagation from the room.
   function cost(rows){
     let loss=0
     const distance=(a,b)=>Math.log(Math.max(1e-6,a)/b)**2
     for(const [i,v] of rows.entries()){
       const {hit,injury,mask,weight,carry}=v,hard=cases[i].fracture
       const body=!cases[i].hit.high
       loss+=4*distance(hit.low,body?.808:.703)+.24*distance(weight.rms,.029)
       loss+=distance(hit.peak,body?.52:.638)+distance(injury.peak,hard?.114:.073)
       loss+=.64*distance(injury.rms/mask.rms,3.8)+.38*distance(carry.rms/injury.rms,hard?.264:.226)
       loss+=.48*distance(injury.tilt,[.258,.283,.203,.175,.117][i])
       loss+=.17*distance(injury.at,hard?11:27)
       if(v.peak>.78||v.end>.0001||v.ready<.98||hit.at>47||injury.at>75)loss+=10
     }
     return loss/rows.length
   }
   if(listen){
     const c=cases.find(s=>s.site===listen)
     if(!c)throw Error('Unknown site '+listen)
     return 'data:audio/wav;base64,'+wave(await render(c,tune,48000,'room',old))
   }
   const original={room:.121,weight:.187,load:.113,grain:.68,carry:.41,soft:.103}
   let search=null
   if(optimize){
     const bounds={room:[.079,.161],weight:[.094,.248],load:[.089,.158],grain:[.44,.99],carry:[.29,.71],soft:[.076,.129]}
     let seed=361
     const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
     const rate=44100
     const seen=new Set()
     let best=original,initial=cost(await suite(best,rate)),score=initial,kept=0
     for(let i=0;i<100;i++){
       const proposal={}
       for(const [k,[a,b]] of Object.entries(bounds)){
         const value=best[k]+(next()-.5)*(b-a)*(.92-.878*i/99)
         proposal[k]=+Math.max(a,Math.min(b,value)).toFixed(5)
       }
       seen.add(JSON.stringify(proposal))
       const loss=cost(await suite(proposal,rate))
       if(loss<score){best=proposal;score=loss;kept++}
     }
     search={initial,score,kept,best,distinct:seen.size,renderings:100*cases.length}
     tune=best
   }
   const summary=[]
   for(const rate of [44100,48000]){
     const before=await suite(tune,rate,true),after=await suite(tune,rate)
     const timings=[]
     for(const c of cases){
       const a=await render(c,tune,rate),base=await render(c,tune,rate,'noInjury')
       const start=a.holdAt/rate
       const trace=measure(a,start,start+.85,base)
       const lead=measure(a,start,start+.004,base).peak
       let onset=Infinity
       for(let j=a.holdAt;j<a.L.length;j++){
         if(Math.max(Math.abs(a.L[j]-base.L[j]),Math.abs(a.R[j]-base.R[j]))>.001){
           onset=1000*(j-a.holdAt)/rate
           break
         }
       }
       if(lead>.00001||onset>21)throw Error(c.site+' timing '+onset)
       if(c.hit.side<0?trace.l<=trace.r:trace.r<=trace.l)throw Error(c.site+' pan')
       timings.push(+onset.toFixed(2))
     }
     const jaw=cases[0]
     const a=await render(jaw,tune,rate)
     // With only a branch's lateral projection reversed the waveforms
     // must null up to the corresponding fissure, then diverge.
     const side=async stereo=>render({...jaw,bends:jaw.bends.map((b,j)=>({...b,stereo:j?0:stereo}))},tune,rate)
     const left=await side(-.17),right=await side(.17)
     const branchAt=left.holdAt/rate+jaw.bends[0].t
     if(measure(left,0,branchAt-.001,right).peak>1e-5||
        measure(left,branchAt,branchAt+.012,right).peak<.0002)
       throw Error('The propagation and stereo projection lost synchrony')
     const compare=async(mode,from=0,ref)=>measure(await render(jaw,tune,rate,mode),from,undefined,ref).peak
     const interrupted={
       mute:await compare('mute'),fx:await compare('off'),orphan:await compare('orphan'),
       cut:await compare('cut',.73),skip:await compare('skip',2.17),pause:await compare('pause',2.17),
       repeat:await compare('repeat',0,a)
     }
     const plain=await render(jaw,tune,rate,'plain')
     const lag=await render(jaw,tune,rate,'lag')
     if(lag.recovered<.98||measure(lag,lag.holdAt/rate,lag.holdAt/rate+.095).peak<.025)throw Error('Late hold did not recover')
     if(after[1].hit.tilt<1.12*after[2].hit.tilt||after[2].weight.rms<1.25*after[1].weight.rms)
       throw Error('Head and ribs did not separate in texture and loading')
     const details=async extra=>{
       const c={...jaw,...extra}
       const b=await render(c,tune,rate),off=await render(c,tune,rate,'noInjury')
       const v=measure(b,b.holdAt/rate,b.holdAt/rate+.4,off)
       return [v.rms,v.tilt]
     }
     const d=[]
     for(const opt of [{soundDepth:.84},{soundDepth:1.69},{},{fracture:false},{fracture:undefined}])d.push(await details(opt))
     const [near,far,solid,rejected,absent]=d
     const average=(v,fn)=>v.reduce((n,q)=>n+fn(q)/v.length,0)
     const db=v=>20*Math.log10(v)
     const stats=rows=>({
       loss:cost(rows),peak:Math.max(...rows.map(v=>v.peak)),
       weight:average(rows,q=>q.hit.low),reliefDb:average(rows,q=>db(q.injury.rms/q.mask.rms)),
       peakTimeMs:average(rows,q=>q.injury.at),
       tilt:rows.map(v=>+v.injury.tilt.toFixed(3)),
       end:Math.max(...rows.map(v=>v.end)),ready:Math.min(...rows.map(v=>v.ready))
     })
     summary.push({rate,baseline:stats(before),final:stats(after),timings,
       near:near[0],far:far[0],solid:solid[1],tissue:rejected[1],absent:absent[0],
       interruptions:Math.max(...Object.values(interrupted)),
       fallback:await compare('fallback'),room:await compare('room'),
       plainEnd:measure(plain,plain.duration+.11).peak})
   }
   return {search,summary}
 },{cases,tune:replayMix,optimize,listen,old,contactMs,insertMs,movingMs})
 assert.deepEqual(errors,[])
 if(!listen)result.rhythms=branchTrials()
 if(listen)console.log(result)
 else{
   if(optimize){
     assert.equal(result.search.distinct,100)
     assert.equal(result.search.renderings,500)
     assert.ok(result.search.score<result.search.initial)
   }
   for(const v of result.summary){
     assert.ok(v.final.peak<.79&&v.room<.87&&v.fallback>.12&&v.fallback<.85)
     assert.ok(v.final.weight>v.baseline.weight&&v.final.loss<v.baseline.loss)
     assert.ok(v.final.reliefDb>7&&v.final.peakTimeMs<40)
     assert.ok(v.final.ready>.98&&v.final.end<.0001)
     assert.ok(v.interruptions<.0001&&v.plainEnd<.0001&&v.absent<.00001)
     assert.ok(v.near>1.25*v.far&&v.solid>1.18*v.tissue)
   }
   console.log(JSON.stringify(result))
 }
}finally{await browser.close()}
