const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
export const legDamage=u=>Math.max(u.damage.legL,u.damage.legR,u.damage.rearL||0,u.damage.rearR||0)
const isLeg=zone=>zone.startsWith('leg')||zone.startsWith('rear')

// Tomar los anclajes DESPUÉS de la IK. Guardar puntos, no referencias
// a la escena. La lógica puede avanzar varios pasos entre dos imágenes.
function anchor(out,node,y=0,z=0){
  node.updateWorldMatrix(true,false)
  const m=node.matrixWorld.elements
  out.x=m[12]+m[4]*y+m[8]*z
  out.y=m[13]+m[5]*y+m[9]*z
  out.z=m[14]+m[6]*y+m[10]*z
}
export function updateLegTargets(u,rig){
  const {head,limbs}=rig.bones,boss=u.kind==='boss',pup=u.kind==='hound',air=u.kind==='drone'
  const pose=u.hitRig??={legs:[],arms:[],eye:{}}
  pose.age=u.age;pose.drop=u.drop;pose.y=u.y
  rig.root.updateWorldMatrix(true,false)
  const m=rig.root.matrixWorld.elements
  pose.cos=m[0];pose.sin=m[8]
  if(boss){
    pose.optic=rig.optic.parent?.parent===rig.bones.body
    if(pose.optic)anchor(pose.eye,rig.optic)
    for(const {side,tool} of rig.bones.tools){
      const arm=pose.arms[side<0?0:1]??={zone:side<0?'armL':'armR',shoulder:{},elbow:{},wrist:{}}
      arm.visible=tool.visible&&u.damage[arm.zone]<1
      if(!arm.visible)continue
      anchor(arm.shoulder,tool,-.095,-.19)
      anchor(arm.elbow,tool,0,.34)
      anchor(arm.wrist,tool,0,.99)
    }
  }else{
    pose.optic=true
    anchor(pose.eye,head,pup?.012:air?0:-.031,pup?.156:air?.097:.124)
  }
  if(air)return
  for(let i=0;i<limbs.length;i++){
    const l=limbs[i],shin=l.shin||l.lower,s=l.side<0?'L':'R'
    if(l.arm){
      const arm=pose.arms[i]??={zone:'arm'+s,shoulder:{},elbow:{},wrist:{}}
      arm.visible=l.arm.visible&&u.damage[arm.zone]<1
      if(arm.visible){
        anchor(arm.shoulder,l.arm)
        anchor(arm.elbow,l.fore)
        anchor(arm.wrist,l.hand||rig.carry)
      }
    }
    const leg=pose.legs[i]??={zone:(l.fore===-1?'rear':'leg')+s,hip:{},knee:{},foot:{}}
    leg.visible=shin.visible&&u.damage[leg.zone]<1
    if(!leg.visible)continue
    anchor(leg.hip,l.thigh||l.upper)
    anchor(leg.knee,shin)
    anchor(leg.foot,l.foot||l.boot||l.pad)
  }
}

export function currentPose(u){
  const p=u.hitRig
  return p&&u.age-p.age<=.067&&u.age>=p.age&&Math.abs(u.drop-p.drop)<.12&&Math.abs(u.y-p.y)<.25?p:null
}

