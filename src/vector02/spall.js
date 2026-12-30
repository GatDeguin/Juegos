import * as T from 'three'
import {barrierHit} from './cover.js'

// Coeficientes efectivos de restos irregulares: rebote, fricción de
// contacto y arrastre por segundo. La fibra sale en astillas largas,
// el hormigón en granos mates y el revestimiento en escamas finas.
const steel={bounce:.41,grip:.34,drag:.29,shape:[1,.65,.23],colors:[0x65717b,0xa0abb0,0x353c42],dust:[.31,.34,.37],metal:true}
const stock={
 steel,metal:steel,
 alloy:{...steel,bounce:.33,drag:.61,colors:[0x97a8ad,0xd2d9d8,0x596570]},
 glass:{...steel,bounce:.32,grip:.29,drag:.53,shape:[1,.55,.12],colors:[0xa5d2d7,0xdeeef2,0x759199],metal:false},
 concrete:{bounce:.17,grip:.75,drag:.37,shape:[1,.84,.81],colors:[0xa69d8f,0xd0c8b6,0x6a655f],dust:[.67,.60,.53]},
 timber:{bounce:.24,grip:.63,drag:1.33,shape:[1.62,.29,.21],colors:[0x77472c,0xe2b579,0xb47b52],dust:[.57,.38,.23]},
 polymer:{bounce:.49,grip:.47,drag:1.54,shape:[1,.64,.32],colors:[0x344756,0x91999c,0x576269],dust:[.38,.4,.42]}
}
export const residue=surface=>stock[surface]||steel

// Piedra astillada de cantos desiguales. Usar los mismos vértices
// para el contacto con el piso que para dibujar la esquirla.
const verts=[[-.52,-.23,-.19],[.28,-.49,-.22],[.54,.19,-.06],[-.27,.47,-.14],
 [-.44,-.31,.17],[.14,-.38,.19],[.32,.26,.27],[-.23,.41,.16],
 [-.09,.13,.32],[.18,.11,-.43],[.25,-.08,-.42],[-.32,.11,-.26]]
