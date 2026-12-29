import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'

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

 const kinds=['pads','double','tension','step','cue']
 const cases=[
   ...kinds.flatMap(kind=>[
     [kind,kind,{}],[kind+'L',kind,{side:-1,high:false}],
     [kind+'Soft',kind,{power:.23,side:0}],[kind+'Dry',kind,{fallback:true}],
     [kind+'Cue',kind,{lastCue:true}],[kind+'Zero',kind,{power:0}]
   ]),
   ['off','pads',{mute:true}],['fxOff','double',{noFx:true}],
   ['invalid','step',{side:NaN}],['badForce','pads',{power:NaN}],['unknown','xxxx',{}],
   ['disposed','pads',{dispose:true}],['limit','double',{power:9}],
   ...['menu','pause','fight'].map(venue=>[venue,'double',{venue}]),
   // Actual lead and trailing steps, target cue and elastic return.
   ['lead','step',{power:.68}],['trail','step',{power:.43,side:-1}],
   ['prompt','cue',{power:.38,high:false}],['return','tension',{power:.77}],
   ['cut','tension',{cancel:true}],['harbor','pads',{harbor:true}],
   ['warn','cue',{warn:true,power:0}],['overlap','pads',{warn:true}],
   ['pair','pads',{pair:true}]
 ]
 for(const rate of [44100,48000]){
   const runs=[]
   for(const seed of [8712,557,4870,6854]){
     const rows=await p.evaluate(async({cases,rate,seed})=>{
       const results={}
       for(const [id,kind,opt] of cases){
         let state=seed
         Math.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
         const ac=new OfflineAudioContext(2,Math.ceil(rate*.74),rate),m=new Mixer(ac),club=m.club
         clearInterval(m.pollId)
         await club.ready
         if(!club.bank?.hit1)throw Error('pulso-fx failed to decode')
         if(opt.fallback)club.bank=null
         Y.harbor=!!opt.harbor
         m.mix(opt.mute?0:.85,0,opt.noFx?0:.89)
         m.scene(opt.venue??'gym',.3)
         // Keep the actual stereo wall returns. Exclude the continuous loops.
         for(const g of [...club.levels,m.bed]){
           g.gain.cancelScheduledValues(0)
           g.gain.value=0
         }
         club.links=club.cheer=club.bell=()=>{throw Error(id+' played a chain, crowd or bell')}
         const mark=ac.suspend(.24),output=ac.startRendering()
         await mark
         const start=Math.round(ac.currentTime*rate)
         if(opt.warn)m.event('warn',0,1)
         if(opt.lastCue)m.lastCue=ac.currentTime
         const cue=m.lastCue
         if(opt.dispose)club.disposed=true
         // Compare the actual command values at the force limit. Independent
         // OfflineAudioContext renders can differ by a few float32 ULPs.
         const layers=[]
         if(id==='limit'||id==='double')for(const name of ['recorded','material']){
           const original=club[name]
           club[name]=function(...args){layers.push([name,...args]);return original.apply(this,args)}
         }
         club.circuit(kind,opt.power??1.55,opt.side??1,opt.high??true)
         if(opt.pair){
           club.circuit('pads',1.55,-1,false)
           club.circuit('step',1,-1)
           club.circuit('cue',1,0)
         }
         if(cue!==m.lastCue)throw Error('Training stole the warning channel')
         const voices=club.active.size
         if(opt.cancel){
           const cut=ac.suspend(start/rate+.024)
           await ac.resume();await cut
           m.scene('pause',0)
           club.circuit('pads',1.55,1)
         }
         await ac.resume()
         const b=await output,L=b.getChannelData(0),R=b.getChannelData(1)
         let peak=0,left=0,right=0,energy=0,diff=0,last=0,attack=-1,after=0,s=0,c=0
         for(let i=start;i<b.length;i++){
           const l=L[i],r=R[i],a=Math.max(Math.abs(l),Math.abs(r))
           const mono=(l+r)/2,t=(i-start)/rate
           if(!Number.isFinite(mono))throw Error(id+' has non-finite output')
           peak=Math.max(peak,a)
           if(attack<0&&a>.005)attack=t*1000
           left+=l*l;right+=r*r;energy+=mono*mono;diff+=(mono-last)**2;last=mono
           if(t>.134)after=Math.max(after,a)
           // Recover the first warning tone while the glove is still moving.
           if(t<.08&&opt.warn){s+=mono*Math.sin(2*Math.PI*740*t);c+=mono*Math.cos(2*Math.PI*740*t)}
         }
         results[id]={peak,attack,left,right,voices,after,layers,rms:Math.sqrt(energy/(b.length-start)),
           tilt:Math.sqrt(diff/(energy||1)),cue:Math.hypot(s,c)}
       }
       return results
     },{cases,rate,seed})
     runs.push(rows)
     for(const [id,v] of Object.entries(rows)){
       const silent=['off','fxOff','menu','pause','fight','invalid','badForce','disposed','unknown'].includes(id)||id.endsWith('Zero')
       assert.ok(silent?v.peak<1e-4:v.peak<.96&&v.rms>1e-4,rate+' '+id+' level')
       if(silent&&!['off','fxOff'].includes(id))assert.equal(v.voices,0,id)
       const cord=id.startsWith('tension')||id==='return'||id==='cut'
       if(!silent)assert.ok(v.attack>=0&&v.attack<(cord?26:7),id+' onset')
     }
     for(const k of kinds){
       const main=rows[k],low=rows[k+'L'],soft=rows[k+'Soft']
       assert.ok(main.right>main.left&&low.left>low.right,k+' stereo side')
       assert.ok(main.rms>1.65*soft.rms,k+' response to force')
       assert.ok(rows[k+'Cue'].rms<.45*main.rms,k+' warning priority')
     }
     assert.ok(rows.double.layers.length>=3)
     assert.deepEqual(rows.limit.layers,rows.double.layers)
     assert.ok(Math.abs(rows.limit.peak-rows.double.peak)<2e-6,'Rendered peak at force limit')
     assert.ok(rows.cut.after<1e-4&&rows.cue.after<1e-4)
     assert.ok(rows.overlap.cue>.85*rows.warn.cue&&rows.warn.cue>0)
     assert.ok(rows.cue.rms<rows.step.rms&&rows.tension.rms<rows.double.rms)
     assert.ok(rows.lead.rms>rows.trail.rms&&rows.trail.rms>rows.prompt.rms)
     assert.ok(rows.return.rms<rows.double.rms*.5)
     assert.ok(rows.pair.voices>rows.pads.voices&&rows.pair.voices<=28)
   }
   const tilt=id=>runs.reduce((s,r)=>s+r[id].tilt,0)/runs.length
   assert.ok(tilt('pads')>tilt('double')*1.1)
   for(const k of ['pads','double'])assert.ok(tilt(k)>tilt(k+'L'),k+' upper vs lower target')
   console.log(rate+' Hz',cases.length+' cases x '+runs.length,'peak',Math.max(...runs.flatMap(r=>Object.values(r).map(v=>v.peak))).toFixed(3))
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
