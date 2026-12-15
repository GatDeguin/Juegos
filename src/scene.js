import * as T from 'three'
import {glove,articulate} from './vision/glove.ts'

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
  return (time,raised)=>{
    cloth.visible=Boolean(raised)
    if(!raised)return
    cloth.rotation.z=.12+.26*sin(time*5.5)
    cloth.position.y=1.71+.16*sin(time*4.5)
    for(let i=0;i<p.count;i++){
      const row=Math.floor(i/11)/16,k=i%11/10
      p.setZ(i,row*.13*sin(row*6-time*8)+.021*sin(k*16+row*4))
      p.setX(i,(k-.5)*.55+row*row*.16*cos(time*6-row*2))
    }
    p.needsUpdate=true
    geo.computeVertexNormals()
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
function gauntlets(camera,id){
  const materials=[.62,.26,.43].map((r,i)=>new T.MeshStandardMaterial({vertexColors:true,metalness:i===1?.64:.1,roughness:r}))
  materials[0].color.set(id==='vu'?0x9feab1:0xc2d9ff)
  return [-1,1].map(side=>{
    const root=new T.Group()
    const bones=glove(root,materials)
    const sleeve=mesh(root,new T.CylinderGeometry(.075,.095,.41,12),paint(id==='vu'?0x254c41:0x172232),0,-.265,0)
    sleeve.scale.z=.86
    camera.add(root)
    return {root,bones,side}
  })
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
    if(this.id==='pu'){this.key=key(scene);this.towel=corner(scene)}
    if(this.id==='ve')this.bot=riel(scene)
    if(this.id==='vu')this.feather=plume(scene)
  }
  clear(){
    this.bursts=[]
    if(this.spark)this.spark.active.length=0
    this.last=0
    this.impact=0
    this.fall=null
  }
  hit(x,y,success,z){
    if(this.bursts.length<8)this.bursts.push({x,y,success,z})
    if(this.id==='vu')this.fall={x,y,t:0}
  }
  draw(w,gameplay,cut,reduced,quality){
    this.setup(w)
    const c=w.camera,v=this.cam.view,hands=this.cam.tracker?.hands
    const dt=Math.min(.06,(performance.now()-(this.last||performance.now()))*.001)
    this.last=performance.now()
    const time=cut?cut.t:this.last*.001
    const motion=reduced?0:1,depth=motion*this.prefs.depth
    const t=cut?.t||0,p=cut?.progress||0,j=cut?.index||0,n=cut?.scene.no||0
    const voice=cut?.level||0,beat=motion*sin(time*1.78)
    const first=this.id==='pu', wild=this.id==='vu'
    const pov=first&&!cut&&gameplay&&(this.prefs.pov===2||this.prefs.pov===1&&!!hands)
    if(first){
      this.towel(motion*time,(this.breathing&&gameplay&&!cut)||(cut&&n===9&&j===1))
      this.key.visible=!!cut&&(n===0||n===6||n===12||n===18)&&j===0
      const actor=w.hero
      actor.leather.roughness=.245;w.foe.leather.roughness=.26
      if(cut){
        c.clearViewOffset()
        const end=n===18,showHero=cut.line.who==='Vega'||end
        const star=showHero?actor:w.foe
        actor.root.visible=showHero
        w.foe.root.visible=!showHero
        actor.root.rotation.y=0
        star.root.scale.setScalar(1)
        star.root.position.set(0,0,0)
        star.root.rotation.y=.27*sin(n+2*j)+.068*beat
        star.pose({time:t*.86,action:end&&j===1?'win':'idle',side:1,t:.85,low:false,special:false,fatigue:n>8?.31:.05})
        star.skull.rotation.y+=.12*sin(t*1.1)
        if(cut.line.who==='Vega'){
          star.face.mouth.scale.y+=voice*1.8
          star.skull.rotation.x+=voice*.05
        }
        const dir=(n+j)%2?1:-1
        const close=this.key.visible
        this.key.position.set(-.33,1.78+.016*beat,.89)
        this.key.rotation.set(.24,.52*sin(t*1.7),.26*sin(2.3*t)-.15)
        c.fov=(close?32:37)+Math.max(0,1.2-c.aspect)*26
        c.position.set(close?-.22:dir*(.93-.65*p*motion),close?1.82:1.61+.35*p*motion,close?1.98:(j%2?2.22:3.55)-.51*p*motion)
        c.lookAt(close?-.19:0,close?1.74:1.64+.13*p*motion,close?.3:0)
        c.updateProjectionMatrix()
      }else{
        actor.root.rotation.y=Math.PI
        w.foe.root.visible=true
        if(pov){
          actor.root.visible=false
          c.position.set(-.02,1.81,1.68)
          c.lookAt(0,1.69,0)
          c.fov=61+Math.max(0,1.18-c.aspect)*18
          c.updateProjectionMatrix()
        }
      }
    }else if(!wild){
      const {root,pupil,wings,bulb}=this.bot
      root.visible=!!cut
      if(cut){
        const far=j%2===0,red=cut.line.who==='Ícaro',dir=(n+j)%2?1:-1
        const sign=dir*(far?1:-1)
        w.hand.root.visible=false
        const d=far?2.9-1.05*p*motion:1.42+.28*p*motion
        root.position.set(sign*(far?.6:.29)+.084*beat,2.54+.09*sin(t*2.7),-d)
        root.rotation.set(.056*beat,-sign*.22+sin(t*1.9)*.16,.091*cos(t*2))
        wings.forEach((a,k)=>a.rotation.z=(k?1:-1)*(.16+.09*sin(5*t)))
        bulb.emissive.set(red?0xff3525:0x38eaff)
        bulb.emissiveIntensity=1.3+voice*3
        pupil.position.x=.062*sin(t*2)
        pupil.scale.y=.95+.24*voice-.85*Math.pow(Math.max(0,cos(t*2.8)),50)
        c.position.set(-sign*(1-p)*.47*motion,2.5+.16*p,0)
        c.lookAt(0,2.46,-3)
        w.units.forEach(({root:r},i)=>{
          r.visible=true
          r.position.set((i%2?1:-1)*(1.88+i*.85),2.1+sin(i+t)*.5,-6-i*.81)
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
        w.place(dog.root,a*(wide?.246:.31),b*.945,4,f*(wide?.234:.321))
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
          const frac=(p*.77+i*.25)%1
          const x=wide?a*(.95-frac*.68):a*(.69+.097*sin(t*.98+i))
          w.place(bird.root,x,b*(.36+.14*i+.073*sin(t*2.6+i*3)),7+i,f*(wide?.124:.19)*(i?.62:1))
          bird.root.rotation.set(.14*sin(t*1.46),-.41,-.087)
          bird.pose(t*.74+i,-1)
        })
      }
    }
    // Off-axis perspective. At the reticle plane projected targets remain fixed.
    const ox=(v.x+.024*v.gx)*depth*(first?.36:.55),oy=(v.y+.018*v.gy)*depth*.32
    const oz=v.z*depth*(first?.35:.56)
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
    const show=gameplay&&!cut&&(pov||(!first&&hands&&this.prefs.gloves))
    if(this.id==='ve'&&show&&hands.some(h=>h.active))w.hand.root.visible=false
    if(show&&!this.gloves)this.gloves=gauntlets(c,this.id)
    this.gloves?.forEach(({root,side,bones},i)=>{
      const h=hands?.[i]
      root.visible=!!show&&(pov||!!h?.active)
      if(!root.visible)return
      const a=h?.active?h:{x:side*.53,y:0,tilt:0,roll:0,depth:0,curl:[.8,.86,.9,.92,.96]}
      const scale=pov?.88:.58
      const player=this.player
      const punch=pov&&player&&player.side===side&&['hit','recover'].includes(player.action)?player.action==='hit'?1:1-player.t/player.duration:0
      const guard=pov&&player?.action==='guard'
      root.position.set((side*(guard?.107:.24)+a.x*.092)*(1-.36*punch)*Math.min(1,c.aspect),
        (pov?guard?-.132:-.278:-.303)+a.y*(pov?.133:.057)+punch*(player?.high?.24:.072),-.62-a.depth*.11-.56*punch)
      if(wild)root.position.x=(side*.126+a.x*.044)*Math.min(1,c.aspect)
      root.scale.set(side*scale,scale,scale)
      root.rotation.set(-.43-.77*punch,-.27*side+.43*(a.roll||0),.28*side+.29*a.tilt)
      articulate(bones,a,pov?.92:0,.066,sin(time*3.1)*.018)
    })
    this.fill.color.set(first?0xffb674:wild?0xffdb86:0x48cdff)
    this.fill.position.set(first?-1.08:1.36,first?2.57:wild?1:3.85,first?1.26:wild?-2:-2)
    this.fill.intensity=quality===0?0:(first?1.48:wild?3.1:4.7)*(cut?1.34:1)+.18*beat
    if(!reduced&&gameplay&&!cut)for(const b of this.bursts){
      const pos=new T.Vector3((b.x-.5)*2,(.5-b.y)*2,-1)
      pos.x*=b.z/c.projectionMatrix.elements[0]
      pos.y*=b.z/c.projectionMatrix.elements[5]
      pos.z=-b.z;pos.applyQuaternion(c.quaternion).add(c.position)
      this.spark.burst(pos,b.success,quality)
      this.lamp.position.copy(pos)
      this.lamp.color.set(b.success?0xffcb43:0x69dbff)
      this.impact=first?1.3:7
    }
    this.bursts.length=0
    this.impact=(this.impact||0)*Math.exp(-dt*13)
    this.lamp.intensity=this.impact
    this.spark.update(gameplay&&!cut?dt:0)
  }
}
