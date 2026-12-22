// node tools/liza-secuencia.mjs <vuelta> <web anterior> [web nueva]
// Reproduce la misma entrada en dos compilaciones y guarda cuadros WebGL sin interfaz.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {informe} from './liza-informe.mjs'

const args=process.argv.slice(2)
const [run,previous,current='docs/Liza.html',first]=args.filter(v=>!v.startsWith('--'))
const reuse=args.find(v=>v.startsWith('--reusar='))?.slice(9)
if(reuse)assert.match(reuse,/^[\w-]+$/)
const label=first?first+'-'+run:run
assert.ok(previous&&/^[\w-]+$/.test(label))
const root=(process.env.LIZA_REPORTS||'informes/liza')+'/',out=root+label+'/'
const read=name=>JSON.parse(fs.readFileSync(root+name+'/pruebas.json','utf8'))
const {trace,ahora,reservaAhora}=read(run)
const prior=read(first||run),{antes,reservaAntes}=prior
if(first){
  assert.equal(prior.trace.hash,trace.baseHash)
  trace.etapas=[first,run]
  trace.inicial=prior.trace
  trace.label=label
  trace.base=prior.trace.base
  trace.baseHash=prior.trace.baseHash
  trace.capturas=run
}
for(const id of ['antes','ahora'])fs.mkdirSync(out+id,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[],count=48,poses=[]
try{
  for(const [id,file,expected] of [['antes',previous,antes],['ahora',current,ahora]]){
    assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),expected.sha256)
    if(id==='antes'&&reuse){
      // La secuencia anterior se puede aprovechar sólo si es la MISMA compilación.
      const prior=read(reuse)
      const recorded=JSON.parse(fs.readFileSync(root+reuse+'/movimiento.json','utf8'))
      assert.equal(prior.ahora.sha256,expected.sha256)
      assert.equal(prior.trace.hash,expected.sha256)
      assert.ok(recorded.motion.fps===30&&recorded.poses[1].length===count&&prior.trace.macro)
      for(const name of ['detalle.jpg',...Array.from({length:count},(_,k)=>k+'.webp')]){
        const source=root+reuse+'/ahora/'+name
        assert.ok(fs.statSync(source).size>8000)
        fs.copyFileSync(source,out+id+'/'+name)
      }
      poses.push(recorded.poses[1])
      trace.movimientoPrevio=reuse
      continue
    }
    const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,260))})
    await page.addInitScript(()=>{
      window.seed=n=>{let x=n;Math.random=()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)}
      seed(323215);window.PERFIL='alto'
    })
    await page.goto(pathToFileURL(file).href+'#quieto')
    await page.waitForFunction(()=>window.LISTO,null,{timeout:120000})
    await page.evaluate(()=>{
      seed(7170)
      const run=Game.run=START()
      Post.grano=0;Opc.sangre=false
      input.mode='mouse';input.keys={};input.mx=input.sx=.32;input.my=input.sy=.1;input.lean=input.duck=0
      input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8)
      Game.st='fight';Game.modo='torneo';Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
      Game.nuevo(RIVALS[0],run.gear,'armas',{amb:'manana'})
      Game.fv=1
      const e=Game.en
      e.t=2.94;e.zz=1.26;e.set('guardia');e.next=.5;e.colocar()
      Post.golpe=0;Post.warm=1;Game.show(null)
    })
    const frames=[]
    for(let k=0;k<count;k++){
      const f=await page.evaluate(({k,count})=>{
        const e=Game.en
        // El render de cada versión puede crear sus propios identificadores de malla.
        seed(21113+k)
        input.mx=.23+.38*Math.sin(k*.11)
        input.my=-.11+.15*Math.sin(k*.19)
        for(let j=0;j<2;j++)Game.tick(1/60,Game.clock*1000)
        Game.pl.group.visible=false
        const q=e.p[3],t=k/(count-1),s=t*t*(3-2*t)
        const a=-.51+.99*s,dist=1.24+.46*s
        camera.position.copy(q).add(V(Math.sin(a)*dist,.055+.12*s,Math.cos(a)*dist))
        camera.fov=31;camera.updateProjectionMatrix()
        camera.lookAt(q.x,q.y-.122-.045*s,q.z)
        Post.foco=.74;Post.fdist=camera.position.distanceTo(q);Post.golpe=0
        dibujar(1/30)
        return {pose:[...q.toArray(),...e.blade.t.toArray()],state:e.st,
          bytes:canvas.toDataURL('image/webp',.91).split(',')[1]}
      },{k,count})
      assert.ok(f.pose.every(Number.isFinite)&&f.bytes.length>12000)
      fs.writeFileSync(out+id+'/'+k+'.webp',Buffer.from(f.bytes,'base64'))
      frames.push({pose:f.pose,state:f.state})
    }
    const macro=await page.evaluate(()=>{
      // La misma espada del duelo, en una vista de inspección sin las manos.
      Game.pl.group.visible=Game.en.group.visible=false
      const sword=buildWeapon('armas')
      sword.position.set(.04,1.47,.42)
      sword.rotation.set(.14,-.32,-1.15,'ZXY')
      scene.add(sword)
      const target=sword.position.clone().add(V(.008,.012,0))
      camera.position.copy(target).add(V(0,.021,.482))
      camera.lookAt(target);camera.fov=27;camera.updateProjectionMatrix()
      Post.golpe=0;Post.warm=1;Post.foco=.20;Post.fdist=camera.position.distanceTo(target)
      dibujar(1/30);dibujar(1/30)
      return canvas.toDataURL('image/jpeg',.98).split(',')[1]
    })
    assert.ok(macro.length>20000)
    fs.writeFileSync(out+id+'/detalle.jpg',Buffer.from(macro,'base64'))
    await page.close()
    poses.push(frames)
    console.log(id,frames.length,[...new Set(frames.map(f=>f.state))])
  }
  assert.deepEqual(errors,[])
  const distance=(u,v,i)=>Math.hypot(...u.slice(i,i+3).map((n,k)=>n-v[i+k]))
  const worst=i=>Math.max(...poses[0].map(({pose},k)=>distance(pose,poses[1][k].pose,i)))
  const motion={count,fps:30,head:worst(0),blade:worst(3)}
  console.log('Desvío máximo en metros',motion)
  fs.writeFileSync(out+'movimiento.json',JSON.stringify({motion,poses},null,2)+'\n')
  assert.ok(Math.max(motion.head,motion.blade)<.001,'Las dos tomas no están sincronizadas')
  trace.motion=motion;trace.macro=true
  informe(trace,antes,ahora,reservaAntes,reservaAhora)
}finally{await browser.close()}
