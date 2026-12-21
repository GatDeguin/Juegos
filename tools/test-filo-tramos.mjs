// Isolate CPU geometry work from drawing and browser scheduling.
import * as T from 'three'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {strict as assert} from 'node:assert'
const root=resolve(process.argv[2]||'src/filo')
const mod=f=>import(pathToFileURL(resolve(root,f+'.js')).href)
const {makeLandscape}=await mod('trail'),{course}=await mod('mountain')
globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
const tex=Object.fromEntries(['lenga','meta','rama'].map(k=>[k,new T.Texture()]))
const m=Object.fromEntries(['snow','rock','ice','bark'].map(k=>[k,new T.MeshStandardMaterial()]))
const scene=new T.Scene()
const l=makeLandscape(scene,m,tex)
for(const route of [2,3,1,0]){
 const c=course(route)
 const update=d=>l.update(c,{d,t:d/22,v:22},false)
 update(0)
 let support=0
 function assertVisible(d){
  const groups=scene.children.filter(x=>x.isGroup&&x.visible&&x.children.some(y=>y.material===m.snow))
  const pos=Math.floor(d/40)*40
  for(let k=pos-40;k<=Math.min(c.length+40,pos+200);k+=40){
   assert.ok(groups.some(g=>Math.abs(g.children.find(y=>y.material===m.snow).geometry.attributes.position.getZ(0)+k)<.01),c.name+' · falta sector '+k+' en '+d)
   support++
  }
 }
 const steps=[],bounds=[]
 for(let n=1;n<2100;n++){
  const d=n/3,t=performance.now()
  update(d)
  const cost=performance.now()-t
  steps.push(cost)
  if(n%120===0){bounds.push(cost);assertVisible(d)}
 }
 for(const d of [c.length-10,45,c.length*.5,4]){update(d);assertVisible(d)}
 const pct=(arr,x)=>+arr.sort((a,b)=>a-b)[Math.floor((arr.length-1)*x)].toFixed(3)
 console.log(JSON.stringify({name:c.name,support,boundary:pct(bounds,.5),p95boundary:pct(bounds,.95),max:pct(steps,1)}))
 l.clear()
}

// The spectator mesh is shared between courses and is absent on builds before RSI 02.
if(l.spectators){
 const fans=l.spectators,mat=new T.Matrix4(),p=new T.Vector3()
 for(let id=0;id<6;id++){
  const c=course(id)
  for(const eco of [false,true,false]){
   l.update(c,{d:c.length-8,t:38},eco)
   assert.ok(fans.visible)
   assert.equal(fans.count,eco?72:144)
   for(let i=0;i<fans.count;i++){
    fans.getMatrixAt(i,mat);p.setFromMatrixPosition(mat)
    const d=-p.z,margin=Math.abs(p.x-c.center(d))-c.half(d)
    assert.ok(margin>.77,c.name+' · público dentro de pista')
    assert.ok(Math.abs(d-c.length)<18)
   }
  }
  l.update(c,{d:0,t:0},false)
  assert.ok(!fans.visible)
  l.clear()
 }
 console.error('OK Tribunas en las seis pistas, cambios de calidad y retorno a la salida')
}