// Distancia de entrada del rayo (rx,ry,-1) a la cápsula. Se ordenan las
// cuatro patas por profundidad, incluso si el perro cruza de perfil.
function capsule(cam,rx,ry,a,b,r){
  const x=a.x-cam.x,y=a.y-cam.y,z=a.z-cam.z
  const i=b.x-a.x,j=b.y-a.y,k=b.z-a.z
  const nn=rx*rx+ry*ry+1,vn=i*rx+j*ry-k,an=x*rx+y*ry-z
  const den=(i*i+j*j+k*k)*nn-vn*vn
  const t=den<1e-9?0:clamp((vn*an-(i*x+j*y+k*z)*nn)/den,0,1)
  const d=(an+t*vn)/nn
  const h=r*r-(x+i*t-d*rx)**2-(y+j*t-d*ry)**2-(z+k*t+d)**2
  return h>=0&&d>0?d-Math.sqrt(h/nn):Infinity
}
function onRig(g,u,q,aim,pose){
  const cam=g.camera,scale=q.d/(cam.z-u.z)
  const rx=(aim.x-.5)*scale*16/9,ry=(.5-aim.y)*scale
  const boss=u.kind==='boss',pup=u.kind==='hound'
  const pad=(g.prefs.assist?.045:.012)+(g.gun.spread>.04?.036:0)
  const width=(boss?.19:pup?.058:.084)+pad
  let first=Infinity,zone
  if(pose.optic){
    const radius=(boss?.125:u.kind==='drone'?.079:pup?.113:.106)+pad
    first=capsule(cam,rx,ry,pose.eye,pose.eye,radius)
    zone='head'
  }
  for(const leg of pose.legs){
    if(!leg.visible||u.damage[leg.zone]>=1)continue
    const at=Math.min(capsule(cam,rx,ry,leg.hip,leg.knee,width),
      capsule(cam,rx,ry,leg.knee,leg.foot,width))
    if(at<first){first=at;zone=leg.zone}
  }
  // La mano de apoyo cruza el centro al preparar una granada. Reservar
  // el corredor de tiro del núcleo y la óptica, también al usar pinza.
  const sensor=first!==Infinity&&zone==='head'
  if(!sensor&&pose.arms.length&&Math.abs(aim.x-q.x)*q.d*16/9>(g.prefs.assist?.16:.118)){
    for(const arm of pose.arms){
      if(!arm.visible||u.damage[arm.zone]>=1)continue
      const at=Math.min(capsule(cam,rx,ry,arm.shoulder,arm.elbow,(boss?.263:.085)+pad),
        capsule(cam,rx,ry,arm.elbow,arm.wrist,(boss?.175:.066)+pad))
      if(at<first){first=at;zone=arm.zone}
    }
  }
  if(first===Infinity)return null
  const x=cam.x+rx*first-u.x,z=cam.z-first-u.z
  return {zone,optic:zone==='head',impact:{
    x:pose.cos*x-pose.sin*z,y:cam.y+ry*first-u.y,z:pose.sin*x+pose.cos*z
  }}
}
// Las coordenadas del punto de entrada están en la raíz del modelo, que
// mira a la cámara. Proyectar también la profundidad de la carcasa evita
// correr la chispa hacia fuera en los carriles laterales.
export function impactPoint(g,u,q,aim,nominal=true){
  const pose=currentPose(u)
  if(pose){
    const match=onRig(g,u,q,aim,pose)
    if(match)return match
  }
  if(!nominal)return null
  const zCam=g.camera.z-u.z,range=Math.hypot(zCam,g.camera.x-u.x)
  const x=(aim.x-q.x)*q.d*16/9*zCam/range
  // La retícula ya bajó con el torso. Clasificar en la pose de pie y
  // devolver el contacto a su altura actual, sin hundirlo en el suelo.
  const y=(q.y-aim.y)*q.d+u.weak-u.duck*.40
  const side=x<0?'L':'R',s=x<0?-1:1
  let zone,z,xMin,xMax,bottom,top
  const body=(part,cx,rx,cy,ry,depth)=>{
    zone=part;xMin=cx-rx;xMax=cx+rx;bottom=cy-ry;top=cy+ry;z=depth
  }
  if(u.kind==='guard'){
    const drop=u.duck*.31
    if(y>=1.5-u.duck*.4&&Math.abs(x)<.245)
      body('head',0,.135,1.64-u.duck*.4,.135,.15)
    else if(y<=.92-drop)body('leg'+side,.17*s,.098,.5-drop/2,.42-drop/2,.13)
    else if(Math.abs(x)>.195)body('arm'+side,.278*s,.087,1.28-drop,.21,.24)
    else body('core',0,.195,1.25-drop,.27,.18)
  }else if(u.kind==='drone'){
    if(Math.abs(x)>.218)body('rotor'+side,.4*s,.138,0,.056,.31)
    else body('core',0,.185,0,.125,.19)
  }else if(u.kind==='hound'){
    if(y<.464)body('leg'+side,.22*s,.075,.31,.226,.32)
    else if(y>.575&&Math.abs(x)<.36)body('head',.156*s,.14,.67,.142,.41)
    else body('core',0,.345,.6,.12,.23)
  }else{
    if(y<1.58)body('leg'+side,1.16*s,.25,.96,.83,.7)
    else if(Math.abs(x)>1.04)body('arm'+side,1.365*s,.26,2.18,.285,.52)
    else body('core',0,.68,2.36,.68,.66)
  }
  // El blindaje suelto no deja un hueco. Un miembro perdido sí, y no
  // debe interceptar el tiro dirigido a una segunda máquina detrás.
  if(pose&&(isLeg(zone)||zone.startsWith('arm')))return null
  if(u.damage[zone]>=1&&zone!=='core'&&zone!=='head')return null
  const drop=u.drop||0,scale=1-z/range,yCam=g.camera.y-u.y+drop
  const contact=clamp(yCam+(y-yCam)*scale,bottom,top)-drop
  return {zone,impact:{x:clamp(x*scale,xMin,xMax),y:u.kind==='drone'?contact:Math.max(.045,contact),z}}
}

