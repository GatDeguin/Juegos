import {retrato} from './gnm/retrato.js'
// La ropa y el cuerpo se comparten entre el partido, la cámara de primera
// persona y el vestuario. Sólo recortamos el índice del modelo de jugador.
const cortes=new WeakMap()
export function torso(T,body,f){
 if(cortes.has(body))return cortes.get(body)
 const pos=body.attributes.position,face=[],index=body.index.array
 const above=i=>pos.getY(i)>(f?1.384:1.538)&&Math.abs(pos.getX(i))<.15
 for(let i=0;i<index.length;i+=3){
  if(above(index[i])&&above(index[i+1])&&above(index[i+2]))continue
  face.push(index[i],index[i+1],index[i+2])
 }
 const g=body.clone()
 g.setIndex(face);cortes.set(body,g)
 return g
}

export function rostroTenis(T,R,skeleton,grain){
 const f=R.sex==='f',idx=R.opts.face??0
 const id=(f?[5,2,8,4]:[0,7,3,6])[idx]
 const tone=[0,2,1,3][idx],bi=R.A.bi
 const tint=new T.Color(R.opts.skin).multiply(new T.Color(...(f?[.755,.446,.32]:[.687,.403,.278])))
 const origin=[0,f?1.565:1.714,f?.115:.1235]
 const result=retrato(T,{
  id,origin,soft:f,scale:f?[.927,.898,.907]:[.986,.928,.969],
  style:R.opts.style==='short'?1:7,neckLength:f?23:26,neckWidth:f?.94:1.073,
  skull:bi.head,chest:bi.neck01,eyeTone:tone,tint,
  hairColor:R.opts.hair??(f?0x392319:0x281b18),grain
 })
 const {mesh,geometry}=result
 // La base del cuello llega a la costura de la remera sin tirar del mentón.
 const p=geometry.attributes.position,centro=R.A.B[bi.neck01].h,ref=origin[2]-.094*(f?.907:.969)
 for(let i=0;i<p.count;i++){
  const y=origin[1]-p.getY(i),z=p.getZ(i)
  const t=T.MathUtils.smoothstep(y,.105,.144)
  if(t>0){
   const r=Math.hypot(p.getX(i),z-ref)
   const w=(f?.048:.056)+.021*T.MathUtils.smoothstep(y,.126,.179)
   const factor=Math.min(1.33,w/Math.max(.021,r))
   p.setX(i,p.getX(i)*(1+t*(factor-1)))
   p.setZ(i,T.MathUtils.lerp(z,centro.z+.002+(z-ref)*factor,t))
  }
  // La copa de seis paneles contiene el casquete incluso con pelo rizado.
  const h=p.getY(i)-R.A.B[bi.head].h.y
  if(h>.055){
   const u=T.MathUtils.smoothstep(h,.055,.082)
   const rel=(p.getZ(i)-R.A.B[bi.head].h.z+.002)/.107
   const a=Math.hypot(p.getX(i)/.091,rel,Math.max(0,h-.077)/.077)
   if(a>.979){
    const q=1-u*(1-.979/a)
    p.setX(i,p.getX(i)*q)
    p.setZ(i,R.A.B[bi.head].h.z-.002+rel*.107*q)
    p.setY(i,R.A.B[bi.head].h.y+Math.min(.077,h)+Math.max(0,h-.077)*q)
   }
  }
 }
 geometry.computeVertexNormals()
 mesh.bind(skeleton)
 mesh.boundingSphere=R.body.boundingSphere
 R.g.add(mesh)
 return result
}
export function gesto(R,v,now){
 if(!R.rostro)return
 const effort=Math.max(0,Math.min(1,v.effort||0))
 R.rostro.update({
  blink:v.blink,smile:(v.cele||0)*3.1,strain:.87*effort,
  breath:.12+.16*effort+.055*Math.cos(3.58*now+R.ph),
  focus:.22+.54*effort, x:v.gazeX,y:v.gazeY
 })
}
