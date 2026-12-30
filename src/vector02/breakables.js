import * as T from 'three'
import {clearPulse} from './patrol.js'
import {residue} from './spall.js'

// El mismo volumen sirve para el panel visible, la mira y los proyectiles.
// Reservar el corredor de evacuación y las puertas. Los módulos de suelo
// sólo se montan donde no hay civiles ni arrestos.
const screenH=2*Math.tan(29*Math.PI/180)
const ceilings=[4.94,0,4.31,5.36,0,0,0,5.41,6.96,6.96]
const tones=[0xffb45a,0xff7541,0x63e5d1,0xffad42,0xa8e9ff,0x779fff,0xff9853,0x44f1d8,0x67bbfa,0xc3acff]
export function fixtures(g){
 const {m,s,index,people,waves}=g.sector,slot=g.shelter.slot
 if(!waves.length)return []
 const list=[]
 for(const side of [-1,1]){
   const style=(slot*5+side+2)%3
   if(m<2&&side===(s===1?1:-1))continue
   const tall=style===2
   const x=side*(m===2?4.18:4.31)
   const z=-6.04-.16*((side+slot+1)%3)
   // No tapar la luz de servicio de world.js ni el mando de Zero.
   const rise=ceilings[m]?(g.aux?.x*side>0?.132:0):.72
   const y=3.12+(tall?.14:0)+.054*s+rise
   const w=tall?.43:m===2?.79:.91,h=tall?.59:style?.33:.43
   list.push({x,y,z,w,h,d:.151,side,style,ceiling:ceilings[m],tone:tones[m],slot,
     surface:'glass',max:2,hp:2})
 }
 if(!people&&index>=3&&!g.terminal){
   // El arma domina el ángulo inferior derecho al ponerse a cubierto.
   const side=-1
   const w=.627+.033*s,h=.446+.038*((slot+1)%3),d=.462
   list.push({x:side*(1.72+.18*s),y:h*.5,z:-3.55-.13*s,w,h,d,side,slot,
     style:slot%3,tone:tones[m],surface:'metal',max:3,hp:3})
 }
 return list
}

// Intersección de un rayo (mira) o segmento (bala) con la envolvente.
function hit(o,x,y,z,dx,dy,dz,limit){
 let near=0,far=limit
 for(let j=0;j<3;j++){
   const delta=j===0?dx:j===1?dy:dz
   const to=j===0?o.x-x:j===1?o.y-y:o.z-z
   const half=.5*(j===0?o.w:j===1?o.h:o.d)
   if(Math.abs(delta)<1e-9){
     if(Math.abs(to)>half)return Infinity
   }else{
     const mid=to/delta,span=half/Math.abs(delta)
     near=Math.max(near,mid-span);far=Math.min(far,mid+span)
     if(near>far)return Infinity
   }
 }
 return near
}
export function sightline(g,aim,start=g.camera,end){
 const {x,y,z}=start
 const dx=aim?(aim.x-.5)*screenH*16/9:end.x-x
 const dy=aim?(.5-aim.y)*screenH:end.y-y
 const dz=aim?-1:end.z-z
 let fixture,t=aim?Infinity:1
 for(const o of g.fixtures){
   if(!o.hp)continue
   const r=hit(o,x,y,z,dx,dy,dz,t)
   if(r<=t&&r!==Infinity){fixture=o;t=r}
 }
 if(!fixture)return null
 const at={x:x+dx*t,y:y+dy*t,z:z+dz*t}
 return {fixture,t,at,q:g.project(at.x,at.y,at.z)}
}
export function strikeFixture(g,{fixture:o,at,q},power,enemy){
 if(!o.hp)return
 o.hp=Math.max(0,o.hp-power)
 o.at=at;o.time=g.t;o.enemy=enemy
 const c=g.camera,distance=Math.hypot(c.x-at.x,c.y-at.y,c.z-at.z)
 g.emit('shatter',q,{at,destroyed:!o.hp,surface:o.surface,enemy,distance})
}

