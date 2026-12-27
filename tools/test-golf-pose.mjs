import assert from 'node:assert/strict'
import {GolfSwing} from '../src/golf-pose.mjs'

// Genera las dos salidas de Pose en coordenadas de cámara sin reflejar.
// Los puntos corresponden a un cuerpo de frente con ambas manos en el grip.
export function frame(angle=0,options={}){
  const {aspect=4/3,scale=.255,dx=0,dy=0,noise=0,side=1,gesture,turn=0}=options
  const sx=.52+dx,sy=.31+dy
  const at=(x,y,z=0)=>({x:sx+x*scale/aspect,y:sy+y*scale,z,visibility:.98})
  const p=Array.from({length:33},()=>at(0,-.32))
  const x=1.14*Math.sin(angle)*side+noise,y=1.14*Math.cos(angle)+noise*.4
  for(const sign of [1,-1]){
    const i=sign===1?11:12
    p[i]=at(sign*.39,sign*turn*.2,turn*sign)
    p[i+2]=at(.5*x+sign*.29,.47*y)
    p[i+4]=at(x+.04+sign*.105,y,-.3)
    p[i+12]=at(sign*.29+turn*.17,1)
    p[i+14]=at(sign*.3,1.7)
    p[i+16]=at(sign*.36,2.42)
  }
  if(gesture==='clubUp'||gesture==='camera')p[15]=at(.5,-.84)
  if(gesture==='clubDown'||gesture==='camera')p[16]=at(-.5,-.84)
  if(gesture==='aimLeft')p[15]=at(1.52,.03)
  if(gesture==='aimRight')p[16]=at(-1.52,.02)
  if(gesture==='separate'){p[15]=at(.76,1);p[16]=at(-.76,1)}
  return {poseLandmarks:p,poseWorldLandmarks:p.map(a=>({...a}))}
}

function session({fps=30,putt=false,...params}={}){
  const swing=new GolfSwing(),shots=[],actions=[],aims=[]
  let t=0,count=0
  swing.arm(true,putt)
  swing.onSwing=shot=>shots.push(shot)
  swing.onGesture=cmd=>actions.push(cmd)
  swing.onAim=(dir,dt)=>aims.push(dir*dt)
  function feed(angle=0,extra={}){
    t+=extra.dt??1/fps
    const result=frame(angle,{...params,noise:.007*Math.sin(count++*2.34),...extra})
    if(extra.covered){
      result.poseLandmarks[16].visibility=.32
      result.poseLandmarks[16].x+=.17
    }
    if(extra.hide)result.poseLandmarks[extra.hide].visibility=.02
    if(extra.nan)result.poseLandmarks[extra.nan].x=NaN
    swing.update(extra.blank?{}:result,t,params.aspect)
    assert.ok([swing.theta,swing.speedNow,...Object.values(swing.body)].every(Number.isFinite))
  }
  function hold(seconds,angle=0,extra={}){
    for(let n=0;n<Math.round(seconds*fps);n++)feed(angle,extra)
  }
  function arc(start,end,seconds){
    const n=Math.max(1,Math.round(seconds*fps))
    for(let i=1;i<=n;i++)feed(start+(end-start)*i/n)
  }
  function swingOnce(top=putt?-.24:-1.38,seconds=putt?.36:.24){
    arc(0,top,.58)
    hold(.10,top)
    arc(top,-top*.5,seconds)
    hold(.22,-top*.5)
  }
  hold(.7)
  assert.equal(swing.state,'ready')
  return {swing,shots,actions,aims,feed,arc,hold,swingOnce}
}

