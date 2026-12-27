import * as T from 'three'
import {clamp} from './game.js'
import {random} from './geometry.js'
import {bed} from './reef.js'
import {treasureMaterial} from './metalwork.js'
import {casket,crowbar,padlock,eyeY,eyeZ,hingeY,hingeZ} from './coffer.js'
import {approach,release,pulls} from './lock.js'
import {hoard} from './hoard.js'
import {glove,accents} from './diver.js'

const {cos,sin,exp,PI}=Math
const {smoothstep:smooth,lerp}=T.MathUtils

function liftingHand(root,material){
  const hand=glove(false,true),offset=new T.Vector3()
  hand.scale.set(-3.34,3.34,3.34)
  root.add(hand)
  const accent=hand.material.uniforms.accent.value
  material.uniforms.trim.value=accent
  return (c,tilt,style)=>{
    accent.fromArray(accents[style]||accents.gold)
    const rise=c.phase==='opening'?smooth(c.age,.51,.97):0
    const reach=smooth(c.time-c.hit,.62,1.23)*(1-rise)
    hand.visible=c.strokes===pulls&&reach>0&&['free','lift','opening'].includes(c.phase)
    if(!hand.visible)return
    // Anchor the fingertips to the underside of the rotating front lip.
    const length=.78-hingeZ
    const side=c.lado||1
    hand.scale.x=-side*3.34
    hand.userData.pose(.34,.45+.26*c.force,1.7*c.time)
    const contact=Math.min(tilt,.64)
    hand.rotation.set(.58+.28*contact,side*(.53+.28*rise),side*(2.83-.29*rise),'YXZ')
    offset.set(0,.016,.172).multiplyScalar(hand.scale.y).applyQuaternion(hand.quaternion)
    hand.position.set(side*(.422+1.17*(1-reach)),hingeY+length*sin(contact)+.014-1.15*(1-reach),
      hingeZ+length*cos(contact)+.96*(1-reach)).add(offset)
  }
}

function rustFlakes(root){
  const rand=random(255),dummy=new T.Object3D()
  const bits=new T.InstancedMesh(new T.TetrahedronGeometry(1),new T.MeshBasicMaterial(),56)
  const paths=[]
  for(let i=0;i<bits.count;i++){
    const side=i%2?1:-1
    paths.push([side,side*(.18+.57*rand()),.7*rand(),.06+.44*rand(),.008+.014*rand()])
    bits.setColorAt(i,new T.Color([0xa13712,0x673224,0xff9539,0xffcd79,0xbc4d18][i%5]))
  }
  bits.frustumCulled=false
  root.add(bits)
  return (age,broken)=>{
    bits.visible=age>=0&&age<1.22
    if(!bits.visible)return
    bits.count=broken?paths.length:19
    for(let i=0;i<bits.count;i++){
      const [side,vx,vy,vz,s]=paths[i],a=age*(1+i%6*.12),k=Math.max(0,1-a*.82)
      const t=1-exp(-2.35*a)
      dummy.position.set(.142*side+vx*t,eyeY-.104+vy*t-1.45*a*a,eyeZ+.045+vz*t)
      dummy.rotation.set(a*i*.5,i+a*8,a*7)
      dummy.scale.set(.76,1.31,.36).multiplyScalar(k*s*(broken?1:.71))
      dummy.updateMatrix()
      bits.setMatrixAt(i,dummy.matrix)
    }
    bits.instanceMatrix.needsUpdate=true
  }
}

