import assert from 'node:assert/strict'
import {PlaneGeometry} from 'three-tenis'
import {createNet} from '../src/tenis-red.js'

function surface(rows){
  const g=new PlaneGeometry(12.8,.9,128,rows).translate(0,.45,0)
  g.userData.base=g.attributes.position.array.slice()
  return g
}
const mesh=surface(8),tape=surface(2),cable=surface(1),strap={position:{},rotation:{}}
const net=createNet({mesh,tape,cable,strap,height:()=>.971})
for(const fps of [30,60,90,144]){
  for(const side of [-1,1]){
    net.punch(1.5,.45,side*4)
    let peak=0
    for(let frame=0;frame<fps*2;frame++){
      net.tick(1/fps)
      const deflection=net.sample(1.5,.45)
      if(!frame){
        assert.ok(side*deflection>0)
        assert.ok(Math.abs(deflection)>Math.abs(net.sample(1.5,.92)))
      }
      peak=Math.max(peak,Math.abs(deflection))
      assert.ok(Math.abs(net.sample(1.5,0))<.001)
      assert.ok(Math.abs(net.sample(-6.4,.45))<.001)
      assert.ok(Number.isFinite(strap.position.z))
    }
    assert.ok(peak>.038&&peak<.19,JSON.stringify({fps,side,peak}))
    assert.deepEqual(mesh.attributes.position.array,mesh.userData.base)
    assert.equal(net.sample(1.5,.45),0)
  }
}
console.log('Red estable a 30, 60, 90 y 144 Hz desde ambos lados')
