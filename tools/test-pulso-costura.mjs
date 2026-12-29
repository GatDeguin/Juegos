// Mejora reproducible sin capturas. node tools/test-pulso-costura.mjs --optimize
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {uniform,dressLeg} from '../src/ring-kit.js'
import {tailorShorts} from '../src/boxing-wardrobe.js'
import {satinFit,sewLeg} from '../src/vision/boxing-cloth.mjs'

// Entradas al patrón local tomadas al llamar drape en Chrome. Semilla 501.
// Tiempo, rodilla respecto de cadera (mm), giro (mrad), alzada (mm),
// tiempo de paso, longitud del paso (mm) y fracción de caída (milésimas).
const motion={
 walk:[[19,160,-365,152,-387],[20,161,-366,148,-386],[21,168,-353,169,-384,13,1,86],
  [22,170,-341,190,-383,25,2,86],[23,168,-331,208,-382,35,3,86],[24,163,-325,222,-381,41,4,86],
  [25,155,-322,231,-381,43,5,86],[26,145,-324,236,-380,41,6,86],[27,134,-329,235,-380,35,7,86],
  [28,122,-337,230,-380,25,8,86],[29,110,-348,220,-380,13,9,86],[30,99,-359,206,-381],[31,98,-360,207,-381]],
 flex:[[1,-129,-426,254,183],[30,-146,-440,220,239],[56,-186,-367,306,369],[68,-199,-346,323,393],
  [89,-170,-295,384,-507,43,4,53],[107,-124,-403,293,167,30,6,65]],
 hit:[[14,-168,-324,203,423],[15,-171,-324,200,425],[16,-173,-325,196,427],
  [17,-182,-300,226,393],[18,-188,-279,247,344],[19,-193,-260,264,304],[20,-197,-246,274,292],
  [21,-199,-227,289,292,13,1,92],[22,-198,-215,298,299,25,2,92],[23,-195,-207,306,311,35,3,92],
  [24,-191,-203,310,327,41,4,92],[25,-187,-205,312,344,43,5,92],[26,-181,-212,311,362,41,6,92],
  [27,-175,-223,306,379,35,7,92],[28,-169,-236,300,393,25,8,92],[29,-163,-252,290,404,13,9,92]],
 floor:[[16,158,-373,100,427,41,6,50],[20,123,-392,72,427,41,6,50,156],
  [26,34,-416,14,427,41,6,50,684],[30,3,-417,3,427,41,6,50,957],[35,0,-417,0,427,41,6,50,1000]]
}
// Omar 12 (paso), Titán 17 de campaña (flexión), Teo 4 (golpe bajo
// y caída, bits 4 y 1 en t=9 con 40 de apertura y 1 PV para la caída).
globalThis.RING_KIT=readFileSync(new URL('../src/props/esquina.bin',import.meta.url)).toString('base64')
const kit=uniform(0x284063),root=new T.Group(),waist=kit.attach(root,'Cintura')
const legs=[-1,1].map(side=>({side,leg:kit.attach(root,'Satin',side),boot:kit.attach(root,'Bota',side)}))
tailorShorts(waist,legs)
const fit={...satinFit}
for(const l of legs){
 const {leg}=l,{position:p,seam}=leg.geometry.attributes
 l.rest=p.array.slice()
 l.run=sewLeg(leg,fit)
 l.hem=[];l.faces=[];l.panel=[]
 const index=leg.geometry.index.array
 for(let i=0;i<p.count;i++){
  if(!leg.userData.activeCloth[i])continue
  if(Math.abs(seam.getX(i))<.002)l.hem.push(i)
  if(p.getY(i)<-.19&&p.getY(i)>-.37&&Math.abs(seam.getZ(i))>.06)l.panel.push(3*i)
 }
 for(let i=0;i<index.length;i+=3){
  if(p.getY(index[i])<-.14)l.faces.push(index[i],index[i+1],index[i+2])
 }
}
const p=new T.Vector3(),q=p.clone(),r=p.clone(),axis=p.clone(),up=p.clone()
function pattern(){
 for(const l of legs){
  l.leg.geometry.attributes.position.array.set(l.rest)
  l.run=sewLeg(l.leg,fit)
 }
}
function draw(name,row){
 const [frame,x,y,z,turn,lift=0,t,length,fall=0]=row
 const l=legs[+(name==='walk'||name==='floor')],{side,leg,boot}=l
 const step={side,lift:lift*.001},stride=t?{foot:step,t,dx:length*.001,dz:0}:null
 const hit=(name==='floor'||name==='hit')&&frame>=16?{contact:'clean',side:-1,high:name==='floor',impulse:12.1}:null
 axis.set(x,y,z).multiplyScalar(.001)
 dressLeg(leg,boot,axis,q.set(0,-1,0),side,frame,step.lift)
 const {position,normal}=leg.geometry.attributes
 if(!l.raw)l.raw=position.array.slice()
 else l.raw.set(position.array)
 l.run({quality:2,age:frame-16,hit,stride},turn*.001,step,{blend:fall*.001})
 assert.ok(normal.array.every(Number.isFinite))
 return l
}
function face(a,b,i,j,k){
 p.fromArray(b,i*3)
 return a.crossVectors(q.fromArray(b,j*3).sub(p),r.fromArray(b,k*3).sub(p))
}
const base=p.clone(),surface=p.clone()
// Área proyectada del ruedo. Usar los mismos vértices antes y después
// permite aislar el recogido del simple desplazamiento de la pieza.
function ellipse(pos,hem){
 let x=0,z=0,xx=0,xz=0,zz=0
 for(const i of hem){
  const u=pos[3*i],v=pos[3*i+2]
  x+=u;z+=v;xx+=u*u;xz+=u*v;zz+=v*v
 }
 return Math.sqrt((xx-x*x/hem.length)*(zz-z*z/hem.length)-(xz-x*z/hem.length)**2)
}
function measure(ref=null){
 let travel=0,area=0,rim=0,flips=0,tilt=0,samples=0,jerk=0,peak=0,count=0
 let amplitude=0,relief=0,slope=0,points=0
 for(const [name,sequence] of Object.entries(motion)){
  const track=[]
  for(const row of sequence){
   const {leg,hem,faces,raw,side,panel}=draw(name,row)
   const pos=leg.geometry.attributes.position.array
   if(ref){
    const normal=leg.geometry.attributes.normal.array,base=ref.get(row)
    for(const j of panel){
     const d=p.fromArray(pos,j).distanceToSquared(q.fromArray(base.pos,j))
     amplitude=Math.max(amplitude,d);relief+=d
     slope+=p.fromArray(normal,j).distanceToSquared(q.fromArray(base.normal,j));points++
    }
    for(const j of hem)assert.equal(p.fromArray(pos,j*3).distanceToSquared(q.fromArray(base.pos,j*3)),0)
   }
   let original=0,changed=0
   for(let a=0;a<faces.length;a+=3){
    const i=faces[a],j=faces[a+1],k=faces[a+2]
    const norm=face(base,raw,i,j,k).length()
    if(norm<.000001)continue
    original+=norm
    changed+=face(surface,pos,i,j,k).length()
    if(surface.dot(base)<=0)flips++
   }
   area=Math.max(area,Math.abs(changed/original-1))
   let dist=0
   for(let j=0;j<pos.length;j+=3)dist=Math.max(dist,p.fromArray(pos,j).distanceToSquared(q.fromArray(raw,j)))
   travel=Math.max(travel,Math.sqrt(dist)*1000)
   if(row[8]===1000)assert.equal(dist,0)
   // Eje del bajo medido en la malla. El desnivel del borde de fábrica
   // se resta para no hacer que el pespunte pierda su ondulación.
   rim=Math.max(rim,Math.abs(ellipse(pos,hem)/ellipse(raw,hem)-1))
   let x=0,z=0,y=0,xx=0,zz=0,xy=0,zy=0
   for(const i of hem){
    const u=pos[3*i],v=pos[3*i+1]-raw[3*i+1],w=pos[3*i+2]
    x+=u;y+=v;z+=w;xx+=u*u;zz+=w*w;xy+=u*v;zy+=w*v
   }
   x/=hem.length;z/=hem.length
   const nx=(xy-x*y)/(xx-hem.length*x*x),nz=(zy-z*y)/(zz-hem.length*z*z)
   tilt+=up.set(side*nx,-1,nz).angleTo(axis);samples++
   if(name!=='walk'&&name!=='hit')continue
   track.push(new T.Vector3(x,hem.reduce((s,i)=>s+pos[3*i+1],0)/hem.length,z))
  }
  for(let i=3;i<track.length;i++){
   // Conservar el golpe de Teo. La brusquedad que interesa es la del
   // apoyo del pie al empezar y terminar el paso, no la del impacto.
   if(name==='hit'&&!sequence[i][6])continue
   const d=p.copy(track[i]).addScaledVector(track[i-1],-3).addScaledVector(track[i-2],3).sub(track[i-3]).length()*1000
   peak=Math.max(peak,d);jerk+=d*d;count++
  }
 }
 const result={travel,area,rim,flips,tilt:tilt*180/(Math.PI*samples),peak,jerk:Math.sqrt(jerk/count)}
 if(ref)Object.assign(result,{max:1e3*Math.sqrt(amplitude),mm:1e3*Math.sqrt(relief/points),degrees:57.296*Math.sqrt(slope/points)})
 return result
}

