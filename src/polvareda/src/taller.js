// Geometría rígida con color y acabado por vértice. Una malla por conjunto.
import * as T from 'three'
const V=(...p)=>new T.Vector3(...p),Y=V(0,1,0)
const base=()=>({p:[],n:[],f:[],c:[],ix:[]})
export const giro=(e,a)=>new T.Quaternion().setFromAxisAngle(e,a)
export function lote(){
 const {p,n,f,c,ix}=base(),v=V(),h=V()
 function parte(geo,at,quat,[hex,r,m,i=0]){
  const {position,normal}=geo.attributes,col=new T.Color(hex),o=p.length/3
  for(let j=0;j<position.count;j++){
   v.fromBufferAttribute(position,j);h.fromBufferAttribute(normal,j)
   if(quat){v.applyQuaternion(quat);h.applyQuaternion(quat)}
   p.push(v.x+at.x,v.y+at.y,v.z+at.z)
   n.push(h.x,h.y,h.z);f.push(r,m,i);c.push(col.r,col.g,col.b)
  }
  if(geo.index)for(const j of geo.index.array)ix.push(o+j)
  else for(let j=0;j<position.count;j++)ix.push(o+j)
  geo.dispose()
 }
 const caja=(xyz,d,mat,q)=>parte(new T.BoxGeometry(...d),V(...xyz),q,mat)
 const cil=(xyz,axis,r,len,mat,steps=18,r2=r)=>{
  parte(new T.CylinderGeometry(r,r2,len,steps),V(...xyz),new T.Quaternion().setFromUnitVectors(Y,axis.clone().normalize()),mat)
 }
 const tubo=(points,r,mat,seg=12)=>{
  const path=new T.CatmullRomCurve3(points.map(a=>V(...a)))
  parte(new T.TubeGeometry(path,seg,r,6,false),V(),null,mat)
 }
 function armar(){
  const geo=new T.BufferGeometry()
  for(const [key,array] of [['position',p],['normal',n],['color',c],['acabado',f]])geo.setAttribute(key,new T.Float32BufferAttribute(array,3))
  geo.setIndex(ix);geo.computeBoundingSphere()
  return geo
 }
 return {parte,cil,caja,tubo,armar}
}

