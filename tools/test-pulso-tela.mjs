// Regresión sobre las mallas de Blender. Sin datos de cámara ni salidas a disco.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {uniform,dressLeg} from '../src/ring-kit.js'
import {tailorShorts} from '../src/boxing-wardrobe.js'
import {boxingArm} from '../src/boxing-arm.js'

globalThis.RING_KIT=readFileSync(new URL('../src/props/esquina.bin',import.meta.url)).toString('base64')
const outfit=uniform(0x284063),root=new T.Group(),waist=outfit.attach(root,'Cintura')
const legs=[-1,1].map(side=>({side,leg:outfit.attach(root,'Satin',side),boot:outfit.attach(root,'Bota',side)}))
const garment=tailorShorts(waist,legs)
const impulse={high:false,impulse:17,side:-1}
let count=0,max=0,travel=0
for(const {leg,boot,side} of legs){
 const step={side,lift:.042}
 const d=new T.Vector3(side*.07,-.328,.276),lower=new T.Vector3(side*.12,-.805,-.14)
 const context={step,quality:2,hit:impulse,stride:{foot:step,t:5,dx:.11,dz:.067}}
 function frame(age,options={},blend=0,drive=step){
  const c={...context,age,...options}
  garment(c)
  dressLeg(leg,boot,d,lower,side,11,step.lift)
  leg.userData.drape(c,.46,drive,{blend})
  const {position,normal}=leg.geometry.attributes
  assert.ok(normal.array.every(Number.isFinite))
  assert.ok(position.array.every(Number.isFinite))
  return position.array.slice()
 }
 const base=frame(6,{quality:0})
 assert.equal(leg.material,boot.material)
 assert.deepEqual(frame(6,{reduced:true}),base)
 assert.deepEqual(frame(6,{},1),base)
 assert.notEqual(leg.material,boot.material)
 // Comparar respuesta dinámica a igual inclinación y altura de rodilla.
 const fitted=frame(0,{hit:null,stride:null},0,{side,lift:0})
 for(const age of [0,1,2,4,6,8,11,15,31,84,100]){
  const expected=frame(age)
  frame(37,{hit:null})
  assert.deepEqual(frame(age),expected)
  const blocked=frame(age,{hit:{...impulse,blocked:true}})
  const gap=(p,i,ref)=>Math.hypot(p[i]-ref[i],p[i+1]-ref[i+1],p[i+2]-ref[i+2])
  for(let i=0;i<expected.length;i+=3){
   const delta=gap(expected,i,base)
   travel=Math.max(travel,delta)
   if(base[i+1]>-.11)assert.equal(delta,0)
   max=Math.max(max,gap(expected,i,fitted))
  }
  if(age===6)assert.notDeepEqual(blocked,expected)
  if(age>=84)assert.deepEqual(blocked,expected)
  count++
 }
}
assert.ok(max>.003&&max<.024)
assert.ok(travel>max&&travel<.042)
const before=waist.geometry.attributes.color.array.slice()
outfit.recolor(0xcfa937)
assert.notDeepEqual(waist.geometry.attributes.color.array,before)
console.log('Satén, ambas piernas, calidad, color y postura repetible',count,'muestras, máximo en mm',Math.round(10000*max)/10)

// Encuadre a ras de la lona. Al iniciar la caída y al volver de ella
// cada anillo de la pierna debe seguir en su sitio para la misma postura.
for(const side of [-1,1]){
 const group=new T.Group(),leg=boxingArm(group,new T.MeshStandardMaterial(),side)
 const hip=new T.Vector3(side*.143,-.048,0),knee=new T.Vector3(side*.26696,-.36127,.2407)
 const ankle=new T.Vector3(side*.2,-.817,.22)
 const cloth={dx:side*.2380725,dy:.39366,dz:.462323,hip,boot:new T.Quaternion()}
 const frame=bend=>{
  leg(ankle,knee,hip,{...cloth,bend})
  const {position,normal}=group.children[0].geometry.attributes
  assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
  return position.array.slice()
 }
 const base=frame(0),full=frame(1)
 assert.notDeepEqual(base,full)
 for(const bend of [.0001,.45,.84,1,.45,.0001,0]){
  const p=frame(bend)
  if(bend<.001)assert.ok(p.every((v,i)=>Math.abs(v-base[i])<1e-6),'Salto de rodilla al caer o levantarse')
  if(bend>=.84)assert.deepEqual(p,full)
 }
}

