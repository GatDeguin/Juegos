import {waves} from './swell.mjs'
// Geometry and deterministic disturbances shared by simulation and visuals.
// Never attach a variant to an ordinary valley or practice flight by default.
const {sin,cos,abs,hypot,PI}=Math
const unit=n=>Math.max(0,Math.min(1,n))
const smooth=t=>unit(t)**2*(3-2*unit(t))
const blend=(n,a,b)=>smooth((n-a)/(b-a))
const pulse=(s,a,b,span)=>(blend(s,a,a+span)-blend(s,b-span,b))
export const experiments={
 free:{id:'ice',name:'Planeo libre',info:'Menos corrección de altura. Abrí antes para recuperar.'},
 wind:{id:'ice',name:'Viento del oeste',info:'Leé las cintas y compensá el empuje de costado.'},
 snow:{id:'needle',name:'Nieve en la cumbre',info:'Una ráfaga cruza la cornisa. Abrí las alas.'},
 rain:{id:'trees',name:'Temporal del bosque',info:'Compensá el viento entre las lengas.'},
 cloud:{id:'ice',name:'Ventana en la nube',info:'Buscá el claro y alineate antes de salir de la nube.'},
 today:{id:'ice',name:'Reto del día',info:'Mismo código, viento y recorrido. Ganá la línea asignada.'},
 lives:{id:'valley',name:'Resistencia',info:'Tres vidas para unir los tres sectores de los 4 km.'},
 pass:{id:'pass',name:'Paso del Cóndor',info:'Cambiá de ladera y bajá por el túnel o pasá por arriba.'},
 lake:{id:'lake',name:'Bajo el viento',info:'Incliná un ala hasta rozar el lago con el guante. Evitá sumergirte.'},
 landing:{id:'landing',name:'Blanco en la isla',info:'Elegí cuándo abrir. Corregí el giro y frená sobre el círculo.'}
}
export function daily(d=new Date()){
 return String(d.getUTCFullYear()*10000+(d.getUTCMonth()+1)*100+d.getUTCDate())
}
export function challenge(key,code=daily()){
 if(!Object.hasOwn(experiments,key)||!/^[0-9]{8}$/.test(code))throw Error('Ingresá ocho cifras')
 const seed=key==='today'?Number(code):62873
 const spec=experiments[key]
 return {...spec,key,seed,code:key==='today'?code:'',line:key==='today'?(seed%2?'Arco':'Exterior'):'',version:'exp3-'+key+'-'+seed}
}
export function currents(test,s){
 const seed=test.seed||0,k=test.key
 let wind=0,lift=0,warning=0,weather=0,station=0
 const side=((seed*37+Math.floor(seed/13))%7<3?-1:1)
 const cell=(a,b,v,y)=>{
  wind+=v*pulse(s,a,b,Math.min(22,(b-a)*.39))
  lift+=y*pulse(s,a,b,Math.min(27,(b-a)*.47))
  if(s>=a-78&&s<b){warning=Math.sign(v);station=a+14}
 }
 if(k==='wind'||k==='today'||k==='cloud'){
  const shift=k==='today'?seed%31:0
  const scale=k==='today'?.8+(seed%17)*.023:1
  cell(1435+shift,1512+shift,side*scale*3.7,.52)
  cell(1565,1625,-side*scale*2.5,.31)
  cell(1720,1785,side*scale*1.6,.4)
  if(k==='cloud')weather=pulse(s,1370,1550,58)
 }else if(k==='snow'){
  weather=pulse(s,320,1120,90)
  cell(426,492,-2.35,1.25);cell(650,718,3.15,1.7)
 }else if(k==='rain'){
  weather=pulse(s,2700,3600,76)
  cell(2830,2915,2.85,-.45);cell(3050,3112,-2.58,.45);cell(3330,3380,2.32,.24)
 }else if(k==='pass'){
  cell(2370,2470,1.1,2.15);cell(2950,3050,-1.2,2.25)
 }
 return {wind,lift,warning,weather,station}
}
// A separate descent through folded rock. The pilot may stay high or dive
// beneath the overhang. The exit requires another bank in the opposite direction.
export const ridges=[
 [2050,-32,34,19,0],[2110,-21,25,16,0],[2250,-28,16,14,3],
 [2310,-29,-2,12,3],[2390,-31,4,9,-5],[2480,-19,24,13,-12],
 [2560,1,32,16,-6],[2630,4,27,13,4],[2750,-24,25,11,9],
 [2920,-22,16,13,-4],[3000,-19,17,12,-5],[3110,-29,12,10,1],
 [3190,-35,-2,9,8],[3290,-30,16,8,6],[3430,-39,32,29,0],[3650,-62,68,102,-18]]
