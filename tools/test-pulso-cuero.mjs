// node tools/test-pulso-cuero.mjs [--listen=dry|ring|terrace|canvas] [--optimize|--count]
// Render the real mix and both stadium banks in memory; no device output.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import {resolveContact} from '../src/vision/strike-contact.mjs'
import {Duel} from '../src/vision/duel.mjs'

import {knockdown} from '../src/knockdown-view.js'
import * as physics from '../src/vision/ring.mjs'
const code=readFileSync('src/base/pu.js','utf8')
const Fight=new Function('JuegosTV',code.slice(code.indexOf('var Ge ='),code.indexOf('var Uh ='))+'return Yr')(physics)
function ending(id,action=514){
 const f=new Fight({rival:id,mode:'campaign',seconds:120,rounds:3,difficulty:1,seed:501,
   duel:1,arm3d:1,respuesta:1,cuerpo:1,contacto:1,esquina:1,distancia:1,amarre:1,cartel:1,cuentaPropia:1,cima:1})
 f.resume();f.enemy.hp=1;f.open=33
 for(let i=0;i<50&&f.state==='fight';i++)f.step(i===9?action:0)
 if(f.state!=='count'||f.down!=='enemy')throw Error('sin derribo '+id)
 const hit=f.duel.last,kind=f.events.find(e=>e.blow),counts=[]
 let canvas
 for(let i=0;i<=110;i++){
   const fall=knockdown(f,null,0,false)
   if(!canvas&&fall.age>=fall.impactFrame)canvas={tick:i,energy:Math.min(1,.46+.44*hit.force),x:.5+fall.hip[0]*.28}
   for(const e of f.events)if(e.kind==='count')counts.push({tick:i,value:+e.value})
   f.step(0)
 }
 assert.ok(canvas&&canvas.tick>18&&canvas.tick<35)
 assert.deepEqual(counts.map(c=>c.tick),[30,60,90])
 return {id,canvas,counts,hit:kind?.blow,who:kind?.kind}
}

function strike(zone,normal=3.525,tangent=0,target=[0,0,0]){
  const blocked=zone==='glove'||zone==='arm',high=zone!=='body'
  const f={frame:1,opts:{contacto:1,rival:0,difficulty:1},player:{side:1,high,action:'idle'},enemy:{action:'idle',side:-1,stamina:100,hp:100,maxHp:100}}
  const hit={zone,normal:[0,0,-1],point:[.05,high?1.66:1.39,.8],blocked,power:1}
  const speed=Math.hypot(tangent,normal)
  Object.assign(hit,resolveContact(hit,[tangent,0,normal],target,true),{speed,direction:[tangent/speed,0,normal/speed]})
  return new Duel(f).receive(f,hit,blocked,false)
}

