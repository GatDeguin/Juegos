import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {Scene,Vector3} from 'three'
import {checkpoint} from '../src/vector02/case.js'
import {updateLegTargets} from '../src/vector02/impact.js'
import {Mission} from '../src/vector02/mission.js'

// Mallas, articulaciones y anclajes del juego, sin HTML ni archivos de compilación.
const source=buildSync({bundle:true,format:'esm',write:false,footer:{js:'//# sourceURL=vector02-actors.js'},stdin:{
  resolveDir:'src/vector02',contents:"export {makeActor} from './actors.js'; export {sensorBatch} from './plates.js'"
}})
const {makeActor,sensorBatch}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'))
const batch=sensorBatch(new Scene(),2)
const idle={aim:{x:.02,y:.03},fire:false,covered:false,lost:false,swap:-1}
const targets={
  g:{arm:[.28,1.26],leg:[.17,.50]},h:{leg:[.22,.31]},d:{rotor:[.38,0]},
  b:{arm:[1.365,2.18],leg:[1.1,.92]}
}
const suffix=side=>side<0?'L':'R'

// Sólo geometría visible. Los pivotes originales siguen activos para la IK
// incluso cuando la carcasa que colgaba de ellos ya cayó al suelo.
function lowest(root){
  let y=Infinity
  root.traverseVisible(o=>{
    if(!o.isMesh||o.material.transparent)return
    const m=o.matrixWorld.elements,a=o.geometry.attributes.position.array
    for(let i=0;i<a.length;i+=3)y=Math.min(y,m[1]*a[i]+m[5]*a[i+1]+m[9]*a[i+2]+m[13])
  })
  return y
}
function checkRig(rig,u,part,side,label){
  const {bones}=rig
  if(u.kind==='guard'){
    assert.equal(bones.gun.visible,false,label+' · arma')
    assert.equal(rig.muzzle.visible,false,label+' · fogonazo')
    if(part==='arm'&&side!==bones.lead)assert.equal(rig.carry.visible,false,label+' · agarre')
  }
  if(u.kind==='boss'&&part==='arm'){
    const other=bones.tools.find(t=>t.side===-side).tool
    assert.equal(bones.tools.find(t=>t.side===side).tool.visible,false,label)
    assert.equal(rig.muzzle.parent,other,label+' · cañón operativo')
  }else for(const l of bones.limbs){
    const intact=l.side!==side||l.fore===-1
    if(u.kind==='drone'){
      assert.equal(l.rotor.parent.parent===bones.body,l.side!==side,label+' · rotor')
    }else{
      const pieces=part==='arm'?[l.arm,l.fore,l.hand]:u.kind==='hound'?[l.lower,l.pad]:[l.shin,l.boot||l.foot]
      for(const piece of pieces)assert.equal(piece.visible,intact,label+' · pieza del lado '+l.side)
      const foot=l.boot||l.pad||l.foot
      if(foot.visible)assert.ok(Math.abs(lowest(foot))<.015,label+' · apoyo del pie')
    }
  }
  assert.ok(Math.abs(lowest(rig.root))<.025,label+' · contacto con el suelo')
  for(const {node} of rig.fittings)for(let p=node.parent;p;p=p.parent)
    assert.ok(p.visible,label+' · anclaje huérfano '+node.name)
  rig.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),label+' · matriz inválida'))
}

