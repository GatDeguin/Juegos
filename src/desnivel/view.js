import * as T from 'three'
import {V,city} from './city.js'
import {lightProbe,optics} from './optics.js'
import {makeBike} from './bike.js'
import {pavingProfile} from './contact.mjs'
import {riderRig} from './ray-rider.js'
import {fallFrame,graze} from './fall.mjs'
import {center,grade,heading,clamp,stairs,half,surface,lip} from './race.mjs'
import shutter from './obturador.json'

export function makeView(canvas,profile=shutter){
  const engine=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  engine.shadowMap.enabled=true
  engine.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1,.035,460)
  const footprint={trace:{value:false},rig:riderRig(),back:{value:V()},front:{value:V()},tram:{value:V()},strength:{value:0},
    pelvis:{value:V()},chest:{value:V()},slide:{value:0}}
  const {draw:drawCity,ready,shadow,world}=city(scene,footprint,engine),bike=makeBike(scene,footprint)
  const mounted=ready.then(()=>{footprint.paving=pavingProfile(world.mats.road.map.image)})
  const lens=optics(engine,cam,profile,shadow,world)
  lightProbe(scene)
  let low=false,primed=false,stable=false
  function resize(mode,trace=true){
    low=mode==='low'
    const w=canvas.clientWidth,h=canvas.clientHeight
    const scale=Math.min(devicePixelRatio,Math.sqrt((low?680000:2100000)/(w*h)))
    engine.setSize(Math.max(1,w*scale),Math.max(1,h*scale),false)
    engine.shadowMap.enabled=!low
    lens.resize(canvas.width,canvas.height,low,trace)
    cam.aspect=w/h
  }
  const look=V(),visor=V()
  const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
  function frameCamera(cam,r,mode,fall){
    const pov=mode==='pov',s=r.s,dir=heading(s),pitch=grade(s)
    const pos=V(center(s)+r.x,r.y,-s)
    const zoom=clamp(r.v/19.8)
    const F=(pov?68:58)+zoom*5
    cam.fov=cam.aspect<1?Math.min(107,F+28):F
    if(mode==='side'){
      const arc=ease((s-728)/18)*ease((776-s)/19)*ease((r.x+2.5)/1.4)
      const trail=2.16+.76*arc
      const rail=center(s-trail)+half(s-trail)-1.08
      const side=Math.min(rail,pos.x+3.93-3.67*arc)
      cam.position.set(side,pos.y+1.18-.27*arc,pos.z+trail)
      cam.lookAt(pos.x+.48*arc,pos.y+.76-1.02*arc,pos.z-.5)
      cam.fov=cam.aspect<1?86:49+19*arc
    }else if(pov){
      const flight=ease((s-735)/14)*ease((767-s)/12)*ease((r.x+2.5)/1.4)
      // Cámara de casco estabilizada, con retraso de encuadre para incluir
      // ambos puños. La cabeza real del modelo absorbe el primer movimiento.
      const bend=heading(s+2+r.v*.18)-dir
      const brace=r.transfer??r.brake
      cam.position.copy(pos).add(V(.8*Math.sin(r.lean),1.416+.041*flight-.74*(1-Math.cos(r.lean))-r.tuck*.08-r.shock*(stable?.06:.13),.218-.11*flight+brace*.07+.09*Math.abs(r.lean))
        .applyEuler(new T.Euler(pitch,-dir,0,'YXZ')))
      if(!fall)cam.position.addScaledVector(visor,stable?.12:.38)
      const drop=.238*flight
      cam.fov+=2+flight*9
      cam.rotation.set(pitch*.78-.352+.044*ease((s-117)/19)*ease((228-s)/18)-drop+r.nod*(stable?.22:1),
        -dir-r.steer*(stable?.048:.098)-.066*flight-clamp(bend,-.2,.2)*(stable?.12:.36),
        -r.lean*(stable?.055:.28),'YXZ')
    }else{
      const jump=ease((s-732)/16)*ease((772-s)/18)*ease((r.x+2.5)/1.4)
      const catchup=ease((s-756)/15)*ease((798-s)/17)
      const street=(1-jump)*(1-catchup)
      const trail=2.02+zoom*.16+.02*jump-.18*catchup-.16*street
      cam.fov-=1.65*street
      cam.fov+=7*jump
      const dx=center(s-trail)-center(s)
      const rail=center(s-trail)-half(s-trail)+.45
      cam.position.copy(pos).add(V(Math.max(rail-pos.x,dx+.66-.82*jump+.12*catchup),1.59-trail*Math.sin(pitch)*.74+r.tuck*.08-.78*jump-.24*catchup-.16*street,trail))
      look.set(center(s+4)+r.x*.84-.69+1.47*jump,r.y+.54+Math.sin(pitch)*3.3-jump*1.36-.34*catchup-.38*street,-s-4)
      cam.position.x=Math.min(cam.position.x,center(s-trail)+half(s-trail)-.45)
      cam.lookAt(look);if(!stable)cam.rotateZ(-r.lean*.12)
    }
    if(fall)crashCamera(cam,mode,fall)
    else if(!stable&&r.graze)cam.rotateZ(graze(r)*(pov?.16:.059))
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  function crashCamera(cam,mode,f){
    const {t,side,hit,release,land,eye,pilot,bike,gap}=f
    const recoil=Math.exp(-7*Math.abs(t-hit))*Math.sin((t-hit)*29)
    if(mode==='pov'){
      const pitch=-.44-(gap?.62:.46)*release+land*.67
      const tilt=side*(stable?.17:.99)*(release*.5+.5*land)
      const q=new T.Quaternion().setFromEuler(new T.Euler(
        pitch+(stable?0:.23*recoil),-f.yaw-side*.2*release,tilt,'YXZ'))
      // El ojo queda por encima del visor y sigue la cabeza al apoyar
      // los antebrazos. La vista estable limita el alabeo y evita el rebote.
      const target=eye.clone().add(V(0,.109,.115).applyQuaternion(f.rider))
      target.y=Math.max(target.y,pilot.y+.39)
      cam.position.lerp(target,ease(t/.16))
      cam.quaternion.slerp(q,ease(t/.23))
      cam.fov+=(stable?0:5)*Math.sin(Math.PI*ease(t/.59))
    }else{
      const track=mode==='side'?1:side
      const focus=pilot.clone().lerp(bike,f.block?.56:.42)
      const s=-focus.z,trail=gap?3.82:f.block?4.91:3.35
      const right=half(s-trail)-.45
      const X=center(s-trail)
      const x=clamp(focus.x+track*(f.block?3.36:mode==='side'?2.6:1.61),X-right,X+right)
      const camPoint=V(x,Math.max(pilot.y,bike.y)+(f.block?2.84:1.94)-Math.sin(grade(s))*trail,focus.z+trail)
      if(gap)camPoint.y=Math.max(camPoint.y,s-trail<=lip?47.62:camPoint.y)
      focus.y+=.63-.31*land
      const blend=ease(t/.34)
      const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(camPoint,focus,cam.up))
      cam.position.lerp(camPoint,blend)
      cam.quaternion.slerp(rot,blend)
      if(!stable)cam.rotateZ(side*(.048*recoil+.038*Math.sin(12*t)*Math.exp(-t*3)))
      cam.fov+=(Math.max(cam.aspect<1?89:61,cam.fov)-cam.fov)*blend
    }
  }
  // Dos transformaciones geométricas, una sola pasada de la ciudad. Derivar
  // el obturador del estado actual mantiene la repetición libre de historial.
  const probe=cam.clone(),at={}
  function project(r,mode,dt,matrix){
    const ds=r.v*dt*Math.cos(heading(r.s))*Math.cos(grade(r.s))
    Object.assign(at,r)
    at.s+=ds
    at.x+=dt*r.vx
    const rise=surface(at.s,at.x)-surface(r.s,r.x)
    at.y+=r.air?r.vy*dt:clamp(rise,-Math.abs(ds)*.9,Math.abs(ds)*.9)
    probe.aspect=cam.aspect
    frameCamera(probe,at,mode)
    matrix.multiplyMatrices(probe.matrixWorldInverse,cam.matrixWorld)
    matrix.premultiply(probe.projectionMatrix)
  }
  function render(r,mode){
    const fall=r.fall?fallFrame(r):null
    const head=bike(r,mode==='pov',fall,low)
    if(mode==='pov'&&!fall){
      const reference=V(1.25*Math.sin(r.lean),1.47-.18*r.tuck-.127*r.shock-.72*(1-Math.cos(r.lean)),-.25-.103*r.tuck)
        .applyEuler(new T.Euler(grade(r.s),-heading(r.s),0,'YXZ')).add(V(center(r.s)+r.x,r.y,-r.s))
      visor.copy(head).sub(reference).clampLength(0,.22)
    }else visor.set(0,0,0)
    frameCamera(cam,r,mode,fall)
    if(!fall&&!low&&r.v>.05&&profile.ms>0){
      project(r,mode,-.0005*profile.ms,lens.open)
      project(r,mode,.0005*profile.ms,lens.close)
    }
    drawCity(r,cam,low,stable)
    if(!primed){
      // La primera llamada real de dibujo también prepara el programa del
      // controlador para el destino HDR. compile() solo no evita ese costo.
      const samples=new Map()
      scene.traverse(node=>{
        if(!node.isMesh||node.isInstancedMesh)return
        const prev=samples.get(node.material)
        if(!prev||node.geometry.attributes.position.count<prev.geometry.attributes.position.count)
          samples.set(node.material,node)
      })
      const batch=new T.Group()
      for(const node of samples.values()){
        const probe=new T.Mesh(node.geometry,node.material)
        probe.frustumCulled=false
        probe.receiveShadow=node.receiveShadow
        probe.castShadow=node.castShadow
        batch.add(probe)
      }
      scene.add(batch)
      lens.render(scene,0)
      scene.remove(batch)
      primed=true
    }
    lens.render(scene,fall?0:r.v,r.s)
  }
  return {render,ready:mounted,resize,engine,canTrace:lens.hdr,stabilize(on){stable=on}}
}
