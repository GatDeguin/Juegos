import {radiance} from './radiance.js'
import * as T from 'three'
import {smooth,mix,dt,floor} from './surf.mjs'
import {swell} from './swell.mjs'

// The lip stretches into a thin, translucent curtain before it atomises.
// Share the launch strip with the free droplets, including after a replay seek.
export function curtain(scene,foam,lighting){
 const rows=210,slices=15,n=rows*slices
 const geo=new T.BufferGeometry(),tri=[]
 const attribute=name=>{
   const data=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
   geo.setAttribute(name,data)
   return data
 }
 const pos=attribute('position'),sheet=attribute('sheet')
 for(let k=1;k<rows;k++)for(let j=1;j<slices;j++){
   const p=k*slices+j
   tri.push(p-slices-1,p-slices,p-1,p-1,p-slices,p)
 }
 geo.setIndex(tri)
 const material=new T.ShaderMaterial({
   uniforms:{...lighting,foam:{value:foam},time:{value:0}},transparent:true,depthWrite:false,
   side:T.DoubleSide,forceSinglePass:true,
   vertexShader:`
    attribute vec3 sheet;
    varying vec3 flow;
    varying float light;
    void main(){
      vec3 sight=normalize(position-cameraPosition);
      light=pow(max(.0,dot(sight,normalize(vec3(-.28,.022,-1.)))),8.);
      flow=sheet;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`${radiance}
    varying vec3 flow;
    varying float light;
    uniform float time;
    uniform sampler2D foam;
    void main(){
      if(flow.z<.002)discard;
      float t=flow.y;
      vec2 p=vec2(.78*flow.x-.16*time,.39*t-1.31*time);
      p.x+=.047*sin(18.*p.y+12.*flow.x+time)*(.23+t);
      float a=texture2D(foam,p).r;
      float b=texture2D(foam,p*vec2(2.87,1.71)+.081*a).r;
      float bubbles=texture2D(foam,vec2(flow.x*3.87,.88*t-3.1*time)+.09*b).r;
      float lace=.48*a+.32*b+.25*bubbles;
      float wisps=smoothstep(-.09,.23,lace-.68*t+.18);
      float grain=texture2D(foam,vec2(flow.x*2.16-.53*time,t*.36-2.1*time)+.067*bubbles).r;
      float tears=smoothstep(.16,.53,.49*lace+.62*grain+.19*a);
      float stream=texture2D(foam,vec2(4.6*flow.x-.78*time+.41*p.x,.33*t-.74*time)+.034*grain).r;
      float alpha=flow.z*(1.-smoothstep(.24,1.,t))*wisps*tears*(.62+stream*1.58);
      vec3 c=mix(vec3(.36,.69,.72),vec3(1.,.99,.91),smoothstep(.16,.74,lace));
      c+=vec3(.23,.146,.064)*light;
      gl_FragColor=vec4(sprayLight(c,light),clamp(alpha*(.55+.73*b+.32*bubbles),0.,1.));
    }`
 })
 const mesh=new T.Mesh(geo,material)
 mesh.frustumCulled=false
 mesh.renderOrder=1
 scene.add(mesh)
 // Sample the moving edge where the parcel was shed. Reusing the current
 // cross section would lift the entire hanging sheet as the lip retracts.
 function emitted(row,d,out){
   const f=Math.max(0,Math.min(288,(4+d-row.distance)/.108))
   const j=Math.floor(f),a=row.points[j],b=row.points[j+1]
   out.x=mix(a.x,b.x,f-j);out.y=mix(a.y,b.y,f-j)
   out.energy=mix(a.energy,b.energy,f-j);out.curl=mix(a.curl,b.curl,f-j)
 }
 const older={},newer={}
 return (s,strip,history)=>{
   material.uniforms.time.value=s.t
   for(let k=0;k<rows;k++){
     const q=strip[k],z=4-.108*k,d=s.d-z
     const level=swell(q.x,d,s.t)
     for(let j=0;j<slices;j++){
       const t=j*.026,age=t/dt-(s.subTick||0),born=s.t-t
       const n=Math.max(0,Math.floor(age)),f=age-n
       if(j){
         emitted(history[n],d,newer)
         emitted(history[n+1],d,older)
       }
       const x0=j?mix(newer.x,older.x,f):q.x,y0=j?mix(newer.y,older.y,f):q.y
       const power=j?mix(newer.energy,older.energy,f):q.energy
       const fold=smooth(.03,.74,j?mix(newer.curl,older.curl,f):q.curl)
       const wind=Math.sin(4.7*d-7.11*born)+.39*Math.sin(17.1*d-4.3*born)
       const tendril=.5+.5*Math.sin(9.7*d-5.3*born+.64*wind)
       const life=Math.min(.36,(.145+.165*power+.082*tendril)*(.91+.38*fold))
       const density=smooth(.04,.47,power)*smooth(.0,.37,y0)*smooth(-17,-7,z)
       const x=x0+.01+t*(-1.71+.83*fold+.46*wind)+t*t*(1.85+.58*wind-(s.wind?3.8:0))
       const y=y0+.008+t*(.27-3.45*fold-.89*tendril)-4.905*t*t
       const index=k*slices+j
       pos.setXYZ(index,x,y,z+t*(.38+.16*wind))
       sheet.setXYZ(index,d,Math.min(1,t/life),density*(.81+.26*tendril+.31*fold)*smooth(-.04,.055,y-floor(x)-level))
     }
   }
   pos.needsUpdate=sheet.needsUpdate=true
 }
}
