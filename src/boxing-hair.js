import * as T from 'three'

// Draw tapered locks on the original scalp. The roots follow the same bone
// as the hairline. A seeded distribution keeps lighting stable across replays.
const cache=new WeakMap()
export function groom(scalp,cut){
  if(cache.has(scalp))return cache.get(scalp).clone()
  const positions=[],normals=[],colors=[],index=[]
  const {position:p,normal:n}=scalp.attributes
  let seed=329+cut
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const read=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i)
  for(let i=0;i<scalp.index.count;i+=3){
    const a=scalp.index.getX(i),b=scalp.index.getX(i+1),c=scalp.index.getX(i+2)
    const root=read(p,a),edge=read(p,b).sub(root),along=read(p,c).sub(root)
    const area=edge.clone().cross(along).length()*.5
    const amount=Math.min(13,Math.floor(random()+area*(cut===4?12300:23500)))
    for(let j=0;j<amount;j++){
      const u=Math.sqrt(random()),v=random()
      const point=root.clone().addScaledVector(edge,u*(1-v)).addScaledVector(along,u*v)
      const normal=read(n,a).multiplyScalar(1-u).addScaledVector(read(n,b),u*(1-v)).addScaledVector(read(n,c),u*v).normalize()
      if(normal.y<-.49||normal.lengthSq()<.85)continue
      const h=normal.y
      const wind=new T.Vector3(-normal.x*.25+(cut===1?.24:-.05)+.25*Math.sin(103*point.z+17*point.x),
        -.68+1.1*h+.72*normal.z,-.92+.16*Math.cos(156*point.x))
      const tangent=wind.addScaledVector(normal,-wind.dot(normal)).normalize()
      const side=normal.clone().cross(tangent)
      const start=positions.length/3
      const w=.0009+.00125*random(),height=(.002+.0049*random())*(cut===4?.65:1)*(.43+.57*T.MathUtils.smoothstep(h,-.19,.58))
      const length=height*(1.22+.87*random())
      const light=.006+.007*random()**2
      for(const [s,t,z] of [[-1,0,-.0018],[1,0,-.0018],[-.71,.48,.68*height],[.71,.48,.68*height],[0,1,.45*height]]){
        const q=point.clone().addScaledVector(side,w*s).addScaledVector(tangent,t*length).addScaledVector(normal,z)
        const m=normal.clone().addScaledVector(side,s*.45).addScaledVector(tangent,.55*t-.32).normalize()
        positions.push(q.x,q.y,q.z);normals.push(m.x,m.y,m.z)
        const l=light*(.44+.6*t)
        colors.push(l,l*.77,l*.66)
      }
      for(const k of [0,1,2,2,1,3,2,3,4])index.push(start+k)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for(const [key,values] of [['position',positions],['normal',normals],['color',colors]])
    g.setAttribute(key,new T.Float32BufferAttribute(values,3))
  const m=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
  m.name='Mechones'
  cache.set(scalp,m)
  return m.clone()
}
