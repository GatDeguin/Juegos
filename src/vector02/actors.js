import {sensor} from './plates.js'
import * as T from 'three'
import {firstPersonRig,patrolRig} from './actor-alloy.js'
import {passenger} from './actor-passenger.js'
import {warden} from './actor-warden.js'
import {dynamics} from './actor-dynamics.js'
import {houndMotion} from './actor-hound.js'
import {guardMotion} from './actor-guard.js'

const {smoothstep,clamp}=T.MathUtils
const unit=n=>clamp(Number(n)||0,0,1)
const ease=n=>smoothstep(n,0,1)

// La pose y el control de desplazamiento usan espacios distintos. El motor
// sitúa la raíz en el mundo y el actor resuelve su postura en metros.
function machine(kind,variant,loadout){
  const family=['guard','hound','drone'].indexOf(kind)
  const index=family+3*(variant%4)
  const rig=patrolRig(index,family===0?loadout:0)
  const root=new T.Group(),pivot=rig.root,side=variant%2?1:-1
  root.add(pivot)
  const pup=family===1,air=family===2
  const scale=air?[.582,.628,.611,.606][variant%4]:pup?.863:index===3?1:1.012
  pivot.scale.setScalar(scale)
  const toss={active:false,wind:0,flight:0}
  const hold=family===0?rig.carry:new T.Object3D()
  if(family!==0){
    pivot.add(hold)
    hold.position.set(0,pup?.116:-.15,pup?.41:.15)
  }
  const muzzle=rig.muzzle
  pivot.traverse(node=>{
    if(node.isMesh&&!node.material.transparent)node.castShadow=true
  })
  const spatial=new T.Vector3(),motion=air?{phase:0,drift:0}:(pup?houndMotion:guardMotion)(rig.bones,scale,variant)
  let lastX=0,lastZ=0,lastT=null
  function update(state,dt,t){
    const {warn=0,run=0,hit=0,fall=0,duck=0,throwing=0,flash=0}=state
    // Con movimiento reducido se conserva el apoyo al quedar fuera
    // de servicio. El descenso lógico ya llevó la carcasa al suelo.
    const impact=unit(hit),drop=!t&&state.grounded?0:ease(fall),brace=Math.max(duck,pup?.78*drop:drop)
    const stride=lastT!==null&&t!==lastT&&dt>0
    const sx=stride?(root.position.x-lastX)/dt:0
    const sz=stride?(root.position.z-lastZ)/dt:0
    const speed=Math.hypot(sx,sz)
    const running=(air?unit(Math.max(run,speed*.34)):motion.drive(state,root,dt,t))*(1-brace)
    if(stride&&air){
      motion.phase+=Math.min(.084,dt)*11.6*(.72+.43*running)
      motion.drift+=(clamp(sx*.45,-1,1)-motion.drift)*(1-Math.exp(-dt*12))
    }
    if(t===0)motion.drift=motion.phase=0
    lastX=root.position.x;lastZ=root.position.z;lastT=dt>0?t:null
    const safe=state.disarmed||motion.disabled
    const kick=safe?0:unit(flash)
    const aim=safe?0:(state.salvo?1:unit(Math.max(warn,state.draw||0)))*(1-drop)
    root.getWorldPosition(spatial)
    const centre=air?0:pup?.67:1.34
    const focus=state.drawOn,k=state.draw||0
    const pitch=clamp(Math.atan2(spatial.y+centre-1.58+.45*k,Math.max(1.35,
      Math.hypot(spatial.x-(focus?.x||0)*k,spatial.z-(focus?.z||0)*k))),-.36,.48)
    toss.active=!safe&&throwing>0&&throwing<1
    toss.wind=unit(throwing/.54)
    toss.flight=Math.max(0,(throwing-.54)*1.21)
    if(air){
      // El centro de flotación es la raíz. Limitar el desplazamiento de
      // la carcasa para mantener visible el captador bajo la retícula.
      const down=ease(state.collapse||0)
      const turn=(state.damage?.rotorL>=1?1:-1)*down
      const land=state.grounded?1-ease((spatial.y-.18)/.44):0
      motion.land=land
      pivot.position.set(.036*(1-down)*Math.sin(t*2.71+variant),-.34*drop+.075*land,0)
      pivot.rotation.set(-.61*drop-.25*down*(1-land),drop*.71*side+.56*turn,
        drop*2.11*side+turn*(.81-.77*land),'YXZ')
    }else{
      const roll=drop?ease((fall-.13)/.87):0
      const height=scale*(pup?.71-.19*brace:1.175-.31*brace)-(state.drop||0)*(1-roll)
      const gait=Math.sin(motion.phase+variant)*(pup?side:rig.bones.lead)
      const sink=pup?.25:.29
      const tilt=(pup?1.47:1.36)*roll
      // Primero ceden las rodillas. El eje de giro migra después desde
      // las plantas al flanco de la caja de transmisión sobre el piso.
      pivot.position.set(side*(pup?.18:.34)*roll+(pup?.009:.014)*running*gait,
        (height-.021*running*Math.abs(gait))*Math.cos(tilt)+sink*Math.sin(tilt),
        -.27*drop-.031*impact)
      pivot.rotation.set(-.08*impact-(pup?.036:.24)*roll,.21*side*roll,-tilt*side,'YXZ')
    }
    motion.signal=state.age===0&&t?state.duty?.arm||0:0
    rig.animate(t,aim,impact,variant,brace,running,kick,toss,pitch,state.damage,state.zone,motion)
  }
  return {root,carry:hold,muzzle,feet:rig.feet,update,bones:rig.bones,shutdown:rig.shutdown}
}

