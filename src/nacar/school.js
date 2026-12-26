import * as T from 'three'
import {Sculpt,random} from './geometry.js'
import {clamp} from './game.js'
const {sin,cos}=Math

// Smaller fish gather at the current line above the reef. A single draw carries
// both silver and amber schools. Radii are in metres, never tied to the camera.
export function baitfish(scene,make){
  const g=new Sculpt(),rand=random(9375)
  g.oval(0,0,0,.105,.032,.019,[1,1,1],10,6,(x,y,z)=>{
    const taper=.89+.46*x-.24*x*x
    const tone=.93-.31*y
    return [.113*x,.043*y*taper,.024*z*taper,[tone,tone,1.05*tone]]
  })
  for(const s of [-1,1]){
    g.face([[-.071,0,0],[-.16,s*.046,0],[-.135,0,0]],[.78,.8,.73])
    g.oval(.068,.004,.014*s,.006,.006,.005,[.057,.053,.042],5,3)
  }
  const mesh=new T.InstancedMesh(g.build(),make('BAIT'),282)
  mesh.frustumCulled=false
  const member=new T.Object3D(),color=new T.Color(),schools=[]
  for(let i=0;i<mesh.count;i++){
    const group=Math.floor(i/47)
    const amber=group%2===0
    const scale=.67+rand()*.84
    const phase=rand()*6.28
    const m={group,phase,scale,dir:group%3?-1:1,
      px:(rand()+rand()-1)*4.7,py:(rand()+rand()-1)*(amber?1.62:1.33),
      pz:(rand()+rand()-1)*2.35,v:.9+rand()*.57}
    schools.push(m)
    if(amber)color.setRGB(1,.36+rand()*.33,.13+rand()*.21)
    else color.setRGB(.53+rand()*.26,.79+rand()*.13,.88+rand()*.09)
    mesh.setColorAt(i,color)
  }
  scene.add(mesh)
  function avoidance(x,y,z,animal,radius){
    if(!animal.visible)return 0
    const p=animal.position
    const along=1-T.MathUtils.smoothstep(Math.abs(p.z-z),2.,5.4)
    if(!along)return 0
    const across=1-T.MathUtils.smoothstep(Math.abs(p.x-x),radius,radius+1.9)
    const over=1-T.MathUtils.smoothstep(y-p.y,.8,1.86)
    const under=T.MathUtils.smoothstep(y-p.y,-2.87,-1.13)
    return along*across*over*under*Math.max(0,p.y+1.36-y)
  }
  return (t,distance,cam,turtle,ray)=>{
    for(let i=0;i<schools.length;i++){
      const b=schools[i],phase=t*.49+b.group*2.67
      const flow=t*.37+b.group*1.15
      const z=(distance+55-b.group*12+72)%72-66+b.pz+1.7*cos(flow)+.39*sin(t*b.v+b.phase)
      if(z< -38||z>-.25){
        member.position.set(0,0,4);member.scale.setScalar(0)
      }else{
        const wiggle=b.phase+t*b.v
        const raw=b.dir*(2.89*sin(phase)+b.px)+.46*cos(wiggle)
        const y=(b.group%2?3.5:1.73)+.62*cos(phase+1.1)+b.py+.37*sin(.8*raw+flow)+.23*sin(wiggle)
        const side=raw>cam.x?1:-1
        const response=T.MathUtils.smoothstep(z,-7.8,-1.2)*Math.max(0,2.73-Math.abs(raw-cam.x))
        const len=b.scale*T.MathUtils.smoothstep(z,-38,-32)
        const lift=Math.max(avoidance(raw,y,z,turtle,1.49),avoidance(raw,y,z,ray,2.45))
        member.position.set(raw+side*response,y+.32*response+lift,z)
        member.scale.set(len,len,len)
        const vx=b.dir*1.42*cos(phase)-.46*b.v*sin(wiggle)+side*response
        const vz=-.63*sin(flow)+.39*b.v*cos(wiggle)
        member.rotation.set(.2*cos(wiggle),Math.atan2(-vz,vx),.14*sin(2.6*wiggle)+.16*sin(raw)+.132*lift,'YXZ')
      }
      member.updateMatrix()
      mesh.setMatrixAt(i,member.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}

// Resolve personal space in the school, smoothing the correction independently
// of the display refresh rate. A bank and turn precede lateral avoidance.
export function separate(fish,t,dt,cam){
  const decay=1-Math.exp(-9*dt)
  for(let i=0;i<fish.length;i++){
    const f=fish[i],m=f.mesh
    if(!m.visible)continue
    let dx=0,dy=0,dz=0
    const p=m.position
    for(let j=0;j<fish.length;j++){
      const other=fish[j].mesh
      if(!other.visible||i===j)continue
      const q=other.position,uz=p.z-q.z
      if(Math.abs(uz)>1.4)continue
      const ux=p.x-q.x,uy=(p.y-q.y)*1.24
      const min=.24+.73*(m.scale.x+other.scale.x)
      const d2=ux*ux+uy*uy+uz*uz
      if(d2>=min*min)continue
      const repel=(min/Math.sqrt(d2+.0001)-1)*.64
      dx+=repel*ux;dy+=repel*uy;dz+=repel*uz
    }
    const response=T.MathUtils.smoothstep(p.z,-6.9,-1.1)*Math.max(0,2.28-Math.abs(p.x-cam.x))
    dy+=Math.tanh(p.y-cam.y)*response*.42
    if(!f.offset||dt===0)f.offset=new T.Vector3(dx,dy,dz)
    const v=f.offset
    v.x+=(dx-v.x)*decay;v.y+=(dy-v.y)*decay;v.z+=(dz-v.z)*decay
  }
  for(const f of fish){
    const m=f.mesh
    if(!m.visible)continue
    m.position.add(f.offset)
    const p=m.position
    const delta=p.x-cam.x
    const dodge=T.MathUtils.smoothstep(p.z,-5.1,-.4)
    if(!dodge||!f.side)f.side=delta<0?-1:1
    const pull=f.side*Math.max(0,2.19-delta*f.side)*dodge
    p.x+=pull
    m.rotation.z+=clamp(f.offset.y*.58,-.45,.45)
    m.rotation.x+=clamp(pull*.17+f.offset.x*.32,-.39,.39)
    m.rotation.y+=clamp(f.offset.z*.45+pull*.24,-.65,.65)
  }
}
