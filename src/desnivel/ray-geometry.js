import * as T from 'three'

// Triángulos opacos de la ciudad en coordenadas del mundo. Los lotes de
// city.js ya están en metros, incluso cuando el sector deja de dibujarse.
// Los detalles finos, follaje y carteles se conservan en la pasada de pantalla.
const surfaces=['wall','stone','tiles','lantern','plain','road','wood']
const minArea=[.08,.27,.72,.001,2.8,1.5,1.5]
const width=1024
export function buildRayGeometry(batches,mats){
  const kinds=new Map(surfaces.map((key,i)=>[mats[key],i]))
  const tris=[]
  const v0=new T.Vector3(),e1=new T.Vector3(),e2=new T.Vector3(),normal=new T.Vector3()
  for(const group of batches)for(const mesh of group.children){
    const kind=kinds.get(mesh.material)
    if(kind===undefined||!mesh.isMesh)continue
    const {position,uv,color}=mesh.geometry.attributes
    const index=mesh.geometry.index.array
    const threshold=4*minArea[kind]**2
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      v0.fromBufferAttribute(position,a)
      e1.fromBufferAttribute(position,b).sub(v0)
      e2.fromBufferAttribute(position,c).sub(v0)
      if(normal.crossVectors(e1,e2).lengthSq()<threshold)continue
      const lo=[],hi=[]
      for(let k=0;k<3;k++){
        const x=v0.getComponent(k),y=e1.getComponent(k),z=e2.getComponent(k)
        lo.push(x+Math.min(0,y,z)-.001)
        hi.push(x+Math.max(0,y,z)+.001)
      }
      tris.push({lo,hi,data:[
        v0.x,v0.y,v0.z,kind, e1.x,e1.y,e1.z,uv.getX(a), e2.x,e2.y,e2.z,uv.getY(a),
        uv.getX(b),uv.getY(b),uv.getX(c),uv.getY(c),color.getX(a),color.getY(a),color.getZ(a),0
      ]})
    }
  }
  // BVH en preorden con enlace de escape. La GPU salta un subárbol entero
  // sin pila ni recursión. Cada hoja indica el primer triángulo y su cantidad.
  const nodes=[]
  function split(start,end){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    for(let i=start;i<end;i++){
      const tri=tris[i]
      for(let a=0;a<3;a++){
        lo[a]=Math.min(lo[a],tri.lo[a])
        hi[a]=Math.max(hi[a],tri.hi[a])
      }
    }
    const base=nodes.length
    nodes.push(...lo,0,...hi,0)
    if(end-start<=4){
      nodes[base+3]=start
      nodes[base+7]=end-start
      return
    }
    const dx=hi[0]-lo[0],dy=hi[1]-lo[1],dz=hi[2]-lo[2]
    const axis=dx>dy&&dx>dz?0:dy>dz?1:2
    const pivot=lo[axis]+hi[axis]
    let mid=start
    for(let i=start;i<end;i++){
      const tri=tris[i]
      // En la bajada los rayos avanzan sobre todo hacia -Z.
      if(tri.lo[axis]+tri.hi[axis]>=pivot){
        tris[i]=tris[mid];tris[mid++]=tri
      }
    }
    if(Math.min(mid-start,end-mid)<(end-start)*.1)mid=(start+end)>>1
    split(start,mid);split(mid,end)
    nodes[base+3]=nodes.length/8
  }
  if(tris.length)split(0,tris.length)
  const offset=nodes.length/4
  const height=Math.max(1,Math.ceil((offset+tris.length*5)/width))
  const data=new Float32Array(width*height*4)
  data.set(nodes)
  for(let i=0;i<tris.length;i++)data.set(tris[i].data,nodes.length+i*20)
  const texture=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType)
  texture.needsUpdate=true
  return {texture,count:tris.length,nodes:offset/2}
}
