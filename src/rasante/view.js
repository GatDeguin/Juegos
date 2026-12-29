import {moonlight} from './luna.js'
import * as T from 'three'
import {flightLens} from './lens.js'
import {weather} from './weather.js'
import {makePilot,V,equipment} from './pilot.js'
import {launchPose,ledgeY} from './exit.mjs'
import {makeRival} from './rival.js'
import {terrain,textures} from './terrain.js'
import {clamp,blend,gap,impactPose} from './flight.mjs'
import {underCanopy} from './parachute.mjs'
export async function makeView(canvas){
 const engine=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 engine.shadowMap.enabled=true
 engine.shadowMap.type=T.PCFShadowMap
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(61,1,.035,3220)
 const sunField={value:null}
 const vapour=weather(),lens=flightLens(engine,sunField,vapour)
 const trace={value:false}
 const maps=await textures(),draw=terrain(scene,maps,sunField,vapour,trace)
 scene.background=new T.Color(0x9dbbd9)
 scene.fog=new T.Fog(0x82a6c1,27,267)
 const sky=new T.HemisphereLight(0xfff6e8,0x819dcd,1.58)
 scene.add(sky,cam)
 const sun=new T.DirectionalLight(0xffddaf,2.48),rim=new T.DirectionalLight(0xfff3df,2)
 scene.add(sun,rim,sun.target)
 rim.position.set(2,2,3)
 sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024)
 sun.shadow.radius=1.7
 Object.assign(sun.shadow.camera,{left:-36,right:36,top:38,bottom:-38,near:.8,far:191})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.067
 sun.shadow.bias=-.00023
 // Warm the main surface programs and height textures before launch.
 const surfaces=new Map()
 for(const mesh of scene.children){
  const flags=mesh.material?.defines
  if(flags?.GLACIER||flags?.RIVERBED||flags?.GRANITE)surfaces.set(mesh.material,mesh.geometry)
 }
 const warm=new T.Group()
 for(const [material,geometry] of surfaces)warm.add(new T.Mesh(geometry,material))
 for(const map of [maps[0],maps[1],maps[4],maps[5],maps[7],sunField.value])engine.initTexture(map)
 // The main pass writes linear light into a half-float target. Compiling
 // against the default sRGB canvas would warm the wrong program variants.
 const preflight=lens?new T.WebGLRenderTarget(8,8,{type:T.HalfFloatType}):null
 try{
  engine.setRenderTarget(preflight)
  await engine.compileAsync(warm,cam,scene)
 }finally{
  engine.setRenderTarget(null)
  preflight?.dispose()
 }
 const env=maps[2].clone();env.mapping=T.EquirectangularReflectionMapping
 const rival=makeRival(scene)
 const pilot=makePilot(scene,cam,env,sunField),gear=equipment(scene)
 // Only adjust the suit fabric and sail, never the terrain or ghost.
 const cloth=new Set()
 scene.traverse(o=>{
  if(o.isMesh&&o.material?.color?.getHex()===0xf59b08)cloth.add(o.material.color)
 })
 function suit(color){for(const c of cloth)c.setHex(color)}
 let lite=false,requested=true
 function setRayTracing(on){
  requested=!!on
  trace.value=requested&&!lite&&!!lens
 }
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
 // Render over the scene, also in captured video and when scrubbing a replay.
 const curtain=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const fade=new T.MeshBasicMaterial({color:0x0a2031,transparent:true,depthTest:false,depthWrite:false})
 curtain.add(new T.Mesh(new T.PlaneGeometry(2,2),fade))
 const pos=V(),offset=V(),orient=new T.Euler(),keyOffset=V(-66,65,-36)
 function resize(mode){
  lite=mode==='lite'
  setRayTracing(requested)
  sun.castShadow=!lite
  const w=canvas.clientWidth,h=canvas.clientHeight
  const scale=Math.min(devicePixelRatio,Math.sqrt((mode==='lite'?750000:2180000)/Math.max(1,w*h)))
  engine.setSize(Math.max(1,w*scale),Math.max(1,h*scale),false)
  cam.aspect=w/h
  lens?.resize(!lite)
 }
 function render(f,mode,stable=false,fin=0,options={}){
  const hit=impactPose(f)
  const launch=launchPose(f),q=blend(fin,0,1.54),flightPitch=f.pitch
  if(fin){
   f=underCanopy(f,fin,options.sail)
   mode='chase'
  }
  pos.set(f.x,f.y,-f.s)
  const pov=mode==='pov',front=mode==='front'
  const low=blend(f.s,1780,1890)*(1-blend(f.s,1940,2060))
  const bank=blend(Math.abs(f.roll),.23,.87)
  const dynamic=!front&&mode!=='orbit'&&!fin&&!f.reset&&!reduced.matches&&!stable
  const rush=dynamic||fin&&!stable&&!reduced.matches?blend(f.speed,36,68)*(1-q):0
  const pitch=flightPitch-.108+.105*blend(-flightPitch,.28,.81)+.044*blend(f.s,1510,1615)*(1-blend(f.s,1656,1695))-.072*low-.17*blend(f.s,2020,2090)*(1-blend(f.s,2200,2340))-.065*blend(f.s,1990,2070)*(1-blend(f.s,2250,2400))
  // Keep the camera boom clear of the lines while the torso rotates upright.
  orient.set(flightPitch,-f.yaw,0,'YXZ')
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
   const lift=(1-low)*(.315-.15*bank)
   const arc=dynamic?(.137+.31*f.roll)*(1-low)*blend(cam.aspect,.65,1.4)*(1-q):0
   offset.set(pov?0:1.53*side+arc*(1-room),pov?.105:.87-.35*low+lift,pov?-.82:2.94+1.11*low+.45*bank+.57*side*side).applyEuler(orient)
   cam.position.copy(pos).add(offset)
   if(!pov){
    for(let i=0;i<5&&gap(cam.position.x,cam.position.y,-cam.position.z)<.21;i++){
     offset.multiplyScalar(.85);cam.position.copy(pos).add(offset)
    }
   }
   cam.rotation.set(pitch-lift*.19,arc*.23-f.yaw*.61,stable||reduced.matches?0:-f.roll*.096,'YXZ')
  }
  if(launch){
   const {t,blend:weight,pitch:body,crouch,breath}=launch
   const follow=blend(t,-1.05,.48)
   const natural=stable||reduced.matches
   if(mode==='orbit'){
    cam.position.y+=Math.max(0,ledgeY+.21-cam.position.y)*blend(cam.position.z,.93,1.49)*weight
    cam.lookAt(pos)
   }else{
    const orientation=cam.quaternion.clone()
    if(pov){
     // Eye position follows the helmet and arcs past the edge before pitching down.
     offset.set(f.x,f.y+.77*Math.sin(body)+.09,-f.s-.77*Math.cos(body)-.064)
     cam.position.lerp(offset,weight)
     cam.rotation.set(-.88-.115*crouch+.17*follow+.018*breath,0,0,'YXZ')
     cam.fov+=(86-cam.fov)*weight
    }else{
     const side=front?-1.49:natural?.52:1.5-.78*follow
     offset.set(side,front?.34:1.04+1.39*follow+.065*breath,front?-2.58:2.57-.88*follow)
     cam.position.lerp(offset.add(pos),weight)
     cam.lookAt(f.x-(front?0:-.18)*(1-follow),f.y-.057-.52*follow,-f.s-(front?0:.84)*(1-follow))
     cam.fov+=(natural?0:5)*weight
    }
    cam.quaternion.slerp(orientation,1-weight)
    cam.updateProjectionMatrix()
   }
  }
  if(fin){
   const follow=blend(fin,0,1.43)
   const from=cam.quaternion.clone()
   // Let the rig settle, then drift back to reveal the lake and peaks.
   // Keep the horizon level and leave the pilot below the skyline.
   const reveal=blend(fin,1.15,6.9)
   const wide=blend(cam.aspect,.55,1.5)
   const turn=Math.sin(options.sail?.heading||0)
   const side=2.3+reveal*2.8*wide
   const range=12.3+reveal*(4.2+4.7*wide)
   const eye=V(pos.x+side-6.6*turn,pos.y+6.05+reveal*2.6,pos.z+range-1.4*turn*turn)
   cam.position.lerp(eye,follow)
   cam.lookAt(pos.x+2.1*turn+reveal*3.8*wide,pos.y+2.45+reveal*2.2,pos.z)
   cam.quaternion.slerp(from,1-follow)
  }
  // Actual camera translation yields different motion on nearby rock and
  // distant ridges. Keep head orientation out of the pilot's flight state.
  const gaze=options.gaze
  if(gaze&&!front&&mode!=='orbit'){
   const gain=(stable||reduced.matches) ? .54 : 1
   offset.set(gaze.x*(pov?.245:fin?1.45:.85),gaze.y*(pov?.16:.46),-gaze.depth*(pov?.16:.55))
   offset.multiplyScalar(gain).applyQuaternion(cam.quaternion)
   // Sweep the additional camera movement, never move the player.
   const n=Math.ceil(offset.length()/.05)
   for(let i=1;i<=n;i++){
    const h=i/n
    if(gap(cam.position.x+offset.x*h,cam.position.y+offset.y*h,-cam.position.z-offset.z*h)<.12){
     offset.multiplyScalar((i-1)/n);break
    }
   }
   cam.position.add(offset)
   cam.rotateY(-gain*((pov?.43:.26)*gaze.yaw+.085*gaze.x))
   cam.rotateX(gain*((pov?.29:.17)*gaze.pitch+.047*gaze.y))
  }
  if(hit?.recoil&&!stable&&!reduced.matches&&mode!=='orbit'){
   cam.rotateX(-.09*hit.recoil)
   cam.rotateZ(-.072*hit.recoil*f.hit.side)
  }
  rival(f,options.hideRival||f.reset?null:options.ghost)
  // Blue bounce light at the bottom of the crevasse and a warm rim at its exit.
  const ice=blend(f.s,900,1130)*(1-blend(f.s,2010,2160))
  const shade=ice*(.48+.28*Math.cos(f.s*.041)+.24*Math.sin(f.s*.075))
  sky.color.setRGB(.99-.37*shade,.916-.12*shade,.81+.26*shade)
  sunField.bounce(f.s,sky.groundColor)
  const dawn=blend(f.s,3430,3870)
  sun.intensity=3.36-1.26*shade+.47*dawn
  rim.intensity=1.20+.58*ice
  rim.color.setRGB(.69-.14*ice,.79+.04*ice,1.)
  // La luna conserva el lado iluminado del relieve. La luz del cielo
  // llega al traje desde arriba y el glaciar devuelve una fracción azul.
  const night=moonlight.value
  scene.fog.color.setHex(night?0x1e3457:0x82a6c1)
  sky.intensity=night?.48:1.58
  sun.color.setHex(night?0xbedbff:0xffddaf)
  if(night){
   sun.intensity*=.46;rim.intensity*=.42
   sky.color.setRGB(.37,.59,1)
   sky.groundColor.multiplyScalar(.47)
  }
  sun.target.position.set(f.x,f.y+Math.sin(f.pitch)*14,-f.s-14)
  sun.position.copy(sun.target.position).add(keyOffset)
  cam.updateMatrixWorld()
  const brake=options.sail?.brake||0
  const body=hit?.body||f
  const grips=pilot(body,mode,q,pov?gaze:null,brake)
  gear(body,launch,pov,q,brake,grips)
  draw(f,cam,dynamic&&!lite,lite||!lens)
  if(lens&&!lite)lens.render(scene,cam,f,dynamic,trace.value)
  else engine.render(scene,cam)
  if(hit?.veil>0){
   fade.opacity=hit.veil
   const clear=engine.autoClear
   engine.autoClear=false
   engine.render(curtain,flat)
   engine.autoClear=clear
  }
 }
 resize('high')
 return {engine,cam,render,resize,suit,setRayTracing,get rayTracing(){return trace.value},canTrace:!!lens}
}
