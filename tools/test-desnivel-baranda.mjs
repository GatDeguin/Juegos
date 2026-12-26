import assert from 'node:assert/strict'
import {Scene,Matrix4,Vector3} from 'three'
import {balustrade,quayStart} from '../src/desnivel/balustrade.js'
import {center,half,elevation,end} from '../src/desnivel/race.mjs'

// Caso de máxima ocupación. Dos laterales sin interrupciones hasta la
// última manzana, incluso en los huecos reservados para muros y bóvedas.
const scene=new Scene(),quay=balustrade(scene,null)
const street=balustrade(scene,null,undefined,{street:true})
for(let s=-48;s<1344;s++)for(const side of [-1,1]){
  const rail=s<quayStart?street:quay
  const edge=t=>center(t)+side*half(t)
  rail.add(s,edge(s),edge(s+1),elevation(s),elevation(s+1))
}
assert.equal(scene.children.length,9)
const m=new Matrix4(),p=new Vector3()
for(const mesh of scene.children){
  const {position,normal}=mesh.geometry.attributes
  const urban=mesh.material.defines.STREET_RAIL===1
  let bottom=Infinity
  const joints=new Set()
  for(let i=0;i<position.count;i++){
    assert.ok(Math.abs(p.fromBufferAttribute(normal,i).length()-1)<1e-5)
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    assert.ok(Math.abs(x)<.081&&y<(urban?1.188:1.181))
    bottom=Math.min(bottom,y)
    if(Math.abs(x)<1e-6&&Math.abs(y-1.116)<1e-6)joints.add(z)
  }
  // El aro de bronce también toca esta cota entre las dos juntas.
  assert.ok(joints.has(0)&&joints.has(-1))
  if(urban)assert.ok(bottom<=0,'El pie debe llegar al tablero de madera')
}
let worst=0
for(let metre=0;metre<=end;metre++)for(const low of [false,true]){
  for(const rail of [street,quay])rail.draw({s:metre+.4},low)
  const first=metre-26,last=Math.min(1344,metre+(low?114:186))
  const spans=new Set()
  for(const mesh of scene.children){
    assert.ok(mesh.count<=mesh.instanceMatrix.count)
    assert.equal(mesh.visible,mesh.count>0)
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      const s=-m.elements[14],side=Math.sign(m.elements[12]-center(s))
      assert.ok(s>=first&&s<last)
      assert.equal(s<quayStart,mesh.material.defines.STREET_RAIL===1)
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
console.log('Baranda · 2 calidades,',end+1,'posiciones, error máximo de alineación', (worst*1000).toFixed(4),'mm')
