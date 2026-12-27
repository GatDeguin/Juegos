import assert from 'node:assert/strict'
import {Partido,azar} from '../src/tercer-toque/src/logica.js'
import {bot} from './tercer-toque/equilibrio.mjs'

const report=process.argv.includes('--medir')
const small=process.argv.includes('--corto')
const stats={partidos:0,puntos:0,totales:0,bloqueos:0,impactos:0,remates:0,saques:0,mejor:0,minima:12,cerca:0,
  cruceEnAire:0,cruceFestejo:0,minFestejo:12,minBloqueo:12,brinco:0,brincoPunto:0,saltoNoPedido:0,impactoLejos:0}
const examples={}
const sedes=small?['galpon']:['galpon','playa','terraza','estadio']
for(const sede of sedes)for(const semilla of (small?[1,74]:[1,32,74,155,311,427])) {
  const nivel=(semilla===1?0:semilla%3)
  const P=new Partido({sede,nivel,hasta:11,sets:1,semilla})
  const fps=semilla===1?60:[30,60,144][nivel],r=azar(semilla*77+5)
  const sk={t:.13,x:.33,no:.09}
  const score=[0,0],prev=P.J.map(()=>0)
  const example=(type,a,b,d)=>examples[type]??=[sede,semilla,+P.t.toFixed(3),a.id,a.a,b?.id,b?.a,+d.toFixed(4)]
  P.sacar()
  while(!P.fin&&P.t<950){
    P.paso(1/fps)
    bot(P,sk,r)
    for(const e of P.ev.splice(0)){
      if(e.k==='punto'){score[e.e]++;stats.puntos++}
      if(e.k==='toque'){
        if(e.kind==='saque')stats.saques++
        if(e.kind==='remate')stats.remates++
        if(e.kind==='bloqueo'){
          stats.impactos++
          if(Math.abs(e.j.y)>1.13){stats.impactoLejos++;example('bloqueador lejos',e.j,null,e.j.y)}
        }
      }
    }
    const me=P.yo
    const active=P.acc?.k==='blo'
    stats.totales++
    if(active)stats.bloqueos++
    for(let i=0;i<P.J.length;i++){
      const a=P.J[i]
      assert.ok(Number.isFinite(a.x+a.y+a.z))
      const delta=Math.abs(prev[i]-a.z)
      if(delta>5.5/fps+.012){
        stats.brinco++;if(P.fase==='punto')stats.brincoPunto++
        example('vertical',a,null,delta)
      }
      prev[i]=a.z
      if(a.a==='listo'&&a.z>.05)stats.saltoNoPedido++
      for(let j=i+1;j<P.J.length;j++){
        const b=P.J[j]
        if(a.e!==b.e)continue
        const dist=Math.hypot(a.x-b.x,a.y-b.y)
        stats.minima=Math.min(stats.minima,dist)
        if(active&&a===me)stats.minBloqueo=Math.min(stats.minBloqueo,dist)
        if(P.fase==='punto'&&a===me)stats.minFestejo=Math.min(stats.minFestejo,dist)
        if(dist<.54){
          stats.cerca++
          if(a.z>.04||b.z>.04){stats.cruceEnAire++;example('salto',a,b,dist)}
          if(P.fase==='punto'){stats.cruceFestejo++;example('festejo',a,b,dist)}
          example('cerca',a,b,dist)
        }
      }
    }
    if(P.fase==='punto'&&P.t>P.tf+2&&!P.fin)P.sacar()
    assert.ok(P.B.p.every(Number.isFinite))
  }
  assert.ok(P.fin)
  assert.deepEqual(score,P.pts)
  assert.ok(Math.max(...score)>=11&&Math.abs(score[0]-score[1])>=2)
  assert.equal(P.sets[score[0]>score[1]?0:1],1)
  stats.mejor=Math.max(stats.mejor,P.est.mejor)
  stats.partidos++
}
console.log(JSON.stringify({stats,examples},null,1))
if(!report){
  assert.equal(stats.cerca,0)
  assert.equal(stats.brinco,0)
  assert.equal(stats.impactoLejos,0)
  assert.ok(stats.impactos&&stats.remates&&stats.saques)
}