import * as T from 'three'
import {BoxingRays} from './puerto/rays.js'
import {impactSpray} from './impact-spray.js'
import {ringside} from './ringside.js'
import {clothSolver} from './puerto/cloth.js'
import {chalk} from './puerto/chalk.js'
import {gauntlets,poseHands} from './props.js'
import {Effects} from './effects.js'
import {ringWorld} from './vision/ring.mjs'
import {fighters} from './ring-poses.js'
import {createBag} from './bag-view.js'
import {createTrainingRoom} from './training-room.js'
import {HeavyBag} from './vision/heavy-bag.mjs'

const sin=Math.sin,cos=Math.cos
const paint=(color,metalness=.18,roughness=.42)=>new T.MeshStandardMaterial({color,metalness,roughness})
function mesh(root,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material)
  root.add(m)
  m.position.set(x,y,z)
  return m
}
function box(root,m,w,h,d,x,y,z){return mesh(root,new T.BoxGeometry(w,h,d),m,x,y,z)}
function key(scene){
  const ring=new T.Group(),metal=paint(0xffc467,.68,.26)
  scene.add(ring)
  mesh(ring,new T.TorusGeometry(.065,.012,10,38),metal)
  for(let i=0;i<14;i++){
    const link=mesh(ring,new T.TorusGeometry(.016,.0026,6,12),metal,0,.074+.028*i,0)
    link.rotation.y=i%2?1.23:0
    link.scale.y=1.25
  }
  box(ring,metal,.027,.158,.024,0,-.135,0)
  for(let i=0;i<3;i++)box(ring,metal,i===1?.032:.05,.014,.024,.019,-.146-i*.028,0)
  const tag=paint(0xbf331c,.25,.42)
  box(ring,tag,.088,.054,.011,0,.002,.008)
  for(let j=-2;j<=2;j++)box(ring,metal,.008,.013+.025*(1-Math.abs(j)*.45),.012,j*.014,0,.01)
  return ring
}
function corner(scene){
  const geo=new T.PlaneGeometry(.55,.83,10,16)
  const mat=paint(0xffca28,0,.88)
  mat.side=T.DoubleSide
  const cloth=mesh(scene,geo,mat,-1.32,1.24,-1.91)
  const p=geo.attributes.position
  const rgb=[]
  for(let i=0;i<p.count;i++){
    const hem=[2,14].includes(Math.floor(i/11))
    rgb.push(hem?.15:1,hem?.1:1,hem?.25:1)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  mat.vertexColors=true
  const step=clothSolver(geo)
  return (time,raised,dt,still)=>{
    cloth.visible=Boolean(raised)
    step(dt,raised,still)
    if(!raised)return
    cloth.rotation.z=.12+.26*sin(time*5.5)
    cloth.position.y=1.71+.16*sin(time*4.5)
  }
}
function plume(scene){
  const root=new T.Group()
  const keel=paint(0xfbdaad,.08,.46)
  mesh(root,new T.CylinderGeometry(.004,.011,.64,7),keel,0,-.042,0)
  const fibers=[paint(0x188cff),paint(0x55e5ff),paint(0x1745a8)]
  for(const side of [-1,1])for(let i=0;i<14;i++){
    const k=i/14
    const l=.16*sin(.35+k*2.66)*(side<0?1:.74)
    const bar=mesh(root,new T.SphereGeometry(1,9,5),fibers[i>10?1:side<0?2:0],side*l*.37,(k-.46)*.51,-.115*k*k)
    bar.scale.set(l*.6,.028,.012)
    bar.rotation.z=side*.62
  }
  root.visible=false;scene.add(root)
  return root
}
function riel(scene){
  const root=new T.Group(),shell=paint(0xe9ead9,.36,.27),black=paint(0x152339,.54,.38),red=paint(0xff4828,.32,.28)
  scene.add(root)
  const bulb=paint(0x61feff)
  bulb.emissive.set(0x41faff)
  const eye=mesh(root,new T.SphereGeometry(.23,32,16),black)
  eye.scale.set(1,.88,.9)
  mesh(root,new T.TorusGeometry(.173,.028,10,40),shell,0,0,.126)
  const pupil=mesh(root,new T.SphereGeometry(.076,24,14),bulb,0,0,.185)
  const wings=[]
  for (const sign of [-1,1]){
    const wing=new T.Group()
    root.add(wing);wing.position.set(sign*.23,0,0)
    box(wing,red,.21,.083,.153,sign*.1,.02,0)
    const housing=mesh(wing,new T.CylinderGeometry(.123,.096,.14,24),shell,sign*.22,.034,0)
    mesh(wing,new T.CylinderGeometry(.074,.059,.033,20),bulb,housing.position.x,-.05,0)
    box(wing,black,.037,.06,.09,housing.position.x,.027,.072)
    wings.push(wing)
  }
  box(root,shell,.206,.17,.105,0,-.209,.069)
  box(root,red,.124,.043,.02,0,-.206,.125)
  box(root,red,.042,.126,.021,0,-.206,.125)
  return {root,pupil,wings,bulb}
}

// Recycle physical fragments across hits. Integration uses simulation time so
// particles do not advance behind pause, dialogs or a hidden browser tab.
class Debris {
  constructor(scene,game){
    this.game=game
    const geo=game==='pu'?new T.IcosahedronGeometry(1):game==='vu'?new T.OctahedronGeometry(1):new T.BoxGeometry(1,1,1)
    this.pool=new T.InstancedMesh(geo,paint(0xffffff,.29,.33),64)
    this.pool.frustumCulled=false
    this.pool.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.pool.count=0;scene.add(this.pool)
    this.active=[]
    this.dummy=new T.Object3D()
  }
  sweat(hit){
    const p=new T.Vector3(...ringWorld(hit.point))
    const count=Math.floor((hit.high?18:7)*hit.force)
    for(let i=0;i<count;i++){
      const a=Math.random()*6.283,s=.39+Math.random()*1.16*hit.force
      this.active.push({p:p.clone(),v:new T.Vector3(.65*hit.side+s*cos(a),s*sin(a)+.69,.07-Math.random()*.9),
        g:7.2,life:.16+.32*Math.random(),bounce:0,color:new T.Color(0xbee3ff),r:.0021+.0032*Math.random(),a})
    }
    if(this.active.length>64)this.active.splice(0,this.active.length-64)
  }
  powder(hit){
    const pos=new T.Vector3(...ringWorld(hit.point))
    const k=hit.power/1.55
    for(let i=0;i<Math.floor(19*k);i++){
      const a=Math.random()*2*Math.PI,s=.14+Math.random()*.73*k
      this.active.push({p:pos.clone(),v:new T.Vector3(cos(a)*s,sin(a)*s+.31,.13+Math.random()*.46),
        g:.72,life:.14+Math.random()*.34,bounce:0,color:new T.Color(0xdfc8a8),
        r:.0018+Math.random()*.0026,a})
    }
    if(this.active.length>64)this.active.splice(0,this.active.length-64)
  }
  burst(pos,success,quality){
    const domestic=this.game==='pu', feather=this.game==='vu'
    const scale=domestic?.24:1
    for(let i=0;i<(quality===0?6:16);i++){
      const angle=i*2.3999, s=scale*(1+Math.random()*2.7)
      this.active.push({
        p:pos.clone(),v:new T.Vector3(cos(angle)*s,scale*1.85+sin(angle)*s,(Math.random()-.32)*s),
        g:scale*(feather?5.6:9.81),life:.55+Math.random()*.56,bounce:0,
        color:new T.Color(success?(i%3?0xffcc51:0xfff6df):i%3?0x42caff:0xff7932),
        r:scale*(.023+Math.random()*.049),a:angle
      })
    }
    if(this.active.length>64)this.active.splice(0,this.active.length-64)
  }
  update(dt){
    const m=this.pool,o=this.dummy
    if(!m.count&&!this.active.length)return
    let j=0
    for(const f of this.active){
      if((f.life-=dt)<=0)continue
      f.v.y-=f.g*dt
      if(this.game==='vu')f.v.x+=sin(f.a+f.life*13)*dt*4
      f.p.addScaledVector(f.v,dt)
      if(f.p.y<.024&&this.game!=='vu'&&f.v.y<0){
        f.p.y=.024;f.v.y*=-.46;f.v.x*=.74
        if(++f.bounce>2)continue
      }
      o.position.copy(f.p)
      o.rotation.set(f.a+f.life*7,f.life*8,f.a-f.life*4)
      let r=f.r*Math.min(1,f.life*5)
      o.scale.set(.62*r,this.game==='pu'?1.35*r:2.6*r,.55*r)
      o.updateMatrix()
      m.setMatrixAt(j,o.matrix);m.setColorAt(j,f.color)
      this.active[j++]=f
    }
    this.active.length=m.count=j
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
}
export class Stage {
  constructor(id,cam,prefs){
    this.id=id;this.cam=cam;this.prefs=prefs;this.bursts=[]
  }
  setup(w){
    const scene=w.scene
    if(this.scene===scene)return
    this.scene=scene
    if(!w.camera.parent)scene.add(w.camera)
    this.spark=new Debris(scene,this.id)
    this.fill=new T.PointLight(0xffcb8c,0,8,1.65)
    this.lamp=new T.PointLight(0xffca78,0,6,1.6)
    scene.add(this.fill,this.lamp)
    if(this.id==='pu'){this.rays=new BoxingRays(w.renderer);this.key=key(scene);this.towel=corner(scene);this.chalk=chalk(scene)}
    if(this.id==='ve')this.bot=riel(scene)
    if(this.id==='vu')this.feather=plume(scene)
    this.gloves=null
    this.fx=new Effects(w,this)
  }
  clear(){
    this.bursts=[]
    if(this.spark)this.spark.active.length=0
    this.last=0
    this.impact=0
    this.sweat=null;this.spray?.(null)
    this.fall=null
    this.fx?.clear()
  }
  hit(x,y,success,z,point=null){
    if(this.bursts.length<8)this.bursts.push({x,y,success,z,point})
    if(this.id==='vu')this.fall={x,y,t:0}
  }
  draw(w,gameplay,cut,reduced,quality){
    this.setup(w)
    const c=w.camera,v=this.cam.view,hands=this.cam.tracker?.hands
    const dt=Math.min(.06,(performance.now()-(this.last||performance.now()))*.001)
    this.last=performance.now()
    const time=reduced?0:cut?cut.t:this.last*.001
    const motion=reduced?0:1,depth=motion*this.prefs.depth
    const t=reduced?0:cut?.t||0,p=reduced?.5:cut?.progress||0,j=cut?.index||0,n=cut?.scene.no||0
    const ease=p*p*(3-2*p)
    const voice=cut?.level||0,beat=motion*sin(time*1.78)
    const first=this.id==='pu', wild=this.id==='vu'
    const ring=first&&this.state?.state==='fight'?this.state.ring:null
    const fighting=first&&!cut&&gameplay&&!(this.state?.duel&&this.state.state==='count')
    // El saco también crea un ring para guantes de teclado, sin seguimiento.
    const trackedView=!!(hands||ring&&(!this.state.bag||this.state.bag.camera))
    const pov=fighting&&(this.prefs.pov===2||this.prefs.pov===1&&trackedView)
    const shoulder=fighting&&this.prefs.pov===1&&!trackedView
    if(first)this.firstPerson=pov
    if(first){
      const bag=!cut&&(this.previewBag?(this.demoBag??=new HeavyBag()):this.state?.bag)
      w.inGym=!!bag
      const travel=!cut&&!bag&&this.state?.duel?.travel
      w.arena.root.position.set(travel?.x||0,0,travel?.z||0)
      this.rays.begin(w,quality,!!(bag||!cut&&this.state?.duel))
      if(this.boutLights&&(!this.state?.duel||cut)){
        for(const [l,p,color,intensity] of this.boutLights){
          l.position.copy(p);l.color.copy(color);l.intensity=intensity
        }
        this.boutLights=null
      }
      if(bag&&!this.trainingRoom)this.trainingRoom=createTrainingRoom(w,bag,this.rays)
      this.trainingRoom?.(bag,reduced,quality,dt,this.flash)
      w.contactShadows[0].visible=!bag||!pov&&!!this.state
      w.contactShadows[1].visible=!bag
      if(this.previewBag&&!reduced)this.demoBag.twist=.21*Math.sin(time*1.85)
      if(bag&&!this.bagView)this.bagView=createBag(w.scene,this.rays)
      this.bagView?.(bag,reduced)
      this.towel(motion*time,(this.breathing&&gameplay&&!cut)||(cut&&n===9&&j===1),dt,reduced)
      this.chalk(bag,quality>0&&!reduced)
      this.key.visible=!!cut&&[0,2,6,12,13,16,18].includes(n)&&j===0
      const actor=w.hero
      if(cut){
        c.clearViewOffset()
        const end=n===18,showHero=cut.line.who==='Vega'||end||this.key.visible||[4,9,10,14].includes(n)
        const star=showHero?actor:w.foe
        actor.root.visible=showHero
        w.foe.root.visible=!showHero
        actor.root.rotation.y=0
        star.root.scale.setScalar(1)
        star.root.position.set(0,0,0)
        star.root.rotation.y=.27*sin(n+2*j)+.068*beat
        star.acting={time:t*.86,action:end&&j===1?'win':'idle',side:1,t:.85,
          voice:cut.line.who==='Vega'?voice:0,fatigue:n>8?.31:.05}
        const dir=(n+j)%2?1:-1
        const close=this.key.visible
        this.key.position.set(-.33,1.78+.016*beat,.89)
        this.key.rotation.set(.24,.52*sin(t*1.7),.26*sin(2.3*t)-.15)
        c.fov=(close?32:37)+Math.max(0,1.2-c.aspect)*26
        c.position.set(close?-.22:dir*(.93-.65*p*motion),close?1.82:1.61+.35*p*motion,close?1.98:(j%2?2.22:3.55)-.51*p*motion)
        c.lookAt(close?-.19:0,close?1.74:1.64+.13*p*motion,close?.3:0)
        if([5,8,11,15,17].includes(n)&&j===0){
          c.position.set(.77-.44*ease,1.6+.23*ease,1.9+.78*ease)
          c.lookAt(.28,1.5+ease*.18,.61)
          star.root.position.x=-.29
        }else if(!close&&j===0&&[1,3,7,9,14].includes(n)){
          actor.root.visible=w.foe.root.visible=true
          const other=showHero?w.foe:actor
          other.root.scale.setScalar(1)
          other.root.position.set(-.74,0,-.26)
          other.root.rotation.y=1.2
          other.acting={time:t,action:'guard',side:-1,t:.61,fatigue:.22}
          star.root.position.set(.7,0,.15);star.root.rotation.y=-1.03
          c.position.set(-.8+.9*ease,1.34+.77*ease,3.28-.54*ease)
          c.lookAt(0,1.51,0)
        }else if(end){
          actor.root.visible=j===0
          actor.root.position.x=.46
          this.key.position.x=-.16
          if(j){
            c.position.set(.12,1.57,1.67-.71*ease)
            c.lookAt(0,1.56,-1.45)
          }
        }else if(j===1&&n%3===1){
          c.position.set(-.66-.56*ease,1.63+.43*ease,2.15)
          star.root.rotation.y=-.34
          c.lookAt(0,1.74,0)
        }
        c.updateProjectionMatrix()
      }else{
        actor.root.rotation.y=Math.PI
        w.foe.root.visible=!bag
        if(pov){
          actor.root.visible=false
          const player=this.player
          const phase=Math.min(1,player.t/Math.max(1,player.duration))
          const tracked=ring?.player.head
          const slip=motion*(!tracked&&player.action==='dodge'?sin(phase*Math.PI):0)
          const hit=motion*(player.action==='stun'?sin(phase*Math.PI)**2:0)
          const duck=player.side===0?slip:0
          const lean=player.side*(slip*.37+hit*.092)
          const down=player.action==='down'?T.MathUtils.smoothstep(player.t,1,40)*motion:0
          c.position.set(-.02+lean,1.81+.013*beat-.43*duck-1.29*down,1.68+.21*hit+.48*down)
          c.lookAt(.18*lean,1.69-.16*duck-.28*down,0)
          c.rotateZ(-.18*lean+.32*down)
          if(tracked){
            const [x,y,z]=ringWorld(tracked)
            const live=this.state.opts?.arm3d&&(!bag||bag.camera)
            c.position.set(x*motion+lean,1.91+(y-1.86)*motion,(live?1.618:1.815)+(z-1.46)*motion+.114*hit)
            c.lookAt(x*motion*.26,1.60+(y-1.86)*motion*.2,0)
            c.rotateZ(-.074*x*motion)
          }
          if(bag){
            c.position.z+=bag.camera ? .035 : .14
            c.lookAt(c.position.x*.22,1.43+(c.position.y-1.91)*.24,.09)
            if(bag.impact&&motion){
              const age=bag.frame-bag.impact.frame
              const kick=bag.impact.power*Math.exp(-age*.33)*sin(age*.72)
              c.position.z+=.015*kick
              c.rotateX(.008*kick);c.rotateZ(.004*kick*bag.impact.side)
            }
          }
          c.fov=(bag?72:tracked?66:61)+Math.max(0,1.18-c.aspect)*18
          c.updateProjectionMatrix()
        }
      }
    }else if(!wild){
      const {root,pupil,wings,bulb}=this.bot
      root.visible=!!cut
      if(cut){
        const far=j%2===0,red=cut.line.who==='Ícaro',dir=(n+j)%2?1:-1
        const sign=dir*(far?1:-1)
        root.visible=!red
        w.hand.root.visible=false
        const d=far?2.9-1.05*p*motion:1.42+.28*p*motion
        root.position.set(sign*(far?.6:.29)+.084*beat,2.54+.09*sin(t*2.7),-d)
        root.rotation.set(.056*beat,-sign*.22+sin(t*1.9)*.16,.091*cos(t*2))
        wings.forEach((a,k)=>a.rotation.z=(k?1:-1)*(.16+.09*sin(5*t)))
        bulb.emissive.set(red?0xff3525:0x38eaff)
        bulb.emissiveIntensity=1.3+voice*3
        pupil.position.x=.062*sin(t*2)
        pupil.scale.y=.95+.24*voice-.85*Math.pow(Math.max(0,cos(t*2.8)),50)
        c.position.set(-sign*(1-ease)*.47*motion,2.5+.16*ease,0)
        c.lookAt(0,2.46,-3)
        if(n===10&&j===2){
          root.position.set(-.65+.34*ease,2.26-.55*ease,-2.22-3.21*ease)
          root.rotation.y=Math.PI*ease
          c.position.set(-.36,2.07,-2.64*ease)
          c.lookAt(0,1.76,-6)
        }
        w.units.forEach(({root:r},i)=>{
          r.visible=n!==10&&i<=2&&r.userData.type<20
          r.position.set((i%2?sign:-sign)*(2.23+i*.85),3.43+sin(i+t)*.41,-5.92-i*.45)
          r.scale.setScalar(.52)
        })
      }
    }else{
      c.position.set(0,0,0)
      c.rotation.set(0,0,0)
      const f=this.feather
      f.visible=false
      if(gameplay&&!cut&&this.fall&&!reduced){
        const a=this.fall,dtFall=a.t+=dt
        if(dtFall<1.35){
          const s=dtFall/1.35,ease=s*s*(3-2*s)
          f.visible=true
          f.position.set((a.x*(1-ease)+.162*ease-.5)*2.42*c.aspect+.13*sin(9*s),(.5-a.y*(1-ease)-.89*ease)*2.42+.29*sin(3.14*s),-3)
          f.scale.setScalar(.39-.16*s)
          f.rotation.set(.35*sin(8*s),.64*sin(11*s),.8*sin(7*s))
        }
      }
      if(cut){
        const {w:a,h:b,dog,birds}=w,wide=j%2===0,final=n===40
        const f=Math.min(b,a*.92)
        const look=n===28&&j===1
        w.place(dog.root,a*(wide?.246:.31),b*(look?1.04:.945),4,f*(wide?.234:.296)*(1+.087*ease))
        dog.root.rotation.y=.52+.17*sin(t)
        dog.pose(t,final?'win':wide?'point':'idle',.64*sin(t))
        if(n===0||n===16||n===40){
          const feather=this.feather
          feather.visible=true
          feather.scale.setScalar(.59)
          feather.position.set((-.08+.113*sin(t*1.8))*c.aspect,.025+.23*cos(t*1.5),-2.45)
          feather.rotation.set(.23,.51*sin(t*1.5),.43+.7*sin(2*t))
        }
        birds.forEach((bird,i)=>{
          bird.root.visible=final||i<2
          const chick=n===28&&i===1
          const x=wide?a*(.82-p*.58+i*.11):a*(.68+.097*sin(t*.98+i))
          const hop=chick?.65-.31*ease-.05*Math.abs(sin(t*7)):.35+.12*i+.066*sin(t*2.6+i*3)
          w.place(bird.root,x,b*hop,7+i,f*(wide?.116:.167)*(i?.62:1))
          bird.root.rotation.set(.14*sin(t*1.46),-.41,-.087)
          bird.pose(t*.74+i,-1)
        })
      }
    }
    // Off-axis perspective. At the reticle plane projected targets remain fixed.
    const axis=ring?0:depth
    const ox=(v.x+.024*v.gx)*axis*(first?.36:.55),oy=(v.y+.018*v.gy)*axis*.32
    const oz=v.z*axis*(first?.35:.56)
    c.position.x+=ox;c.position.y+=oy;c.position.z-=oz
    if(!first||cut||gameplay){
      c.updateProjectionMatrix()
      const pm=c.projectionMatrix.elements
      const plane=first?(pov?1.65:3.5):wild?10:7.5
      pm[8]-=ox*pm[0]/plane;pm[9]-=oy*pm[5]/plane
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
      if(!first&&!wild&&!cut){
        for(const unit of w.units){
          const a=unit.root.position
          a.x+=ox*(1-(-a.z-oz)/plane)-a.x*oz/(-a.z)
          a.y+=oy*(1-(-a.z-oz)/plane)-(a.y-2.6)*oz/(-a.z)
        }
      }
    }
    const bout=first&&!cut&&this.state?.duel?this.state:null
    if(bout&&!this.boutLights){
      const design=[[-3.6,4.9,2.5,0xffeedf,2.78],[2.25,2.46,-3.3,0xb6dfff,3.25],[3.5,2.3,1.8,0xc7dbff,.26]]
      this.boutLights=w.scene.children.filter(l=>l.isDirectionalLight).map((l,i)=>{
        const original=[l,l.position.clone(),l.color.clone(),l.intensity]
        if(design[i]){
          const [x,y,z,t,k]=design[i]
          l.position.set(x,y,z);l.color.set(t);l.intensity=k
        }
        return original
      })
    }
    const training=first&&!cut&&this.state?.bag&&this.state.ring?.player&&!pov?this.state:null
    const showcase=first&&!bout&&!w.inGym?(!cut&&w.previewHero?'hero':'anchors'):null
    if((bout||training||showcase)&&!this.fighters)this.fighters=fighters(w.scene,this.rays)
    if(bout&&!this.lowerStand)this.lowerStand=ringside(w.scene)
    this.lowerStand?.(w,bout,reduced)
    const strike=bout?.duel.last
    const facial=strike?.high&&!strike.blocked&&!!strike.offset
    const elapsed=facial||strike?.weight?bout.frame-strike.frame:Infinity
    const phase=!reduced&&elapsed>=0&&elapsed<19?this.subframe||0:0
    const stance=this.fighters?.(w,bout||training,pov,phase,reduced,showcase)
    if(bout&&pov){
      c.position.z+=ring?(bout.opts.arm3d?-.089:.02):.207
      c.lookAt(c.position.x*.22,1.709+(c.position.y-1.81)*.29,.13)
      const blow=bout.duel.homeHit
      if(blow&&!reduced){
        const age=bout.frame-blow.frame,k=blow.force*(blow.blocked?.21:1)*Math.exp(-age*.188)*sin(age*.48)
        c.position.z+=.073*k;c.rotateZ(blow.side*k*.035);c.rotateX((blow.high?.038:-.027)*k)
      }
      c.fov=(ring?65:63)+Math.max(0,1.18-c.aspect)*27
      c.updateProjectionMatrix()
    }
    if(shoulder&&(bout||training)){
      // Mirar por encima del hombro. Mantener la cara y el pecho libres
      // de la silueta propia, incluso cuando se cierra la guardia.
      c.clearViewOffset()
      const line=bout?.duel.pose?.chest?.[0]||0
      c.position.set(-.96,2.04,2.56)
      c.lookAt(.16*line,training?1.34:1.52,.38)
      c.fov=50+Math.max(0,1.3-c.aspect)*39
      c.updateProjectionMatrix()
    }else if(bout&&!pov){
      c.clearViewOffset()
      const line=bout.duel.pose?.chest?.[0]||0
      const sway=bout.state==='fight'&&motion?Math.sin(bout.frame/150)*.055:0
      c.position.set(-2.47+sway,1.965,3.47)
      const falling=bout.player.action==="down"?bout.player:bout.enemy
      const follow=bout.state==="count"?T.MathUtils.smoothstep(falling.t,10,36)*
        (1-T.MathUtils.smoothstep(bout.rise,.65,1)):0
      c.lookAt(.15*line,1.235-.58*follow,.71)
      c.fov=40+Math.max(0,1.30-c.aspect)*37
      c.updateProjectionMatrix()
    }
    if(first)this.fx.lens.punch.set(0,0,0,0)
    const finish=bout?.state==='count'&&bout.down==='enemy'
    if(facial&&strike.cinema&&!reduced&&elapsed>=0&&elapsed<18&&(bout.state==='fight'||finish)){
      const age=elapsed+phase
      const push=strike.cinema*T.MathUtils.smoothstep(age,0,2.45)*(1-T.MathUtils.smoothstep(age,5.6,18))
      // Follow the animated face, not the now empty point of contact.
      // A narrower field of view keeps the glove and head on the same axis.
      const head=this.fighters.focusPoint.clone()
      const accent=push*(this.prefs.cinematic?(ring?.player ? .48 : 1):.17)
      const weight=Math.min(1,c.aspect*1.43)
      const lateral=strike.direction[0]
      head.x+=.027*lateral
      const start=c.quaternion.clone()
      c.lookAt(head)
      c.quaternion.slerp(start,1-.93*accent)
      c.rotateZ(.066*lateral*accent)
      const strength=T.MathUtils.smoothstep(strike.force,.84,1.24)
      c.fov*=1-(pov?.505+.111*strength:.628+.094*strength)*accent*weight
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
      head.project(c)
      this.fx.lens.punch.set(.5+.5*head.x,.5+.5*head.y,accent,c.aspect)
    }
    if(strike?.weight&&!reduced&&elapsed<14&&bout.state==='fight'){
      const age=elapsed+phase
      const kick=strike.weight*T.MathUtils.smoothstep(age,0,2)*(1-T.MathUtils.smoothstep(age,2,14))
      const k=kick*(this.prefs.cinematic?1:.22)*(ring?.player ? .44 : 1)
      c.rotateX(-k*(pov?.032:.015))
      c.rotateZ(k*strike.flank*.013)
      c.fov*=1-.034*k
      c.updateProjectionMatrix()
    }
    const show=gameplay&&!cut&&(pov||(!first&&hands&&this.prefs.gloves))
    if(this.id==='ve'&&show&&hands.some(h=>h.active))w.hand.root.visible=false
    if(show&&!this.gloves){
      this.gloves=gauntlets(c,this.id)
      if(first)for(const {root} of this.gloves)root.traverse(o=>this.rays.receive(o.material,['Cuero','Puno','Pulgar'].includes(o.name)))
    }
    poseHands(this.gloves,show,hands,pov,c,this.player,time,this.state,this.id,dt,pov?(stance||ring?.player)?.arms:null)
    if(first&&pov)this.rays.cameraHands(this.gloves)
    this.fill.color.set(w.inGym?0xffdfb5:first?0xffb674:wild?0xffdb86:0x48cdff)
    this.fill.position.set(first?-1.08:1.36,first?2.57:wild?1:3.85,first?1.26:wild?-2:-2)
    this.fill.intensity=quality===0?0:(first?1.48:wild?3.1:4.7)*(cut?1.34:1)+.18*beat
    if(!reduced&&gameplay&&!cut)for(const b of this.bursts){
      const pos=new T.Vector3((b.x-.5)*2,(.5-b.y)*2,-1)
      pos.x*=b.z/c.projectionMatrix.elements[0]
      pos.y*=b.z/c.projectionMatrix.elements[5]
      pos.z=-b.z;pos.applyQuaternion(c.quaternion).add(c.position)
      if(b.point)pos.set(...b.point)
      this.spark.burst(pos,b.success,quality)
      this.lamp.position.copy(pos)
      this.lamp.color.set(b.success?0xffcb43:0x69dbff)
      this.impact=this.flash?(first?1.3:7):0
    }
    if(bout)this.fill.intensity*=.29
    if(bout&&!this.spray)this.spray=impactSpray(w.scene)
    this.spray?.(facial&&!reduced?strike:null,elapsed+(this.subframe||0),quality)
    if(this.sweat&&bout&&!facial&&!reduced&&quality!==0)this.spark.sweat(this.sweat)
    this.sweat=null
    if(this.dust&&!reduced&&gameplay&&w.inGym&&quality!==0)this.spark.powder(this.dust)
    this.dust=null
    this.bursts.length=0
    this.impact=(this.impact||0)*Math.exp(-dt*13)
    this.lamp.intensity=this.impact
    this.spark.update(gameplay&&!cut?dt:0)
    this.fx.render(w,gameplay,cut,quality,reduced,dt,pov)
  }
}
