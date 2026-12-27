import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {testFencingMotion} from './test-esgrima.mjs'

const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({offline:true,viewport:{width:960,height:540}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-240))})
 await p.addInitScript(()=>{let seed=48;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)})
 await testFencingMotion(p,pathToFileURL(process.argv[2]||'Esgrima-Offline.html'))
 const primer=await p.evaluate(()=>{
  const m=__mouse,g=__G
  __S.lefty=false;__S.target=5;__S.difficulty=0
  const aro=__scene.getObjectByName('Contacto del florete')
  // Variar el ángulo y la distancia hasta un contacto real con el peto.
  for(const y of [0,-.12,-.25,.13])for(const z of [-.32,-.54,-.72,-.16]){
   m.reset();__resetFoil();g.ai.cool=100;m.my=y
   for(let i=0;i<230;i++){
    if(i<60)__opp.root.z=z
    if(i===60)m.down=true
    if(i===70)m.lungeQ=true
    __stepFoil(m,1)
    if(!g.hits.length)continue
    if(!g.hits.some(h=>h.who==='pl'&&h.part==='torso'&&h.valid))break
    for(let j=0;j<10;j++){__pasoGuardia();__render()}
    return {vis:aro.visible,flex:__bl[0].flexion,punto:aro.position.clone().project(__cam).toArray()}
   }
  }
 })
 console.log('Contacto',primer)
 assert.ok(primer?.vis&&primer.flex>.01&&primer.flex<.04&&primer.punto.every(v=>Math.abs(v)<1))
 if(process.env.ESTUDIO_OUT)await p.screenshot({path:process.env.ESTUDIO_OUT+'/peto.jpg',quality:95})
 const pausa=await p.evaluate(()=>{
  const g=__G
  let max=0,retroceso=0,reaccion=0,pasos=0
  for(let i=0;i<450&&g.state!=='engarde';i++){
   const a=__player.root.z,b=__opp.root.z
   __pasoGuardia()
   if(g.state==='halt'||g.state==='engarde'){
    const d=Math.max(Math.abs(a-__player.root.z),Math.abs(b-__opp.root.z))
    max=Math.max(max,d);retroceso+=d
    reaccion=Math.max(reaccion,__opp.reaccion)
    if(__opp.feet.front.lift>0||__opp.feet.back.lift>0)pasos++
   }
  }
  return {max,retroceso,reaccion,pasos,estado:g.state,puntos:g.score,z:[__player.root.z,__opp.root.z]}
 })
 console.log('Regreso a guardia',pausa)
 assert.equal(pausa.estado,'engarde')
 assert.deepEqual(pausa.puntos,[1,0])
 assert.ok(pausa.max<.05&&pausa.retroceso>.2&&pausa.reaccion>.4&&pausa.pasos>0)
 assert.deepEqual(pausa.z,[2,-2])
 assert.deepEqual(errors,[])
}finally{await b.close()}
