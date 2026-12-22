import assert from 'node:assert/strict'
import {gate,judge,diagnose,uncertainty,panel,compareFootage} from './rasante-cycle.mjs'
import {reviewPage} from './rasante-panel.mjs'
import {streaks} from './test-rasante-rock.mjs'
// A rotated control prevents penalizing vertical joints like horizontal seams.
const pixels=new Uint8ClampedArray(1280*720*4)
for(const horizontal of [true,false]){
 for(let y=0;y<720;y++)for(let x=0;x<1280;x++)pixels[(1280*y+x)*4+1]=((horizontal?y:x)%12)*20
 assert(streaks(pixels).every(area=>area.fraction===(horizontal?1:0)))
}
const version={base:'before',build:'after',web:'page'}
const rows=['A1','B1','B2','A2','B3','A3','A4','B4'].flatMap(tag=>[true,false].map(tracking=>({
 tag,tracking,fps:60,frame95:16.8,hz:25,delay50:68
})))
const config={depth:1.1}
const ok={version,config,fit:{base:version.base,pass:true,trials:Array(32),winner:config,a:{train:23,holdout:29}},
 installed:{build:version.build,drift:.02,b:{train:18,holdout:21}},perf:{version,rows,flags:[]},visual:{version},
 motion:{images:['before','after'],hash:'clips'},room:{hash:'clips',mobile:true,desktop:true}}
const decision={id:'TEST',...gate(ok)}
assert.equal(decision.realFootageVerified,false)
for(const change of [
 {fit:{...ok.fit,pass:false}},
 {installed:{...ok.installed,b:{train:10,holdout:30}}},
 {config:{depth:3}}, {visual:{version:{...version,web:'stale'}}},
 {perf:{...ok.perf,rows:rows.slice(1)}}, {perf:{...ok.perf,flags:[{metric:'hz'}]}},
 {room:{...ok.room,hash:'invalid'}}, {motion:{...ok.motion,images:['before','other']}}
])assert.throws(()=>gate({...ok,...change}))
const report={id:'TEST',base:'before',build:'after',test:'preferencia entre versiones',votes:['A','B','A'].map((firstSource,i)=>({
 scene:'scene'+i,firstSource,choice:['B','A','='][i]
}))}
assert.equal(judge(decision,report).balance,2)
for(const v of report.votes)v.choice='='
assert.equal(judge(decision,report).balance,0)
for(const v of report.votes)v.choice=v.firstSource
assert.equal(judge(decision,report).balance,-3)
assert.throws(()=>judge(decision,{...report,build:'stale'}))
assert.throws(()=>judge(decision,{...report,test:'identificación con video local'}))
const local={...report,test:'identificación con video local'}
assert.equal(diagnose(decision,[local]).scenes[0].correct,1)
assert.throws(()=>diagnose(decision,[report]))
const once={...local,batchId:'1'.repeat(32)}
assert.throws(()=>diagnose(decision,[once,once]))
const identified=diagnose(decision,[once,{...local,batchId:'2'.repeat(32)}])
assert.equal(identified.scenes[0].correct,2)
assert.equal(identified.withoutSessionId,0)
assert.equal(identified.scenes[0].wilson95[0],uncertainty(2,2)[0])
assert(uncertainty(1,1)[0]<.21&&uncertainty(98,100)[0]>.92)
assert(uncertainty(5,10)[0]<.5&&uncertainty(5,10)[1]>.5)
assert.throws(()=>uncertainty(2,1))
assert.throws(()=>judge(decision,{...report,base:'different'}))
const traces={images:['before','after'],scenes:report.votes.map(({scene},i)=>({label:scene,
 camera:i===0?'pov':'chase',stations:Array.from({length:48},(_,j)=>1390+2*j)}))}
const pref={...report,batchId:'c'.repeat(32),votes:report.votes.map((v,i)=>({...v,
 choice:i===0?'B':'=',pin:i===0?{side:'B',frame:23,x:130,y:280}:null}))}
const results=panel(decision,traces,[pref])
assert.deepEqual(results.rounds,{current:1,previous:0,tied:0})
assert.equal(results.scenes[0].marks[0].station,1436)
assert.equal(results.scenes[0].marks[0].source,'current')
const fakeRoom='const data='+JSON.stringify({id:'TEST',images:traces.images,scenes:traces.scenes.map(s=>({
 label:s.label,takes:[0,1].map(()=>Array(48).fill('data:image/jpeg;base64,AA=='))
}))})+'\n'
results.scenes[0].marks[0].cue='<label>'
const page=reviewPage(fakeRoom,results)
assert(page.includes('&lt;label&gt;')&&page.includes('Cuadro 24 de 48'))
assert.throws(()=>reviewPage(fakeRoom.replace('TEST','wrong'),results))
assert.throws(()=>panel(decision,traces,[pref,pref]))
assert.throws(()=>panel(decision,traces,[{...pref,votes:pref.votes.map(r=>({...r,pin:{x:2,y:9,side:'A',frame:48}}))}]))
const marked=diagnose(decision,[{...once,votes:[pref.votes[0]]}],traces)
assert.equal(marked.scenes[0].marks[0].source,'current')
const probes=[1,2,3,4,5,6].map(s=>[s])
function sample(values){
 const metrics=n=>({total:n,light:n,detail:n,color:n})
 return {average:metrics(values.reduce((a,b)=>a+b)/6),rows:values.map((v,i)=>({s:i+1,...metrics(v)}))}
}
const audit=B=>compareFootage({probes,scores:{A:sample([8,8,8,8,8,8]),B}})
assert(audit(sample([1,2,3,4,5,9])).passed)
assert(!audit(sample([1,1,9,9,9,9])).passed)
assert(!audit(sample([7,7,7,7,7,17])).passed)
assert.throws(()=>audit({...sample([2,2,2,2,2,2]),average:{total:NaN}}))
console.log('Bucle · aislamiento de versiones, regresiones, votación y empate verificados')
