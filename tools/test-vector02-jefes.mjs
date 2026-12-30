import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {Scene,Vector3} from 'three'
import {Mission} from '../src/vector02/mission.js'
import {checkpoint} from '../src/vector02/case.js'

const source=buildSync({bundle:true,format:'esm',write:false,stdin:{
  resolveDir:'src/vector02',contents:"export {makeActor} from './actors.js'; export {sensorBatch} from './plates.js'"
}})
const {makeActor,sensorBatch}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
let samples=0,contacts=0,steps=0,drift=0,reach=0
const ids=['loader','hive','quench']
for(const [type,index] of [10,22,29].entries()){
  const game=new Mission(checkpoint(index,1))
  while(!game.units.some(u=>u.kind==='boss')){
    assert.ok(game.wave<game.sector.waves.length-1,'Falta el jefe de '+index)
    game.spawn()
  }
  const u=game.units.find(u=>u.kind==='boss')
  assert.equal(u.variant,type)
  for(const hz of [30,60,120]){
    const quality=hz===30?0:hz===60?1:2
    const rig=makeActor('boss',type,quality)
    const {root,bones,muzzle}=rig
    sensorBatch(new Scene(),quality).equip(rig,'boss')
    const {stations,limbs,tools}=bones
    assert.equal(stations.length,2)
    for(const {shell,lift} of stations){
      assert.equal(shell.name,'VZ02/'+ids[type])
      assert.ok(lift.parent===bones.body&&shell.parent===lift)
    }
    const pivot=stations[0].lift.rotation.z
    const last=limbs.map(()=>new Vector3()),planted=[false,false,false,false]
    let peak=0,excursion=0,t=0
    const dt=1/hz,actor={damage:{}}
    for(let i=0;i<=hz*5;i++){
      t=i*dt
      root.position.set(.67*Math.sin(1.6*t),0,-13+Math.min(4,3.45*t))
      root.rotation.y=Math.atan2(-root.position.x,-root.position.z)
      actor.warn=t<2?Math.max(0,t-1):0
      actor.flash=Math.max(0,1-Math.abs(t-2)*7)
      if(t<2)actor.flash=0
      rig.update(actor,dt,1+t)
      root.updateMatrixWorld(true)
      samples++
      let supports=0
      for(const [j,{thigh,shin,foot,phase}] of limbs.entries()){
        const point=foot.getWorldPosition(new Vector3())
        reach=Math.max(reach,thigh.scale.y,shin.scale.y)
        assert.ok(point.y>=.15499&&point.y<.324)
        if(phase===1){
          if(planted[j]){
            drift=Math.max(drift,last[j].distanceTo(point))
            contacts++
          }else if(i)steps++
          supports++
        }
        planted[j]=phase===1;last[j].copy(point)
      }
      assert.ok(supports>=2,'Máquina sin apoyos diagonales')
      peak=Math.max(peak,.99-muzzle.position.z)
      excursion=Math.max(excursion,Math.abs(stations[0].lift.rotation.z-pivot))
      for(const {muzzle,breech} of tools){
        assert.ok(Math.abs(muzzle.position.z-breech.position.z-.99)<1e-6)
      }
    }
    assert.ok(peak>.05&&peak<.105&&Math.abs(.99-muzzle.position.z)<1e-5,'Retroceso y retorno')
    assert.ok(excursion>.06,'El mecanismo no responde al aviso')
    const side=rig.muzzle===rig.muzzles[0]?0:1
    actor.zone=side?'armR':'armL';actor.damage[actor.zone]=1;actor.serialHit=1
    rig.update(actor,dt,7)
    assert.ok(rig.muzzle!==muzzle&&!tools[side].tool.visible)
    assert.equal(stations[side].shell.material.userData.light.value.r,0)
    assert.ok(!tools[side].breech.geometry.attributes.beacon.array.some(Boolean))
    actor.flash=1
    rig.update(actor,dt,7+dt)
    assert.ok(rig.muzzle.position.z<.99,'El brazo sobreviviente no responde')
    actor.fall=.1
    rig.update(actor,dt,7+2*dt)
    assert.ok(stations.every(a=>a.shell.material.userData.light.value.r===0))
    rig.dispose()
  }
}
assert.ok(drift<1e-5&&steps>60,'Arrastre de pies')
assert.ok(reach<1.12,'Cilindro fuera de carrera '+reach)
console.log({samples,contacts,steps,drift,reach})