// Un tiro desviado que no atraviesa coberturas ni a la gente. Fijar el
// destino al disparar, nunca al chocar: otra bala puede llegar antes.
export function stray(g,u){
 if(!u.hp||u.friend||u.stun||u.inside||u.age<0||g.shutdown)return null
 const {x,y,z}=u.muzzle||{x:u.x,y:u.y+u.weak-.24,z:u.z+.18}
 let best=Infinity,where=null
 for(const f of g.fixtures){
   if(!f.hp||f.z<=z+.38)continue
   const turn=Math.atan2(Math.abs(f.x-x),f.z-z)
   const cost=turn+.08*Math.abs(y-f.y)+(f.x*x<0?.24:0)+.09*(f.hp/f.max)
   if(cost>=best)continue
   const seed=f.slot*7+u.id*11+(u.attacks??0)*3
   const X=f.x+.21*f.w*Math.sin(seed),Y=f.y+.2*f.h*Math.cos(5.1*seed)
   if(!clearPulse(g,x,y,z,X,Y,f.z))continue
   best=cost;where={x:X,y:Y,z:f.z}
 }
 if(!where)return null
 const duration=.081+Math.hypot(where.x-x,where.y-y,where.z-z)/26
 return {x,y,z,duration,age:0,source:u.id,kind:u.kind,thrown:false,stray:true,
   followup:true,target:where,endX:where.x}
}

const frame=0x273442,lip=0x687985,inner=0x0c1820,brass=0xe5863f
const faces=[[0,1,2],[3,5,4],[0,3,1],[3,4,1],[1,4,2],[4,5,2],[2,5,0],[5,3,0]]
function shard(){
 const pts=[[-.51,-.45],[.57,-.31],[-.16,.61]]
 const geo=new T.BufferGeometry(),data=[]
 for(const face of faces)for(const i of face)data.push(...pts[i%3],i<3?.5:-.5)
 geo.setAttribute('position',new T.Float32BufferAttribute(data,3))
 geo.computeVertexNormals()
 return geo
}

// Pintura satinada que se pule en esquinas y nervaduras. El filtrado
// usa la huella de un píxel para evitar parpadeo cuando baja la resolución.
function enamel(){
 const mat=new T.MeshStandardMaterial({roughness:.53,metalness:.46})
 mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec2 faceUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     faceUV=uv;
   `)
   shader.fragmentShader='varying vec2 faceUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 texel=max(fwidth(faceUV),vec2(.0001));
     vec2 margin=min(faceUV,1.-faceUV)/texel;
     float bevel=1.-smoothstep(.0,1.1,min(margin.x,margin.y));
     float wear=bevel*(1.-smoothstep(.14,.44,max(texel.x,texel.y)));
     float grain=(1.-smoothstep(.008,.042,texel.y))*
       sin(127.*faceUV.y+6.*faceUV.x)*sin(39.*faceUV.y);
     diffuseColor.rgb*=1.+grain*.064;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.34,.38),wear*.23);
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor-.21*wear+.072*grain,.2,.74);
   `)
 }
 return mat
}

