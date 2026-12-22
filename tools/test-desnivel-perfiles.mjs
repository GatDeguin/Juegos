import assert from 'node:assert/strict'
import {summarize} from './desnivel-observaciones.mjs'
import {applyProfiles} from './desnivel-perfiles.mjs'
import fs from 'node:fs'
import path from 'node:path'

const answer={s:742,view:'chase',reason:'Bici y piloto',choice:'Filmación'}
const poll={version:'demo',kind:'film',id:'prueba',answers:[answer]}
const blind={...poll,id:'otra',kind:'blind',answers:[{...answer,choice:'Después'}]}
const sample=summarize([poll,blind,poll,{...poll,id:'vieja',version:'otra'}],'demo')
assert.deepEqual(sample.film,{trials:1,identified:1})
assert.deepEqual(sample.blind,{trials:1,preferredNew:1})
assert.equal(sample.priorities.length,1)
assert.equal(sample.priorities[0].s,742)
assert.equal(sample.excluded,2)
const session=(id,luma)=>({...poll,id,answers:[{...answer,delta:{luma,contrast:2,chroma:-12,change:1.3}}]})
const hist=summarize([session('a',-8),session('b',2),session('c',-9),session('a',12)],'demo')
assert.deepEqual(hist.differences,[{s:742,view:'chase',sessions:3,median:{luma:-8,contrast:2,chroma:-12,change:1.3}}])
assert.throws(()=>summarize([session('x',500)],'demo'))
assert.throws(()=>summarize([session('x',null)],'demo'))
assert.throws(()=>summarize([{...poll,answers:[answer,answer]}],'demo'))
assert.throws(()=>summarize([{...poll,answers:[{...answer,choice:'Antes'}]}],'demo'))

const base=process.env.DESNIVEL_QA||'qa/desnivel/rsi'
fs.mkdirSync(base,{recursive:true})
const sandbox=fs.mkdtempSync(path.join(base,'prueba-perfiles-'))
const files=['pose','shutter'].map(name=>({path:path.join(sandbox,name),original:'1',next:'2'}))
const write=(i,value)=>fs.writeFileSync(files[i].path,value)
const values=()=>files.map(f=>fs.readFileSync(f.path,'utf8'))
write(0,'1');write(1,'1')
let rebuilt=0
const rollback=()=>rebuilt++
const broken=()=>{throw Error('prueba fallida')}
assert.throws(()=>applyProfiles(files,broken,rollback),/prueba fallida/)
assert.deepEqual(values(),['1','1'])
assert.equal(rebuilt,1)
assert.throws(()=>applyProfiles(files,()=>{write(0,'externo')},rollback),/Cambió/)
assert.deepEqual(values(),['externo','1'])
assert.throws(()=>applyProfiles(files,broken,rollback),/Cambió/)
assert.equal(rebuilt,2)
write(0,'1')
applyProfiles(files,()=>assert.deepEqual(values(),['2','2']),rollback)
assert.deepEqual(values(),['2','2'])
assert.equal(rebuilt,2)
console.log('Perfiles conjuntos, rechazo de errores, edición simultánea y respuestas separadas por versión OK')
