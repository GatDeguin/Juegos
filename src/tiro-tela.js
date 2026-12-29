import {Float32BufferAttribute,MathUtils,Vector3} from 'three'

// Cuatro paneles contiguos alrededor del torso, en orden circular.
// Las costuras se solapan y las uniones del cuello y la cintura son fijas.
// La forma se evalúa una vez sobre la malla en reposo. Así conserva la
// misma silueta en los pases de sombra, normales, foto y color.
export function shirtPanels(mesh,seed){
 const points=mesh.attributes.position,panels=[]
 for(let i=0;i<4;i++){
  const a=(i+.5)*Math.PI/2,s=Math.sin(a),c=Math.cos(a)
  const offsets=new Float32Array(points.count*3)
  for(let j=0;j<points.count;j++){
   const x=points.getX(j),y=points.getY(j),z=points.getZ(j)-.012
   const free=MathUtils.smoothstep(y,.967,1.087)*(1-MathUtils.smoothstep(y,1.22,1.409))
    *(1-MathUtils.smoothstep(Math.abs(x),.15,.206))
   if(!free)continue
   const theta=Math.atan2(x/.159,z/.099),u=Math.sin(theta),v=Math.cos(theta)
   const w=free*Math.max(0,s*u+c*v)**2
   const pleat=Math.sin(y*62+3*theta+seed+.65*Math.sin(4*theta-13*y))
   const crest=.009+.005*pleat+.002*Math.cos(98*y+6*theta)
   offsets[j*3]=u*crest*w
   offsets[j*3+1]=w*(.006+.003*pleat)
   offsets[j*3+2]=v*crest*w
  }
  const panel=new Float32BufferAttribute(offsets,3)
  panel.name='panel'+i
  panels.push(panel)
 }
 return panels
}

// Masa y resortes. La aceleración de los hombros, el aire relativo y la
// tensión entre paneles mueven la tela. Con agua gana masa y pierde vuelo.
export function shirtMotion(){
 const p=new Float32Array(4),v=new Float32Array(4),force=new Float32Array(4)
 const across=new Vector3(),back=new Vector3(),up=new Vector3(),prev=new Vector3()
 const speed=new Vector3(),air=new Vector3(),impulse=new Vector3()
 let lastTime=-Infinity
 return (rig,wind,rain,time)=>{
  const j=rig.J,vel=rig.V,out=rig.upper.morphTargetInfluences,first=out.length-4
  const dt=time-lastTime
  if(dt===0)return
  lastTime=time
  speed.addVectors(vel.ls,vel.rs).multiplyScalar(.5)
  if(dt<=0||dt>.1||!rig.gazeDt||speed.lengthSq()>380){
   p.fill(0);v.fill(0);prev.setScalar(0)
  }else{
   across.subVectors(j.rs,j.ls).normalize()
   up.subVectors(j.chest,j.pel).normalize()
   back.crossVectors(across,up).normalize()
   air.subVectors(wind,speed).clampLength(0,12)
   impulse.subVectors(prev,speed).clampLength(0,4)
   prev.copy(speed)
   const ax=across.dot(air),az=back.dot(air),ix=across.dot(impulse),iz=back.dot(impulse)
   const steps=Math.ceil(dt*120),h=dt/steps,mass=1+.46*rain
   const damping=Math.exp(-h*(14+8*rain))
   for(let i=0;i<4;i++){
    const side=i<2?1:-1,rear=i===0||i===3?1:-1
    const flow=.707*(side*ax+rear*az)
    const lift=MathUtils.clamp((side===1?j.rw.y:j.lw.y)-j.pel.y,0,.7)
    force[i]=(.27+lift*.62+Math.max(-.26,flow*Math.abs(flow)*.025))*(1-.44*rain)
    v[i]+=(side*ix+rear*iz+impulse.y*.56)*1.77/mass
   }
   for(let step=0;step<steps;step++){
    for(let i=0;i<4;i++){
     const shear=p[(i+3)%4]+p[(i+1)%4]-2*p[i]
     v[i]=(v[i]+h*(218*(force[i]-p[i])+86*shear)/mass)*damping
    }
    for(let i=0;i<4;i++){
     const next=p[i]+h*v[i]
     p[i]=MathUtils.clamp(next,-.18,1.38)
     if(next<-.18||next>1.38)v[i]*=-.13
    }
   }
  }
  for(let i=0;i<4;i++)out[first+i]=p[i]
 }
}

// El arquero tiene una forma adicional y los gestos de cara son variables.
// Guardar y leer por pieza impide que una forma nueva desplace los dedos.
export function recordLook(rig,ball){
 return {look:(rig.gaze||ball).clone(),face:rig.portrait.morphTargetInfluences.slice(),
  shirt:rig.upper.morphTargetInfluences.slice(),legs:rig.mesh.morphTargetInfluences.slice(),
  x:rig.eyes.map.offset.x,y:rig.eyes.map.offset.y,curl:rig.fingerCurl||0,bias:rig.curlBias||0}
}
function restore(weights,a,b,u){
 for(let i=0;i<weights.length;i++)weights[i]=MathUtils.lerp(a[i],b[i],u)
}
export function replayLook(rig,a,b,u,tmp){
 rig.draw(tmp.lerpVectors(a.look,b.look,u),MathUtils.lerp(a.curl,b.curl,u),MathUtils.lerp(a.bias,b.bias,u))
 restore(rig.portrait.morphTargetInfluences,a.face,b.face,u)
 restore(rig.upper.morphTargetInfluences,a.shirt,b.shirt,u)
 restore(rig.mesh.morphTargetInfluences,a.legs,b.legs,u)
 rig.eyes.map.offset.set(MathUtils.lerp(a.x,b.x,u),MathUtils.lerp(a.y,b.y,u))
}
