import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gloves } from './gloves.js'
import { suit } from './suit.js'
import { clamp } from './route.js'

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
  g.position.set(-.023,.013,-.781)
  g.rotation.y=-.62
  block(g,0,.024,0,.115,.047,.321,.025,cream)
  block(g,0,.035,0,.116,.009,.316,.004,rubber)
  block(g,0,.057,0,.112,.059,.30,.03,navy)
  block(g,0,.062,-.115,.105,.052,.079,.025,rubber)
  block(g,0,.088,.059,.105,.10,.166,.032,rubber)
  block(g,0,.09,-.009,.081,.05,.155,.022,navy).rotation.x=-.43
  for(const side of [-1,1]){
    rod(g,v(side*.049,.068,-.045),v(side*.051,.111,.088),.009,.012,red)
    rod(g,v(side*.051,.061,-.05),v(side*.053,.104,.085),.004,.006,cream)
  }
  for(let j=0;j<6;j++){
    const z=-.078+j*.022,y=.09+j*.01
    for(const side of [-1,1]){
      const eye=v(.038*side,y-.012,z)
      rod(g,eye,v(-.027*side,y+.004,z+.016),.0038,.0038,cream)
      mesh(g,new T.CylinderGeometry(.008,.008,.005,8),0x8f795f,eye.x,eye.y-.004,z)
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
  return (r,wide)=>{
    hand.flex(r)
    const carve=clamp(side*r.steer)
    const load=(r.load??r.steer),balance=side*(r.steer-load)
    const pulse=.005*Math.sin(r.t*3.9+side*.52)+.003*Math.sin(11*r.t+side)
    hand.position.set(side*(wide*(.397-.067*carve-.04*r.brake-.024*balance)+(wide<1?.047:0)),
      .322+.103*carve-.108*r.tuck+.046*r.brake+pulse-.033*balance,-.623-.031*carve)
    hand.rotation.set(-.14-.16*carve-2*pulse,side*(.64-.29*carve),side*(.39+.14*carve-.12*balance))
    const shoulder=v(side*.22+r.steer*.041,.53-.083*r.tuck,-.054)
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
export function rider(environment){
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
  const board=new T.Group()
  scene.add(board)
  block(board,0,-.02,-.56,.276,.037,1.13,.018,0xbe5c25)
  block(board,0,-.004,-.56,.274,.016,1.13,.008,cream)
  block(board,0,.002,-.56,.255,.011,1.11,.005,navy)
  for(const side of [-1,1]){
    block(board,.092*side,.009,-.77,.013,.003,.68,.001,red)
    for(const z of [-.945,-1.004])mesh(board,new T.CylinderGeometry(.007,.007,.006,8),0xb9b5a3,.031*side,.009,z)
    rod(board,v(.119*side,-.05,-.981),v(.172*side,-.05,-.981),.05,.05,red,18)
    rod(board,v(0,-.05,-.981),v(.116*side,-.05,-.981),.012,.012,0x707779)
    rod(board,v(.047*side,.01,-1.044),v(0,.01,-1.08),.006,.006,cream)
    rod(board,v(.047*side,.01,-1.019),v(0,.01,-1.055),.005,.005,red)
  }
  const ankle=foot(board)
  const deck=new T.MeshStandardMaterial({roughness:.74,vertexColors:true})
  deck.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 localPt;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlocalPt=position;')
    shader.fragmentShader='varying vec3 localPt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(localPt.y > .003 && localPt.y < .012){
        vec2 cell=floor(localPt.xz*850.);
        float grit=fract(52.982*fract(dot(cell,vec2(.06711,.005837))));
        vec2 q=mat2(.814,.581,-.581,.814)*(localPt.xz+vec2(.023,.781));
        float contact=smoothstep(.0,.052,length(max(abs(q)-vec2(.044,.135),0.)));
        diffuseColor.rgb*=(.68+.64*grit)*mix(.29,1.,contact);
      }`)
  }
  fuse(board,deck)
  const flex=suit(board,ankle)
  const glove=gloves(leather)
  const hands=[-1,1].map(side=>arm(scene,side,leather,glove(side)))
  return {draw(renderer,r,aspect,motion,jolt){
    const wide=clamp(aspect,.78,2.2)
    camera.aspect=wide
    camera.position.set(r.steer*.025,.8-.057*r.tuck+jolt*.32,0)
    camera.rotation.x=-.24+.02*r.tuck
    camera.updateProjectionMatrix()
    const load=r.load??r.steer
    board.rotation.y=-r.steer*.108-r.brake*.15-(r.slide||0)*load*.26
    board.rotation.z=-load*.135*motion
    board.position.y=jolt*.15+.005*Math.sin(r.t*3.9)*motion
    const shade=clamp(Math.max(Math.min(r.s-442,492-r.s),Math.min(r.s-1136,1192-r.s))*.22)
    sun.intensity=2.16-1.48*shade
    scene.environmentIntensity=.63-.28*shade
    flex(r,motion)
    for(const solve of hands)solve(r,wide)
    renderer.render(scene,camera)
  }}
}