// Un único blanco en el andén, sin obstáculos.
function station(wave,hz,reduced,slot=2){
  const g=new Mission(checkpoint(0),{slot,armory:3,reduced},'campaign',{waves:[wave],people:0,job:''})
  const u=g.units[0],dt=1/hz
  g.boxes.length=0;u.shield=null;g.fixtures=[]
  while(g.t<8&&(g.phase!=='fight'||u.age<1||u.inside))g.update(dt,idle)
  assert.equal(g.phase,'fight')
  return {g,u,dt}
}
let cases=0,poses=0
function check(wave,part,side,hz,reduced){
  // Fulgor deteriora la coraza antes de cortar la articulación,
  // sin agotar los HP del robot.
  const {g,u,dt}=station(wave,hz,reduced)
  const label=[u.kind,part+suffix(side),hz,reduced?'reducido':'normal'].join(' ')
  const [dx,dy]=targets[wave][part]
  const aim=s=>g.project(u.x+dx*s,u.y+dy-(u.drop||0),u.z)
  const rig=hz===60?makeActor(u.kind,u.variant,2,u.loadout):null
  if(rig)batch.equip(rig,u.kind)
  function pose(){
    if(!rig||u.fall>=1)return
    rig.root.position.set(u.x,u.y,u.z)
    rig.root.rotation.y=Math.atan2(g.camera.x-u.x,g.camera.z-u.z)
    rig.update(u,dt,reduced?0:g.t)
    rig.root.updateMatrixWorld(true)
    if(rig.muzzle)rig.muzzle.getWorldPosition(u.muzzle??=new Vector3())
  }
  const tick=(input=idle)=>{g.update(dt,input);pose()}
  pose()
  function sever(s){
    const zone=part+suffix(s)
    const plate=rig?.bones.plates[zone]?.[0],host=plate?.parent
    const hits=wave==='b'?5:wave==='d'?1:2
    for(let i=1;i<=hits;i++){
      while(g.cool>0)tick()
      if(wave==='g')assert.ok(u.salvo,label+' · debe estar disparando antes del corte')
      const next=u.next
      tick({...idle,fire:true,aim:aim(s)})
      const e=g.events.at(-1)
      assert.equal(e.name,'hit',label)
      assert.equal(e.zone,zone,label)
      assert.equal(e.detached,i===hits,label)
      assert.ok(u.hp>0,label)
      if(wave==='g'&&i===1){
        assert.ok(u.damage[zone]>0&&u.damage[zone]<1&&!u.disarmed&&!u.grounded,label)
        assert.ok(u.next>next,label+' · sin demora tras el daño parcial')
        if(rig){
          if(!reduced)assert.ok(plate.parent!==host,label+' · desprendimiento superficial')
          const limb=rig.bones.limbs.find(l=>l.side===s)
          assert.ok(limb.arm.visible&&limb.shin.visible&&rig.bones.gun.visible,label)
        }
      }
    }
    assert.equal(u.damage[zone],1,label)
    assert.ok(g.trace(aim(s))?.u!==u,label+' · impacto en miembro ausente')
    g.events.length=0
  }
  sever(side)
  const {x,y,z}=u
  if(wave==='g')assert.ok(u.disarmed&&!u.salvo&&!u.throwing,label)
  if(part!=='arm')assert.ok(u.grounded,label)
  for(let i=0;i<hz;i++){
    tick()
    if(rig&&wave==='g'&&part==='arm'&&i>=hz*.32){
      const {arm,fore,hand}=rig.bones.limbs.find(l=>l.side===-side)
      const a=arm.position,b=fore.position,c=hand.position
      // El punto medio del antebrazo debe pasar por delante del peto,
      // también al cambiar de mano o al reducir el movimiento.
      assert.ok(b.z>.18&&.5*(b.z+c.z)>.20,label+' · codo en el tórax '+[b.z,c.z])
      assert.ok(Math.abs(a.distanceTo(b)-.31)<.003&&Math.abs(b.distanceTo(c)-.285)<.003,label+' · brazo estirado')
    }
    if(part==='leg')assert.ok(Math.hypot(u.x-x,u.z-z)<.001,label+' · deslizamiento')
    if(wave!=='b')assert.ok(!u.warn&&!u.throwing&&!u.salvo&&!u.flash,label+' · ataque residual')
  }
  assert.ok(u.hp>0,label+' · faltó la reacción previa al apagado')
  if(part==='leg'){
    assert.ok(u.drop>0&&u.collapse>.99,label)
    assert.equal(g.trace(g.head(u))?.u===u,true,label+' · cabeza fuera de alcance')
    if(rig){
      const head=rig.bones.head.getWorldPosition(new Vector3())
      assert.ok(Math.abs(head.y-u.y-u.weak+u.drop)<.19,label+' · cabeza en '+head.y+' y blanco en '+(u.y+u.weak-u.drop))
    }
  }
  if(wave==='d')assert.ok(u.y<y-1,label+' · dron en vuelo')
  if(rig){checkRig(rig,u,part,side,label);poses++}
  if(wave==='b'){
    for(let i=0;i<hz*4;i++)tick()
    assert.ok(g.events.some(e=>e.name==='throw'),label+' · el otro cañón sigue operativo')
    if(part==='leg'){rig?.dispose();cases++;return}
    sever(-side)
  }
  for(let i=0;i<hz*7;i++){
    tick()
    if(rig&&reduced&&u.fall>0&&u.fall<1)assert.ok(lowest(rig.root)>-.015,label+' · bajo el suelo')
  }
  assert.equal(g.events.filter(e=>e.name==='throw').length,0,label+' · disparos tras la pérdida')
  assert.equal(g.file.kills,1,label+' · baja única')
  assert.equal(g.phase,'clear',label+' · sector bloqueado')
  assert.equal(u.fall,1,label)
  rig?.dispose();cases++
}

