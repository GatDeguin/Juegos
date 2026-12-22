import {radiance} from './radiance.js'
import * as T from 'three'
import {smooth,dt} from './surf.mjs'

// Droplets below a pixel are integrated as small clouds. Each follows the
// launch strip at its birth tick, so the plume outlives the breaking lip.
// Two populations: offshore wind above the crest, rebound at water level.
export function spindrift(scene,foam,field,lighting){
 const count=1540,geometry=new T.BufferGeometry()
 function buffer(name,size){
   const b=new T.BufferAttribute(new Float32Array(count*size),size).setUsage(T.DynamicDrawUsage)
   geometry.setAttribute(name,b)
   return b
 }
 const pos=buffer('position',3),mist=buffer('mist',4)
 const uniforms={...lighting,foam:{value:foam},field:{value:field},pixels:{value:1}}
 const material=new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:`
     attribute vec4 mist;
     uniform float pixels;
     varying vec4 air;
     varying float sun;
     void main(){
       vec4 p=modelViewMatrix*vec4(position,1.);
       gl_Position=projectionMatrix*p;
       gl_PointSize=clamp(pixels*mist.x/max(.2,-p.z),1.,290.);
       vec3 ray=normalize(position-cameraPosition);
       sun=pow(max(0.,dot(ray,normalize(vec3(-.28,.022,-1.)))),8.);
       air=mist;
       air.y*=smoothstep(.18,.96,-p.z);
     }`,
   fragmentShader:`${radiance}
     varying vec4 air;
     varying float sun;
     uniform sampler2D field;
     uniform sampler2D foam;
     void main(){
       vec2 q=gl_PointCoord-.5;
       float life=air.w;
       vec2 wind=vec2(air.z,air.z*.529)+vec2(-.036,.056)*life;
       vec2 flow=texture2D(field,wind+q*.27).rg-.5;
       vec2 d=q+flow*.23;
       float cloud=1.-smoothstep(.033,.233,dot(d,d));
       float lace=texture2D(foam,q*vec2(.42,.55)+wind+flow*.071).r;
       float inner=texture2D(field,wind+.126*q+flow*.071).b;
       float a=cloud*air.y*(.16+1.79*lace)*(.54+.89*inner);
       vec3 hue=mix(vec3(.39,.65,.71),vec3(1.,.974,.893),.19+.73*inner+.18*life);
       hue+=vec3(.24,.137,.049)*sun;
       float fade=1.-smoothstep(.16,.244,dot(q,q));
       gl_FragColor=vec4(sprayLight(hue,sun),clamp(a*fade,0.,1.));
     }`
 })
 const haze=new T.Points(geometry,material)
 haze.renderOrder=3;haze.frustumCulled=false;scene.add(haze)
 let seed=84387
 const seeds=Array.from({length:count},(_,i)=>{
   const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   return {impact:i<860,a:random(),b:random(),c:random(),w:random(),life:19+Math.floor(10*random())}
 })
 return (s,history,pixels)=>{
   uniforms.pixels.value=pixels
   let n=0
   for(const {impact,a,b,c,w,life} of seeds){
     const ticks=(s.tick+Math.floor(a*life))%life
     const age=ticks+(s.subTick||0),phase=age/life,t=age*dt
     const strip=history[ticks]
     const length=impact?6.5:16
     const offset=(s.d/length+b)%1
     const z=3.85+(offset-1)*length
     const index=(4-z+s.d-strip.distance)/.108
     const j=Math.floor(index),u=index-j,p=strip.points[j],q=strip.points[j+1]
     const A=impact?p.strike:p,B=impact?q.strike:q
     const hanging=smooth(.11,.57,p.curl)*(1-smooth(.74,.98,p.curl))
     const force=impact?A.power+(B.power-A.power)*u:1-smooth(.09,.56,p.curl)+.86*hanging
     if(force<.015)continue
     const energy=p.energy+(q.energy-p.energy)*u
     const fade=smooth(0,.23,phase)*(1-smooth(.32,1,phase))
       *smooth(0,.09,offset)*smooth(1,.82,offset)
     const density=force*fade*energy*(impact?.25:.166)
     if(density<.002)continue
     const vx=impact?.7+2.5*c:-.94+.93*c+4.7*t*p.wind-hanging*(1.42-.61*c)
     const vy=impact?1.22+2.57*w:.24+3.59*w-hanging*(3.72+1.24*w)
     const x=A.x+(B.x-A.x)*u+t*vx
     const y=A.y+(B.y-A.y)*u+t*(vy-4.905*t)
     pos.setXYZ(n,x,y,z-t*(impact?1.6:1.02+1.65*hanging))
     mist.setXYZW(n,(.12+.29*w+.48*phase)*(impact?1:1.42),density,c*4,phase)
     n++
   }
   geometry.setDrawRange(0,n)
   pos.needsUpdate=mist.needsUpdate=true
 }
}
