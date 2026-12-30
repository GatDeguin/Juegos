import * as T from 'three'
import {rng,blend,floor,grade,mirrorStart,mirrorEnd,path,eye} from './flight.mjs'

// The suit stops at contact, but the ice fragments keep moving. Solve each
// arc from the recorded hit time so that pausing and seeking never emit more.
function iceBurst(scene){
 const rand=rng(321),seeds=[]
 for(let i=0;i<176;i++)seeds.push(rand(),rand(),rand(),rand())
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
 geo.instanceCount=seeds.length/4
 const age={value:0},power={value:1}
 const mat=new T.ShaderMaterial({
  uniforms:{age,power},transparent:true,depthWrite:false,
  vertexShader:`
   uniform float age,power;
   attribute vec4 seed;
   varying vec2 st;
   varying float alpha,mist;
   void main(){
    mist=step(.73,seed.w);
    float t=age+.018;
    vec3 v=vec3(17.*seed.x-8.5,1.2+seed.y*4.2,3.-seed.z*19.)*power;
    vec3 p=v*t-vec3(0.,4.905*t*t,0.);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float size=mix(.013+.054*seed.w,.15+.29*seed.y+.56*t,mist);
    float spin=seed.z*6.28+(seed.y-.5)*29.*t;
    vec2 facet=position.xy*vec2(1.,mix(.34+.6*seed.x,1.,mist));
    eye.xy+=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*facet*size;
    st=uv*2.-1.;
    gl_Position=projectionMatrix*eye;
    float a=smoothstep(.12,.65,-eye.z)*(1.-smoothstep(.13+.12*seed.w,.46,t));
    alpha=a*mix(.95,.21,mist);
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float alpha,mist;
   void main(){
    float shape=mix(1.-smoothstep(.32,1.,abs(st.x)+abs(st.y)),exp(-4.*dot(st,st)),mist);
    gl_FragColor=vec4(.74,.93,1.,alpha*shape);
   }`
 })
 const cloud=new T.Mesh(geo,mat)
 cloud.name='RS-Escarcha';cloud.frustumCulled=false;cloud.renderOrder=4
 scene.add(cloud)
 return f=>{
  const contact=f.hit?.ice||(f.hit?.material==='hielo'?f.hit.point:null)
  cloud.visible=!!(contact&&f.reset&&f.t-f.hit.t<.45)
  if(!cloud.visible)return
  age.value=f.t-f.hit.t
  power.value=.62+.5*blend(f.hit.speed,18,76)
  cloud.position.set(contact.x,contact.y,-contact.s)
  cloud.rotation.x=f.hit.ice?Math.atan(grade(contact.s)):0
 }
}

// Non-interactive fragments shed well above either route. Their age belongs
// to simulation time, so a rewind or a pause reproduces the same fall.
function calving(scene){
 const rand=rng(1912),n=62
 const geo=new T.OctahedronGeometry(1)
 const material=new T.MeshStandardMaterial({color:0xb8e7fa,roughness:.19,flatShading:true})
 const stones=new T.InstancedMesh(geo,material,n),item=new T.Object3D()
 stones.frustumCulled=false;stones.name='RS-Cencellada'
 scene.add(stones)
 const seed=Array.from({length:n},(_,i)=>[i%3===0?-23:i%3===1?-8:17,rand(),rand(),rand(),rand()])
 return f=>{
  stones.visible=f.s>1530&&f.s<1825
  if(!stones.visible)return
  for(let i=0;i<n;i++){
   const [origin,a,b,c,d]=seed[i],t=(f.t+5.74*a)%2.97
   const size=(.032+.145*b**3)*blend(t,.09,.39)*(1-blend(t,.8,1.08))
   item.position.set(origin+(d-.5)*4+.38*t,path(eye)+11.16+2.6*c-4.905*t*t,-eye+1.2+6.5*b+.74*t)
   item.rotation.set(d*7+3.61*t,1.43*t+5.77*a,b*5+.9*t)
   item.scale.set(size*(.53+d),size*(.57+b),size*.65);item.updateMatrix()
   stones.setMatrixAt(i,item.matrix)
  }
  stones.instanceMatrix.needsUpdate=true
 }
}

// Project both ends of each exposure through the current camera. The flecks
// remain fixed to the valley as the player banks, cuts to the helmet or seeks.
export function slipstream(scene){
 const rand=rng(752),count=1800,burst=iceBurst(scene),shed=calving(scene)
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
 const seeds=[]
 for(let i=0;i<count;i++)seeds.push(rand(),rand(),rand(),rand())
 geo.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4))
 geo.instanceCount=count
 const centre=(mirrorStart+mirrorEnd)*.5
 const uniforms={level:{value:floor(centre,0)-centre*grade(centre)},slope:{value:grade(centre)},origin:{value:new T.Vector3()},air:{value:new T.Vector3()},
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
    if(chip>.5)p.y=level-p.z*slope+seed.y*.52;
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
  burst(f);shed(f)
  spray.visible=velocity.z<0&&f.speed>29
  if(!spray.visible)return
  uniforms.air.value.copy(velocity)
  uniforms.origin.value.set(f.x,f.y,-f.s-9)
  uniforms.clock.value=f.t
  uniforms.rush.value=blend(f.speed,29,55)*(.78+.32*blend(f.s,870,1170))
  uniforms.veil.value=blend(f.s,mirrorStart-8,mirrorStart+5)*(1-blend(f.s,mirrorEnd-10,mirrorEnd))*(1.-blend(f.gap,.3,2.5))
  uniforms.leaves.value=f.id==='pass'?0:blend(f.s,2670,2850)*(1-blend(f.s,3590,3680))
 }
}