export function checkTracking(){
  const powers=[]
  for(const putt of [false,true]){
    const samples=[]
    for(const fps of [12,15,20,24,30,60])for(const aspect of [4/3,16/9])for(const side of [-1,1])for(const scale of [.17,.29]){
      const {swing,shots,actions,swingOnce}=session({fps,aspect,side,scale,putt,dx:.05})
      swingOnce()
      assert.equal(shots.length,1,JSON.stringify({putt,fps,aspect,side,scale,state:swing.state}))
      assert.ok(shots[0].power>0&&shots[0].power<=1.08&&Number.isFinite(shots[0].path))
      samples.push(shots[0].power)
      swingOnce()
      assert.equal(shots.length,1)
      assert.deepEqual(actions,[])
    }
    powers.push([Math.min(...samples),Math.max(...samples)])
    assert.ok(Math.max(...samples)-Math.min(...samples)<.23)
  }
  {
    // Una muñeca se confunde con el codo en lo alto de la subida.
    const {swing,arc,hold,shots}=session()
    arc(0,-1.3,.56)
    hold(.25,-1.3,{covered:true})
    assert.equal(swing.state,'back')
    arc(-1.3,.65,.24)
    assert.equal(shots.length,1)
  }
  {
    // La misma incertidumbre junto a la pelota no debe iniciar un golpe.
    const {arc,hold,shots}=session()
    arc(0,-1.3,.56)
    arc(-1.3,-.18,.16)
    hold(.25,.11,{covered:true})
    hold(.25,.44)
    assert.equal(shots.length,0)
  }
  for(const invalid of [{hide:15},{hide:16},{hide:11},{blank:true},{nan:24},{gesture:'separate'}]){
    const {shots,arc,hold,swing,swingOnce}=session()
    arc(0,-1.2,.5)
    hold(.4,-1.2,invalid)
    hold(.25,.5)
    assert.equal(shots.length,0)
    hold(.65)
    assert.equal(swing.state,'ready')
    swingOnce()
    assert.equal(shots.length,1)
  }
  {
    const {swing,shots,feed,hold,arc}=session()
    hold(3)
    assert.equal(swing.theta,0)
    arc(0,-1.3,.5)
    const before=swing.theta
    feed(0,{hide:15})
    assert.equal(swing.theta,before)
    feed(.24,{dt:.54})
    assert.equal(shots.length,0)
    assert.equal(swing.state,'idle')
    hold(.6)
    arc(0,-.27,.28);arc(-.27,.24,.12)
    assert.equal(shots.length,0)
  }
  {
    const {shots,actions,aims,hold}=session()
    for(const gesture of ['clubUp','clubDown','camera','aimLeft','aimRight']){
      hold(1.7,0,{gesture})
      hold(.62)
    }
    assert.deepEqual(actions,['clubUp','clubDown','camera'])
    assert.ok(aims.some(x=>x>0)&&aims.some(x=>x<0))
    assert.equal(shots.length,0)
  }
  const power=dt=>{const a=session();a.swingOnce(-1.25,dt);return a.shots[0].power}
  assert.ok(power(.23)>power(.44))
  console.log('96 recorridos de swing y putt, comandos, velocidad, pérdida y recuperación OK',powers)
}

// Usar las piezas renderizadas, incluida la rotación propia de la cara.
export async function checkClubs(page){
  const metrics=await page.evaluate(()=>{
    const g=GOLF.director.golfer
    const vec=(...args)=>new GOLF.THREE.Vector3(...args)
    const {club:original,aim,ball}=GOLF.G
    const lofts={DR:10.5,'3W':15,'5H':23,'6I':28,'7I':32,'8I':36,'9I':41,PW:46,GW:51,SW:56,PT:3}
    let minOut=1,maxMiss=0,maxNormal=0,maxSetup=0,checks=0
    for(const [id,loft] of Object.entries(lofts)){
      g.setClub({id,loft,putter:id==='PT'})
      const club=g.clubs[g.kind]
      club.group.traverse(part=>{
        const position=part.geometry?.attributes.position
        if(position&&!position.array.every(Number.isFinite))throw Error('Geometría inválida en '+id)
      })
      for(const turn of [-1.8,0,.74]){
        const center=ball.clone()
        if(id!=='DR')center.y-=.025
        g.setup(center,aim+turn)
        const rest=club.face.getWorldPosition(vec())
        g.pose(0,1/60,{impact:true})
        const contact=club.face.getWorldPosition(vec())
        const normal=club.face.getWorldDirection(vec())
        const outward=vec(-1,0,0).transformDirection(club.face.matrixWorld)
        const heel=club.group.getWorldPosition(vec())
        const loftRad=loft*Math.PI/180
        const expected=g.T.clone().multiplyScalar(Math.cos(loftRad)).addScaledVector(vec(0,1,0),Math.sin(loftRad))
        minOut=Math.min(minOut,contact.clone().sub(heel).dot(g.F))
        maxNormal=Math.max(maxNormal,expected.distanceTo(normal),outward.distanceTo(g.F))
        maxMiss=Math.max(maxMiss,contact.clone().addScaledVector(normal,.02135).distanceTo(center))
        maxSetup=Math.max(maxSetup,rest.addScaledVector(g.T,.006).distanceTo(contact))
        checks++
      }
    }
    g.setClub(original)
    g.setup(ball,aim)
    return {minOut,maxMiss,maxNormal,maxSetup,checks}
  })
  console.log('gf orientación y contacto',metrics)
  assert.ok(metrics.minOut>.04&&metrics.maxMiss<.0005&&metrics.maxNormal<1e-5&&metrics.maxSetup<.0005)
}

