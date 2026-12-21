import * as T from 'three'
import {ocean} from './sea.js'
import {spray} from './spray.js'
import {rider} from './rider.js'
import {floor,tube,clamp} from './surf.mjs'

export function view(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:location.hash==='#qa'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.024,310)
 const water=ocean(scene),surfer=rider(scene),mist=spray(scene)
 const light=new T.HemisphereLight(0xffeee0,0x74e6ee,1.65)
 const key=new T.DirectionalLight(0xffc88d,3.4);key.position.set(-5,2,-5)
 const edge=new T.DirectionalLight(0xe1faff,1.25);edge.position.set(3,6,3)
 scene.add(light,key,edge)
 let scale=1
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   camera.aspect=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,1920/w,1170/h)*scale)
   renderer.setSize(w,h,false)
 }
 resize()
 addEventListener('resize',resize)
 return {
  quality(k){if(scale!==k){scale=k;resize()}},
  draw(s,pov,reduced=false){
   const c=tube(s.t)
   water(s);mist(s,pov,canvas)
   const face=surfer(s,pov,clamp((1-camera.aspect)/.54))
   const wide=camera.aspect<1
   const portrait=clamp((1-camera.aspect)/.54)
   const z=wide?3.65:3.1
   if(pov){
     camera.position.copy(face)
     camera.position.x=s.x-.11+.27*portrait*s.reach
     camera.position.z=.31+.17*portrait
     camera.fov=wide?107:83
     camera.lookAt(s.x+.02+.28*s.dx+.73*portrait*s.reach,camera.position.y-(.52+.68*(1-s.low)), -2.85)
   }else{
     camera.position.set(s.x-.85+Math.min(0,s.x)*-.4,floor(s.x)+1.13+.33*s.air-.25*c,z)
     camera.fov=wide?68:52
     camera.lookAt(s.x-.53+.19*s.dx+.20*portrait,floor(s.x)+.78+.57*s.air-.21*c,-1.4)
   }
   if(!reduced)camera.rotateZ(-.054*s.turn)
   camera.updateProjectionMatrix()
   light.intensity=1.65-.51*c;key.intensity=3.4-1.11*c
   renderer.render(scene,camera)
  }
 }
}
