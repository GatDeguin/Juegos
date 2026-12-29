import assert from 'node:assert/strict'

// El mismo adaptador de Pose recibe posiciones métricas de hombro, codo,
// muñeca y nudillos. La proyección pinhole también ejercita el paso y el fondo.
export function checkMotion(){
  const T=window.__THREE
  const vec=(...args)=>new T.Vector3(...args)
  const assert=(condition,why)=>{if(!condition)throw Error(why)}
  const axis=(x,y,z,angle)=>new T.Quaternion().setFromAxisAngle(vec(x,y,z).normalize(),angle)
  const unmirror=p=>({x:-p.x,y:-p.y,z:p.z})
  const player=window.__player,blade=window.__bl[0],mouse=window.__mouse
  const step=(controller,n=35)=>{
    window.__G.ai.cool=100
    window.__opp.root.z=-4
    window.__stepFoil(controller,n)
    const button=vec(0,.007,0).applyQuaternion(blade.button.quaternion).add(blade.button.position)
    assert(button.distanceTo(blade.tip())<1e-6,'Punta visual separada de la física')
    const arc=blade.p.slice(1).reduce((sum,v,i)=>sum+v.distanceTo(blade.p[i]),0)
    assert(Math.abs(arc-blade.len)<.012,'Largo de hoja '+arc)
    assert(Math.abs(blade.up.dot(blade.dir))<.001,'Giro de la guarda')
    return blade.tip().clone()
  }
  mouse.reset()
  window.__S.lefty=false
  window.__resetFoil()
  step(mouse,65)
  mouse.mx=-.45
  const left=step(mouse)
  mouse.mx=.45
  const right=step(mouse)
  mouse.mx=0
  mouse.my=.45
  const high=step(mouse)
  mouse.my=-.45
  const low=step(mouse)
  assert(right.x-left.x>.6&&high.y-low.y>.45,'Punta inmóvil o en dirección opuesta')
  mouse.reset()
  step(mouse)
  const start=blade.dir.clone(),guard=player.guardWorld.clone()
  mouse.guard={x:.52,y:.36}
  step(mouse)
  assert(start.angleTo(blade.dir)<.02&&player.guardWorld.x-guard.x>.14,'Guarda independiente')
  mouse.reset()
  step(mouse)
  const initial=blade.up.clone()
  mouse.roll=1.2
  step(mouse)
  assert(initial.angleTo(blade.up)>1.15&&blade.dir.angleTo(start)<.02,'Pronación independiente')
  mouse.down=true
  step(mouse)
  assert(player.guardWorld.z<guard.z-.19,'Extensión')
  let cases=0,minYaw=Infinity,minPitch=Infinity,minTurn=Infinity
  for(const lefty of [false,true]){
    window.__S.lefty=lefty
    window.__resetFoil()
    for(const fps of [12,24,30,60]){
      window.__resetFoil()
      const source=new window.__PoseInput()
      Object.assign(source,{VW:1280,VH:720,fpx:1000,lefty})
      let time=0
      function frame({x=0,y=0,z=0,rot=new T.Quaternion(),forearm=new T.Quaternion(),body=2.6,noHand=false,free=0}={}){
        const w=Array.from({length:33},()=>vec())
        const sign=lefty?-1:1,arm=lefty?11:12
        w[11]=vec(-.19,.30,0)
        w[12]=vec(.19,.30,0)
        w[23]=vec(-.14,-.19,0)
        w[24]=vec(.14,-.19,0)
        w[arm+4]=w[arm].clone().add(vec(.03*sign+x,-.04+y,-.36+z))
        w[arm+2]=w[arm+4].clone().sub(vec(0,0,-.25).applyQuaternion(forearm))
        const other=lefty?12:11
        w[other+2]=w[other].clone().add(vec(-.17*sign,-.15,.10))
        w[other+4]=w[other].clone().add(vec(-.25*sign,free,.21))
        const lm=w.map(p=>({x:.5-p.x*1000/(body+p.z)/1280,y:.5-p.y*1000/(body+p.z)/720,z:p.z,visibility:1}))
        const hand=Array.from({length:21},()=>vec())
        for(let i=0;i<4;i++)hand[5+4*i]=vec((1.5-i)*sign*.02,.01,-.078).applyQuaternion(rot)
        return {t:time+=1000/fps,lm,w:w.map(unmirror),hand:noHand?null:{w:hand.map(unmirror)}}
      }
      const move=(options,duration=.48)=>{
        let tip
        for(let n=0;n<Math.round(fps*duration);n++){
          source.latest=frame(options)
          tip=step(source,120/fps)
        }
        return tip
      }
      let held=0
      for(let i=0;i<=fps*1.45;i++){source.latest=frame();held=source.readyTime()}
      assert(held>=1.2&&source.calibrate(source.guard),'Calibración')
      const base=move({})
      const pos=player.guardWorld.clone(),up=blade.up.clone(),dir=blade.dir.clone()
      assert(lefty?pos.x<0:pos.x>0,'Mano dominante')
      const horizontal=move({x:.1})
      assert(horizontal.x-base.x>.085&&blade.dir.angleTo(dir)<.01,'Traslación lateral')
      const vertical=move({y:.12})
      assert(vertical.y-base.y>.10,'Traslación vertical')
      const thrust=move({z:-.2})
      assert(thrust.z<base.z-.17,'Traslación en profundidad')
      const yaw=move({rot:axis(0,1,0,-.42)})
      minYaw=Math.min(minYaw,yaw.x-base.x)
      assert(yaw.x-base.x>.32&&pos.distanceTo(player.guardWorld)<.02,'Desvío de punta con mano quieta '+[fps,lefty,yaw.x-base.x,pos.distanceTo(player.guardWorld),window.__G.pl.lungeT,player.root.z])
      const pitch=move({rot:axis(1,0,0,.36)})
      minPitch=Math.min(minPitch,pitch.y-base.y)
      assert(pitch.y-base.y>.25,'Elevación')
      const roll=move({rot:axis(dir.x,dir.y,dir.z,1.14)})
      minTurn=Math.min(minTurn,blade.up.angleTo(up))
      assert(roll.distanceTo(base)<.025&&blade.up.angleTo(up)>1.04,'Rotación axial')
      if(fps===30){
        move({free:-.28,forearm:axis(0,1,0,.6)})
        const elbow=player.j.elR.clone(),wrist=player.j.wrL.clone()
        move({free:.095,forearm:axis(0,1,0,-.6)})
        assert(player.j.elR.distanceTo(elbow)>.14,'Codo armado estático')
        assert(player.j.wrL.y-wrist.y>.29,'Mano libre estática')
      }
      const fallback=move({forearm:axis(0,1,0,.41),noHand:true},.85)
      assert(fallback.x-base.x<-.28&&!source.c.handFound,'Solo antebrazo')
      source.latest=frame()
      source.latest.w[lefty?15:16].z=NaN
      step(source,40)
      assert(!source.c.tracked&&!source.c.lunge&&!source.c.move,'Pérdida de señal')
      const g=window.__G,clock=g.clock,now=g.t,phase=g.ai.t
      for(let i=0;i<90;i++)window.__pasoGuardia()
      assert(g.lost&&g.clock===clock&&g.ai.t===phase&&Math.abs(g.t-now)<1e-6&&!g.hits.length,'La CPU avanzó sin seguimiento')
      const recovered=move({})
      assert(source.c.tracked&&recovered.distanceTo(base)<.04,'Recuperación')
      step(source,42)
      assert(!source.c.tracked,'Cuadro congelado')
      // La pérdida de nudillos durante una extensión rápida debe conservar
      // una punta finita y activar un único fondo después de armar el brazo.
      window.__resetFoil()
      move({noHand:true},.45)
      const frames=Math.max(2,Math.round(fps*.145))
      for(let j=1;j<=frames;j++){
        source.latest=frame({z:-.20*j/frames,noHand:true})
        const tip=step(source,120/fps)
        assert(tip.toArray().every(Number.isFinite),'Extensión sin mano')
      }
      assert(window.__G.pl.lungeT>=0,'No salió el fondo a '+fps+' Hz')
      move({z:-.20,noHand:true},1.18)
      assert(window.__G.pl.lungeT<0,'Se repitió el fondo sin recoger el brazo')
      cases++
    }
  }
  return {mouse:[right.x-left.x,high.y-low.y],cases,minYaw,minPitch,minTurn}
}

export async function testFencingMotion(p,game){
  const url=new URL(game)
  url.search='?test&q=0'
  await p.goto(url.href,{timeout:120000})
  await p.waitForFunction(()=>window.__ready,null,{timeout:150000})
  const metrics=await p.evaluate(checkMotion)
  assert.equal(metrics.cases,8)
  console.log('es punta, seis ejes, mano dominante, oclusión y recuperación OK',metrics)
}
