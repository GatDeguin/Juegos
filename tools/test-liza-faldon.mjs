// Ensayo aislado del integrador con pelvis y pasos sintéticos. Sin navegador.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import * as THREE from 'three-liza'

const clase=readFileSync('src/liza/src/g-gente.js','utf8')
const base=readFileSync('src/liza/src/a-base.js','utf8')
const Mundo={am:{},t:0}
const helpers=base.split('\n').filter(l=>/^const (V|lerp|clamp|smooth) =/.test(l)).join('\n')
const Falda=runInNewContext(helpers+'\n'+clase.slice(clase.indexOf('class Falda {'))+'\nFalda',{Mundo,THREE})
const mediciones=[]
for(const hz of [30,60,120])for(const agua of [0,1]){
  Mundo.am={moja:agua,lluvia:agua}
  const pieza=new Falda(new THREE.MeshStandardMaterial(),.196,.482,.094)
  const C=new THREE.Matrix4(),piernas=Array.from({length:16},()=>new THREE.Vector3())
  const W=pieza.N*2+1
  let costura=0,minimo=Infinity,relieve=0,variacion=0
  for(let i=0;i<=hz*3;i++){
    const t=Mundo.t=i/hz
    C.makeRotationY(.61*Math.sin(2.4*t))
    C.setPosition(.24*Math.sin(t*2.3),.96+.023*Math.cos(9*t),.35*Math.sin(2.1*t))
    for(const lado of [1,-1]){
      const k=lado===1?10:13
      const paso=.155*lado*Math.sin(5.5*t)
      piernas[k].set(lado*.108,0,0).applyMatrix4(C)
      piernas[k+1].set(lado*.131,-.41,paso+.035).applyMatrix4(C)
      piernas[k+2].set(lado*.164,-.83,paso*1.6).applyMatrix4(C)
    }
    const prev=pieza.relieve.slice()
    pieza.update(1/hz,C,piernas,1)
    assert.ok(pieza.gp.every(Number.isFinite)&&pieza.gn.every(Number.isFinite))
    for(let j=0;j<=pieza.M;j++)for(let e=0;e<3;e++){
      const k=j*W*3+e
      costura=Math.max(costura,Math.abs(pieza.gp[k]-pieza.gp[k+(W-1)*3]))
    }
    for(let j=0;j<W;j++)minimo=Math.min(minimo,pieza.gp[j*3+1]-pieza.gp[(pieza.M*W+j)*3+1])
    if(i>hz)for(let k=0;k<prev.length;k++){
      const escala=(1-.34*agua)*.033
      relieve=Math.max(relieve,Math.abs(pieza.relieve[k])*escala)
      variacion=Math.max(variacion,Math.abs(prev[k]-pieza.relieve[k])*escala)
    }
  }
  assert.ok(costura<.00001&&minimo>.13&&variacion>0&&relieve<.065)
  mediciones.push({hz,agua,costura,minimo,relieve,variacion})
}
console.table(mediciones)
mkdirSync('informes/liza/torneo-luz',{recursive:true})
writeFileSync('informes/liza/torneo-luz/faldon.json',JSON.stringify(mediciones,null,2))
