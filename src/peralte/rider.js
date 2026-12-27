import {impact} from './impact.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gloves } from './gloves.js'
import { suit } from './suit.js'
import { clamp,grade } from './route.js'
import { riderLight } from './sunlight.js'
import { sunDir } from './atmosphere.js'
import { boardPose,LENGTH,FLOOR } from './longboard.js'
import {stance,coneRecoil} from './stance.js'
import { deck } from './deck.js'
import { sole,upper as shoeMaterial } from './sole.js'
import { trucks,contact } from './trucks.js'
import { looseBoard } from './spill.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const navy=0x293846, rubber=0x18202b, cream=0xffe7b4, red=0xec4721
function mesh(group,geo,color,x,y,z){
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({color}))
  m.position.set(x,y,z);group.add(m)
  return m
}
function block(g,x,y,z,w,h,d,r,c){
  return mesh(g,new RoundedBoxGeometry(w,h,d,2,r),c,x,y,z)
}
function rod(g,a,b,r1,r2,c,n=10){
  const mid=a.clone().lerp(b,.5)
  const o=mesh(g,new T.CylinderGeometry(r2,r1,a.distanceTo(b),n),c,mid.x,mid.y,mid.z)
  o.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize())
}
function foot(board){
  const g=new T.Group()
  board.add(g)
  g.position.set(-.01,-.005,-.567)
  g.rotation.y=-.91
  g.scale.setScalar(.90)
  sole(g,mesh)
  block(g,0,.088,.059,.105,.10,.166,.032,rubber)
  block(g,0,.084,-.007,.076,.039,.151,.018,navy).rotation.x=-.36
  for(const side of [-1,1]){
    rod(g,v(side*.049,.068,-.045),v(side*.051,.111,.088),.009,.012,red)
    rod(g,v(side*.051,.061,-.05),v(side*.053,.104,.085),.004,.006,cream)
  }
  for(let j=0;j<6;j++){
    const z=-.078+j*.022,y=.078+j*.01
    for(const side of [-1,1]){
      const eye=v(.035*side,y-.006,z)
      const end=v(-.035*side,y+.004,z+.022)
      const path=new T.CatmullRomCurve3([eye,v(.021*side,y+.009,z+.005),
        v(0,y+.013+.0025*side,z+.012),v(-.023*side,y+.012,z+.018),end])
      mesh(g,new T.TubeGeometry(path,13,.0029,7,false),0xc4b493,0,0,0)
      mesh(g,new T.CylinderGeometry(.006,.006,.004,16),0x463f33,eye.x,eye.y-.003,z)
    }
  }
  block(g,0,.143,.05,.049,.008,.036,.004,red).rotation.x=-.43
  rod(g,v(0,.12,.086),v(.014,.185,.131),.049,.05,cream)
  rod(g,v(.014,.139,.10),v(.023,.165,.133),.061,.065,red,24)
  return g
}
// Las piezas rígidas de cada extremidad se combinan en coordenadas locales.
function fuse(g,material){
  const parts=[]
  g.updateMatrixWorld(true)
  g.traverse(o=>{
    if(!o.isMesh)return
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    geo.applyMatrix4(o.matrixWorld)
    const color=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
    const {r,g,b}=o.material.color
    for(let i=0;i<color.count;i++)color.setXYZ(i,r,g,b)
    geo.setAttribute('color',color)
    parts.push(geo)
    o.material.dispose()
  })
  g.clear()
  g.add(new T.Mesh(mergeGeometries(parts),material))
  for(const geo of parts)geo.dispose()
}
// Solución analítica de dos huesos. La dirección auxiliar apunta hacia afuera
// y abajo para mantener cada codo del mismo lado del cuerpo al girar.
function arm(scene,side,leather,hand){
  const forearm=new T.Group(),upper=new T.Group()
  const a=.44,b=.40,up=v(0,1,0)
  rod(forearm,v(0,-.017,0),v(0,b,0),.065,.096,navy,18)
  rod(forearm,v(0,.007,0),v(0,.092,0),.067,.074,red,18)
  rod(forearm,v(0,.025,0),v(0,.04,0),.07,.071,cream,18)
  rod(upper,v(0,0,0),v(0,a,0),.091,.118,navy,18)
  mesh(upper,new T.SphereGeometry(.096,14,10),rubber,0,0,0)
  fuse(upper,leather);fuse(forearm,leather)
  scene.add(hand,forearm,upper)
  function bone(mesh,from,to){
    mesh.position.copy(from)
    mesh.quaternion.setFromUnitVectors(up,to.clone().sub(from).normalize())
  }
  return (r,wide,visible,fall,foot)=>{
    hand.visible=upper.visible=forearm.visible=visible
    if(!visible)return
    hand.flex(r)
    const carve=clamp(side*r.steer)
    const load=(r.load??r.steer),balance=side*(r.steer-load)
    const pulse=.005*Math.sin(r.t*3.9+side*.52)+.003*Math.sin(11*r.t+side)
    hand.position.set(side*(wide*(.397-.067*carve-.04*r.brake-.024*balance)+(wide<1?.047:0)),
      .322+.103*carve-.108*r.tuck+.046*r.brake+pulse-.033*balance,-.623-.031*carve)
    hand.rotation.set(-.14-.16*carve-2*pulse,side*(.64-.29*carve),side*(.39+.14*carve-.12*balance))
    const recoil=coneRecoil(r)
    hand.position.x+=.073*recoil
    hand.position.y+=.115*Math.abs(recoil)-.052*side*recoil
    hand.rotation.z-=.38*recoil
    const shoulder=v(side*.22+r.steer*.041+.038*recoil,.53-.083*r.tuck,-.054)
    hand.position.y+=side*.06*foot.push-.066*foot.exposure
    hand.position.z+=side*.104*foot.push
    hand.position.x+=side*.043*r.brake
    if(fall&&fall.stand)hand.position.y-=.73*fall.mount
    if(fall?.t<.1)hand.position.y-=.235*(fall.t/.1)**1.5
    const wrist=hand.localToWorld(v(0,0,.089))
    const axis=wrist.clone().sub(shoulder)
    const dist=clamp(axis.length(),Math.abs(a-b)+.001,a+b-.002)
    axis.normalize()
    const original=wrist.clone()
    wrist.copy(shoulder).addScaledVector(axis,dist)
    hand.position.add(wrist.clone().sub(original))
    const pole=v(side*.89,-1,.26)
    pole.addScaledVector(axis,-axis.dot(pole)).normalize()
    const along=(a*a-b*b+dist*dist)/(2*dist)
    const elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
    bone(forearm,wrist,elbow);bone(upper,elbow,shoulder)
  }
}
// La segunda zapatilla usa la misma horma que la del pie guía. Su referencia
// es el plano de rodadura del eje, independiente del giro del tablón.
function rearFoot(frame,boot,ankle,trouser){
  const leg=new T.Group(),shoe=boot.clone(),cloth=trouser.clone()
  shoe.applyMatrix4(ankle.matrix.clone().invert())
  cloth.position.set(0,0,0);cloth.quaternion.identity();cloth.scale.setScalar(1)
  leg.add(shoe,cloth)
  leg.scale.copy(ankle.scale)
  const shade=new T.Mesh(new T.PlaneGeometry(.22,.41).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float strength;
      void main(){gl_FragColor=vec4(.034,.022,.018,strength*(1.-smoothstep(.32,1.,dot(p,p))));}`
  }))
  frame.add(leg,shade)
  return (p,r)=>{
    leg.visible=shade.visible=p.exposure>.01
    if(!leg.visible)return
    leg.position.set(p.across,FLOOR+.003+p.gap,-p.ahead)
    leg.rotation.set(p.gap*1.7,-.076-.32*(1-p.exposure),0)
    cloth.morphTargetInfluences[0]=.18+.68*r.brake+.12*p.push
    shade.position.set(p.across,FLOOR,-p.ahead)
    shade.rotation.y=leg.rotation.y
    shade.material.uniforms.strength=.78*Math.exp(-p.gap*29)
  }
}
export function rider(environment,worldSun,world,road){
  // Cámara independiente para conservar la lectura de la tabla a cualquier
  // relación de aspecto. El eje local pasa por los trucks.
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.025,4)
  scene.environment=environment;scene.environmentIntensity=.63
  const leather=new T.MeshStandardMaterial({roughness:.66,vertexColors:true})
  leather.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeDir=normalize(vViewPosition);
      float rim=pow(1.-clamp(dot(normal,eyeDir),0.,1.),3.);
      float edge=smoothstep(-.64,.72,dot(normal,normalize(vec3(.6,.6,-.5))));
      outgoingLight+=vec3(.34,.167,.061)*rim*edge;
      #include <opaque_fragment>`)
  }
  scene.add(new T.HemisphereLight(0xffedd1,0xb3acbd,1.77))
  const sun=new T.DirectionalLight(0xffe4bb,2.16)
  sun.position.set(2,4,-3);scene.add(sun)
  const pivot=new T.Group(),frame=new T.Group(),board=new T.Group()
  const scale=1.17
  pivot.scale.setScalar(scale)
  frame.position.z=LENGTH/2
  pivot.add(frame);frame.add(board)
  const boot=new T.Group()
  const ankle=foot(boot)
  fuse(boot,shoeMaterial())
  deck(board,ankle)
  const steerTrucks=trucks(frame,board)
  const flying=looseBoard(world,frame)
  const cast=contact(frame)
  board.add(boot)
  const flex=suit(board,ankle)
  const plant=rearFoot(frame,boot,ankle,flex.mesh)
  scene.add(pivot)
  const localSun=new T.Vector3()
  const glove=gloves(leather)
  const hands=[-1,1].map(side=>arm(scene,side,leather,glove(side)))
  const crash=impact(world,glove,road)
  const receive=riderLight(scene,worldSun,scale)
  return {flying,crash,draw(renderer,r,aspect,motion,jolt,point,fall){
    const wide=clamp(aspect,.78,2.2)
    const step=stance(r)
    plant(step,r)
    camera.aspect=wide
    camera.position.set(r.steer*.025,.8-.057*r.tuck+jolt*.32-.108*step.exposure,0)
    camera.rotation.x=-.24+.02*r.tuck-.184*step.exposure
    camera.updateProjectionMatrix()
    const pose=boardPose(r,motion)
    const {h,bank}=point
    receive(point,grade(r.s))
    const c=Math.cos(h),s=Math.sin(h)
    const sx=sunDir.x*c+sunDir.z*s,sz=sunDir.z*c-sunDir.x*s
    sun.position.set(sx,sunDir.y-bank*sx-grade(r.s)*sz,sz).normalize()
    pivot.position.set(-.025*pose.lean,.086,-scale*LENGTH/2)
    pivot.visible=!fall?.loose&&!(r.exterior&&fall)
    if(fall&&fall.t<.11)pivot.position.y-=.31*(fall.t/.11)**2
    else if(fall)pivot.position.y-=.38*fall.mount
    pivot.rotation.y=-pose.yaw
    board.rotation.z=-pose.lean
    // La tabla pivota alrededor del buje, a 31 mm bajo la lija.
    board.position.set(.031*Math.sin(pose.lean),pose.settle+.031*(Math.cos(pose.lean)-1),0)
    steerTrucks(pose)
    localSun.copy(sun.position).applyAxisAngle(v(0,1,0),pose.yaw)
    const shade=clamp(Math.max(Math.min(r.s-442,492-r.s),Math.min(r.s-1136,1192-r.s))*.22)
    cast(pose.steering,localSun,shade)
    sun.intensity=3.1-2.75*shade
    scene.environmentIntensity=.65-.13*shade
    flex(r,motion)
    for(const solve of hands)solve(r,wide,!fall||(!r.exterior&&(!fall.loose||fall.t<.1)),fall,step)
    renderer.render(scene,camera)
  }}
}
