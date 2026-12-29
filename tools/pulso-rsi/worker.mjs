// Exercise the shipped worker's scheduling and failure paths without a
// physical camera. Real MediaPipe inference is covered by live.mjs.
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

const source=readFileSync('docs/tracker.js','utf8')

async function exercise(role,fault,failModel){
  const fails=kind=>!failModel||failModel===kind
  const messages=[],models=[],runs=[],closed=[]
  const stub=kind=>({
    async createFromOptions(files,{baseOptions:{delegate}}){
      const tag=kind+'-'+delegate
      models.push(tag)
      if(delegate==='GPU'&&fault==='setup'&&fails(kind))throw Error('GPU setup failed')
      return {
        detectForVideo(image,time){
          runs.push([tag,time])
          if(delegate==='GPU'&&fault==='runtime'&&fails(kind))throw Error('GPU unavailable')
          return {landmarks:[],faceLandmarks:[]}
        },
        close(){closed.push(tag)}
      }
    }
  })
  const self={
    location:{href:'https://example.invalid/tracker.js?ring=4'},
    vision:{FilesetResolver:{forVisionTasks:async()=>({})},PoseLandmarker:stub('pose'),
      HandLandmarker:stub('hand'),FaceLandmarker:stub('face')}
  }
  if(fault!=='unsupported')self.OffscreenCanvas=class {}
  runInNewContext(source,{self,URL,importScripts(){},postMessage:m=>messages.push(m)})
  await self.onmessage({data:{role}})
  await new Promise(f=>setImmediate(f))
  assert.ok(messages[0]?.ready,JSON.stringify(messages))
  for(let frame=1;frame<=8;frame++){
    let closed=0
    await self.onmessage({data:{time:frame*40,image:{close:()=>closed++}}})
    assert.equal(closed,1)
    assert.equal(messages.length,frame+1)
    assert.equal(messages.at(-1).time,frame*40,JSON.stringify(messages.at(-1)))
  }
  return {messages,models,runs,closed}
}
const gpu=await exercise('strike')
assert.deepEqual(gpu.models,['pose-GPU'])
assert.equal(gpu.runs.length,8)
for(const fault of ['setup','runtime','unsupported']){
  const {messages,models,runs,closed}=await exercise('strike',fault)
  assert.equal(models.at(-1),'pose-CPU')
  assert.equal(runs.filter(([k])=>k==='pose-CPU').length,8)
  if(fault==='runtime'){
    assert.deepEqual(closed,['pose-GPU'])
    assert.equal(messages[1].delegate,'CPU')
    assert.deepEqual(runs.slice(0,2),[['pose-GPU',40],['pose-CPU',40]])
  }else assert.equal(messages[0].delegate,'CPU')
}
const secondary=await exercise('corner')
assert.deepEqual(secondary.models,['hand-CPU','face-CPU'])
assert.equal(secondary.runs.filter(([k])=>k==='face-CPU').length,2)
assert.equal(secondary.runs.filter(([k])=>k==='hand-CPU').length,8)
// On small devices all three models share one worker and one image.
for(const fault of [null,'setup','runtime','unsupported']){
  for(const kind of ['hand','pose',null]){
    const {messages,models,runs,closed}=await exercise('boxing',fault,kind)
    assert.equal(runs.filter(([name])=>name==='face-CPU').length,2)
    for(const name of ['hand','pose']){
      const fails=fault==='unsupported'||!!fault&&(!kind||kind===name)
      assert.ok(models.includes(name+(fails?'-CPU':'-GPU')))
      const calls=runs.filter(([k])=>k.startsWith(name))
      if(fails&&fault==='runtime'){
        assert.ok(closed.includes(name+'-GPU'))
        assert.deepEqual(calls.shift(),[name+'-GPU',40])
        assert.equal(messages[1].delegate,name==='pose'||!kind?'CPU':undefined)
      }
      assert.deepEqual(calls,Array.from({length:8},(_,i)=>[name+(fails?'-CPU':'-GPU'),(i+1)*40]))
    }
  }
}
for(const role of ['hands','view','all','ring']){
  const {models}=await exercise(role)
  assert.ok(!models.some(k=>k.endsWith('GPU')))
  if(role==='hands')assert.deepEqual(models,['hand-CPU'])
  if(role==='view'||role==='ring')assert.deepEqual(models,['face-CPU','pose-CPU'])
}
console.log('Worker · GPU, CPU, recuperación del mismo cuadro, liberación y canales compartidos OK')
