import * as T from 'three'
import {prop} from './props.js'
import {halo,plane,Air} from './atmosphere.js'
import {Lens} from './lens.js'
import {expose} from './album.js'
import {gym,passengers,sentinel} from './sets.js'

const {sin,cos,PI,exp}=Math
const V=T.Vector3
const clamp=x=>Math.max(0,Math.min(1,x))
function screen(c,x,y,z){
  const m=c.projectionMatrix.elements
  return new V((2*x-1+m[8])*z/m[0],(1-2*y+m[9])*z/m[5],-z)
    .applyQuaternion(c.quaternion).add(c.position)
}
function luminous(color,opacity=1){
  return new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending})
}
function ring(parent,inner=.96){
  const o=new T.Mesh(new T.RingGeometry(inner,1,72),luminous(0xffd657))
  parent.add(o);return o
}
function rod(root,a,b,width,mat,n=8){
  const o=new T.Mesh(new T.CylinderGeometry(width,width,1,n),mat)
  root.add(o);join(o,a,b)
  return o
}
function join(o,a,b){
  const d=new V().subVectors(b,a)
  o.scale.y=d.length()
  o.quaternion.setFromUnitVectors(new V(0,1,0),d.normalize())
  o.position.copy(a).lerp(b,.5)
}
function solid(color,metalness=.42,roughness=.37){
  return new T.MeshStandardMaterial({color,metalness,roughness})
}
function bell(scene){
  const root=new T.Group()
  scene.add(root)
  const gold=solid(0xffb24f,.81,.24)
  const bowl=new T.LatheGeometry([[0,.206],[.04,.2],[.084,.19],[.118,.155],[.139,.11],[.155,.076],[.18,.063],[.18,.047],[.162,.04],[.123,.06],[.06,.15],[0,.16]].map(p=>new T.Vector2(...p)),56)
  const cover=new T.Mesh(bowl,gold);root.add(cover)
  for(const [y,r,h,color] of [[.022,.202,.048,0x64271b],[.048,.19,.014,0x27151b],[.203,.025,.027,0x5a3212],[.23,.047,.027,0xf7a131]]){
    const s=new T.Mesh(new T.CylinderGeometry(r,r,h,42),solid(color,.48))
    s.position.y=y;root.add(s)
  }
  return root
}

function panel(scene){
  const root=new T.Group()
  const glass=new T.Mesh(new T.BoxGeometry(.72,.85,.08),new T.MeshStandardMaterial({color:0x00798d,roughness:.12,metalness:.49,emissive:0x058293,emissiveIntensity:.4}))
  root.add(glass)
  const edge=luminous(0x2affff)
  for(const s of [-1,1]){
    for(const axis of [false,true]){
      const o=new T.Mesh(new T.BoxGeometry(axis?.715:.022,axis?.023:.86,.03),edge)
      o.position.set(axis?0:.354*s,axis?.414*s:0,.047)
      root.add(o)
    }
    const slash=new T.Mesh(new T.BoxGeometry(.117,.33,.03),luminous(0xacffff))
    slash.position.set(.042*s,.109*s,.071);slash.rotation.z=-.51
    root.add(slash)
  }
  const glow=halo(root,0x00eaff,1.67);glow.position.z=.09
  scene.add(root)
  return {root,glow}
}

