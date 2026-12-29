import assert from 'node:assert/strict'
import * as T from 'three'
import {impactSpray} from '../src/impact-spray.js'
import {ringWorld} from '../src/vision/ring.mjs'

// Presentation only. The renderer stub records crop requests without
// reading a framebuffer or opening a browser, camera or microphone.
const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,16/9,.01,100)
camera.position.set(-.8,1.86,1.62)
camera.lookAt(0,1.8,.35)
camera.updateMatrixWorld()
scene.add(new T.DirectionalLight(),new T.DirectionalLight())
const spray=impactSpray(scene),mesh=scene.children.at(-1)
const {geometry:g,material:m}=mesh
const {spawn,launch,traits}=g.attributes
const u=m.uniforms,copies=[]
let width=1920,height=1080,freed=0
const renderer={
  getDrawingBufferSize:q=>q.set(width,height),
  getRenderTarget:()=>null,
  copyFramebufferToTexture(t,p){
    const {width:w,height:h}=t.image
    assert.ok(w<=640&&h<=480&&Number.isInteger(p.x)&&Number.isInteger(p.y))
    assert.ok(p.x>=0&&p.y>=0&&p.x+w<=width&&p.y+h<=height)
    copies.push([w,h])
  }
}
function draw(h,t,q,slow){
  spray(h,t,q,slow)
  if(mesh.visible)mesh.onBeforeRender(renderer,scene,camera)
  return mesh.visible?g.instanceCount:0
}
const hit=Object.freeze({
  high:true,point:[.094,1.55,.674],offset:[.051,-.096,-.09],
  frame:600,side:1,force:1.325,square:.94,impulse:18.55,
  direction:[-.16,.81,.63],contact:'clean',normalSpeed:6.486,tangentSpeed:2.354,cinema:.939
})
const snapshot=()=>[spawn,launch,traits].map(a=>a.array.slice(0,4*g.instanceCount))
const tape=JSON.stringify(hit)
const n=draw(hit,2,2,false)
assert.equal(n,240)
const saved=snapshot()
assert.equal(copies.length,0)
assert.equal(draw(hit,-.1,2,true),0)
assert.equal(draw(hit,2,2,true),n)
assert.deepEqual(snapshot(),saved)
assert.deepEqual(copies,[[640,480]])
u.behind.value.addEventListener('dispose',()=>freed++)
assert.equal(draw(hit,2,1,true),136)
assert.equal(freed,1)
assert.equal(u.behind.value,null)
assert.equal(draw(hit,2,0,true),42)
assert.equal(copies.length,1)
width=314;height=432
draw(hit,3,2,true)
assert.deepEqual(copies.at(-1),[314,432])
draw(null,0,2,false)
assert.equal(u.behind.value,null)
assert.equal(draw(hit,28,2,false),0)
assert.equal(draw({...hit,blocked:true},2,2,false),0)
assert.equal(draw({...hit,force:0},2,2,false),0)

let count=0
for(const body of [true,false])for(const side of [-1,1])for(const quality of [0,1,2]){
  let previous=-1
  for(const force of [.17,.62,.91,1.28,1.65]){
    const h={...hit,side,high:!body,force,impulse:force*14,normalSpeed:4.6*force,
      cinema:body?0:Math.max(0,force-.7),normal:[side*.24,0,-.97]}
    const total=draw(h,1,quality,false)
    assert.ok(total>previous&&total<=240)
    previous=total
    const origin=new T.Vector3(...ringWorld(h.point))
    let early=0
    for(let j=0;j<total;j++){
      const p=new T.Vector3().fromBufferAttribute(spawn,j)
      const v=new T.Vector3().fromBufferAttribute(launch,j)
      const drag=traits.getY(j),life=launch.getW(j)
      const radius=spawn.getW(j)
      assert.ok(p.distanceTo(origin)<.43&&v.length()<15&&drag>0&&Number.isFinite(drag))
      assert.ok(life>0&&traits.getX(j)+life<28/60)
      if(traits.getW(j)<=0)assert.ok(radius>=.00033&&radius<.00243)
      if(traits.getX(j)<.004)early++
      const dt=.068,travel=-Math.expm1(-drag*dt)/drag
      const descent=9.81*(dt-travel)/drag
      assert.ok(descent>0&&descent<.5*9.81*dt*dt)
      count++
    }
    assert.ok(early>=Math.floor(total*3/7))
    assert.equal(draw(h,1,quality,true),total)
    assert.equal(u.age.value,1/60)
  }
}
const light=draw({...hit,contact:'glance'},1,2,false)
assert.ok(light<n*.33&&light>0)
draw(hit,2,2,true)
assert.deepEqual(snapshot(),saved)
assert.equal(JSON.stringify(hit),tape)
console.log('Rocío ·',count,'trayectorias · 60 impactos · 3 calidades · recorte y liberación OK')
