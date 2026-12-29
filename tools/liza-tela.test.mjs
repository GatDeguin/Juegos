import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PlaneGeometry} from 'three-liza'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../src/liza/src/pabellon.js',import.meta.url),'utf8')
const actualizar=runInNewContext(source+'\nnormalesDeTela')
for(const [nombre,columnas,fijas,libres] of [['bandera',18,0,6],['dosel',180,16,7]]){
 test(nombre+' conserva las normales de Three.js incluso en la costura',()=>{
  const g=new PlaneGeometry(2,1,columnas,fijas+libres)
  const w=columnas+1,position=g.attributes.position
  for(let i=0;i<position.count;i++)position.setZ(i,.12*Math.sin(i*.07))
  g.computeVertexNormals()
  const ref=g.clone()
  for(let k=0;k<24;k++){
   for(let i=(fijas+1)*w;i<position.count;i++){
    position.setZ(i,.08*Math.sin(i*.3+k*.82))
   }
   ref.attributes.position.array.set(position.array)
   ref.computeVertexNormals()
   actualizar(g,w,fijas)
   assert.deepEqual(g.attributes.normal.array,ref.attributes.normal.array)
   if(fijas){
    assert.deepEqual(g.attributes.normal.updateRanges,[{start:fijas*w*3,count:(libres+1)*w*3}])
    assert.deepEqual(g.attributes.position.updateRanges,[{start:(fijas+1)*w*3,count:libres*w*3}])
   }
  }
 })
}
