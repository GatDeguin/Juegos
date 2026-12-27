import * as T from 'three'
import {brazos} from './brazos.js'
import {object} from './land.js'
import {centre,river,smooth,clamp,strokeDuration,catchAt,exitAt,rng} from './course.mjs'
import {surfaceLevel} from './waves.mjs'

// A right-hand power stroke is mirrored for the left side. The axis through
// the fist and the drysuit cuff move together, including on the recovery.
export function paddle(scene,fabric,U){
 const rig=new T.Group(),pole=new T.Group()
 rig.name='Remada';pole.name='Pértiga';scene.add(rig);rig.add(pole)
 const rubber=new T.MeshStandardMaterial({color:0x2a3135,roughness:.87,...fabric})
 const carbon=new T.MeshStandardMaterial({color:0x2e373d,roughness:.33,metalness:.35})
 const blade=new T.MeshStandardMaterial({color:0xffad11,roughness:.32,side:T.DoubleSide})
 // The bow and hands are rendered in a separate depth range from the river.
 // Mask the immersed edge on that pass at the sampled waterline.
 const line={value:0}
 blade.onBeforeCompile=shader=>{
  shader.uniforms.bladeHeight=line
  shader.vertexShader='varying float bladeY;\n'+shader.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n bladeY=(modelMatrix*vec4(transformed,1.)).y;')
  shader.fragmentShader='varying float bladeY; uniform float bladeHeight;\n'+shader.fragmentShader.replace('#include <color_fragment>',
    '#include <color_fragment>\n if(bladeY<bladeHeight)discard; diffuseColor.rgb=mix(vec3(.99,.94,.71),diffuseColor.rgb,smoothstep(0.,.036,bladeY-bladeHeight));')
 }
 const grip=new T.MeshStandardMaterial({color:0x566064,roughness:.82,...fabric})
 const collar=new T.MeshStandardMaterial({color:0xc4ced3,roughness:.22,metalness:.53})
 const sphere=new T.SphereGeometry(1,20,12)
 function bulge(parent,mat,x,y,z,w,h,d){
  const shape=object(parent,sphere,mat)
  shape.position.set(x,y,z);shape.scale.set(w,h,d)
  return shape
 }
 function tube(x,r,len,mat){
  const m=object(pole,new T.CylinderGeometry(r,r,len,18),mat)
  m.rotation.z=-Math.PI/2;m.position.x=x
 }
 const volante=.555
 tube((1.207-volante)*.5,.0175,1.207+volante,carbon)
 tube(-volante+.034,.024,.058,rubber)
 tube(-volante+.069,.0189,.01,collar)
 for(const x of [-.18,.17]){
  tube(x,.019,.043,collar)
  tube(x+.036,.018,.009,blade)
 }
 for(let j=0;j<16;j++)tube(-.15-j*.016,.0184,.004,rubber)
 // A rounded, scooped paddle face with a narrow spine.
 const path=new T.Shape()
 path.moveTo(.65,-.017);path.bezierCurveTo(.75,-.02,.79,-.09,.93,-.1)
 path.lineTo(1.12,-.1);path.quadraticCurveTo(1.19,-.1,1.19,-.033)
 path.lineTo(1.19,.033);path.quadraticCurveTo(1.19,.1,1.12,.1)
 path.lineTo(.93,.1);path.bezierCurveTo(.79,.09,.75,.02,.65,.017);path.closePath()
 const shell=new T.ExtrudeGeometry(path,{depth:.005,bevelSize:.004,bevelThickness:.003,bevelSegments:3})
 const vertices=shell.attributes.position
 for(let i=0;i<vertices.count;i++)vertices.setZ(i,vertices.getZ(i)+vertices.getY(i)**2*1.42)
 shell.computeVertexNormals()
 const extension=.436,tip=1.19+extension
 object(pole,shell,blade).position.x=extension
 bulge(pole,blade,.844+extension,0,.003,.207,.019,.017)
 const montar=brazos(rig,fabric,grip,carbon,rubber)
 const plume=bladeSpray(rig)
 const point=new T.Vector3(),delta=new T.Vector3()
 const contact=U.paddleWake.value
 rig.traverse(node=>node.layers.set(1))
 return (f,cam,calm,braced)=>{
  contact.w=0
  rig.visible=!braced&&f.stroke>0&&!f.air
  if(!rig.visible)return
  const t=strokeDuration-f.stroke
  const reach=smooth(0,.176,t)*(1-smooth(.606,strokeDuration,t))
  const pull=smooth(catchAt-.024,exitAt+.055,t),side=f.side
  const lift=.27*(1-smooth(.077,catchAt,t)+smooth(exitAt,.70,t))
  rig.position.copy(cam.position);rig.rotation.y=cam.rotation.y
  rig.scale.x=side
  // En vertical, acercar la toma al eje del cuerpo sin aplastar los brazos.
  const compact=1-smooth(.49,1.56,cam.aspect)
  const start=.299-.129*compact
  const effort=f.blade*f.effort
  const angle=.70-.282*pull+.416*compact
  const off=1-reach
  pole.position.set(start+.124*pull,-.416-.047*pull-.037*f.blade+.087*lift,-.763+.104*pull-.074*compact)
  // Dos iteraciones de punto fijo sobre la misma ola que usa la balsa.
  // Primero se estima la cota y luego se afina en la punta proyectada.
  let level=-1.26
  for(let i=0;i<3;i++){
   const vy=clamp((level+lift-.192*f.blade-pole.position.y)/tip,-.921,-.3)
   const radial=Math.sqrt(1-vy*vy)
   delta.set(Math.cos(angle)*radial,vy,-Math.sin(angle)*radial)
   point.copy(pole.position).addScaledVector(delta,tip)
   rig.localToWorld(point)
   if(i<2)level=clamp(river(-point.z)+surfaceLevel(point.x-centre(-point.z),-point.z,f.t)-cam.position.y,-1.44,-.925)
  }
  line.value=cam.position.y+level
  // Girar primero la cara de la pala sobre el eje local. La misma recta
  // debe atravesar ambas manos y el punto de entrada durante toda la remada.
  pole.rotation.set(-.36+.79*pull+.78*lift,Math.atan2(-delta.z,delta.x),Math.asin(delta.y),'YZX')
  pole.position.y-=1.29*off;pole.position.z+=.19*off
  montar(pole,delta,volante,effort,1-2*pull)
  plume.visible=t>=catchAt&&t<exitAt+.16
  if(plume.visible){
   // Intersect the loaded shaft with the water plane after the IK correction.
   const distance=clamp((level-pole.position.y)/delta.y,.65+extension,tip)
   point.copy(pole.position).addScaledVector(delta,distance)
   point.y=level
   plume.position.copy(point)
   plume.material.uniforms.age.value=t-catchAt
   plume.material.uniforms.force.value=f.effort*(calm?.67:1)
   rig.localToWorld(point)
   contact.set(point.x,-point.z,side,f.effort*smooth(catchAt,catchAt+.048,t)*(1-smooth(exitAt,exitAt+.16,t)))
  }
 }
}

