import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {clamp,grade} from './route.js'
import {randomSource} from './surfaces.js'
import {pad,physics} from './ragdoll.js'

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
function joint(group,mat,r){
  const mesh=oval(group,mat,0,0,0,r,r,r)
  return p=>mesh.position.copy(p)
}
// Manga o pernera en el eje +Y. Los refuerzos se deforman con el segmento.
function limb(group,mat,a,b,stripes=[]){
  const root=new T.Group()
  group.add(root)
  const ring=(lo,hi,extra,surface)=>{
    const radius=t=>a+(b-a)*t+extra
    part(root,new T.CylinderGeometry(radius(hi),radius(lo),hi-lo,24),surface,0,(lo+hi)/2,0)
  }
  ring(-.04,1.03,0,mat)
  // Ninguna banda comparte una cara con otra del mismo radio.
  for(const [lo,hi,color] of stripes)ring(lo,hi,color===mat?0:.002,color)
  return (start,end)=>{
    const axis=v().subVectors(end,start)
    root.position.copy(start)
    root.scale.y=axis.length()
    root.quaternion.setFromUnitVectors(up,axis.normalize())
  }
}
function suit(group,m,shadow){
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
    const thigh=limb(group,m.blue,.081,.093,[[.16,.27,m.dark],[.71,.77,m.orange]])
    const calf=limb(group,m.dark,.045,.071,[[.17,.27,m.orange],[.31,.34,m.bone],[.59,.91,m.blue]])
    const knee=joint(group,m.dark,.082)
    const footShadow=occlusion(group,shadow,.267,.42)
    const kneeShadow=occlusion(group,shadow,.341,.36)
    const shoe=new T.Group()
    group.add(shoe)
    block(shoe,m.dark,0,0,.045,.113,.125,.251,.046)
    block(shoe,m.bone,0,-.054,.046,.117,.037,.261,.018)
    block(shoe,m.orange,0,0,.058,.119,.018,.123,.008).rotation.x=.27
    return (p,ground)=>{
      const k=p['knee'+d],foot=p['foot'+d]
      thigh(k,p['hip'+d]);knee(k);calf(foot,k)
      contactShadow(k,.081,ground,kneeShadow)
      contactShadow(foot,.079,ground,footShadow)
      shoe.position.copy(foot)
      shoe.rotation.set(Math.max(-.88,(k.y-foot.y-.03)*-2),d*.32,d*.14)
    }
  })
  return (p,side,ground,t)=>{
    for(const leg of legs)leg(p,ground)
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
function arm(group,hand,d,m,shadow){
  const scatter=spray(group,d)
  const surface=hand.children[0]
  // Reutiliza las mallas del piloto, separando el material del pase de casco.
  surface.material=surface.material.clone()
  surface.castShadow=surface.receiveShadow=true
  const puck=part(hand,new T.CylinderGeometry(.054,.051,.023,36),m.dark,0,-pad+.0115,0)
  puck.name='Protector de palma'
  group.add(hand)
  const upper=limb(group,m.blue,.079,.088,[[.71,.89,m.orange],[.67,.703,m.bone]])
  const lower=limb(group,m.blue,.049,.072,[[0,.069,m.orange],[.069,.11,m.bone],[.11,.26,m.orange],[.27,.32,m.dark],[.69,.74,m.dark]])
  const jointAt=joint(group,m.dark,.076),armShadow=occlusion(group,shadow,.31,.48)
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
    jointAt(elbow);upper(elbow,p['shoulder'+d]);lower(wrist,elbow)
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
  const shadow=penumbra(),torso=suit(body,m,shadow),shade=occlusion(body,shadow,.83,1.84)
  const arms=[-1,1].map(d=>arm(rig,glove(d),d,m,shadow))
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
    rig.visible=!!fall&&(r.exterior||fall.t>=.1)&&fall.t<1.62
    if(!rig.visible)return
    const {bones,t,side}=fall
    rig.position.set(point.x,point.y,point.z)
    rig.rotation.set(-Math.atan(grade(r.s)),-point.h,Math.atan(point.bank),'YXZ')
    rig.updateMatrixWorld(true)
    const p={}
    for(const [name,a] of Object.entries(bones))p[name]=v(a.x-bones.head.x,a.y,a.z-bones.head.z)
    for(const solve of arms)solve(p,ground,t,r)
    body.visible=!!r.exterior
    if(body.visible){
      torso(p,side,ground,t)
      const hip=v().lerpVectors(p.hip1,p['hip-1'],.5)
      contactShadow(hip,.12,ground,shade)
      const d=Math.sign(-r.fall.x)||1
      const zoom=clamp(1.14/camera.aspect,1,2.8)
      const pos=v(d*1.59,.59+p.head.y*.61,-1.68*zoom+t*.68)
      camera.position.copy(rig.localToWorld(pos))
      camera.lookAt(rig.localToWorld(v(0,p.head.y*.57+.03,.21)))
      camera.fov=54
    }else{
      const blend=clamp((t-.1)*10)
      const eye=stable?.42+.45*p.head.y:p.head.y+.064+.022*fall.recoil
      const extra=.174*clamp((1-camera.aspect)*2)
      camera.position.lerp(rig.localToWorld(v(0,eye,extra+.076)),blend)
    }
  }
}
