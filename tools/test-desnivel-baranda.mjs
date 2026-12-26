import assert from 'node:assert/strict'
import {Scene,Matrix4,Vector3} from 'three'
import {balustrade,quayStart} from '../src/desnivel/balustrade.js'
import {center,half,elevation,end} from '../src/desnivel/race.mjs'

// Caso de máxima ocupación. Dos laterales sin interrupciones hasta la
// última manzana, incluso en los huecos reservados para muros y bóvedas.
const scene=new Scene(),rail=balustrade(scene,null)
for(let s=quayStart;s<1344;s++)for(const side of [-1,1]){
  const edge=t=>center(t)+side*half(t)
  rail.add(s,edge(s),edge(s+1),elevation(s),elevation(s+1))
}
assert.equal(scene.children.length,4)
const m=new Matrix4(),p=new Vector3()
for(const mesh of scene.children){
  const {position,normal}=mesh.geometry.attributes
  for(let i=0;i<position.count;i++){
    assert.ok(Math.abs(p.fromBufferAttribute(normal,i).length()-1)<1e-5)
    assert.ok(Math.abs(position.getX(i))<.081&&position.getY(i)<1.181)
  }
}
let worst=0
for(let metre=680;metre<=end;metre++)for(const low of [false,true]){
  rail.draw({s:metre+.4},low)
  const first=Math.max(quayStart,metre-26),last=Math.min(1344,metre+(low?114:186))
  const spans=new Set()
  for(const mesh of scene.children){
    assert.ok(mesh.count<=mesh.instanceMatrix.count)
    assert.equal(mesh.visible,mesh.count>0)
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      const s=-m.elements[14],side=Math.sign(m.elements[12]-center(s))
      assert.ok(s>=first&&s<last)
      const key=s*2+(side>0?1:0)
      assert.ok(!spans.has(key))
      spans.add(key)
      for(const d of [0,1]){
        p.set(0,1.116,-d).applyMatrix4(m)
        const dx=p.x-center(s+d)-side*half(s+d)
        const dy=p.y-elevation(s+d)-1.116
        worst=Math.max(worst,Math.hypot(dx,dy))
      }
    }
  }
  assert.equal(spans.size,Math.max(0,last-first)*2)
}
assert.ok(worst<.00001)
console.log('Baranda · 2 calidades, 601 posiciones, error máximo de alineación', (worst*1000).toFixed(4),'mm')
