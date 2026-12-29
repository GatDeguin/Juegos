// Admite ejecutar los casos de borde sin abrir navegador ni solicitar permisos.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {calibration,controls,profiles} from '../src/crecida/control.js'
import {ride,obstacles,dryObstacles,tick,ended,FIN,beats} from '../src/crecida/trayecto.js'

// Patas delanteras 0/1 y traseras 2/3. El trote agrupa los pares diagonales.
const order=v=>beats(v).map((phase,i)=>({phase,i})).sort((a,b)=>a.phase-b.phase).map(p=>p.i)
assert.deepEqual(order(2.18),[2,0,3,1])
const trot=beats(5.2)
assert.ok(Math.abs(trot[0]-trot[3])<.04&&Math.abs(trot[1]-trot[2]-1)<.04)
assert.deepEqual(order(9.75),[2,3,0,1])

const checks=[]
for(const aspect of [4/3,16/9])for(const size of [.14,.21,.32])for(const sensitivity of profiles){
  const base={size,aspect,x:.51,y:.5,tilt:.023}
  const lock=calibration()
  assert.equal(lock({...base,x:.12},0).progress,0)
  assert.ok(lock({...base,size:.09},10).guide)
  assert.ok(lock({...base,size:.55},20).guide)
  let res
  for(let i=1;i<=50;i++){
    res=lock(i===22?null:{...base,x:.51+Math.sin(i)*.005*size},40*i)
  }
  assert.ok(res.center)
  const read=controls(res.center)
  let t=0
  const pose=(x,y,zoom,tilt=0)=>{
    let data
    for(let k=0;k<10;k++)data=read({...base,x:base.x+x*size,y:base.y-y*size*aspect,size:size*zoom,tilt:base.tilt+tilt},t+=42,sensitivity)
    return data
  }
  const neutral=pose(.023,.012,1.023)
  assert.ok(!neutral.down&&!neutral.fast&&!neutral.slow&&Math.abs(neutral.x)<.01)
  assert.ok(pose(-.32,0,1).x<-.45)
  assert.ok(pose(.32,0,1).x>.45)
  assert.ok(pose(0,0,1,.36).x>.13)
  assert.ok(pose(0,0,1.19).fast)
  assert.ok(pose(0,0,.85).slow)
  const lowered=pose(0,.33,1.2)
  assert.ok(lowered.down&&!lowered.fast&&!lowered.slow)
  checks.push({aspect,size,sensitivity})
}
const trials=[]
for(const hz of [24,60,144])for(const dir of [1,-1])for(const dry of [false,true]){
  if(dir<0&&dry)continue
  for(const o of dry?dryObstacles:obstacles){
    const g=ride(dry?'botiquin':'rescate')
    g.s=o.s-14*dir;g.dir=dir
    const events=[]
    const run=(seconds,input)=>{
      for(let i=0;i<seconds*hz;i++){
        const prior=g.x
        tick(g,input,1/hz,type=>events.push(type))
        assert.ok(Math.abs(g.x-prior)<=4.101/hz)
      }
    }
    run(5,{})
    assert.ok(g.speed<.01&&g.blocked&&g.skips===1)
    assert.equal(g.guide.side,-o.side*dir)
    assert.ok(Math.abs((o.s-g.s)*dir-2.34)<.02)
    run(.77,{x:-.64*o.side*dir,down:!o.side})
    assert.ok(g.committed)
    run(1.52,{})
    assert.ok((g.s-o.s)*dir>1.45&&!g.blocked)
    for(const signal of ['aviso','alto','retoma','libre'])assert.equal(events.filter(v=>v===signal).length,1)
    assert.equal(g.skips,1)
    trials.push({hz,dir,dry,s:o.s,kind:o.kind})
  }
}
for(const mission of ['botiquin','rescate']){
  for(const stage of mission==='botiquin'?['viaje','casa','entrega']:['viaje','casa','sube','giro','baja']){
    const g=ride(mission)
    Object.assign(g,{stage,s:stage==='baja'?0:FIN,clock:g.limit-.01})
    tick(g,{down:true},1/60);assert.ok(ended(g)&&g.stage==='perdida')
  }
}
// Sesenta segundos de reposo artificial y veinte intentos de cada gesto por perfil.
const stability=[]
for(const sensitivity of profiles){
  const base={x:.5,y:.48,tilt:.04,size:.21,aspect:4/3}
  const sense=controls(base)
  let time=0,falseStarts=0
  const read=([x=0,y=0,z=0]=[])=>{
    time+=50
    return sense({...base,x:base.x+base.size*(x+.023*Math.sin(time*.005)),tilt:base.tilt+.018*Math.cos(time*.014),
      size:base.size*(1+z+.026*Math.sin(time*.016)),y:base.y-base.size*base.aspect*(y+.022*Math.sin(time*.007))},time,sensitivity)
  }
  for(let i=0;i<1200;i++){
    const p=read()
    if(Math.abs(p.x)>.085||p.down||p.slow||p.fast)falseStarts++
  }
  assert.equal(falseStarts,0)
  const attempts=[]
  for(const [gesture,cmd,ok] of [['izquierda',[-.34],p=>p.x<-.4],['derecha',[.34],p=>p.x>.4],
    ['cerca',[0,0,.22],p=>p.fast],['lejos',[0,0,-.18],p=>p.slow],['abajo',[0,.36],p=>p.down]]){
    const delays=[]
    for(let n=0;n<20;n++){
      const t=time
      for(let i=0;i<10;i++){const p=read(cmd);if(ok(p)&&delays.length===n)delays.push(time-t)}
      let q
      for(let i=0;i<10;i++)q=read()
      assert.ok(!q.down&&!q.fast&&!q.slow&&Math.abs(q.x)<.085)
      assert.equal(delays.length,n+1)
    }
    attempts.push({gesture,count:delays.length,worstMs:Math.max(...delays)})
  }
  stability.push({sensitivity,falseStarts,attempts})
}
for(const mission of ['rescate','botiquin']){
  const g=ride(mission)
  g.s=g.finish
  for(let i=0;i<120;i++)tick(g,{down:true},1/60)
  assert.ok(g.needLift&&g.hold===0&&g.stage==='casa')
  tick(g,{},1/60)
  for(let i=0;i<68;i++)tick(g,{down:true},1/60)
  assert.equal(g.stage,g.dry?'entrega':'sube')
}
for(const dir of [-1,1]){
  const g=ride('rescate');g.s=FIN/2-7*dir;g.dir=dir
  for(let i=0;i<60;i++)tick(g,{slow:i%5!==0},1/60)
  assert.equal(g.skips,0)
  for(let i=0;i<45;i++)tick(g,{},1/60)
  assert.equal(g.skips,1)
}
if(!process.env.MEMORIA){
  const dir='qa/crecida/contraste'
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(dir+'/controles.json',JSON.stringify({checks,trials,stability},null,2))
}
console.log(checks.length,'combinaciones de cámara y sensibilidad,',trials.length,'frenadas y salidas, 8 casos de tiempo agotado OK')
