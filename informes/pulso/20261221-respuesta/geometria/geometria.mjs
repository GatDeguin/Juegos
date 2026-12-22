// Geometría en mm. Las caras conservan el índice del archivo y el sentido exterior tras los espejos.
import * as T from 'three'
const V=T.Vector3,axis=['x','y','z']
const range=values=>[Math.min(...values),Math.max(...values)]

export function binaryMeshes(b){
  const size=b.readUInt32LE()
  const {mesh}=JSON.parse(b.subarray(4,4+size))
  return Object.fromEntries(Object.entries(mesh).map(([name,[base,count,len]])=>{
    let p=4+size+base
    const pos=[],norm=[],idx=[]
    for(let i=0;i<count;i++,p+=10){
      pos.push(new V(...[0,2,4].map(k=>b.readInt16LE(p+k)/16)))
      norm.push(new V(...[6,7,8].map(k=>b.readInt8(p+k)/127)))
    }
    for(let j=0;j<len;j++,p+=2)idx.push(b.readUInt16LE(p))
    return [name,analyze(pos,norm,idx)]
  }))
}
export function measure(m){
  m.updateMatrix()
  const {position,normal}=m.geometry.attributes,idx=Array.from(m.geometry.index.array)
  const pos=[],norm=[],rot=new T.Matrix3().getNormalMatrix(m.matrix)
  for(let i=0;i<position.count;i++){
    pos.push(new V().fromBufferAttribute(position,i).applyMatrix4(m.matrix).multiplyScalar(1000))
    norm.push(new V().fromBufferAttribute(normal,i).applyMatrix3(rot))
  }
  if(m.matrix.determinant()<0)for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]]
  return analyze(pos,norm,idx)
}
export function bounds(m,spec){
  const {min,max}=spec.envelope
  const fuera=m.pos.filter(p=>axis.some((k,i)=>p[k]<min[i]-.0001||p[k]>max[i]+.0001)).length
  return {fuera,presupuesto:spec.items.triangles_max,cabe:m.faces.length<=spec.items.triangles_max&&fuera===0}
}
function analyze(pos,norm,idx){
  const coords=new Map(),vertex=pos.map(p=>{
    const key=axis.map(k=>Math.round(p[k]*100000)).join('/')
    if(!coords.has(key))coords.set(key,coords.size)
    return coords.get(key)
  })
  const edges=new Map(),parent=Array.from({length:coords.size},(_,i)=>i)
  function find(i){return parent[i]===i?i:(parent[i]=find(parent[i]))}
  function link(i,j){
    const k=Math.min(i,j)*coords.size+Math.max(i,j)
    const edge=edges.get(k)||{balance:0,count:0}
    edge.balance+=Math.sign(i-j)
    edge.count++
    edges.set(k,edge)
    parent[find(i)]=find(j)
  }
  const faces=[],opposite=[],areas=[]
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=idx.slice(i,i+3),v=[pos[a],pos[b],pos[c]],id=[vertex[a],vertex[b],vertex[c]]
    for(let j=0;j<3;j++)link(id[j],id[(j+1)%3])
    const n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0]))
    const area=n.length()/2
    areas.push(area)
    const dot=n.dot(norm[a].clone().add(norm[b]).add(norm[c]))
    if(dot<0)opposite.push(i/3)
    faces.push({i:i/3,v,id,box:new T.Box3().setFromPoints(v),volume:n.dot(v[0])/6})
  }
  const comps=new Map()
  for(const f of faces){
    const k=find(f.id[0])
    if(!comps.has(k))comps.set(k,{index:comps.size,n:0,vol:0,first:f.i})
    const c=comps.get(k); c.n++; c.vol+=f.volume; f.comp=c.index
  }
  const box=axis.map(k=>range(pos.map(p=>p[k])))
  const normals=norm.map(n=>n.length())
  const components=Array.from(comps.values())
  const info={caja:box,vertices:coords.size,verticesConTintes:pos.length,triangulos:faces.length,
    area:range(areas),nulos:areas.filter(a=>a<=1e-6).length,normales:range(normals),
    invalidas:normals.filter(x=>!Number.isFinite(x)||x<.95).length,
    opuestas:opposite.length,ejemplos:opposite.slice(0,12),
    aristas:edges.size,aristasAbiertas:[...edges.values()].filter(e=>e.count===1).length,
    aristasIncoherentes:[...edges.values()].filter(e=>e.count>2||e.count===2&&e.balance!==0).length,
    componentes:comps.size,volumenNoPositivo:components.filter(c=>c.vol<=0).map(c=>c.first)}
  return {info,pos,norm,faces,components,tree:hierarchy(faces.slice())}
}

