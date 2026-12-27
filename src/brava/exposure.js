import * as T from 'three'
import {mix} from './surf.mjs'

// The score, input events, cuts and emission history always belong to the
// last completed physics step. Never integrate the simulation during a seek.
const continuous=['t','x','dx','d','speed','air','up','low','reach','handY','turn','bank','trim','pressure',
 'rollLag','heading','compress','lean','shift','swing','load','heave','grip','lensWet','splash','runoff']
export function between(a,b,f){
 if(!b||f<=0||a===b)return a
 if(f>=1)return b
 const state={...a,subTick:f,railAnchor:a}
 for(const field of continuous)state[field]=mix(a[field],b[field],f)
 if(b.origin){
   state.origin=b.origin;state.landing=b.landing;state.lip=b.lip
   state.entryX=b.entryX;state.entryD=b.entryD;state.entrySpeed=b.entrySpeed
   state.wash=b.wash;state.impact=b.impact;state.age=mix(a.age||0,b.age,f)
 }
 // A release updates the vertical speed at the start of a jump.
 if(!a.air&&b.air){state.released=b.released;state.up=b.up}
 if(a.air&&!b.air)state.up=a.up
 if(b.runoff===0)state.runoff=a.runoff
 return state
}

// Eight actual WebGL draws over 1/240 s for a 45 degree shutter at 30 fps.
// Only allocated for offline encoding. No history blends across cuts, and
// stationary geometry stays sharp while fast droplets trace their own paths.
export function shutter(renderer){
 const frames=Array.from({length:8},()=>null)
 const uniforms={samples:{value:frames}}
 const material=new T.ShaderMaterial({
   depthTest:false,depthWrite:false,uniforms,
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
     uniform sampler2D samples[8];
     varying vec2 st;
     vec3 linearRGB(vec3 v){
       return mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v));
     }
     void main(){
       vec3 sum=vec3(0.);
       #pragma unroll_loop_start
       for(int i=0;i<8;i++){
         sum+=linearRGB(texture2D(samples[i],st).rgb);
       }
       #pragma unroll_loop_end
       vec3 v=.125*sum;
       vec3 c=mix(12.92*v,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));
       gl_FragColor=vec4(c,1.);
     }`
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 const camera=new T.Camera(),scene=new T.Scene()
 quad.frustumCulled=false;scene.add(quad)
 return (a,b,draw)=>{
   const {width,height}=renderer.domElement
   for(let j=0;j<frames.length;j++){
     let copy=frames[j]
     if(!copy||copy.image.width!==width||copy.image.height!==height){
       copy?.dispose()
       frames[j]=copy=new T.FramebufferTexture(width,height)
     }
     draw(between(a,b,.25*(j+.5)/frames.length))
     renderer.copyFramebufferToTexture(copy)
   }
   renderer.render(scene,camera)
 }
}
