import {resolveContact} from '../src/vision/strike-contact.mjs'
import {Duel} from '../src/vision/duel.mjs'
import {BagMechanics} from '../src/vision/bag-mechanics.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

// Use only sampled contact velocities as inputs. Duel and the bag solver
// supply the actual event fields consumed by the sound engine.
function strike(zone,normal=3.525,tangent=0,target=[0,0,0]){
  const blocked=zone==='glove'||zone==='arm',high=zone!=='body'
  const f={frame:1,opts:{contacto:1,rival:0,difficulty:1},player:{side:1,high,action:'idle'},enemy:{action:'idle',side:-1,stamina:100,hp:100,maxHp:100}}
  const hit={zone,normal:[0,0,-1],point:[.05,high?1.66:1.39,.8],blocked,power:1}
  const speed=Math.hypot(tangent,normal)
  Object.assign(hit,resolveContact(hit,[tangent,0,normal],target,true),{speed,direction:[tangent/speed,0,normal/speed]})
  return new Duel(f).receive(f,hit,blocked,false)
}
function train(mass=40,zone='bag',height=.21,speed=4,slide=0){
  const b=new BagMechanics(mass)
  if(zone!=='bag')b.trainer()
  const v=Math.hypot(speed,slide)
  const h={side:1,zone,normal:[0,0,-1],direction:[slide/v,0,speed/v],speed:v}
  return b.strike(h,[0,height,-.19],height,0,true)
}
const head=strike('head'),bag=train()
const cases=[
 ['cross','land',{...head,x:.486}],['head','land',head],['weak','land',strike('head',.89)],['body','land',strike('body')],
 ['edge','land',strike('head',.367,3.698)],['glance','land',strike('head',1.364,3.367)],
 ['guard','block',strike('glove')],['arm','block',strike('arm')],
 ['parry','parry',strike('glove',3,0,[2.4,0,0])],['clash','parry',strike('glove',3,0,[0,0,-2])],
 ['hurt','hurt',head],['legacy','counter',{high:true,side:-1,force:.9}],
 ['bag','leather',bag],['heavy','leather',train(60)],['light','leather',train(25)],
 ['low','leather',train(40,'bag',-.2)],['skid','leather',train(40,'bag',.2,1.19,4.4)],
 ['dummy','leather',train(40,'head')],['torso','leather',train(40,'body',-.2)],
 ['sway','leather',{motion:true}],['base','leather',{motion:true,dummy:true}],
 ['tap','tap',{}],['board','board',{}],['second','board',{rebound:1}],['third','board',{rebound:2}],
 ['rope','rope',{side:0}],['shoes','landStep',{side:0}],['delay','board',{delay:.23}],
 ['softTap','tap',{power:.49}],['still','tap',{power:0}],['silent','land',{impulse:0}],['mute','land',{...head,mute:true}],['fxOff','land',{...head,fxOff:true}],
 ['pause','land',{...head,paused:true}],['cancel','tap',{cancel:true,delay:.22}],
 ['warn','land',{onlyCue:true,warn:true}],['together','land',{...head,warn:true}],
 ['yield','land',{...head,cue:true}],['fallback','land',{...head,fallback:true}],
 ['reach','clinchReach',{side:-1}],['hold','clinchHold',{}],
 ...['back','side','guard','referee','counter'].map(reason=>['exit'+reason,'clinchBreak',{reason}]),
 ['gripCue','clinchHold',{warn:true}],['gripMute','clinchHold',{mute:true}],
 ['gripOff','clinchReach',{fxOff:true}],['gripPause','clinchBreak',{paused:true}],
 ['gripCounter','clinchBreak',{reason:'counter',counter:true}],
 ['canvas','canvas',{x:.8}],['canvasNear','canvas',{home:true,x:.22}],
 ['canvasSoft','canvas',{power:.25,x:.8}],['canvasCue','canvas',{warn:true}],
 ['matOff','canvas',{fxOff:true}],['matPause','canvas',{paused:true}],
 ['slowHead','head',{x:.7}],['slowBody','body',{x:.7}],
 ['slowFallback','head',{fallback:true}],['slowCue','body',{warn:true}],
 ['slowOff','start',{mute:true}],['slowPause','start',{paused:true}],
 ['cut','start',{cut:'finish'}],['interrupt','start',{cut:'pause'}],
 ['slowFull','start',{cut:'full'}],['slowDry','start',{fallback:true}],
 ['fallbackBag','leather',{...bag,fallback:true}]
]

