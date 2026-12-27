import * as T from 'three'
import indices from './tiro-indices.js'

// Las versiones de distancia solo indican qué triángulos usar. Compactar una
// vez los vértices retenidos permite compartir la malla entre todos los que
// llevan la misma contextura sin duplicar el atlas de gestos de alta densidad.
function compact(source, record, tier){
 if(record.vertices!==source.attributes.position.count||record.original!==source.index.count)
  throw Error('Cambió la topología. Regenerá con node tools/tiro-niveles.mjs')
 const {counts,data}=record.levels[tier]
 const ids=new Uint16Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer)
 const old=[],map=new Int32Array(record.vertices).fill(-1)
 for(let j=0;j<ids.length;j++){
  const index=ids[j]
  if(map[index]<0){map[index]=old.length;old.push(index)}
  ids[j]=map[index]
 }
 function remap(attr){
  const {itemSize:n,array}=attr
  const a=new array.constructor(old.length*n)
  for(let j=0;j<old.length;j++){
   const start=old[j]*n
   for(let k=0;k<n;k++)a[j*n+k]=array[start+k]
  }
  const subset=new T.BufferAttribute(a,n,attr.normalized)
  subset.name=attr.name
  return subset
 }
 const mesh=new T.BufferGeometry()
 mesh.setIndex(new T.BufferAttribute(ids,1))
 let offset=0
 source.groups.forEach((group,i)=>{
  mesh.addGroup(offset,counts[i],group.materialIndex)
  offset+=counts[i]
 })
 for(const [name,attr] of Object.entries(source.attributes))mesh.setAttribute(name,remap(attr))
 mesh.morphTargetsRelative=source.morphTargetsRelative
 for(const [name,arr] of Object.entries(source.morphAttributes))mesh.morphAttributes[name]=arr.map(remap)
 return mesh
}

export function playerDetail(squad,rigs,renderer){
 const cache=new Map()
 for(const {variant,body,upper,head} of Object.values(squad)){
  for(const [kind,source] of Object.entries({body,upper,head})){
   const data=indices[variant][kind]
   cache.set(source,[source,compact(source,data,0),compact(source,data,1)])
  }
 }
 const actors=rigs.map(rig=>({
  rig,level:-1,
  pieces:[rig.mesh,rig.upper,rig.portrait].map(mesh=>({mesh,full:null,bounds:new T.Sphere()}))
 }))
 // Una silueta de profundidad por parte del cuerpo. Los doce materiales
 // de la indumentaria solo se necesitan para la pasada de color. Los cuatro
 // focos siguen actualizando sus mapas de 2048 en cada cuadro de calidad alta.
 const matte=new T.MeshBasicMaterial({side:T.DoubleSide})
 const dir=new T.Vector3()
 let drawing=false
 function depth(shadow){
  for(const actor of actors)for(const p of actor.pieces)if(p.full){
   p.mesh.material=matte
   // El texel de un foco mide entre 26 y 46 mm. Para la oclusión en
   // la pantalla, en cambio, se respeta la silueta exacta del color.
   if(shadow)p.mesh.geometry=cache.get(p.full)[2]
  }
 }
 function color(){
  for(const actor of actors)for(const p of actor.pieces)if(p.full){
   p.mesh.material=p.kit
   p.mesh.geometry=p.view
  }
 }
 // En r160 la lista de color ya está armada cuando se dibuja el mapa.
 // Acotar los cambios a esta pasada conserva matrices, capas y materiales
 // de la escena, y deja intactos el modo foto y las sondas de iluminación.
 const shadows=renderer.shadowMap,render=shadows.render
 shadows.render=function(lights,scene,camera){
  if(!drawing||!shadows.needsUpdate||!lights.length)return render.call(this,lights,scene,camera)
  depth(true)
  try{return render.call(this,lights,scene,camera)}finally{color()}
 }
 return {
  normals(pass){
   const draw=pass.renderOverride
   pass.renderOverride=function(...args){
    if(!drawing)return draw.apply(this,args)
    depth(false)
    try{return draw.apply(this,args)}finally{color()}
   }
  },
  begin(camera,height){
   drawing=true
   camera.getWorldDirection(dir)
   const focal=.5*height*camera.projectionMatrix.elements[5]
   for(const actor of actors){
    const {rig,pieces}=actor
    if(!rig.g.visible)continue
    const {pel,chest,head}=rig.J
    const depth=dir.dot(pel)-dir.dot(camera.position)
    const pixels=1.82*focal/Math.max(depth,.01)
    // Histéresis para no alternar niveles con cada paso del jugador.
    const level=pixels>(actor.level===0?425:465)?0:pixels>(actor.level===1?175:195)?1:2
    actor.level=level
    for(let i=0;i<pieces.length;i++){
     const p=pieces[i],mesh=p.mesh
     p.full=mesh.geometry
     p.kit=mesh.material
     p.view=mesh.geometry=cache.get(p.full)[level]
     p.box=mesh.boundingSphere
     p.frustum=mesh.frustumCulled
     p.bounds.center.copy(i===2?head:i===1?chest:pel)
     p.bounds.radius=i===2?.4:i===1?.93:1.78
     mesh.boundingSphere=p.bounds
     mesh.frustumCulled=true
    }
   }
  },
  end(){
   drawing=false
   // El editor, las tomas ópticas y los cálculos de apoyo siguen leyendo
   // las mallas originales, aunque cambien de equipación entre remates.
   for(const actor of actors)for(const p of actor.pieces)if(p.full){
    p.mesh.geometry=p.full
    p.mesh.material=p.kit
    p.mesh.boundingSphere=p.box
    p.mesh.frustumCulled=p.frustum
    p.full=null
   }
  }
 }
}
