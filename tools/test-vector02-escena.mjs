import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// Verificar la geometría que realmente consume el navegador, después de
// cuantizar. Comparar sólo los contadores Blender no detecta un colapso.
const parts=JSON.parse(readFileSync('src/vector02/parts.json','utf8'))
const layout=JSON.parse(readFileSync('tools/vector02-parts/parts.json','utf8'))
const specs=new Map(Object.values(layout.parts).flatMap(s=>s.items.filter(i=>i.pivot).map(i=>[i.prefix,i])))
assert.deepEqual(Object.keys(parts).sort(),['palette','optic','station',...specs.keys()].sort())
const servo=layout.parts['47_servo']
assert.ok(servo.envelope.max.every((v,k)=>v<=layout.bounds.max[k]+layout.tolerance))
assert.ok(servo.envelope.min.every((v,k)=>v>=layout.bounds.min[k]-layout.tolerance))
assert.ok(servo.items.reduce((sum,item)=>sum+Buffer.from(parts[item.prefix].i,'base64').length/6,0)<=servo.budget)
for(const key of Object.keys(parts).filter(k=>k!=='palette')){
 const v=Buffer.from(parts[key].v,'base64'),idx=Buffer.from(parts[key].i,'base64')
 const n=v.length/10,seen=new Set()
 assert.ok(Number.isInteger(n)&&n>0&&idx.length%6===0)
 for(let i=0;i<v.length;i+=10){
   const d=Math.hypot(v.readInt8(i+6),v.readInt8(i+7),v.readInt8(i+8))
   assert.ok(Math.abs(d-127)<1&&v[i+9]<parts.palette.length)
 }
 const spec=specs.get(key)
 if(spec&&spec.size){
   const [x,z,y]=spec.size
   const relief=Math.max(z,...Object.values(layout.parts).flatMap(s=>s.items.filter(i=>i.prefix===key).map(i=>i.size[1]/2-i.at[1])))
   const centered=specs.get(key).pivot[1]===-z/2
   const ranges=[[-x/2,x/2],[-y/2,y/2],centered?[-z/2,z/2]:[0,relief]]
   for(let k=0;k<3;k++){
     let lo=Infinity,hi=-Infinity
     for(let i=k*2;i<v.length;i+=10){
       const q=v.readInt16LE(i)/(parts[key].scale??60000)
       lo=Math.min(lo,q);hi=Math.max(hi,q)
     }
     if(parts[key].scale){
       assert.equal(parts[key].scale,18000)
       // La arquitectura permite siluetas caladas dentro del límite de montaje.
       const [min,max]=ranges[k],tol=layout.tolerance
       assert.ok(lo>=min-tol&&hi<=max+tol&&(k===2?Math.abs(lo)<=tol&&hi>0:hi-lo>=.9*(max-min)-tol),
         key+' · anclaje o luz fuera de rango en '+k+' '+[lo,hi])
     }else assert.ok(Math.abs(lo-ranges[k][0])<layout.tolerance&&Math.abs(hi-ranges[k][1])<layout.tolerance,
       key+' · pivote o dimensión incorrecta en '+k+' '+[lo,hi])
   }
 }
 const point=i=>{
   const j=idx.readUInt16LE(i);assert.ok(j<n);seen.add(j)
   return [0,2,4].map(k=>v.readInt16LE(10*j+k))
 }
 for(let i=0;i<idx.length;i+=6){
   const a=point(i),b=point(i+2),c=point(i+4)
   const [x,y,z]=b.map((p,k)=>p-a[k]),[u,w,h]=c.map((p,k)=>p-a[k])
   assert.ok(x*w!==u*y||y*h!==z*w||z*u!==h*x,key+' · cara colapsada')
 }
 assert.equal(n,seen.size)
 console.log(key,n,'vértices',idx.length/6,'triángulos')
}
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,260)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text().slice(-300))})
 await p.goto(pathToFileURL('docs/VectorZero-Webcam.html').href+'#qa')
 await p.waitForFunction(()=>window.vectorTest)
 // Comparar la matriz de cada instancia contra el hueso en movimiento y
 // contra el cuerpo libre después del impacto. No exige que el jugador acierte.
 const fitted=await p.evaluate(()=>{
   const v=window.vectorTest,seen={},present=new Set()
   let comparisons=0
   for(const [sector,kind,id,zone] of [[0,'guard','cuirass','core'],[3,'hound','tendon','legR'],
     [4,'drone','stator','rotorL'],[10,'boss','scute','core'],[22,'boss','scute','core'],
     [29,'boss','scute','core'],[29,'guard','clutch','armL']]){
     v.prefs.quality=2
     v.begin(v.checkpoint(sector,1))
     if(v.page==='brief')v.act('play')
     const g=v.g,w=v.view
     if(kind==='boss'&&sector===29){
       // La oleada del jefe es la tercera. Aislarla de las patrullas previas.
       g.units.length=g.boxes.length=0
       g.wave=1;g.spawn()
     }
     for(let n=0;n<430;n++)g.update(1/120,{aim:{x:.48,y:.49},swap:-1,covered:true})
     v.paint()
     const u=g.units.find(a=>a.kind===kind&&w.units[a.id]?.root.visible)
     if(!u)throw Error('Falta el portador '+kind+' en '+sector)
     const rig=w.units[u.id]
     if(kind==='boss'){
       const module={10:'loader',22:'hive',29:'quench'}[sector]
       if(rig.bones.stations.length!==2)throw Error('Par de hombreras ausente en '+sector)
       for(const {lift,shell} of rig.bones.stations){
         if(shell.name!=='VZ02/'+module||shell.parent!==lift||lift.parent!==rig.bones.body||
           !shell.visible||!shell.geometry.index.count||!shell.matrixWorld.elements.every(Number.isFinite))
           throw Error('Montaje incorrecto de '+module)
         present.add(module)
       }
     }
     const part=rig.fittings.find(f=>f.zone===zone&&f.node.name==='VZ02/anclaje/'+id)
     const independent=rig.bones.plates[zone].includes(part.node)
     const host=independent?part.node:part.node.parent,old=host.parent
     for(let n=0;n<30;n++){
       g.t+=1/60
       if(n===9||(independent&&n===13)){
         u.zone=zone;u.damage[zone]=1;u.serialHit=(u.serialHit||0)+1
       }
       if(n===28)u.fall=1
       w.render(g,1/60,[])
       if(n===14&&host.parent===old)throw Error('Sigue atornillada '+id)
       const counts=new Map()
       for(const actor of g.units){
         const r=w.units[actor.id]
         if(!r?.root.visible||!r.fittings)continue
         if(!seen[actor.kind])seen[actor.kind]=r.fittings.length
         for(const {node,group} of r.fittings){
           present.add(node.name.split('/').at(-1))
           const i=counts.get(group)||0
           counts.set(group,i+1)
           if(node.visible||!group.visible||i>=group.count||i>=group.instanceMatrix.count)
             throw Error('Lote desfasado '+node.name)
           const world=node.matrixWorld.elements,draw=group.instanceMatrix.array
           for(let j=0;j<16;j++)if(!(Math.abs(world[j]-draw[i*16+j])<.00005))throw Error('Pivote '+node.name)
           comparisons++
         }
       }
       for(const group of w.scene.children)if(group.name.startsWith('VZ02/blindaje/')&&group.count!==(counts.get(group)||0))
         throw Error('Quedó una pieza sin portador '+group.name)
     }
   }
   return {seen,present:[...present],comparisons}
 })
 console.log(fitted)
 assert.deepEqual(fitted.seen,{guard:18,hound:11,drone:12,boss:26})
 for(const [name,group] of Object.entries(layout.parts))if(name==='47_servo'||parseInt(name)>=50)
   for(const {prefix} of group.items)assert.ok(fitted.present.includes(prefix),prefix)
 const data=await p.evaluate(()=>{
   const v=window.vectorTest
   const totals={scan:0,evacuations:0,support:0,reply:0,deflect:0,groups:0}
   for(const [index,reduced] of [[0,false],[18,false],[18,true]]){
     v.prefs.quality=reduced?0:2;v.prefs.reduced=reduced
     v.begin(v.checkpoint(index,1))
     const g=v.g,w=v.view
     const input={aim:{x:.52,y:.45},swap:-1,covered:true}
     const step=1/120
     // Acelerar sólo el render. La patrulla y los tiempos usan 120 Hz.
     for(let frame=0;frame<170;frame++){
       for(let j=0;j<6;j++)g.update(step,input)
       const events=g.events.splice(0)
       w.render(g,step*6,events)
       if(g.evacCue){totals.evacuations++;g.evacCue=null}
       if(g.crossfire){
         const ally=g.allies[g.crossfire.slot]
         if(!ally?.ready||ally.side!==g.crossfire.side||ally.mark.distanceTo(g.crossfire.to)>.001)throw Error('Destino policial incorrecto')
         if(!reduced)totals.reply++
         g.crossfire=null
       }
       if(g.deflection){if(!reduced)totals.deflect++;g.deflection=null}
       if(reduced&&g.policeMuzzle)throw Error('Destello con movimiento reducido')
       if(!reduced&&g.policeMuzzle)totals.support++
       if(!reduced&&g.units.some(u=>u.scanning&&u.sensorOrigin))totals.scan++
       if(frame%17===0){
         const batch=w.scene.getObjectByName('VZ02/ópticas activas')
         if(batch.count!==w.units.filter(o=>o.root.visible&&o.optic).length)throw Error('Sensores que faltan')
         const shell=w.scene.getObjectByName('VZ02/núcleos activos')
         if(shell.count!==w.units.filter(o=>o.root.visible&&o.keel).length||w.units.some(o=>o.root.visible&&o.keel?.visible))
           throw Error('Lote del núcleo incompleto o duplicado')
         if(batch.count>1)totals.groups++
         if(w.gl.getContext().getError())throw Error('Fallo WebGL')
       }
     }
     if(g.hp!==5||g.file.kills||g.file.shots)throw Error('El fuego cruzado alteró los puntos')
   }
   // El pulso debe poder evitarse con un tiro real al visor mientras
   // vuela el objeto. Conservar las posturas de la cámara y de los rigs.
   v.prefs.reduced=false;v.prefs.quality=2
   for(const sector of [0,6,13,23])for(const stop of [false,true]){
     v.begin(v.checkpoint(sector,1))
     const g=v.g,frame={aim:{x:.52,y:.39},swap:-1}
     let throws=0,landings=0,stopped=false
     for(let i=1;i<=528;i++){
       g.update(1/120,frame)
       if(i%4)continue
       const events=g.events.splice(0)
       for(const e of events){
         if(e.name==='throw'&&e.from){
           throws++
           if(e.to.y>.06)throw Error('Pulso fuera del suelo')
         }
         if(e.name==='snap')landings++
       }
       if(stop&&g.t>3.24&&!stopped){
         const u=g.units.find(o=>o.scanning)
         if(u&&g.trace(g.head(u))?.u===u){
           g.aim=g.head(u);g.shoot()
           stopped=u.damage.head>=1
         }
       }
       v.view.render(g,1/30,events)
     }
     if(landings!==2||throws!==Number(!stop)||stopped!==stop||g.file.mistakes)
       throw Error('Interacción de transeúnte '+[sector,stop,throws,landings,stopped])
   }
   for(const people of [1,2]){
     v.act('editor')
     document.getElementById('loc').value='6'
     document.getElementById('people').value=String(people)
     v.act('launch')
     const g=v.g
     if(g.sector.m!==6||g.sector.s!==0||g.units.filter(u=>u.friend).length!==people)
       throw Error('La práctica no conservó los civiles')
     if(v.view.scene.children.some(o=>o.name.startsWith('Evacuación')))
       throw Error('Pasajeros en pasarela inexistente')
   }
   return totals
 })
 console.log(data)
 for(const [k,n] of Object.entries(data))assert.ok(n>0,k)
 const stats=await p.evaluate(()=>{
   const v=vectorTest,results=[]
   for(const [quality,sector] of [[0,0],[1,23],[2,28]]){
     v.prefs.quality=quality;v.prefs.reduced=false
     v.begin(v.checkpoint(sector,1))
     if(v.page==='brief')v.act('play')
     const w=v.view,g=v.g,r=w.gl,gl=r.getContext(),cam=w.camera
     for(let n=0;n<400;n++)g.update(1/120,{aim:{x:.45,y:.48},swap:-1})
     for(let weapon=0;weapon<3;weapon++){
       // Aislar el shader de los tres modelos sin tocar el progreso guardado.
       g.armory=3;g.slot=weapon+1;v.paint()
       let found=false
       w.hand.root.traverse(o=>{
         const m=o.material
         if(!m?.uniforms?.service)return
         if(!m.uniforms.vzField||!m.fragmentShader.includes('vzRadiance(eye,n,shelter)'))throw Error('Arma sin luz '+weapon)
         found=true
       })
       if(!found)throw Error('No se encontró el arma '+weapon)
     }
     const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
     const frame=()=>{
       w.draw(g)
       const pixels=new Uint8Array(width*height*4)
       gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
       return pixels
     }
     const state=()=>JSON.stringify([g.t,g.camera,g.file,r.toneMappingExposure,cam.position,cam.quaternion])
     const key=()=>window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyG',key:'g'}))
     const before=state()
     frame()
     const on=frame();key()
     if(v.prefs.bounce)throw Error('G no apagó la luz de rebote')
     const off=frame();key()
     const restored=frame()
     if(!v.prefs.bounce||before!==state())throw Error('Cambió la exposición, el tiempo o la cámara')
     cam.position.x+=.00001
     const shifted=frame()
     cam.position.x-=.00001
     let modified=0,drift=0,jitter=0
     for(let i=0;i<on.length;i+=4){
       if(Math.abs(on[i+1]-off[i+1])>2)modified++
       if(Math.abs(on[i+1]-restored[i+1])>2)drift++
       if(Math.abs(restored[i+1]-shifted[i+1])>12)jitter++
     }
     if(modified<width*height*.01||drift>width*height*.001||jitter>width*height*.01||gl.getError())
        throw Error('Comparación de luz '+[quality,modified,drift,jitter])
     results.push({sector,quality,width,height,modified,drift,jitter})
   }
   return results
 })
 console.log(stats)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
