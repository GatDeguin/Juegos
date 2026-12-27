import * as T from 'three'
import {lighting} from './water.js'
import {optics} from './optics.js'
import {reef} from './reef.js'
import {shoals} from './creatures.js'
import {particles,items,refill} from './treasure.js'
import {pearl} from './pearl.js'
import {diver} from './diver.js'
import {salvage} from './salvage.js'
import {markers} from './markers.js'
import {clamp,height} from './game.js'

export function ocean(canvas,prefs,assets){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.055,116)
  const {uniforms,make,sky}=lighting(assets.maps)
  scene.add(camera,sky)
  const terrain=reef(scene,make,assets.tiles)
  const animals=shoals(scene,make),targets=items(scene,make,uniforms),motes=particles(scene)
  const hands=diver(camera,pearl(uniforms),refill(make)),point=new T.Vector3()
  const safety=markers(scene,make)
  const chest=salvage(scene,make,uniforms)
  const pipeline=optics(renderer,scene,camera,uniforms,motes.seeds)
  const pixels={eco:518400,medium:921600,high:1750000,ultra:3686400}
  let w,h
  function resize(){
    w=innerWidth;h=innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio,prefs.quality==='ultra'?2:1.65,Math.sqrt(pixels[prefs.quality]/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.fov=clamp(68+27*(1.26-w/h),68,94)
    camera.updateProjectionMatrix()
    pipeline.resize(prefs.quality)
  }
  function draw(g,fast){
    if(w!==innerWidth||h!==innerHeight)resize()
    const t=g.time+(g.chest?.time||0),still=prefs.stable
    uniforms.time.value=t
    uniforms.breath.value=g.respiration??t/4.9
    camera.position.set(g.x,g.y+(still?0:.038*Math.sin(2.16*t)),0)
    camera.rotation.set(still?0:clamp(g.vy*.006,-.04,.04),0,still?0:clamp(-g.vx*.011,-.074,.074),'XYZ')
    targets(g)
    const d=chest(g,camera,prefs)
    uniforms.travel.value=d
    uniforms.level.value=g.depth+g.y
    uniforms.deep.value=T.MathUtils.smoothstep(d,40,147)
    terrain(d)
    safety(t,d,uniforms.level.value)
    animals(t,d,camera.position,uniforms.wreck.value)
    motes.update(t,d,canvas.height,g)
    hands(g,t,fast,prefs.accent,still,T.MathUtils.smoothstep(g.chest?.time||0,.42,1.76))
    pipeline.render()
    if(g.chest)return {}
    const next=g.objects.find(o=>!o.done&&o.kind==='pearl')
    if(!next)return {}
    const y=height(next,t)
    point.set(next.x,y,Math.min(-.1,d-next.z)).project(camera)
    return {aligned:Math.hypot(next.x-g.x,y-g.y)<g.radius,x:point.x,y:point.y}
  }
  return {draw,resize,prepare:async()=>{resize();await pipeline.compile()}}
}
