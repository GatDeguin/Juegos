// Los dorsales coinciden con la posición de cada rival en la liga.
// Cada retrato se hornea con este mismo vestuario (tools/pulso-retratos.mjs).
import * as T from 'three'
import {fadeCrop} from './boxing-hair.js'
import {sewLeg,bindStripe,satinFit} from './vision/boxing-cloth.mjs'
import {fitWaist} from './vision/boxing-waist.mjs'
import {dressGlove} from './props.js'
import {cartel} from './vision/cartel.mjs'

// Sarga de satén. Altura periódica de urdimbre y trama, con la puntada
// corrida una columna en cada fila. La mipmap conserva el tono en tribuna.
let fabric
function wovenNormal(){
 if(fabric)return fabric
 const n=240,raw=new Uint8Array(n*n*4),h=new Float32Array(n*n)
 let seed=1471
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
 const warp=Float32Array.from({length:n},noise),fill=Float32Array.from({length:n},noise)
 for(let v=0;v<n;v++)for(let u=0;u<n;u++){
  const i=v*n+u
  // Cada hebra retiene su diámetro a lo largo de la pieza. Las pequeñas
  // variaciones longitudinales sobreviven al filtrado de las fibras finas.
  const a=Math.cos(u*Math.PI/2+.26*Math.sin(v*Math.PI/20)+.35*warp[u])
  const b=Math.sin(v*Math.PI/2+.24*Math.cos(u*Math.PI/15)+.42*fill[v])
  const weft=((u>>2)+2*(v>>2))%5===0
  const y=weft?b*.58+a*.14-.26:a*.64+b*.13
  h[i]=y+.38*warp[u]+.25*fill[v]+.73*noise()
 }
 for(let v=0;v<n;v++)for(let u=0;u<n;u++){
  const i=v*n+u
  const x=.28*(h[v*n+(u+n-1)%n]-h[v*n+(u+1)%n])
  const y=.24*(h[(v+n-1)%n*n+u]-h[(v+1)%n*n+u])
  const f=127/Math.hypot(x,y,1)
  raw.set([128+x*f,128+y*f,128+f,T.MathUtils.clamp(128+h[i]*86,0,255)],4*i)
 }
 fabric=new T.DataTexture(raw,n,n)
 fabric.wrapS=fabric.wrapT=T.RepeatWrapping
 fabric.channel=1
 fabric.generateMipmaps=true;fabric.minFilter=T.LinearMipmapLinearFilter
 fabric.magFilter=T.LinearFilter;fabric.anisotropy=4
 fabric.needsUpdate=true
 return fabric
}

