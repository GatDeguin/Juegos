import {solveArm,shoulderAt} from './vision/arm.mjs'
import {boxer} from './boxer.js'
const clamp=x=>Math.min(1,Math.max(0,x))
const curve=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k)
function travel(e,enemy){
  if(e.action==='wind')return curve(1-(e.duration-e.t)/(enemy?14:e.duration))
  if(e.action==='hit')return 1
  if(e.action==='recover')return 1-curve(e.t/(enemy?12:10))
  return 0
}
function classic(f,away){
  const e=f.player,t=f.frame/60,w=travel(e,false)
  const cover=e.action==='guard',slip=e.action==='dodge'?Math.sin(Math.PI*e.t/e.duration):0
  const duck=e.side===0?.265*slip:0,roll=e.side*.229*slip
  const dip=duck+(!e.high?.067*w:0)
  const hurt=e.action==='stun'?Math.sin(Math.PI*e.t/e.duration):0
  const lean=.078*w-.086*hurt
  const head=[roll+.041*e.side*w,1.68+.006*Math.sin(t*3.4)-dip,lean]
  const chest=[roll*.64,1.47-dip,lean-.055]
  const arms=[-1,1].map(side=>{
    const k=side===e.side?w:0
    const start=[roll*.73+side*(cover?.089:.16),1.566-dip+(cover?.113:0),lean+.18]
    const goal=e.high?away.head:away.chest
    const arc=Math.sin(k*Math.PI)
    const stop=f.duel.last,age=stop?f.frame-stop.frame:100
    const target=stop?.side===side&&age<10?[stop.point[0],stop.point[1],stop.point[2]-.078]:
      [goal[0]+side*.049,goal[1]-(e.high?.041:.098),goal[2]-.191]
    const fist=mix(start,target,k)
    fist[0]+=side*arc*(e.technique===512?.235:.025)
    fist[1]-=arc*(e.technique===1024||e.special?.22:.018)
    const elbow=mix([roll*.4+side*.22,1.238-dip,.051],[side*.155,target[1]-.085,.305],k)
    return {fist,elbow,compression:stop?.side===side&&age<8?stop.force*Math.exp(-age*.39):0}
  })
  return {head,chest,hip:[roll*.23,.99-dip*.47,-.127],yaw:e.side*.56*w,arms,face:[-.42*hurt,e.side*.34*hurt,0]}
}
function extend(f,p,other){
  const e=f.enemy,k=travel(e,true)
  if(!k)return p
  const i=e.side>0?1:0,m=f.move,hook=m.id===2||m.id===5
  // Fix the line of attack in advance. Moving off that line must leave
  // the punch in the air instead of towing the fist along with the head.
  const a=p.arms[i],covered=f.player.action==='guard'||f.duel.homeHit?.frame===f.frame&&f.duel.homeHit.blocked
  const target=covered?other.arms[i].fist:e.high?[0,1.68,0]:[0,1.47,-.055]
  const arcs=Math.sin(k*Math.PI)
  const arm={...a,fist:mix(a.fist,[target[0]+(covered?0:e.side*.048),target[1]-(covered?0:e.high?.047:.099),target[2]+(covered?.17:.197)],k)}
  arm.fist[0]+=e.side*arcs*(hook?.248:.028)
  arm.fist[1]+=arcs*(m.id===4?.174:.023)
  arm.flare=hook?2.8*arcs:0
  const arms=p.arms.slice();arms[i]=arm
  return {...p,arms}
}
export function fighters(scene,rays){
  const home=boxer(scene,true,rays),away=boxer(scene,false,rays)
  // Project nearby gloves and moving feet onto the canvas, reusing its falloff texture.
  let shadows
  function project(w){
    if(!shadows)shadows=[home,away].flatMap(b=>b.contacts.map((part,i)=>{
      const plane=w.contactShadows[1].clone()
      plane.material=plane.material.clone()
      plane.scale.set(i<2?.17:.205,i<2?.435:.34,1)
      scene.add(plane)
      return {part,plane,b}
    }))
    for(const {part,plane,b} of shadows){
      plane.visible=b.root.visible
      if(!plane.visible)continue
      part.getWorldPosition(plane.position)
      const h=plane.position.y
      plane.visible=h<.38
      plane.position.y=.014
      plane.material.opacity=.84*clamp((.38-h)/.27)
    }
  }
  return (w,f,pov)=>{
    w.hero.pelvis.visible=w.foe.pelvis.visible=!f
    if(!f){
      home.root.visible=away.root.visible=false
      if(shadows)for(const s of shadows)s.plane.visible=false
      return null
    }
    if(f.bag){
      // No AI opponent in the gym. The very same fists that met the
      // cylinder drive Vega's full rig in the ringside camera.
      away.root.visible=false
      const player=f.ring.player
      const arms=f.bag.camera?player.arms:player.arms.map((arm,i)=>{
        if(!arm)return arm
        const side=i?1:-1
        // Solve just the visual elbow. The pose that drives swept collision
        // and the target point of the glove remain unchanged.
        const {elbow}=solveArm(shoulderAt(player,side),arm.fist,arm.elbow,side)
        return {...arm,elbow}
      })
      home.pose({...player,arms},f)
      project(w)
      return player
    }
    const spatial=f.state==='fight'&&f.ring
    const foe=spatial?.foe||f.duel.pose
    const player=spatial?.player||classic(f,foe)
    away.pose(spatial?foe:extend(f,foe,player),f)
    home.pose(pov?null:player,f)
    project(w)
    f.duel.view=player
    return player
  }
}
