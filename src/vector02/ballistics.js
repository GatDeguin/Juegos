import * as T from 'three'
import {vertexShader,fragmentShader} from './discharge.js'
import {residue,spall} from './spall.js'

// Un solo lote de cuadrados. Las ráfagas escriben en un anillo, sin
// reconstruir los atributos de las partículas en vuelo en cada cuadro.
const smoke=0,fire=1,ripple=2,spark=3,flare=4,arc=5,beam=6,round=7,dust=8
const amber=[2.2,.59,.051],ice=[.24,1.07,2.55],red=[2.38,.175,.029]
const ash=[.265,.293,.334],plasma=[.213,.773,2.31],gold=[1.89,.872,.14]
const V=()=>new T.Vector3(),tau=2*Math.PI

function spray(scene,q,spill){
 const grains=spall(scene,q)
 const max=[160,416,736][q],geo=new T.InstancedBufferGeometry()
 const square=new T.PlaneGeometry(2,2)
 geo.setIndex(square.index);geo.setAttribute('position',square.attributes.position)
 const buffer=(name,n)=>{
   const a=new T.InstancedBufferAttribute(new Float32Array(n*max),n)
   a.setUsage(T.DynamicDrawUsage)
   geo.setAttribute(name,a);return a
 }
 const origin=buffer('originTime',4),motion=buffer('motionLife',4)
 const style=buffer('style',4),color=buffer('tint',3)
 const attributes=[origin,motion,style,color]
 let seed=882231
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const cells=Uint8Array.from({length:128*128},()=>255*random())
 const noise=new T.DataTexture(cells,128,128,T.RedFormat)
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter
 noise.generateMipmaps=true;noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true
 const clock={value:0}
 const mat=new T.ShaderMaterial({
   uniforms:{grit:{value:noise},clock},
   depthWrite:false,transparent:true,premultipliedAlpha:true,
   vertexShader,fragmentShader
 })
 const cluster=new T.Mesh(geo,mat)
 cluster.name='Descarga · presión y condensación'
 cluster.frustumCulled=false;cluster.renderOrder=7;cluster.visible=false
 geo.instanceCount=0
 scene.add(cluster)
 let time=0,expires=0,cursor=0,pending=0,count=0,longest=0
 function spawn(p,k,r,life,c,x=0,y=0,z=0,angle=random()*tau,delay=0,gain=1){
   origin.setXYZW(cursor,p.x,p.y,p.z,time+delay)
   motion.setXYZW(cursor,x,y,z,life)
   style.setXYZW(cursor,r,k,angle,gain)
   color.setXYZ(cursor,c[0],c[1],c[2])
   longest=Math.max(longest,delay+life)
   cursor=(cursor+1)%max
   pending=Math.min(max,pending+1)
   count=Math.min(max,count+1)
 }
 function step(dt,reduced,g){
   grains.update(g,dt)
   time+=dt
   clock.value=time
   // Alinear los nacimientos con este cuadro aunque el anterior se haya
   // demorado. Una pausa o un repintado con dt=0 no adelantan las estelas.
   expires=Math.max(expires,time+longest)
   longest=0
   if(reduced||time>=expires){
     cluster.visible=false
     count=pending=cursor=geo.instanceCount=0
     expires=time
   }else{
     if(pending){
       const first=(cursor-pending+max)%max,n=Math.min(max-first,pending)
       for(let i=0;i<pending;i++)origin.array[((first+i)%max)*4+3]+=dt
       for(const a of attributes){
         a.clearUpdateRanges()
         a.addUpdateRange(first*a.itemSize,n*a.itemSize)
         if(n<pending)a.addUpdateRange(0,(pending-n)*a.itemSize)
         a.needsUpdate=true
       }
       pending=0
     }
     cluster.visible=true
     geo.instanceCount=count
   }
 }

 // División recursiva de un segmento real. La amplitud del quiebre
 // decrece en cada escala, los extremos de cada bifurcación coinciden.
 const tips=Array.from({length:5},V),fork=V(),end=V()
 function forkArc(a,b,depth,width,rough,life,delay,phase,gain,branch){
   if(!depth){
     spawn(a,arc,width,life,plasma,b.x,b.y,b.z,phase,delay,gain)
     return
   }
   const mid=tips[depth]
   mid.lerpVectors(a,b,.5)
   mid.x+=(random()-.5)*rough
   mid.y=Math.max(.072,mid.y+(random()-.5)*rough)
   mid.z+=(random()-.47)*rough*.46
   forkArc(a,mid,depth-1,width,rough*.55,life,delay,phase,gain,false)
   forkArc(mid,b,depth-1,width*.94,rough*.55,life,delay,phase,gain*.94,false)
   if(branch){
     fork.copy(mid)
     fork.x+=rough*(random()-.5)
     fork.y=Math.max(.072,mid.y+rough*(random()-.5))
     fork.z+=rough*.38
     forkArc(mid,fork,depth-1,width*.64,rough*.33,life,delay,phase,gain*.65,false)
   }
 }
 function discharge(p,radius,n,delay=0){
   const base=random()*tau
   for(let j=0;j<n;j++){
     const angle=base+(j+random()*.48)*tau/n
     const extent=(.66+random()*.57)*radius
     end.set(p.x+extent*Math.cos(angle),Math.max(.087,p.y+extent*Math.sin(angle)),p.z+.09+extent*.28)
     forkArc(p,end,q===2?4:q?3:2,.029,extent*.64,.134+random()*.099,delay+.023*j,angle,.96,q>0)
   }
 }
 function shower(p,size,num,shade){
   const plume=random()*tau
   for(let j=0;j<num;j++){
     const a=j%3?plume+(random()-.5)*1.31:random()*tau
     const speed=(1.36+4.7*random())*size
     spawn(p,spark,.007+.018*random()*random(),.29+.34*random(),j%3?shade:gold,
       Math.cos(a)*speed,Math.sin(a)*speed+.72*size,(random()-.18)*speed,
       a,random()*.041,.78+random()*.71)
   }
 }
 function blast(p,kind){
   const scale=kind==='boss'?1.54:kind==='drone'?.62:kind==='charge'?.74:.96
   const gas=kind==='drone'?ice:amber
   grains.burst(p,scale)
   spill?.(p,kind==='drone'?'ally':'machine',scale*2.95)
   spawn(p,ripple,1.92*scale,.294,gas)
   spawn(p,fire,.764*scale,.184,gas,0,.34,1)
   spawn(p,flare,1.06*scale,.106,gas)
   for(let j=0;j<(q?9:4);j++){
     const a=random()*tau,s=(1.03+random()*2.4)*scale
     const x=Math.cos(a)*s,y=Math.sin(a)*s+.71,z=.37+random()*1.15
     const delay=j*.011
     spawn(p,smoke,(.58+random()*.48)*scale,.53+random()*.59,ash,x*.54,.59+y*.28,z*.39,a,delay)
     spawn(p,fire,(.33+random()*.42)*scale,.129+random()*.172,gas,x,y,z,a,delay)
   }
   // El frente alcanza el piso después del destello. Sólo levanta polvo
   // si queda energía en el punto de contacto con el suelo.
   const force=Math.max(0,scale-p.y*.4)
   if(force>.09){
     const n=[3,6,9][q],delay=p.y*.047
     for(let i=0;i<n;i++){
       const a=(i+random()*.45)*tau/n,v=force*(1.91+random()*1.56)
       end.set(p.x,.064,p.z)
       spawn(end,dust,.52+.57*force,.43+random()*.39,ash,Math.cos(a)*v,.22+random()*.39,
         Math.sin(a)*v,a,delay+.052*random(),force*.8)
     }
   }
   shower(p,scale*1.57,[14,32,53][q],gas)
   if(kind!=='charge')discharge(p,scale*1.26,[2,3,4][q],.047)
 }
 function flash(p,type,weight=1){
   spill?.(p,type,weight)
   const shade=type==='machine'?red:type==='ally'?ice:amber
   const r=weight*(type==='player'?.119:.312)
   spawn(p,flare,r*1.24,.082,shade)
   spawn(p,fire,r*.72,.084,shade)
   spawn(p,smoke,r*1.23,.361,ash,(random()-.5)*.23,.32,-.17)
 }
 function impact(p,type,event){
   const bright=type==='shield'||type==='ally',plate=type==='plate',near=type==='cover'
   const scale=near?.31:plate?1.18:bright?.85:.73
   const c=bright?ice:amber
   if(near&&event||plate||type==='metal'){
     const surface=event?.surface||'steel',m=residue(surface)
     const split=event?.shatter||event?.hp===0
     const energy=(split?1.41:event?.pressure?.88:1.07)*(near?1:1.32)
     const n=split?[11,19,29][q]:near?[4,8,12][q]:[3,5,8][q]
     const lateral=near?T.MathUtils.clamp((p.x-(event.sourceX??0))*.18,-.68,.68):0
     grains.eject(p,surface,n,energy,near,split,lateral)
     const count=m.metal?1:q?4:2
     for(let i=0;i<count;i++){
       const weight=(.65+.35*random())*(split?1.34:1)
       spawn(p,dust,(near?.24:.44)*weight,.33+random()*.27,m.dust,
         lateral+random()-.5,.25+random()*.7,.24+random()*.45,random()*tau,.012*i,m.metal?.41:.76)
     }
     // La fibra y la piedra se pulverizan. No producen arcos eléctricos.
     if(!m.metal)return
     spill?.(p,'machine',split?.96:.42)
   }
   spawn(p,flare,.355*scale,.078,c)
   spawn(p,fire,.201*scale,.142,c,0,.06,.66)
   spawn(p,smoke,.38*scale,.426,ash,.09,.42,.38)
   shower(p,.82*scale,[4,8,14][q],c)
   if(!near&&(plate||bright||q===2))discharge(p,scale*(type==='shield'?1.18:.73),plate||type==='shield'?2:1)
 }
 function trace(from,to,type,weapon=0){
   const police=type==='ally',size=weapon===2?1.44:weapon===1?.82:1
   spawn(from,beam,(police?.038:.022)*size,.081,police?ice:gold,to.x,to.y,to.z,0,0,police?.85:.63)
 }
 // El brillo se concentra en el emisor o en la carga de la mano.
 // Sólo dibujar una muestra por intervalo, aun si se repinta al pausar.
 function prime(g,u){
   if(!u.hp||u.warn<.18||u.stun||u.inside||g.t-u.prepared<.032)return
   const source=u.throwing?u.grip:u.muzzle
   if(!source)return
   u.prepared=g.t
   const k=u.warn*u.warn
   spawn(source,flare,.113+.31*k,.092,u.throwing?amber:red,0,0,.08,0,0,.26+.7*k)
 }
 function counter(from,to,duration,elapsed){
   spawn(from,round,.054,duration,red,to.x,to.y,to.z,0,-elapsed)
 }
 const tail=V()
 function streak(at,p){
   if(p.thrown){
     if(p.age-(p.lastTrail??-1)<.058)return
     p.lastTrail=p.age
     spawn(at,smoke,.138,.28,ash,0,.43,0)
   }else if(p.age/p.duration<.875&&p.age!==p.lastTrail){
     // Dibujar sólo la porción ya recorrida. La intercepción corta la cola.
     p.lastTrail=p.age
     tail.lerpVectors(at,p,Math.min(1,.048/Math.max(.001,p.age)))
     spawn(tail,beam,p.pressure?.014:.031,p.pressure?.029:.046,p.pressure?gold:red,at.x,at.y,at.z,0,0,.89)
   }
 }
 return {step,flash,blast,streak,impact,trace,counter,prime,dispose(){
   grains.dispose();cluster.removeFromParent();geo.dispose();mat.dispose();noise.dispose()
 }}
}