// A fan of ballistic droplets emitted from the moving intersection, rather
// than from the bow. Evaluate analytically, so a paused replay holds the fan.
function bladeSpray(root){
 const geo=new T.BufferGeometry(),random=rng(127),jets=[]
 for(let i=0;i<184;i++)jets.push(random()*.31,random(),random(),random())
 geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(3*jets.length/4),3))
 geo.setAttribute('jet',new T.Float32BufferAttribute(jets,4))
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{age:{value:0},force:{value:0}},
  vertexShader:`
   attribute vec4 jet;
   uniform float age,force;
   varying float alpha;
   void main(){
    float t=age-jet.x;
    float lift=(.78+1.95*jet.y)*force*(1.-1.47*jet.x);
    vec3 p=vec3((jet.z-.39)*(t*2.1+.2),t*(lift-4.905*t),t*(jet.w*1.55-.21)+.1*jet.w);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=(2.1+7.*jet.w)/max(.56,-eye.z);
    alpha=smoothstep(0.,.012,t)*smoothstep(.0,.036,p.y)*(1.-smoothstep(.27,.52,age));
   }`,
  fragmentShader:`
   varying float alpha;
   void main(){
    vec2 q=gl_PointCoord-.5;
    float edge=1.-smoothstep(.19,.49,length(vec2(q.x,q.y*.87)));
    gl_FragColor=vec4(mix(vec3(.33,.77,.84),vec3(1.7),1.-gl_PointCoord.y),edge*alpha);
   }`
 })
 const points=new T.Points(geo,mat)
 points.frustumCulled=false;points.renderOrder=12
 root.add(points)
 return points
}