// The chest has a fixed world coordinate, including on routes where the
// ninth pearl was preceded by misses. The reef keeps scrolling under the camera.
export function salvage(scene,make,uniforms){
  const root=new T.Group()
  scene.add(root)
  const material=treasureMaterial(make,uniforms,root.position)
  const hinge=casket(root,material)
  const contents=hoard(root,material,uniforms)
  const liftHand=liftingHand(root,material)
  const {lock,body,bow}=padlock(root,material)
  const shaft=crowbar(root,material),flakes=rustFlakes(root)
  let location
  function place(z){
    location=z
    root.position.y=bed(0,-z)-.034
  }
  return (g,camera,prefs)=>{
    const stable=prefs.stable
    const c=g.chest
    root.visible=!!c
    if(!c){uniforms.wreck.value.w=0;return g.distance}
    if(location!==g.distance+9.4)place(g.distance+9.4)
    const t=c.time,hit=t-c.hit,broken=c.strokes===pulls
    const lockPhase=c.phase==='pry',arrival=clamp(t/approach,0,1)
    const pullBack=broken?smooth(hit,.07,release+.1):0
    const opening=c.phase==='opening',open=opening?smooth(c.age,0,1.49):
      c.phase==='treasure'||c.phase==='done'?1:0
    const glint=c.phase==='lift'?c.force:0
    const pressure=lockPhase?c.force:0
    const tremor=stable?0:sin(t*41)*(.0021*pressure+.015*exp(-12*hit))
    const lens=Math.tan(camera.fov*PI/360),width=lens*camera.aspect
    const near=eyeZ+Math.max(.85/lens,.906/width)
    const far=Math.max(1.65/lens,1.48/width+.68)
    const distance=lerp(9.4,near,1-(1-arrival)**1.64)+(far-near)*pullBack-.21*open
    root.position.z=-distance
    uniforms.wreck.value.set(0,root.position.y,-distance,1)
    const drift=stable?0:sin(.84*t)*.012
    const blend=smooth(t,0,2.77)
    const x=lerp(g.x,.134+.235*pullBack-.54*open,blend)
    const focusX=lerp(.094,0,pullBack)
    const focusY=lerp(.893,.854,pullBack)+.5*open
    const focusZ=lerp(.907,.18,pullBack)
    const elevation=lerp(1.163,1.69,pullBack)+.86*open
    camera.position.x=x+drift*blend
    camera.position.y=lerp(camera.position.y,root.position.y+elevation+drift,blend)
    const turn=smooth(t,0,1.56)
    camera.rotation.set(lerp(camera.rotation.x,Math.atan2(root.position.y+focusY-camera.position.y,
      Math.hypot(distance-focusZ,camera.position.x-focusX)),turn)+tremor,
      Math.atan2(camera.position.x-focusX,distance-focusZ)*turn,
      camera.rotation.z*(1-turn)+drift*.39*turn,'YXZ')

    const give=1-smooth(hit,0,.321)
    const load=pressure+give
    const drop=broken?clamp(hit/.69,0,1):0
    const fall=smooth(drop,.14,1)
    const bounceAge=Math.max(0,hit-.69)
    const settle=stable?0:.058*Math.abs(sin(16*bounceAge))*exp(-7*bounceAge)
    lock.position.set(-.73*drop-.015*load,eyeY-.884*drop*drop-.021*load+settle,eyeZ+.295*drop)
    lock.rotation.set(-fall*1.55,.41*drop,.04-.16*load+1.27*drop,'YXZ')
    body.position.y=-.018*c.strokes-.041*load
    body.rotation.z=-.04*c.strokes-.035*load
    bow.rotation.z=broken?.83*smooth(hit,0,.26):-.027*pressure
    bow.position.x=broken?-.1*smooth(hit,0,.22):0
    bow.position.y=broken?.045:0
    const insertion=1-smooth(t,approach-.66,approach)
    const exit=broken?smooth(hit,.06,.67):0
    shaft.visible=insertion<1&&exit<1
    const side=c.lado||1
    shaft.scale.x=side
    shaft.position.set(side*(.015+.64*insertion+1.12*exit),eyeY-.018-.76*insertion-.034*load-.6*exit,
      eyeZ+.37*insertion+.36*exit-.014)
    shaft.rotation.z=side*(.26-.89*load-.5*exit-.21*insertion+drift)
    material.uniforms.clasp.value.set(lock.position.x,lock.position.y+body.position.y,
      shaft.rotation.z,1-Math.max(exit,insertion))
    flakes(hit,broken)
    const stop=opening?c.age-1.49:0
    const bounce=stop>0&&!stable?.057*sin(stop*16)*exp(-7*stop):0
    const tilt=opening||open===1?.062:glint*.062
    hinge.rotation.x=-(1.762*open+tilt+bounce)
    liftHand(c,-hinge.rotation.x,prefs.accent)
    contents(opening?c.age:open*3,glint,Math.max(open,tilt))
    const gleam=.68*glint+(opening||open===1?.67+.39*open:0)
    material.uniforms.gleam.value=gleam
    uniforms.lamps.value[0].set(.06,root.position.y+1.14,root.position.z+.81,.26+gleam*1.32)
    return location-distance
  }
}
