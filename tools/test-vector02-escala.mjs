// node tools/test-vector02-escala.mjs
// Comprobar los huecos en la arquitectura construida y no sólo la lista de
// piezas. La continuidad de las puertas se prueba en test-vector02-umbrales.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {Box3,Matrix4,Scene,Vector3} from 'three'

const bundle=buildSync({entryPoints:['src/vector02/world.js'],bundle:true,format:'esm',write:false})
const {buildWorld}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const ctx=new Proxy({},{get:()=>()=>ctx})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const matrix=new Matrix4(),bounds=new Box3(),size=new Vector3()
let trials=0,peak=0,boxes=0
for(let slot=0;slot<33;slot++)for(const q of [0,2]){
 const index=slot<30?slot:slot-12,m=Math.floor(index/3),s=index%3,route=slot<30?1:2
 const scene=new Scene(),world=buildWorld(scene,m,s,route,q)
 const name='sector '+index+' · ruta '+route+' · calidad '+q
 const train=m===2||m===3,street=m===4||index===16
 const hall=m===5&&!street||m>=7
 const height=train?(m===2?4.31:5.36):[4.94,0,0,0,5.28,5.24,0,5.41,6.964,6.964][m]
 const x=train?1.53:0,z=street?-19.3:-8.14
 const clear=height+(street?.18:.031)
 const probe=new Box3(new Vector3(x-.03,clear,z-.022),new Vector3(x+.03,clear+.074,z+.022))
 let width=0,top=0,depth=0,rear=0,blocked=0,count=0
 try{
  world.update(3,1/60,1,0,{phase:'fight',wave:0,access:{open:0},transition:0,reduced:q===0})
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
   if(!o.isInstancedMesh||!o.geometry.isBufferGeometry||o.geometry.type!=='BoxGeometry')return
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)
    assert.ok(matrix.elements.every(Number.isFinite),name+' · transformación')
    bounds.copy(o.geometry.boundingBox).applyMatrix4(matrix)
    bounds.getSize(size)
    if(bounds.intersectsBox(probe)&&size.x>1&&size.z>1)blocked++
    // Excluir la silueta urbana, la calzada y el camarín de transición.
    if(bounds.max.z>4||bounds.min.z< -38||bounds.max.y<3&&!(train&&bounds.max.y>1.2))continue
    if(bounds.min.z< -28&&size.y>4)continue
    if(bounds.min.z> -28||m===0)top=Math.max(top,bounds.max.y)
    if(size.y<.53&&bounds.min.z>=-38)width=Math.max(width,size.x)
    if(bounds.max.x> -3&&bounds.min.x<3)depth=Math.max(depth,-bounds.min.z)
    const wing=street?Math.abs(matrix.elements[12])>5&&bounds.min.z< -21:Math.abs(matrix.elements[12])>9&&bounds.min.z< -12
    if(wing&&bounds.max.y>2)rear++
    count++
   }
  })
  if(train||street||hall||m===0)assert.equal(blocked,0,name+' · hueco superior tapado')
  if(hall||street||train)assert.ok(rear>=10,name+' · faltan alas laterales '+rear)
  if(hall)assert.ok(width>=20&&top>=9.5&&depth>=24,name+' · galería '+[width,top,depth])
  if(train)assert.ok(top>=height+.51&&depth>=16,name+' · linterna '+[top,depth])
  if(m===0)assert.ok(top>=9&&depth>=33,name+' · nave del andén '+[top,depth])
  if(m===1||m===6)assert.ok(width>=60&&top>=12&&depth>=22,name+' · puente '+[width,top,depth])
  if(street)assert.ok(top>=8.4&&depth>=22,name+' · patio '+[top,depth])
  trials++;boxes+=count;peak=Math.max(peak,count)
 }finally{world.dispose()}
 assert.equal(scene.children.length,0,name+' · liberación')
}
console.log('Escala · 33 escenarios, dos calidades', {trials,boxes,peak})
