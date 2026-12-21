import * as T from 'three'
import {makePilot,V,equipment} from './pilot.js'
import {makeRival} from './rival.js'
import {terrain,textures} from './terrain.js'
import {clamp,blend,gap} from './flight.mjs'
export async function makeView(canvas){
 const engine=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(61,1,.035,1650)
 const maps=await textures(),draw=terrain(scene,maps)
 scene.background=new T.Color(0x9dbbd9)
 scene.fog=new T.Fog(0x82a6c1,27,267)
 const sky=new T.HemisphereLight(0xfff6e8,0x819dcd,1.58)
 scene.add(sky,cam)
 const sun=new T.DirectionalLight(0xffddaf,2.48),rim=new T.DirectionalLight(0xfff3df,2)
 scene.add(sun,rim,sun.target)
 rim.position.set(3,2,-4)
 const env=maps[2].clone();env.mapping=T.EquirectangularReflectionMapping
 const rival=makeRival(scene)
 const pilot=makePilot(scene,cam,env),gear=equipment(scene,maps[1])
 let lite=false
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
 const pos=V(),offset=V(),orient=new T.Euler(),keyOffset=V(-6,8,3)
 function resize(mode){
  lite=mode==='lite'
  const w=canvas.clientWidth,h=canvas.clientHeight
  const scale=Math.min(devicePixelRatio,Math.sqrt((mode==='lite'?750000:2180000)/Math.max(1,w*h)))
  engine.setSize(Math.max(1,w*scale),Math.max(1,h*scale),false)
  cam.aspect=w/h
 }
 function render(f,mode,stable=false,fin=0,options={}){
  const launch=f.s===0&&!f.t,q=blend(fin,0,1.37)
  if(fin){
   f={...f,t:f.t+fin,y:f.y-3.5*fin,s:f.s+12*fin,pitch:f.pitch+q*(1.42-f.pitch),tuck:q,roll:0,yaw:0}
   mode='chase'
  }
  pos.set(f.x,f.y,-f.s)
  const pov=mode==='pov',front=mode==='front'
  const low=blend(f.s,1780,1890)*(1-blend(f.s,1940,2060))
  const bank=blend(Math.abs(f.roll),.23,.87)
  const dynamic=!front&&mode!=='orbit'&&!fin&&!f.reset&&!reduced.matches&&!stable
  const rush=dynamic?blend(f.speed,36,68):0
  const pitch=f.pitch-.108+.044*blend(f.s,1510,1615)*(1-blend(f.s,1656,1695))-.072*low-.17*blend(f.s,2020,2090)*(1-blend(f.s,2200,2340))-.065*blend(f.s,1990,2070)*(1-blend(f.s,2250,2400))
  orient.set(f.pitch,-f.yaw,0,'YXZ')
  cam.fov=(front?56:61)+clamp((f.speed-43)*.22,0,8)
  cam.fov+=rush*(6.6+f.tuck*3.4)
  if(cam.aspect<1.27)cam.fov+=Math.min(36,(1.27-cam.aspect)*49)
  cam.updateProjectionMatrix()
  if(mode==='orbit'&&options.orbit){
   const {angle,lift,radius}=options.orbit
   offset.set(Math.sin(angle)*Math.cos(lift),Math.sin(lift),Math.cos(angle)*Math.cos(lift))
   // Sweep the boom out from the harness. An endpoint check misses thin pillars.
   let distance=radius
   for(let r=.25;r<radius+.15;r+=.15){
    const d=Math.min(r,radius)
    if(gap(f.x+offset.x*d,f.y+offset.y*d,f.s-offset.z*d)<.16){distance=Math.max(.24,d-.2);break}
   }
   cam.position.copy(pos).addScaledVector(offset,distance)
   cam.lookAt(pos)
  }else if(front){
   offset.set(1.21,.12,-2.31).applyEuler(orient)
   cam.position.copy(pos).add(offset)
   cam.lookAt(pos)
  }else{
   const lead=options.ghost&&!options.centered?options.ghost.s-f.s:0
   const room=blend(lead,1.5,7)*(1-blend(lead,58,90))*blend(cam.aspect,.54,1.35)
   const side=clamp((f.yaw+(options.ghost?.yaw||0))*3,-1,1)*room
   offset.set(pov?0:1.53*side,pov?.105:.87-.35*low,pov?-.82:2.63+1.16*low+.45*bank+.57*side*side).applyEuler(orient)
   cam.position.copy(pos).add(offset)
   if(!pov){
    for(let i=0;i<5&&gap(cam.position.x,cam.position.y,-cam.position.z)<.21;i++){
     offset.multiplyScalar(.85);cam.position.copy(pos).add(offset)
    }
   }
   cam.rotation.set(pitch,-f.yaw*.61,stable||reduced.matches?0:-f.roll*.13,'YXZ')
  }
  if(launch&&pov){
   cam.position.set(0,1.58,.41)
   cam.rotation.set(-1.01,0,0)
   cam.fov=86;cam.updateProjectionMatrix()
  }
  if(fin){
   cam.position.copy(pos).add(V(2.1*q,2.4+4.52*q,3.8+9.97*q))
   cam.lookAt(pos.x,pos.y+q*2.65,pos.z)
  }
  rival(f,options.hideRival?null:options.ghost)
  gear(f,launch,pov,q)
  // Blue bounce light at the bottom of the crevasse and a warm rim at its exit.
  const ice=blend(f.s,900,1130)*(1-blend(f.s,2010,2160))
  const shade=ice*(.48+.28*Math.cos(f.s*.041)+.24*Math.sin(f.s*.075))
  sky.color.setRGB(.99-.37*shade,.916-.12*shade,.81+.26*shade)
  sun.intensity=2.55-1.19*shade
  rim.intensity=1.68+.94*ice
  sun.position.copy(pos).add(keyOffset);sun.target.position.copy(pos)
  pilot(f,launch&&pov?'boots':mode);draw(f,cam,dynamic&&!lite)
  engine.render(scene,cam)
 }
 resize('high')
 return {engine,cam,render,resize}
}