// La cintura y las perneras se solapan por debajo del elástico. A cada
// lado del empalme, proyectar la misma normal desde la pelvis hasta el
// muslo sin soldar las piezas que deben separarse al doblar la pierna.
function stitchPanel(part){
 const waist=part.name==='Cintura',p=part.geometry.attributes.position
 const join=new T.BufferAttribute(new Float32Array(p.count*4),4)
 const grain=new T.BufferAttribute(new Float32Array(p.count*4),4)
 const seam=new T.BufferAttribute(new Float32Array(p.count*4),4)
 const textile=new T.BufferAttribute(new Float32Array(p.count*2),2)
 const smooth=T.MathUtils.smoothstep
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)+(waist?0:.143),y=p.getY(i)-(waist?0:.048),z=p.getZ(i)
  // Cortar el patrón sobre el arco, no sobre una proyección plana que
  // estira la trama en el costado. El largo de reposo es el de la prenda
  // puesta. El movimiento de la rodilla ya deforma esa misma superficie.
  const hip=.269*Math.atan2(Math.abs(x),Math.abs(z-.028))
  const thigh=.147+.165*Math.atan2(p.getX(i)-.009,Math.abs(z-.011))
  const clothU=waist?hip:hip+(thigh-hip)*smooth(-y,.146,.276)
  const clothV=waist?y:y+.49*Math.max(0,-y-.166)
  textile.setXY(i,clothU*4.33,clothV*4.62)
  // Reproducir el ruedo elevado sobre la trencilla en el patrón de
  // Blender. Las coordenadas se fijan al tejido antes de doblar la rodilla.
  // La cuarta coordenada distingue el tiro (1+x) de las perneras (y).
  // La puntada debe atravesar el centro de la espalda sin interpolar
  // desde +π hasta −π dentro del último triángulo de la cintura.
  if(waist)seam.setXYZW(i,y,Math.atan2(x,Math.abs(z-.027))*.269,.8,1+x)
  else{
   const a=Math.atan2((z-.001)*.164,(p.getX(i)-.009)*.175)
   const hem=.011*Math.cos(a)**8+.004*Math.sin(3*a-.45)+.002*Math.cos(5*a+.2)
   const center=.002+.015*smooth(y,-.488,-.252)-.005*smooth(y,-.205,-.049)
   seam.setXYZW(i,p.getY(i)+.455-hem,a*.17,x>.211?z-center:.8,y)
  }
  // La trencilla llega hasta la goma. En ambos paños orientar el satén
  // según la misma curva de cadera incluso en su última hilera visible.
  const pinned=smooth(Math.abs(x),.18,.244)*(1-smooth(Math.abs(z-.012),.025,.125))
  const w=Math.max(pinned,smooth(-y,.018,.084))*(1-smooth(-y,.169,.279))
  if(y>=0&&(waist||!pinned))continue
  // Los frunces arrancan en el elástico, se abren hacia el exterior y
  // pierden tensión antes de la trencilla. La sombra sigue el valle.
  const u=Math.abs(x),s=waist?Math.sign(x):1
  const fan=u*(1.07+.78*y)+z*.28
  const angle=fan*84+1.9*Math.sin(31*u+11*y)+.73*Math.sin(63*u-17*y)
  const pull=y*72-u*34+.63*Math.sin(60*u+16*y)
  const tension=smooth(-y,0,.039)*(1-smooth(-y,.31,.487))
  const front=smooth(Math.abs(z),.05,.174)
  const k=tension*(.52+.48*front)
  const crease=Math.sin(angle)+.41*Math.sin(2*angle-.54)
  const tuck=Math.sin(pull)+.28*Math.cos(2*pull)
  const slope=k*(.19*crease-.048*tuck)
  const shade=k*(.104*Math.cos(angle)+.046*Math.cos(pull)-.044)
  grain.setXYZW(i,s*slope,k*(.076*tuck+.085*u*crease),-.42*slope*Math.sign(z),shade)
  if(!w)continue
  const split=smooth(-y,.043,.25)
  const dx=x-.156*split*Math.sign(x)*smooth(Math.abs(x),0,.13)
  const nx=dx/(.273-.115*split),nz=(z-.032)/(.244-.062*split)
  const ny=-.08-.18*split
  const m=1/Math.hypot(nx,ny,nz)
  join.setXYZW(i,nx*m,ny*m,nz*m,w*.958)
 }
 part.geometry.setAttribute('panelJoin',join)
 part.geometry.setAttribute('gathers',grain)
 part.geometry.setAttribute('seam',seam)
 part.geometry.setAttribute('uv1',textile)
}

// En baja, coser la iluminación sobre el patrón original una sola vez.
// Las dos piernas y todos los boxeadores comparten el mismo ajuste.
const lightPattern=new WeakMap()
function joinInLow(m,low){
 const rest=m.userData.patternNormal
 if(!rest)return
 const {panelJoin:join,gathers,normal}=m.geometry.attributes
 if(low&&!lightPattern.has(rest)){
  const basis=rest.slice(),v=new T.Vector3()
  for(let i=0;i<normal.count;i++){
   const j=4*i,w=join.array[j+3]
   v.fromArray(rest,3*i).multiplyScalar(1-w)
   v.x+=join.array[j]*w+gathers.array[j]
   v.y+=join.array[j+1]*w+gathers.array[j+1]
   v.z+=join.array[j+2]*w+gathers.array[j+2]
   v.normalize().toArray(basis,3*i)
  }
  lightPattern.set(rest,basis)
 }
 m.userData.basis=low?lightPattern.get(rest):null
 normal.array.set(m.userData.basis||rest)
 normal.needsUpdate=true
}