// Un corte de alimentación, de mira o de actuador cancela el plan en
// curso, nunca un proyectil que ya salió del emisor.
function interrupt(g,u){
  u.warn=u.throwing=u.flash=u.draw=0
  u.alert=false
  u.payload=u.salvo=u.drawOn=null
  if(g.lockOn?.u===u){g.lockOn=null;g.replyIn=1.04}
  if(g.patrol?.caller===u)g.patrol.caller=null
  u.next=Math.max(1.13,u.next)
}

// Perder un apoyo interrumpe incluso una carga o un cruce entre parapetos.
// Un guardia necesita ambas manos para el arma, mientras que las torretas
// del jefe son independientes y pueden seguir operando desde el suelo.
function sever(g,u,zone){
  const d=u.damage,ground=isLeg(zone)||zone.startsWith('rotor')
  if(ground&&!u.grounded){
    u.grounded=true
    if(u.kind==='drone')u.fallHeight=u.y
  }
  if(u.kind!=='boss'||d.armL>=1&&d.armR>=1){
    if(!u.disarmed)u.offlineIn=1.7
    u.disarmed=true
    u.stun=Math.max(u.stun,u.offlineIn)
  }
  if(u.disarmed||u.grounded){
    u.vx=u.vz=u.run=u.charge=u.advance=0
    u.crossing=u.order=null
  }
  u.muzzle=null
  if(g.squad?.u===u&&u.disarmed)g.squad=null
}

export function settle(u,dt){
  if(u.grounded){
    const progress=u.collapse=Math.min(1,u.collapse+dt/.45)
    if(u.kind==='drone'){
      // Con un lateral sin hélices no queda sustentación ni órbita.
      const t=1.7-u.offlineIn+dt
      u.y=Math.max(.18,u.fallHeight-4.905*t*t)
    }else{
      const d=u.damage
      const both=(d.legL>=1)+(d.legR>=1)+(d.rearL>=1)+(d.rearR>=1)>1
      const depth=u.kind==='guard'?(both?.64:.52):u.kind==='hound'?(both?.29:.22):(both?.67:.45)
      u.drop=Math.min(u.drop+dt*2.25,depth*progress*progress*(3-2*progress))
      u.duck*=Math.exp(-11*dt)
    }
  }
  if(u.disarmed)u.offlineIn=Math.max(0,u.offlineIn-dt)
}

export function registerImpact(g,u,q,point=impactPoint(g,u,q,g.aim)){
  if(!point)return 0
  const {zone,impact}=point,d=u.damage
  u.impact=impact
  u.hit=1;u.zone=zone;u.serialHit++
  const initial=d[zone],rotor=zone.startsWith('rotor')
  const strength=rotor?1:u.kind==='boss'?.22:.55
  d[zone]=Math.min(1,initial+strength*g.gun.damage)
  // Sólo se paga el deterioro nuevo. La preparación de una señal ya
  // visible no retrocede al golpear la chapa de un mecanismo intacto.
  if(d[zone]>initial){
    if(zone==='head')u.sensorBias=(Math.sign(impact.x)||u.sign)*d.head
    const delay=zone==='core'?.39:zone==='head'?.32:zone.startsWith('arm')?.25:.16
    if(!u.alert)u.next+=delay*(d[zone]-initial)
  }
  if(initial<1&&d[zone]===1){
    u.breakSerial=u.serialHit
    interrupt(g,u)
    if(zone==='core'){
      u.stun=Math.max(u.stun,.34)
      u.next=Math.max(u.next,1.35)
    }
    // El efecto se aplica al romper la pieza. Repetir sobre la misma zona
    // no puede encadenar interrupciones indefinidas.
    if(zone==='head'){
      u.stun=Math.max(u.stun,.58)
      u.blindAt=u.attacks
    }
    if(zone.startsWith('arm')||rotor){
      u.stun=Math.max(u.stun,.42)
    }
    if(isLeg(zone))u.next+=.47
    if(rotor||zone.startsWith('arm')||isLeg(zone))sever(g,u,zone)
  }
  return rotor?Math.max(1,g.gun.damage-1):g.gun.damage
}
