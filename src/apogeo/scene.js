import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeBay,v,batch,surface} from './hardware.js'
import {stationReturn,transit,cockpit} from './homeward.js'
import {approachPath} from './approach.js'
import {cupola} from './cupola.js'
import {sight,strikeTime} from './voyage.js'
import {suit} from './gloves.js'
import {createSky} from './sky.js'
import {optics} from './optics.js'
import {raytracing} from './raytracing.js'
import {exterior} from './explorer.js'
import {finishSurface} from './finishes.js'
import {fitArrays} from './arrays.js'
import {createCoast} from './coast.js'
import {clamp,mix,smooth,sites,fuse,sequence} from './game.js'
const getBytes=s=>Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const texture=async (name,compact)=>{
 const blob=new Blob([getBytes(window.orbitPack.assets[name+'.jpg'])],{type:'image/jpeg'})
 const small=compact&&['dia','noche','nubes','luces'].includes(name)
 const size=small?{resizeWidth:4096,resizeHeight:2048,resizeQuality:'high'}:{}
 const bitmap=await createImageBitmap(blob,{imageOrientation:'flipY',colorSpaceConversion:'none',...size})
 const map=new T.Texture(bitmap)
 if(name==='luces')map.format=T.RedFormat
 map.needsUpdate=true;return map
}
async function station(){
 const file=new Blob([getBytes(window.orbitPack.assets['iss.glb'])])
 const data=await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const iss=(await new GLTFLoader().parseAsync(data,'')).scene
 iss.updateMatrixWorld()
 iss.traverse(o=>{
  if(!o.isMesh)return
  if(!o.geometry.attributes.uv)o.geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count*2),2))
  for(const k of Object.keys(o.geometry.attributes))if(!['position','normal','uv'].includes(k))o.geometry.deleteAttribute(k)
  const m=o.material
  finishSurface(m,'station')
  if(m.map)m.map.anisotropy=8
  m.side=T.DoubleSide
  m.metalness=Math.min(.62,m.metalness)
  if(m.name==='shiny_panel'){m.roughness=.37;m.metalness=.29}
 })
 fitArrays(iss)
 batch(iss)
 return iss
}
const environments=[
 {day:1,aurora:0,dawn:0,course:-.064,angle:-.17},
 {day:0,aurora:0,dawn:0,course:.029,angle:.17},
 {day:0,aurora:1,dawn:0,course:.056,angle:-.36},
 {day:0,aurora:0,dawn:1,course:.081,angle:.04},
 null,
 {day:0,aurora:.03,dawn:.18,course:.061,angle:.02},
 {day:1,aurora:0,dawn:0,course:-.14,angle:0}
]
function environment(renderer,scene){
 const t=surface(512,256,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h)
  for(let [k,s] of [[0,'#151824'],[.41,'#080918'],[.47,'#7087a9'],[.49,'#ffffff'],[.51,'#6491d4'],[.66,'#4c6291'],[1,'#90accf']])grad.addColorStop(k,s)
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  c.fillStyle='white';c.fillRect(42,58,65,50);c.fillRect(360,90,29,62)
 })
 const pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromEquirectangular(t).texture
 pm.dispose();t.dispose()
}
function lighting(scene){
 const sun=new T.DirectionalLight(0xfff2dc,3)
 sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);sun.shadow.radius=2.1
 Object.assign(sun.shadow.camera,{left:-42,right:42,top:36,bottom:-36,near:1,far:160})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00013;sun.shadow.normalBias=.015
 const rim=new T.DirectionalLight(0x91c9ff,1.75)
 const hemi=new T.HemisphereLight(0xbcd9ff,0x779fee,1.12)
 scene.add(sun,rim,hemi,sun.target)
 const stationLight=v(-.77,.68,.51).normalize()
 let close=false
 function illuminate(env,solarDir,subject){
   const {day,dawn,aurora}=env,light=day+dawn
   sun.position.copy(stationLight).lerp(solarDir,light).normalize().multiplyScalar(86)
   sun.intensity=1.85+5.25*day+6.8*dawn
   sun.color.setRGB(.68+.32*light,.79+.12*day-.34*dawn,1.-.26*day-.86*dawn)
   rim.position.set(-.56+.91*aurora,.34-.37*dawn,.96-light*.28-1.78*aurora)
   rim.intensity=1.08+.84*day+1.18*aurora-.38*dawn
   rim.color.setRGB(.29+.13*day,.54+.57*aurora,1.-.36*aurora)
   hemi.intensity=.45+day*.58-.071*aurora-.117*dawn
   hemi.groundColor.setRGB(.14+.18*dawn,.28+.32*aurora,.79-.36*dawn)
   scene.environmentIntensity=.271+day*.38-.057*aurora-.067*dawn
   if(close!==!!subject){
    close=!!subject
    const x=close?1.65:42,y=close?1.65:36
    Object.assign(sun.shadow.camera,{left:-x,right:x,top:y,bottom:-y})
    sun.shadow.normalBias=close?.0011:.015
    sun.shadow.bias=close?-.000009:-.00013
    sun.shadow.camera.updateProjectionMatrix()
   }
   if(subject){
    sun.target.position.copy(subject.position)
    sun.position.copy(solarDir).multiplyScalar(86).add(sun.target.position)
    sun.intensity=8.1;sun.color.setRGB(1,.715,.392)
    rim.position.set(-.97,.39,-.26)
    rim.color.setRGB(.38,.63,1.);rim.intensity=1.95
    hemi.intensity=.32
   }else sun.target.position.set(0,0,0)
 }
 return {illuminate,sun,hemi}
}
// The station is behind the observer in the eclipse shot. Insulation and
// fasteners cross the tether from that side, tumbling freely past the suit.
function debris(scene){
 const foil=new T.InstancedMesh(new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({side:T.DoubleSide}),64)
 const m=new T.Object3D(),color=new T.Color()
 foil.frustumCulled=false;foil.visible=false
 const paths=[]
 for(let i=0;i<foil.count;i++){
  const rand=n=>.5+.5*Math.sin(i*n+1.75)
  const size=.005+.021*rand(14.67)**3
  paths.push({x:-1.41+rand(.56)*.49,y:8.85+.74*rand(7.3),
   z:44.22+.64*rand(6.73),vx:.62+rand(1.13)*1.74,vy:rand(2.3)-.79,
   vz:.87+rand(4.16)*1.13,size,spin:rand(18.58)*8,delay:rand(9.8)*.34})
  foil.setColorAt(i,color.setHex([0xe1e7fc,0xffae5c,0x86919e,0xffefc9][i%4]))
 }
 scene.add(foil)
 return age=>{
  foil.visible=age>=0&&age<4.9
  if(!foil.visible)return
  paths.forEach(({x,y,z,vx,vy,vz,size,spin,delay},i)=>{
   const t=age-delay
   m.position.set(x+vx*t,y+vy*t,z+vz*t)
   m.rotation.set(spin*t+i,t*(spin+3),2*t+i)
   const r=t<0?0:size
   m.scale.set(r,r*.51,r*.11)
   m.updateMatrix();foil.setMatrixAt(i,m.matrix)
  })
  foil.instanceMatrix.needsUpdate=true
 }
}
export async function createScene(root,onLost){
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false})
 const canvas=renderer.domElement
 root.append(canvas)
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost()})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.035,380)
 scene.add(cam)
 const compact=renderer.capabilities.maxTextureSize<8192||navigator.deviceMemory<=4||matchMedia("(pointer: coarse)").matches
 const [landMap,cloudMap,cityMap,skyMap,moonMap,lightsMap,iss]=await Promise.all(['dia','nubes','noche','cielo','luna','luces'].map(n=>texture(n,compact)).concat(station()))
 const finish=optics(renderer,compact),solarDir=v(),sunAxis=v(),up=v(0,1,0)
 const sky=createSky({landMap,cloudMap,cityMap,skyMap,moonMap,lightsMap},compact)
 scene.add(sky.mesh,iss)
 // Keep the full-size EVA model and its acceleration structure in station
 // coordinates. The distant copy shares the exact buffers and materials.
 let receding
 const limbPoint=v()
 environment(renderer,scene)
 await new Promise(resolve=>setTimeout(resolve,0))
 const lights=lighting(scene)
 const fragments=debris(scene)
 const bays=sites.map((s,i)=>makeBay(scene,i))
 const hands=suit(cam)
 const rays=raytracing(renderer,scene,cam,sky,iss,bays,lights,compact)
 // Parameterise the tether path by arc length. A released thruster
 // then leaves the astronaut moving at constant speed through the bend.
 const approaches=new Map()
 function route(index,side){
  const key=(index+1)*side
  if(approaches.has(key))return approaches.get(key)
  const path=approachPath(index,side)
  approaches.set(key,path)
  return path
 }
 const ray=new T.Raycaster(),plane=new T.Plane(),at=v()
 const env={...environments[0]}
 const prevLight=v(1e3,0,0)
 let prevIndex=-1,ratio=1,moving=0,quality='auto',side=1,band=0xb32116
 let portrait,portraitView=false,loadStep=0,samples=0,elapsedSample=0,headroom=0
 let dome,domeView=false,domeTime=0
 function project(){
  const half=portraitView?Math.max(.125,.152/cam.aspect):Math.max(.55,.572/cam.aspect)
  cam.fov=T.MathUtils.radToDeg(2*Math.atan(half))
  cam.updateProjectionMatrix()
 }
 const resize=()=>{
  cam.aspect=innerWidth/innerHeight
  project()
  const budget=quality==='eco'?940000:quality==='high'?5200000:3500000
  const load=loadStep<2?1:loadStep===2?.86:.73
  ratio=Math.min(devicePixelRatio*(quality==='high'?1.3:1),2,Math.sqrt(budget/(innerWidth*innerHeight)))*load
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false)
 }
 window.addEventListener('resize',resize);resize()
 const orbit={yaw:-.48,pitch:.23,radius:103,view:2}
 orbit.shore={yaw:0,pitch:0,radius:91}
 orbit.dome={yaw:0,pitch:0,radius:91,night:false}
 const domeNight={...environments[6],day:0}
 orbit.portrait={yaw:0,pitch:0,radius:91}
 let coast,lock,pod,atSea=false,inside=false
 const look={yaw:0,pitch:0}
 let calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 function configure(opt){
  calm=opt.stable;side=opt.hand==='left'?-1:1;band=opt.color
  rays.configure(opt.rayTracing,opt.quality)
  if(quality!==opt.quality||loadStep){
   loadStep=0;samples=0;elapsedSample=0;headroom=0;quality=opt.quality;resize()
  }
 }
 // Stabilise input latency on slower GPUs. Ignore backgrounding and
 // first-frame compilation, lower only the secondary rays first and
 // require sustained headroom before increasing resolution again.
 function adapt(dt){
  if(quality!=='auto'||dt<=0||dt>.25)return
  samples++;elapsedSample+=dt
  if(elapsedSample<2)return
  const mean=elapsedSample/samples,prev=loadStep
  samples=0;elapsedSample=0
  if(mean>.0225){
   loadStep=Math.min(3,loadStep+1);headroom=0
  }else if(mean<.0176&&loadStep){
   if(++headroom>=4){loadStep--;headroom=0}
  }else headroom=0
  if(prev!==loadStep&&(prev>=2||loadStep>=2))resize()
 }
 let elapsed=0,attitude=0,orbiting=false
 function update(dt,q,input,free){
  adapt(dt)
  elapsed+=dt
  const story=q?.segment?q:null
  const hit=story?.segment==='eclipse'?story.age-strikeTime:-1
  const recoil=hit>=0&&!calm?Math.exp(-2.15*hit)*Math.sin(10*hit):0
  fragments(hit)
  const atLock=story?.area==='lock',aboard=story?.area==='capsule'
  if(atLock&&!lock){lock=stationReturn(scene);rays.register(lock.root)}
  const boarding=q?.segment==='cross'
  if((aboard||boarding)&&!pod){pod=cockpit(scene);rays.register(pod.root)}
  if(lock)lock.root.visible=atLock
  if(pod)pod.root.visible=aboard||boarding
  inside=aboard||atLock&&story.segment!=='return'
  if(story)free=true
  const t=elapsed,idx=story?story.area==='rescue'?4:story.index:free?orbit.view:q.index,bay=bays[idx]
  let point
  if((idx===5)!==portraitView){
   portraitView=idx===5
   if(!portrait){
    portrait=exterior()
    scene.add(portrait);rays.register(portrait)
   }
   portrait.visible=portraitView
   project()
  }
  if((idx===6)!==domeView){
   domeView=idx===6
   if(!dome){
    dome=cupola()
    scene.add(dome.root);rays.register(dome.root)
   }
   dome.root.visible=domeView
   iss.visible=!domeView
   domeTime=0
  }
  atSea=idx===4
  if(atSea){
   coast??=createCoast(renderer,compact,scene.environment)
   prevIndex=-1
   return coast.update(t,dt,orbit.shore,cam.aspect,story,input,look,calm)
  }
  if(idx!==prevIndex)prevLight.x=1e3
  const target=domeView&&orbit.dome.night?domeNight:environments[idx]
  const jump=prevIndex===-1||portraitView||prevIndex===5||idx!==prevIndex&&(domeView||prevIndex===6)
  prevIndex=idx
  for(const k in env)env[k]=mix(env[k],target[k],jump?1:1-Math.exp(-dt*1.64))
  for(const z of bays){
   z.g.visible=!free&&z===bay
   z.light.visible=!free&&z===bay
  }
  if(domeView){
   dome.pose(cam,story?look:orbit.dome,dt,calm||domeTime===0)
   domeTime+=dt
  }else if(portraitView){
   const {yaw,pitch,radius}=story?{yaw:0,pitch:0,radius:calm?91:111-23*story.u}:orbit.portrait
   const sway=calm?0:t*.17
   const d=3.68*(radius/91)**1.72
   const height=2*d/cam.projectionMatrix.elements[5]
   portrait.position.set(0,9+.025*Math.sin(sway*1.6),46)
   portrait.rotation.set(-.083+.033*Math.sin(sway)+.16*recoil,-.19+.093*Math.sin(sway*.71)-.23*recoil,-.164+.058*Math.sin(sway*.84)+.12*recoil,'YXZ')
   portrait.updateMatrixWorld(true)
   cam.rotation.set(.043+pitch,Math.PI+yaw,-.18,'YXZ')
   const lift=.085+.093*smooth(clamp((radius-100)/70))
   cam.position.set(-Math.min(.28,height*.16*cam.aspect),-lift*height,d).applyQuaternion(cam.quaternion).add(portrait.position)
   cam.rotateZ(-.052*recoil)
  }else if(story){
   if(atLock){
    if(boarding)pod.pose(cam,q,t,calm)
    point=lock.pose(cam,q,side)
   }
   else if(aboard)point=pod.pose(cam,q,t,calm)
   else transit(cam,q,side)
  }else if(free){
   const {yaw,pitch,radius}=orbit
   const c=Math.cos(pitch)
   cam.position.set(Math.sin(yaw)*c*radius,Math.sin(pitch)*radius+3,Math.cos(yaw)*c*radius+4)
   cam.lookAt(0,3,4)
   cam.rotateZ(-.13)
  }else{
   const center=bay.g.position
   bay.update(q)
   const flight=q.phase==='flight',arc=route(idx,side)
   const u=flight?arc.getUtoTmapping(q.travel):1
   const p=arc.getPoint(u)
   q.velocity=q.speed*arc.getLength()
   if(!calm)p.add(v(input.x*.024,input.y*.014,0).multiplyScalar(u))
   cam.position.copy(p)
   const lookAt=center.clone().lerp(v(0,2,5),[.68,.23,.22,.26][idx]*(1-u))
   lookAt.y+=u*.126
   cam.lookAt(lookAt)
   cam.rotateY(look.yaw);cam.rotateX(look.pitch)
   if(!calm){
    const turn=arc.getTangentAt(q.travel)
    cam.translateZ(q.pack.lean)
    cam.rotateX(q.pack.pitch)
    cam.rotateZ(-.176*(1-u)+q.speed*turn.x*.25)
   }
  }
  // Compress distance optically before RETRO. Translate the far end
  // toward the limb in capsule coordinates, independent of head shake.
  const escape=aboard&&story.segment==='depart'
  const drift=escape?smooth(clamp((story.progress-.15)/.85)):0
  iss.visible=!domeView&&(!aboard||story.segment==='undock'||escape&&!drift)
  if(receding)receding.visible=false
  if(drift>0&&drift<.999){
   if(!receding){receding=iss.clone();scene.add(receding)}
   receding.visible=true
   const angular=(1-drift)/(1+1.85*drift)
   limbPoint.set(5,30.5,-202).applyQuaternion(pod.root.quaternion).add(pod.root.position)
   receding.position.copy(limbPoint).multiplyScalar(1-angular)
   receding.scale.setScalar(angular)
   receding.updateMatrixWorld(true)
  }
  orbiting=free
  // The sky, solar light and ray directions share the station's frame.
  // Walking the EVA arc changes the astronaut's viewpoint only.
  attitude=portraitView?Math.PI:0
  sunAxis.set(.578-.39*env.dawn,.126-.109*env.dawn,-.814-.168*env.dawn).normalize()
  if(portraitView)sunAxis.set(-.105,.108,-.989).normalize()
  sky.update(domeView?domeTime:t,{...env,attitude,sunAxis,totality:+portraitView,nadir:+domeView})
  solarDir.copy(sunAxis).applyAxisAngle(up,attitude)
  lights.illuminate(env,solarDir,portraitView?portrait:domeView?dome.root:null)
  if(hit>=0){
   const warning=calm?.52:.48+.52*Math.cos(5.6*hit)
   lights.sun.color.setRGB(1,.58-.38*warning,.29-.21*warning)
   lights.sun.intensity+=3*warning
  }
  if(domeView){
   lights.hemi.intensity=.67+.87*env.day
   scene.environmentIntensity=.29+.39*env.day
   lights.sun.target.position.copy(dome.root.position)
   lights.sun.position.copy(v(.48,.48,.93).normalize().applyQuaternion(dome.root.quaternion)).multiplyScalar(86).add(dome.root.position)
   lights.sun.color.setRGB(1,.854,.788)
   lights.sun.intensity=.37+2.1*env.day
  }else if(inside){
   lights.hemi.intensity=1.9;scene.environmentIntensity=.86
   lights.sun.intensity=1.3
   renderer.shadowMap.needsUpdate=true
  }
  if(prevLight.distanceToSquared(lights.sun.position)>1.7||portraitView&&!calm){
   renderer.shadowMap.needsUpdate=true;prevLight.copy(lights.sun.position)
  }
  cam.updateMatrixWorld(true)
  const reach=story&&(q.manual||q.area==='transfer'||q.segment==='return')
  cam.children.forEach(o=>o.visible=!free||!!reach)
  if(story){
   const spot=sight(cam,point,input)
   moving=mix(moving,q.grab?1:0,1-Math.exp(-dt*13))
   if(reach)hands(t,moving,input,cam.aspect,1/cam.projectionMatrix.elements[5],
    {aim:q.grab?spot.aim:input,side,band,calm,weld:false,on:false,grip:true,air:1,brace:0})
   return spot
  }
  const work=!free&&q.phase==='work'&&!input.looking
  const engaged=work&&input.down&&!q.release
  moving=mix(moving,engaged?1:0,1-Math.exp(-(engaged?23:9)*dt))
  if(free)return
  const world=bay.g.localToWorld(v(...q.target,.058)),projected=world.clone().project(cam)
  const weld=work&&idx===3&&!q.step
  const tool=weld||work&&(idx===1||idx===2)
  let aim=input
  if(work&&(q.working||q.grab&&tool)){
   let point=q.target,z=.046
   if(idx===0){point=fuse(sequence[q.step]);point[1]+=.146*q.fraction-.073;z=.089}
   if(idx===1){point=q.handle(q.step);z=.091}
   if(idx===2){point=q.cableEnd||point;z=.116+.068*(1-q.fraction)}
   aim=bay.g.localToWorld(v(...point,z)).project(cam)
  }
  const gripPoint=bay.g.localToWorld(v(-side*.79,-.067,-.038)).project(cam)
  const edge=Math.max(Math.abs(gripPoint.x),Math.abs(gripPoint.y))
  const brace=cam.aspect>.87&&gripPoint.z<1?smooth(clamp((q.travel-.86)/.14))*smooth(clamp((1.5-edge)/.39)):0
  hands(t,moving,input,cam.aspect,Math.tan(T.MathUtils.degToRad(cam.fov*.5)),
   {aim,side,band,calm,weld,grip:tool,on:weld&&q.working,air:q.air,gripPoint,brace})
  const x=(projected.x+1)*.5*innerWidth,y=(1-projected.y)*.5*innerHeight
  const dist=cam.position.distanceTo(world)
  const dx=x-(input.x+1)*innerWidth*.5,dy=y-(1-input.y)*innerHeight*.5
  const near=Math.hypot(dx,dy)<Math.max(26,Math.min(innerHeight,innerWidth)*.062/q.precision)*(input.hand?1.42:1)
  ray.setFromCamera(input,cam)
  plane.setFromNormalAndCoplanarPoint(bay.g.getWorldDirection(v()),world)
  ray.ray.intersectPlane(plane,at)
  const local=bay.g.worldToLocal(at.clone())
  return {x,y,dist,near,p:[local.x,local.y]}
 }
 function render(){
  if(atSea)coast.render(finish,rays.active,loadStep)
  else{
   if(rays.active){
    cam.updateMatrixWorld(true)
    if(!orbiting)bays[prevIndex].g.updateMatrixWorld(true)
    rays.update(env,attitude,prevIndex,orbiting,portraitView?portrait:null,loadStep)
   }
   finish(scene,cam,solarDir,portraitView||inside||domeView?0:env.day*1.55+env.dawn*1.68,1.03,rays.active?rays:null,env.dawn,portraitView)
  }
 }
 const warmed=new Set()
 const view=q=>q?q.area||'work':orbit.view===4?'coast':orbit.view===5?'portrait':orbit.view===6?'cupola':'orbit'
 const needs=q=>!warmed.has(view(q)+Number(rays.active))
 async function prepare(q,input={x:0,y:0,down:false}){
  const key=view(q),active=rays.active
  update(0,q,input,!q)
  if(atSea)await coast.prepare(finish,active,render)
  else await finish.prepare(scene,cam,active?rays:null,render)
  warmed.add(key+'0')
  if(active)warmed.add(key+'1')
 }
 return {update,render,orbit,look,resize,configure,needs,prepare,canvas,rays,stats:renderer.info.render}
}
