import {barrierField,fieldHeight,fieldRadius} from './field-fx.js'
import {sensorBatch,moduleOn} from './plates.js'
import {smokeScreen} from './screen-smoke.js'
import {dutyFacing} from './duty.js'
import {updateLegTargets} from './impact.js'
import {evacuation} from './evacuation.js'
import {ballistics} from './ballistics.js'
import * as T from 'three'
import {buildWorld} from './world.js'
import {installAir} from './haze.js'
import {breakables} from './breakables.js'
import {rostrum} from './rostrum.js'
import {vestibule} from './passage.js'
import {bays} from './bays.js'
import {barricade} from './barricade.js'
import {redoubt} from './redoubt.js'
import {firstAid} from './first-aid.js'
import {breaker} from './breaker.js'
import {controls} from './instruments.js'
import {squad} from './squad.js'
import {makeActor,makeHands} from './actors.js'
import {partner} from './riel.js'
import {agentPortrait} from './portrait.js'
import {Lens} from '../lens.js'
import {clamp} from './mission.js'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const pi=Math.PI
function kit(parent,weather){
 const box=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,9),materials=new Map()
 const tip=new T.SphereGeometry(.5,10,6)
 const trail=new T.CylinderGeometry(.5,.026,1,8).rotateX(Math.PI*.5)
 function tracer(node,pressure){
   if(pressure){part(node,0,0,-.106,.013,.013,.223,0xffb168,2.15,trail);return}
   part(node,0,0,-.172,.021,.021,.357,0xff3614,3.7,trail)
   part(node,0,0,.015,.032,.032,.091,0xffda89,5,tip)
 }
 function part(group,x,y,z,w,h,d,c,emit=0,shape=box){
  const key=c+'-'+emit
  if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:emit,metalness:emit?.22:.57,roughness:emit?.21:.45}))
  const mesh=new T.Mesh(shape,materials.get(key))
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh)
  return mesh
 }
 const barrier=b=>barricade(parent,b,weather)
 const shells=new Map()
 function charge(group,payload){
  if(payload){
   let shell=shells.get(payload)
   if(!shell){
     shell=moduleOn(group,payload==='flash'?'prism':'vapor',0,0,0)
     shells.set(payload,shell)
   }else group.add(shell.clone())
   return
  }
  part(group,0,0,0,.49,.37,.33,0x2d3842)
  for(let i of [-1,1])part(group,i*.162,0,0,.054,.39,.37,0xff9e28,.53)
  part(group,0,.027,.179,.16,.143,.023,0xfd4b16,1.35)
 }
 return {barrier,charge,tracer,dispose(){
   for(const shell of shells.values())shell.material.dispose()
   shells.clear()
   tip.dispose();trail.dispose();box.dispose();tube.dispose();for(const m of materials.values())m.dispose()
 }}
}