// Mediciones sobre los huesos y la geometría que usa la partida real.
export async function checkGolfer(page){
  const {J}=await import('../src/golf/malla.mjs')
  const metrics=await page.evaluate(J=>{
    const g=GOLF.director.golfer
    const vec=(...args)=>new GOLF.THREE.Vector3(...args)
    const up=vec(0,1,0),wrist=vec(.02,0,.085)
    const original=g.kind,angle=GOLF.G.aim,ball=GOLF.G.ball
    let error=0,foot=0,rotation=0,drift=0,frames=0,clearance=1,minArm=10,postures=0
    for(const kind of Object.keys(g.clubs)){
      g.kind=kind
      g.setup(ball,angle)
      const axis=g.T.clone(),anchor=g.shoeL.position.clone()
      const limit=kind==='putter'?.58:2.65
      const prev={}
      for(let i=-80;i<=80;i++){
        const theta=i/80*limit
        const x=Math.sin(theta)
        const opts={body:{tilt:.08*x,bend:.035*x,turn:.18*x,sway:.06*x}}
        g.pose(theta,1/60,opts)
        // Medir los huesos de la malla visible en el espacio del tórax.
        // La captura puede conservar el grip y aun así atravesar la ropa.
        if(i%4===0&&kind!=='putter'){
          GOLF.plus.follow(1/60)
          const bones=GOLF.plus.avatars[GOLF.plus.match.current].bones
          const undo=bones[5].matrixWorld.clone().invert()
          for(let j=0;j<2;j++){
            const point=(k,b)=>vec().copy(J[k][j]).applyMatrix4(bones[b+4*j].matrixWorld).applyMatrix4(undo)
            const wrist=point('wri',11),elbow=point('elb',10)
            clearance=Math.min(clearance,wrist.z-J.sho[0].z)
            for(let t=0;t<=1;t+=.125){
              const v=elbow.clone().lerp(wrist,t)
              const radius=Math.hypot(v.x/.208,(v.z-J.sho[0].z)/.155)
              minArm=Math.min(minArm,radius)
            }
            postures++
          }
        }
        const first=g.handL.position.clone()
        g.pose(theta,1/60,opts)
        drift=Math.max(drift,axis.distanceTo(g.T),first.distanceTo(g.handL.position))
        foot=Math.max(foot,anchor.distanceTo(g.shoeL.position))
        for(const side of ['L','R']){
          const hand=g['hand'+side],fore=g['fore'+side]
          const endpoint=up.clone().applyQuaternion(fore.quaternion).multiplyScalar(g.L.fore*fore.scale.y).add(fore.position)
          const attached=wrist.clone().applyQuaternion(hand.quaternion).add(hand.position)
          error=Math.max(error,endpoint.distanceTo(attached))
          if(prev[side])rotation=Math.max(rotation,prev[side].angleTo(hand.quaternion))
          prev[side]=hand.quaternion.clone()
        }
        frames++
      }
    }
    g.kind=original
    g.setup(ball,angle)
    GOLF.plus.follow(1/60)
    return {error,foot,rotation,drift,frames,clearance,minArm,postures}
  },J)
  console.log('gf articulaciones',metrics)
  assert.ok(metrics.postures>=320&&metrics.clearance>.148&&metrics.minArm>1,'El antebrazo atraviesa el torso')
  assert.ok(metrics.error<.001&&metrics.foot<.001&&metrics.drift<1e-6&&metrics.rotation<.16)
}

// La prueba anterior usa MediaPipe. Acá la cámara sigue siendo un stream de
// video, pero controlamos los landmarks y su tiempo de adquisición para poder
// reproducir pérdidas de señal, temblor y un swing completo en el navegador.
export async function replaySwing(p,snap){
  await p.evaluate(()=>{
    window.allowTestVideo=true
    let callback,clock=10,result={},sequence=0
    HTMLVideoElement.prototype.requestVideoFrameCallback=function(cb){callback=cb;return ++sequence}
    HTMLVideoElement.prototype.cancelVideoFrameCallback=function(){callback=null}
    window.Pose=class{
      setOptions(){}
      onResults(cb){this.receive=cb}
      async initialize(){}
      async send(){this.receive(result)}
      async close(){}
    }
    window.sendPoses=async samples=>{
      for(result of samples){
        callback?.(performance.now(),{mediaTime:clock+=1/30})
        await Promise.resolve()
      }
    }
    setInterval(()=>window.sendPoses([result]),45)
  })
  const send=poses=>p.evaluate(samples=>window.sendPoses(samples),poses)
  const hold=(angle,n=20)=>Array.from({length:n},()=>frame(angle))
  const arc=(a,b,n)=>Array.from({length:n},(_,i)=>frame(a+(b-a)*(i+1)/n,{turn:(b-a)*.13}))
  await p.click('#bCam')
  await p.waitForSelector('#title',{state:'detached'})
  await p.keyboard.press('Space')
  await p.waitForFunction(()=>GOLF.poseInfo()?.armed)
  await send(hold(0))
  assert.equal(await p.evaluate(()=>GOLF.poseInfo().state),'ready')
  await send(arc(0,-1.2,15))
  await p.waitForFunction(()=>GOLF.G.swing.theta<-1)
  await send(Array.from({length:9},()=>({})))
  assert.equal(await p.evaluate(()=>GOLF.poseInfo().state),'idle')
  await send(hold(.45))
  assert.equal(await p.evaluate(()=>GOLF.G.strokes),0)
  await send(hold(0))
  await send(arc(0,-1.38,18))
  await p.waitForFunction(()=>GOLF.G.swing.theta<-1.5)
  await snap('pose-subida')
  await send(arc(-1.38,.69,8))
  await p.waitForFunction(()=>GOLF.G.state==='flight'&&GOLF.G.swing.theta>.18)
  await snap('pose-salida')
  const result=await p.evaluate(()=>[GOLF.G.strokes,GOLF.G.sim.carry,GOLF.G.shotData.speed])
  assert.ok(result[0]===1&&result[1]>10&&result[2]>5)
  console.log('gf seguimiento, interrupción y golpe único',result)
}
