import {radiance} from './radiance.js'
import * as T from 'three'
import {smooth} from './surf.mjs'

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
 return (s,strip)=>{
   material.uniforms.time.value=s.t
   for(let k=0;k<rows;k++){
     const q=strip[k],z=4-.108*k,d=s.d-z
     const fold=smooth(.03,.74,q.curl)
     const wind=Math.sin(4.7*d-7.11*s.t)+.39*Math.sin(17.1*d-4.3*s.t)
     const tendril=.5+.5*Math.sin(9.7*d-5.3*s.t+.64*wind)
     const life=(.092+.107*q.energy+.086*tendril)*(.62+.67*fold)
     const density=smooth(.04,.43,q.energy)*smooth(.01,.42,q.y)*smooth(-17,-7,z)
     for(let j=0;j<slices;j++){
       const v=j/(slices-1),t=v*life
       const x=q.x+.015+t*(-1.25+.88*fold+.54*wind)+t*t*(2.63+q.wind)
       const y=q.y+.011+t*(.56-2.99*fold-.96*tendril)-4.905*t*t
       const index=k*slices+j
       pos.setXYZ(index,x,y,z+t*(.38+.16*wind))
       sheet.setXYZ(index,d,v,density*(.82+.21*tendril+.34*fold)*smooth(-.025,.045,y))
     }
   }
   pos.needsUpdate=sheet.needsUpdate=true
 }
}