// One batched set of velocity-aligned trails for droplets, embers and glass.
class Traces {
  constructor(scene){
    const geo=new T.BufferGeometry()
    const v=this.xyz=new T.BufferAttribute(new Float32Array(6*420),3)
    const rgb=this.color=new T.BufferAttribute(new Float32Array(6*420),3)
    geo.setAttribute('position',v);geo.setAttribute('color',rgb);geo.setDrawRange(0,0)
    this.lines=new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false}))
    this.lines.frustumCulled=false
    scene.add(this.lines)
    this.parts=[]
  }
  emit(p,scale,bright,count,wild){
    for(let i=0;i<count;i++){
      const a=2.39996*i,s=scale*(Math.random()*4.6+1.1)
      const v=new V(cos(a)*s,sin(a)*s+scale*(wild?1:2.4),(Math.random()-.24)*s)
      const color=new T.Color(bright?i%3?0xffaa36:0xffffc7:i%4?0x74dfff:0xffffff)
      this.parts.push({p:p.clone(),v,color,a,scale,gravity:wild?-.66:9.81,life:.28+Math.random()*.84})
    }
    if(this.parts.length>420)this.parts.splice(0,this.parts.length-420)
  }
  step(dt){
    let i=0
    const k=this.xyz,col=this.color
    for(const f of this.parts){
      if((f.life-=dt)<0)continue
      const {p,v,color:c}=f
      v.y-=f.gravity*dt*f.scale
      if(f.gravity<0)v.x+=cos(f.a+7*f.life)*dt
      p.addScaledVector(v,dt)
      if(p.y<.02&&v.y<0&&f.gravity>0){p.y=.021;v.y*=-.52;v.x*=.78}
      const alpha=clamp(f.life*3),l=.034*alpha
      k.setXYZ(2*i,p.x,p.y,p.z);k.setXYZ(2*i+1,p.x-l*v.x,p.y-l*v.y,p.z-l*v.z)
      col.setXYZ(2*i,c.r*alpha,c.g*alpha,c.b*alpha)
      col.setXYZ(2*i+1,0,0,0)
      this.parts[i++]=f
    }
    this.parts.length=i
    k.needsUpdate=col.needsUpdate=true;this.lines.geometry.setDrawRange(0,2*i)
  }
}