function hierarchy(faces){
  const box=new T.Box3()
  for(const f of faces)box.union(f.box)
  if(faces.length<=10)return {box,faces}
  const size=box.getSize(new V())
  const k=axis[axis.map(k=>size[k]).indexOf(Math.max(size.x,size.y,size.z))]
  faces.sort((a,b)=>a.box.min[k]+a.box.max[k]-b.box.min[k]-b.box.max[k])
  const mid=faces.length>>1
  return {box,left:hierarchy(faces.slice(0,mid)),right:hierarchy(faces.slice(mid))}
}
function visit(box,node,cb){
  if(!node.box.intersectsBox(box))return
  if(node.faces){
    for(const f of node.faces)if(f.box.intersectsBox(box))cb(f)
  }else{
    visit(box,node.left,cb);visit(box,node.right,cb)
  }
}
const ray=new T.Ray(),target=new V(),bary=new V()
function intersect(a,b,tri){
  ray.origin.copy(a)
  ray.direction.subVectors(b,a)
  const len=ray.direction.length()
  if(len<1e-9)return
  ray.direction.divideScalar(len)
  if(!ray.intersectTriangle(...tri.v,false,target))return
  if(target.distanceTo(a)>=len-1e-8||target.distanceTo(a)<1e-8)return
  if(!T.Triangle.getBarycoord(target,...tri.v,bary)||Math.min(bary.x,bary.y,bary.z)<=1e-10)return
  return target.clone()
}
function crossing(f,g){
  const hits=[]
  for(const [a,b] of [[f,g],[g,f]])for(let j=0;j<3;j++){
    const hit=intersect(a.v[j],a.v[(j+1)%3],b)
    if(hit)hits.push(hit)
  }
  return hits.length>=2&&hits[0].distanceTo(hits[1])>1e-7?hits:null
}
export function cross(a,b,filter=null){
  const hits=[]
  for(const f of a.faces)visit(f.box,b.tree,g=>{
    if(a===b&&(f.i>=g.i||f.id.some(i=>g.id.includes(i))))return
    if(filter&&!filter(f,g))return
    const segment=crossing(f,g)
    if(segment)hits.push({f,g,segment})
  })
  return hits
}
export function self(m){
  const contacts=cross(m,m)
  const inner=contacts.filter(({f,g})=>f.comp===g.comp)
  const links=m.components.map(()=>new Set())
  for(const {f,g} of contacts){
    links[f.comp].add(g.comp);links[g.comp].add(f.comp)
  }
  const visited=new Set([0])
  for(const i of visited)for(const j of links[i])visited.add(j)
  return {crucesPropios:inner.length,ejemploCruces:inner.slice(0,4).map(({f,g})=>[f.i,g.i]),
    crucesEntreComponentes:contacts.length-inner.length,
    componentesSinCruceConBase:m.components.filter(c=>!visited.has(c.index)).map(c=>c.first)}
}
function cuts(a,b,m){
  let n=0
  visit(new T.Box3().setFromPoints([a,b]),m.tree,f=>{if(intersect(a,b,f))n++})
  return n
}
export function enclosed({segment:[a,b]},m){
  if(cuts(a,b,m)!==0)return false
  const p=a.clone().lerp(b,.5)
  return cuts(p,p.clone().add(new V(1576.029,476.174,821.127)),m)%2===1
}
export function classify(hits,labels){
  const by={}
  for(const {f,g,segment} of hits){
    const key=labels(f.i,g.i)
    const item=by[key]??={pares:0,ejemplos:[],y:[Infinity,-Infinity]}
    item.pares++
    if(item.ejemplos.length<3)item.ejemplos.push([f.i,g.i])
    for(const p of segment){item.y[0]=Math.min(item.y[0],p.y);item.y[1]=Math.max(item.y[1],p.y)}
  }
  return {pares:hits.length,zonas:by}
}
export function skinRows(m,cuff,knee,ankle){
  // Eje de la pierna en la sección horizontal de cada anillo. El centroide se desplaza
  // al añadir rótula y gemelos, por lo que el radio se mide desde el eje antes del relieve.
  const {hip,dx,dy,dz}=cuff
  const axis=knee.clone().sub(ankle).normalize()
  const by=Math.max(.58,axis.y),mouth=ankle.y+.0115+.2115*by,hem=hip.y-.133-.31*dy
  const radii=[],heights=[],errors=[]
  for(let row=0;row<=32;row++){
    const ring=m.pos.slice(row*25,row*25+24)
    const u=row/16-1,y=ring[0].y/1000
    const above=T.MathUtils.smoothstep(y,mouth+.002,mouth+.112)
    const below=1-T.MathUtils.smoothstep(y,hem-.082,hem-.006)
    const bend=above*below*(1-Math.abs(u))**2
    const thigh=above*(u<0?1:1-below)-(u<0?bend:0)
    const shin=ankle.clone().addScaledVector(axis,1.04*Math.max(0,(y-ankle.y-.0115)/by))
    const top=hip.clone().addScaledVector(new V(dx,0,dz),Math.max(0,(hip.y-.133-y)/dy))
    const center=shin.multiplyScalar(1-thigh-bend).addScaledVector(top,thigh).addScaledVector(knee,bend).multiplyScalar(1000)
    const radius=Math.max(...ring.map(v=>Math.hypot(v.x-center.x,v.z-center.z)))
    radii.push(radius)
    errors.push(radius-(53+57*above))
    heights.push(ring[0].y)
  }
  return {radioArriba:radii[0],radioAbajo:radii[32],radioMax:Math.max(...radii),excesoMax:Math.max(...errors),
    separacion:range(heights.slice(1).map((h,i)=>heights[i]-h))}
}
