import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

export const versionOf=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const actions=new Map([
  ['Luz y sombras','Revisar la dirección de la luz y las sombras de contacto.'],
  ['Movimiento','Revisar la cámara y el movimiento relativo de las superficies.'],
  ['Bici y piloto','Revisar los puntos de apoyo y los cambios de postura en cámara lenta.'],
  ['Ciudad','Comparar la escala de puertas, fachadas y los planos de profundidad.'],
  ['Vegetación','Revisar la repetición de las copas, las transparencias y las sombras.'],
  ['Compresión o encuadre','Igualar el recorte y la compresión antes de evaluar la escena.'],
  ['Sin pista clara','Repetir la prueba con otras personas y otras tomas.']
])

// Los registros de preferencias entre dos renders se conservan aparte de
// las respuestas sobre una filmación. Ninguno prueba por sí solo equivalencia.
export function summarize(sessions,build){
  const seen=new Set(),signals=new Map()
  const comparisons=new Map(),keys=['luma','contrast','chroma','change']
  const out={sessions:0,excluded:0,film:{trials:0,identified:0},blind:{trials:0,preferredNew:0},priorities:[]}
  for(const item of sessions){
    const {kind,answers,id,version}=item
    if(version!==build||typeof id!=='string'||!id||seen.has(id)){out.excluded++;continue}
    assert.ok(['film','blind'].includes(kind)&&Array.isArray(answers)&&answers.length>0&&answers.length<=8)
    const shots=new Set()
    for(const {s,view,choice,reason,delta} of answers){
      assert.ok(Number.isInteger(s)&&s>=0&&s<=1280&&['pov','chase'].includes(view)&&actions.has(reason))
      assert.ok(!shots.has(s),'Misma escena repetida')
      shots.add(s)
      const film=kind==='film'
      if(delta!==undefined){
        assert.ok(film&&delta&&keys.every(k=>Number.isFinite(delta[k])&&Math.abs(delta[k])<=255),'Diferencia de video inválida')
        const tag=s+'-'+view
        if(!comparisons.has(tag))comparisons.set(tag,{s,view,values:[]})
        comparisons.get(tag).values.push(delta)
      }
      assert.ok((film?['Filmación','Después']:['Antes','Después']).includes(choice))
      out[kind].trials++
      if(film&&choice==='Filmación')out.film.identified++
      if(!film&&choice==='Después')out.blind.preferredNew++
      if(choice==='Después')continue
      const key=[kind,s,view,reason].join('|')
      if(!signals.has(key))signals.set(key,{kind,s,view,reason,count:0,action:actions.get(reason)})
      signals.get(key).count++
    }
    out.sessions++
    seen.add(id)
  }
  out.priorities=[...signals.values()].sort((a,b)=>b.count-a.count||a.s-b.s)
  out.differences=[]
  for(const {s,view,values} of comparisons.values()){
    const median=k=>{
      const x=values.map(row=>row[k]).sort((a,b)=>a-b)
      return +((x[Math.floor((x.length-1)/2)]+x[Math.floor(x.length/2)])/2).toFixed(2)
    }
    out.differences.push({s,view,sessions:values.length,median:Object.fromEntries(keys.map(k=>[k,median(k)]))})
  }
  return out
}

export function observations(folder,html){
  const sessions=fs.readdirSync(folder,{withFileTypes:true})
    .filter(f=>f.isFile()&&/^desnivel-observaciones.*\.json$/i.test(f.name))
    .map(f=>JSON.parse(fs.readFileSync(path.join(folder,f.name),'utf8')))
  return summarize(sessions,versionOf(html))
}
