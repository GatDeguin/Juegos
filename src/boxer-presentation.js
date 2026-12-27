// El montaje y el combate comparten malla, texturas, equipo y canales de gesto.
// El plano sólo aporta ubicación, orientación y una postura en ejes del actor.
import {boxer} from './boxer.js'
const saturate=x=>Math.max(0,Math.min(1,x))
const {sin,cos,PI}=Math

export function portraitPose(fighter,hero,rival,mark,still=false){
 const {time=0,action='idle',side=1,t=0,fatigue=0,voice=0}=mark.acting||{}
 const reduced=still&&action==='idle'
 const clock=reduced?0:time
 const tired=saturate(fatigue),breath=sin(clock*3.35+side),guard=action==='guard'
 const portrait=action==='portrait'
 const slip=action==='dodge'?side*sin(PI*t)*.22:0
 const duck=action==='duck'?sin(PI*t)*.31:0
 const hurt=action==='hurt'||action==='stun'?sin(PI*t):0
 const roll=.022*sin(clock*1.87)+slip+.045*hurt
 const y=(reduced?0:.011*breath)-duck-.045*tired
 const sign=hero?-1:1
 const local=(x,h,z)=>[sign*x/1.58,1.68+(h-1.86)/1.48,(1.46-sign*z)/1.58]
 const p={
  hip:local(.46*roll,.95-duck*.51,-.08),
  chest:local(.71*roll,1.54+y*.78,-.027),
  head:local(roll,1.87+y,.086-.13*hurt),
  yaw:sign*(.116+.029*sin(1.18*clock)),
  face:[-.089-.035*breath+.057*voice,.093*sin(1.1*clock)+.032,-.025+.038*cos(clock*1.34)],
  speech:voice,
  arms:[-1,1].map(order=>{
   const direction=sign*order
   const leading=direction===side
   const punch=action==='punch'&&leading?saturate(Math.min(t/.28,(1-t)/.72)):0
   const load=action==='wind'&&leading?t:0
   const win=action==='win'&&leading?saturate(t*2):0
   const pulse=sin(clock*2.81+direction)*.026
   return {fist:local(roll+direction*((guard?.188:portrait?.223:.258)+.093*win-.134*punch),
    (guard?1.82:portrait?1.596:1.395)+y+.065*direction+pulse+.856*win+.214*punch-.11*load,
    .365+.053*direction+.46*punch-.154*load-.21*win)}
  })
 }
 const who={action:action==='down'?'down':'idle',t:t*37,stamina:(1-tired)*100,hp:100,maxHp:100}
 fighter.root.rotation.set(0,hero?PI:0,0,'YXZ')
 fighter.root.scale.setScalar(1)
 fighter.pose(p,{opts:{rival},duel:{lead:1},frame:clock*60,player:who,enemy:who},0,still)
 fighter.root.rotation.y=mark.root.rotation.y
 fighter.root.position.add(mark.root.position)
 fighter.root.scale.copy(mark.root.scale)
}

// El grupo del desenlace también usa boxeadores del plantel. Se prepara
// únicamente al abrirse la puerta, fuera del costo de la partida normal.
export function guest(scene,id,x,z,size){
 const fighter=boxer(scene,false,{enabled:false,receive(){}})
 const anchor={root:fighter.root.clone(false)}
 anchor.root.position.set(x,0,z)
 anchor.root.scale.setScalar(size)
 anchor.root.rotation.y=-x*.63
 return (time,win,t)=>{
  anchor.acting={time,action:win?'win':'idle',t,voice:.24+.21*sin(4*time+id)}
  portraitPose(fighter,false,id,anchor)
 }
}
