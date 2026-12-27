import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {clamp,grade} from './route.js'
import {randomSource} from './surfaces.js'
import {leathers} from './leathers.js'
import {pad,physics} from './ragdoll.js'
import {boardGap} from './fall.js'
import {stance} from './stance.js'

const v=(x,y,z)=>new T.Vector3(x,y,z),up=v(0,1,0)
const navy=0x273748,carbon=0x121d29,orange=0xf24916,bone=0xffedbc
const ball=new T.SphereGeometry(1,28,18)
function part(group,geo,material,x=0,y=0,z=0){
  const mesh=new T.Mesh(geo,material)
  mesh.position.set(x,y,z)
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  return mesh
}
function oval(group,mat,x,y,z,w,h,d){
  const mesh=part(group,ball,mat,x,y,z)
  mesh.scale.set(w,h,d)
  return mesh
}
function block(group,mat,x,y,z,w,h,d,r){
  return part(group,new RoundedBoxGeometry(w,h,d,3,r),mat,x,y,z)
}
function suit(group,m,shadow,dress){
  const jacket=new T.Group(),helmet=new T.Group()
  group.add(jacket,helmet)
  block(jacket,m.blue,0,-.213,0,.338,.548,.208,.099)
  block(jacket,m.dark,0,-.322,0,.327,.148,.215,.052)
  block(jacket,m.orange,0,-.316,0,.333,.036,.218,.018)
  block(jacket,m.blue,0,-.461,0,.376,.172,.213,.079)
  block(jacket,m.orange,0,-.031,0,.425,.155,.2,.072)
  block(jacket,m.dark,0,-.133,.068,.254,.321,.108,.052)
  for(let i=0;i<5;i++)block(jacket,m.blue,0,-.048-i*.047,.118,.185-i*.012,.037,.019,.008)
  for(const d of [-1,1]){
    block(jacket,m.bone,d*.057,-.115,-.108,.118,.024,.008,.004).rotation.z=d*.46
    oval(jacket,m.orange,d*.168,0,0,.084,.088,.095)
  }
  block(jacket,m.dark,0,-.126,-.099,.009,.328,.013,.003)
  oval(jacket,m.dark,0,.066,0,.095,.122,.083)
  // Casco integral, visera ahumada, tira de goma y respiraderos.
  oval(helmet,m.orange,0,0,0,.142,.157,.175)
  oval(helmet,m.dark,0,-.006,-.058,.147,.116,.154)
  oval(helmet,m.glass,0,.006,-.065,.15,.093,.153)
  block(helmet,m.orange,0,-.092,-.094,.238,.096,.211,.043)
  block(helmet,m.dark,0,-.096,-.196,.119,.038,.018,.008)
  for(const d of [-1,1]){
    oval(helmet,m.dark,d*.141,.002,.001,.014,.034,.034)
    oval(helmet,m.bone,d*.153,.002,.001,.006,.015,.015)
    oval(helmet,m.dark,d*.059,.135,-.041,.015,.014,.059)
  }
  const legs=[-1,1].map(d=>{
    const leg=dress(group,d,false)
    const footShadow=occlusion(group,shadow,.267,.42)
    const kneeShadow=occlusion(group,shadow,.341,.36)
    const shoe=new T.Group()
    group.add(shoe)
    block(shoe,m.dark,0,0,.045,.113,.125,.251,.046)
    block(shoe,m.bone,0,-.054,.046,.117,.037,.261,.018)
    block(shoe,m.orange,0,0,.058,.119,.018,.123,.008).rotation.x=.27
    return (p,ground,stand)=>{
      const k=p['knee'+d],foot=p['foot'+d]
      leg(p['hip'+d],k,foot)
      contactShadow(k,.081,ground,kneeShadow)
      contactShadow(foot,.079,ground,footShadow)
      shoe.position.copy(foot)
      shoe.rotation.set(Math.max(-.88,(k.y-foot.y-.03)*-2)*(1-stand),d*.32,d*.14*(1-stand))
    }
  })
  return (p,side,ground,t,stand)=>{
    for(const leg of legs)leg(p,ground,stand)
    const center=(name)=>v().lerpVectors(p[name+'-1'],p[name+'1'],.5)
    const right=v().subVectors(p.shoulder1,p['shoulder-1']).normalize()
    const top=center('shoulder'),back=right.clone().cross(top.clone().sub(center('hip'))).normalize()
    jacket.position.copy(top)
    jacket.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,back.clone().cross(right),back))
    helmet.position.copy(p.head)
    const look=clamp((t-.54)*1.82)
    helmet.rotation.set(-.08-.12*clamp((p.head.y-.2)*3)+.21*look,side*(.08+.48*look),right.y*.55,'YXZ')
  }
}
// La mano interior recoge la tabla mientras las piernas vuelven bajo el
// cuerpo. Se conservan los puntos del ragdoll hasta iniciar la recuperación.
function getUp(p,r,fall){
  const {rise,stand,t,side}=fall
  if(!rise)return
  const reach=T.MathUtils.smoothstep(t,2.24,2.78)*(1-T.MathUtils.smoothstep(t,2.95,3.27))
  const step=stance(r),stride=Math.sin((t-1.38)*6.9)*(1-stand)
  const shoulderY=.62+stand*(.58-.225*r.tuck)
  p.head.y=T.MathUtils.lerp(p.head.y,shoulderY+.185,rise)
  for(const d of [-1,1]){
    const inside=d===-side
    const shoulder=p['shoulder'+d],hip=p['hip'+d]
    const hand=p['hand'+d],foot=p['foot'+d]
    shoulder.lerp(v(.188*d,shoulderY,.12),rise)
    hip.lerp(v(.132*d,.4+stand*(.36-.17*r.tuck),.57-.43*stand),rise)
    const grip=inside?reach:0
    const target=v(.36*d,.44+.27*stand+.05*d*stride,-.29-.09*d*stride)
    target.lerp(v(d*.125,.096+pad,-Math.min(.34,boardGap(r.fall,t))),grip)
    hand.lerp(target,rise)
    const walk=v(.16*d,.079+.101*Math.max(0,stride*d),.41+stride*d*.27)
    const mounted=d<0?v(-.035,.175,-.37):v(step.across,.079+step.gap,-.12-.64*step.exposure)
    foot.lerp(walk.lerp(mounted,stand),rise)
    const bend=(joint,a,b,pole,l1,l2)=>{
      const axis=b.clone().sub(a).normalize()
      const span=clamp(a.distanceTo(b),Math.abs(l1-l2)+.001,l1+l2-.001)
      const along=(l1*l1-l2*l2+span*span)/(2*span)
      pole.addScaledVector(axis,-axis.dot(pole)).normalize()
      joint.lerp(a.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along))),rise)
    }
    bend(p['elbow'+d],shoulder,hand,v(d,-.35,.36),.354,.396)
    bend(p['knee'+d],hip,foot,v(d*.3,0,-1),.444,.433)
  }
}
function contactShadow(p,radius,ground,shade){
  const {base,normal}=ground(p)
  shade(base.addScaledVector(normal,.002),new T.Quaternion().setFromUnitVectors(up,normal),Math.max(0,p.y-radius))
}
function penumbra(){
  const c=document.createElement('canvas')
  c.height=c.width=128
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,2,64,64,64)
  for(const [at,a] of [[0,1],[.29,.93],[.5,.58],[.77,.15],[1,0]])g.addColorStop(at,'rgba(7,4,8,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
function occlusion(group,map,w,d){
  const mesh=part(group,new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
  mesh.castShadow=mesh.receiveShadow=false
  return (p,q,gap)=>{
    mesh.position.copy(p)
    mesh.quaternion.copy(q)
    mesh.material.opacity=.93*Math.exp(-gap*18)
    mesh.scale.setScalar(1+gap*3)
  }
}
// Gotas y gravilla expulsadas por los protectores durante el arrastre.
// La edad se evalúa desde el impacto de cada mano, también al rebobinar.
function spray(group,d){
  const g=new T.BufferGeometry(),rng=randomSource(815+d),count=87
  const points=new T.BufferAttribute(new Float32Array(3*count),3)
  const color=new T.BufferAttribute(new Float32Array(3*count),3)
  const motes=new T.Points(g,new T.PointsMaterial({size:.0037,transparent:true,
    vertexColors:true,depthWrite:false,opacity:.68}))
  g.setAttribute('position',points);g.setAttribute('color',color)
  motes.frustumCulled=false;group.add(motes)
  const seeds=Array.from({length:count},(_,i)=>{
    const light=rng()**2
    color.setXYZ(i,light*1.6+.08,light*1.12+.04,light*.72+.036)
    return {start:rng()**2*.61,v:.32+rng()*.93,dx:(rng()-.5)*3.6,dz:rng()*1.61-.36}
  })
  return (r,base)=>{
    const hit=physics(r.fall).contacts.find(a=>a.side===d)
    const age=hit?r.t-r.fall.t-hit.t:-1
    motes.visible=age>=0&&age<.91
    if(!motes.visible)return
    motes.position.copy(base)
    let n=0
    for(const {start,v,dx,dz} of seeds){
      const t=age-start
      if(t<=0)continue
      const h=t*(v*(1-.91*start)-4.905*t)
      if(h>0)points.setXYZ(n++,Math.sign(dx)*.049+dx*t,.003+h,t*dz-.068)
    }
    points.needsUpdate=true
    g.setDrawRange(0,n)
  }
}
function arm(group,hand,d,m,shadow,dress){
  const scatter=spray(group,d)
  const surface=hand.children[0]
  // Reutiliza las mallas del piloto, separando el material del pase de casco.
  surface.material=surface.material.clone()
  surface.castShadow=surface.receiveShadow=true
  const puck=part(hand,new T.CylinderGeometry(.054,.051,.023,36),m.dark,0,-pad+.0115,0)
  puck.name='Protector de palma'
  group.add(hand)
  const sleeve=dress(group,d,true)
  const armShadow=occlusion(group,shadow,.31,.48)
  const shade=occlusion(group,shadow,.277,.401),print=occlusion(group,shadow,.231,.237)
  return (p,ground,t,r)=>{
    const palm=p['hand'+d],elbow=p['elbow'+d]
    const gap=Math.max(0,palm.y-pad)
    const {base,normal}=ground(palm)
    scatter(r,base)
    const angle=Math.atan2(elbow.x-palm.x,elbow.z-palm.z)
    const q=new T.Quaternion().setFromUnitVectors(up,normal)
    q.multiply(new T.Quaternion().setFromAxisAngle(up,clamp(angle,-.48,.48)-d*.115))
    hand.position.copy(base).addScaledVector(normal,pad+gap)
    hand.quaternion.copy(q)
    const free=clamp(gap*5)
    hand.rotateX(-.21*free);hand.rotateZ(d*.46*free)
    const press=1-clamp(gap/.039)
    surface.morphTargetInfluences[1]=clamp(.38+t*3.7)*(1-press)
    surface.morphTargetInfluences[2]=press
    print(v(0,.002,-.109).applyQuaternion(q).add(base),q,gap)
    surface.morphTargetInfluences[0]=0
    shade(base.clone().addScaledVector(normal,.0016),q,gap)
    const wrist=v(0,0,.089).applyQuaternion(hand.quaternion).add(hand.position)
    contactShadow(elbow,.076,ground,armShadow)
    sleeve(p['shoulder'+d],elbow,wrist)
  }
}
export function impact(scene,glove,road){
  const rig=new T.Group(),body=new T.Group()
  scene.add(rig);rig.add(body);rig.visible=false
  const mat=(color,roughness=.68,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const m={blue:mat(navy),dark:mat(carbon),orange:mat(orange,.47),bone:mat(bone),glass:mat(0x476471,.11,.86)}
  m.glass.envMapIntensity=1.6
  for(const material of [m.blue,m.dark,m.orange,m.bone]){
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 st=vUv*vec2(137.,195.);
        float grain=fract(52.982*fract(dot(floor(st),vec2(.06711,.005837))));
        float weave=sin(st.x*3.14)*sin(st.y*3.14);
        float detail=1.-smoothstep(.35,1.35,length(fwidth(st)));
        diffuseColor.rgb*=1.+detail*(.21*(grain-.5)+.074*weave);
      `)
    }
    material.defines={USE_UV:''}
  }
  const dress=leathers()
  const shadow=penumbra(),torso=suit(body,m,shadow,dress),shade=occlusion(body,shadow,.83,1.84)
  const arms=[-1,1].map(d=>arm(rig,glove(d),d,m,shadow,dress))
  const ray=new T.Raycaster(v(),v(0,-1,0),0,2)
  // El peralte y la pintura comparten triángulos, no una altura analítica.
  // Corregir el plano tangente de la simulación con la cara bajo cada palma.
  function ground(pt){
    const base=v(pt.x,0,pt.z),normal=up.clone()
    ray.ray.origin.copy(base).applyMatrix4(rig.matrixWorld)
    ray.ray.origin.y+=1
    const hit=ray.intersectObjects(road,false)[0]
    if(hit){
      rig.worldToLocal(base.copy(hit.point))
      normal.copy(hit.face.normal).applyQuaternion(rig.quaternion.clone().invert())
    }
    return {base,normal}
  }
  return (r,fall,camera,point,stable)=>{
    rig.visible=!!fall&&(r.exterior||fall.t>=.1&&fall.stand<1)
    if(!rig.visible)return
    const {bones,t,side}=fall
    rig.position.set(point.x,point.y,point.z)
    rig.rotation.set(-Math.atan(grade(r.s)),-point.h,Math.atan(point.bank),'YXZ')
    rig.updateMatrixWorld(true)
    const p={}
    for(const [name,a] of Object.entries(bones))p[name]=v(a.x-bones.head.x,a.y,a.z-bones.head.z)
    getUp(p,r,fall)
    for(const solve of arms)solve(p,ground,t,r)
    body.visible=!!r.exterior
    if(body.visible){
      torso(p,side,ground,t,fall.stand)
      const hip=v().lerpVectors(p.hip1,p['hip-1'],.5)
      contactShadow(hip,.12,ground,shade)
      const d=Math.sign(-r.fall.x)||1
      const zoom=clamp(1.14/camera.aspect,1,2.8)
      const pos=v(d*(1.59+.43*fall.rise),.59+p.head.y*.61,-1.68*zoom+t*.68)
      camera.position.copy(rig.localToWorld(pos))
      camera.lookAt(rig.localToWorld(v(0,p.head.y*.57+.03,.21)))
      camera.fov=54
    }else{
      const blend=clamp((t-.1)*10)*(1-fall.stand)
      const eye=stable?.42+.45*p.head.y:p.head.y+.064+.022*fall.recoil
      const extra=.174*clamp((1-camera.aspect)*2)
      camera.position.lerp(rig.localToWorld(v(0,eye,extra+.076)),blend)
    }
  }
}