export function ballistics(scene,q,fx,spill){
 const jet=spray(scene,q,spill),contact=V()
 // El emisor apunta al borde interior del chaleco también cuando el agente
 // se agacha. Un haz continuo evita que la señal dependa de los FPS.
 const sight=new T.Mesh(new T.CylinderGeometry(.005,.006,1,5),new T.MeshBasicMaterial({
   color:0xff3314,transparent:true,depthWrite:false,blending:T.AdditiveBlending
 }))
 const spot=new T.Mesh(new T.SphereGeometry(.031,8,6),new T.MeshBasicMaterial({color:0xff5028}))
 const up=V().set(0,1,0),ray=V()
 scene.add(sight,spot)
 let reply=null,warning=null
 function update(g,dt){
   const lock=g.lockOn,pin=lock&&g.allies[lock.slot].mark,emitter=lock?.u.muzzle
   sight.visible=spot.visible=!!(pin&&emitter&&lock.u.hp&&!lock.u.stun&&!g.shutdown&&!g.relay&&g.phase==='fight')
   if(sight.visible){
     const k=lock.elapsed/lock.duration
     sight.position.copy(emitter).lerp(pin,.5)
     sight.scale.y=ray.subVectors(pin,emitter).length()
     sight.quaternion.setFromUnitVectors(up,ray.normalize())
     sight.material.opacity=g.reduced?.82:.49+.49*k
     spot.position.copy(pin);spot.scale.setScalar(g.reduced?1:.78+.71*k)
   }
   if(g.flaskImpact){
     if(!g.reduced)jet.impact(g.flaskImpact,'cover')
     g.flaskImpact=null
   }
   if(g.civilPulse){
     warning=g.civilPulse;g.civilPulse=null
     warning.age=0
     if(!g.reduced){
       jet.flash(warning.from,'machine',.83)
       jet.counter(warning.from,warning.to,warning.duration,dt)
     }
   }
   if(warning){
     warning.age+=dt
     if(warning.age>=warning.duration){
       if(!g.reduced){
         fx.emit(warning.to,false,9)
         jet.impact(warning.to,'metal')
         g.emit('ricochet',g.project(warning.to.x,warning.to.y,warning.to.z))
       }
       warning=null
     }
   }
   if(!g.reduced&&g.policeMuzzle){
     const {from,to}=g.policeMuzzle
     jet.flash(from,'ally')
     jet.trace(from,to,'ally')
     jet.impact(to,'ally')
     fx.emit(to,true,7)
   }
   if(g.returnCue){
     const {side,slot,duration,source}=g.returnCue
     const from=source.muzzle||g.returnCue.from,to=g.allies[slot].mark||g.returnCue.to
     g.returnCue=null
     reply={from:V().copy(from),to:V().copy(to),side,slot,age:g.inbound?.age??0,duration,thrown:false,endX:to.x}
     g.crossfire=reply
     if(!g.reduced){
       jet.flash(from,'machine')
       jet.counter(from,to,reply.duration,dt)
     }
   }
   if(reply&&g.phase!=='fight')reply=null
   if(reply){
     const {to,duration}=reply
     reply.age+=dt
     if(reply.age>=duration&&!reply.hit){
       reply.hit=true
       if(!g.reduced){
         fx.emit(contact.copy(to),false,17)
         jet.impact(to,'ally')
       }
     }
     if(reply.age>duration+.23)reply=null
   }
   if(!g.reduced&&g.phase==='fight'&&!g.shutdown&&dt>0)
     for(const u of g.units)if(!u.friend)jet.prime(g,u)
   jet.step(dt,g.reduced,g)
 }
 return {update,flash:jet.flash,blast:jet.blast,streak:jet.streak,trace:jet.trace,impact:jet.impact,dispose(){
   for(const m of [sight,spot]){m.removeFromParent();m.geometry.dispose();m.material.dispose()}
   jet.dispose()
 }}
}
