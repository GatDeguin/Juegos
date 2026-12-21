import * as T from 'three'
import {ocean} from './sea.js'
import {spray} from './spray.js'
import {rider} from './rider.js'
import {shotAt} from './director.mjs'
import {boardMotion} from './break.mjs'
import {floor,tube,clamp,smooth} from './surf.mjs'

export function view(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:location.hash==='#qa'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.024,310)
 const rig=new T.Group();scene.add(rig)
 const surfer=rider(rig)
 const light=new T.HemisphereLight(0xffeee0,0x74e6ee,1.65)
 const key=new T.DirectionalLight(0xffc88d,3.4);key.position.set(-5,2,-5)
 const edge=new T.DirectionalLight(0xe1faff,1.25);edge.position.set(3,6,3)
 scene.add(light,key,edge)
 const water=ocean(scene),mist=spray(scene,water.foam)
 let scale=1
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   camera.aspect=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,1920/w,1170/h)*scale)
   renderer.setSize(w,h,false)
 }
 resize()
 return {
  resize,
  quality(k){if(scale!==k){scale=k;resize()}},
  draw(s,pov,reduced=false,cinema=false){
   const c=tube(s.t)
   water(s);mist(s,pov,canvas)
   const face=surfer(s,pov,clamp((1-camera.aspect)/.54))
   const wide=camera.aspect<1
   const portrait=clamp((1-camera.aspect)/.54)
   const {spin,water:surface}=boardMotion(s)
   const motion=reduced?0:1
   const height=floor(s.x)+(surface-floor(s.x))*.36*motion
   const z=wide?3.8:3.19+.09*c-.13*spin
   if(pov){
     camera.position.copy(face)
     camera.position.x=s.x-.074+.24*portrait*s.reach+.08*s.lean*motion
     camera.position.y+=.058-.023*s.load*motion
     camera.position.z=.31+.17*portrait
     camera.fov=wide?107:81+motion*(1.3*s.compress+2*spin)
     camera.lookAt(s.x-.055+.28*s.heading+.82*portrait*s.reach+.18*spin,camera.position.y-(.52+.74*(1-s.compress)+.49*spin), -2.85)
   }else{
     const escape=smooth(-.32,-1.75,s.x)*c
     const side=1.17-.52*c-.26*portrait+.48*spin+.16*s.shift*motion-1.64*escape
     camera.position.set(s.x-side+Math.min(0,s.x)*-.24,height+1.3+.48*s.air-.20*c+.10*s.load,z)
     camera.fov=wide?68:47+1.8*c
     camera.lookAt(s.x-.54+.138*s.heading+.17*portrait+.26*spin+.96*escape,height+.733+.64*s.air-.147*c,-1.44)
   }
   if(pov&&s.grip>0){
     // Lower the sightline to the rail, keeping the horizon in the top of the frame.
     camera.rotateX(-.36*s.grip)
     camera.rotateY(-.134*s.grip)
   }
   if(cinema&&!reduced&&!pov){
     const {arc,speed}=shotAt(s,[])
     const tracking=.8+.2*Math.cos(s.t*1.58)
     camera.position.x-=(.53*tracking+.23*speed+.17*arc)*(1-.71*c)*(1-.53*portrait)
     camera.position.y-=.37*tracking-.26*c+.18*arc
     camera.position.z+=.04*tracking-.33*arc
     camera.lookAt(s.x-.48+.21*portrait+.16*arc,height+.755+.63*s.air-.17*c,-1.06+.82*arc)
     camera.fov+=.81*tracking+1.37*arc
   }
   if(!reduced)camera.rotateZ(-.049*s.lean-.018*s.shift-.045*spin+.006*Math.sin(s.d*1.23))
   camera.updateProjectionMatrix()
   light.intensity=1.65-.51*c;key.intensity=3.4-1.11*c
   renderer.render(scene,camera)
  }
 }
}