function bursts(root){
 const max=320,life=new Float32Array(max),p=new Float32Array(max*3),vel=p.slice(),col=p.slice()
 let i=0
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(col,3))
 const points=new T.Points(geo,new T.PointsMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,size:.039}))
 // Un destello de proximidad llega a ocupar decenas de píxeles. El
 // contorno radial evita cuadrados sólidos sobre la cara de la defensa.
 points.material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_particle_fragment>',`
     #include <map_particle_fragment>
     vec2 coord=gl_PointCoord*2.-1.;
     float rr=dot(coord,coord);
     diffuseColor.a*=1.-smoothstep(.025,.96,rr);
   `)
 }
 points.frustumCulled=false;root.add(points)
 const lamp=new T.PointLight(0xff9930,0,5,2);root.add(lamp)
 function emit(origin,blue,power){
  lamp.position.copy(origin);lamp.position.z+=.61;lamp.color.set(blue?0x66ddff:0xff9851);lamp.intensity=power*.57
  for(let j=0;j<power;j++){
   const idx=i++%max,o=idx*3
   life[idx]=.19+Math.random()*.63
   origin.toArray(p,o)
   vel[o]=(Math.random()-.5)*6.2;vel[o+1]=Math.random()*4.3;vel[o+2]=(Math.random()-.23)*4.7
   col[o]=blue?.18:3.3;col[o+1]=blue?1.84:.53+Math.random();col[o+2]=blue?3.45:.058
  }
 }
 function update(dt){
  lamp.intensity*=Math.exp(-dt*18)
  for(let j=0;j<max;j++){
    if(!life[j])continue
    let o=j*3
    life[j]=Math.max(0,life[j]-dt);vel[o+1]-=dt*10.2
    for(let n=o;n<o+3;n++){p[n]+=dt*vel[n];col[n]*=life[j]?1-dt*2.7:0}
    if(p[o+1]<.044){p[o+1]=.044;vel[o+1]=Math.abs(vel[o+1])*.44}
  }
  geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true
 }
 return {lamp,emit,update,dispose(){geo.dispose();points.material.dispose()}}
}

export class View{
 constructor(canvas,gaze={x:0,y:0}){
  this.gaze=gaze
  this.gl=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  this.gl.outputColorSpace=T.SRGBColorSpace
  this.gl.toneMapping=T.ACESFilmicToneMapping;this.gl.toneMappingExposure=1.06
  this.multisample=this.gl.getContext().getContextAttributes().antialias
  this.camera=new T.PerspectiveCamera(58,16/9,.04,175)
  this.lens=new Lens('ve')
  this.air=installAir(this.lens)
  this.units=[]
 }
 static renderSize(c,q,native){
  const width=native?Math.max(1,Math.min(4096,Math.round((c.getBoundingClientRect().width||Math.min(innerWidth,innerHeight*16/9))*devicePixelRatio))):
   Math.max(320,Math.min([853,1600,2240][q],Math.round((c.clientWidth||innerWidth)*Math.min(devicePixelRatio,1.6)*[.78,1,1.2][q])))
  return [width,Math.max(1,Math.round(width*9/16))]
 }
 resize(){
  const [width,height]=View.renderSize(this.gl.domElement,this.quality,this.native)
  if(this.gl.domElement.width!==width||this.gl.domElement.height!==height)this.gl.setSize(width,height,false)
 }
 setBounce(enabled){
  this.world?.setBounce(enabled)
 }
 // Construir únicamente el sector elegido. Compartir el contexto WebGL y
 // repartir la arquitectura y la compilación entre pasos de Vector.
 prepare(g){
  if(!g.exit?.passage||g.transition<.09||g.transition>=g.endDelay||g.reduced)return
  const index=g.file.index,route=g.file.route,q=this.quality
  if(!this.upcoming){
    const scene=new T.Scene()
    const world=buildWorld(scene,Math.floor(index/3),index%3,route,q)
    const fx=bursts(scene),fire=new T.PointLight(0xffb567,0,3)
    scene.add(fire)
    this.upcoming={scene,world,fx,fire,index,route,q}
  }else if(!this.upcoming.warm&&g.transition>.24){
    const {scene,world}=this.upcoming
    world.bind(scene)
    this.compile(scene,q)
    this.upcoming.warm=true
  }
 }
 discardNext(){
  const pending=this.upcoming
  if(!pending)return
  pending.fx.dispose();pending.world.dispose();pending.scene.clear()
  this.upcoming=null
 }
 load(game){
  this.closeMenu()
  this.closeTitle()
  // Conservar los programas comunes hasta que los materiales nuevos
  // hayan adquirido sus referencias. Liberar todo al acabar este cuadro.
  this.pendingRelease?.()
  const entry=this.scene?this.passage.take(game.entrance):null
  this.pendingRelease=this.detach(true)
  const {m,s}=game.sector,q=this.quality=game.prefs.quality??1
  this.native=!!game.prefs.native
  this.resize()
  this.gl.shadowMap.enabled=q===2;this.gl.shadowMap.type=T.PCFSoftShadowMap
  const pending=this.upcoming
  if(pending&&pending.q===q&&game.sector.index===pending.index&&game.file.route===pending.route){
    this.scene=pending.scene;this.world=pending.world;this.fx=pending.fx;this.fire=pending.fire
    this.upcoming=null
  }else{
    this.discardNext()
    this.scene=new T.Scene()
    this.world=buildWorld(this.scene,m,s,game.file.route,q)
    this.fx=bursts(this.scene)
    this.fire=new T.PointLight(0xffb567,0,3);this.scene.add(this.fire)
  }
  this.scene.add(this.camera)
  this.bays=bays(this.scene,game)
  this.passage=vestibule(this.scene,game,entry)
  this.obscurant=smokeScreen(this.scene)
  this.spent=null
  this.platform=rostrum(this.scene,game)
  this.breakables=breakables(this.scene,game)
  this.medic=firstAid(this.scene,game)
  this.props=kit(this.scene,this.world.weather)
  this.zero=partner(this.scene,this.camera)
  this.squad=squad(this.scene,game)
  this.optics=sensorBatch(this.scene,q)
  this.crowd=evacuation(this.scene,game,!!this.world.rain)
  this.rounds=ballistics(this.scene,q,this.fx,q?this.world.spill:null)
  // Conservar el equipo de Vector entre sectores. Sólo cambia la luz
  // incidente. Se libera al volver al inicio, junto con las tres armas.
  if(!this.hand)this.hand=makeHands(this.camera,q)
  else this.hand.update({weapon:game.weapon,aim:game.aim,cover:1},0,0)
  this.drawnWeapon=-1
  this.sparks=[];this.units=[];this.walls=[];this.missiles=new Map()
  this.instruments=controls(this.scene,game,q)
  this.breaker=breaker(this.scene,game,q)
  this.guard=redoubt(game,q)
  this.coverPlate=this.guard.root
  this.camera.add(this.coverPlate)
  this.world.bind(this.scene)
  this.setBounce(game.prefs.bounce!==false)
  this.sync(game)
  this.compile(this.scene,q)
 }
 compile(scene,q){
  // Preparar también los materiales ocultos de munición y la mano.
  // Usar el formato del pase de escena para no compilar la variante SDR
  // que jamás se dibuja en los perfiles con profundidad.
  const prev=this.gl.getRenderTarget()
  const depth=this.lens.depthPass(this,q)
  try{
   if(depth)this.gl.setRenderTarget(depth)
   this.gl.compile(scene,this.camera)
  }finally{this.gl.setRenderTarget(prev)}
 }
 sync(g){
  for(const u of g.units)if(!this.units[u.id]){
    const a=makeActor(u.kind,u.variant,this.quality,u.loadout)
    if(a.weather)a.weather(!!this.world.rain)
    if(a.optic)this.optics.equip(a,u.kind)
    this.scene.add(a.root);this.units[u.id]=a
    if(this.quality===2)a.root.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true})
    if(u.kind==='guard'){
      a.load=new T.Group();a.carry.add(a.load);this.props.charge(a.load)
      a.load.position.set(0,.035,.195);a.load.visible=false
    }
    if(u.kind==='boss'){
      const shield=barrierField()
      a.root.add(shield);a.shield=shield
    }
    this.world.bind(a.root)
  }
  for(const b of g.boxes)if(!this.walls[b.owner]){
   this.walls[b.owner]=this.props.barrier(b)
   this.world.bind(this.walls[b.owner].body)
  }
 }
 detach(keepHand=false){
  if(!this.scene)return
  const {scene,optics,crowd,rounds,world,hand,zero,squad,instruments,breaker,walls,units,fx,props,guard,platform,breakables:panels,bays:launchers,passage,obscurant,medic}=this
  this.camera.remove(this.coverPlate)
  if(!keepHand){this.camera.remove(hand.root);this.hand=null}
  this.camera.removeFromParent()
  this.scene=null
  return ()=>{
   medic.dispose();guard.dispose();launchers.dispose();passage.dispose();obscurant.dispose();panels.dispose();platform.dispose()
   instruments?.dispose();breaker.dispose()
   optics.dispose();crowd.dispose();rounds.dispose()
   world.dispose();if(!keepHand)hand.dispose();zero.dispose();squad.dispose()
   for(const wall of walls)wall?.dispose()
   for(const rig of units)rig.dispose()
   fx.dispose();props.dispose();scene.clear()
  }
 }
 closeTitle(){
  this.title?.dispose();this.title=null
 }
 drawTitle(prefs,age){
   if(!this.title){
     this.quality=prefs.quality
     this.native=prefs.native
     this.resize()
     this.gl.shadowMap.enabled=this.quality===2
     this.gl.shadowMap.type=T.PCFSoftShadowMap
     this.title=agentPortrait(this,true)
   }
   if(this.title.draw(prefs,age,false))return this.title.mark
 }
 closeMenu(){
   this.menu?.dispose();this.menu=null
 }
 drawMenu(page,prefs,age){
   if(this.menu?.page!==page){
     this.closeMenu()
     // Al entrar desde la pausa o el resumen, soltar su decorado primero.
     this.portrait?.dispose();this.portrait=null
     if(!this.scene){
       this.quality=prefs.quality;this.native=prefs.native
       this.resize()
       this.gl.shadowMap.enabled=this.quality===2
       this.gl.shadowMap.type=T.PCFSoftShadowMap
     }
     this.menu=agentPortrait(this,false,page)
   }
   return this.menu.draw(prefs,age,false)
 }
 clear(){
  this.closeMenu()
  this.closeTitle()
  this.portrait?.dispose();this.portrait=null
  this.discardNext()
  this.pendingRelease?.()
  this.pendingRelease=null
  this.detach()?.()
 }
 vectorPortrait(g,age,end){
   const page=end?(g.file.finished?'result':'practice'):'pause'
   if(this.portrait?.page!==page){
     this.portrait?.dispose()
     this.portrait=agentPortrait(this,false,page)
   }
   this.portrait.draw(g,age,end)
 }
 render(g,dt,events){
  this.sync(g)
  this.bays.update();this.platform.update();this.passage.update()
  this.breakables.update(g,dt,events)
  this.medic.update(g,dt)
  this.obscurant.update(g)
  if(g.smoke){
    if(!this.spent){
      this.spent=new T.Group();this.props.charge(this.spent,'smoke')
      this.scene.add(this.spent);this.world.bind(this.spent)
    }
    const {x,z,age}=g.smoke
    const t=g.reduced?1:Math.min(age/.46,1),roll=1-(1-t)**2
    this.spent.visible=true
    this.spent.position.set(x,.078+.082*(1-roll)+.052*Math.abs(Math.sin(t*6.283))*(1-t),z+.167*roll)
    this.spent.rotation.set(roll*Math.PI*.5,.72+roll*1.8,.08*(1-t),'YXZ')
  }else if(this.spent)this.spent.visible=false
  const {camera,world,scene,hand}=this,t=g.t
  camera.position.copy(g.camera)
  // Al agotarse el blindaje el visor cede hacia el hombro. No
  // desplazar el punto de mira de la simulación ni alterar reintentos.
  const collapse=g.fallSide&&!g.reduced?T.MathUtils.smoothstep(g.transition,0,.68):0
  camera.position.y-=.34*collapse
  const b=g.plate,low=g.reduced||g.phase!=='fight'?0:T.MathUtils.smoothstep(g.cover,.38,.98)
  const jolt=b.shock*low,step=b.age<b.duration?Math.sin(Math.PI*b.age/b.duration):0
  const roll=low*(.012*Math.sin(t*4.8)+.017*Math.sign(g.shelter.lean))-.026*b.side*jolt+.052*step*Math.sign(b.to-b.from)
  camera.rotation.set((g.tilt||0)-.117*collapse-.022*jolt,g.turn||0,.112*collapse*(g.fallSide||0)+roll,'YXZ')
  this.coverFocus=low*(.59+.13*jolt)
  camera.updateMatrixWorld(true)
  world.update(g.reduced?0:t,dt,g.progress,g.file.finished&&g.sector.job==='off'?(g.reduced?3:g.transition):0,g,events)
  this.zero.update(g,t,dt)
  this.squad.update(g,dt,events)
  const task=g.phase==='task'
  const walking=!!g.exit&&!g.reduced
  const lower=walking?T.MathUtils.smoothstep(g.transition,0,.48):collapse
  hand.root.visible=!task&&(g.phase!=='clear'||walking&&!g.task&&lower<1)&&g.progress>.54
  if(hand.root.visible)hand.update({weapon:g.weapon,rain:this.world.rain,remaining:g.ammo[g.weapon],hp:g.hp,total:g.maxHP,injury:g.reduced||g.phase!=='fight'?null:g.injury,reduced:g.reduced,charge:g.ammo[g.weapon]/g.gun.cap,aim:g.brace>.01?g.blindAim||{x:g.shoulder,y:.44}:g.aim,blind:g.brace,reload:g.reload,cover:Math.max(g.cover,1-g.progress,lower),kick:g.reduced?0:g.kick},dt,g.reduced?0:t)
  if(hand.root.visible&&this.drawnWeapon!==g.weapon){this.drawnWeapon=g.weapon;this.world.bind(hand.root)}
  const {lean,depth,drop}=g.shelter
  // Desde abajo el canto cruza por encima de la línea de los ojos.
  // Al levantar la vista quedan libres las calles de los sabuesos.
  const withdrawn=task||g.phase==='clear'&&!walking
  this.coverPlate.visible=g.sector.waves.length>0&&!withdrawn&&g.progress>.69&&lower<1
  const rise=g.reduced?T.MathUtils.smoothstep(g.cover,.08,.9):g.cover
  const edge=.098-(drop-.37)*.33
  const setBack=1-T.MathUtils.smoothstep(g.progress,.69,1)
  this.coverPlate.position.set(-g.camera.x*g.progress,
    T.MathUtils.lerp(-.464-drop,edge,rise)-.72*(lower+setBack)+.011*jolt,-depth-g.camera.z*(1-setBack)*(1-lower))
  this.coverPlate.rotation.y=-lean*.15
  this.coverPlate.rotation.z=-roll
  this.coverPlate.updateWorldMatrix(true,true)
  // La misma fuente ilumina la escena y el espejo. Ocultar el arma
  // en el espejo no debe cambiar el número de luces de los materiales.
  this.fire.position.set(.32,-.14,-.59).applyMatrix4(camera.matrixWorld)
  this.fire.intensity=g.reduced?0:g.kick**3*2
  this.instruments?.update(g,dt)
  // La luz de inspección comparte el punto del fogonazo cuando se
  // baja el arma. Un solo programa para ambos estados de la escena.
  const inspect=this.instruments?.root.visible
  this.fire.color.setHex(inspect?0xd8eeff:0xffb567)
  if(inspect){
    this.fire.position.set(-.54+(g.reduced?0:.55*(g.aim.x-.5)),2.27,-1.23)
    this.fire.intensity=(g.reduced?1:Math.min(1,g.actionTime*5))*(4.23+.43*g.hold)
  }
  this.breaker.update(g,dt)
  const shield=g.bossShield
  for(const u of g.units){
    const rig=this.units[u.id],o=rig.root
    o.visible=u.fall<1&&u.leave<1.2&&(!u.bay||u.bay.open>.001||u.age>=0)
    if(!o.visible)continue
    o.position.set(u.x,u.y,u.z)
    o.rotation.y=u.rescued?(u.heading??Math.atan2(-u.x,-u.z)):Math.atan2(camera.position.x-u.x,camera.position.z-u.z)
    if(!u.friend&&u.hp){
      const focus=u.drawOn
      const bearing=focus?Math.atan2(focus.x-u.x,focus.z-u.z)-o.rotation.y:0
      const prev=rig.watch||0
      rig.watch=g.reduced?0:prev+((u.draw||0)*bearing-prev)*(1-Math.exp(-dt*(focus?24:13)))
      o.rotation.y+=rig.watch
    }
    if(u.bay&&u.inside)o.rotation.y=0
    const duty=dutyFacing(g,u,o)
    if(u.kind==='suspect')u.surrender=g.phase==='clear'?1:task?clamp(g.hold/.92):0
    rig.update(u,dt,g.reduced?0:g.shutdown&&!u.friend?u.age:t)
    if(duty&&rig.bones?.head){
      rig.bones.head.rotation.x+=duty.head
      rig.bones.head.rotation.y+=duty.look
    }
    if(rig.neck&&u.kind==='civil'){
      const crown=rig.neck.localToWorld((u.crown??=V()).set(0,.184,0))
      u.badge=g.project(crown.x,crown.y,crown.z)
    }
    if(!u.friend){
      if(u.sensorBias&&u.hp&&rig.bones?.head){
        const lag=g.reduced?1:1-Math.exp(-dt*14)
        rig.bias=(rig.bias||0)+(u.sensorBias-(rig.bias||0))*lag
        rig.bones.head.rotation.y+=.25*rig.bias
        rig.bones.head.rotation.z-=.11*rig.bias
      }
      const mark=u.scanning&&!u.drawOn&&!u.salvo&&!(u.flash>.01)&&!g.reduced&&u.hp&&!u.warn&&!u.stun?u.scanning:null
      if(!g.reduced&&u.hp&&rig.bones?.head&&u.kind!=='boss'){
        // El barrido nace en la óptica. Girar el cuello con amortiguación
        // sin mover el centro de impacto ni las plantas del robot.
        if(u.kind!=='hound'){
         const yaw=mark?Math.atan2(mark.x-u.x,Math.max(.75,mark.z-u.z))-o.rotation.y:0
         const scan=rig.scan??=0
         rig.scan=scan+(clamp(yaw,-.88,.88)-scan)*(1-Math.exp(-dt*11))
         rig.bones.head.rotation.y+=rig.scan
         const tap=t-u.flaskAt
         if(tap>=0&&tap<.35)rig.bones.head.rotation.y-=u.flaskSide*.22*Math.sin(tap/.35*Math.PI)
        }
        if(mark){
          const head=rig.bones.head
          head.localToWorld((u.sensorOrigin??=V()).set(0,u.kind==='guard'?-.031:0,u.kind==='hound'?.204:.17))
        }
      }
      // El fogonazo puede estar oculto entre disparos. La disponibilidad
      // depende del mecanismo, después de resolver el brazo del Centinela.
      if(u.hp)updateLegTargets(u,rig)
      const armed=u.hp>0&&!u.disarmed
      if(armed&&rig.muzzle)rig.muzzle.getWorldPosition(u.muzzle??=V())
      else u.muzzle=null
      if(rig.load){
        rig.load.visible=armed&&u.throwing>0
        if(rig.load.visible&&rig.payload!==u.payload){
          rig.payload=u.payload;rig.load.clear()
          this.props.charge(rig.load,u.payload);this.world.bind(rig.load)
        }
        if(armed){
          rig.load.getWorldPosition(u.grip??=V())
          rig.load.getWorldQuaternion(u.orientation??=new T.Quaternion())
        }else u.grip=u.orientation=null
      }
    }
    if(rig.shield){
      rig.shield.visible=shield&&u.hp>0&&!u.inside
      rig.shield.tick(dt,g.reduced)
    }
  }
  this.optics.update(g,this.units,camera.position)
  this.crowd.update(g,dt,events)
  for(const b of g.boxes)this.walls[b.owner].update(b,g.reduced)
  for(const [p,o] of this.missiles)if(!g.projectiles.includes(p)){scene.remove(o);this.missiles.delete(p)}
  for(const p of g.projectiles){
    if(!this.missiles.has(p)){
      const obj=new T.Group()
      scene.add(obj);this.missiles.set(p,obj)
      if(p.thrown)this.props.charge(obj,p.payload)
      else this.props.tracer(obj,p.pressure)
      this.world.bind(obj)
    }
    const o=this.missiles.get(p);o.position.copy(g.flight(p))
    // Mantener el núcleo incandescente pequeño al pasar junto al visor.
    if(!p.thrown)o.scale.setScalar(clamp((g.camera.z-o.position.z)*.58,.23,1))
    if(!g.reduced)this.rounds.streak(o.position,p)
    if(p.thrown){
      const age=g.reduced?0:p.age
      o.rotation.set(3*age,age*4.5,age*2)
      if(p.orientation)o.quaternion.premultiply(p.orientation)
    }
    else if(p.stray)o.lookAt(p.target.x,p.target.y,p.target.z)
    else if(p.pressure||!p.thrown&&g.cover>.54)o.lookAt(2*o.position.x-p.x,2*o.position.y-p.y,2*o.position.z-p.z)
    else o.lookAt(g.plate.x+p.endX,1.51,-.43)
  }
  this.guard.update(g)
  for(const event of events){
    const {name,u,p,b}=event
    if(name==='block'&&!u&&event.surface!=='field'){
      const point=this.guard.dent(event)
      if(!g.reduced){
        const metal=['steel','alloy'].includes(event.surface)
        if(metal)this.fx.emit(point,false,event.shatter?15:4)
        this.rounds.impact(point,'cover',event)
        if(metal&&event.shatter)for(const side of [-1,1])this.rounds.impact(point.clone().add(V(side*.31,.05,0)),'cover')
      }
      continue
    }
    if(g.reduced)continue
    if(name==='medkit'){
      const point=V().copy(event.at);point.z+=.032
      this.fx.emit(point,true,7);this.rounds.impact(point,'metal')
      continue
    }
    if(name==='blast'&&event.at){
      const hit=V().copy(event.at)
      this.fx.emit(hit,false,9)
      this.rounds.blast(hit,'charge')
      continue
    }
    if(name==='shatter'){
      const hit=V().copy(event.at)
      this.fx.emit(hit,event.surface==='glass',event.destroyed?19:6)
      this.rounds.impact(hit,event.surface==='glass'?'cover':'metal')
      continue
    }
    if(name==='shot'&&hand.muzzle){
      const {x,y}=event.point
      const from=hand.muzzle.getWorldPosition(V()),to=V(2*x-1,1-2*y,0).unproject(camera)
      this.rounds.flash(from,'player',event.weapon===2?1.44:event.weapon===1?.82:1)
      to.sub(camera.position).normalize().multiplyScalar(event.range??7).add(camera.position)
      this.rounds.trace(from,to,'player',event.weapon)
    }
    if(p&&name==='throw'&&!p.thrown)this.rounds.flash(p,'machine',p.pressure?.47:p.loadout===3?1.33:1)
    if(event.aux)this.fx.emit(V().copy(event.aux),true,30)
    if(u&&['kill','hit'].includes(name)){
      const contact=event.impact?this.units[u.id].root.localToWorld(V().copy(event.impact)):V(u.x,u.y+(event.critical?u.weak:u.height*.47),u.z+.23)
      this.fx.emit(contact,name==='hit',name==='hit'?event.detached?24:11:44)
      if(name==='kill')this.rounds.blast(contact,u.kind)
      else this.rounds.impact(contact,event.detached?'plate':'metal')
      if(event.detached)this.fx.emit(contact,false,17)
    }
    if(b){
      const point=V(b.x+(b.hitX??0),(b.hitY??.67)+(b.base??0),b.z+(b.hitZ??.14)+.042)
      if(['steel','alloy'].includes(b.surface))this.fx.emit(point,false,b.hp?5:15)
      this.rounds.impact(point,'plate',b)
    }
    if(p&&name==='intercept'){
      const point=V().copy(g.flight(p))
      if(p.payload){
        this.fx.emit(point,p.payload==='smoke',12);this.rounds.impact(point,'metal')
      }else{
        this.fx.emit(point,false,45);this.rounds.blast(point,'charge')
      }
    }
    if(name==='block'&&u){
      const aim=V(2*event.point.x-1,1-2*event.point.y,0).unproject(camera).sub(camera.position).normalize()
      const center=V(u.x,u.y+fieldHeight,u.z)
      const surface=new T.Ray(camera.position,aim).intersectSphere(new T.Sphere(center,fieldRadius),V())
      const point=surface||center.addScaledVector(aim,-fieldRadius)
      this.units[u.id]?.shield?.pressure(point)
      this.fx.emit(point,true,16);this.rounds.impact(point,'shield')
    }else if(name==='block'){
      const point=V((event.point.x-.5)*2.84,-.18,-1.436).applyMatrix4(camera.matrixWorld)
      this.fx.emit(point,true,15);this.rounds.impact(point,'shield')
    }
  }
  this.fx.update(dt)
  this.world.flash(this.fx.lamp,g.boxes)
  this.rounds.update(g,dt)
  this.draw(g)
 }
 draw(g){
  try{
   this.world.rays.draw(this,g)
   this.world.trace(this.world.rays.grid)
   this.air(this.world,this.camera,g.sector.m,g.file.route,this.quality)
   this.lens.render(this,this.quality!==0,false,g.reduced?0:g.t,g.reduced?0:g.hit*.3,g.aim,this.quality)
  }finally{
   this.pendingRelease?.()
   this.pendingRelease=null
  }
 }
}