function systems(zone,hz){
  const {g,u,dt}=station('g',hz,false,0)
  assert.ok(u.salvo)
  const aim=g.project(u.x+.08,u.y+(zone==='head'?1.64:1.24),u.z)
  g.update(dt,{...idle,aim,fire:true})
  assert.equal(u.damage[zone],1,zone)
  assert.ok(u.hp&&!u.disarmed&&!u.salvo&&!u.throwing&&!u.flash&&!u.warn&&!u.payload,zone)
  g.events.length=0
  for(let i=0;i<hz*16&&u.attacks<3;i++)g.update(dt,idle)
  const shots=g.events.filter(e=>e.name==='throw').map(e=>e.p)
  assert.equal(shots.length,3,zone+' · un solo disparo por aviso')
  assert.ok(shots.every(p=>!p.thrown&&!p.followup),zone)
  if(zone==='head'){
    assert.ok(u.sensorBias>0)
    for(const [i,p] of shots.entries()){
      assert.equal(!!p.blind,i%2===0,'secuencia de puntería sin sensor')
      if(p.blind)assert.ok(p.pressure&&p.dangerous===false&&p.endX*u.sensorBias>0)
    }
  }else assert.ok(shots.every(p=>!p.pressure&&p.dangerous))
}
function charge(hz,hurt){
  const {g,u,dt}=station('h',hz,false)
  while(u.next>1.66&&g.t<8)g.update(dt,idle)
  g.update(dt,{...idle,fire:hurt,aim:g.project(u.x-.22,u.y+.31,u.z)})
  let distance=0
  for(let i=0;i<hz;i++){
    const {x,z}=u
    g.update(dt,idle)
    distance+=Math.hypot(u.x-x,u.z-z)
  }
  assert.equal(u.damage.legL>0,hurt)
  return distance
}
// Los cuatro apoyos pueden proyectarse sobre el mismo lado de la mira.
// Calcular las coordenadas desde los huesos, sin consultar la lista de
// cápsulas que el propio detector construye con updateLegTargets.
function projected(wave,side){
  const {g,u,dt}=station(wave,60,false,wave==='b'?3:0)
  const rig=makeActor(u.kind,u.variant,2,u.loadout)
  batch.equip(rig,u.kind)
  rig.root.position.set(u.x,u.y,u.z)
  rig.root.rotation.y=Math.atan2(g.camera.x-u.x,g.camera.z-u.z)+.55*side
  const update=()=>{
    rig.update(u,dt,g.t)
    rig.root.updateMatrixWorld(true)
    updateLegTargets(u,rig)
  }
  update()
  const pos=node=>node.getWorldPosition(new Vector3())
  const project=p=>g.project(p.x,p.y,p.z)
  const eye=wave==='b'?pos(rig.optic):rig.bones.head.localToWorld(new Vector3(0,.012,.156))
  assert.equal(g.trace(project(eye))?.point?.zone,'head',u.kind+' · sensor')
  const rear='rear'+suffix(side)
  let aim
  for(const l of rig.bones.limbs){
    const zone=(l.fore===-1?'rear':'leg')+suffix(l.side)
    const target=project(pos(l.lower||l.shin).lerp(pos(l.pad||l.foot),.6))
    assert.equal(g.trace(target)?.point?.zone,zone,u.kind+' · puntería '+zone)
    if(zone===rear)aim=target
  }
  g.update(dt,{...idle,fire:true,aim})
  update()
  assert.ok(u.grounded&&u.hp>0&&u.damage[rear]===1,u.kind+' · '+rear)
  assert.equal(u.damage['leg'+suffix(side)],0)
  assert.ok(g.trace(aim)?.point?.zone!==rear,u.kind+' · persiste el blanco perdido')
  for(const l of rig.bones.limbs){
    const intact=l.fore===1||l.side!==side
    assert.equal((l.lower||l.shin).visible,intact)
    assert.equal((l.pad||l.foot).visible,intact)
  }
  rig.dispose()
}
for(const wave of ['h','b'])for(const side of [-1,1])projected(wave,side)
for(const hz of [30,60,120]){
  systems('head',hz);systems('core',hz)
  const hurt=charge(hz,true),control=charge(hz,false)
  assert.ok(hurt>.1&&hurt<control*.9,'carga con una pata dañada · '+hz)
}
for(const [hz,reduced] of [[30,false],[60,false],[120,false],[60,true]])
  for(const [wave,parts] of Object.entries(targets))
    for(const part of Object.keys(parts))for(const side of [-1,1])check(wave,part,side,hz,reduced)
batch.dispose()
console.log('Vector Zero 0.2 ·',cases,'casos de miembros ·',poses,'poses con malla · 4 apoyos traseros · sensor, núcleo y carga a 30/60/120 Hz')
