// Seis paños, botón, ojetes, costado ribeteado y visera con espesor.
// Las piezas siguen el hueso craneal también en las capturas de teleobjetivo.
export function gorra(T,{tailored,merge,cord,oval,ball}){
 const {sin,cos,sqrt,PI}=Math,V=(...q)=>new T.Vector3(...q)
 const main=[],accent=[],under=[],thread=[]
 const crown=(a,b,pad=0)=>{
  const r=cos(b)**.88*(1+.011*cos(a*6))
  return V((.094+pad)*r*sin(a),.073+.083*sin(b)+.004*cos(a)*(1-sin(b))+pad*sin(b),-.002+(.109+pad)*r*cos(a))
 }
 const make=(a,b,evalPoint,flip=false)=>{
  const p=[],uv=[],ix=[]
  for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){
   const pt=evalPoint(i/a,j/b)
   p.push(pt.x,pt.y,pt.z);uv.push(i/a,j/b)
   if(i&&j){
    const k=p.length/3-1,h=k-1-a
    if(flip)ix.push(h-1,k,h,k,h-1,k-1)
    else ix.push(h-1,h,k,k,k-1,h-1)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  return g
 }
 main.push(make(84,20,(u,v)=>crown(u*2*PI,v*1.569)))
 // La banda vuelve hacia adentro para tapar el borde inferior al mirar de abajo.
 main.push(tailored([[.068,.083,.101,-.002],[.066,.091,.108,-.002],[.071,.095,.1093,-.002],[.081,.094,.1093,-.001]],64))
 accent.push(oval(0,.071,-.002,.094,.109,.00115),ball(0,.1563,-.002,.008,.0038,.008))
 for(let k=0;k<6;k++){
  const az=(k+.5)*PI/3
  const seam=Array.from({length:16},(_,j)=>crown(az,.076+j*.099,.00135))
  thread.push(cord(seam,.0008,5))
  if(k>0&&k<5){
   const a=az-.28,p=crown(a,.64,.00165)
   const normal=V(sin(a)*.87,.55,cos(a)*.87).normalize()
   const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),normal)
   accent.push(new T.TorusGeometry(.0031,.00087,5,12).applyQuaternion(q).translate(...p.toArray()))
   under.push(new T.CircleGeometry(.003,14).applyQuaternion(q).translate(...p.toArray()))
  }
 }
 const brim=(u,v,d=0)=>{
  const a=2*u-1,x=a*(.086+.003*sin(PI*v))
  const z0=.099*sqrt(Math.max(0,1-.84*a*a))-.003
  const z1=.184-.082*a*a-.058*a**6
  return V(x,.079-.018*a*a-.0036*v-.0018*sin(PI*v)+d,z0+(z1-z0)*v)
 }
 main.push(make(56,10,(u,v)=>brim(u,v),true))
 under.push(make(56,10,(u,v)=>brim(u,v,-.0047)))
 accent.push(make(56,2,(u,v)=>brim(u,1,-.0047*(1-v))))
 for(const v of [.839,.903,.964]){
  thread.push(cord(Array.from({length:43},(_,i)=>brim(.007+i*.986/42,v,.00051)),.00047,4))
 }
 // Insignia bordada del club en el paño frontal.
 for(const side of [-1,1]){
  const line=Array.from({length:8},(_,i)=>crown(side*(.12-i*.011),.176+i*.033,.0023))
  accent.push(cord(line,.0031,7))
 }
 return [main,accent,under,thread].map(merge)
}