// Stereo and mono energy plus two simple timbre checks. 'tilt' is the RMS
// of the first difference relative to dry mono. 'bass' uses two 186 Hz
// low passes. For the warning, project the attack onto its 740 Hz tone.
async function measure(p,cases,rate,seed){
  return p.evaluate(async({cases,rate,seed})=>{
    const rows={}
    for(const [name,event,hit] of cases){
      let state=seed
      Math.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
      const ac=new OfflineAudioContext(2,rate*(event==='start'?3.05:.94),rate),m=new Mixer(ac),club=m.club
      clearInterval(m.pollId)
      await club.ready
      if(!club.bank?.hit1)throw Error('Cannot decode pulso-fx')
      if(hit.fallback)club.bank=null
      const bag=event==='leather',gym=['tap','board','rope','landStep'].includes(event)
      m.mix(hit.mute?0:.85,0,hit.fxOff?0:.89)
      m.scene(bag||gym?'gym':'fight',.3)
      // Isolate the dry path and actual spatial returns from the audience.
      for(const level of [...club.levels,m.bed]){
        level.gain.cancelScheduledValues(0)
        level.gain.value=0
      }
      let links=0,cheers=0
      const original=club.links.bind(club)
      club.links=(...args)=>{links++;return original(...args)}
      club.cheer=()=>{cheers++}
      const hold=ac.suspend(.24),recording=ac.startRendering()
      await hold
      const start=Math.round(ac.currentTime*rate)
      if(hit.paused)club.scene('pause')
      if(hit.warn)m.event('warn',0,1)
      if(hit.cue)m.lastCue=ac.currentTime
      if(event.startsWith('clinch')){
        if(hit.counter)club.contact('boxing',.58,'land',cases.find(([name])=>name==='head')[2])
        club.clinch(event,hit.side??1,hit.reason)
      }
      else if(event==='canvas')club.canvas(!!hit.home,hit.power??1,hit.x)
      else if(event==='head'||event==='body')club.replay(event,1,hit.x)
      else if(event==='start'){
        const wait=async dt=>{
          const mark=ac.suspend(start/rate+dt)
          await ac.resume();await mark
        }
        club.replay('start',.85,.5)
        if(hit.cut){
          await wait(.52)
          club.replay('head',1,.68)
          await wait(hit.cut==='full'?2.4:.57)
          if(hit.cut==='pause')club.scene('pause')
          else club.replay('finish')
          if(club.slow)throw Error('Replay group survived cut')
        }
      }
      else if(hit.motion)club.motion({state:'fight',bag:{dummy:hit.dummy,center:[0,1,.94],anchor:[0,2,.78],v:[0,0,-.12]}})
      else if(gym)club.exercise(event==='landStep'?'land':event,hit.side??1,hit.power??1,hit.rebound,hit.delay)
      else if(!hit.onlyCue)club.contact(bag?'leather':'boxing',hit.x??(.5+.08*(hit.side||0)),event,hit)
      if(hit.cancel)club.scene('pause')
      await ac.resume()
      const buf=await recording,L=buf.getChannelData(0),R=buf.getChannelData(1)
      let peak=0,left=0,right=0,mono=0,diff=0,low=0,last=0,y=0,y2=0,attack=-1
      let re=0,im=0,late=0,after=0
      const alpha=1-Math.exp(-2*Math.PI*186/rate)
      for(let j=start;j<buf.length;j++){
        const l=L[j],r=R[j],x=(l+r)/2,t=(j-start)/rate
        if(!Number.isFinite(x))throw Error(name+' non-finite')
        peak=Math.max(peak,Math.abs(l),Math.abs(r))
        if(attack<0&&peak>.005)attack=t*1000
        left+=l*l;right+=r*r;mono+=x*x;diff+=(x-last)**2;last=x
        y+=alpha*(x-y);y2+=alpha*(y-y2);low+=y2*y2
        if(t>.2)late+=x*x
        if(t>(hit.cut==='full'||!hit.cut?2.51:.7))after=Math.max(after,Math.abs(l),Math.abs(r))
        if(hit.warn&&t<.061){
          re+=x*Math.cos(2*Math.PI*740*t)
          im+=x*Math.sin(2*Math.PI*740*t)
        }
      }
      const rms=x=>Math.sqrt(x/(buf.length-start))
      rows[name]={peak,attack,left:rms(left),right:rms(right),rms:rms(mono),after,late:rms(late),
        tilt:Math.sqrt(diff/(mono||1)),bass:Math.sqrt(low/(mono||1)),cue:Math.hypot(re,im)/rate,links,cheers}
    }
    return rows
  },{cases,rate,seed})
}

