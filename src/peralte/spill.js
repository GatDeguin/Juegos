import * as T from 'three'
import {track,grade,clamp,WIDTH} from './route.js'
import {LENGTH,RADIUS,FLOOR} from './longboard.js'

// La tabla que sale de los pies se dibuja en la pista. Comparte las mallas
// del primer plano, pero recibe la luz, profundidad y sombras del entorno.
export function looseBoard(scene,model){
  const pivot=new T.Group(),board=model.clone()
  board.position.set(0,0,LENGTH/2)
  const wheels=[]
  board.traverse(mesh=>{
    if(!mesh.isMesh)return
    mesh.material=mesh.material.clone()
    mesh.castShadow=mesh.receiveShadow=true
    if(mesh.geometry.type==='LatheGeometry'&&mesh.children.length)wheels.push(mesh)
  })
  const mount=new T.Group()
  mount.add(board);pivot.add(mount)
  pivot.visible=false
  scene.add(pivot)
  function animate(r,pose){
    pivot.visible=!!pose?.loose||!!(r.exterior&&pose?.t<.11)
    if(!pivot.visible)return
    const {side,skid}=pose,t=Math.max(0,pose.t-.11)
    const speed=r.fall.speed
    const reach=1-Math.exp(-2.35*t)
    const ahead=.87-1.46*(1-clamp(pose.t/.11))+(.9+speed*.103)*reach
    const x=clamp(r.x-side*reach*(skid?1.12:.86),-WIDTH+.56,WIDTH-.56)
    const s=r.s+ahead,p=track(s,x)
    pivot.position.set(p.x,p.y,p.z)
    pivot.rotation.set(-Math.atan(grade(s)),-p.h,Math.atan(p.bank),'YXZ')
    // Arcos de vuelo sucesivos bajo gravedad, con pérdida de energía.
    let age=t,v=(skid?1.14:2.17)*clamp(speed/14,.78,1.19)
    for(let n=0;n<3&&age>2*v/9.81;n++){age-=2*v/9.81;v*=.38}
    const height=Math.max(0,age*(v-4.905*age))
    const spin=side*(skid?2.23:3.92)*(1-Math.exp(-2.6*t))
    const pitch=Math.sin(t*16)*(skid?.08:.33)*Math.exp(-3.1*t)
    const roll=side*Math.sin(t*20)*(skid?.34:.78)*Math.exp(-3.5*t)
    const lift=LENGTH*.5*Math.abs(Math.sin(pitch))+.122*Math.abs(Math.sin(roll))
    mount.position.y=-FLOOR+height+lift
    mount.rotation.set(pitch,spin,roll,'YXZ')
    for(const tire of wheels)tire.rotation.x=-(r.travel+ahead)/RADIUS
  }
  animate.pivot=pivot
  return animate
}

// Cierre de párpados durante la reincorporación. Forma parte del lienzo
// para que la toma grabada y la vista en vivo tengan la misma transición.
export function visor(scene){
  const cover=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,transparent:true,
    uniforms:{amount:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
    fragmentShader:`uniform float amount; varying vec2 p;
      void main(){
        float edge=abs(p.y)+.22*p.x*p.x;
        float cut=1.24-1.56*amount;
        gl_FragColor=vec4(.021,.025,.032,smoothstep(cut,cut+.25,edge));
      }`
  }))
  cover.frustumCulled=false;cover.renderOrder=20
  scene.add(cover)
  return pose=>{
    cover.visible=!!pose?.blink
    if(cover.visible)cover.material.uniforms.amount.value=pose.blink
  }
}
