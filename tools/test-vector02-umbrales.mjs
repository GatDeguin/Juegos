// node tools/test-vector02-umbrales.mjs
// Construir la misma arquitectura y mover sus hojas sin crear un WebGLRenderer.
// Se mide la malla opaca del escenario, no el cartel lógico ni los personajes.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {Box3,Matrix4,Scene,Triangle,Vector3} from 'three'
import {portal} from '../src/vector02/portal.js'

const bundle=buildSync({entryPoints:['src/vector02/world.js'],bundle:true,format:'esm',write:false})
const {buildWorld}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
// Sólo interesa el plano físico de cada letrero, no sus glifos.
const ctx=new Proxy({},{get:()=>()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}

// Descartar primero por volumen de cada instancia. En una puerta hueca
// una caja envolvente por sí sola daría un falso positivo de obstrucción.
function blockers(scene,volume){
 const matrix=new Matrix4(),box=new Box3(),tri=new Triangle()
 const verts=[tri.a,tri.b,tri.c],hits=[]
 scene.traverseVisible(node=>{
  if(!node.isMesh||node.material.transparent||!node.material.visible)return
  const geo=node.geometry,pos=geo.attributes.position,idx=geo.index
  if(!geo.boundingBox)geo.computeBoundingBox()
  for(let i=0;i<(node.isInstancedMesh?node.count:1);i++){
   if(node.isInstancedMesh){
    node.getMatrixAt(i,matrix)
    matrix.premultiply(node.matrixWorld)
   }else matrix.copy(node.matrixWorld)
   box.copy(geo.boundingBox).applyMatrix4(matrix)
   if(!volume.intersectsBox(box))continue
   for(let j=0;j<(idx?idx.count:pos.count);j+=3){
    for(let k=0;k<3;k++)verts[k].fromBufferAttribute(pos,idx?idx.getX(j+k):j+k).applyMatrix4(matrix)
    if(!volume.intersectsTriangle(tri))continue
    hits.push([node.name||geo.type,i,tri.getMidpoint(new Vector3()).toArray().map(v=>+v.toFixed(3))])
    break
   }
  }
 })
 return hits
}

let free=0,closed=0,initiallyOpen=0,heavy=0
for(let slot=0;slot<33;slot++){
 const index=slot<30?slot:slot-12,m=Math.floor(index/3),s=index%3,route=slot<30?1:2
 const {x,z,w}=portal(m,s,route===2)
 // La luz incluye seis metros a espaldas del umbral y el primer paso hacia
 // Vector. Excluir perfiles de piso y jambas. Ícaro aloja al Centinela.
 const r=m===9?2.1:m===8?1.75:Math.min(1.07,w*.5-.29),height=m===9?4:2.5
 const corridor=new Box3(new Vector3(x-r,.071,z-6),new Vector3(x+r,height,z+1.3))
 const scene=new Scene(),world=buildWorld(scene,m,s,route,0)
 const name='sector '+index+' · ruta '+route
 try{
  for(const open of [0,1,0]){
   world.update(3,1/60,1,0,{phase:'fight',wave:0,access:{open},transition:0})
   scene.updateMatrixWorld(true)
   // Sólo Desacople y Cerco tienen paso libre durante la primera oleada.
   if(open||index===11||index===16){
    const hits=blockers(scene,corridor)
    assert.deepEqual(hits,[],name+' · paso obstruido con apertura '+open)
    if(open){free++;if(m===9)heavy++}
    else initiallyOpen++
   }else{
    // Comprobar la hoja en el mismo umbral antes y después de abrir.
    // El cierre debe tapar el centro y ambos flancos a dos alturas.
    for(const offset of [-.72,0,.72])for(const y of [.54,1.48]){
     const px=x+offset*r
     const strip=new Box3(new Vector3(px-.01,y-.01,z-1.5),new Vector3(px+.01,y+.01,z+.61))
     assert.ok(blockers(scene,strip).length,name+' · hueco en cierre a '+[px,y,z])
    }
    closed++
   }
  }
 }finally{world.dispose()}
}
assert.deepEqual([free,closed,initiallyOpen,heavy],[33,62,4,3])
console.log('Umbrales · 33 pasos abiertos, 31 cierres antes y después, 2 pasos abiertos de inicio y 3 gálibos de 4,2 × 4 m')