function grit(){
 const points=[],tints=[]
 const faces=[[0,11,10],[0,10,1],[1,10,2],[10,9,2],[2,9,3],[3,9,11],[9,10,11],[11,0,3]]
 for(let i=0;i<4;i++){
   const j=(i+1)%4
   faces.push([i,j,j+4],[i,j+4,i+4],[i+4,j+4,8])
 }
 for(const face of faces){
   const light=face[2]===8?.87:face[0]<4?.73+(face[2]%3)*.14:.71
   for(const k of face){
     points.push(...verts[k]);tints.push(light,light,light)
   }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 geometry.computeVertexNormals()
 return geometry
}

// Barrer el desplazamiento real de este subpaso contra las placas vivas.
// La entrada más cercana decide la cara de rebote, aun con jambas finas.
function sweep(p,boxes,dx,dy,dz){
 let nearest=1,normal
 for(let i=0;i<boxes.length;i++){
   const b=boxes[i]
   if(!b.hp||Math.abs(p.z-b.z)>.45||Math.abs(p.x-b.x)>b.width*.5+.14)continue
   const t=barrierHit(b,p.x,p.y,p.z,dx,dy,dz,p.pad)
   if(!(t>0&&t<nearest))continue
   nearest=t
   const x=p.x+dx*t-b.x,y=p.y+dy*t-(b.base||0),z=p.z+dz*t-b.z
   normal='z'
   if(b.panels)for(const h of b.panels){
     if(Math.abs(x-h.x)>h.w*.5+p.pad+.0001||Math.abs(z-h.z)>.1401+p.pad||y>h.h+p.pad+.0001)continue
     if(y>=h.h+p.pad-.0001)normal='y'
     else if(Math.abs(x-h.x)>=h.w*.5+p.pad-.0001)normal='x'
     break
   }
 }
 if(normal){
   nearest=Math.max(0,nearest-.001)
   if(normal==='x')p.vx*=-p.mat.bounce
   if(normal==='y')p.vy*=-p.mat.bounce
   if(normal==='z')p.vz*=-p.mat.bounce
   p.spin*=-.66
 }
 p.x+=nearest*dx;p.y+=nearest*dy;p.z+=nearest*dz
}

export function spall(scene,quality){
 const capacity=[48,104,168][quality]
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.18})
 // Grano anclado al fragmento. El filtrado desaparece a distancia
 // para que los arañazos no parpadeen en una ráfaga.
 mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 grainPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     grainPos=position*vec3(31.,38.,19.)+float(gl_InstanceID)*.037;
   `)
   s.fragmentShader='varying vec3 grainPos;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 cell=floor(grainPos);
     float grit=fract(17.73*fract(dot(cell,vec3(.139,.037,.87)))*fract(dot(cell,vec3(.043,.49,.614))));
     float fade=1.-smoothstep(.32,3.7,length(fwidth(grainPos)));
     diffuseColor.rgb*=1.+fade*(grit-.5)*.65;
   `)
 }
 const mesh=new T.InstancedMesh(grit(),mat,capacity)
 const pose=new T.Object3D(),rgb=new T.Color()
 mesh.name='Impactos · material expulsado'
 mesh.count=0;mesh.frustumCulled=mesh.visible=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.setColorAt(0,rgb);mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 scene.add(mesh)
 const pool=Array.from({length:capacity},()=>({life:0}))
 let cursor=0,seed=8714,accum=0,live=false
 const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 function eject(at,surface,n,power,near=false,split=false,angle=0){
   live=true
   const m=residue(surface),s=m.shape
   for(let i=0;i<n;i++){
     const p=pool[cursor]
     cursor=(cursor+1)%capacity
     const radius=(.008+.038*rand()**3)*(split?1.93:near?1:1.34)
     p.mat=m;p.w=s[0]*radius;p.h=s[1]*radius*(.42+rand());p.d=s[2]*radius
     p.pad=Math.min(.031,.38*radius)
     p.age=0;p.life=1.06+rand()*.88;p.rest=false
     p.x=at.x+(near&&split?(rand()-.5)*.53:0)
     p.y=Math.max(.01,at.y);p.z=at.z+.017+p.pad
     p.shade=m.colors[i%3];p.glint=.74+rand()*.44
     p.rx=rand()*6.28;p.ry=rand()*6.28;p.rz=rand()*6.28
     // La masa de las piezas grandes reduce la velocidad del abanico.
     const speed=(.58+.87*rand())*power/Math.sqrt(.63+radius*17)
     p.spin=(rand()<.5?-1:1)*(9+24*rand())*speed
     p.drag=m.drag*(.6+.013/radius)
     p.vx=speed*(angle+3.5*(rand()-.5))
     p.vy=speed*(near&&i%3?.9+1.56*rand():3.4*rand()-.93)
     p.vz=near?Math.min(1.43,(.48+rand())*speed):speed*(rand()*2.3+.21)
   }
 }
 function burst(at,energy){
   // Una detonación secundaria puede volver a levantar restos cercanos.
   for(const p of pool){
     if(!p.life)continue
     const x=p.x-at.x,y=p.y-at.y,z=p.z-at.z,r2=x*x+y*y+z*z
     if(r2>6*energy)continue
     const kick=energy*(1-r2/(6*energy))/(.16+r2)
     p.vx+=x*kick;p.vy+=(Math.max(0,y)+.35)*kick;p.vz+=z*kick
     p.rest=false;p.spin+=kick*2
   }
   eject(at,'steel',Math.ceil([6,11,16][quality]*energy),energy*1.8,false,true)
 }
 const step=1/120
 function advance(p,boxes){
   p.age+=step
   const friction=Math.exp(-(p.rest?8:p.drag)*step)
   p.vx*=friction;p.vz*=friction;p.spin*=friction
   p.vy=p.vy*friction-9.81*step
   sweep(p,boxes,p.vx*step,p.vy*step,p.vz*step)
   if(!p.rest){
     p.rx+=p.spin*step;p.rz+=p.spin*.48*step
   }else{
     const flat=Math.PI*(Math.round(p.rx/Math.PI-.5)+.5)
     p.rx+=(flat-p.rx)*.19
   }
   p.ry+=p.spin*.33*step
   if(p.y>p.w+p.h+p.d)return
   // Fila vertical de la rotación YXZ. Tras disipar la energía de
   // traslación, la lámina se apoya sobre su cara más extensa.
   const c=Math.cos(p.rx),a=p.w*c*Math.sin(p.rz),b=p.h*c*Math.cos(p.rz),d=-p.d*Math.sin(p.rx)
   let bottom=0
   for(let i=0;i<verts.length;i++){
     const v=verts[i]
     bottom=Math.min(bottom,a*v[0]+b*v[1]+d*v[2])
   }
   if(p.y+bottom>.001)return
   p.y=.001-bottom
   if(p.vy>=0)return
   if(!p.rest){
     const slide=Math.max(.13,1+p.mat.grip*p.vy/(.15+Math.hypot(p.vx,p.vz)))
     p.vx*=slide;p.vz*=slide;p.spin*=.58
   }
   p.vy*=-p.mat.bounce
   if(p.vy<.37){p.vy=0;p.rest=true}
 }
 function update(g,dt){
   if(!live)return
   if(g.reduced){
     for(const p of pool)p.life=0
     cursor=accum=mesh.count=0;mesh.visible=live=false
     return
   }
   accum+=Math.min(.125,dt)
   const steps=Math.floor(accum/step+1e-8)
   accum-=steps*step
   mesh.count=0
   for(const p of pool){
     if(!p.life)continue
     for(let j=0;j<steps;j++)advance(p,g.boxes)
     if(p.age>=p.life){p.life=0;continue}
     const k=Math.min(1,(p.life-p.age)*5)
     pose.position.set(p.x,p.y,p.z)
     pose.rotation.set(p.rx,p.ry,p.rz,'YXZ')
     pose.scale.set(p.w*k,p.h*k,p.d*k)
     pose.updateMatrix()
     mesh.setMatrixAt(mesh.count,pose.matrix)
     const heat=p.mat.metal?Math.exp(-30*p.age):0
     rgb.setHex(p.shade).multiplyScalar(p.glint)
     rgb.r+=heat*1.33;rgb.g+=heat*.31
     mesh.setColorAt(mesh.count++,rgb)
   }
   mesh.visible=live=mesh.count>0
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
 }
 return {update,eject,burst,dispose(){
   mesh.removeFromParent();mesh.geometry.dispose();mat.dispose();mesh.dispose()
 }}
}
