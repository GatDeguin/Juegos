import * as T from 'three'
import {TAU,random} from './geometry.js'
import {reefFish} from './fish.js'
import {manta} from './manta.js'
import {visitors} from './fauna.js'
import {separate,baitfish,glide} from './school.js'
const {cos,sin}=Math

import {turtle} from './turtle.js'

// Each clownfish follows a different curve through its school. The tangent sets
// its heading and incline, without including the diver's forward motion.
function swimClown(f,t,a,cam){
  const {mesh,i}=f
  const rate=1.65+.43*sin(11*i)
  const turn=rate*t+i*2.4,drift=t*1.45+i*3.8,rise=t*.89+i*2.4
  mesh.position.x+=.23*sin(drift)
  mesh.position.y+=f.lift+.28*cos(rise)
  const arc=.86-.44*T.MathUtils.smoothstep(f.x,2.4,3.35)
  mesh.position.z+=arc*sin(turn)
  const sweep=t*.92+i*2.82
  mesh.position.z+=.95*sin(sweep)
  const vx=-6.4*.38*sin(a)+.23*1.45*cos(drift)
  const vy=-.7*sin(2*t+i)+.63*.38*cos(a)-.28*.89*sin(rise)
  const vz=1.8*.38*cos(a)+arc*rate*cos(turn)+.95*.92*cos(sweep)
  const pitch=Math.atan2(vy,Math.hypot(vx,vz)+.25)
  const delta=mesh.position.x-cam.x
  const close=T.MathUtils.smoothstep(mesh.position.z,-4.5,-1.35)*
    (1-T.MathUtils.smoothstep(Math.abs(delta),1.9,3.75))
  // Initiate the turn before the diver passes, keeping the tail behind the head.
  const yaw=Math.atan2(-vz,vx)-.41*close*Math.tanh(3*vz)*Math.tanh(1.8*vx)
  const bank=.21*sin(turn)+.09*sin(2*t+i)
  mesh.rotation.set(bank,yaw,pitch,'YZX')
}

export function shoals(scene,make){
  const rand=random(8345),fish=[]
  for(let kind=0;kind<4;kind++){
    const {shape,skin}=reefFish(kind)
    const shared=kind===0?null:make('FISH')
    if(shared)shared.uniforms.skin={value:skin}
    for(let i=0;i<(kind===3?48:15);i++){
      const material=shared||make('FISH')
      const mesh=new T.Mesh(shape,material)
      scene.add(mesh)
      const school=Math.floor(i/8)
      const scale=kind===3?.3+rand()*.37:.28+rand()*.42
      mesh.scale.setScalar(scale*(kind===3?.89:.87))
      mesh.scale.y*=.93+.17*cos(i*3.48+kind)
      if(kind===0){
        // Independent seed keeps the placement of every other species intact.
        const individual=random(3842+9371*i)
        const length=.67+.36*individual()
        mesh.scale.multiplyScalar(length)
        mesh.scale.y*=.89+.19*individual()**2
        mesh.scale.z*=.96+.19*individual()
        material.defines.CLOWN=1
        material.uniforms.skin={value:skin}
        material.uniforms.traits={value:new T.Vector4(
          TAU*individual(),6.2+3.25*individual(),individual()*2-1,individual()*2-1)}
      }
      const y=kind===3?2+rand()*3:rand()*2-1.45+sin(kind*4+school)*1.38
      const x=rand()*3.35
      // Small individuals take the upper route over the coral. Keep the leader
      // high on the open side of the school, clear of the central swim line.
      const lift=kind===0?1.25*(1-T.MathUtils.smoothstep(scale,.35,.54))+
        .59*T.MathUtils.smoothstep(x,2.4,3.35):0
      const phase=kind*1.75+school*2.56+(kind===0?.075*cos(i*.81):0)
      fish.push({mesh,y,x,lift,phase,z:-5-kind*3.8-school*12-rand()*3.8,i,kind})
    }
  }
  const ray=manta(make),small=baitfish(scene,make),passage=visitors(scene,make)
  let last=-1,lastDistance=0
  const tortoise=new T.Mesh(turtle(),make('TURTLE'))
  scene.add(ray,tortoise)
  ray.scale.setScalar(1.62)
  tortoise.scale.setScalar(.86)
  function animal(obj,z,dir,speed,y,t){
    const d=(z+71)%74-71
    obj.position.set(dir*(d+10)*speed,y+.44*sin(t*1.65),d)
    obj.rotation.set(-.06*sin(t),dir*1.16,.13*sin(1.5*t))
    obj.visible=d>-44
  }
  return (t,distance,cam,wreck)=>{
    const dt=last<0||t<last||t-last>.25||Math.abs(distance-lastDistance)>3?null:t-last
    for(const f of fish){
      const {mesh,i,phase}=f,a=t*.38+phase
      // Recycle only after every point on the swimming arc is behind the eye.
      const z=(f.z+distance+64)%70-64
      mesh.visible=z>-36
      if(!mesh.visible){f.active=false;continue}
      mesh.position.set(6.4*cos(a)+f.x-1.6,f.y+.35*cos(2*t+i)+.63*sin(a),z+sin(a)*1.8)
      if(f.kind===0){
        swimClown(f,t,a,cam)
      }else{
        const rate=.84+.32*sin(2.62*i),phase=t*rate+i*4.13
        const vx=-2.432*sin(a)-.68*rate*sin(phase)
        const vz=.684*cos(a)+1.04*.84*rate*cos(phase*.84)
        const vy=-.7*sin(2*t+i)+.63*.38*cos(a)-.36*.75*rate*sin(phase*.75)
        mesh.position.x+=.68*cos(phase)
        mesh.position.z+=1.04*sin(phase*.84)
        mesh.position.y+=.36*cos(phase*.75)
        mesh.rotation.set(.18*sin(phase),Math.atan2(-vz,vx),Math.atan2(vy,Math.hypot(vx,vz)+.35),'YZX')
      }
    }
    passage(t,distance,cam,wreck)
    separate(fish,dt,cam)
    for(const f of fish){
      const {mesh}=f
      if(!mesh.visible)continue
      // Let the school swim over the opened lid, including the diver's sight line.
      if(wreck?.w>0){
        const p=mesh.position
        const avoid=T.MathUtils.smoothstep(p.z-wreck.z,-4.2,-1.35)*
          (1-T.MathUtils.smoothstep(Math.abs(p.x-wreck.x),1.96,3.18))
        p.y+=avoid*Math.max(0,wreck.y+3.47-p.y)
      }
      glide(f,mesh,f.active?dt:null)
      f.active=true
    }
    last=t;lastDistance=distance
    // The disc heaves after the downstroke and glides in a shallow arc.
    const cycle=t*1.96+.22*sin(t*.81),pass=(distance+43)%74-61
    ray.visible=pass>-34
    ray.position.set(pass*.46+.42*sin(t*.59),3.87+.44*sin(.61*t)+.13*cos(cycle),pass*1.27-10)
    ray.rotation.set(-.07-.095*cos(.61*t)+.062*sin(cycle),1.04+.11*cos(t*.59),-.15+.1*sin(.59*t),'YXZ')
    animal(tortoise,distance-11,-1,.74,1.49,t)
    small(t,distance,cam,tortoise,ray,dt)
    tortoise.rotation.set(-.095+.062*sin(t*1.84),-1.16+.13*sin(.9*t),.115+.155*sin(t*1.41),'YXZ')
  }
}
