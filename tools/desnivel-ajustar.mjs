import fs from 'node:fs'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {config,propose} from './desnivel-exposicion.mjs'

// node tools/desnivel-ajustar.mjs <medición inicial> <primera propuesta> [máximo de rondas]
const [initial,first,limit='1']=process.argv.slice(2)
const cycle=process.env.DESNIVEL_CICLO||'fidelidad'
for(const id of [initial,first,cycle])assert.match(id||'',/^[a-zA-Z0-9_-]+$/)
assert.match(limit,/^(?:[1-9]|1[0-2])$/,'Elegí de 1 a 12 propuestas por ciclo.')
const root='qa/desnivel/rsi/'+cycle+'/'
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const run=(task,...args)=>{
  const p=spawnSync(process.execPath,['tools/'+task+'.mjs',...args],{stdio:'inherit'})
  if(p.error)throw p.error
  assert.equal(p.status,0,task)
}
let last=initial
for(let i=1;i<=Number(limit);i++){
  const next=i===1?first:first+'-'+i
  const a=root+last+'/',b=root+next+'/'
  assert.ok(!fs.existsSync(b),'El destino ya existe. Elegí otra identificación.')
  // Evitar mezclar una versión editada con mediciones de otra compilación.
  for(const file of fs.readdirSync('src/desnivel',{recursive:true})){
    const current='src/desnivel/'+file
    if(!fs.statSync(current).isFile())continue
    assert.ok(fs.readFileSync(current).equals(fs.readFileSync(a+'src/'+file)),
      'Cambió '+file+'. Capturá una nueva línea de base.')
  }
  const settings=propose(a)
  const prev=read(config)
  if(Object.keys(settings).every(k=>settings[k]===prev[k])){
    console.log('Sin mejoras previstas por encima del margen. Conservar el perfil vigente.')
    break
  }
  if(!evaluate(a,b,last,next,settings))break
  last=next
}
console.log('Perfil elegido',root+last)

function evaluate(a,b,last,next,settings){
  const prev=fs.readFileSync(config,'utf8')
  const proposal=JSON.stringify(settings,null,2)+'\n'
  let accept=false
  try{
    fs.writeFileSync(config,proposal)
    run('desnivel-fidelidad',next,'--contra',last)
    const {all,regressions}=read(b+'balance.json')
    const previous=read(a+'percepcion.json'),candidate=read(b+'percepcion.json')
    const worse=regressions.filter(id=>{
      const i=candidate.findIndex(x=>x.shot===id)
      return candidate[i].tone-previous[i].tone>1||candidate[i].spatial-previous[i].spatial>1
    })
    // The tram and bridge approaches are outside the training regions.
    const holdout=['144p','750p','750t','751s','950p','1098t','1260p']
    const stable=candidate.every((r,i)=>!holdout.includes(r.shot)||
      (Math.abs(r.tone-previous[i].tone)<.5&&Math.abs(r.spatial-previous[i].spatial)<.5))
    const keep=stable&&!worse.length&&all.a.tone-all.b.tone>.25&&all.b.spatial<=all.a.spatial
    const decision={last,next,settings,all,worse,stable,keep}
    fs.writeFileSync(b+'decision.json',JSON.stringify(decision,null,2))
    console.log(decision)
    accept=keep
    return accept
  }finally{
    if(!accept&&fs.readFileSync(config,'utf8')===proposal){
      fs.writeFileSync(config,prev)
      run('desnivel')
    }
  }
}
