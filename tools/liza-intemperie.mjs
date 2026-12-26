// Pruebas focalizadas de los efectos con el motor activo. Las entradas de contacto son sintéticas.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
const [file='docs/Liza.html',tag='final']=process.argv.slice(2)
assert.match(tag,/^[\w-]+$/)
const dir='informes/liza/temporal/'+tag+'/'
fs.mkdirSync(dir,{recursive:true})
const results={hash:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),errors:[],shots:[]}
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({viewport:{width:1280,height:720},offline:true,reducedMotion:'no-preference'})
p.on('pageerror',e=>{console.error(e.message);results.errors.push(e.message)})
p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,950));results.errors.push(m.text().slice(0,1500))}})
try{
  await p.addInitScript(()=>{
    let seed=323215
    Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
    window.PERFIL='alto'
  })
  await p.goto(pathToFileURL(file).href+'#quieto')
  await p.waitForFunction(()=>window.LISTO,null,{timeout:180000})
  results.cloth=await p.evaluate(()=>{
    Opc.estable=false;Opc.sangre=false;Post.grano=0
    const f=Mundo.flags.find(q=>!q.val),geo=f.f.geometry.attributes.position,a=geo.array
    let fija=0,mueve=0,min=1,finita=true
    for(let j=0;j<210;j++){
      Game.tick(1/60,Game.clock*1000)
      if(j%10!==0)continue
      for(let i=0;i<geo.count;i++){
        for(let k=0;k<3;k++){
          const u=Math.abs(a[i*3+k]-f.b[i*3+k])
          if(i%19===0)fija=Math.max(fija,u)
          else mueve=Math.max(mueve,u)
        }
      }
      const falda=Game.en.fa
      for(let i=0;i<falda.N;i++){
        const sup=i*3+1,inf=sup+falda.N*falda.M*3
        min=Math.min(min,(falda.p[sup]-falda.p[inf])/falda.L)
      }
      finita=finita&&falda.p.every(Number.isFinite)
    }
    window.vista=(pos,obj,fov)=>{
      camera.position.set(...pos);camera.lookAt(...obj)
      camera.fov=fov;camera.updateProjectionMatrix();Post.foco=0;Post.warm=1
    }
    window.clima=(t,dt=1/60)=>Mundo.update(t,dt,V(0,1,0))
    Game.pl?.group&&(Game.pl.group.visible=false)
    Game.en.group.visible=false
    return {fija,mueve,min,finita}
  })
  console.log('Tejidos',results.cloth)
  const shot=async name=>{
    const data=await p.evaluate(()=>{
      for(let k=0;k<3;k++)dibujar(1/60)
      return {err:renderer.getContext().getError(),jpeg:canvas.toDataURL('image/jpeg',.95).split(',')[1]}
    })
    assert.equal(data.err,0)
    fs.writeFileSync(dir+name+'.jpg',Buffer.from(data.jpeg,'base64'));results.shots.push(name)
  }
  await p.evaluate(()=>{
    Mundo.ambiente('manana');clima(1)
    vista([0,1.52,2.4],[-.75,5.45,-9.4],62)
  })
  await shot('cielo')
  results.weather=await p.evaluate(()=>{
    Mundo.ambiente('lluvia');clima(2.73)
    const ray=Mundo.uS.destello.value,ramas=Mundo.rayo.geometry.attributes.position.count/2
    Opc.estable=true;clima(2.73)
    const estable=Mundo.rayo.visible
    Opc.estable=false;clima(2.73)
    return {ray,ramas,estable}
  })
  await shot('relampago')
  await p.emulateMedia({reducedMotion:'reduce'})
  results.weather.reducido=await p.evaluate(()=>{clima(2.73);return Mundo.rayo.visible})
  await p.emulateMedia({reducedMotion:'no-preference'})
  results.agua=await p.evaluate(()=>{
    vista([1.12,.44,2.29],[1.21,.017,1.04],39)
    const ys=[]
    for(let i=0;i<90;i++){
      clima(3+i/60)
      if(i===68)Mundo.pisar(1.28,1.05,.1,.99)
      ys.push(Mundo.flotantes.piezas[0].y)
    }
    return {amplitud:Math.max(...ys)-Math.min(...ys),pisadas:Mundo.uG.uOnda.value.filter(o=>o.w>0).length,
      hojas:Mundo.flotantes.mesh.count,visible:Mundo.flotantes.mesh.visible}
  })
  await shot('charco')
  results.fractura=await p.evaluate(()=>{
    Game.run=START();Game.lec=null;Game.modo='torneo';Game.st='fight';input.mode='mouse'
    Game.nuevo(RIVALS[0],{...RIVALS[0].gear},'armas',{amb:'manana'})
    const pl=Game.pl,en=Game.en,A=pl.blade,B=en.blade
    pl.group.visible=en.group.visible=false
    A.h.set(-.35,1.35,.018);A.t.set(A.L-.35,1.35,.018)
    B.h.set(0,1,0);B.t.set(0,1+B.L,0)
    A.vh.set(0,0,-8);A.vt.copy(A.vh);B.vh.set(0,0,0);B.vt.set(0,0,0)
    Combat.bb.on=false;Combat.bb.last=-9;Combat.steel(pl,en)
    A.draw();B.draw();scene.add(A.model,B.model)
    clima(4.6)
    vista([.43,1.56,.69],[0,1.36,0],34)
    FX.astillas.avanzar(.063)
    let area=0
    for(const pol of FX.astillas.celdas)for(let i=0;i<pol.length;i++){
      const a=pol[i],b=pol[(i+1)%pol.length];area+=(a[0]*b[1]-b[0]*a[1])*.5
    }
    return {area,piezas:FX.astillas.celdas.length,activo:FX.astillas.lotes.some(m=>m.visible),
      cruce:!!Grab.cruces.at(-1)?.astilla,hojasEnSeco:Mundo.flotantes.mesh.visible}
  })
  await shot('astillas')
  const c=results.cloth,w=results.weather,a=results.agua,f=results.fractura
  console.log('Entorno',w,a,f)
  assert.ok(c.fija===0&&c.mueve>.01&&c.finita&&c.min>.25)
  assert.ok(w.ray>.95&&w.ramas>128&&!w.estable&&!w.reducido)
  assert.ok(a.visible&&a.pisadas&&a.amplitud>.002&&a.amplitud<.035)
  assert.ok(Math.abs(f.area-.088*.034)<1e-8&&f.piezas===16&&f.activo&&f.cruce&&!f.hojasEnSeco)
  assert.deepEqual(results.errors,[])
  results.ok=true
}finally{
  fs.writeFileSync(dir+'intemperie.json',JSON.stringify(results,null,2)+'\n')
  await b.close()
}
