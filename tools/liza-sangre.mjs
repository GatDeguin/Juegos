// node tools/liza-sangre.mjs [etiqueta] [archivo HTML]
// Impactos controlados para aislar intensidad, permanencia y rebobinado.
import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [label='final',file='docs/Liza.html']=process.argv.slice(2)
assert.match(label,/^[\w-]+$/)
const ciclo=process.env.LIZA_CICLO||'sangre'
assert.match(ciclo,/^[\w-]+$/)
const dir='informes/liza/'+ciclo+'/'+label+'/'
fs.mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chrome'}),p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
const result={sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),frames:[],errors:[]}
p.on('pageerror',e=>result.errors.push(e.message))
p.on('console',e=>{if(e.type()==='error'){result.errors.push(e.text().slice(0,720));console.log(e.text().slice(0,480))}})
try{
 await p.addInitScript(()=>{
   window.PERFIL='alto';window.seed=n=>{let x=n;Math.random=()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296)};seed(4312)
 })
 await p.goto(pathToFileURL(file).href+'#quieto')
 await p.waitForFunction(()=>window.LISTO,null,{timeout:160000})
 await p.evaluate(()=>{
   Game.run=START();Game.modo='torneo';Game.lec=null;input.mode='mouse'
   Game.stop=Game.slow=Game.clock=Game.t=0;Game.st='fight';Game.show(null)
   Post.grano=0;Opc.trazado='si'
   seed(845)
   Game.nuevo(RIVALS[0],{...RIVALS[2].gear},'armas',{amb:'manana'})
   const en=Game.en
   en.zz=1.22;en.set('guardia');en.next=6;en.colocar()
   input.keys={};input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8);input.mx=.44;input.my=-.25
   for(let j=0;j<60;j++)Game.tick(1/60,j*1000/60)
   window.t0=Grab.now
   window.pasoGore=(k,hit)=>{
    if(hit){
     const en=Game.en,pl=Game.pl
     CL.b.copy(en.p[0]).lerp(en.p[1],.86)
     CL.n.set(.10,.02,.995).normalize()
     const v=V(1.1,-.34,-.15)
     pl.blade.t.copy(pl.blade.h).addScaledVector(v.clone().normalize(),pl.blade.L)
     Combat.land(pl,en,2,'pecho',12,.88,.98,.02,v)
     window.inicio=Grab.n
    }
    for(let i=0;i<k;i++){
      Game.en.t+=1/60
      Sangre.sangrar(Game.en,1/60)
      Game.en.draw(1/60);Game.pl.draw(1/60)
      FX.update(1/60);Mundo.update(Game.clock+=1/60,1/60,Game.en.p[1])
      Grab.cuadro(1/60,Game.pl,Game.en)
    }
   }
 })
 for(const [name,k,cam] of [['limpio',0],['corte',5],['abanico',8],['goteo',17],['tierra',52,'baja'],['residuo',75],['oculto',0],['vuelta',0]]){
  const res=await p.evaluate(({name,k,cam})=>{
   if(name==='oculto'||name==='vuelta')OP.sangre(name==='vuelta')
   pasoGore(k,name==='corte')
   const en=Game.en,a=en.p[1],baja=cam==='baja'
   Game.pl.group.visible=!baja
   camera.position.copy(a).add(V(.23,baja?-.32:.24,baja?1.87:1.51))
   camera.lookAt(a.x,a.y+(baja?-.92:.035),a.z)
   camera.fov=baja?55:48;camera.updateProjectionMatrix()
   Post.warm=1;dibujar(0);dibujar(0)
   return {png:canvas.toDataURL('image/png').split(',')[1],gl:renderer.getContext().getError(),chorro:!!Sangre.chorros?.visible,fragmentos:Sangre.coagulos?.count||0,pulsos:Sangre.pulsos?.length||0,hp:en.body.vit,bleed:en.body.bleed,hoja:Game.pl.blade.model.userData.sangre.value,heridas:en.cu.un.uH.value.filter(x=>x.w>0).length,drops:typeof Sangre!=='undefined'?Sangre.im?.count:FX.drops.filter(d=>d.live&&!d.m).length,piso:typeof Sangre!=='undefined'?Sangre.piso.filter(m=>m.lista).length:0}
  },{name,k,cam})
  const {png,...stats}=res
  fs.writeFileSync(dir+name+'.png',Buffer.from(png,'base64'))
  console.log(name,stats.hp,stats.hoja,stats.heridas,stats.drops,stats.piso,stats.gl)
  result.frames.push({name,...stats})
  assert.equal(stats.gl,0)
 }
 if(label!=='antes'){
   const [clean,cut,fan,,floor,old,hidden,back]=result.frames
   assert.ok(clean.hp>cut.hp&&cut.hp===old.hp&&old.hp===hidden.hp)
   assert.ok(cut.drops>30&&fan.drops>30&&cut.heridas>0&&floor.piso>10&&old.hoja>.2)
   assert.ok(hidden.hoja===0&&hidden.drops===0&&hidden.heridas===0)
   assert.equal(back.heridas,old.heridas);assert.equal(back.hoja,old.hoja)
   assert.ok(!clean.chorro&&cut.chorro&&cut.fragmentos>0)
   assert.ok(old.pulsos>cut.pulsos&&old.fragmentos===cut.fragmentos)
   assert.ok(!hidden.chorro&&!hidden.fragmentos&&back.fragmentos===old.fragmentos)
   result.replay=await p.evaluate(()=>{
     Game.st='pause';Repe.abrir('pause');Repe.pin=true
     const arr=[]
     for(const f of [inicio-4,inicio+6,inicio+113,inicio-4,inicio+6]){
       Repe.f=f;Repe.cuadro(0);dibujar(0)
       arr.push([Game.en.cu.un.uH.value.filter(x=>x.w>0).length,Sangre.im.count,Sangre.piso.filter(q=>q.lista).length,Game.av.e.blade.model.userData.sangre.value,renderer.getContext().getError(),Sangre.chorros.visible,Sangre.coagulos.count])
     }
     Repe.salir();dibujar(0)
     return arr
   })
   const [pre,at,post,pre2,at2]=result.replay
   console.log('Repetición',result.replay)
   assert.deepEqual(pre,[0,0,0,0,0,false,0]);assert.deepEqual(pre,pre2);assert.deepEqual(at,at2)
   assert.ok(at[0]&&at[1]>30&&at[3]&&post[2]>10&&at[5]&&at[6]>0&&post[6]===at[6])
   result.tests=await p.evaluate(()=>{
     const out={}
     function muestra(nombre){
       dibujar(0)
       out[nombre]={chorro:Sangre.chorros.visible,fragmentos:Sangre.coagulos.count,gotas:Sangre.im.count,piso:Sangre.piso.filter(x=>x.lista).length,visible:Mundo.uG.uRojo.value,hoja:Game.pl.blade.model.userData.sangre.value,herida:Game.en.cu.un.uHd.value[0].w,gl:renderer.getContext().getError()}
     }
     const en=Game.en
     Game.st='fight';Game.show(null);OP.sangre(true)
     Sangre.limpiar()
     CL.b.copy(en.p[0]).lerp(en.p[1],.86);CL.n.set(0,0,1)
     Combat.land(Game.pl,en,2,'pecho',9,.96,1,1,V(.08,-.09,-1))
     Grab.now+=.12;muestra('punta')
     OP.sangre(false);muestra('sin')
     OP.sangre(true);muestra('con')
     Sangre.limpiar();muestra('reinicio')
     en.st='muerto'
     en.wound={b:0,p:V(0,.125,0).applyMatrix4(en.cu.B[0].clone().invert())}
     en.proximaGota=0
     Sangre.sangrar(en,.1)
     Grab.now+=.3;muestra('caida');Grab.now+=1.6;muestra('charco')
     OP.sangre(false);muestra('oculto')
     return out
   })
   const t=result.tests
   console.log('Punta, opción y charco',t)
   assert.ok(t.punta.herida<0&&t.punta.gotas>0)
   assert.equal(t.sin.gotas+t.sin.hoja+t.oculto.visible+t.sin.herida,0)
   assert.equal(t.con.gotas,t.punta.gotas)
   assert.ok(t.punta.chorro&&t.con.chorro&&!t.sin.chorro&&!t.reinicio.chorro)
   assert.equal(t.sin.fragmentos+t.reinicio.fragmentos,0)
   assert.equal(t.reinicio.piso+t.reinicio.hoja+t.reinicio.gotas,0)
   assert.ok(t.charco.piso>t.caida.piso&&t.charco.piso>=22)
   assert.ok(Object.values(t).every(x=>x.gl===0))
 }
 assert.deepEqual(result.errors,[])
 result.ok=true
}finally{
 fs.writeFileSync(dir+'control.json',JSON.stringify(result,null,2)+'\n')
 await b.close()
}