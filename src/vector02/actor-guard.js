import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'

const {clamp,smoothstep}=MathUtils
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
const arc=Math.PI*2

// El torso sigue la orden de la patrulla. Las plantas conservan la huella
// hasta transferir la carga a la otra pierna, incluso al girar para disparar.
export function guardMotion({stance,lead,limbs},scale,id){
 const inverse=new Matrix4(),level=new Quaternion(),hip=new Vector3(),goal=new Vector3()
 const feet=limbs.map(()=>({plant:new Vector3(),last:new Vector3(),brace:new Vector3(),q:-1,yaw:0}))
 const reach=.871*scale,sole=.105*scale
 let lastX=0,lastZ=0,heading=0,ready=false,cycle=0,power=0,pace=0,base=0
 let forwardX=0,forwardZ=0,spin=0,width=0,stagger=0,serial=0,clock=1,side=0
 let leg=false,head=false,arm=false,turning=0,driveSpeed=0,weight=0,release=0
 const motion={phase:0,drift:0,lean:0,sink:0,twist:0,strike:0,flinch:0,drive,prepare,place,kneel}
 function drive(s,root,dt,t){
   const {x,y,z}=root.position,yaw=root.rotation.y
   const reset=!ready||!t||dt<=0||Math.hypot(x-lastX,z-lastZ)>.84
   const dx=reset?0:x-lastX,dz=reset?0:z-lastZ,angle=reset?0:turn(yaw-heading)
   const travel=Math.hypot(dx,dz,.28*angle),speed=travel/Math.max(dt,.0001)
   heading=yaw;lastX=x;lastZ=z;base=y+sole;ready=!!t
   if(reset){
     cycle=(id*.39+.08)%1
     for(const f of feet)f.q=-1
     motion.drift=power=clock=side=turning=driveSpeed=weight=release=0
     serial=0
   }
   const damage=s.damage,broken=(damage?.legL>=1||damage?.legR>=1)
   const lost=broken||damage?.armL>=1||damage?.armR>=1
   motion.down=broken?(s.collapse??1):0
   motion.disabled=lost
   // Un redibujo en pausa (dt=0) no devuelve la mano a un arma suelta.
   const age=t?1.7-(s.offlineIn??1.7):1
   release=lost?Math.min(1,Math.max(0,age*3.25,release+(t?dt*3.25:1))):0
   motion.release=smoothstep(release,0,1)
   const sprint=smoothstep(speed,.2,3.7)
   pace=.43+.59*sprint
   cycle=(cycle+travel/pace)%1
   const moving=smoothstep(speed,.034,.58)
   power+=(moving-power)*(1-Math.exp(-dt*21))
   forwardX=travel>1e-6?dx/travel:0
   forwardZ=travel>1e-6?dz/travel:0
   spin=travel>1e-6?angle/travel:0
   const lateral=(forwardX*Math.cos(yaw)-forwardZ*Math.sin(yaw))*power
   motion.drift+=(lateral-motion.drift)*(1-Math.exp(-dt*12))
   // El torso anticipa un giro. La inercia de frenada se amortigua
   // independientemente de la frecuencia de actualización de la pantalla.
   const longitudinal=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/Math.max(dt,.0001)
   const response=1-Math.exp(-dt*11)
   turning+=(clamp(angle/Math.max(dt,.001),-4,4)-turning)*response
   weight+=(clamp((longitudinal-driveSpeed)*.38,-1,1)-weight)*response
   driveSpeed+=(longitudinal-driveSpeed)*response
   motion.pitch=.069*weight+.046*power-.036*motion.down
   motion.look=.061*turning
   motion.phase=cycle*arc-id
   const post=s.post||s.lane||lead
   const cover=s.shield?.hp?1:0
   const push=s.order?.type==='counter'?1:s.advance||0
   const brace=Math.max(s.warn||0,s.draw||0,s.salvo?1:0)
   const injured=(s.damage?.legL||0)-(s.damage?.legR||0)
   width=.178+.014*(id%4)+.026*cover+.027*(s.duck||0)-.04*power+.064*Math.abs(lateral)
   pace*=1-.32*Math.abs(lateral)
   stagger=(.088+.032*((id+1)%3)+.044*brace)*(1-.71*power)
   // Un golpe lateral lanza el hombro atrás. La rodilla dañada cede
   // y el peso se recupera sobre el apoyo opuesto después del rebote.
   if(t&&s.serialHit>serial){
     serial=s.serialHit;clock=0
     side=s.zone?.endsWith('L')?-1:s.zone?.endsWith('R')?1:clamp((s.impact?.x||0)*6,-1,1)
     leg=!!s.zone?.startsWith('leg');arm=!!s.zone?.startsWith('arm');head=s.zone==='head'
   }
   clock+=Math.min(.06,dt)
   const impulse=serial&&clock<.6?Math.exp(-clock*8.5)*Math.sin(25*clock)*1.66:0
   const sway=Math.sin(cycle*arc)*power*lead
   const plant=Math.pow(Math.cos(cycle*arc),8)*power
   motion.strike=impulse
   motion.flinch=impulse*side*(head?.54:arm?.14:.066)
   motion.twist=impulse*side*(arm?.36:leg?.092:.195)
   const settle=(s.gallery?.046:cover?.03:.008)+.018*(id%3)
   const sink=settle+.022*brace+.014*power+.032*plant+
     .038*Math.abs(injured)+Math.max(0,impulse)*(leg?.091:.04)
   // Comprimir el final del recorrido cuando coinciden agachada, marcha
   // e impacto. Mantener la óptica dentro del volumen jugable de la cabeza.
   motion.sink=sink<.064?sink:.064+.028*Math.tanh((sink-.064)/.028)
   motion.lean=post*(cover?.042:.018)*(1-.52*power)+.036*sway+.034*injured-.031*side*impulse
   motion.bank=post*(cover?.094:.038)*(1-.62*brace)-.064*motion.drift+.05*impulse*side-.019*turning
   motion.yaw=lead*(.17+.034*(id%3))*(1-.68*brace)+post*.101*power+.035*turning
   motion.driveZ=.028*push+.017*brace-.058*impulse+.027*weight
   motion.rise=.019*plant-.012*weight
   // La primera reacción es perder carga. Al intentar estabilizarse
   // mira la junta y cruza la única mano útil hacia el cableado roto.
   const missing=Number(damage?.armR>=1)-Number(damage?.armL>=1)
   const braceArm=missing*(1-motion.down)*smoothstep(age,.09,.49)
   motion.reach=Math.abs(braceArm)*(1-.41*smoothstep(age,1.14,1.66))
   motion.look+=.43*braceArm*(1-smoothstep(age,.87,1.36))
   motion.bank-=.121*braceArm
   motion.twist+=.17*braceArm
   motion.pitch+=.13*Math.abs(braceArm)
   motion.lean-=.034*braceArm
   return power
 }
 function prepare(){
   stance.updateWorldMatrix(true,false)
   level.setFromRotationMatrix(inverse.extractRotation(stance.matrixWorld)).invert()
   inverse.copy(stance.matrixWorld).invert()
 }
 function kneel(i,start,end){
   // Tras perder el pistón inferior sólo queda el fémur. La rótula
   // busca el piso sin estirar el eslabón al colapsar la cadera.
   const {side,shin}=limbs[i]
   hip.copy(start).applyMatrix4(stance.matrixWorld)
   const reach=.442*scale,dy=clamp(hip.y-base+.03*scale,-reach,reach)
   const yaw=heading+side*.39,span=Math.sqrt(Math.max(0,reach*reach-dy*dy))
   end.set(hip.x+span*Math.sin(yaw),hip.y-dy,hip.z+span*Math.cos(yaw)).applyMatrix4(inverse)
   shin.position.copy(end)
 }
 function place(i,start,end,limp){
   const {side,boot}=limbs[i],foot=feet[i],m=stance.matrixWorld
   const q=(cycle+(side===lead?.5:0))%1
   const swing=clamp((q-.48)/.52,0,1),blend=smoothstep(swing,0,1)
   const lift=Math.sin(Math.PI*swing)*power
   const landing=foot.q<0||q<foot.q
   goal.set(side*width,0,-side*lead*stagger).applyMatrix4(m)
   const vx=forwardX+(goal.z-m.elements[14])*spin,vz=forwardZ-(goal.x-m.elements[12])*spin
   const ahead=((swing?1:0)+.24-q)*pace*power/Math.max(1,Math.hypot(vx,vz))
   goal.x+=vx*ahead;goal.z+=vz*ahead
   const toe=side*(side===lead?.32:.104)*(1-.68*power)
   if(landing){
     foot.plant.copy(goal)
     foot.yaw=heading+toe
   }
   end.lerpVectors(foot.plant,goal,blend)
   end.y=base+lift*(.122-.045*limp)
   // Al frenar, acabar de apoyar sin seguir arrastrando la punta.
   if(foot.q>=0&&power<.07&&!landing)end.copy(foot.last).setY(base)
   // Al perder el apoyo opuesto, adelantar la otra planta una vez.
   // Guardar el punto inicial evita interpolar de nuevo en cada cuadro.
   const down=motion.down
   if(!down)foot.brace.copy(end)
   else{
     const mix=smoothstep(down,.03,.84)
     goal.set(side*.292,0,.43).applyMatrix4(m)
     goal.y=base+.092*Math.sin(Math.PI*mix)
     end.lerpVectors(foot.q<0?goal:foot.brace,goal,mix)
   }
   // El pie que cruza el pasillo no debe invadir el carril del otro.
   const nx=side*Math.cos(heading),nz=-side*Math.sin(heading)
   const margin=.095-(end.x-lastX)*nx-(end.z-lastZ)*nz
   if(margin>0){end.x+=nx*margin;end.z+=nz*margin}
   hip.copy(start).applyMatrix4(m)
   const dx=end.x-hip.x,dz=end.z-hip.z,dy=hip.y-end.y
   const radius=Math.sqrt(Math.max(0,reach*reach-dy*dy))
   const distance=Math.hypot(dx,dz)
   if(distance>radius){
     end.x=hip.x+dx*radius/distance;end.z=hip.z+dz*radius/distance
     end.y=Math.max(end.y,hip.y-reach)
     if(!swing)foot.plant.copy(end)
   }
   const curl=Math.min(lift,(end.y-base)/.102)
   foot.last.copy(end);foot.q=q
   end.applyMatrix4(inverse)
   boot.position.copy(end)
   boot.rotation.set(.31*curl*Math.cos(Math.PI*swing),heading+toe+turn(foot.yaw-heading-toe)*(1-blend),0,'YXZ')
   boot.quaternion.premultiply(level)
 }
 return motion
}