export function cut(s){
 let k=1
 while(k<ridges.length-1&&s>ridges[k][0])k++
 const a=ridges[k-1],b=ridges[k],u=blend(s,a[0],b[0])
 return [1,2,3,4].map(j=>a[j]+u*(b[j]-a[j]))
}
export function cutWall(s,h,side,b=cut(s)){
 const r=side?1:-1
 return b[side]+r*(.72*sin(.067*s+.092*h+1.9*r)+.42*sin(.31*s+.17*h)+.08*cos(.55*s)+
  Math.max(h-2,0)*(.26+.12*sin(.075*s+3*r)))
}
export const cutFloor=(x,s,b=cut(s))=>-b[2]+.54*sin(.27*x+.055*s)+.21*sin(.21*s-.63*x)
export const lintel={s:2865,h:-3.35,a:1.1,z:5.2}
export function shelf(x){
 const rim=blend(Math.abs(x),10,22)
 return {s:lintel.s+.65*sin(.27*x)+.25*cos(.71*x),
  h:lintel.h+.34*sin(.32*x)+.16*cos(.78*x)+3*rim,
  z:lintel.z+1.02*cos(.4*x)+.38*sin(.88*x)+12*rim,
  width:lintel.a+.27*sin(.71*x)+.11*cos(1.3*x)+5*rim}
}
export function cutGap(x,y,s,base){
 const b=cut(s),h=y-base-b[3]
 const a=shelf(x),u=abs(s-a.s)/a.z,v=abs(h-a.h)/a.width
 const k=(u**4+v**4)**.25
 const roof=k>0?(k-1)*hypot(u*a.z,v*a.width)/k:-a.width
 return Math.min(x-cutWall(s,h,0,b),cutWall(s,h,1,b)-x,h-cutFloor(x,s,b),roof)
}
export const copse=[
 // station, x, trunk radius, height relative to the usual trim, crown radius
 [3108,7.7,.36,1.45,1.85],[3117,15.7,.4,1.84,1.9],
 [3136,9,.3,1.37,1.62],[3150,15.35,.31,1.23,1.65],
 [3163,9.3,.36,.54,1.54],[3208,16.6,.39,1.91,2.42],
 [3225,7,.32,1.67,1.65],[3237,13.2,.35,.92,1.81],
 [3265,-1.55,.28,-2.85,1.38],[3296,3.7,.34,-2.68,1.5]
]
// Secondary crowns lean away from the slalom. Offsets share the trunk's
// datum so that the lower boughs are visible to both the camera and the pilot.
export const limbs=copse.map(([z,x,r,h,w],i)=>Array.from({length:i<8?2:1},(_,k)=>{
 const a=i*2.31+k*3.3,side=x<11?-1:1
 return [x+side*(1.1+.32*sin(a)),h-4.68-k*3.15,z+1.38*cos(a),1.56+.22*sin(a),w*(1.02+.25*k)]
}))
export function woodGap(x,y,s,path){
 let near=100
 for(let i=0;i<copse.length;i++){
  const [z,c,r,h,w]=copse[i]
  if(abs(s-z)>=9)continue
  const height=path(z)+h
  const d=hypot(s-z,x-c)
  near=Math.min(near,Math.max(d-r,y-height),hypot(d,y-height)-w)
  for(const [a,b,depth,tall,radius] of limbs[i])near=Math.min(near,(hypot((x-a)/radius,(y-path(z)-b)/tall,(s-depth)/radius)-1)*Math.min(tall,radius))
 }
 return near
}
// Invert the horizontal displacement used in lake.js. A hand must cross the
// moving water, not simply fly near an arbitrary altitude.
export function waveY(x,s,t){
 const fade=1-blend(hypot(x,4250-s),190,436)
 let u=x,v=-s,y=0
 for(let i=0;i<7;i++){
  let a=x,b=-s
  y=0
  for(const w of waves){
   const p=w.k*(w.x*u+w.z*v)-w.omega*t
   a-=w.x*w.travel*cos(p)*fade;b-=w.z*w.travel*cos(p)*fade
   y+=w.height*sin(p)*fade
  }
  u=a;v=b
 }
 return y
}
export function lakeHeight(s){
 return .98+6.4*(1-blend(s,3990,4140))+5.6*blend(s,4300,4380)
}
export function atWater(f,balls,level){
 let margin=100,body=100
 let left=false,right=false
 for(let i=0;i<balls.length;i++){
  const [x,y,s,r]=balls[i]
  const height=level+waveY(x,s,f.t)
  const d=y-r-height
  margin=Math.min(margin,d)
  if(i!==6&&i!==10)body=Math.min(body,d)
  else if(d<=0){
   const arm=i===6?'left':'right'
   // Store every submerged sample for a short trail. New arrays preserve
   // the exact entry point and age when seeking to an earlier frame.
   const contact={x,y:height,s,arm,t:f.t}
   f.spray=[...(f.spray||[]).filter(p=>p.t>f.t-.21),contact]
   if(!f[arm]){
    f.touchCount=(f.touchCount||0)+1
    f.splash=contact
   }
   if(i===6)left=true;else right=true
  }
 }
 f.left=left;f.right=right
 if(f.spray&&f.t-f.spray.at(-1).t>1.1)delete f.spray
 // A glove is intentionally allowed to touch water in this challenge only.
 return {body,margin}
}