const sequence=[
 [.25,'land',strike('head',3.8),.64],
 [.74,'land',strike('body',4.97),.33],
 [1.24,'land',strike('head',.84,3.96),.38],
 [1.67,'block',strike('arm',4.7),.59],
 [2.08,'block',strike('glove',4.64),.41],
 [2.52,'parry',strike('glove',3.54,0,[2.4,0,0]),.65],
 [2.91,'parry',strike('glove',4.51,0,[0,0,-2]),.54],
 [3.37,'hurt',strike('body',4.9),.46],
 [3.85,'counter',strike('head',5.9),.69],
 [4.06,'land',strike('body',5.1),.39],
 [4.29,'counter',strike('head',5.2),.54]
]
assert.deepEqual(sequence.slice(0,7).map(v=>v[2].contact),['clean','clean','glance','guard','guard','parry','clash'])
const counting=process.argv.includes('--count')
const optimize=process.argv.includes('--optimize')
const listen=process.argv.find(a=>a.startsWith('--listen='))?.slice(9)
if(listen)assert.ok(['ring','terrace','dry','canvas'].includes(listen))
const fx=buildSync({entryPoints:['src/puerto/sound.js'],format:'iife',globalName:'JuegosTV',bundle:true,write:false}).outputFiles[0].text
const source=code
const graph=source.slice(source.indexOf('  var jo = (i)'),source.indexOf('  var Y = hd()'))
assert.match(graph,/club = new JuegosTV\.BoxingAudio/)
const data=readFileSync('src/props/pulso-fx.mp3').toString('base64')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-gpu']})
try{
 const p=await browser.newPage({offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addScriptTag({content:fx+';const PULSO_FX='+JSON.stringify(data)+',Y={harbor:false};'+graph+';window.Mixer=qc;'})
 const result=await p.evaluate(async({listen,sequence,optimize,counting,landings})=>{
   async function run(mode,rival,rate,random=517){
     Math.random=()=>((random=Math.imul(random,1664525)+1013904223>>>0)/4294967296)
     const c=new OfflineAudioContext(2,rate*6,rate),m=new Mixer(c),club=m.club
     clearInterval(m.pollId)
     await club.ready
     m.mix(.85,0,.89)
     const prep=rival<0
     club.audience({mode:prep?'practice':'campaign',rival})
     m.scene('fight',.5)
     const dry=mode==='dry'||mode==='cueOnly'
     if(dry){
       club.cheer=()=>{}
       for(const layer of [...club.levels,m.bed]){
         layer.gain.cancelScheduledValues(0)
         layer.gain.value=0
       }
     }
     const start=.58,events=mode==='terrace'||mode==='voice'?[[.51,'swell',.5],[2.76,'swell',1]]:sequence
     const first=c.suspend(start),play=c.startRendering()
     await first
     let peakVoices=0,refused=0
     const sample=club.sample.bind(club)
     club.sample=(...args)=>{
       const ok=sample(...args)
       if(!ok)refused++
       peakVoices=Math.max(peakVoices,club.active.size)
       return ok
     }
     const wait=async dt=>{
       const mark=c.suspend(start+dt)
       await c.resume();await mark
     }
     for(const [t,kind,hit,x] of events){
       await wait(t)
       if(mode==='voice')m.voiceFocus(t<2)
       if(t===3.85&&(mode==='cueOnly'||mode==='cue'))m.event('warn',0,1)
       if(mode==='cueOnly')continue
       if(kind==='swell')club.cheer(c.currentTime,hit)
       else club.contact('boxing',x,kind,hit)
     }
     await wait(4.99)
     m.scene('pause',0)
     await c.resume()
     const b=await play
     return {L:b.getChannelData(0).subarray(Math.round(start*rate)),R:b.getChannelData(1).subarray(Math.round(start*rate)),peakVoices,refused,rate}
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

   async function fall(test,hz,omit=false,solo=false){
     const {id,hit,who,canvas,counts}=test
     let dice=5435971
     Math.random=()=>((dice=Math.imul(dice,1664525)+1013904223>>>0)/4294967296)
     const c=new OfflineAudioContext(2,Math.ceil(hz*2.41),hz),m=new Mixer(c),club=m.club
     clearInterval(m.pollId)
     await club.ready
     m.mix(.85,0,.89)
     club.audience({mode:'campaign',rival:id})
     m.scene('fight',.85)
     if(solo)for(const layer of [...club.levels,m.bed]){
       layer.gain.cancelScheduledValues(0)
       layer.gain.value=0
     }
     const start=.42
     const first=c.suspend(start),render=c.startRendering()
     await first
     if(!solo){
       m.event('down',1,1)
       club.contact('boxing',.5+.59*hit.point[0],who,hit)
     }
     for(const row of [canvas,...counts].sort((a,b)=>a.tick-b.tick)){
       const target=c.suspend(start+row.tick/60)
       await c.resume();await target
       if(row===canvas){
         if(!solo)club.canvas(false,canvas.energy,canvas.x)
       }else if(!omit)m.event('count',row.value,1)
     }
     await c.resume()
     const b=await render
     return {L:b.getChannelData(0),R:b.getChannelData(1),rate:hz}
   }
   if(counting){
     function signal(full,bed,solo,t){
       let a=0,b=0,d=0,z=0,band=0,cross=0
       for(let i=Math.floor(t*full.rate);i<(t+.15)*full.rate;i++){
         const x=.5*(full.L[i]+full.R[i]),y=.5*(bed.L[i]+bed.R[i])
         const u=.5*(solo.L[i]+solo.R[i])
         a+=(x-y)**2;b+=y*y;d+=u*u;z+=(x-y)*u;band+=y*u;cross+=x*u
       }
       const db=x=>+(10*Math.log10(x)).toFixed(2)
       return [db(a/b),db(a/d),+(z/d).toFixed(3),+(cross/d).toFixed(3),+(band/d).toFixed(3)]
     }
     const rows=[]
     for(const rate of [44100,48000])for(const event of landings){
       const full=await fall(event,rate)
       const bed=await fall(event,rate,true)
       const solo=await fall(event,rate,false,true)
       const values=event.counts.map(({tick})=>signal(full,bed,solo,.42+tick/60))
       rows.push([event.id,rate,event.canvas.tick,...values])
     }
     return rows
   }
   if(listen==='canvas')return 'data:audio/wav;base64,'+wave(await fall(landings.at(-1),48000))
   if(listen)return 'data:audio/wav;base64,'+wave(await run(listen,17,48000))
   function stats(r,a,b){
     let peak=0,n=0,en=0,deep=0,snap=0,mid=0,v=0,d=0,e=0
     const lp=f=>1-Math.exp(-2*Math.PI*f/r.rate)
     const floor=lp(168),band=lp(1670),skin=lp(330)
     for(let i=Math.round(a*r.rate);i<Math.round(b*r.rate);i++){
       const l=r.L[i],h=r.R[i],x=(l+h)*.5
       peak=Math.max(peak,Math.abs(l),Math.abs(h))
       v+=floor*(x-v);d+=band*(x-d);e+=skin*(x-e)
       en+=x*x;deep+=v*v;snap+=(x-d)**2;mid+=(d-e)**2;n++
     }
     const db=s=>+Math.max(-140,10*Math.log10(s/n)).toFixed(2)
     return {db:db(en),low:db(deep),mid:db(mid),snap:db(snap),peak:+peak.toFixed(6)}
   }
   function warning(r){
     let x=0,y=0
     for(let j=Math.round(3.856*r.rate);j<3.906*r.rate;j++){
       const phase=j*2*Math.PI*740/r.rate
       x+=Math.cos(phase)*r.R[j];y+=Math.sin(phase)*r.R[j]
     }
     return Math.hypot(x,y)
   }
   if(optimize){
     // Use every glove take at normal and higher load. Judge at the
     // master in mono to reveal cancellation with the recorded attack.
     const ref=JuegosTV.weightResponse
     const group={head:[.25,3.85],body:[.74,3.37]}
     const training=[517,471,4782,5019],test=[733,810,1629,3917]
     const original={head:ref.head,body:ref.body}
     async function evaluate(setting,seeds,rate=48000){
       Object.assign(ref,setting)
       const values={head:[],body:[]}
       for(const seed of seeds){
         const dry=await run('dry',17,rate,seed)
         for(const k in group)for(const at of group[k]){
           const r=stats(dry,at,at+.159),t=stats(dry,at+.031,at+.146)
           values[k].push([r.low,t.low,r.db,r.peak,r.mid,r.snap])
         }
       }
       return values
     }
     const neutral={head:[0,0,1],body:[0,0,1]}
     const clean=await evaluate(neutral,training)
     function score(values,base,isHead){
       const gain=isHead?.8:1.75
       let cost=0,drop=0,low=0,level=0,peak=0
       for(let j=0;j<values.length;j++){
         const row=values[j],b=base[j],d=row[0]-b[0],late=row[1]-b[1],total=row[2]-b[2]
         const crest=20*Math.log10(row[3])-row[2]
         // Penalise cancelling the thump or hiding the attack. Keep
         // headroom and actual hit weight separate from overall level.
         const bad=Math.max(0,-d,-late*.5)
         const gainError=Math.abs(gain-d)
         cost+=gainError+bad*4+.14*Math.abs(gain*1.5-late)+
             1.6*Math.max(0,total-gain-.4)+30*Math.max(0,row[3]-.799)+
             2*Math.max(0,crest-23,12-crest)+Math.max(0,b[4]-row[4]-.36,b[5]-row[5]-.19)
         drop=Math.min(drop,d);low+=d;level+=total;peak=Math.max(row[3],peak)
       }
       return [cost/values.length,low/values.length,drop,level/values.length,peak].map(v=>+v.toFixed(4))
     }
     let s=519865
     const roll=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
     const best={},start={},losses={head:[],body:[]}
     for(let i=0;i<=100;i++){
       const row=i===0?original:{
         head:[.006+roll()*.018,.097+roll()*.102,.963+roll()*.41],
         body:[.007+roll()*.021,.156+roll()*.152,.84+roll()*.31]
       }
       for(const k in row)row[k]=row[k].map(v=>+v.toFixed(5))
       const values=await evaluate(row,training)
       for(const k in values){
         const result=score(values[k],clean[k],k==='head')
         losses[k].push(result[0])
         if(i===0)start[k]=result
         if(!best[k]||best[k].score[0]>result[0])best[k]={score:result,settings:row[k],step:i}
       }
     }
     const choice={head:best.head.settings,body:best.body.settings}
     const held={}
     for(const hz of [44100,48000]){
       const base=await evaluate(neutral,test,hz)
       const before=await evaluate(original,test,hz),after=await evaluate(choice,test,hz)
       const compare=(data,k)=>score(data[k],base[k],k==='head')
       held[hz]={}
       for(const k in group)held[hz][k]=[compare(before,k),compare(after,k)]
     }
     return {start,best,held,n:losses.head.length}
   }
   const all=[]
   for(const rate of [44100,48000]){
     const dry=await run('dry',17,rate)
     const hits=sequence.slice(0,9).map(([t])=>stats(dry,t,t+.156))
     const stands=[]
     for(const rival of [-1,0,9,17]){
       const r=await run('terrace',rival,rate)
       stands.push([stats(r,.07,.47).db,stats(r,.61,1.55).db,stats(r,3.31,4.61).db])
     }
     // Engage the coach's real ducking path without recording any speech.
     const voice=await run('voice',17,rate)
     const reserve=stands.at(-1)[1]-stats(voice,.61,1.55).db
     const recovery=stands.at(-1)[2]-stats(voice,3.31,4.61).db
     const cue=warning(await run('cue',17,rate))/warning(await run('cueOnly',17,rate))
     let peak=0,voices=0,refused=0,tail=0,room
     for(const seed of [517,471,4782,5019,733,810,1629,3917]){
       const r=await run('ring',17,rate,seed)
       peak=Math.max(peak,stats(r,0,4.99).peak)
       voices=Math.max(voices,r.peakVoices)
       refused+=r.refused
       tail=Math.max(tail,stats(r,5.23,5.40).peak)
       room=stats(r,0,4.99).db
     }
     all.push({rate,hits,stands,peak,voices,refused,tail,room,cue,reserve,recovery})
   }
   return all
 },{listen,sequence,optimize,counting,landings:counting||listen==='canvas'?Array.from({length:18},(_,id)=>ending(id)):[]})
 assert.deepEqual(errors,[])
 if(listen)console.log(result)
 else if(counting){
   assert.equal(result.length,36)
   for(const hz of [44100,48000]){
     const rows=result.filter(v=>v[1]===hz)
     assert.equal(rows.length,18)
     // The signal is the full bus minus an otherwise identical landing.
     // Check level against audience+canvas and correlation to isolated cue.
     for(const [id,,,first,second,third] of rows){
       for(const [j,[margin,gain,signal,mixed]] of [first,second,third].entries()){
         assert.ok(margin>(j?0:-2)&&Math.abs(gain)<.5&&signal>.93&&mixed>.88,'count '+[hz,id,j+1,margin,gain,signal,mixed])
       }
     }
     const range=x=>[Math.min(...x),Math.max(...x)]
     console.log(hz,'canvas',range(rows.map(row=>row[2])))
     for(let j=0;j<3;j++)console.log(j+1,...[0,1,2,3,4].map(i=>range(rows.map(r=>r[j+3][i]))))
   }
 }else if(optimize){assert.equal(result.n,101);console.log(JSON.stringify(result))}
 else{
   for(const {hits,stands,peak,voices,refused,tail,cue,reserve,recovery} of result){
     const [head,body,skim,arm,glove,parry,clash]=hits
     // Dry head and torso should carry both low mass and 330–1670 Hz
     // detail. The glancing hit slides without their low-frequency load.
     for(const hit of [head,body]){
       assert.ok(hit.mid>-37&&hit.low>-32&&hit.peak<.86)
       assert.ok(skim.low<hit.low-15&&skim.db<hit.db-7)
     }
     assert.ok(skim.snap>skim.low&&clash.db>glove.db+2&&parry.db<glove.db-2)
     assert.ok(arm.low>arm.snap+3&&glove.snap>glove.low-7)
     for(const [i,row] of stands.entries()){
       if(i>0)for(let j=0;j<3;j++)assert.ok(row[j]>stands[i-1][j]+2)
     }
     const final=stands.at(-1)
     assert.ok(final[1]>final[0]+2&&final[2]>final[1]+2&&final[2]<-19)
     assert.ok(reserve>2.8&&Math.abs(recovery)<.35&&cue>.84&&cue<1.18)
     assert.ok(peak<.86&&tail<.0001&&voices<28&&refused===0)
   }
   console.log(JSON.stringify(result))
 }
}finally{await browser.close()}
