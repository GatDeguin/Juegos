import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {barriers} from '../src/desnivel/fracture.js'
import {blocks,center,elevation} from '../src/desnivel/race.mjs'

// Comprobar las mallas que ve el corredor, incluida la transición entre
// la lámina entera y el primer fotograma de los fragmentos en la repetición.
const scene=new Scene(),draw=barriers(scene)
const obstacles=blocks.filter(([s])=>s!==527)
assert.equal(scene.children.length,obstacles.length)
scene.updateMatrixWorld()
function close(a,b){assert.ok(Math.abs(a-b)<.00001,a+' ≠ '+b)}
for(const [i,[s,x,half,h]] of obstacles.entries()){
  const panel=scene.children[i], [guard,face]=panel.children
  draw({s:s-4})
  assert.ok(panel.visible && face.visible)
  guard.geometry.computeBoundingBox()
  const bounds=guard.geometry.boundingBox.clone().applyMatrix4(guard.matrixWorld)
  const mid=center(s)+x
  close(bounds.min.x,mid-half)
  close(bounds.max.x,mid+half)
  assert.ok(Math.abs(bounds.max.y-elevation(s)-h)<.001)
  const feet=[Infinity,Infinity,Infinity],v=new Vector3()
  const pos=guard.geometry.attributes.position
  for(let j=0;j<pos.count;j++){
    v.fromBufferAttribute(pos,j).applyMatrix4(guard.matrixWorld)
    const k=Math.round((v.x-mid)/half)+1
    feet[k]=Math.min(feet[k],v.y-elevation(-v.z))
  }
  assert.ok(feet.every(y=>y>=-.007 && y<=0),s+' m · bases '+feet)
  const {width,height}=face.geometry.parameters
  const u=face.geometry.attributes.uv
  assert.equal(u.getX(0),x>0?1:0)
  assert.equal(u.getX(1),1-u.getX(0))
  for(const shift of [-half+.08,0,half-.08]){
    const crash={s:s-.8,x:x+shift+center(s)-center(s-.8),v:16,t:2,fall:{kind:'block',at:2}}
    draw(crash)
    assert.ok(guard.visible && !face.visible)
    const {position:p,uv}=panel.children.at(-1).geometry.attributes
    const initial=p.array.slice()
    for(let j=0;j<p.count;j++){
      close(p.getX(j),face.position.x+width*((x>0?1-uv.getX(j):uv.getX(j))-.5))
      close(p.getY(j),face.position.y+height*(uv.getY(j)-.5))
      close(p.getZ(j),face.position.z)
    }
    draw({...crash,t:2.24})
    assert.ok(p.array.every(Number.isFinite))
    assert.notDeepEqual(p.array,initial)
    draw(crash)
    assert.deepEqual(p.array,initial)
    draw({s})
    assert.equal(panel.children.length,2)
    assert.ok(face.visible)
  }
}
console.log(obstacles.length,'barricadas · dimensiones, tres apoyos, orientación, rotura y rebobinado OK')
