// Control físico local. Sin cámara ni red. No toca la partida guardada.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
const results=[]
try{
 for(const file of ['docs/Liza.html','Liza-Offline.html']){
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,590))})
  await p.addInitScript(()=>{window.PERFIL='alto'})
  await p.goto(pathToFileURL(file).href+'#quieto')
  await p.waitForFunction(()=>window.LISTO,null,{timeout:180000})
  const data=await p.evaluate(()=>{
    const d=Mundo.toldo,f=d.f.geometry.attributes.position
    const pruebas=[]
    for(const hz of [30,60,120]){
      d.offset.fill(0);d.vel.fill(0)
      let fijo=0,vuelo=0
      const perfil=[]
      for(let i=1;i<=hz*2;i++){
        moverDosel(d,i/hz,1/hz,AMBIENTES.lluvia)
        if(i%(hz/10))continue
        for(let j=0;j<d.W*(d.H+1)*3;j++)fijo=Math.max(fijo,Math.abs(d.base[j]-f.array[j]))
        for(const o of d.offset)vuelo=Math.max(vuelo,Math.abs(o))
        perfil.push(d.offset.at(-1))
      }
      pruebas.push({hz,fijo,vuelo,perfil})
    }
    const botas=Mundo.crowd.sets.map(({im})=>{
      const a=im.geometry.attributes.position
      let y=2
      for(let i=0;i<a.count;i++)y=Math.min(y,a.getY(i))
      return y
    })
    const perfiles=[]
    Opc.estable=false
    Mundo.ambiente('lluvia')
    for(const k of ['eco','medio','alto','ultra']){
      perfil(k)
      Game.tick(1/60,Game.clock*1000)
      Mundo.pisar(1.21,1.08,0,.97)
      Mundo.update(Mundo.t+.09,1/60,V(0,1,0))
      dibujar(1/60)
      perfiles.push({k,gl:renderer.getContext().getError(),espejo:Mundo.uG.uRef.value,gotas:Mundo.gotas.visible,n:Mundo.crowd.sets.reduce((a,b)=>a+b.activos,0)})
    }
    Mundo.update(Mundo.t+.8,1/60)
    const fin=!Mundo.gotas.visible
    Opc.estable=true;Mundo.pisar(1.21,1.08,0,.9);Mundo.update(Mundo.t+.032,1/60)
    const estable=!Mundo.gotas.visible&&!lumbres.chispas.visible
    return {pruebas,botas,perfiles,fin,estable}
  })
  results.push({file,data,errors})
  console.log(file,data.perfiles,errors)
  assert.deepEqual(errors,[])
  for(const s of data.pruebas){
    assert.ok(s.fijo===0&&s.vuelo>.02&&s.vuelo<=.146)
    assert.ok(s.perfil.every((v,i)=>Math.abs(v-data.pruebas[0].perfil[i])<1e-4))
  }
  assert.ok(data.botas.every(y=>y>-.035&&y<.005))
  for(const s of data.perfiles){
    assert.equal(s.gl,0)
    assert.equal(s.espejo,Number(['alto','ultra'].includes(s.k)))
    assert.equal(s.gotas,s.k!=='eco')
  }
  assert.ok(data.fin&&data.estable)
  await p.close()
 }
}finally{
 fs.mkdirSync('informes/liza/torneo-luz',{recursive:true})
 fs.writeFileSync('informes/liza/torneo-luz/dosel.json',JSON.stringify(results,null,2))
 await browser.close()
}
