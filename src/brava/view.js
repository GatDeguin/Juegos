import * as T from 'three'
import {shutter} from './exposure.js'
import {coastalProbe} from './bounce.js'
import {weather} from './weather.js'
import {gulls} from './gulls.js'
import {illumination} from './radiance.js'
import {lens} from './lens.js'
import {reflection} from './reflection.js'
import {ocean} from './sea.js'
import {spray} from './spray.js'
import {immersion} from './immersion.js'
import {followFall} from './tumble.js'
import {rider} from './rider.js'
import {shotAt} from './director.mjs'
import {boardMotion} from './break.mjs'
import {floor,tube,clamp,smooth,contact} from './surf.mjs'

export function view(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:location.hash==='#qa'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.024,310)
 const rig=new T.Group();scene.add(rig)
 const surfer=rider(rig),pose={}
 const light=new T.HemisphereLight(0xffeee0,0x74e6ee,1.65)
 const key=new T.DirectionalLight(0xffc88d,3.4);key.position.set(-5,2,-5)
 const edge=new T.DirectionalLight(0xe1faff,1.25);edge.position.set(3,6,3)
 const bounce=coastalProbe()
 scene.add(light,key,edge,bounce.probe)
 const mirror=reflection(renderer,scene,rig,[light,key,edge,bounce.probe])
 const lighting=illumination()
 const skyPass=weather(renderer,lighting)
 const surfaceScene=new T.Group();scene.add(surfaceScene)
 const water=ocean(surfaceScene,mirror,key,lighting),mist=spray(surfaceScene,water.foam,water.field,lighting)
 const plunge=immersion(scene,water,lighting)
 const coast={storm:lighting.storm,enclosure:lighting.enclosure,horizonMap:{value:water.sky},
   caustics:{value:water.slopes},driftUV:{value:new T.Vector2()}}
 rig.traverse(obj=>{
   if(!obj.isMesh)return
   obj.castShadow=obj.receiveShadow=true
   for(const m of [].concat(obj.material))m.userData.coast=coast
 })
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 key.castShadow=true
 key.shadow.mapSize.set(768,768)
 Object.assign(key.shadow.camera,{left:-2.1,right:2.1,bottom:-1.72,top:1.72,near:1,far:14})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.bias=-.00038
 key.shadow.normalBias=.007
 key.shadow.radius=1.58
 scene.add(key.target)
 const finish=lens(renderer,lighting),flight=gulls(surfaceScene)
 const sun=new T.Vector3(-2.4,1.43,-7.4),subSun=new T.Vector3(-2,5,-2)
 let lastState,lastTick,lastTrace
 let scale=1,reflections=true,expose
 function resize(){
   const w=canvas.clientWidth,h=canvas.clientHeight
   camera.aspect=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,1920/w,1170/h)*scale)
   renderer.setSize(w,h,false)
 }
 resize()
 return {
  resize,
  // The hand solve is shared by both views. Reuse the rendered sample when
  // available, but also measure intermediate physics steps on slower devices.
  brush(s){
   if(lastState===s&&lastTick===s.tick)return lastTrace
   const trace=contact(s)
   surfer(s,true,0,trace)
   return trace
  },
  projectGap(s){
   const {x,y,z,wall}=contact(s)
   const project=px=>new T.Vector3(px,y,z).project(camera)
   return [project(x),project(wall)]
  },
  quality(k,rayTracing=reflections){
   reflections=rayTracing
   if(scale!==k){scale=k;resize()}
  },
  expose(a,b,pov,cinema){
   expose??=shutter(renderer)
   expose(a,b,s=>this.draw(s,pov,false,cinema))
  },
  draw(s,pov,reduced=false,cinema=false){
   const c=tube(s.t)
   const second=smooth(15,19,s.t)*(1-smooth(25,29,s.t))*c
   const final=smooth(28,33,s.t)*c
   lighting.enclosure.value=c
   coast.driftUV.value.set(.14*s.t,-s.d+.65*s.t)
   lighting.storm.value=+!!s.wind
   const trace=contact(s)
   const face=surfer(s,pov,clamp((1-camera.aspect)/.54),trace,pose)
   lastState=s;lastTick=s.tick;lastTrace=trace
   const {fall}=pose
   const wide=camera.aspect<1
   const portrait=clamp((1-camera.aspect)/.54)
   const {spin,pitch,bank,water:surface}=boardMotion(s)
   const motion=reduced?0:1
   const drift=(s.lean-s.rollLag)*motion,follow=s.pressure*motion
   const height=floor(s.x)+(surface-floor(s.x))*.36*motion
   const z=wide?3.87:2.94-.018*c+.17*spin+.06*s.load+.057*follow
   if(pov){
     camera.position.copy(face)
     camera.position.x=s.x-.074+(.121+.138*portrait)*s.reach+.08*s.lean*motion+.026*drift
     camera.position.y+=.058+.048*second-.063*final-.023*s.load*motion+.009*follow
     camera.position.z=.245+.17*portrait-.115*s.reach*(1-portrait)*motion
     camera.fov=wide?107:81+motion*(1.3*s.compress+2*spin)
     camera.lookAt(s.x-.055+.28*s.heading+(.335+.51*portrait)*s.reach+.18*spin,camera.position.y-(.576+.67*(1-s.compress)+.311*spin-.17*final+.117*second), -2.85)
   }else{
     const escape=smooth(-.32,-1.75,s.x)*c
     const side=1.27-.28*c+.32*second-.26*final-.42*portrait+.36*spin+.25*s.shift*motion-1.91*escape+.135*drift+.065*follow
     camera.position.set(s.x-side+Math.min(0,s.x)*-.24,height+1.065+(.56-.437*motion)*s.air-.193*c+.135*second-.117*final+.16*s.load+.048*follow,z)
     camera.position.y+=.57*spin*motion
     camera.position.x-=.27*spin*motion
     // The wall and the fingertips were collinear from behind the torso.
     // Look across the gap as the trailing shoulder opens.
     const brush=c*s.swing*(1-spin)*motion
     camera.position.x+=.32*brush
     camera.position.y+=.16*brush
     camera.fov=wide?68:47+1.8*c+2.65*second-1.91*final
     camera.lookAt(s.x-.54+.138*s.heading+.17*portrait+.26*spin+.96*escape+.44*brush,height+.685+.674*s.air-.12*c,-1.44)
   }
   if(pov&&s.grip>0){
     // Lower the sightline to the rail, keeping the horizon in the top of the frame.
     const glance=.53*s.grip+.47*smooth(0,1,s.grip)
     camera.rotateX(-.239*glance)
     camera.rotateY(-.108*glance)
   }
   if(cinema&&!reduced&&!pov){
     const {arc,speed}=shotAt(s,[])
     const tracking=.8+.2*Math.cos(s.t*1.58)
     camera.position.x-=(.53*tracking+.23*speed+.17*arc)*(1-.71*c)*(1-.53*portrait)
     camera.position.y-=.25*tracking-.13*c+.16*arc
     camera.position.z+=.04*tracking-.33*arc
     camera.lookAt(s.x-.48+.21*portrait+.16*arc,height+.755+.63*s.air-.17*c,-1.06+.82*arc)
     camera.fov+=.81*tracking+1.37*arc
     // Follow the leading shoulder from outside the break for the exit.
     // Use the recorded tick for a clean cut, even during a shutter sample.
     const exit=(s.tick+78)%780
     if(s.tick>=702&&exit<115&&!s.origin){
       const track=exit/115
       camera.position.set(face.x-1.04-.74*track,face.y-.29-.11*track,face.z-1.54+.84*track)
       camera.lookAt(face.x-.086+.12*track,face.y-.348-.042*track,face.z+.09)
       camera.fov=43+3*track+20*portrait
     }
   }
   if(!reduced){
     // The board leads and the body follows. Use the lag recorded by the
     // simulation so scrubbing or changing the frame rate adds no shake.
     const wet=1-smooth(.01,.21,s.air)
     const nod=.094*(pitch-.057)*wet+.018*(s.pressure-s.trim)+.064*s.heave
     camera.rotateX((pov?.71:1)*clamp(nod,-.022,.022))
     camera.rotateZ(-.024*drift-.011*follow-.049*s.lean-.018*s.shift-.045*spin+.046*(bank-.86*s.bank)*wet)
   }
   if(fall)followFall(camera,s,fall,pov,reduced,portrait)
   camera.updateProjectionMatrix()
   // The lens projects sunlight before the main render. With ray tracing
   // there is no mirror camera pass to update this matrix on a cut.
   camera.updateMatrixWorld()
   const under=plunge(s,camera,canvas.height)
   skyPass(s,reduced,scale>=.84,under)
   surfaceScene.visible=!under
   const traceWater=reflections&&scale>=.84&&!under
   if(!under){flight(s);water(s,trace,traceWater?pose:null);mist(s,pov,canvas,trace)}
   light.color.setHex(s.wind?0xabcce4:0xffeee0)
   key.color.setHex(s.wind?0xd2ecff:0xffc88d)
   bounce.update(s.wind,c,under)
   light.intensity=1.01-.41*c
   key.intensity=(5.56-2.51*c)*(s.wind?.48:1)
   edge.position.set(3.6,3.3,-1.97)
   edge.color.setHex(s.wind?0xa4dbf8:0x8ce7fa)
   edge.intensity=1.67+.21*c
   light.intensity+=.44*lighting.discharge.value
   edge.intensity+=1.13*lighting.discharge.value
   key.target.position.set(s.x,surface+s.air+.61,0)
   key.position.copy(key.target.position).add(sun)
   if(under){
     lighting.enclosure.value=1
     light.color.setHex(0x61c6df);light.intensity=1.42
     key.color.setHex(0xaaf4ff);key.intensity=s.wind?2.2:3.64
     key.target.position.copy(fall.centre)
     key.position.copy(fall.centre).add(subSun)
     edge.color.setHex(0x51bfcf)
   }
   // Eco shares the shadow map with its planar mirror. The ray path only needs the main view.
   renderer.shadowMap.autoUpdate=false
   renderer.shadowMap.needsUpdate=true
   if(!traceWater&&!under)mirror.draw(camera,s,surface)
   finish(scene,s,camera,pov,reduced,scale>=.84)
  }
 }
}
