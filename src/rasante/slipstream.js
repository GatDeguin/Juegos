import * as T from 'three'
import {rng,blend,path,grade} from './flight.mjs'

// Project both ends of each exposure through the current camera. The flecks
// remain fixed to the valley as the player banks, cuts to the helmet or seeks.
export function slipstream(scene){
 const rand=rng(752),count=1800
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const seeds=[]
 for(let i=0;i<count;i++)seeds.push(rand(),rand(),rand(),rand())
 geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
 geo.instanceCount=count
 const uniforms={level:{value:path(1944)-1.58},slope:{value:grade(1944)},origin:{value:new T.Vector3()},air:{value:new T.Vector3()},
  clock:{value:0},veil:{value:0},leaves:{value:0},rush:{value:0}}
 const material=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   attribute vec4 seed;
   uniform vec3 origin,air;
   uniform float clock,veil,leaves,rush,level,slope;
   varying vec2 st;
   varying vec4 color;
   void main(){
    vec3 span=vec3(19.,16.,30.);
    vec3 drift=vec3(.34*clock,-.56*clock,.14*clock);
    vec3 p=origin+mod(seed.xyz*span+drift-origin,span)-span*.5;
    float chip=step(.69,seed.w);
    float leaf=step(.74,seed.w)*leaves;
    // Low spray follows the sloping mirror. Keep it under the flier.
    if(chip>.5)p.y=level-(p.z+1944.)*slope+seed.y*.52;
    vec4 eye=viewMatrix*vec4(p,1.);
    float z=-eye.z;
    vec3 dir=mat3(viewMatrix)*air;
    vec2 ray=eye.xy/max(.1,z);
    vec2 delta=dir.xy+ray*dir.z;
    float edge=smoothstep(.22,.82,length(ray));
    float a=smoothstep(.74,2.2,z)*(1.-smoothstep(8.,16.,z))*mix(1.,veil,chip);
    float flicker=.66+.34*sin(clock*7.+seed.z*82.);
    float width=(.009+seed.w*.016)*mix(1.,3.3,leaf);
    vec2 across=normalize(vec2(-delta.y,delta.x)+vec2(.00001));
    eye.xy+=position.y*delta*(.18+.75*seed.z)*(.5+.5*edge)+position.x*width*across;
    gl_Position=projectionMatrix*eye;
    st=uv;
    vec3 tint=mix(vec3(.8,.95,1.),vec3(1.,.8,.54),smoothstep(.22,.85,seed.z));
    tint=mix(tint,vec3(1.,.25+.51*seed.z,.06),leaf);
    color=vec4(tint,a*flicker*rush*(.07+.28*edge+.43*chip+.26*leaf));
   }`,
  fragmentShader:`
   varying vec2 st;
   varying vec4 color;
   void main(){
    vec2 p=2.*st-1.;
    float mask=exp(-4.5*p.x*p.x)*(1.-p.y*p.y);
    gl_FragColor=vec4(color.rgb,color.a*mask);
   }`
 })
 const spray=new T.Mesh(geo,material)
 spray.frustumCulled=false;spray.renderOrder=5
 scene.add(spray)
 return (f,velocity)=>{
  spray.visible=velocity.z<0&&f.speed>29
  if(!spray.visible)return
  uniforms.air.value.copy(velocity)
  uniforms.origin.value.set(f.x,f.y,-f.s-9)
  uniforms.clock.value=f.t
  uniforms.rush.value=blend(f.speed,29,55)*(.78+.32*blend(f.s,870,1170))
  uniforms.veil.value=blend(f.s,1850,1875)*(1-blend(f.s,2010,2030))*(1.-blend(f.gap,.3,2.5))
  uniforms.leaves.value=blend(f.s,2670,2850)*(1-blend(f.s,3590,3680))
 }
}
