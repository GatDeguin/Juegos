// Standalone checks for the lock. No canvas, camera, or real-time timer.
import assert from 'node:assert/strict'
import {findChest,workLock,leverInput,approach,release} from '../src/nacar/lock.js'
import {advance,newDive,rangeX,rangeY,resultFor} from '../src/nacar/game.js'

for(const hz of [10,30,60,144]){
  for(const mode of ['face','keys','pad','stick']){
    const pad={active:false,y:0,fast:false}
    const c=findChest(),input=leverInput(),sounds=[]
    let face=null
    function step(seconds){
      for(let i=0;i<Math.ceil(hz*seconds);i++){
        const {tap,force}=input.sample(c,face,pad)
        const before=c.phase
        workLock(c,1/hz,force,tap,s=>sounds.push(s))
        if(before!==c.phase){input.reset();input.sample(c,face,pad)}
      }
    }
    function action(v){
      if(mode==='face')face=v*.78
      if(mode==='pad')pad.fast=!!v
      if(mode==='stick'){pad.active=true;pad.y=v*.91}
      if(mode==='keys'&&v)input.key(v<0?'KeyS':'KeyW',c)
    }
    action(-1)
    step(approach+1)
    assert.equal(c.phase,'pry')
    assert.equal(c.strokes,0)
    for(let i=1;i<=3;i++){
      action(0);step(.36)
      if(mode!=='pad'){action(1);step(.46)}
      assert.equal(c.strokes,i-1)
      action(0);step(.33)
      action(-1);step(.89)
      assert.equal(c.strokes,i)
    }
    action(0);step(release+.2)
    assert.equal(c.phase,'lift')
    if(mode!=='pad'){
      action(-1);step(.77)
      assert.equal(c.phase,'lift')
      action(0);step(.28)
    }
    action(1);step(2.72)
    assert.equal(c.phase,'treasure')
    step(7)
    assert.equal(c.phase,'done')
    assert.deepEqual(sounds,['wedge','strain','give','strain','give','strain','snap','creak','hinges','won'])
  }
}
const c=findChest(),input=leverInput()
const key=()=>input.key('Space',c)
const step=(n)=>{
  for(let i=0;i<n;i++){
    const {tap,force}=input.sample(c,null,{})
    workLock(c,.02,force,tap,()=>{})
  }
}
step(202)
for(let i=0;i<6;i++)key()
step(300)
assert.equal(c.strokes,3)
assert.equal(c.phase,'lift')
key();step(150)
assert.equal(c.phase,'treasure')
key();step(5)
assert.equal(c.phase,'done')

// The final challenge never changes a saved swim score or consumes oxygen.
for(const route of ['classic','calm','current']){
  const g=newDive(route)
  for(let i=0;i<1200&&!g.result;i++){
    const p=g.objects.find(o=>o.kind==='pearl'&&!o.done)
    advance(g,.1,{x:p.x/rangeX,y:p.y/rangeY,fast:true},()=>{})
  }
  const entry=resultFor(g,'Buzo')
  assert.ok(entry.won)
  g.chest=findChest()
  for(let i=0;i<450;i++){
    workLock(g.chest,.1,0,0,()=>{})
    advance(g,.1,{x:1,y:1,fast:true},()=>{throw Error('El trayecto ya terminó')})
  }
  assert.equal(g.chest.phase,'pry')
  assert.deepEqual(resultFor(g,'Buzo'),entry)
}
console.log('OK · 16 combinaciones de controles y frecuencia, pulsaciones rápidas, tres rutas y oxígeno congelado')
