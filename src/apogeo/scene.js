import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {makeBay,v,batch,surface} from './hardware.js'
import {suit} from './gloves.js'
import {createSky} from './sky.js'
import {optics} from './optics.js'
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
 {day:0,aurora:0,dawn:1,course:.081,angle:.04}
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
 const rim=new T.DirectionalLight(0x91c9ff,1.75);rim.position.set(15,6,-20)
 const hemi=new T.HemisphereLight(0xbcd9ff,0x779fee,1.12)
 scene.add(sun,rim,hemi)
 return env=>{
   sun.position.set(-44,53,27-env.dawn*60)
   sun.intensity=1.34+3.32*env.day+2.93*env.dawn
   sun.color.setRGB(1,.94-.27*env.dawn,.81-.39*env.dawn)
   rim.intensity=1.32+.34*env.day+.82*env.aurora
   rim.color.setRGB(.29,.58+.36*env.aurora,1-.18*env.aurora)
   hemi.intensity=.44+env.day*.39
   hemi.groundColor.setRGB(.16+.25*env.dawn,.27+.18*env.aurora,.64-.48*env.dawn)
   scene.environmentIntensity=.32+env.day*.4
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
 const finish=optics(renderer,compact),solarDir=v()
 const sky=createSky({landMap,cloudMap,cityMap,skyMap,moonMap,lightsMap},compact)
 scene.add(sky.mesh,iss)
 environment(renderer,scene)
 const illuminate=lighting(scene)
 const bays=sites.map((s,i)=>makeBay(scene,i))
 const hands=suit(cam)
 const ray=new T.Raycaster(),plane=new T.Plane(),at=v()
 const env={...environments[0]}
 let prevLight=-10,prevIndex=-1,ratio=1,moving=0,quality='auto',side=1,band=0xb32116
 const resize=()=>{
  cam.aspect=innerWidth/innerHeight
  cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.55,.572/cam.aspect)))
  cam.updateProjectionMatrix()
  const budget=quality==='eco'?940000:quality==='high'?5200000:3500000
  ratio=Math.min(devicePixelRatio*(quality==='high'?1.3:1),2,Math.sqrt(budget/(innerWidth*innerHeight)))
  renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false)
 }
 window.addEventListener('resize',resize);resize()
 const orbit={yaw:-.48,pitch:.23,radius:91,view:2,idle:true}
 orbit.shore={yaw:0,pitch:0,radius:91}
 let coast,atSea=false
 const look={yaw:0,pitch:0}
 let calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 function configure(opt){
  calm=opt.stable;side=opt.hand==='left'?-1:1;band=opt.color
  if(quality!==opt.quality){quality=opt.quality;resize()}
 }
 let elapsed=0
 function update(dt,q,input,free){
  elapsed+=dt
  const t=elapsed,idx=free?orbit.view:q.index,bay=bays[idx]
  atSea=idx===4
  if(atSea){
   coast??=createCoast(renderer,compact,scene.environment)
   coast.update(t,dt,orbit.shore,cam.aspect)
   prevIndex=-1
   return
  }
  if(idx!==prevIndex)prevLight=-10
  const target=environments[idx],jump=prevIndex===-1
  prevIndex=idx
  for(const k in env)env[k]=mix(env[k],target[k],jump?1:1-Math.exp(-dt*1.64))
  illuminate(env)
  if(Math.abs(env.dawn-prevLight)>.03){renderer.shadowMap.needsUpdate=true;prevLight=env.dawn}
  for(const z of bays){
   z.g.visible=!free&&z===bay
   z.light.visible=!free&&z===bay
  }
  if(free){
   if(orbit.idle&&!calm)orbit.yaw+=dt*.023
   const {yaw,pitch,radius}=orbit
   const c=Math.cos(pitch)
   cam.position.set(Math.sin(yaw)*c*radius,Math.sin(pitch)*radius+3,Math.cos(yaw)*c*radius+4)
   cam.lookAt(0,3,4)
   cam.rotateZ(-.13)
  }else{
   const s=q.site,center=bay.g.position
   bay.update(q)
   const flight=q.phase==='flight'
   const u=flight?smooth(q.travel):1
   const start=[[-38,21,69],[-30,11,34],[0,10,42],[30,14,34]][idx]
   const end=bay.g.localToWorld(v(0,.135,1.36))
   const p=v(...start).lerp(end,u)
   p.y+=Math.sin(u*Math.PI)*(idx===0?2:3.5)
   p.z+=Math.sin(u*Math.PI)*(idx===0?2.4:4.8)
   // Sweep around the bay on the tether, approaching its working side.
   const delta=p.clone().sub(center)
   const startAz=Math.atan2(start[0]-center.x,start[2]-center.z)
   const az=mix(startAz,s.yaw,smooth(clamp((u-.12)/.83)))
   const range=Math.hypot(delta.x,delta.z)
   const radius=mix(range,Math.max(range,Math.hypot(end.x-center.x,end.z-center.z)+(1-u)*7),smooth(u))
   p.x=center.x+Math.sin(az)*radius
   p.z=center.z+Math.cos(az)*radius
   const breath=calm?0:Math.sin(t*1.31)*.006
   if(!calm)p.add(v(input.x*.024,breath+input.y*.014,.012*Math.sin(t*.7)).multiplyScalar(u))
   cam.position.copy(p)
   const lookAt=center.clone().lerp(v(0,2,5),[.68,.23,.22,.26][idx]*(1-u))
   lookAt.y+=u*.126
   cam.lookAt(lookAt)
   cam.rotateY(look.yaw);cam.rotateX(look.pitch)
   if(!calm)cam.rotateZ((1-u)*(-.176+.016*Math.sin(t*.6))+Math.sin(t*.48)*.008)
  }
  const attitude=free?0:q.site.yaw*smooth(clamp((smooth(q.travel)-.14)/.82))
  sky.update(t,{...env,attitude})
  solarDir.set(-.57+.21*env.dawn,.37-.355*env.dawn,-1).normalize().applyAxisAngle(v(0,1,0),attitude)
  cam.updateMatrixWorld(true)
  cam.children.forEach(o=>o.visible=!free)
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
  hands(t,moving,input,cam.aspect,Math.tan(T.MathUtils.degToRad(cam.fov*.5)),{aim,side,band,calm,weld,grip:tool,on:weld&&q.working,air:q.air})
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
  if(atSea)coast.render(finish)
  else finish(scene,cam,solarDir,env.day*.45+env.dawn,1.03)
 }
 return {update,render,orbit,look,resize,configure,canvas,stats:renderer.info.render}
}