// Compare matching recordings, with and without the held frame. The
// difference isolates the short release from the existing room loop.
async function freezeTest(p,rate){
  return p.evaluate(async rate=>{
    async function take(kind,mode='',power=1,x=.68,impact='head'){
      let seed=2917
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
      const ac=new OfflineAudioContext(2,Math.ceil(rate*4.25),rate),m=new Mixer(ac),club=m.club
      clearInterval(m.pollId)
      await club.ready
      if(mode==='fallback')club.bank=null
      m.mix(mode==='mute'?0:.85,0,mode==='fxOff'?0:.89)
      m.scene('fight',.3)
      for(const level of [...club.levels,m.bed]){
        level.gain.cancelScheduledValues(0)
        level.gain.value=0
      }
      const hold=ac.suspend(.24),render=ac.startRendering()
      await hold
      const start=ac.currentTime
      const wait=async s=>{
        const mark=ac.suspend(start+s)
        await ac.resume();await mark
      }
      if(mode!=='orphan')club.replay('start',.85,.5)
      await wait(.515)
      if(mode!=='orphan')club.replay(impact,1,.68)
      if(mode==='skipEarly'){await wait(1.72);club.replay('finish')}
      await wait(1.98)
      const at=Math.round(ac.currentTime*rate)
      if(kind)club.replay(kind,power,x)
      if(mode==='twice')club.replay('tissue',1,.15)
      if(mode==='skip'||mode==='pause'){
        await wait(2.012)
        if(mode==='skip')club.replay('finish')
        else club.scene('pause')
      }
      if(['skip','pause','skipEarly','orphan'].includes(mode)&&club.slow)throw Error('Reopened replay: '+mode)
      await wait(kind?3.815:2.815)
      club.replay('finish')
      await ac.resume()
      const buf=await render
      const data=[buf.getChannelData(0),buf.getChannelData(1)]
      const maxSince=t=>{
        let peak=0
        for(const ch of data)for(let j=at+Math.round(t*rate);j<buf.length;j++)peak=Math.max(peak,Math.abs(ch[j]))
        return peak
      }
      return {at,data,after:maxSince(mode==='skip'||mode==='pause'?.15:0),end:maxSince(.55)}
    }
    const base=await take(''),bone=await take('bone')
    const body=await take('','',1,.68,'body'),tissue=await take('tissue','',1,.68,'body')
    function sound(layer,reference=base){
      const n=Math.round(.38*rate)
      let l=0,r=0,mono=0,tilt=0,peak=0,tail=0,last=0
      for(let j=0;j<n;j++){
        const i=j+layer.at
        const a=layer.data[0][i]-reference.data[0][i],b=layer.data[1][i]-reference.data[1][i],x=.5*(a+b)
        l+=a*a;r+=b*b;mono+=x*x;tilt+=(x-last)**2;last=x
        if(j>.093*rate)tail+=x*x
        peak=Math.max(peak,Math.abs(a),Math.abs(b))
      }
      return {peak,left:Math.sqrt(l/n),right:Math.sqrt(r/n),rms:Math.sqrt(mono/n),
        late:Math.sqrt(tail/n),tilt:Math.sqrt(tilt/(mono||1)),end:layer.end}
    }
    const silent={zero:sound(await take('bone','',0)).peak}
    for(const mode of ['mute','fxOff','skip','pause','skipEarly','orphan'])silent[mode]=(await take('tissue',mode)).after
    return {bone:sound(bone),tissue:sound(tissue,body),silent,
      weak:sound(await take('bone','',.25)),left:sound(await take('tissue','',1,.32,'body'),body),
      twice:sound(await take('bone','twice'),bone).peak,
      fallback:sound(await take('bone','fallback'),await take('','fallback')).peak}
  },rate)
}

