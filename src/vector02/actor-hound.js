import {MathUtils,Matrix4,Quaternion,Vector3} from 'three'

const {clamp,smoothstep}=MathUtils
const arc=x=>Math.atan2(Math.sin(x),Math.cos(x))
const tau=2*Math.PI

// La raíz nominal conserva el eje de impacto. El bastidor sigue la tangente
// del recorrido y la óptica puede rastrear a otra persona de forma independiente.
export function houndMotion({stance,limbs},scale,variant){
 const local=new Matrix4(),unroll=new Quaternion(),hip=new Vector3(),target=new Vector3()
 const feet=limbs.map(()=>({plant:new Vector3(),last:new Vector3(),yaw:0,q:-1,duty:.48}))
 const floor=.057*scale+.001,reach=.844*scale
 let yaw,eye,face,cycle=(variant%4)*.25,prior=0,lastX=0,lastZ=0
 let stride=0,directionX=0,directionZ=0,steer=0,power=0,ground=0,limit=0,duty=.48
 const motion={phase:0,turn:0,look:0,bank:0,crouch:0,bias:0,drive,prepare,place,kneel}
 function drive(s,root,dt,t){
   const {x,z}=root.position
   face=root.rotation.y
   ground=root.position.y+floor
   motion.down=s.grounded?s.collapse??1:0
   const d=s.damage
   // Una rotura de la grupa desplaza la masa hacia atrás; al ceder
   // ambas diagonales, el chasis queda paralelo al suelo.
   motion.pitch=motion.down*((d?.legL>=1||d?.legR>=1?1:0)-(d?.rearL>=1||d?.rearR>=1?1:0))
   if(!t){
     yaw=eye=undefined
     for(const f of feet)f.q=-1
     motion.turn=motion.look=motion.phase=motion.bank=motion.crouch=motion.bias=power=0
     return 0
   }
   // Una reposición en un corte o al reanudar puede superar de una
   // vez todo el recorrido de una pata. Reanclar sin inventar una zancada.
   const jump=Math.hypot(x-lastX,z-lastZ)>reach+Math.max(0,dt)*Math.hypot(s.vx||0,s.vz||0)
   const first=yaw===undefined||jump
   if(first)power=motion.bank=0
   const step=Math.max(.0001,dt),dx=first?0:x-lastX,dz=first?0:z-lastZ
   const vx=s.vx??dx/step,vz=s.vz??dz/step,speed=Math.hypot(vx,vz)
   const odometer=s.odometer??0
   const distance=first?0:Math.max(0,s.odometer==null?Math.hypot(dx,dz):odometer-prior)
   lastX=x;lastZ=z;prior=odometer
   let heading=face
   if(speed>.06){
     heading=Math.atan2(vx,vz)
     // Retroceder desde la carga aprovechando el mismo tren de apoyo.
     // No invertir las patas en mitad de un arco de persecución.
     const toward=Math.cos(heading-face)
     if(first?toward<-.4:Math.cos(heading-yaw)+1.38*toward<-.16)heading+=Math.PI
   }else if(!first&&s.run>.95&&!s.warn)heading=yaw
   const weighted=smoothstep(s.warn||0,.23,.81)
   heading+=arc(face-heading)*weighted*(1-smoothstep(speed,.08,1.8))
   if(first){
     yaw=heading;eye=face
     // La pose de preparación del shader se calcula en el origen.
     // No arrastrar sus apoyos hasta la compuerta de entrada.
     for(const f of feet)f.q=-1
   }
   const delta=s.grounded?0:arc(heading-yaw)
   const change=clamp(delta,-9.6*dt,9.6*dt)
   yaw+=change
   motion.turn=arc(yaw-face)
   const focus=s.hp&&!s.warn&&!s.stun?s.scanning:null
   const gaze=focus?Math.atan2(focus.x-x,focus.z-z):face
   eye+=arc(gaze-eye)*(1-Math.exp(-dt*(focus?11:21)))
   motion.look=clamp(arc(eye-yaw),-1.19,1.19)
   motion.bank+=(clamp(-change/step*.014,-.096,.096)-motion.bank)*(1-Math.exp(-dt*13))
   // El de punta prepara la embestida antes. Los laterales se cargan
   // sobre el hombro interior, sin rotar las huellas ni desviar la óptica.
   const flank=s.point?0:s.post||s.lane||0
   const lead=s.point?.31:.12,attack=smoothstep(s.warn||0,0,.76)
   const preload=s.grounded?.28:s.stun?.72:Math.max(attack,(s.charge||0)*.76,lead*(1-.66*power))
   const gain=1-Math.exp(-dt*(preload>motion.crouch?10:6))
   motion.crouch+=(preload-motion.crouch)*gain
   motion.bias+=(flank*(1-attack)*(.46+.54*(s.charge||0))-motion.bias)*gain

   // Cuentan metros y giro del chasis, no el reloj del vídeo. Al pivotar
   // sobre el sitio, las patas exteriores también deben despegar y recolocarse.
   const travel=Math.hypot(distance,change*.39)
   const rate=travel/step
   stride=.49+.36*smoothstep(rate,0,3.8)
   duty=.48-.22*smoothstep(rate,2.9,6.2)
   limit=Math.min(16,4.1+2.16*rate)*step
   cycle=(cycle+travel/stride)%1
   motion.phase=cycle*tau-variant
   power+=(smoothstep(rate,.014,.45)-power)*(1-Math.exp(-dt*22))
   directionX=travel>.00001?dx/travel:0
   directionZ=travel>.00001?dz/travel:0
   steer=travel>.00001?change/travel:0
   return power
 }
 function prepare(){
   stance.updateWorldMatrix(true,false)
   unroll.setFromRotationMatrix(local.extractRotation(stance.matrixWorld)).invert()
   local.copy(stance.matrixWorld).invert()
 }
 function kneel(i,start,end){
   const {side,lower,fore}=limbs[i]
   hip.copy(start).applyMatrix4(stance.matrixWorld)
   const dy=clamp(hip.y-ground+.004,0,.417*scale)
   const reach=Math.sqrt(Math.max(0,(.417*scale)**2-dy*dy))
   const angle=(yaw??face)-fore*side*.38
   end.set(hip.x-fore*reach*Math.sin(angle),hip.y-dy,hip.z-fore*reach*Math.cos(angle)).applyMatrix4(local)
   lower.position.copy(end)
 }
 function place(i,start,end,limp,duck){
   const {fore,side,pad}=limbs[i],foot=feet[i]
   const m=stance.matrixWorld,mat=m.elements
   const q=(cycle+(side*fore>0?.5:0))%1
   // Al acelerar aparece un breve vuelo entre los apoyos diagonales.
   const landing=foot.q<0||q<foot.q
   if(landing)foot.duty=duty
   const swing=clamp((q-foot.duty)/(1-foot.duty),0,1),lift=Math.sin(Math.PI*swing)*power
   const angle=yaw??face
   // Aplomar el tren anterior y abrir el posterior en parada. A la
   // carrera se acorta la base para conservar recorrido en los dos ejes.
   const spread=(1-power)*(fore<0?.096:.022)
   const stanceZ=fore*(.39+spread)+.009*side*fore
   target.set(side*(.237+.06*duck),-.653+.19*duck,stanceZ).applyMatrix4(m)
   // Proyección del siguiente apoyo, incluida la velocidad tangencial
   // de cada cadera. Al tocar piso se guarda el punto en coordenadas mundo.
   const anticip=((swing>0?1:0)+foot.duty*.5-q)*stride*power
   const tx=directionX+(target.z-mat[14])*steer,tz=directionZ-(target.x-mat[12])*steer
   const gain=Math.max(1,Math.hypot(tx,tz))
   target.x+=tx*anticip/gain;target.z+=tz*anticip/gain
   if(landing){
     foot.plant.copy(target)
     foot.yaw=angle
   }
   end.lerpVectors(foot.plant,target,smoothstep(swing,0,1))
   // La pata trasera del lado averiado absorbe la carga de la delantera.
   end.y=ground+(.121*lift*(1-.44*limp)+.043*limp)*(1-motion.down)
   // El cambio de una maniobra a otra no debe teletransportar la almohadilla.
   if(foot.q>=0){
     const d=foot.last.distanceTo(end)
     if(d>limit)end.lerp(foot.last,1-limit/d)
     end.y=Math.max(ground,end.y)
   }
   // Saturación de recorrido en giros cerrados. Liberar el pie antes
   // de que el mecanismo de dos eslabones se estire más de lo posible.
   hip.copy(start).applyMatrix4(m)
   const dx=end.x-hip.x,dz=end.z-hip.z,dy=hip.y-end.y
   const max=Math.sqrt(Math.max(.000001,reach*reach-dy*dy))
   const dist=Math.hypot(dx,dz)
   if(dist>max){
     end.x=hip.x+dx*max/dist;end.z=hip.z+dz*max/dist
     end.y=Math.max(end.y,hip.y-reach+.00001)
   }
   foot.last.copy(end)
   if(landing)foot.plant.copy(end)
   foot.q=q
   const curl=Math.min(lift,(end.y-ground)/.121)
   end.applyMatrix4(local)
   pad.position.copy(end)
   pad.rotation.set(.36*curl,angle+side*.074+arc(foot.yaw-angle)*(1-smoothstep(swing,0,1)),0,'YXZ')
   pad.quaternion.premultiply(unroll)
 }
 return motion
}