export function tailorShorts(waist,legs){
 const base=waist.material,satin=base.clone()
 const panels=[waist,...legs.map(({leg})=>leg)]
 satin.bumpMap=null;satin.normalMap=wovenNormal();satin.normalScale.setScalar(.48)
 const compile=base.onBeforeCompile,key=base.customProgramCacheKey()
 satin.customProgramCacheKey=()=>key+'|satin'
 satin.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer)
  shader.vertexShader='attribute vec4 panelJoin,gathers,seam; varying vec4 vSeam; varying float vGather;\n'+shader.vertexShader.replace(
   '#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    objectNormal=normalize(mix(objectNormal,panelJoin.xyz,panelJoin.w)+gathers.xyz);
    vSeam=seam;
    vGather=gathers.w;`)
  shader.fragmentShader='varying vec4 vSeam; varying float vGather;\n'+shader.fragmentShader.replace(
   '#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace(
    'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
    `vec4 thread=texture2D(normalMap,vNormalMapUv);
     // Conservar relieve en primer plano y filtrar por la huella real
     // del píxel. Una pasada de la trama ocupa cuatro texeles.
     float texel=max(length(dFdx(vNormalMapUv)),length(dFdy(vNormalMapUv)));
     float yarn=1.-smoothstep(.006,.0125,texel);
     float strand=yarn*(thread.a-.5);
     diffuseColor.rgb*=1.0+vGather+.48*strand;
     roughnessFactor+=${satinFit.roughness}*step(.4,vWeave)-${satinFit.fibre}*strand;
     vec2 seamDistance=abs(vec2(vSeam.x-.019,abs(vSeam.z)-.0235));
     vec2 pixel=.00012+fwidth(seamDistance)*.65;
     vec2 threadMask=1.-smoothstep(.00078-pixel,.00078+pixel,seamDistance);
     vec2 tuck=1.-smoothstep(.0017-pixel,.0017+pixel,seamDistance);
     vec2 stitch=fract(vSeam.yw*174.);
     vec2 edge=1.-smoothstep(vec2(.00095),vec2(.0035),pixel);
     vec2 yarnLight=(1.-smoothstep(.28,.47,abs(stitch-.5)))*threadMask;
     diffuseColor.rgb*=1.-.44*dot(edge,tuck);
     diffuseColor.rgb+=vec3(.33,.23,.14)*dot(edge,yarnLight);
     // Pespunte sobre el tiro, en el color de la prenda. Dibujar el
     // doblez aun donde la distancia ya no permite resolver cada hilo.
     float centre=abs(vSeam.w-1.);
     float aa=.0001+.58*fwidth(vSeam.w);
     float cloth=smoothstep(.0001,.004,-vSeam.x);
     float groove=cloth*(1.-smoothstep(.0006-aa,.0019+aa,centre));
     float ridge=cloth*(1.-smoothstep(.002-aa,.0065+aa,centre));
     float dash=1.-smoothstep(.26,.46,abs(fract(vSeam.x*181.)-.5));
     float needle=cloth*(1.-smoothstep(.00018-aa,.00086+aa,abs(centre-.004)));
     needle*=1.-smoothstep(.0011,.0026,aa);
     diffuseColor.rgb*=1.+.08*ridge-.48*groove+needle*(.37*dash-.19);
     vec3 mapN=vec3((thread.xy*2.-1.)*yarn,thread.z*2.-1.);
     mapN.x+=(.33*ridge-.53*groove)*(1.-smoothstep(.0019,.005,aa));`))
 }
 for(const m of panels){
  stitchPanel(m)
  if(m!==waist)m.userData.drape=sewLeg(m)
  m.material=satin
 }
 // El primer muslo recibe la postura después de ubicar la pelvis. Ajustar
 // el elástico una vez por boxeador, aun si se está rebobinando una caída.
 const fit=fitWaist(waist)
 if(fit)for(const {leg} of legs){
  const first=leg===legs[0].leg,bind=bindStripe(leg,waist),drape=leg.userData.drape
  leg.userData.drape=(c,turn,step,fall)=>{
   if(first)fit(c.quality)
   bind()
   drape(c,turn,step,fall)
  }
 }
 return context=>{
  const mat=context.quality===0?base:satin
  if(waist.material!==mat)for(const m of panels){
   joinInLow(m,mat===base)
   m.material=mat
  }
 }
}

const roster=[
 // Corte, tono del pelo, guantes, cinta y palma opcionales
 [1,0x271e1e,0xc62123], // Rocco
 [4,0x17131a,0x177989], // Nael
 [2,0xc8c2b9,0xc05220], // Silvo
 [1,0x552822,0xb12f1f], // Dante
 [1,0xdcaf58,0x47bdec,0x43c4f6,0x5d93b7], // Teo
 [0,0x2e1e17,0x934022], // Atlas
 [1,0x977552,0x159185], // Ivo
 [2,0x241518,0x972b2d], // Bruno
 [1,0x9d371e,0xbd4528], // Kael
 [4,0x32221d,0x248e73,0x289871], // Nilo
 [1,0x2b181c,0xa3284c,0xcd2751], // Tito
 [4,0xb27029,0xc49a2c], // Volta
 [1,0x201815,0x922b20], // Omar
 [0,0x462d24,0x68468f], // Arno
 [4,0x28191b,0x793d74], // Damián
 [4,0x1b181a,0xba2a27,0xc52431], // Kenzo
 [0,0x30211b,0x2e624d], // Dario
 [1,0xb49762,0xbc8024] // Titán
]
// La cinta comprime el copete de Teo y Tito. Las mismas mallas se usan
// sin cinta en otros rivales, por eso se conserva la geometría original.
const tucked=new WeakMap()
export function underBand(geo){
 if(tucked.has(geo))return tucked.get(geo)
 const fit=new T.BufferGeometry()
 fit.setIndex(geo.index)
 for(const [name,a] of Object.entries(geo.attributes))fit.setAttribute(name,name==='position'?a.clone():a)
 const p=fit.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/.159,y=p.getY(i)/.159,z=p.getZ(i)/.159-.5
  const a=Math.atan2(x/.79,z/1.085),c=Math.cos(a)
  const h=Math.abs(y-8.733-.052*c-.011*Math.sin(a*3))
  const r=Math.hypot(x/(.79-.025*c),z/1.085)
  if(h>.212||r<.967)continue
  const k=T.MathUtils.lerp(.967/r,1,T.MathUtils.smoothstep(h,.132,.212))
  p.setXYZ(i,.159*x*k,p.getY(i),.159*(.5+z*k))
 }
 tucked.set(geo,fit)
 return fit
}
let plush
function cotton(){
 if(plush)return plush
 const w=256,h=72,data=new Uint8Array(w*h*4)
 let seed=495
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const row=Math.min(j,h-1-j)
  const rib=Math.cos(i*Math.PI/4+.43*Math.sin(j*.8))
  const loop=Math.cos(j*Math.PI/3+Math.sin(i*Math.PI/4))
  const grain=(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296-.5
  const seam=row===7||row===11?-58:row>7&&row<11?((i%8)<6?48:-34):0
  const tone=T.MathUtils.clamp(182+17*rib+21*loop+grain*94+seam,40,255)
  data.set([tone,tone,tone,255],4*(j*w+i))
 }
 plush=new T.DataTexture(data,w,h)
 plush.wrapS=T.RepeatWrapping
 plush.generateMipmaps=true;plush.minFilter=T.LinearMipmapLinearFilter
 plush.magFilter=T.LinearFilter;plush.anisotropy=4;plush.needsUpdate=true
 return plush
}
function sweatBand(cap){
 const vertices=[],colors=[],indices=[],uv=[]
 const rows=[[-.115,-.05,.42],[-.11,0,.93],[-.093,.004,1.25],[-.083,.003,.83],
  [-.054,.005,.99],[-.02,.003,.9],[.033,.006,1],[.084,0,.84],[.095,.003,1.3],[.11,0,.92],[.114,-.05,.46]]
 for(let i=0;i<=64;i++){
  const a=i*Math.PI/32,c=Math.cos(a),s=Math.sin(a)
  for(let j=0;j<rows.length;j++){
   const [h,dr,k]=rows[j]
   uv.push(8*i/64,(h+.115)/.23)
   vertices.push(.159*(.79+dr-.025*c)*s,.159*(8.733+.052*c+h+.011*Math.sin(a*3)),.159*(.5+(1.085+dr)*c))
   const v=k*(.943+.057*Math.cos(27*a+j*.2));colors.push(v,v,v)
   if(i&&j){
    const p=i*rows.length+j,q=p-rows.length
    indices.push(q-1,p-1,p,q-1,p,q)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices);geo.computeVertexNormals()
 // La UV da una vuelta completa. Los extremos comparten la luz aunque
 // se necesiten dos coordenadas de textura sobre el mismo punto.
 const normal=geo.attributes.normal
 for(let j=0;j<rows.length;j++){
  const end=64*rows.length+j
  const n=new T.Vector3().fromBufferAttribute(normal,j)
   .add(new T.Vector3().fromBufferAttribute(normal,end)).normalize()
  for(const i of [j,end])normal.setXYZ(i,n.x,n.y,n.z)
 }
 const plain=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92})
 const knit=plain.clone()
 knit.map=cotton();knit.bumpMap=knit.map;knit.bumpScale=.00027
 const band=new T.Mesh(geo,knit)
 const p=geo.attributes.position
 const rest=p.array.slice()
 let stretched=false
 band.userData.respond=(hit,age,reduced,quality)=>{
  const mat=quality===0?plain:knit
  if(band.material!==mat){
   mat.color.copy(band.material.color)
   band.material=mat
  }
  // La cinta está apretada. Una sacudida desplaza la trama sólo un
  // par de milímetros antes de volver a asentarse sobre el cráneo.
  const moving=quality!==0&&!reduced&&hit?.high&&!hit.blocked&&age>0&&age<35
  if(!moving){
   if(stretched){p.array.set(rest);p.needsUpdate=true;stretched=false}
   return
  }
  const load=T.MathUtils.clamp((hit.impulse??(hit.force||0)*14)/15,0,1)*(hit.contact==='glance'?.21:1)
  const side=hit.side||1
  for(let i=0;i<=64;i++){
   const a=i*Math.PI/32,s=Math.sin(a),c=Math.cos(a)
   const tension=.5+.5*Math.cos(a-side*.7)
   const t=Math.max(0,age/60-.016*(1-tension))
   const wave=load*Math.exp(-12*t)*Math.sin(48*t)*(.3+.7*tension)
   const shift=side*.002*wave
   for(let j=0;j<rows.length;j++){
    const r=3*(i*rows.length+j)
    p.array[r]=rest[r]+c*shift
    p.array[r+1]=rest[r+1]+wave*(.0014-.0016*side*s+rows[j][0]*.002)
    p.array[r+2]=rest[r+2]-s*shift
   }
  }
  stretched=true
  p.needsUpdate=true
 }
 band.name='Cinta'
 band.castShadow=band.receiveShadow=true
 cap.add(band)
 return band
}

export function wardrobe(root,cap,strands,glove){
 const band=sweatBand(cap)
 const cropped=[strands.crop1,strands.crop1.getObjectByName('Mechones')].map(m=>[m,m.geometry])
 // Los clones del peinado comparten geometría, cada actor conserva su tinte.
 for(const cut of [1,2,4]){
  const hair=strands['crop'+cut]
  hair.name='crop'+cut
  fadeCrop(hair.material,cut)
 }
 const dress=id=>{
  const [style,tone,dye,ribbon,palm]=roster[id]
  root.userData.rival=id
  if(style===1)for(const [m,geo] of cropped)m.geometry=ribbon?underBand(geo):geo
  const hairColor=new T.Color(tone)
  for(const n of [1,2,4]){
   const m=strands['crop'+n]
   m.visible=style===n
   if(!m.visible)continue
   m.material.color.copy(hairColor)
   m.getObjectByName('Mechones').material.color.copy(hairColor).multiplyScalar(44)
  }
  strands.brow.material.color.set(0x44312a).lerp(hairColor,.33)
  band.visible=!!ribbon
  if(ribbon)band.material.color.set(ribbon)
  dressGlove(glove,cartel[id].glove,dye,palm)
 }
 dress.band=(hit,age,reduced,quality)=>{
  if(band.visible)band.userData.respond(hit,age,reduced,quality)
 }
 return dress
}