// Subjective responses follow the contact but have their own stereo path.
// Isolate those channels, then add back a clean received punch and applause.
async function povTest(p,rate){
  return p.evaluate(async rate=>{
    async function take(kind,side=1,mode='',power=1){
      let seed=2917
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
      const ac=new OfflineAudioContext(2,Math.ceil(rate*(mode==='combo'?9.5:1.18)),rate),m=new Mixer(ac),club=m.club
      clearInterval(m.pollId)
      await club.ready
      m.mix(mode==='mute'?0:.85,0,mode==='fxOff'?0:.89)
      m.scene('fight',.3)
      club.balance=()=>{} // Keep room loops isolated even on a rapid resume.
      if(mode!=='mix')for(const level of [...club.levels,m.bed]){
        level.gain.cancelScheduledValues(0)
        level.gain.value=0
      }
      const hold=ac.suspend(.24),render=ac.startRendering()
      await hold
      const start=ac.currentTime,at=Math.round(start*rate)
      const wait=async s=>{
        const mark=ac.suspend(start+s)
        await ac.resume();await mark
      }
      if(mode==='warn')m.lastCue=start
      if(mode==='mix')club.contact('boxing',.5+.18*side,'hurt',{side,force:1,zone:kind===4?'body':'head',high:kind!==4,contact:'clean',impulse:14,square:.92})
      club.pov(kind,side,power,mode==='reduced')
      if(mode==='pause'||mode==='down'||mode==='end'){
        await wait(.08)
        if(mode==='down')club.endPov()
        else club.scene(mode)
        await wait(.12)
        club.scene('fight')
      }
      if(['replay','bell','canvas'].includes(mode)){
        await wait(.08)
        if(mode==='replay')club.replay('start')
        else if(mode==='canvas')club.canvas(true)
        else club.bell(ac.currentTime)
        if(club.povBus)throw Error('Response survived '+mode)
      }
      if(kind===2&&mode==='mix'){
        await wait(.1)
        const focus=club.focus.gain.value
        await wait(.5)
        if(focus<.4||focus>.6||club.focus.gain.value<.99)throw Error('Lost audience recovery')
      }
      if(mode==='combo'){
        await wait(.18);club.pov(3,-side,1)
        await wait(.6);club.pov(0,-side,1)
        await wait(7.9);club.pov(0,-side,1)
        await wait(8.45);club.pov(0,-side,1)
      }
      await ac.resume()
      const buf=await render
      return {data:[buf.getChannelData(0),buf.getChannelData(1)],at}
    }
    function stats(layer,begin=0,end=.72){
      const n=Math.round((end-begin)*rate)
      let l=0,r=0,mono=0,tilt=0,peak=0,tail=0,last=0,late=0,maxAt=0
      for(let j=0;j<n;j++){
        const i=j+layer.at+Math.round(begin*rate)
        const a=layer.data[0][i],b=layer.data[1][i],x=.5*(a+b)
        l+=a*a;r+=b*b;mono+=x*x;tilt+=(x-last)**2;last=x
        if(j>.125*rate)late+=x*x
        const p=Math.max(Math.abs(a),Math.abs(b))
        if(p>peak){peak=p;maxAt=j/rate}
        if(j>.45*rate)tail=Math.max(tail,p)
      }
      return {peak,left:Math.sqrt(l/n),right:Math.sqrt(r/n),rms:Math.sqrt(mono/n),
        late:Math.sqrt(late/(mono||1)),tilt:Math.sqrt(tilt/(mono||1)),tail,maxAt}
    }
    for(const mode of ['replay','bell','canvas'])await take(0,1,mode)
    const combo=await take(0,1,'combo')
    // A punch and its reflections can reach both ears. Subtract equal
    // takes with the room running to check just the ring after the master.
    for(const side of [-1,1]){
      const hit=await take(0,side,'mix',.74),base=await take(0,side,'mix',0)
      for(const ch of [0,1]){
        let diff=0
        for(let i=0;i<.45*rate;i++)diff=Math.max(diff,Math.abs(hit.data[ch][hit.at+i]-base.data[ch][base.at+i]))
        if((ch===0)===(side<0)?diff<.006||diff>.011:diff>.00001)throw Error('Mixed ring on wrong side')
      }
    }
    const dry=[],mix=[],weak=[]
    for(let k=0;k<5;k++){
      dry.push(stats(await take(k)))
      mix.push(stats(await take(k,1,'mix')))
      weak.push(stats(await take(k,1,'',.5)).peak)
    }
    const silent={zero:stats(await take(1,1,'',0)).peak}
    for(let k=0;k<5;k++)silent['reduced'+k]=stats(await take(k,-1,'reduced')).peak
    for(const mode of ['mute','fxOff','pause','down','end']){
      silent[mode]=stats(await take(0,1,mode),['pause','down','end'].includes(mode)?.15:0).peak
    }
    return {dry,mix,weak,silent,warning:stats(await take(0,1,'warn')),early:stats(combo),gap:stats(combo,.5,8.4).peak,second:stats(combo,8.45,9.17),
      trail:stats(await take(3),.19,.28)}
  },rate)
}

