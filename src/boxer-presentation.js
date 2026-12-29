// El montaje y el combate comparten malla, texturas, equipo y canales de gesto.
// El plano sólo aporta ubicación, orientación y una postura en ejes del actor.
import {boxer} from './boxer.js'
import {cartel} from './vision/cartel.mjs'
import {salute} from './vision/saludo.mjs'
const saturate=x=>Math.max(0,Math.min(1,x))
const {sin,cos,PI}=Math

export function portraitPose(fighter,hero,rival,mark,still=false){
 const {time=0,action='idle',side=1,t=0,fatigue=0,voice=0}=mark.acting||{}
 const reduced=still&&action==='idle'
 const clock=reduced?0:time
 const tired=saturate(fatigue),breath=sin(clock*3.35+side),guard=action==='guard'
 const portrait=action==='portrait'
 const talk=action==='talk',listen=!!mark.acting?.listen
 const slip=action==='dodge'?side*sin(PI*t)*.22:0
 const duck=action==='duck'?sin(PI*t)*.31:0
 const hurt=action==='hurt'||action==='stun'?sin(PI*t):0
 const roll=.022*sin(clock*1.87)+slip+.045*hurt
 const y=(reduced?0:.011*breath)-duck-.045*tired
 const sign=hero?-1:1
 const local=(x,h,z)=>[sign*x/1.58,1.68+(h-1.86)/1.48,(1.46-sign*z)/1.58]
 const title=!hero&&mark.acting?.cima===1?cartel[rival]?.campaign:null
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
 if(title){
   // Same shins, spine and neck as the fight. Keep the boots on the canvas.
   const growth=title.stature-1,legs=.852/1.48,body=legs+.47
   p.hip[1]+=legs*growth
   p.chest[1]+=body*growth
   p.head[1]+=(body+.204)*growth
   for(const arm of p.arms){
     arm.fist[1]+=body*growth
     arm.fist[0]*=1+.81*growth
   }
   p.stature=title.stature
   p.build=title.build
 }
 const who={action:action==='down'?'down':'idle',t:t*37,stamina:(1-tired)*100,hp:100,maxHp:100}
 if(mark.acting?.showInk){
   p.yaw=.018
   for(let i=0;i<2;i++){
     const s=i?1:-1
     p.arms[i].fist=local(-.328*s,1.034+.024*s+.016*breath,.253+.032*s)
   }
 }
 if(action==='champion'){
  const swing=(t,a,b)=>{const u=saturate((t-a)/(b-a));return u*u*(3-2*u)}
  const raise=swing(clock,1.74,3.25),thank=swing(clock,5.63,6.5)
  const nod=sin(PI*swing(clock,6.75,7.48))
  const crowd=.18*sin(clock*1.27)*(1-thank)
  const shout=swing(clock,2.33,3.39)*(1-swing(clock,4.19,4.98))
  p.face=[.175-.392*raise+.211*thank+.12*nod,crowd-1.04*thank,-.057*sin(clock*.97)]
  p.yaw=.045+.047*sin(clock*2.01)-.29*thank
  p.speech=1.34*shout+.06*thank
  p.smile=.6*raise+.22*shout+.36*thank
  p.blink=.98*(Math.exp(-(((clock-3.37)/.176)**2))+Math.exp(-(((clock-5.794)/.067)**2))+.61*nod)
  const lead=swing(clock,5.42,5.9)
  p.glance=[.36*crowd-.22*lead,.036-.107*thank-.036*nod]
  for(let i=0;i<2;i++){
   const {x,y,z,pole,glide}=salute(clock,i,roll)
   p.arms[i]={fist:local(x,y,z),pole,glide}
  }
 }
 if(talk){
  const accent=reduced?0:Math.sin(PI*(mark.acting.progress||0))
  const sign=listen?1:-1
  const watch=mark.acting.watch||0,words=mark.acting.pronounce
  p.face=[-.044+.037*voice+.052*accent*sign+.46*watch,-.235+.14*watch+.018*sin(1.24*clock),-.03+.012*breath]
  if(watch)p.glance=[-.028+.018*watch,-.014-.069*watch]
  if(words){p.speech=1.39*words.open;p.round=words.round}
  p.yaw=-.02
  for(let i=0;i<2;i++){
   const s=i?-1:1,anchor=mark.acting.hands?.[i]
   if(anchor){
     p.arms[i].hand=anchor
     p.arms[i].fist=local(...anchor.wrist.toArray())
     if(anchor.role){
       const {x,y,z}=anchor.axis
       p.arms[i].pole=[-x,-y-(anchor.role==='support'?.22:.4),-z-.08]
     }
   }else if(hero&&!mark.acting.corner){
     // Ordinary conversation: keep the resting hand by the hip. The
     // other hand turns out a little with a question, then settles back.
     // The wrist is the mark here. A gloved fighter aims with knuckles.
     const active=i===(mark.acting.scene%2)
     const lift=active?(listen?.10:.72)*accent:0
     const reach=active?.106+.153*lift:.011
     const drift=still?0:.009*sin(clock*1.5+s)
     const x=(active?.294-.079*lift:.338)*s
     const h=(active?.983:.866)+.309*lift+.013*breath+drift
     p.arms[i].fist=local(x,h,.127+reach+drift)
     p.arms[i].pole=[s*(.18+.19*lift),-.65,-.25]
     p.arms[i].hand={atWrist:true,curl:.32-.21*lift}
   }else{
     p.arms[i].fist=local(.221*s,1.063+.048*s+.069*accent+.012*breath,.305+.027*s+.026*voice)
   }
  }
 }
 fighter.root.rotation.set(0,hero?PI:0,0,'YXZ')
 fighter.root.scale.setScalar(1)
 fighter.pose(p,{opts:{rival},duel:{lead:1,title},frame:clock*60,player:who,enemy:who},0,still)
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
