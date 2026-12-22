// Control final del juego y la evidencia antes de dar una vuelta por terminada.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
export function validarEntrega(label,previa,reuse){
  assert.match(label,/^[\w-]+$/)
  const root=(process.env.LIZA_REPORTS||'informes/liza')+'/'+label+'/'
  const read=file=>JSON.parse(fs.readFileSync(root+file+'.json','utf8'))
  const entrada=read('pruebas')
  const current=hash('docs/Liza.html'),offline=hash('Liza-Offline.html')
  assert.equal(current,entrada.trace.hash)
  assert.equal(hash(previa),entrada.antes.sha256)
  assert.ok(entrada.trace.applied&&entrada.trace.accepted)
  const run=(tool,...args)=>execFileSync(process.execPath,['tools/'+tool+'.mjs',label,...args],{stdio:'inherit'})
  run('liza-secuencia',previa,'docs/Liza.html',...(reuse?['--reusar='+reuse]:[]))
  run('liza-uso')
  const {trace,antes,ahora,reservaAhora}=read('pruebas')
  const {usage,errors}=read('uso')
  const {motion}=read('movimiento')
  assert.equal(hash('docs/Liza.html'),current)
  assert.equal(hash('Liza-Offline.html'),offline)
  assert.equal(current,ahora.sha256)
  assert.equal(current,reservaAhora.sha256)
  assert.deepEqual(errors,[])
  assert.deepEqual(usage.map(x=>x.game),['Liza-Offline.html','Liza.html'])
  assert.ok(usage.every(x=>x.ok&&x.match&&x.photo&&x.triangles<=30000))
  assert.ok(motion.count===48&&motion.head<.001&&motion.blade<.001)
  for(const [id,serie] of [['antes',antes],['ahora',ahora]]){
    const names=serie.captures.map(x=>x.name+'.jpg')
    if(trace.macro)names.push('detalle.jpg')
    if(trace.rostroFinal)for(let i=0;i<6;i++)names.push('luz'+i+'.jpg')
    for(let i=0;i<motion.count;i++)names.push(i+'.webp')
    for(const name of names)assert.ok(fs.statSync(root+id+'/'+name).size>8000,name)
  }
  const check={label,web:current,offline,previous:entrada.antes.sha256,
    checks:trace.checks,motion,usage:usage.map(x=>x.game),errors}
  fs.writeFileSync(root+'entrega.json',JSON.stringify(check,null,2)+'\n')
  console.log('Entrega comprobada',label,current)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [label,previous,reuse]=process.argv.slice(2)
  validarEntrega(label,previous,reuse)
}
