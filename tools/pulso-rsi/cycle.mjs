// Replays the exact same observations. The only state promoted is a QA
// result, never a change to game code or a GitHub release.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {clips} from './clips.mjs'

const folder=process.env.VIDEO_QA||'qa/pulso-rsi'
const [label,reference]=process.argv.slice(2)
assert.match(label||'',/^[a-z0-9_-]+$/i,'Indicá una versión')
if(reference)assert.match(reference,/^[a-z0-9_-]+$/i)
assert.ok(!existsSync(folder+'/scores-'+label+'.json'),'Elegí otro nombre para conservar el historial')
mkdirSync(folder,{recursive:true})
const scores=name=>JSON.parse(readFileSync(folder+'/scores-'+name+'.json'))
const run=(script,args=[],env={})=>execFileSync(process.execPath,['tools/'+script+'.mjs',...args],{
  env:{...process.env,OFFLINE:'',PUB:'',TAG:label,...env},stdio:'inherit',windowsHide:true
})
const hash=paths=>{
 const h=createHash('sha256')
 for(const file of paths)h.update(readFileSync(file))
 return h.digest('hex')
}
const session={label,reference,time:new Date().toISOString(),checks:[],status:'rejected'}
const stage=(key,fn)=>{session.stage=key;fn();session.checks.push(key)}
try{
 if(clips.some(({id})=>!existsSync(folder+'/'+id+'.json')))stage('MediaPipe',()=>run('pulso-rsi/extract'))
 stage('build',()=>run('build',['--pulso']))
 const files=['docs/Pulso.html','Pulso.html','docs/tracker.js']
 session.build=hash(files)
 writeFileSync(folder+'/game-'+label+'.html',readFileSync(files[0]))
 writeFileSync(folder+'/tracker-'+label+'.js',readFileSync(files[2]))
 stage('regression',()=>run('pulso-rsi/run',reference?[label,reference]:[label]))
 const current=scores(label)
 // A tie is not a win. No loss on any evaluated sequence is allowed
 // by run.mjs. The reserve never participates in choosing a winner.
 const summary=report=>report.results.filter(r=>r.marked&&!r.reserve)
   .reduce((out,r)=>out.map((v,i)=>v+[r.extended,r.B.contacts,r.R.contacts,-r.B.quiet-r.R.quiet][i]),[0,0,0,0])
 session.metrics=summary(current)
 const best=reference&&summary(scores(reference))
 const improved=best&&session.metrics.some((k,i)=>k>best[i])
 stage('legacy',()=>run('test-boxeo',['--duel','--tracked']))
 stage('calibration',()=>run('test-pulso-calibration'))
 stage('ring',()=>run('test-pulso-ring'))
 stage('gym',()=>run('test-pulso-gym'))
 for(const mode of ['bag','ring','open'])stage('video-'+mode,()=>run('pulso-rsi/live',[mode]))
 stage('offline',()=>run('pulso-rsi/live',['bag'],{OFFLINE:'1',TAG:label+'-offline'}))
 assert.equal(hash(files),session.build,'Cambió el ejecutable durante la prueba')
 session.status=!best?'baseline':improved?'candidate':'tie'
 session.stage='review'
 console.log('Resultado técnico',session.status,'· revisar imagen, audio y rendimiento antes de publicar')
}finally{
 appendFileSync(folder+'/cycles.jsonl',JSON.stringify(session)+'\n')
 writeFileSync(folder+'/session-'+label+'.json',JSON.stringify(session,null,2)+'\n')
}