export function breakables(scene,g){
 const pose=new T.Object3D(),rgb=new T.Color(),meshes=[],states=[],debris=[]
 function batch(name,geometry,mat,n){
   const m=new T.InstancedMesh(geometry,mat,n)
   m.name='ARGOS / '+name;m.count=0;m.frustumCulled=false
   m.instanceMatrix.setUsage(T.DynamicDrawUsage)
   m.setColorAt(0,rgb);m.instanceColor.setUsage(T.DynamicDrawUsage)
   scene.add(m);meshes.push(m)
   return m
 }
 const steel=batch('Equipos',new T.BoxGeometry(),enamel(),248)
 const lights=batch('Indicadores',new T.BoxGeometry(),new T.MeshBasicMaterial(),64)
 const glass=batch('Vidrio',shard(),new T.MeshStandardMaterial({roughness:.16,metalness:.41}),64)
 const scrap=batch('Chapa',new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.56,metalness:.46}),40)
 const scale=g.prefs.quality===0?.6:1
 let seed=g.shelter.slot+7
 function rand(){return (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296}
 for(const f of g.fixtures){
   const {x,y,z,w,h,d,side,style,tone}=f
   const parts=[]
   states.push({f,parts,prev:f.hp,focus:0,kick:0,settle:0})
   // Cada pieza móvil conserva su centro y su color hasta desprenderse.
   function box(dx,dy,dz,W,H,D,c,phase=0,angle=0,glow=0){
     parts.push({x:x+dx,y:y+dy,z:z+dz,w:W,h:H,d:D,c,phase,angle,glow})
   }
   if(f.surface==='glass'){
     if(f.ceiling){
       const length=f.ceiling-y-h*.5
       for(const a of [-1,1]){
         box(a*w*.34,h*.5+length*.5,-.043,.029,length,.032,lip)
         box(a*w*.34,h*.5+.031,-.043,.055,.066,.072,inner)
       }
     }else{
       const dx=side*(4.69-Math.abs(x))
       box(dx,-y*.5,-.178,.077,y,.086,frame)
       box(dx,.041,-.112,.124,.086,.178,lip)
       box(dx*.5,.04,-.123,Math.abs(dx),.042,.053,lip)
       box(dx,.19-y,-.178,.166,.38,.176,frame)
     }
     // Soporte abierto y aletas del disipador que quedan tras la rotura.
     for(const a of [-1,1]){
       box(0,a*(h*.5-.022),-.045,w,.044,.066,frame)
       box(a*(w*.5-.021),0,-.035,.042,h-.053,.063,lip)
       box(a*(w*.5-.03),h*.5-.031,.027,.039,.042,.03,brass)
       // Junquillos, tacos de goma y precintos de inspección.
       box(0,a*(h*.5-.029),.022,w-.059,.016,.04,lip,2)
       box(a*(w*.5-.027),0,.036,.018,h-.055,.046,frame,2)
       for(const r of [-1,1]){
         box(a*(w*.5-.031),r*(h*.5-.037),.045,.058,.061,.039,frame)
         box(a*(w*.5-.031),r*(h*.5-.037),.066,.023,.023,.006,0x9ca9af,0,.785)
       }
       box(a*(w*.5-.046),0,.048,.012,h*.35,.012,brass,2)
     }
     for(let i=-2;i<=2;i++)box(w*.152*i,0,-.055,.012,h-.073,.024,lip)
     box(0,0,.002,w-.046,h-.047,.059,inner,2)
     box(0,-h*.343,.041,w*.81,.01,.012,lip,2)
     if(style===0){
       for(const a of [-1,1])for(const b of [-1,1])
         box(a*.125+side*.035,b*.055,.052,.159,.045,.019,tone,a<0?1:2,-side*b*.78,1.53)
     }else{
       const rows=style===1?9:5
       for(let i=0;i<rows;i++){
         const dx=(i-(rows-1)*.5)*w*.814/rows
         const H=h*(.16+.34*(.5+.5*Math.sin(i*2.14+f.slot)))
         box(dx,-h*.224+H*.5,.049,w*.57/rows,H,.02,i===rows-1?brass:tone,i%3?2:1,0,1.09)
       }
     }
     box(0,.34*h,.047,w*.81,.014,.019,tone,1,0,2.46)
     // Los contactos quedan a la vista cuando salta el difusor.
     for(let i=-2;i<=2;i++){
       box(w*.121*i,h*.35,-.056,.044,.06,.036,i%2?brass:frame)
       box(w*.121*i,h*.274,-.05,.014,.037,.008,0xb98f5d)
     }
   }else{
     box(0,.009-y,0,w*1.027,.016,d*1.041,0x090e13)
     box(0,.025-y,0,w*.958,.048,d*.936,inner)
     box(0,0,0,w*.842,h*.82,d*.96,inner,3)
     for(let i=-2;i<=2;i++){
       box(i*w*.147,0,d*.462,.065,h*.77,.034,style===1?lip:brass,3)
       box(i*w*.147,.25*h,d*.493,.046,.024,.008,tone,3,0,1.62)
       box(i*w*.14,.454*h,0,.038,.039,d*.79,lip,2)
     }
     for(const a of [-1,1]){
       box(a*w*.442,0,0,w*.112,h,d,frame,3)
       box(a*w*.44,.28*h,d*.49,w*.099,.082,.011,brass,2)
       box(0,.39*h,a*d*.44,w*.98,.086,.042,frame,2)
       box(0,.302*h,a*d*.449,w*.77,.033,.027,lip,1)
       box(a*.372*w,-.398*h,0,.098,.112,d*1.014,frame,3)
       box(a*.428*w,-.421*h,d*.492,.085,.038,.036,lip,3)
       box(a*.42*w,.312*h,d*.502,.036,.037,.019,inner,2)
       box(a*.42*w,.309*h,d*.522,.015,.02,.009,lip,2,.46)
       box(a*.478*w,0,0,.016,.177,d*.623,inner,2)
       for(let i=-2;i<=2;i++)
         box(a*.493*w,.004,i*d*.116,.018,h*.283,.022,lip,2)
       // Zapatas de amarre y terminales que quedan en la base.
       box(a*w*.292,.042-y,.079,.082,.06,.135,lip)
       box(a*w*.292,.098-y,.092,.035,.108,.034,brass,0,-.44*a)
       box(a*w*.258,.417*h,-.043,.031,.088,.059,frame,2)
     }
     box(0,.498*h,-.043,w*.552,.036,.062,inner,2)
     box(0,.505*h,-.043,w*.395,.036,.065,lip,2)
     box(0,-.245*h,d*.494,w*.682,.05,.012,frame,2)
     for(let j=-3;j<=3;j++)box(j*w*.082,-.245*h,d*.512,.028,.051,.008,brass,2,-.48)
     for(let i=-1;i<=1;i++){
       box(w*.155*i,0,d*.493,w*.15,h*.31,.014,frame,1)
       box(w*.155*i,0,d*.51,w*.098,.034,.009,tone,1,0,1.3)
     }
   }
 }
 function detach(f,reduced){
   if(reduced)return
   const pane=f.surface==='glass',a=f.at
   const n=Math.round((f.hp?5:pane?19:14)*scale)
   for(let i=0;i<n;i++){
     const side=rand()-.5
     const x=f.hp?a.x+side*.066:f.x+side*f.w
     const y=f.hp?a.y:f.y+(rand()-.5)*f.h
     const z=f.hp?a.z:f.z+(rand()-.5)*f.d
     const r=(.042+.113*rand())*(f.hp?.56:1)
     const rail=!pane&&!f.hp&&i<3
     const w=rail?f.w*.335:r*(.57+rand()),h=rail?.048:r*(.421+.52*rand()),d=pane?.011:.022+rand()*.042
     const kick=(.5+rand()*1.7)*(rail?.52:1)
     const response=residue(f.surface)
     debris.push({mesh:pane?glass:scrap,x,y,z,w,h,d,rx:0,ry:0,rz:rand()*6.28,
      response,drag:response.drag*Math.min(1.6,.021/d),
      c:pane?i%3?0xb5dcdf:f.tone:rail?frame:i%3?lip:brass,vx:(x-a.x)*2.23+rand()*2-1,
      vy:kick+(y-a.y)*2,vz:(f.enemy?1:-1)*(.41+rand())+.28*side,
      spin:kick*(side<0?-6:6),age:0,rest:false})
   }
 }
 // Subpasos para que tampoco a 30 Hz se pierda el primer rebote.
 function advance(p,dt){
   if(p.age>1.82)return
   const steps=Math.ceil(dt*120),s=dt/steps
   for(let j=0;j<steps;j++){
     p.age+=s
     const air=Math.exp(-p.drag*s)
     p.vx*=air;p.vz*=air;p.vy=air*p.vy-9.81*s
     p.y+=p.vy*s;p.x+=p.vx*s;p.z+=p.vz*s
     p.ry+=p.spin*.62*s
     if(p.rest){
       p.rx+=(Math.PI*.5-p.rx)*(1-Math.exp(-s*19));p.rz*=Math.exp(-s*19)
       const drag=Math.exp(-6*s)
       p.vx*=drag;p.vz*=drag;p.spin*=drag
     }else {p.rx+=p.spin*s;p.rz+=p.spin*.46*s}
     // Fila Y de la rotación YXZ. Apoyar el vértice inferior y dejar
     // la cara grande horizontal después de disipar la energía.
     const cx=Math.cos(p.rx)
     const a=Math.sin(p.rz)*cx*p.w,b=Math.cos(p.rz)*cx*p.h
     const foot=p.mesh===glass?Math.max(.51*a+.45*b,-.57*a+.31*b,.16*a-.61*b):.5*(Math.abs(a)+Math.abs(b))
     const floor=.005+.5*p.d*Math.abs(Math.sin(p.rx))+foot
     if(p.y<=floor){
       p.y=floor
       p.vy=p.vy<-.68?-p.vy*p.response.bounce:0
       if(!p.rest){
         const slip=1-p.response.grip
         p.spin*=.35;p.vz*=slip;p.vx*=slip
         if(!p.vy){
           p.rest=true
           p.rx=Math.atan2(Math.sin(p.rx),Math.cos(p.rx))
           p.rz=Math.atan2(Math.sin(p.rz),Math.cos(p.rz))
         }
       }
     }
   }
 }
 function write(m,p,x,y,z,rot,gain){
   pose.position.set(x,y,z)
   pose.rotation.set(p.rx||0,p.ry||0,rot,'YXZ')
   pose.scale.set(p.w,p.h,p.d)
   pose.updateMatrix()
   m.setMatrixAt(m.count,pose.matrix)
   m.setColorAt(m.count++,rgb.setHex(p.c).multiplyScalar(gain))
 }
 // El primer impacto agrieta la placa desde el contacto real. Cada
 // fisura termina en el propio marco, incluso si se golpea de costado.
 function split(f){
   const w=f.w*.417,h=f.h*.402
   const x=T.MathUtils.clamp(f.at.x-f.x,-w,w),y=T.MathUtils.clamp(f.at.y-f.y,-h,h)
   for(let j=0;j<7;j++){
     const a=j*.8976+Math.sin(j*4+f.slot)*.17,dx=Math.cos(a),dy=Math.sin(a)
     const edge=Math.min((w-Math.sign(dx)*x)/Math.max(Math.abs(dx),.001),
       (h-Math.sign(dy)*y)/Math.max(Math.abs(dy),.001))
     const l=edge*(.63+.3*Math.sin(j+f.slot))
     if(l<.01)continue
     write(steel,{w:l,h:.006,d:.004,c:0xdaf1fb},f.x+x+dx*l*.5,f.y+y+dy*l*.5,f.z+.066,a,1)
   }
 }
 // El latiguillo de alimentación sigue anclado al travesaño al romperse
 // la pantalla. Su extremo libre oscila hasta descansar bajo la clema.
 function harness(f,age){
   const sway=Math.exp(-age*2.9)*Math.cos(age*9)
   let x=f.x-.237*f.w,y=f.y+.322*f.h
   for(let j=0;j<5;j++){
     const angle=.28*Math.sin(j*1.47)-.15+.97*sway*(1-j*.117)
     const h=.16*f.h,dx=h*Math.sin(angle),dy=-h*Math.cos(angle)
     write(steel,{w:.017,h:h+.003,d:.022,c:j===4?brass:0x202932},x+.5*dx,y+.5*dy,f.z+.008,angle,1)
     x+=dx;y+=dy
   }
   write(steel,{w:.042,h:.049,d:.036,c:frame},x,y,f.z+.008,-sway,.91)
 }
 const cursor={w:.018,h:.025,d:.009,c:0x92f3ff}
 let dirty=true,power=true,moving=false
 function update(g,dt,events=[]){
   const live=!g.shutdown&&!(g.sector.job==='off'&&g.phase==='clear')
   if(live!==power){power=live;dirty=true}
   // La óptica sólo adquiere un objetivo con línea de visión limpia.
   const target=live&&g.phase==='fight'&&g.cover<.4&&g.aim&&sightline(g,g.aim)&&g.trace(g.aim)?.fixture
   for(const q of states){
     const f=q.f
     if(q.prev!==f.hp){
       q.prev=f.hp;dirty=true
       q.settle=g.reduced?2:0
       detach(f,g.reduced)
     }
     const focus=Number(target===f)
     if(q.focus!==focus&&dt>0){
       q.focus+=(focus-q.focus)*(1-Math.exp(-dt*16))
       if(g.reduced||Math.abs(focus-q.focus)<.012)q.focus=focus
       dirty=true
     }
     if(f.at&&q.settle<2&&dt>0){
       q.settle=Math.min(2,q.settle+dt)
       q.kick=q.settle<.67?Math.exp(-q.settle*9)*Math.sin(q.settle*44):0
       if(q.settle<.77||(!f.hp&&f.surface==='glass'))dirty=true
     }
   }
   if(dirty){
     steel.count=lights.count=0
     for(const {f,parts,settle,kick,focus} of states){
       const level=f.max-f.hp,pane=f.surface==='glass'
       const pulse=level?.46+.43*kick:1
       for(const p of parts){
         if(p.phase&&p.phase<=level)continue
         const lit=p.glow&&power
         const shake=p.phase?kick:0
         const gain=lit?p.glow*pulse*(1+focus*.66):p.glow?.078:1
         write(lit?lights:steel,p,p.x,p.y+(pane?.012:0)*shake,p.z+.028*shake*(f.enemy?1:-1),p.angle,gain)
       }
       if(focus&&power&&f.hp){
         const w=f.w*(pane?.39:.32),y=f.y+f.h*(pane?-.338:.296)
         for(const s of [-1,1]){
           const x=f.x+s*w*(1-.52*focus)
           write(lights,cursor,x,y,f.z+f.d*.5+.006,0,2*focus)
         }
       }
       if(pane&&f.hp===1&&f.at)split(f)
       if(pane&&!f.hp)harness(f,settle)
     }
   }
   // Pulso de presión sobre vidrio y chapas que ya estaban en el suelo.
   // El episodio se procesa una vez, sin alterar los puntos ni el daño.
   if(!g.reduced&&debris.length)for(const e of events){
     if(e.name!=='kill'&&e.name!=='blast')continue
     const source=e.name==='kill'?e.u:e.at
     if(!source)continue
     const radius=source.kind==='boss'?4.9:2.7
     const h=source.y+(source.height??0)*.46
     for(const p of debris){
       const x=p.x-source.x,y=p.y-h,z=p.z-source.z,r2=x*x+y*y+z*z
       if(r2>=radius*radius)continue
       const k=(1-r2/(radius*radius))**2/(.31+r2)*Math.min(1,.024/p.d)*1.63
       if(k<.035)continue
       p.vx+=x*k;p.vy+=(.39+Math.max(0,y))*k;p.vz+=z*k
       p.spin+=k*4.7;p.age=0;p.rest=false;moving=true
     }
   }
   if(!dirty&&!moving)return
   glass.count=scrap.count=0
   let active=false
   for(const p of debris){
     if(!g.reduced&&dt>0)advance(p,Math.min(.1,dt))
     write(p.mesh,p,p.x,p.y,p.z,p.rz,1)
     active||=p.age<=1.82
   }
   for(const m of meshes)if(dirty||m===glass||m===scrap){
     m.visible=m.count>0
     if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   }
   dirty=false;moving=active&&!g.reduced
 }
 update(g,0)
 return {update,dispose(){
   for(const m of meshes){m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose()}
 }}
}
