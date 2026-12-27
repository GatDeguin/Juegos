import * as T from 'three'
import {sites,mix,clamp,smooth} from './game.js'

export const starts=[[-34,21,88],[-30,11,34],[0,10,42],[30,14,34]]
export const bayTilt=[-.26,-.26,-.245,-.15]
export function dockEye(index,side){
 const site=sites[index]
 return new T.Vector3(.102*side,.135,1.36)
  .applyEuler(new T.Euler(bayTilt[index],site.yaw,0,'YXZ'))
  .add(new T.Vector3(...site.pos))
}
export function approachPath(index,side){
  const c=new T.Vector3(...sites[index].pos)
  const a=new T.Vector3(...starts[index]),b=dockEye(index,side)
  const from=Math.atan2(a.x-c.x,a.z-c.z),to=Math.atan2(b.x-c.x,b.z-c.z)
  const turn=Math.atan2(Math.sin(to-from),Math.cos(to-from))
  const path=new T.CatmullRomCurve3(Array.from({length:61},(_,i)=>{
   const u=i/60,lift=Math.sin(u*Math.PI)
   const p=a.clone().lerp(b,u)
   p.y+=lift*(index===0?2:3.5);p.z+=lift*(index===0?2.4:4.8)
   // Rise above the cylinder on the inward turn to Kibō. The offset and
   // its onset are continuous and the port itself stays fixed.
   if(index===2)p.y+=4.6*lift*smooth(clamp((u-.42)/.34))
   const az=from+turn*smooth(clamp((u-.08)/.81))
   const range=Math.hypot(p.x-c.x,p.z-c.z)
   const radius=mix(range,Math.max(range,Math.hypot(b.x-c.x,b.z-c.z)+(1-u)*7),smooth(u))
   p.x=c.x+Math.sin(az)*radius;p.z=c.z+Math.cos(az)*radius
   return p
  }))
  return path
}
