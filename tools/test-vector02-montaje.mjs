import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {Box3,Line3,Scene,Triangle,Vector3} from 'three'

// Mismos actores, accesorios cuantizados y pivotes de caída que en el juego.
const source=buildSync({bundle:true,format:'esm',write:false,stdin:{
  resolveDir:'src/vector02',contents:"export {makeActor} from './actors.js'; export {sensorBatch} from './plates.js'"
}})
const {makeActor,sensorBatch}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
const batch=sensorBatch(new Scene(),2)
const vec=()=>new Vector3(),points=t=>[t.a,t.b,t.c],eps=1e-5 // mm
const edges=t=>[vec().subVectors(t.b,t.a),vec().subVectors(t.c,t.b),vec().subVectors(t.a,t.c)]

// Ejes separadores de dos triángulos. Para caras coplanares también
// hacen falta las perpendiculares a las aristas dentro del plano.
function contact(a,b){
  const A=points(a),B=points(b),n=a.getNormal(vec()),m=b.getNormal(vec())
  function split(axis){
    if(axis.lengthSq()<1e-13)return false
    axis.normalize()
    const x=A.map(v=>v.dot(axis)),y=B.map(v=>v.dot(axis))
    return Math.min(...x)>Math.max(...y)+eps||Math.min(...y)>Math.max(...x)+eps
  }
  if(split(n)||split(m))return false
  const other=edges(b)
  for(const x of edges(a)){
    if(split(vec().crossVectors(x,n)))return false
    for(const y of other)if(split(vec().crossVectors(x,y)))return false
  }
  return !other.some(y=>split(vec().crossVectors(y,m)))
}
const bounds=vertices=>new Box3().setFromPoints(vertices).expandByScalar(eps)
function profile(tris){
  return {tris,box:bounds(tris.flatMap(points)),boxes:tris.map(t=>bounds(points(t)))}
}
function touches(a,b){
  if(!a.box.intersectsBox(b.box))return false
  const range=[]
  for(let j=0;j<b.tris.length;j++)if(a.box.intersectsBox(b.boxes[j]))range.push(j)
  for(let i=0;i<a.tris.length;i++){
    if(!a.boxes[i].intersectsBox(b.box))continue
    for(const j of range)if(a.boxes[i].intersectsBox(b.boxes[j])&&contact(a.tris[i],b.tris[j]))return true
  }
  return false
}
function triangles(root,include=()=>true){
  const inverse=root.matrixWorld.clone().invert(),tris=[]
  root.traverse(o=>{
    if(!o.isMesh||o.material.transparent||!include(o))return
    const g=o.geometry,p=g.attributes.position,m=inverse.clone().multiply(o.matrixWorld)
    const v=Array.from({length:p.count},(_,i)=>vec().fromBufferAttribute(p,i).applyMatrix4(m).multiplyScalar(1000))
    const at=i=>v[g.index?g.index.getX(i):i]
    for(let i=0;i<(g.index?.count??p.count);i+=3)tris.push(new Triangle(at(i),at(i+1),at(i+2)))
  })
  return tris
}

// El paso mínimo de un aro facetado puede caer entre dos vértices.
function aperture(tris,center){
  const zero=vec(),edge=new Line3(),foot=vec()
  let radius=Infinity
  for(const t of tris){
    const p=points(t).map(v=>v.clone().sub(center).setZ(0))
    const face=new Triangle(...p)
    if(face.getArea()>eps*eps&&face.containsPoint(zero))return 0
    for(let j=0;j<3;j++){
      edge.set(p[j],p[(j+1)%3])
      if(edge.distanceSq()>0)radius=Math.min(radius,edge.closestPointToPoint(zero,true,foot).length())
    }
  }
  return radius
}

