// node tools/test-chuza-luz.mjs [HTML] [carpeta de capturas]
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {simularLona} from '../src/chuza/src/lona.js'

const tela=simularLona()
assert.ok(tela.every(p=>p.every(Number.isFinite)))
for(const f of tela){
  assert.equal(f[0],tela[0][0])
  assert.equal(f[1],0)
  assert.equal(f[2],tela[0][2])
}
const delta=(a,b)=>a.reduce((max,x,i)=>Math.max(max,Math.abs(x-b[i])),0)
assert.ok(delta(tela[0],tela[60])>.02)
assert.ok(delta(tela[0],tela.at(-1))<.06)

const navegador=await chromium.launch({channel:'chrome'})
const p=await navegador.newPage({offline:true,viewport:{width:1280,height:720}})
const errores=[]
const salida=process.argv[3]
if(salida)mkdirSync(salida,{recursive:true})
p.on('pageerror',e=>errores.push(e.message))
p.on('console',m=>{if(m.type()==='error'||/shader error|gradient instruction/i.test(m.text()))errores.push(m.text())})
try{
  await p.addInitScript(()=>{
    localStorage.setItem('chuza',JSON.stringify({pref:{calidad:'alto',auto:false},yo:{n:'Río'},des:{tut:1},rec:{},est:{},cap:1}))
    window.requestAnimationFrame=()=>0
  })
  await p.goto(pathToFileURL(process.argv[2]||'docs/Chuza.html').href)
  await p.waitForFunction(()=>document.querySelector('#carga.ido'),null,{polling:100,timeout:60000})
  async function foto(nombre){
    const data=await p.evaluate(()=>{
      const j=CHUZA
      j.m.dibujar(0)
      if(j.m.r.getContext().getError())throw Error('WebGL al dibujar '+j.sede+' '+j.est)
      return j.cv.toDataURL('image/jpeg',.96).split(',')[1]
    })
    if(salida)writeFileSync(salida+'/'+nombre+'.jpg',Buffer.from(data,'base64'))
    assert.ok(data.length>5000)
  }
  for(const sede of ['subsuelo','estacion','salina']){
    const estado=await p.evaluate(async sede=>{
      const j=CHUZA,m=j.m
      j.t=1;j.viento=.05
      await j.comenzar({modo:'libre',sede})
      for(let i=0;i<36;i++)j.cuadro(1/60)
      m.dibujar(0)
      return [j.est,m.desenfoque,j.pref.vol>0,!!m.act.lona,!!m.act.platea]
    },sede)
    assert.deepEqual(estado,['apuntar',0,true,sede==='salina',sede!=='salina'])
    await foto(sede)
    const impacto=await p.evaluate(()=>{
      const j=CHUZA
      // Reiniciar durante un impacto omite la transición al resultado anterior.
      if(j.sede==='estacion')j.pego=j.cayo=true
      j.tirar({v:7.8,rpm:270,eje:40,err:0,alto:0})
      for(let i=0;i<600&&j.est!=='resultado';i++)j.cuadro(1/60)
      j.repetir(j.previa)
      j.rep.pausa=true
      j.rep.t=j.rep.q.g.contacto.t+.105
      j.cuadro(0)
      return [j.est,j.m.impacto,j.m.contacto.f]
    })
    assert.equal(impacto[0],'repe')
    assert.ok(Math.abs(impacto[1]-.105)<1e-5&&impacto[2]>3)
    await foto(sede+'-impacto')
    const tiro=await p.evaluate(()=>{
      const j=CHUZA,m=j.m,g=j.rep.q.g
      const i=g.findIndex(p=>p[1]>=17.75)
      const a=g[i],b=g[i+1],c=g.contacto
      const punto=m.esc.children.find(o=>o.isPoints).material.uniforms.origen.value
      return {
        salida:g[0][1],pasos:g.length-1,tiempo:j.trod,
        paso:Math.abs(a[3]*b[3]+a[4]*b[4]+a[5]*b[5]+a[6]*b[6]),
        gota:punto.some(o=>o.x===c.x&&o.y===c.y&&o.z===c.z),
        aceite:m.ra===g.aceite,plano:!!m.rSal&&m.rSal.texture!==m.rR.texture,
        altura:c.z,impulso:c.impulso,entrada:j.xEnt
      }
    })
    assert.ok(Math.abs(tiro.salida-.05)<1e-6&&Math.abs(tiro.pasos/240-tiro.tiempo)<1e-6)
    assert.ok(tiro.paso>.97&&tiro.gota&&tiro.aceite&&tiro.altura>0&&tiro.impulso>0)
    assert.ok(Number.isFinite(tiro.entrada)&&Math.abs(tiro.entrada)<.53)
    assert.equal(tiro.plano,sede==='salina')
    const rebobinado=await p.evaluate(()=>{
      const j=CHUZA,m=j.m
      const pose=()=>{
        j.cuadro(0)
        m.dibujar(0)
        const puntos=m.esc.children.find(o=>o.isPoints)
        return [m.reloj,m.impacto,puntos.geometry.drawRange.count,
          ...m.act.mural.geometry.attributes.position.array,...(m.act.pilotos||[]),
          ...puntos.material.uniforms.origen.value.map(p=>p.toArray())]
      }
      const t=j.rep.t,antes=pose()
      j.rep.t-=.46
      const otra=pose()
      j.rep.t=t
      return [antes,otra,pose()]
    })
    assert.deepEqual(rebobinado[0],rebobinado[2])
    assert.ok(rebobinado[1][1]<0&&rebobinado[1][2]<rebobinado[0][2])
    if(sede==='salina')assert.notDeepEqual(rebobinado[0].slice(3),rebobinado[1].slice(3))
    await p.evaluate(async()=>{CHUZA.rep.r();await Promise.resolve()})
    if(sede==='subsuelo'){
      const parados=await p.evaluate(()=>{
        const j=CHUZA
        j.est='barrida'
        j.m.bola.visible=false
        const seguir=[3,6,8]
        const faltan=[0,1,2,4,5,7,9]
        const pos=[]
        pos[3]=[-.2648,18.81592]
        j.palosNuevos(faltan,pos)
        j.barrer(seguir,false,[])
        for(let k=0;k<69;k++)j.cuadro(1/60)
        return j.m.palos.map((o,i)=>o.visible?[i,o.position.x,o.position.z]:null).filter(Boolean)
      })
      assert.equal(parados.length,3)
      assert.ok(Math.abs(parados[0][1]+.2648)<.003&&parados.every(x=>x[2]>.17))
      await foto('barrido')
      assert.deepEqual(await p.evaluate(()=>Array.from(CHUZA.m.act.pilotos)),[0,0,0,1,0,0,1,0,1,0])
      await p.evaluate(()=>{for(let k=0;k<96;k++)CHUZA.cuadro(1/60)})
      await foto('reposicion')
      const antesYDespues=await p.evaluate(async()=>{
        const j=CHUZA
        j.est='apuntar';j.pie=j.mesa.enPie()
        const x=j.mesa.p[3].translation().x
        const fin=j.verPrevia()
        j.rep.pausa=true;j.rep.t=1;j.cuadro(0)
        j.rep.r();await fin
        return [x,j.mesa.p[3].translation().x,j.m.palos[3].position.x]
      })
      assert.ok(antesYDespues.every(x=>Math.abs(x-antesYDespues[0])<1e-6))
    }
    console.log(sede,'OK',impacto)
  }
  await p.setViewportSize({width:390,height:844})
  const perfiles=await p.evaluate(async()=>{
    const j=CHUZA,m=j.m
    j.yo.mano='L'
    await j.comenzar({modo:'libre',sede:'estacion',chico:true})
    return ['eco','medio','alto','ultra','eco'].map(q=>{
      m.calidad(q)
      j.cuadro(1/60)
      m.dibujar(1/60)
      return [!!m.rV,m.r.getContext().getError(),m.bola.userData.k]
    })
  })
  assert.deepEqual(perfiles,[false,true,true,true,false].map(v=>[v,0,'chica']))
  await foto('zurda-eco')
  assert.deepEqual(errores,[])
  console.log('CHUZA OK · tres sedes, tela, impacto, repetición, barrido, zurda y cuatro perfiles')
}finally{await navegador.close()}
