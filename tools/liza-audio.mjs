// node tools/liza-audio.mjs [html] · Pruebas de la mezcla de Liza en el navegador sin red.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const html=process.argv[2]||'Liza-Offline.html'
const hash=createHash('sha256').update(fs.readFileSync(html)).digest('hex')
const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
const errors=[]
try{
  const p=await b.newPage({offline:true,reducedMotion:'no-preference',viewport:{width:1040,height:585}})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(html).href+'#quieto')
  await p.waitForFunction(()=>window.LISTO,null,{timeout:120000})
  const result=await p.evaluate(async()=>{
    const c=new OfflineAudioContext(2,48000*8,48000)
    const ctor=window.AudioContext
    window.AudioContext=function(){return c}
    Opc.vol=1
    try{Snd.init()}finally{window.AudioContext=ctor}
    const pos={x:0,y:0,z:-1.5},rival={armed:true,blade:{h:V(1.5,0,-1),t:V(1.8,0,-1),vt:V(15,0,0)}}
    Snd.ambiente('manana')
    Snd.amb.gain.value=0;Snd.mus.gain.value=0
    let truenos=0
    const sonar=Snd.trueno.bind(Snd)
    Snd.trueno=()=>{truenos++;sonar()}
    const pasos=[
      [.05,()=>Snd.whoosh(16,-.8)],
      [.36,()=>Snd.whoosh(0,0,rival)],
      [.69,()=>{Snd.aliento(0,.32);Snd.reposo()}],
      [1.09,()=>Snd.clang(15,false,pos,.6,.55)],
      [1.97,()=>Snd.clang(15,true,pos)],
      [2.57,()=>Snd.placa(15,pos)],
      [3.18,()=>Snd.malla(15,pos)],
      [3.62,()=>{Mundo.ambiente('lluvia');Snd.amb.gain.value=.64
        for(const o of Object.values(Snd.bed))o.g.gain.cancelScheduledValues(0).setValueAtTime(0,c.currentTime)
        Snd.crowd.gain.value=0
        Opc.estable=true;climaDelCielo(Mundo,2.71)
        if(truenos)throw Error('La cámara estable disparó el trueno')
        Opc.estable=false;climaDelCielo(Mundo,2.71);climaDelCielo(Mundo,2.75)
      }],
      [5.39,()=>{Snd.ambiente('nieve');Snd.toggle()}],
      [5.51,()=>Snd.clang(10,true,pos)],
      [5.95,()=>Snd.toggle()],
      [6.15,()=>{
        Snd.clang(22,false,pos);Snd.placa(18,pos);Snd.malla(18,pos);Snd.cuerpo(pos,5)
        Snd.grunt(1,pos);Snd.tela(18,pos);Snd.meat(14,true,pos);Snd.paso(pos,2,false)
      }],
      [7.19,()=>{Opc.vol=0;Snd.volumen()}],
      [7.53,()=>Snd.placa(9,pos)]
    ]
    const queued=pasos.map(([t,fn])=>c.suspend(t).then(()=>{fn();return c.resume()}))
    const buffer=await c.startRendering()
    await Promise.all(queued)
    const channels=[buffer.getChannelData(0),buffer.getChannelData(1)]
    const peak=channels.reduce((m,row)=>row.reduce((a,x)=>Math.max(a,Math.abs(x)),m),0)
    const db=(a,b)=>channels.map(row=>{
      const q=row.subarray(a*48000,b*48000)
      return +(10*Math.log10(1e-12+q.reduce((s,n)=>s+n*n,0)/q.length)).toFixed(1)
    })
    return {peak,truenos,propia:db(.14,.31),rival:db(.49,.65),pausa:db(.98,1.05),
      acero:db(1.09,1.37),madera:db(1.97,2.24),placa:db(2.57,2.87),malla:db(3.18,3.43),
      previo:db(3.82,4.08),trueno:db(4.53,5.26),mudo:db(5.62,5.87),simultaneo:db(6.15,6.46),
      volumenCero:db(7.52,7.85)}
  })
  console.log(hash,result)
  assert.deepEqual(errors,[])
  assert.ok(result.peak>.1&&result.peak<1)
  assert.ok(result.propia[0]>result.propia[1]+5)
  assert.ok(result.rival[1]>result.rival[0]+5)
  for(const k of ['mudo','volumenCero','pausa'])assert.ok(Math.max(...result[k])< -65,k)
  for(const k of ['acero','madera','placa','malla','simultaneo'])assert.ok(Math.max(...result[k])> -52,k)
  assert.equal(result.truenos,1)
  assert.ok(result.trueno[0]>result.previo[0]+5)
  fs.mkdirSync('informes/liza/sonido',{recursive:true})
  fs.writeFileSync('informes/liza/sonido/'+(html.includes('Offline')?'offline':'web')+'.json',JSON.stringify({html,hash,result,errors},null,2)+'\n')
}finally{await b.close()}