if(process.argv.includes('--web')){
 const {chromium}=await import('playwright')
 const html=readFileSync(new URL('../docs/Pulso.html',import.meta.url),'utf8')
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720},permissions:[]})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))})
  await page.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({contentType:'text/html',body:html}):r.abort())
  await page.goto('https://pulso.test/#qa')
  await page.evaluate(()=>{pulso.start('arcade',4,-1,501);pulso.profile.quality=2})
  await page.waitForFunction(()=>storyTest.story.stage.fighters)
  const stats=await page.evaluate(()=>{
   const {story,world:w,reel}=storyTest,rig=story.stage.fighters
   const root=w.scene.getObjectByName('Rival · cuadrilátero')
   const parts=[]
   root.traverse(m=>{if(['Cintura','Cinta','Satin'].includes(m.name))parts.push(m)})
   const band=parts.findIndex(m=>m.name==='Cinta')
   const sample=(f,q=2)=>{
    story.stage.rays.quality=q
    rig(w,f,false,0,false)
    return parts.map(m=>m.geometry.attributes.position.array.slice())
   }
   const delta=(p,q)=>{
    let max=0
    for(let i=0;i<p.length;i++)for(let j=0;j<p[i].length;j++)max=Math.max(max,Math.abs(p[i][j]-q[i][j]))
    return max
   }
   const setup=(id,bits)=>{
    pulso.start('arcade',id,-1,501)
    const f=pulso.fight
    f.resume();f.enemy.hp=1;f.open=33
    for(let i=0;i<50;i++){
     reel.remember(f);f.step(i===9?bits:0)
     if(f.state==='count'&&f.enemy.t>=11)break
    }
    if(f.state!=='count')throw Error('Sin caída '+id+'/'+bits)
    return f
   }
   if(!reel.begin(setup(4,1)))throw Error('Sin repetición')
   const contact=sample(reel.seek(515)),shock=sample(reel.seek(1860))
   sample(reel.seek(2300));sample(reel.seek(130))
   const again=sample(reel.seek(1860))
   let floor=1,freeze=delta(shock,again),poses=0
   for(let id=0;id<18;id++)for(const bits of [1,2,513,1032]){
    const f=setup(id,bits),start=f.frame-11
    for(const [t,rise] of [[0,0],[4,0],[8,0],[14,0],[20,0],[30,0],[42,0],[53,.13],[74,.42],[94,.62],[132,.78],[178,.85],[198,.935],[214,.996]]){
     f.frame=start+t;f.enemy.t=t;f.rise=rise
     sample(f,0)
     const a=sample(f)
     freeze=Math.max(freeze,delta(a,sample(f)))
     root.updateWorldMatrix(true,true)
     for(let i=0;i<a.length;i++){
      if(i===band)continue
      const p=a[i],m=parts[i],x=m.matrixWorld.elements
      for(let j=0;j<p.length;j+=3){
       if(m.userData.activeCloth&&!m.userData.activeCloth[j/3])continue
       floor=Math.min(floor,x[1]*p[j]+x[5]*p[j+1]+x[9]*p[j+2]+x[13])
      }
     }
     poses++
    }
   }
   return {poses,floor,freeze,band:delta([contact[band]],[shock[band]])}
  })
  assert.deepEqual(errors,[])
  assert.equal(stats.poses,1008)
  assert.equal(stats.freeze,0)
  assert.ok(stats.floor>=0&&stats.floor<.02)
  assert.ok(stats.band>.0001&&stats.band<.003)
  console.log('Repetición de Teo y caídas de 18 rivales en web',stats)
 }finally{await browser.close()}
}