// Primero soldar posiciones aunque cambie el material. Después unir las
// islas que se tocan realmente. Un conjunto suelto debe caer como una pieza.
function connected(tris,label){
  const parent=tris.map((_,i)=>i),seen=new Map()
  const find=i=>parent[i]===i?i:parent[i]=find(parent[i])
  for(const [i,t] of tris.entries())for(const p of points(t)){
    const key=p.toArray().map(v=>Math.round(v*1e6)).join(',')
    if(seen.has(key))parent[find(i)]=find(seen.get(key))
    else seen.set(key,i)
  }
  const groups=new Map()
  tris.forEach((t,i)=>{
    const k=find(i)
    if(!groups.has(k))groups.set(k,[])
    groups.get(k).push(t)
  })
  const zones=Array.from(groups.values(),profile)
  for(let i=0;i<zones.length;i++)parent[i]=i
  for(let i=0;i<zones.length;i++)for(let j=0;j<i;j++){
    if(find(i)!==find(j)&&touches(zones[i],zones[j]))parent[find(i)]=find(j)
  }
  assert.equal(new Set(zones.map((_,i)=>find(i))).size,1,label+' · grupos flotantes')
  return zones.length
}

let anchors=0,blocks=0,islands=0,ejections=0,clearance=Infinity
const expected={guard:18,hound:11,drone:12,boss:26}
const modules=new Map()
for(const kind of Object.keys(expected))for(let variant=0;variant<4;variant++){
  const rig=makeActor(kind,variant,2)
  batch.equip(rig,kind)
  assert.equal(rig.fittings.length,expected[kind],kind+' · anclajes')
  rig.root.position.z=-5
  rig.root.rotation.y=variant*Math.PI/2
  rig.update({},1/60,1)
  rig.root.updateMatrixWorld(true)
  for(const {node,group} of rig.fittings){
    const id=node.name.split('/').at(-1),host=node.parent
    if(id!=='brake'&&!modules.has(id)){
      modules.set(id,group)
      islands+=connected(triangles(node),id)
    }
    if(id!=='brake')assert.ok(group===modules.get(id),id+' · lote duplicado')
    const piece=triangles(host,o=>o===node)
    const base=triangles(host,o=>!o.userData.batched&&(o===host||o.parent===host))
    assert.ok(touches(profile(piece),profile(base)),[kind,variant,id,'sin contacto con el portador'].join(' '))
    if(kind==='guard'&&id==='mantlet'){
      const spark=rig.muzzle.position.clone().multiplyScalar(1000)
      assert.ok(bounds(piece.flatMap(points)).max.z<spark.z,'Collar por delante del fogonazo')
      assert.ok(aperture(piece,spark)>(rig.bones.heavy?71:35),'Collar sobre el aro emisor')
    }
    anchors++
  }
  for(const [zone,list] of Object.entries(rig.bones.plates))for(const plate of list){
    let mounted=false
    plate.traverse(o=>{if(o.userData.batched)mounted=true})
    if(!mounted)continue
    connected(triangles(plate),[kind,variant,zone].join(' '))
    blocks++
  }
  if(kind==='hound'){
    // Golpes desde ambos lados. Cada radiador debe salir por su flanco
    // incluso con el lomo girado y el impacto al otro lado del chasis.
    const s={zone:'core',damage:{core:.6},impact:{x:variant%2?-.13:.13}}
    let time=1
    for(const [j,plate] of rig.bones.plates.core.entries()){
      const start=plate.getWorldPosition(vec()),out=plate.getWorldDirection(vec())
      s.serialHit=j+1
      for(let k=0;k<8;k++)rig.update(s,1/60,time+=1/60)
      if(plate.name.endsWith('/radiator')){
        const d=plate.getWorldPosition(vec()).sub(start).dot(out)
        assert.ok(d>.1,'El radiador atraviesa el lomo')
        ejections++
        clearance=Math.min(clearance,d)
      }
    }
  }
  rig.dispose()
}
assert.equal(modules.size,15)
assert.equal(ejections,8)
console.log('Montaje ·',modules.size,'módulos,',islands,'islas,',anchors,'anclajes,',blocks,'bloques de caída. Mínimo avance exterior en 133 ms:',Math.round(clearance*1000),'mm')
