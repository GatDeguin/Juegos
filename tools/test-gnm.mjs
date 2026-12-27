import assert from 'node:assert/strict'
import {BufferGeometry,Float32BufferAttribute,SkinnedMesh} from 'three'
import {gnmRetarget} from '../src/gnm/gestos.js'
import {gnmField,gnmScale} from '../src/gnm/campo.js'

assert.equal(atob(gnmField).length,53*65*5*3)
assert.ok(gnmScale.length===5&&gnmScale.every(x=>x>0&&x<.001))
const points=[
  [.031,.005,.012],[0,-.098,.015],[.031,.025,0],
  [.024,-.07,.027],[.038,-.031,.022],[0,-.07,-.09],
  [0,-.2,.01],[.14,-.02,.015],[0,-.098,.015]
]
const mix=['blink','breath','focus','strain','smile'].map(k=>[k,1])
const attr=a=>new Float32BufferAttribute(a,3)
function transfer(options={}){
  const geo=new BufferGeometry()
  const {zUp,forward=1}=options
  const positions=points.flatMap(([x,y,z])=>zUp?[x,-z,y]:[x,y,z*forward])
  geo.setAttribute('position',attr(positions))
  const neutral=geo.attributes.position.array.slice()
  const apply=()=>gnmRetarget(geo,[0,0,0],[1,1],mix,{...options,skin:i=>i!==8})
  apply()
  const out=geo.morphAttributes.position.map(a=>a.array.slice())
  const mesh=new SkinnedMesh(geo)
  assert.deepEqual(mesh.morphTargetInfluences,[0,0,0,0,0])
  apply()
  assert.deepEqual(geo.attributes.position.array,neutral)
  assert.deepEqual(geo.morphAttributes.position.map(a=>a.array),out)
  for(const delta of out){
    assert.ok(delta.every(x=>Number.isFinite(x)&&Math.abs(x)<.02))
    assert.ok(delta.slice(15).every(x=>x===0))
  }
  return out
}
const base=transfer(),up=transfer({zUp:true}),reverse=transfer({forward:-1})
assert.ok(base[0][1]<-.003&&base[1][4]<-.01&&base[2][7]<-.002)
assert.ok(base[3][13]>.003&&base[4][10]>.003)
for(const [k,data] of base.entries()){
  for(let i=0;i<data.length;i+=3){
    const [x,y,z]=data.slice(i,i+3)
    assert.ok(up[k][i]===x&&up[k][i+1]===-z&&up[k][i+2]===y)
    assert.ok(reverse[k][i]===x&&reverse[k][i+1]===y&&reverse[k][i+2]===-z)
  }
}
const old=new BufferGeometry()
old.setAttribute('position',attr(points[1]))
old.morphTargetsRelative=true
old.morphAttributes.position=[attr([0,.006,0])]
gnmRetarget(old,[0,0,0],[1,1],[['breath',.5,.5]])
assert.ok(Math.abs(old.morphAttributes.position[0].getY(0)-(.003+.5*base[1][4]))<1e-6)
console.log('GNM OK · cinco gestos, mezcla, tres orientaciones, máscara, pose neutra y reutilización')