function contact(rig,width,depth,kind){
  const {root,feet}=rig,ev=kind==='boss',low=kind==='hound'
  const sole=Array.from({length:4},()=>new T.Vector3(0,0,0))
  const human=kind==='civil'||kind==='suspect'
  const radii=new T.Vector2(ev?.38:low?.137:.138,ev?.46:low?.154:.249)
  const plane=new T.Mesh(new T.PlaneGeometry(width,depth),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{sole:{value:sole},radii:{value:radii}},
    vertexShader:`
      varying vec2 tile,point;
      void main(){
        point=vec2(position.x,-position.y);
        tile=(uv-.5)*2.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 tile,point;
      uniform vec3 sole[4];
      uniform vec2 radii;
      void main(){
        float d=dot(tile,tile);
        float density=(exp(-3.9*d)*.42+exp(-11.*d)*.26)*(1.-smoothstep(.52,1.,d));
        for(int j=0;j<4;j++){
          vec2 p=(point-sole[j].xy)/radii;
          float contact2=dot(p,p);
          // Umbra corta en la huella y penumbra ancha en la baldosa.
          density+=sole[j].z*(.88*exp(-contact2*1.08)+.29*exp(-contact2*.29));
        }
        gl_FragColor=vec4(.001,.002,.005,min(.976,density));
        #include <colorspace_fragment>
      }`}))
  plane.rotation.x=-Math.PI/2
  plane.position.y=.014
  plane.name='Apoyo'
  plane.raycast=()=>{}
  root.add(plane)
  const inverse=new T.Matrix4(),local=new T.Vector3(),update=rig.update
  rig.update=(s,dt,t)=>{
    update(s,dt,t)
    root.updateWorldMatrix(true,false)
    inverse.copy(root.matrixWorld).invert()
    for(let j=0;j<feet.length;j++){
      const foot=feet[j]
      if(!foot.visible){
        // El apoyo pasa de la suela desprendida al extremo de la pierna.
        // Una vez en ragdoll ya no hay un objetivo de rodilla fijo.
        const leg=rig.bones.limbs[j],knee=leg.lower||leg.shin
        knee.getWorldPosition(local).applyMatrix4(inverse)
        sole[j].set(local.x,local.z,s.fall?0:.74*(1-smoothstep(local.y,ev?.18:.075,ev?.4:.22)))
        continue
      }
      foot.getWorldPosition(local).applyMatrix4(inverse)
      const offset=ev?.159:low?.053:.095
      sole[j].set(local.x,local.z+(ev||low?0:.045),(human?.53:1)*(1-smoothstep(local.y,offset,offset+.22)))
    }
  }
}

function release(root){
  const pool=new Set()
  root.removeFromParent()
  root.traverse(node=>{
    if(!node.isMesh||node.userData.batched)return
    if(node.isInstancedMesh)pool.add(node)
    pool.add(node.geometry)
    for(const mat of Array.isArray(node.material)?node.material:[node.material]){
      pool.add(mat)
      if(mat.normalMap?.userData?.garment)pool.add(mat.normalMap)
    }
  })
  for(const item of pool)item.dispose()
}

export function makeActor(kind,variant=0,quality=1,loadout=0){
  variant=Math.abs(variant|0)
  const human=kind==='civil'||kind==='suspect',boss=kind==='boss'
  const rig=human?passenger(kind,variant,quality):boss?warden(variant,quality):machine(kind,variant,loadout)
  const root=rig.root
  root.name=kind+' '+variant
  if(!human)rig.optic=sensor(rig,kind)
  if(kind==='guard')rig.keel=root.getObjectByName('VZ02/keel')
  if(!human)dynamics(rig,kind,variant,quality)
  if(kind!=='drone')contact(rig,boss?4.36:kind==='hound'?1.85:1.32,boss?3.61:kind==='hound'?1.96:1.42,kind)
  rig.update({},0,0)
  rig.dispose=()=>{
    // El bulto pertenece al lote de utilería compartido de la escena.
    rig.load?.removeFromParent()
    release(root)
  }
  return rig
}

export function makeHands(camera,quality=1){
  const rig=firstPersonRig()
  const root=rig.root
  camera.add(root)
  const update=({weapon=0,charge=1,aim,kick=0,reload=0,blind=0,cover=0,hp=5,total=5,remaining=15,injury=null,reduced=false,rain=false},dt,t)=>{
    const x=unit(aim?.x??.5),y=unit(aim?.y??.5)
    rig.animate(t,unit(kick),unit(cover),x,y,true,weapon,unit(reload),charge,remaining,hp,total,injury,reduced,rain,blind)
    // Mantener la línea de puntería al cambiar la relación de aspecto.
    const halfHeight=Math.tan(camera.fov*Math.PI/360)
    const width=halfHeight*camera.aspect
    root.position.x*=Math.min(1.27,width/.87)
    root.position.y*=halfHeight/.52
    root.rotation.y+=.045*(.5-x)
    root.updateMatrixWorld(true)
  }
  update({},0,0)
  return {root,muzzle:rig.muzzle,update,dispose:()=>release(root)}
}
