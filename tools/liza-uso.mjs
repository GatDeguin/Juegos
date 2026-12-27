// Recorrer la aplicación sin el modo #quieto. No usa la cámara ni necesita Internet.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const label=process.argv[2]||'final'
assert.match(label,/^[\w-]+$/)
const out=(process.env.LIZA_REPORTS||'informes/liza')+'/'+label+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[],usage=[]
try{
  for(const [menu,game] of [['Jugar.html','Liza-Offline.html'],['docs/index.html','Liza.html']]){
    const p=await browser.newPage({viewport:{width:1280,height:720},offline:true})
    p.setDefaultTimeout(120000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
    await p.goto(pathToFileURL(menu).href)
    await p.locator('nav a[href="'+game+'"]').click()
    await p.waitForFunction(()=>window.LISTO)
    await p.click('[data-modo="torneo"]')
    await p.click('[data-mode="mouse"]')
    await p.waitForFunction(()=>Game.st==='fight'&&Grab.n>60)
    await p.mouse.move(728,288)
    await p.mouse.down()
    await p.waitForFunction(()=>Grab.n>70)
    await p.mouse.up()
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>Game.st==='pause')
    const state=await p.evaluate(()=>{
      const en=Game.en
      const pose=()=>JSON.stringify([en.p,en.yaw,en.t,en.st,en.blade.edge,en.feet.L.y,en.armed])
      const saved=pose()
      Repe.abrir('pause')
      Repe.auto=false
      Repe.cuadro(.1)
      const err=Math.abs(Grab.tiempo(Repe.f)-Grab.tiempo(Repe.a)-.1)
      Repe.pin=true
      const f=Repe.f
      for(let i=0;i<4;i++){Repe.cam=i;Repe.cuadro(.04)}
      Foto.abrir();Foto.cuadro(.01);Foto.salir()
      const ok=Game.st==='repe'&&f===Repe.f
      Repe.salir()
      const match=Game.st==='pause'&&saved===pose()
      Foto.abrir();Foto.cuadro(.01);Foto.salir()
      const photo=Game.st==='pause'&&saved===pose()
      const actual=Array.from(forjadas.values()).flat().reduce((sum,[g])=>sum+g.index.count/3,0)
      let seam=0,shared=0
      for(const meshes of forjadas.values())for(const [g,m] of meshes){
        if(m!=='leather')continue
        const coords=new Map(),pos=g.getAttribute('position'),uv=g.getAttribute('uv')
        for(let i=0;i<pos.count;i++){
          const point=[pos.getX(i),pos.getY(i),pos.getZ(i)].join(',')
          const u=uv.getX(i)*3
          if(coords.has(point)){
            const diff=Math.abs(coords.get(point)-u)
            if(diff>.5){shared++;seam=Math.max(seam,Math.abs(diff-1))}
          }else coords.set(point,u)
        }
      }
      input.two=true;input.half=false
      for(let i=0;i<70;i++)Game.pl.draw(1/60)
      const pl=Game.pl,w=pl.blade
      const left=pl.pa[6].distanceTo(w.point(w.apoyoIzquierdo()/w.L,V()))
      const validGrip=w.w.two?w.apoyoIzquierdo()>=-.178:w.apoyoIzquierdo()>=-.115
      // Forzar una vuelta completa del búfer con tiempos no uniformes.
      Grab.ini()
      let seconds=0
      for(let i=0;i<810;i++){
        const dt=i%3===0?1/30:1/60
        seconds+=dt;Grab.cuadro(dt,pl,en)
      }
      const first=Grab.n-Grab.N
      let clockError=Math.abs(Grab.tiempo(Grab.n-1)-seconds)
      for(let i=first;i<Grab.n-1;i++) clockError=Math.max(clockError,Math.abs(Grab.frame(Grab.tiempo(i+.5))-(i+.5)))
      return {ok,match,photo,err,actual,profile:Post.q.nombre,seam,shared,left,validGrip,clockError,first,
        triangles:Pack.bin.forja.h.triangles,variants:forjadas.size}
    })
    console.log(game,state)
    assert.ok(state.ok&&state.match&&state.photo&&state.err<1e-6&&state.actual===state.triangles*state.variants)
    assert.ok(state.shared>0&&state.seam<1e-5&&state.left<.00001&&state.validGrip)
    assert.ok(state.first===270&&state.clockError<1e-7)
    await p.click('#quit')
    await p.click('#menu a.lnk')
    // La biblioteca devuelve el foco a la ficha del juego de origen.
    await p.waitForURL(pathToFileURL(menu).href+'#liza')
    await p.locator('nav a[href="'+game+'"]').waitFor()
    usage.push({menu,game,...state})
    await p.close()
  }
  const p=await browser.newPage({viewport:{width:1280,height:815},offline:true})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(out+'comparar.html').href)
  for(const b of await p.locator('nav button:not(#swap)').all()){
    await b.click()
    await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  }
  if(await p.locator('[data-id="mov"]').count()){
    await p.click('[data-id="mov"]')
    await p.waitForFunction(()=>!document.querySelector('#play').disabled)
    await p.click('#play')
    await p.waitForFunction(()=>Number(document.querySelector('#time').value)>2)
    await p.waitForFunction(()=>document.querySelector('#play').textContent==='Reproducir')
    assert.equal(await p.locator('#time').inputValue(),'47')
    await p.locator('#time').press('Home')
    await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
    assert.ok(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth===1280&&i.src.endsWith('/0.webp'))))
  }
  if(await p.locator('#scrub').count()){
    for(const key of ['manana','lluvia','ocaso']){
      await p.click('[data-key="'+key+'"]')
      await p.waitForFunction(()=>!document.querySelector('#run').disabled)
      await p.click('#run')
      await p.waitForFunction(()=>Number(document.querySelector('#scrub').value)>13)
      await p.click('#run')
      const diff=await p.evaluate(()=>{const [a,b]=document.querySelectorAll('video');return Math.abs(a.currentTime-b.currentTime)})
      assert.ok(diff<.08)
    }
    await p.click('[data-key=inicio]')
  }
  await p.locator('figure input').press('Home')
  assert.equal(await p.locator('figure').evaluate(e=>e.style.getPropertyValue('--pc')),'0%')
  await p.click('#swap')
  assert.ok(await p.locator('section').isHidden())
  if(await p.locator('#prefer').count()){
    await p.click('[data-vote="A"]')
    assert.equal(await p.locator('[data-vote="A"]').getAttribute('aria-pressed'),'true')
    await p.locator('nav button').first().click()
    await p.click('[data-vote="igual"]')
    assert.ok(await p.locator('#result').isHidden())
  }
  await p.click('#swap')
  if(await p.locator('#result').count()){
    const result=await p.locator('#result').innerText()
    assert.ok(result.includes('2 planos')&&result.includes('Empates 1'))
  }
  await p.setViewportSize({width:390,height:844})
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  fs.writeFileSync(out+'uso.json',JSON.stringify({usage,errors},null,2)+'\n')
  console.log('Biblioteca, combate, pausa, cuatro cámaras, foto y comparador OK')
}finally{await browser.close()}