// One pooled sheet of droplets. Motion is analytic, in the camera basis
// at impact, so later camera corrections do not drag the spray.
function spray(scene){
  const n=80,g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(n*3),3)
  const col=new T.BufferAttribute(new Float32Array(n*3),3)
  for(let i=0;i<n;i++)col.setXYZ(i,.48+i%3*.18,.74+i%4*.065,1)
  g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));g.setAttribute('color',col)
  const points=new T.Points(g,new T.PointsMaterial({vertexColors:true,size:.012,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  points.frustumCulled=false;scene.add(points)
  let age=2,strength=0,dir=1
  return {
    start(p,c,energy,side,depth){
      points.position.copy(p);points.quaternion.copy(c.quaternion)
      points.scale.setScalar(depth);points.material.size=depth*.004
      age=0;strength=.7+clamp(energy/28)*.7;dir=side<0?-1:1
    },
    step(dt,show){
      const a=age+=dt
      points.visible=show&&a<.49
      if(!points.visible)return
      points.material.opacity=(1-a/.49)**1.8
      for(let i=0;i<n;i++){
        const v=(.14+(i*.618034%1)*.58)*strength
        const angle=i*2.39996
        pos.setXYZ(i,dir*(.16+cos(angle)*v)*a,(.2+sin(angle)*v*.69-1.19*a)*a,(.04+i%9*.028)*a)
      }
      pos.needsUpdate=true
    }
  }
}
export class Effects {
  constructor(w,stage){
    const {scene}=w,id=this.id=stage.id
    this.world=w
    this.stage=stage
    this.lens=new Lens(id)
    this.air=new Air(w,id)
    this.traces=new Traces(scene)
    this.flashes=Array.from({length:7},()=>{
      const group=new T.Group();scene.add(group)
      const hoop=ring(group),star=halo(group,0xffefac,1,true),glow=halo(group,0xffad50)
      group.visible=false
      return {group,hoop,star,glow,age:3}
    })
    this.marker=ring(scene,.972)
    this.marker.visible=false
    if(id==='pu'){
      this.drops=spray(scene)
      this.gym=gym(scene)
      this.bell=bell(scene)
      // Only one accredited camera fires at a time. Its position and
      // exposure come from the seated photographer in ringside.js.
      this.flashesCrowd=[halo(scene,0xd4eaff,.64,true)]
      this.flashesCrowd[0].visible=false
    }else if(id==='ve'){
      this.train=new T.Group()
      scene.add(this.train)
      for(let j=-1;j<=1;j++){
        const car=prop()
        car.position.x=j*8.58;this.train.add(car)
      }
      this.panels=[panel(scene),panel(scene)]
      this.passengers=passengers(this.train)
      this.sentinel=sentinel(scene)
      this.rays=Array.from({length:6},()=>({
        body:rod(scene,new V(),new V(1,0,0),.018,luminous(0x55faff)),
        tip:halo(scene,0x79ffff,.68,true),age:2
      }))
      this.chargeHoops=Array.from({length:12},()=>ring(scene,.972))
      this.fireballs=Array.from({length:12},()=>halo(scene,0xff4523,.65,true))
      this.eye=halo(stage.bot.root,0x45ffff,.59,true)
      this.eye.position.z=.25
    }else{
      this.mill=prop();scene.add(this.mill)
      this.shade=plane(scene,new T.MeshBasicMaterial({transparent:true,opacity:.33,depthWrite:false,color:0x392919}))
      this.shade.geometry.dispose()
      this.shade.geometry=new T.CircleGeometry(1,38)
      this.shadows=Array.from({length:4},()=>{const m=halo(scene,0x00364c,1);m.material.blending=T.NormalBlending;return m})
      this.sun=halo(scene,0xffea8a,2)
      this.flock=this.makeFlock(scene)
    }
    this.clear()
  }
  clear(){
    for(const part of this.parts||[]){part.node.removeFromParent();part.shadow.removeFromParent()}
    this.parts=[]
    this.pending=[];this.outgoing=[]
    this.traces.parts.length=0
    this.drops?.step(1,false)
    this.focus={x:.5,y:.5}
    this.flash=this.clock=this.pulse=0
    this.ripple=null
    for(const f of [...this.flashes,...this.rays||[]])f.age=3
  }
  // Retain the actual side modules with their current animation transforms.
  // Geometry and shader remain owned by the drone pool between sectors.
  detach(unit){
    unit.root.updateMatrixWorld(true)
    for(const [i,wing] of unit.wings.entries()){
      if(!wing.children.length)continue
      wing.visible=false
      const source=wing.children[0],node=new T.Mesh(source.geometry,source.material)
      source.matrixWorld.decompose(node.position,node.quaternion,node.scale)
      this.world.scene.add(node)
      const side=i===0?-1:1
      // Reuse the robots' deck decal and keep the wings over the dock.
      const shadow=new T.Mesh(this.world.plane,this.world.shadow)
      shadow.rotation.x=-PI/2
      this.world.scene.add(shadow)
      const edge=-node.position.z/this.world.camera.projectionMatrix.elements[0]
      const spread=Math.min(1.12+Math.random()*.44,Math.max(.08,edge-.38-side*node.position.x))
      this.parts.push({node,shadow,scale:node.scale.clone(),v:new V(side*spread,.42+Math.random()*.39,-.43),side,age:0})
    }
  }
  signal(kind,x,y,energy=0,side=1){
    if(kind==='miss'&&this.id==='vu')this.ripple={x,y,t:0}
    if(kind==='flow'||kind==='counter'||kind==='down'||kind==='cascade'||kind==='focus')this.pulse=1
    if(['land','parry','block','counter','hit','kill','break','bonus','rescue','damage','hurt','blocked','shot','cascade','focus','down'].includes(kind))this.pending.push({kind,x,y,energy,side})
  }
  depart(index,p){
    this.outgoing.push({index,p,age:0})
    const game=this.stage.state
    if(game.cfg.mode==='arcade'){
      const rank=(game.steady>=.095?100:0)+Math.min(60,game.combo*3)+Math.round(10*clamp(game.steady||0))
      const w=this.world
      const focus=this.marker.visible
      this.marker.visible=false
      w.gl.render(w.scene,w.camera)
      expose(w,{p,rank,level:game.cfg.level})
      this.marker.visible=focus
    }
  }
  burst(c,event,pov,quality){
    const {kind,x,y}=event,pu=this.id==='pu',wild=this.id==='vu'
    const blue=['block','blocked','parry','break','cascade','bonus','rescue'].includes(kind)
    const strong=['kill','counter','break','bonus','focus','cascade','down'].includes(kind)
    const light=blue?0x51ecff:wild?0xffef97:pu?0xffb669:0xff7622
    const depth=pu?(pov?1.19:3.64):wild?5.7:6.07+(1-y)*3.1
    const p=screen(c,x,y,depth)
    if(kind==='shot'||kind==='cascade'||kind==='blocked'||kind==='damage'){
      const ray=this.rays.reduce((a,b)=>a.age>b.age?a:b)
      ray.age=0;ray.a=screen(c,kind==='cascade'?this.focus.x:.785,kind==='cascade'?this.focus.y:.94,kind==='cascade'?6.5:.96)
      if(kind==='shot'){
        const active=this.stage.gloves?.[this.stage.cam.preferred]
        if(active?.root.visible){
          active.hand.updateWorldMatrix(true,false)
          ray.a.set(0,.169,-.028).applyMatrix4(active.hand.matrixWorld)
        }
        else ray.a=screen(c,.742,.795,.91)
      }
      ray.b=p;ray.body.material.color.set(kind==='damage'?0xff4028:0x82feff)
      ray.tip.material.color.copy(ray.body.material.color)
      if(kind==='blocked'||kind==='damage')[ray.a,ray.b]=[ray.b,screen(c,.5,.69,1.45)]
      if(kind==='shot')return
    }
    this.focus={x,y};this.flash=strong?1:.52
    const b=this.flashes.reduce((a,b)=>a.age>b.age?a:b)
    b.age=0;b.group.position.copy(p);b.group.quaternion.copy(c.quaternion)
    if(pu&&['land','counter','hurt'].includes(kind))this.drops.start(p,c,event.energy,event.side,depth)
    b.size=depth*(strong?.19:.115)*(pu?.72:1)
    b.star.material.color.set(light)
    b.glow.material.color.set(light)
    b.hoop.material.color.set(light)
    b.star.rotation.z=Math.random()*3
    const n=(strong?98:38)*(quality===2?1.3:1)
    this.traces.emit(p,pu?.28:wild?.43:1.25,!blue&&!pu,n,wild)
  }
  makeFlock(scene){
    const g=new T.BufferGeometry()
    const a=new T.BufferAttribute(new Float32Array(3*6*28),3)
    g.setAttribute('position',a)
    const flock=new T.Mesh(g,new T.MeshBasicMaterial({color:0x122340,side:T.DoubleSide,transparent:true,opacity:.72,depthWrite:false}))
    flock.frustumCulled=false
    scene.add(flock)
    return flock
  }
  birds(w,t,cut,dt,active,fx){
    const {camera:c,biome:b}=w,game=this.stage.state,marker=this.marker
    const mill=this.mill
    mill.visible=b===3
    this.shade.visible=mill.visible
    if(mill.visible){
      mill.position.copy(screen(c,.57,.73,14.7))
      mill.scale.setScalar(.93)
      mill.rotation.y=-.31
      this.shade.position.copy(mill.position)
      this.shade.position.x-=.34
      this.shade.position.z-=.045
      this.shade.scale.set(1.2,.135,1)
      mill.getObjectByName('Aspas').rotation.z=-t*1.82+.39*cos(t*1.83)
    }
    this.sun.visible=fx&&[0,1,3,6,8].includes(b)
    this.sun.position.copy(screen(c,b===6?.73:.964,b===6?.24:.037,6))
    this.sun.material.opacity=(b===6?.27:.34)+.063*sin(t*1.66)
    this.flock.visible=fx&&!!cut
    if(cut){
      const a=this.flock.geometry.attributes.position,final=cut.end
      const count=final?28:b===7?1:7+b
      for(let i=0;i<count;i++){
        const frac=Math.abs(i-4)
        const x=.06+.065*cut.t-i*.032,y=.31+.021*frac+.031*sin(t*.88+i)
        const p=screen(c,x,y,12.5),d=(1+sin(i*21)*.4)*.094
        for(let j=0;j<2;j++){
          const s=j*2-1,k=i*6+j*3
          a.setXYZ(k,p.x-d*.6,p.y,p.z)
          a.setXYZ(k+1,p.x+d*.54,p.y,p.z)
          a.setXYZ(k+2,p.x-d,p.y+d*(s*.6+sin(t*7+i)),p.z+d*s)
        }
      }
      this.flock.geometry.setDrawRange(0,6*count);a.needsUpdate=true
    }
    if(active&&fx&&game?.cfg?.kind==='bird'){
      this.outgoing=this.outgoing.filter(track=>{
        const {index,p}=track,bird=w.birds[index]
        const r=track.age+=dt
        if(r>=1.23||bird.root.visible)return false
        bird.root.visible=true
        w.place(bird.root,p.x+p.dir*w.w*(.042*r+.236*r*r),p.y-w.h*(.32*r+.23*r*r),p.z+6*r,p.r*(1-r*.71))
        bird.root.rotation.set(.068,-p.dir*.46,p.dir*.23)
        bird.pose(t*1.6,p.dir)
        return true
      })
    }
    const target=game?.focus
    if(active&&game?.cfg.mode==='arcade'&&game.stage==='live'&&target>=0&&game.live[target]){
      const p=game.at(target,game.rem)
      marker.visible=true
      marker.position.copy(screen(c,p.x/w.w,p.y/w.h,5))
      marker.scale.setScalar(p.r*w.depthScale*5*1.19)
      marker.material.color.set(game.steady>=.095?0xffd34f:0xb0fafa)
      marker.material.opacity=.91
      marker.geometry.setDrawRange(0,Math.ceil(72*clamp(game.steady/.095))*6)
    }
    // El agua usa UV del panorama, que se recorta según la relación de aspecto.
    const {cover,region,waterHit}=w.surface.uniforms, lake=region.value
    const water=fx&&active&&w.surface.root.visible
    const u=x=>.5+(x-.5)*cover.value.x, v=y=>.5+(.5-y)*cover.value.y
    const inside=(x,y)=>((x-lake.x)/lake.z)**2+((y-lake.y)/lake.w)**2<.64
    // Projection on the lake follows the bird, flattening as it climbs.
    this.shadows.forEach((s,i)=>{
      const bird=w.current?.[i]
      s.visible=!!(water&&bird?.visible&&game?.cfg.kind==='bird')
      if(!s.visible)return
      const a=w.coords(bird),h=clamp(.7-a.y/w.h)
      const x=a.x/w.w-.016*h,depth=lake.y+lake.w*(h-.37)
      if(!inside(u(x),depth)){s.visible=false;return}
      s.position.copy(screen(c,x,.5+(.5-depth)/cover.value.y+.002*sin(10*t+i),7))
      const width=.68-.4*h
      s.scale.set(width,.095+.023*sin(13*t+i),1)
      s.material.opacity=.55-.5*h
    })
    // Un fallo en el bosque conserva su cartel, sin salpicadura. El frente
    // se dibuja en el material del río, recortado por ambas orillas.
    const p=this.ripple
    if(p&&!p.t){p.u=u(p.x);p.v=v(p.y)}
    if(p&&water&&inside(p.u,p.v)&&p.t<1.45){
      p.t+=dt
      waterHit.value.set(p.u,p.v,p.t,1)
    }else{
      this.ripple=null
      waterHit.value.w=0
    }
  }
  drones(w,t,cut,dt,active,fx){
    const game=this.stage.state,c=w.camera,n=cut?.scene.no
    this.parts=this.parts.filter(part=>{
      const {node,shadow,v,side,scale}=part
      const age=part.age+=dt
      const fade=clamp((1.61-age)*4)
      if(!fade||!active||!fx){node.removeFromParent();shadow.removeFromParent();return false}
      if(!part.rest){
        node.position.addScaledVector(v,dt)
        node.position.y-=dt*dt*4.905
        v.y-=dt*9.81
        node.rotateZ(dt*side*6);node.rotateX(3.8*dt)
        if(node.position.y<.11&&v.y<0){
          node.position.y=.11;v.y*=-.23;v.x*=.54;v.z*=.54
          if(v.y>.72)this.traces.emit(node.position,.46,true,9,false)
          else part.rest=true
        }
      }
      node.scale.copy(scale).multiplyScalar(fade)
      shadow.position.set(node.position.x,.018,node.position.z)
      const contact=fade*clamp(1.14-node.position.y*.81)
      shadow.scale.set(.69*contact,.43*contact,1)
      return true
    })
    const train=this.train
    this.sentinel(cut?.line.who==='Ícaro',t,cut?.level||0)
    train.visible=!!cut&&[0,1,3,4,5,10].includes(n)
    if(train.visible){
      this.passengers(t)
      const x=n>=4?(cut.t*2.3)%8.58:sin(cut.t*.4)*.52
      train.position.set(x,.18,-7.22)
      train.rotation.y=sin(.72*n)*.21
      train.getObjectByName('Cristal').material.color.set(n===3?0x242845:0xfff7ee)
    }
    this.eye.material.opacity=cut?.line.who==='Riel'?.36+.47*cut.level:.06
    this.panels.forEach(({root,glow},i)=>{
      const p=game?.panels[i]
      root.visible=!!(active&&game?.rules.link&&game.playing&&p&&!p.broken)
      if(!root.visible)return
      root.position.copy(screen(c,p.x,p.y,7.72))
      root.rotation.y=i?.19:-.19
      glow.material.opacity=.41+.22*sin(3*t+i)
    })
    this.fireballs.forEach((ball,i)=>{
      const a=game?.actors[i]
      const arc=this.chargeHoops[i]
      arc.visible=!!(active&&a?.life>0&&a.age>=0&&a.warn>.05&&game.phase==='open')
      if(arc.visible){
        arc.position.copy(w.units[i].root.position);arc.quaternion.copy(c.quaternion)
        arc.scale.setScalar(.55+.32*(1-a.warn))
        arc.material.color.set(a.warn>.68?0xff3818:0xffb649)
        arc.material.opacity=.45+.5*a.warn
        arc.geometry.setDrawRange(0,6*Math.ceil(72*a.warn))
      }
      ball.visible=!!(fx&&active&&a&&a.life>0&&a.warn>.68)
      if(!ball.visible)return
      const f=clamp((a.warn-.68)/.32)**2
      const from=w.units[i].root.position
      const to=screen(c,.5,.705,1.4)
      ball.position.copy(from).lerp(to,.09+.91*f)
      ball.material.opacity=.44+.55*f
      ball.scale.setScalar(.94-f*.61)
    })
    for(const ray of this.rays){
      const u=ray.age+=dt
      ray.body.visible=ray.tip.visible=fx&&active&&u<.21
      if(!ray.body.visible)continue
      ray.tip.position.copy(ray.a).lerp(ray.b,clamp(.18+u*10))
      const start=ray.a.clone().lerp(ray.b,clamp((u-.072)*7))
      join(ray.body,start,ray.tip.position)
      ray.tip.material.opacity=ray.body.material.opacity=1-u/.21
    }
  }
  ring(w,t,cut,active,fx){
    const n=cut?.scene.no
    const bell=this.bell
    bell.visible=!!cut?.corner&&n===17
    bell.position.set(.33,1.35,.82)
    bell.rotation.y=.15*t
    this.gym(w,cut,t,bell.visible,active||!!cut)
    this.stage.lowerStand?.project(w.camera)
    if(!cut?.award&&(!active||!fx||!this.stage.flash||w.inGym||!this.stage.state?.duel||this.stage.state.replayShot))
      this.flashesCrowd[0].visible=false
    const game=this.stage.state
    if(active&&game?.open>0&&game.state!=='count'&&!game.duel){
      const m=this.marker
      m.visible=true
      m.position.set(.05,1.67,.04)
      m.scale.setScalar(.69)
      m.material.color.set(0xffc553)
      m.material.opacity=.34*clamp(game.open/8)
      m.geometry.setDrawRange(0,6*Math.ceil(72*clamp(game.open/42)))
    }
  }
  render(w,playing,cut,quality,reduced,dt,pov){
    const {prefs,chapter}=this.stage
    const active=playing&&!cut
    dt=cut?.paused||!active&&!cut?0:dt
    this.clock+=dt
    const t=reduced?0:cut?cut.t:this.clock
    const enabled=quality>0&&prefs.cinematic
    const fx=enabled&&!reduced
    this.air.update(w,t,cut,chapter,enabled,reduced,quality)
    if(this.id==='pu'&&w.arena.cones){
      // The two-dimensional ambient treatment remains for the story.
      // Live fights use the actual emitters and their world-space motes.
      this.air.shafts(t,false,cut,chapter)
      this.air.dust(t,false)
    }
    this.marker.visible=false
    if(active&&fx)for(const e of this.pending)this.burst(w.camera,e,pov,quality)
    this.pending.length=0
    this.drops?.step(dt,active&&fx)
    this.traces.step(dt);this.traces.lines.visible=active&&fx
    this.pulse*=exp(-dt*2.7)
    this.flash*=exp(-dt*9)
    for(const b of this.flashes){
      const a=b.age+=dt
      b.group.visible=fx&&active&&a<.55
      if(!b.group.visible)continue
      const k=1-a/.55
      b.hoop.scale.setScalar(b.size*(1-k*k))
      b.hoop.material.opacity=k*k*.71
      b.glow.scale.setScalar(b.size*(1+a))
      b.glow.material.opacity=k*k*(this.id==="pu"?.43:.86)
      b.star.scale.set(b.size*k*2.1,b.size*k*.7,1)
      b.star.material.opacity=k**4*(this.id==="pu"?.48:1)
    }
    if(this.id==='pu'){
      this.ring(w,t,cut,active,fx)
      const spray=this.stage.spray?.sprayMesh
      const renderer=w.renderer
      const showReel=!reduced&&prefs.cinematic&&prefs.replayPunch!==false
      const waiting=!active&&!cut&&w.previewHero&&!w.previewLocker&&quality===2&&showReel
      if((waiting||spray&&active&&this.stage.state?.duel)&&!w.inGym&&renderer.compile){
        const jobs=this.linkQueue??=[]
        const pending=this.dropPrograms??=new Set()
        const link=(object,camera,context=object,target)=>{
          // Program keys depend on render target colour space and lights.
          // Link against the exact pass, then restore without a single draw.
          const saved=target&&renderer.getRenderTarget()
          try{
            if(target)renderer.setRenderTarget(target)
            for(const material of renderer.compile(object,camera,context)){
              const variants=renderer.properties.get(material).programs
              if(variants)for(const p of variants.values())pending.add(p)
            }
          }finally{if(target)renderer.setRenderTarget(saved)}
        }
        if(spray&&this.warmDrops!==spray){
          this.warmDrops=spray
          const batch=new T.Group(),flash=this.flashesCrowd[0]
          batch.traverse=visit=>{visit(spray);visit(flash)}
          jobs.push(()=>link(batch,w.camera,w.scene))
        }
        if(showReel){
          const press=this.stage.press?.points
          if(press&&this.warmPress!==press){
            this.warmPress=press
            jobs.push(()=>link(press,w.camera,w.scene))
          }
          if(quality===2){
            if(spray&&spray!==this.warmBeads){
              this.warmBeads=spray
              // In a close-up the beads are rendered over the resolved
              // image, independently of the arena's lights and haze.
              jobs.push(()=>link(spray,w.camera))
            }
            if(!this.warmFocus){
              this.warmFocus=true
              jobs.push(()=>this.lens.primeFocus(w,link))
            }
          }
          const scan=this.stage.fighters?.rival?.scan
          if(scan?.prime&&prefs.anatomy!==false&&this.warmScan!==scan){
            this.warmScan=scan
            jobs.push(()=>scan.prime(link))
          }
        }
        // Submit in small batches during the lead-in, then discover
        // uniforms for one completed program at a time without blocking.
        if(jobs.length)jobs.shift()()
        if(pending.size){
          const program=pending.values().next().value
          if(!program?.isReady||!renderer.extensions?.has('KHR_parallel_shader_compile'))pending.clear()
          else if(program.isReady()){
            pending.delete(program)
            program.getUniforms?.()
            program.getAttributes?.()
          }
        }
        // Some drivers finish building their vertex pipelines only on
        // the first draw. Exercise them on two offscreen pixels while
        // the boxer poses for the menu or waits for the opening bell.
        // Never run this preparation in live combat or over a cutaway.
        if(showReel&&quality===2&&!jobs.length&&!pending.size&&(waiting||this.stage.state?.state==='intro')){
          const focus=this.lens.pullFocus
          if(focus&&!focus.prepared&&this.lens.fb)focus(w,this.lens.u,true)
          else if(prefs.anatomy!==false&&this.warmScan?.warm&&this.warmScan!==this.litScan){
            this.litScan=this.warmScan
            this.warmScan.warm(renderer)
          }
        }
      }
    }
    if(this.id==='ve')this.drones(w,t,cut,dt,active,fx)
    if(this.id==='vu')this.birds(w,t,cut,dt,active,fx)
    const center=cut?{x:this.id==='vu'?.38:.5,y:.45}:this.focus
    this.lens.render(w,enabled,cut,t,fx&&this.stage.flash?this.flash:0,center,quality,this.stage.spray?.sprayMesh)
  }
}
