import * as T from 'three'
import {Sculpt,random} from './geometry.js'
import {clamp} from './game.js'
const {sin,cos}=Math

// School members react to the diver, each other and larger animals. Ease
// the resulting depth correction and turn on the shortest arc at reversals.
// A null step denotes a fresh placement (restart, seek or recycled fish).
export function glide(f,mesh,dt){
  if(dt===null||!f.heading){
    f.heading??=new T.Quaternion()
    f.heading.copy(mesh.quaternion)
    f.altitude=mesh.position.y
    return
  }
  const rise=(mesh.position.y-f.altitude)*(1-Math.exp(-7*dt))
  f.altitude+=clamp(rise,-2*dt,2*dt)
  mesh.position.y=f.altitude
  const turn=f.heading.angleTo(mesh.quaternion)
  f.heading.slerp(mesh.quaternion,Math.min(1-Math.exp(-10*dt),4.2*dt/Math.max(.001,turn)))
  mesh.quaternion.copy(f.heading)
}

// Smaller fish gather at the current line above the reef. A single draw carries
// both silver and amber schools. Radii are in metres, never tied to the camera.
export function baitfish(scene,make){
  const g=new Sculpt(),rand=random(9375)
  g.oval(0,0,0,.105,.032,.019,[1,1,1],16,9,(x,y,z)=>{
    const taper=.89+.46*x-.24*x*x
    const tone=.82-.44*y-.12*x+.11*z*z
    return [.113*x,.043*y*taper,.024*z*taper,[tone,tone,1.05*tone]]
  })
  for(const s of [-1,1]){
    g.face([[-.071,0,0],[-.16,s*.046,0],[-.135,0,0]],[.78,.8,.73])
    // Opérculo, iris y aletas pectorales por fuera del flanco.
    g.oval(.069,.006,.017*s,.0084,.008,.004,[.95,.83,.55],8,5)
    g.oval(.069,.006,.020*s,.0059,.0059,.003,[.022,.018,.011],8,5)
    g.oval(.071,.008,.023*s,.0017,.0016,.0012,[1,1,1],5,3)
    g.face([[.027,-.005,s*.024],[-.015,-.022,s*.036],[.017,-.015,s*.023]],[.62,.58,.48])
  }
  g.face([[-.067,.015,0],[-.046,.051,0],[.023,.039,0]],[.43,.45,.41])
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
  return (t,distance,cam,turtle,ray,dt)=>{
    for(let i=0;i<schools.length;i++){
      const b=schools[i],phase=t*.49+b.group*2.67
      const flow=t*.37+b.group*1.15
      const z=(distance+55-b.group*12+72)%72-66+b.pz+1.7*cos(flow)+.39*sin(t*b.v+b.phase)
      if(z< -38||z>-.25){
        member.position.set(0,0,4);member.scale.setScalar(0)
        b.active=false
      }else{
        const wiggle=b.phase+t*b.v
        const raw=b.dir*(2.89*sin(phase)+b.px)+.46*cos(wiggle)
        const y=(b.group%2?3.5:1.73)+.62*cos(phase+1.1)+b.py+.37*sin(.8*raw+flow)+.23*sin(wiggle)
        // Commit to one escape side for the pass, even if the diver crosses it.
        const near=T.MathUtils.smoothstep(z,-7.8,-1.2)
        if(!near||!b.active||dt===null)b.side=raw>cam.x?1:-1
        const response=near*Math.max(0,2.73-(raw-cam.x)*b.side)
        if(dt===null||!b.active)b.push=response
        else b.push+=(response-b.push)*(1-Math.exp(-6*dt))
        const len=b.scale*T.MathUtils.smoothstep(z,-38,-32)
        const lift=Math.max(avoidance(raw,y,z,turtle,1.49),avoidance(raw,y,z,ray,2.45))
        member.position.set(raw+b.side*b.push,y+.32*Math.min(2.73,b.push)+lift,z)
        member.scale.set(len,len,len)
        const vx=b.dir*1.42*cos(phase)-.46*b.v*sin(wiggle)+b.side*(response-b.push)*6
        const vz=-.63*sin(flow)+.39*b.v*cos(wiggle)
        const vy=-.304*sin(phase+1.1)+.37*cos(.8*raw+flow)*(.8*vx+.37)+.23*b.v*cos(wiggle)
        const pitch=Math.atan2(vy,Math.hypot(vx,vz)+.3)+.132*lift
        member.rotation.set(.2*cos(wiggle),Math.atan2(-vz,vx),clamp(pitch,-.65,.65),'YZX')
        glide(b,member,b.active?dt:null)
        b.active=true
      }
      member.updateMatrix()
      mesh.setMatrixAt(i,member.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
}

// Resolve personal space in the school, smoothing the correction independently
// of the display refresh rate. A bank and turn precede lateral avoidance.
export function separate(fish,dt,cam){
  const decay=dt===null?1:1-Math.exp(-9*dt)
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
    f.offset??=new T.Vector3()
    const v=f.offset
    if(!f.active)v.set(dx,dy,dz)
    else {v.x+=(dx-v.x)*decay;v.y+=(dy-v.y)*decay;v.z+=(dz-v.z)*decay}
  }
  for(const f of fish){
    const m=f.mesh
    if(!m.visible)continue
    m.position.add(f.offset)
    const p=m.position
    const delta=p.x-cam.x
    const dodge=T.MathUtils.smoothstep(p.z,-5.1,-.4)
    if(!dodge||!f.active||dt===null)f.side=delta<0?-1:1
    const target=f.side*Math.max(0,2.19-delta*f.side)*dodge
    const pull=f.push=f.active?f.push+(target-f.push)*decay:target
    p.x+=pull
    m.rotation.z+=clamp(f.offset.y*.58,-.45,.45)
    m.rotation.x+=clamp(pull*.17+f.offset.x*.32,-.39,.39)
    m.rotation.y+=clamp(f.offset.z*.45+pull*.24,-.65,.65)
  }
}
