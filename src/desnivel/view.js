import * as T from 'three'
import {V,city} from './city.js'
import {lightProbe,optics} from './optics.js'
import {makeBike} from './bike.js'
import {center,heading,grade,clamp,stairs,half,surface} from './race.mjs'
import shutter from './obturador.json'

export function makeView(canvas,profile=shutter){
  const engine=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  engine.shadowMap.enabled=true
  engine.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1,.035,460)
  const footprint={back:{value:V()},front:{value:V()},strength:{value:0}}
  const drawCity=city(scene,footprint),bike=makeBike(scene,footprint)
  const lens=optics(engine,cam,profile)
  lightProbe(scene)
  let low=false,primed=false,stable=false
  function resize(mode){
    low=mode==='low'
    const w=canvas.clientWidth,h=canvas.clientHeight
    const scale=Math.min(devicePixelRatio,Math.sqrt((low?680000:2100000)/(w*h)))
    engine.setSize(Math.max(1,w*scale),Math.max(1,h*scale),false)
    engine.shadowMap.enabled=!low
    lens.resize(canvas.width,canvas.height,low)
    cam.aspect=w/h
  }
  const look=V()
  const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
  function frameCamera(cam,r,mode){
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
      const bounce=!stable&&stairs(s)&&!r.air?.012*Math.sin(s*12.566):0
      const flight=ease((s-735)/14)*ease((767-s)/12)*ease((r.x+2.5)/1.4)
      cam.position.copy(pos).add(V(.8*Math.sin(r.lean),1.416+.041*flight-.74*(1-Math.cos(r.lean))-r.tuck*.08-r.shock*(stable?.06:.13)+bounce,.166-.11*flight+r.brake*.07)
        .applyEuler(new T.Euler(pitch,-dir,0,'YXZ')))
      const drop=.238*flight
      cam.fov+=2+flight*9
      cam.rotation.set(pitch*.78-.352+.044*ease((s-117)/19)*ease((228-s)/18)-drop+r.nod*(stable?.22:1),
        -dir-r.steer*(stable?.048:.098)-.066*flight,-r.lean*(stable?.055:.28),'YXZ')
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
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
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
    bike(r,mode==='pov')
    frameCamera(cam,r,mode)
    if(!low&&r.v>.05&&profile.ms>0){
      project(r,mode,-.0005*profile.ms,lens.open)
      project(r,mode,.0005*profile.ms,lens.close)
    }
    drawCity(r,cam,low)
    if(!primed){
      // La primera llamada real de dibujo también prepara el programa del
      // controlador para el destino HDR. compile() solo no evita ese costo.
      const samples=new Map()
      scene.traverse(node=>{
        if(!node.isMesh)return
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
    lens.render(scene,r.v,r.s)
  }
  return {render,resize,engine,stabilize(on){stable=on}}
}
