import * as T from 'three'
import {V,city} from './city.js'
import {makeBike} from './bike.js'
import {center,heading,grade,clamp,stairs,half} from './race.mjs'

export function makeView(canvas){
  const engine=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  engine.shadowMap.enabled=true
  engine.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1,.035,460)
  const drawCity=city(scene),bike=makeBike(scene)
  let low=false
  function resize(mode){
    low=mode==='low'
    const w=canvas.clientWidth,h=canvas.clientHeight
    const scale=Math.min(devicePixelRatio,Math.sqrt((low?680000:2100000)/(w*h)))
    engine.setSize(Math.max(1,w*scale),Math.max(1,h*scale),false)
    engine.shadowMap.enabled=!low
    cam.aspect=w/h
  }
  const look=V()
  const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
  function render(r,mode){
    const pov=mode==='pov',s=r.s,dir=heading(s),pitch=grade(s)
    bike(r,pov)
    const pos=V(center(s)+r.x,r.y,-s)
    const zoom=clamp(r.v/19.8)
    const F=(pov?68:58)+zoom*5
    cam.fov=cam.aspect<1?Math.min(107,F+28):F
    if(mode==='side'){
      const arc=ease((s-729)/18)*ease((775-s)/18)
      const trail=2.16+1.52*arc
      const side=Math.max(center(s-trail)-half(s-trail)+.36,pos.x-4.3+1.34*arc)
      cam.position.set(side,pos.y+1.18-.92*arc,pos.z+trail)
      cam.lookAt(pos.x+.32*arc,pos.y+.76-1.46*arc,pos.z-.53)
      cam.fov=cam.aspect<1?82:49+10*arc
    }else if(pov){
      const bounce=stairs(s)&&!r.air?.012*Math.sin(s*12.566):0
      const flight=clamp((s-738)/12)*clamp((767-s)/10)*clamp((r.x+2.5)/1.4)
      cam.position.copy(pos).add(V(.84*Math.sin(r.lean),1.56-.74*(1-Math.cos(r.lean))-r.tuck*.081-r.impact*.07+bounce,.16-.109*flight+r.brake*.07)
        .applyEuler(new T.Euler(pitch,-dir,0,'YXZ')))
      const drop=.156*flight
      cam.fov+=flight*3
      cam.rotation.set(pitch-.433-drop+(r.air?clamp(r.vy*.011,-.067,.046):0),
        -dir-r.steer*.098,-r.lean*.28,'YXZ')
    }else{
      const jump=ease((s-733)/15)*ease((772-s)/18)*ease((r.x+2.5)/1.4)
      const catchup=ease((s-756)/15)*ease((798-s)/17)
      const trail=2.45+zoom*.23-.42*jump-.48*catchup
      cam.fov+=4*jump
      const dx=center(s-trail)-center(s)
      cam.position.copy(pos).add(V(dx-.85*jump-.43*catchup,2.03-trail*Math.sin(pitch)+r.tuck*.13-1.59*jump-.47*catchup,trail))
      look.set(center(s+4)+r.x*.84+1.61*jump,r.y+.32+Math.sin(pitch)*4-jump*.63-.64*catchup,-s-4)
      cam.lookAt(look);cam.rotateZ(-r.lean*.12)
    }
    cam.updateProjectionMatrix()
    drawCity(r,cam,low)
    engine.render(scene,cam)
  }
  return {render,resize,engine}
}
