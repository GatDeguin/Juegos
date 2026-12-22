import * as T from 'three'
import {blend} from './flight.mjs'

// A short ribbon of condensation on each wingtip. Work in the local frame of
// the flier, evaluating from simulation time so seeks and cuts match the run.
export function wake(body,j){
 const segments=40
 const shape=new T.PlaneGeometry(1,1,2,segments)
 const positions=shape.getAttribute('position')
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  uniforms:{strength:{value:0}},
  vertexShader:`varying vec2 coord;
   void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 coord; uniform float strength;
   void main(){
    float k=abs(coord.x-.5)*2.;
    float a=(.68*exp(-k*12.)+.32*exp(-k*k*4.))*smoothstep(.0,.7,coord.y);
    gl_FragColor=vec4(.84,.93,1.,a*strength*(1.-smoothstep(.91,1.,coord.y)));
   }`
 })
 const ribbon=new T.Mesh(shape,material)
 ribbon.frustumCulled=false;ribbon.renderOrder=6;body.add(ribbon)
 return (f,hand)=>{
  const load=blend(f.speed,32,59)*(.42+.43*Math.abs(f.roll)+.22*blend(f.s,900,1110)*(1-blend(f.s,2130,2370)))
  ribbon.visible=load>.01&&!f.reset
  if(!ribbon.visible)return
  material.uniforms.strength.value=load*(1-.8*f.tuck)*.46
  for(let i=0;i<=segments;i++){
   const t=i/segments,angle=t*12-f.t*14+j*2
   const x=hand.x+j*t*(.65+.105*Math.sin(angle))
   const y=hand.y+t*(.21+.063*Math.cos(angle))
   const z=hand.z+t*3.8
   for(let c=0;c<3;c++){
    const r=(c-1)*(.022+t*.155)
    positions.setXYZ(i*3+c,x+j*r,y+.27*r,z)
   }
  }
  positions.needsUpdate=true
 }
}