let smooth
function wrinkles(){
 if(!smooth){
  smooth=new Map()
  const save=fit.noise
  fit.noise=0;pattern()
  for(const [name,sequence] of Object.entries(motion))for(const row of sequence){
   const {position,normal}=draw(name,row).leg.geometry.attributes
   smooth.set(row,{pos:position.array.slice(),normal:normal.array.slice()})
  }
  fit.noise=save
 }
 pattern()
 return measure(smooth)
}
// Muestrear los hilos visibles en los cuatro movimientos. La normal del
// mapa se evalúa en el espacio tangente. Es una estimación del lóbulo GGX,
// no una medida de exposición o color de la escena ya compuesta.
let swatches
function gloss(){
 if(!swatches){
  swatches=[]
  pattern()
  for(const [name,sequence] of Object.entries(motion))for(const row of sequence){
   const {leg,panel}=draw(name,row)
   const {uv1,tailor,normal}=leg.geometry.attributes
   const {data,width}=leg.material.normalMap.image
   const tex=x=>Math.floor((x-Math.floor(x))*width)
   for(const j of panel){
    const i=j/3,f=tailor.getX(i)
    if(f<.4||f>.63||normal.getZ(i)+.65*normal.getX(i)<.1)continue
    const t=4*(tex(uv1.getX(i))+tex(uv1.getY(i))*width)
    const s=leg.material.normalScale.x
    p.set((data[t]/127.5-1)*s,(data[t+1]/127.5-1)*s,data[t+2]/127.5-1).normalize()
    const h=.314159
    swatches.push([f,data[t+3]/255-.5,p.z**2,(p.z*Math.cos(h)+p.x*Math.sin(h))**2])
   }
  }
  assert.ok(swatches.length>5000)
 }
 const values=[]
 let front=0,side=0,min=1,max=0
 for(const [f,strand,a,b] of swatches){
  const rough=f+fit.roughness-strand*fit.fibre
  min=Math.min(min,rough);max=Math.max(max,rough)
  const k=rough**4
  const d=k/(Math.PI*(1+a*(k-1))**2)
  values.push(d);front+=d;side+=k/(Math.PI*(1+b*(k-1))**2)
 }
 values.sort((a,b)=>a-b)
 const q=f=>values[Math.floor(f*values.length)]
 return {samples:values.length,min,max,spread:side/front,contrast:q(.95)/q(.5),outlier:q(.99)/q(.5)}
}
const prior={pitch:.238,wrap:0,settleY:.46,settleZ:.56,noise:0,detail:.35,roughness:.058,fibre:.19}
const groups={
 geometry:{keys:['pitch','wrap'],grid:(i,j)=>[.226+.008*i,.35+.25*j],test:measure,score:m=>m.tilt+60*m.area},
 cloth:{keys:['settleY','settleZ'],grid:(i,j)=>[.20+.08*i,.26+.08*j],test:measure,score:m=>m.jerk+.28*m.peak},
 // El relieve de una puntada (1 mm eficaz) en el paño y variación
 // angular moderada. Son objetivos artísticos, no medidas de laboratorio.
 noise:{keys:['noise','detail'],grid:(i,j)=>[.0012+.00025*i,.15+.055*j],test:wrinkles,score:m=>Math.abs(m.mm-1)+.2*Math.abs(m.degrees-4)},
 // Mitad del brillo a 18°, conservando contraste entre hebras.
 pbr:{keys:['roughness','fibre'],grid:(i,j)=>[.036+.012*i,.075+.018*j],test:gloss,score:m=>Math.abs(m.spread-.5)+.25*Math.abs(m.contrast-1.55)}
}
const selected=process.argv.find(s=>s.startsWith('--only='))?.slice(7)
if(selected)assert.ok(Object.hasOwn(groups,selected),'Elegir geometry, cloth, noise o pbr')
for(const [name,g] of Object.entries(groups)){
 if(selected&&name!==selected)continue
 const use=v=>g.keys.forEach((key,i)=>{fit[key]=v[i]})
 const assess=()=>{const metrics=g.test();return {params:g.keys.map(k=>fit[k]),metrics,score:g.score(metrics)}}
 const valid=({metrics:m})=>name==='pbr'?m.min>.44&&m.max<.86&&m.outlier<2.5:
  m.travel<42&&m.flips===0&&m.area<.08&&m.rim<.08&&(m.max??0)<3.2
 Object.assign(fit,satinFit)
 use(g.keys.map(key=>prior[key]))
 const before=assess()
 Object.assign(fit,satinFit)
 const live=assess()
 assert.ok(valid(live),JSON.stringify(live))
 assert.ok(live.score<before.score,'Regresión de '+name)
 let best=before,trials=0,rejected=0
 if(process.argv.includes('--optimize')){
  const seen=new Set()
  for(let i=0;i<10;i++)for(let j=0;j<10;j++){
   use(g.grid(i,j).map(v=>+v.toFixed(6)))
   const next=assess()
   trials++
   seen.add(JSON.stringify(next.params))
   if(!valid(next)){rejected++;continue}
   if(next.score<best.score)best=next
  }
  assert.equal(seen.size,100)
  assert.deepEqual(best.params,live.params,'La búsqueda de '+name+' encontró otro ajuste')
 }
 console.log(name,JSON.stringify({trials,rejected,before:before.metrics,live}))
}
