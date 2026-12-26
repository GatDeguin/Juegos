import * as T from 'three'
import {ringWorld} from './vision/ring.mjs'

// Analytic ballistic flight with linear drag. Curved paths and the length
// of the highlights are functions of fight time, not the display frame rate.
const vertex=`
attribute vec4 spawn,launch,traits;
uniform float age;
varying vec2 local;
varying vec3 optical;
void main(){
  float t=max(0.,age-traits.x);
  float drag=traits.y;
  float decay=exp(-drag*t);
  float travel=(1.-decay)/drag;
  vec3 gravity=vec3(0.,-9.81,0.);
  vec3 p=spawn.xyz+launch.xyz*travel+gravity*((t-travel)/drag);
  vec3 v=launch.xyz*decay+gravity*travel;
  vec4 camera=modelViewMatrix*vec4(p,1.);
  vec2 speed=(mat3(modelViewMatrix)*v).xy;
  vec2 along=normalize(speed+vec2(.0002,.0001));
  float fog=max(0.,traits.w);
  float radius=spawn.w*(1.+fog*6.*t);
  float streak=min(2.7*radius,.00122*length(speed))*(1.-fog);
  camera.xy+=position.x*vec2(along.y,-along.x)*radius+position.y*along*(radius+streak);
  local=position.xy;
  float fade=smoothstep(0.,.009,t)*(1.-smoothstep(.37,1.,t/launch.w));
  float glint=.5+.5*cos(7.*traits.z+19.*t);
  optical=vec3(fade,glint,traits.w);
  gl_Position=projectionMatrix*camera;
}`
const fragment=`
varying vec2 local;
varying vec3 optical;
void main(){
  float r=dot(local,local);
  if(r>=1.||optical.x<.002)discard;
  float sparkle=exp(-8.*dot(local-vec2(.21,.29),local-vec2(.21,.29)));
  float edge=smoothstep(.20,.87,r);
  vec3 c=mix(vec3(.28,.46,.68),vec3(1.,.96,.85),.31+.46*optical.y+.22*edge);
  float alpha=mix((.42+.42*optical.y)*(1.-smoothstep(.49,1.,r)),.134*exp(-3.8*r),optical.z);
  if(optical.z<0.){
    c=mix(vec3(.108,.003,.002),vec3(.48,.012,.006),edge*optical.y);
    sparkle*=.395;
    alpha=.94*(1.-smoothstep(.53,1.,r));
  }
  gl_FragColor=vec4(c+sparkle*vec3(.92,1.07,1.26),alpha*optical.x);
  #include <colorspace_fragment>
}`

export function impactSpray(scene){
  const capacity=240
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  g.setIndex([0,1,2,2,1,3])
  const attr=name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    g.setAttribute(name,a.setUsage(T.DynamicDrawUsage))
    return a
  }
  const spawn=attr('spawn'),launch=attr('launch'),traits=attr('traits')
  const clock={value:0}
  const material=new T.ShaderMaterial({uniforms:{age:clock},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false})
  const mesh=new T.Mesh(g,material)
  mesh.name='Pulso · Rocío'
  mesh.frustumCulled=false
  g.instanceCount=0
  scene.add(mesh)
  let last=null,profile=-1
  function emit(hit,quality){
    const [x,y,z]=ringWorld(hit.point)
    const [dx,dy,dz]=hit.direction
    const side=Math.sign(hit.offset[0])||hit.side||1
    const power=Math.min(hit.force,1.53)
    let seed=34721+hit.frame*1129+side
    const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
    const burst=hit.cinema||0
    const n=Math.min(capacity,Math.round((quality===0?20:quality===1?80:103)*power*(1+.51*burst)))
    for(let i=0;i<n;i++){
      const fog=i%7===0&&quality!==0
      // A fast leading fan off the padded contact and a slower release
      // from the hairline. Keep the origin fixed once the head turns.
      const crown=burst>0&&i%5===1
      const brow=crown||i%3===0
      const sign=crown&&i%2===1?side:brow?-side:side
      const tinted=!brow&&!fog&&hit.blood>0&&((i*31)%97)<52*hit.blood
      const theta=(rand()-.31)*1.55
      const speed=(.85+rand()*2.83)*(.36+.68*power)
      const ox=brow?x-1.58*hit.offset[0]+sign*(.048+rand()*.079):x+sign*rand()*.037
      const oy=crown?y-1.48*hit.offset[1]+.125+rand()*.03:brow?y-1.48*hit.offset[1]+.068+rand()*.068:y+.118*rand()-.018
      const radius=fog ? .016+.025*rand() : .00076+.00246*rand()**2
      const vx=speed*(sign*Math.cos(theta)*.88+.39*dx)
      const vy=speed*((crown?.34+.52*Math.abs(Math.sin(theta)):Math.sin(theta))+.42*dy)+.47
      const vz=speed*(.78*rand()-.42*dz-.19)
      spawn.setXYZW(i,ox,oy,z+(rand()-.4)*.094+(crown?.041:0),radius*(tinted?1.26:1))
      launch.setXYZW(i,vx,vy,vz,fog ? .115+rand()*.126 : .215+rand()*.332)
      traits.setXYZW(i,(brow ? .013 : 0)+rand()*.025,fog?10.5:1.6+3.1*rand(),rand(),tinted?-1:Number(fog))
    }
    g.instanceCount=n
    spawn.needsUpdate=launch.needsUpdate=traits.needsUpdate=true
  }
  return (hit,age,quality)=>{
    mesh.visible=!!hit&&age>=0&&age<36
    if(!mesh.visible){last=null;return}
    if(last!==hit||profile!==quality){last=hit;profile=quality;emit(hit,quality)}
    clock.value=age/60
  }
}
