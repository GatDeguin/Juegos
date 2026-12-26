// node tools/liza-lesiones.mjs [compilación] [etiqueta]
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const [html='docs/Liza.html',tag='prueba']=process.argv.slice(2)
assert.match(tag,/^[\w-]+$/)
const dir='informes/liza/hemorragia/'+tag+'/'
fs.mkdirSync(dir,{recursive:true})
const result={hash:createHash('sha256').update(fs.readFileSync(html)).digest('hex'),errors:[],casos:[]}
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
 p.on('pageerror',e=>{console.log(e.stack.slice(0,360));result.errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,630));result.errors.push(m.text().slice(0,480))}})
 await p.addInitScript(()=>{window.seed=n=>{let s=n;Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)};seed(3642);window.PERFIL='alto'})
 await p.goto(pathToFileURL(html).href+'#quieto')
 await p.waitForFunction(()=>window.LISTO,null,{timeout:150000})
 await p.evaluate(()=>{
   window.iniciar=(id=0,arma='armas')=>{
     seed(4747)
     Game.modo='torneo';Game.run=START();Game.st='fight';Game.show(null)
     Game.lec=null;Game.stop=Game.slow=Game.t=Game.clock=Game.pts=0
     input.mode='mouse';input.keys={};input.mx=.36;input.my=.1;input.th=0
     input.lmb=input.rmb=input.half=input.two=false
     input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8).normalize()
     input.mvx=input.mvz=input.adv=input.lean=input.duck=0
     Game.nuevo(RIVALS[id],{...RIVALS[0].gear},arma,{amb:'manana'})
     Opc.sangre=true;Post.grano=0;Game.fv=1
     const e=Game.en
     e.zz=.56;e.set('guardia');e.next=20;e.colocar()
     for(let k=0;k<49;k++)Game.tick(1/60,k*1000/60)
     e.draw(1/60);Game.pl.draw(1/60)
   }
   window.cortar=(i,v=17,th=0)=>{
     const pl=Game.pl,e=Game.en,b=BONES[i]
     CL.b.copy(e.p[b.a]).lerp(e.p[b.b],.31);CL.n.set(0,0,1)
     pl.peso=1;pl.breath=100
     Combat.land(pl,e,i,b.z,v,.94,1,th,V(v*.88,-v*.32,-v*.3))
   }
   window.renderHerida=(baja=false)=>{
     const e=Game.en,centro=e.p[1]
     Game.pl.group.visible=false
     camera.position.set(e.x+.43,baja?.79:1.42,e.zz+2.32)
     camera.lookAt(centro.x,baja?.26:1.06,e.zz)
     camera.fov=49;camera.updateProjectionMatrix();Post.warm=1
     dibujar(0);dibujar(0)
     const ev=Miembros.eventos[0]
     const datos={visible:!!ev?.pieza.visible,partes:ev?.geos.length||0,triangulos:ev?.geos.reduce((a,g)=>a+g.index.count/3,0)||0,
       mask:Miembros.cuerpos.get(e.cu)?.mask||0,estado:e.st,armado:e.armed,gl:renderer.getContext().getError()}
     return {png:canvas.toDataURL('image/png').split(',')[1],...datos}
   }
 })
 const guardar=async(name,baja=false)=>{
   const {png,...stats}=await p.evaluate(baja=>renderHerida(baja),baja)
   fs.writeFileSync(dir+name+'.png',Buffer.from(png,'base64'))
   console.log(name,stats.visible,stats.triangulos,stats.mask,stats.estado,stats.gl)
   result.casos.push({name,...stats});assert.equal(stats.gl,0)
   return stats
 }
 for(const [i,name,bit] of [[6,'derecho',2],[8,'izquierdo',1],[10,'piernaD',8],[12,'piernaI',4]]){
   const inicial=await p.evaluate(i=>{
     iniciar()
     window.primer=Grab.n
     cortar(i)
     for(let k=0;k<11;k++)Game.tick(1/60,Game.clock*1000)
     return [Game.en.body.perdidas,Game.en.body.z[BONES[i].z],Miembros.eventos.length]
   },i)
   console.log(name,inicial)
   const toma=await guardar(name)
   assert.equal(inicial[0],bit);assert.ok(toma.triangulos>10&&toma.visible&&toma.mask===bit)
   await p.evaluate(()=>{for(let k=0;k<104;k++)Game.tick(1/60,Game.clock*1000)})
   const suelo=await guardar(name+'-suelo',true)
   assert.ok(suelo.visible)
   const replay=await p.evaluate(()=>{
     Game.st='pause';Repe.abrir('pause');Repe.pin=true
     const a=[]
     for(const f of [primer-2,primer+9,primer+65,primer-2,primer+9]){
       Repe.f=f;Repe.cuadro(0);dibujar(0)
       const e=Miembros.eventos[0]
       a.push([e.pieza.visible,Miembros.cuerpos.get(Game.en.cu).mask,e.pieza.visible?e.pieza.matrix.elements.slice():null])
     }
     Repe.salir()
     OP.sangre(false);dibujar(0)
     a.push([Miembros.eventos[0].pieza.visible,Miembros.cuerpos.get(Game.en.cu).mask])
     OP.sangre(true);dibujar(0)
     return a
   })
   assert.deepEqual(replay[0],[false,0,null]);assert.deepEqual(replay[0],replay[3]);assert.deepEqual(replay[1],replay[4])
   assert.ok(replay[1][0]&&replay[2][0]);assert.deepEqual(replay[5],[false,0])
 }
 result.movimiento=await p.evaluate(()=>{
   const salida={}
   // La misma pose y la misma orden de avance, con daños de intensidad controlada.
   for(const zona of ['sano','brazoD','brazoI','piernaD','piernaI','pecho','vientre','cabeza']){
     iniciar()
     const en=Game.en,pl=Game.pl
     Opc.sangre=false
     if(zona!=='sano')for(const cuerpo of [en.body,pl.body]){
       cuerpo.z[zona]=.25*ZONES[zona].hp
       for(let k=0;k<120;k++)cuerpo.tick(1/120)
     }
     en.hand.set(.21,1.45,.41);en.bdir.set(.12,.83,.52).normalize()
     input.h.set(.21,-.10,.42);input.d.set(.04,.56,.84).normalize()
     input.mvx=input.adv=input.swing=input.th=0;input.mvz=1
     pl.targets()
     const altura=pl.Ht.y
     for(const f of Object.values(en.feet)){f.a.copy(f.p);f.t=.5;f.y0=f.y}
     for(let k=0;k<20;k++)en.pose(1/60)
     for(const f of Object.values(en.feet))f.t=.5
     en.pose(0)
     const paso=[en.tg[12].y-en.J.fL.y,en.tg[15].y-en.J.fL.y]
     const anterior=en.tg[9].y,libre=en.tg[6].y
     en.parryAs={k:'alto'}
     en.hand.set(.2,1,.24)
     en.parry(pl,.025)
     const bloqueo=en.hand.y
     seed(901);en.attack(pl,'alto')
     const z=pl.zz
     pl.breath=30;pl.blade.vt.set(0,0,0);pl.vx=pl.vz=0
     let izq=0,der=0
     for(let j=0;j<120;j++){
       pl.update(1/120,en)
       const [l,r]=pl.apoyos.pies,a=pl.apoyos.ankle
       izq=Math.max(izq,l.p.y-a);der=Math.max(der,r.p.y-a)
     }
     salida[zona]={altura,alcance:anterior,libre,bloqueo,preparacion:en.wT,golpe:en.sT,paso,avance:z-pl.zz,aliento:pl.breath,izq,der}
   }
   return salida
 })
 const {sano,brazoD,brazoI,piernaD,piernaI,pecho,vientre,cabeza}=result.movimiento
 console.log('Movilidad',sano,brazoD,piernaI)
 assert.ok(brazoD.altura<sano.altura&&brazoD.alcance<sano.alcance&&brazoD.bloqueo<sano.bloqueo&&brazoD.golpe>sano.golpe)
 assert.ok(brazoI.libre<sano.libre&&Math.abs(brazoI.altura-sano.altura)<.0001)
 assert.ok(piernaD.paso[1]<piernaD.paso[0]&&piernaI.paso[0]<piernaI.paso[1])
 assert.ok(piernaI.izq<piernaI.der&&piernaD.der<piernaD.izq&&piernaI.avance<sano.avance)
 assert.ok(vientre.aliento<sano.aliento&&pecho.aliento<sano.aliento&&cabeza.preparacion>sano.preparacion)
 result.controles=await p.evaluate(()=>{
   const casos={}
   for(const [nombre,id,arma,i,v,th] of [['coraza',6,'mandoble',6,19,0],['punta',0,'armas',6,16,1],['mazazo',0,'maza',6,18,0],['leve',0,'armas',6,4,0],['sinSangre',0,'armas',6,17,0],['leccion',0,'armas',6,17,0]]){
      iniciar(id,arma)
      if(nombre==='sinSangre')OP.sangre(false)
      if(nombre==='leccion')Game.lec={i:0,hit:0,fil:0}
      cortar(i,v,th)
      casos[nombre]=[Game.en.body.perdidas,Miembros.eventos.length]
   }
   return casos
 })
 for(const [nombre,par] of Object.entries(result.controles))assert.deepEqual(par,[nombre==='sinSangre'?2:0,0])
 result.jugador=await p.evaluate(()=>{
   const casos=[]
   for(const zona of Miembros.zonas){
      iniciar()
      const pl=Game.pl
      const r=pl.body.hit(zona,WEAPONS.mandoble,19,.95,1,0,false,1)
      const ok=Miembros.resolver(pl,zona,r,V(8,1,4),true)
      for(let j=0;j<16;j++)Game.tick(1/60,Game.clock*1000)
      dibujar(0)
      const ev=Miembros.eventos[0]
      casos.push({zona,ok,vivo:pl.alive,visible:ev?.pieza.visible,geos:ev?.geos.length,gl:renderer.getContext().getError()})
   }
   iniciar()
   return {casos,reinicio:Miembros.eventos.length+Miembros.cuerpos.size+Game.pl.body.perdidas+Game.en.body.perdidas}
 })
 assert.ok(result.jugador.casos.every(c=>c.ok&&c.visible&&c.geos>0&&!c.gl&&c.vivo===(c.zona==='brazoI')))
 assert.equal(result.jugador.reinicio,0)
 assert.deepEqual(result.errors,[])
 result.ok=true
}finally{
 fs.writeFileSync(dir+'lesiones.json',JSON.stringify(result,null,2)+'\n')
 await b.close()
}