// Use the game's actual transient mixer with no music scheduler or device output.
const fx=buildSync({entryPoints:['src/puerto/sound.js'],format:'iife',globalName:'JuegosTV',bundle:true,write:false}).outputFiles[0].text
const code=readFileSync('src/base/pu.js','utf8')
const graph=code.slice(code.indexOf('  var jo = (i)'),code.indexOf('  var Y = hd()'))
assert.match(graph,/club = new JuegosTV\.BoxingAudio/)
const data=readFileSync('src/props/pulso-fx.mp3').toString('base64')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 const p=await browser.newPage({offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addScriptTag({content:fx+';const PULSO_FX='+JSON.stringify(data)+',Y={harbor:false};'+graph+';window.Mixer=qc;'})
 for(const rate of [44100,48000]){
   const q=await povTest(p,rate),[ear,white,blur,trail,wind]=q.dry
   assert.ok(q.early.left===0&&q.second.right===0&&q.gap===0)
   assert.ok(q.early.right>.001&&Math.abs(q.early.right-q.second.left)<.00001)
   assert.ok(ear.peak>.007&&ear.peak<.018&&ear.maxAt>.07&&ear.maxAt<.1)
   assert.ok(q.warning.peak<.5*ear.peak)
   assert.ok(white.tilt>1.5*trail.tilt&&trail.tilt>1.4*blur.tilt)
   assert.ok(white.late<.4&&blur.late>.6&&wind.late>.93)
   assert.ok(q.trail.left>q.trail.right)
   for(const [mode,peak] of Object.entries(q.silent))assert.ok(peak<.00001,mode+' audible in POV')
   for(const [id,v] of q.dry.entries()){
     assert.ok(v.right>v.left&&v.tail<.00001&&v.peak<.1)
     assert.ok(Math.abs(q.weak[id]/v.peak-.5)<.02)
     assert.ok(q.mix[id].peak<.9&&q.mix[id].rms>3*v.rms)
   }
   console.log('POV',rate,'Hz · pico',q.dry.map(v=>v.peak.toFixed(4)).join(' '),'· canal opuesto',q.early.left,q.second.right)
   const rx=await freezeTest(p,rate)
   for(const [mode,peak] of Object.entries(rx.silent))assert.ok(peak<.0001,mode+' audible in hold')
   for(const q of [rx.bone,rx.tissue]){
     assert.ok(q.peak>.012&&q.peak<.082)
     assert.ok(q.right>q.left&&q.end<.0001)
   }
   assert.ok(rx.bone.tilt>1.15*rx.tissue.tilt&&rx.tissue.late>4*rx.bone.late)
   assert.ok(rx.left.left>rx.left.right&&rx.weak.rms<.65*rx.bone.rms)
   assert.ok(rx.twice<.0001&&rx.fallback>.012)
   console.log('RX',rate,'Hz · pico',rx.bone.peak.toFixed(4),rx.tissue.peak.toFixed(4))
   const runs=[]
   for(const seed of [8712,557,4870,6854]){
     const r=await measure(p,cases,rate,seed)
     runs.push(r)
     for(const [id,v] of Object.entries(r)){
       const silent=['base','still','silent','mute','fxOff','pause','cancel','matOff','matPause','slowOff','slowPause',
         'gripMute','gripOff','gripPause'].includes(id)
       assert.ok(silent?v.peak<.0001:v.peak<1&&v.rms>.0001,rate+' '+id+' level')
       const ambient=['slowFull','slowDry','cut','interrupt'].includes(id)
       if(!silent&&id!=='delay')assert.ok(v.attack>=0&&v.attack<(ambient?90:10),rate+' '+id+' onset')
     }
     assert.ok(r.head.rms>1.6*r.weak.rms&&r.head.right>r.head.left&&r.legacy.left>r.legacy.right)
     assert.ok(r.cross.left>r.cross.right&&r.tap.rms>1.4*r.softTap.rms)
     assert.ok(r.body.bass>r.head.bass+.045&&r.arm.bass>r.guard.bass+.045)
     assert.ok(r.edge.rms<r.glance.rms&&r.glance.rms<r.head.rms*.55&&r.glance.tilt>2*r.head.tilt)
     assert.ok(r.parry.tilt>r.guard.tilt&&r.clash.rms>1.2*r.guard.rms)
     for(const k of ['edge','glance','arm','parry','guard','clash','together'])assert.equal(r[k].cheers,0)
     assert.equal(r.head.cheers,1)
     assert.ok(r.bag.links&&r.sway.links&&!r.dummy.links&&!r.torso.links&&!r.base.links)
     assert.ok(r.skid.rms<.55*r.bag.rms&&r.skid.tilt>r.bag.tilt&&r.dummy.tilt>r.torso.tilt)
     assert.ok(r.board.rms>r.second.rms&&r.second.rms>r.third.rms&&r.tap.rms>r.board.rms)
     assert.ok(r.rope.tilt>r.shoes.tilt&&r.rope.bass<r.shoes.bass*.3)
     assert.ok(Math.abs(r.delay.attack-230)<2)
     assert.ok(r.yield.rms<r.warn.rms&&r.together.cue>.85*r.warn.cue)
     assert.ok(r.reach.left>r.reach.right&&r.hold.right>r.hold.left)
     assert.ok(r.hold.rms>r.reach.rms&&r.hold.bass>r.reach.bass&&r.hold.late>r.reach.late)
     assert.ok(r.exitguard.bass>r.exitside.bass&&r.exitside.tilt>r.exitback.tilt)
     assert.ok(r.exitcounter.rms<r.exitreferee.rms&&r.gripCue.cue>.85*r.warn.cue)
     assert.ok(Math.abs(r.gripCounter.rms/r.head.rms-1)<.1)
     for(const k of ['reach','hold','exitback','exitside','exitguard','exitreferee','exitcounter']){
       assert.equal(r[k].cheers,0)
       assert.ok(r[k].peak<.5*r.head.peak)
     }
     assert.ok(r.canvas.rms>1.7*r.canvasSoft.rms&&r.canvasNear.rms>r.canvas.rms)
     assert.ok(r.canvas.left<r.canvas.right&&r.canvasNear.left>r.canvasNear.right)
     assert.ok(r.canvas.bass>r.head.bass+.08&&r.canvas.late>r.head.late*3)
     assert.ok(r.canvasCue.cue>.85*r.warn.cue&&r.slowCue.cue>.85*r.warn.cue)
     assert.ok(r.slowHead.late>r.head.late*2&&r.slowBody.late>r.body.late*2)
     assert.ok(r.slowHead.right>r.slowHead.left&&r.slowBody.bass>r.slowHead.bass+.04)
     assert.ok(r.slowFull.late>r.cut.late&&r.slowDry.late>.002)
     for(const k of ['cut','interrupt','slowFull','slowDry']){
       assert.ok(r[k].after<.0001,k+' left audio after cut')
       assert.equal(r[k].cheers,0)
     }
   }
   const mean=(id,k)=>runs.reduce((v,r)=>v+r[id][k],0)/runs.length
   assert.ok(mean('low','bass')>mean('bag','bass')+.025)
   assert.ok(mean('heavy','bass')>mean('light','bass')+.025)
   console.log(rate+' Hz',cases.length+' cases x '+runs.length,'peak',Math.max(...runs.flatMap(r=>Object.values(r).map(v=>v.peak))).toFixed(3))
 }
assert.deepEqual(errors,[])
}finally{await browser.close()}
