import {barrierHit} from './cover.js'
import {sightline} from './breakables.js'

const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)
const life={throw:.33,blast:1.46,kill:.42,shatter:.72,break:.75,hit:.34,block:.38,squad:.24,
  intercept:.36,snap:.31,medkit:.64,medevac:.68,debris:.27,deploy:.78,ricochet:.33}

// El punto del contacto viene del esqueleto local de cada unidad, salvo la
// munición en vuelo, los paneles y los accesorios que ya usan metros de mundo.
function origin(g,name,e){
  if(!e||!life[name])return null
  if(name==='squad'){
    const a=g.allies?.[e.slot??(e.side>0?1:0)]
    return a&&{x:a.x,y:1.19-.12*(g.cover||0),z:a.z}
  }
  if(name==='intercept'||name==='deploy'){
    if(valid(e.at))return e.at
    if(g.flight&&e.duration>0)return g.flight(e)
    return null
  }
  if(name==='debris')return {x:e.x,y:.045,z:e.z}
  if(valid(e.at))return e.at
  if(valid(e.from)){
    if(name==='blast'&&e.from.height){
      const u=e.from
      return {x:u.x,y:u.y+Math.max(0,u.kind==='drone'?0:u.height*.56-(u.drop||0)),z:u.z}
    }
    return e.from
  }
  if(valid(e.aux))return e.aux
  if(e.b){
    const b=e.b
    return {x:b.x+(b.hitX??0),y:(b.base??0)+(b.hitY??b.height*.5),z:b.z+(b.hitZ??.14)}
  }
  if(e.u){
    const u=e.u,p=e.impact
    if(!valid(p))return {x:u.x,y:u.y+(u.weak||0)-(u.drop||0),z:u.z}
    const yaw=Math.atan2(g.camera.x-u.x,g.camera.z-u.z)
    const c=u.hitRig?.cos??Math.cos(yaw),s=u.hitRig?.sin??Math.sin(yaw)
    return {x:u.x+c*p.x+s*p.z,y:u.y+p.y,z:u.z+c*p.z-s*p.x}
  }
  return e
}

// Transformar cada fuente por la inversa de la cámara YXZ de View. Mantener
// el listener de Web Audio en el origen evita girar el HUD o la banda sonora.
function listener(g){
  const t=clamp((g.transition||0)/.68)
  const fall=g.fallSide&&!g.reduced?t*t*(3-2*t):0
  const pitch=(g.tilt||0)-.117*fall,yaw=g.turn||0,roll=.112*fall*(g.fallSide||0)
  const {x,y,z}=g.camera
  return {x,y:y-.34*fall,z,cy:Math.cos(yaw),sy:Math.sin(yaw),cx:Math.cos(pitch),
    sx:Math.sin(pitch),cz:Math.cos(roll),sz:Math.sin(roll)}
}

// El parapeto bloquea hasta el último panel. La rotura abre la misma línea
// que los disparos. Un golpe en el propio canto conserva su ataque directo.
function locate(g,c,p){
  const x=p.x-c.x,y=p.y-c.y,z=p.z-c.z
  const d=Math.max(.03,Math.hypot(x,y,z))
  const r=c.cy*x-c.sy*z,b=c.sy*x+c.cy*z,h=c.cx*y+c.sx*b
  let surface
  for(const wall of g.boxes||[]){
    if(barrierHit(wall,c.x,c.y,c.z,x,y,z)<1-.21/d){surface=wall.surface||'steel';break}
  }
  if(!surface&&g.fixtures?.length&&g.project){
    const hit=sightline(g,null,c,p)
    if(hit&&hit.t<1-.1/d)surface=hit.fixture.surface
  }
  const shade=!surface?0:surface==='glass'?.32:surface==='timber'||surface==='polymer'?.59:.88
  const confined=[2,3,7,8,9].includes(g.sector?.m)
  return {x:c.cz*r+c.sz*h,y:c.cz*h-c.sz*r,z:c.cx*b-c.sx*y,d,shade,
    gain:(1-.52*shade)/Math.pow(1+Math.max(0,d-3)*(confined?.041:.054),.76),
    cutoff:17600/(1+Math.max(0,d-2)*.055+Math.max(0,d-12)*.042+shade*8.1)}
}

function set(param,value,t,smooth=false){
  if(smooth)param.setTargetAtTime(value,t,.031)
  else param.setValueAtTime(value,t)
}
function channel(ctx,binaural){
  const low=ctx.createBiquadFilter(),level=ctx.createGain()
  low.channelCountMode='explicit';low.channelCount=1
  low.type='lowpass';low.Q.value=-2.5
  let pan
  if(binaural){
    try{
      const p=ctx.createPanner()
      if(p.positionX){
        p.panningModel='HRTF'
        // La atenuación por sala se calcula una sola vez en locate().
        p.rolloffFactor=0
        pan=p
      }
    }catch{/* El modo de baja carga sigue usando la distancia en 3D. */}
  }
  pan??=ctx.createStereoPanner()
  low.connect(pan).connect(level)
  return {
    low,level,until:-1,
    move(a,t,smooth=false){
      if(pan.positionX){
        set(pan.positionX,a.x,t,smooth);set(pan.positionY,a.y,t,smooth)
        set(pan.positionZ,a.d===.03?-.03:a.z,t,smooth)
      }else{
        set(pan.pan,clamp(1.37*a.x/a.d,-.97,.97),t,smooth)
      }
      const behind=!pan.positionX&&a.z>0
      set(low.frequency,Math.min(.46*ctx.sampleRate,a.cutoff/(behind?1.98:1)),t,smooth)
      set(level.gain,a.gain*(behind?.78:1),t,smooth)
    },
    free(){
      this.input?.disconnect()
      this.input=null;this.point=null;this.until=-1
      level.disconnect()
    },
    dispose(){this.free();low.disconnect();pan.disconnect()}
  }
}

// La modulación del motor sí es continua. Los golpes de apoyo, el cierre
// de un arma o una articulación desgarrada se resuelven en el foley puntual.
const engines={
  drone:[102,3.8,.045],boss:[44,3.5,.061],hound:[76,1.8,.036],guard:[119,1,.024]
}
function engineLoop(ctx,kind){
  const aerial=kind==='drone',heavy=kind==='boss',base=engines[kind][0]
  const n=Math.round(ctx.sampleRate*1.36),loop=ctx.createBuffer(1,n,ctx.sampleRate)
  const pcm=loop.getChannelData(0)
  let seed=base,wind=0,bearing=0
  const axle=Math.round(base*n/ctx.sampleRate),w=2*Math.PI/n
  const teeth=aerial?2:heavy?6:kind==='hound'?8:11
  // Dos rotores a velocidades apenas distintas y un engranaje bajo carga.
  // Los parciales completan un número entero de vueltas en el bucle.
  for(let i=0;i<n;i++){
    const t=i*w,r=t*axle,load=Math.sin(5*t)+.36*Math.sin(13*t)
    const pulse=Math.sin(2*r+.28*load)+.58*Math.sin(2*r+5*t)
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const air=seed/2147483648-1
    wind+=.15*(air-wind)
    bearing+=.049*(wind-bearing)
    const spin=Math.sin(teeth*r+.34*load+.24*pulse)
    const fade=clamp(Math.min(i,n-1-i)/124)
    const texture=(wind-bearing)*(.66+.21*pulse)+(aerial?.76:.44)*bearing
    pcm[i]=(.17+.025*load)*Math.sin(r)+.12*pulse+.071*spin+fade*texture
  }
  return loop
}

export function soundField(ctx,combat){
  const transient=[],motors=[],samples={}
  let world,ear,paused=false,disposed=false,next=0
  const hrtf=!ctx.startRendering&&!!ctx.createPanner
  // Cuatro puntos binaurales prioritarios y tres motores. En ráfagas
  // simultáneas hasta doce colas adicionales conservan paneo y sombra.
  function at(point,out=combat,t=ctx.currentTime,duration=.4,priority=false){
    if(disposed||paused||!ear||!valid(point)||!out||!Number.isFinite(t+duration))return null
    const pos=locate(world,ear,point)
    const now=ctx.currentTime
    // Reservar el primer par para acontecimientos del combate. Una carrera
    // de varios civiles no debe consumir por sí sola las cuatro HRTF.
    let ch
    for(let i=hrtf&&!priority?2:0;i<16;i++){
      if(transient[i]?.until>now)continue
      ch=transient[i]??=channel(ctx,hrtf&&i<4)
      break
    }
    if(!ch)return null
    ch.free()
    ch.point={x:point.x,y:point.y,z:point.z}
    ch.move(pos,now)
    ch.level.connect(out)
    const input=ch.input=ctx.createGain()
    // Una cola tardía nunca se desplaza al próximo emisor que herede
    // el canal, aunque se haya programado desde el mismo fotograma.
    const end=Math.max(now,t)+Math.max(.07,duration)
    ch.until=end+.02
    input.gain.setValueAtTime(1,end-.035)
    input.gain.linearRampToValueAtTime(0,end)
    input.connect(ch.low)
    return input
  }
  function event(name,e,out,t){
    if(!ear||!world)return null
    return at(origin(world,name,e),out,t,life[name],true)
  }
  function stop(m,t){
    if(!m.unit)return
    m.v.gain.setTargetAtTime(0,t,.018)
    m.source.stop(t+.085)
    m.unit=m.v=m.source=null
    m.until=t+.09
  }
  function follow(m,u,pos,t){
    const fresh=!m.unit,kind=u.kind
    const speed=fresh?0:clamp((m.last-pos.d)/Math.max(.012,t-m.at),-13,13)
    m.last=pos.d;m.at=t
    m.ch.move(pos,t,!fresh)
    if(fresh){
      m.unit=u
      const s=m.source=ctx.createBufferSource(),v=m.v=ctx.createGain()
      s.buffer=samples[kind]??=engineLoop(ctx,kind)
      s.loop=true
      v.gain.value=0
      s.connect(v).connect(m.ch.low)
      s.start(t,((u.id||0)*.327)%s.buffer.duration)
    }
    const rotor=Math.max(u.damage?.rotorL||0,u.damage?.rotorR||0)
    const load=clamp(.31*(u.warn||0)+.77*(u.run||0)+.25*(u.charge||0))
    const torque=1+.2*load-.2*rotor-.12*(u.damage?.core||0)
    const doppler=343/(343-speed)
    const rate=(.96+.024*((u.id||0)%5))*torque*doppler
    set(m.source.playbackRate,rate,t,!fresh)
    const gain=engines[kind][2]*(.83+.43*load)*(u.inside?.26:1)*(1-.24*rotor)
    m.v.gain.setTargetAtTime(gain,t,.045)
  }
  function update(g){
    if(disposed)return
    const t=ctx.currentTime
    if(g!==world){
      for(const m of motors)stop(m,t)
      // La cola del sector anterior debe terminar en su última posición.
      for(const ch of transient)if(ch)ch.point=null
      next=0
    }
    world=g;ear=valid(g?.camera)?listener(g):null
    if(!ear||paused||g.phase!=='fight'||g.shutdown)for(const m of motors)stop(m,t)
    if(!ear||paused||t<next)return
    next=t+.04
    // Mantener en el mundo incluso una explosión que empezó antes de girar
    // el visor. No desplazar su origen cuando el chasis cae a la vez.
    for(const ch of transient){
      if(!ch)continue
      if(ch.until<=t&&ch.input)ch.free()
      if(ch.point)ch.move(locate(g,ear,ch.point),t,true)
    }
    if(g.phase!=='fight'||g.shutdown)return
    const near=[]
    for(const u of g.units||[]){
      if(!u.hp||u.friend||u.disarmed||u.age<0||u.stun>0||u.jammed>g.t||!engines[u.kind]||!valid(u))continue
      if(u.inside&&!(u.bay?.open>.1))continue
      if(u.kind==='guard'&&!(u.run>.17||u.warn>.1||u.draw>.1))continue
      const pos=locate(g,ear,{x:u.x,y:u.y+(u.weak||0)*.8-(u.drop||0),z:u.z})
      const active=motors.some(m=>m.unit===u)
      const priority=engines[u.kind][1]*pos.gain*(active?1.31:1)*(1+.46*(u.warn||0))/(2+pos.d)
      near.push({u,pos,priority})
    }
    near.sort((a,b)=>b.priority-a.priority)
    if(near.length>3)near.length=3
    for(const m of motors)if(m.unit&&!near.some(n=>n.u===m.unit))stop(m,t)
    for(const {u,pos} of near){
      let m=motors.find(m=>m.unit===u)||motors.find(m=>!m.unit&&m.until<=t)
      if(!m&&motors.length<3){
        m={ch:channel(ctx,hrtf)}
        m.ch.level.connect(combat)
        motors.push(m)
      }
      if(m)follow(m,u,pos,t)
    }
  }
  function pause(on){
    if(paused===!!on)return
    paused=!!on;next=0
    if(on){
      for(const m of motors)stop(m,ctx.currentTime)
      for(const ch of transient)ch?.free()
    }
  }
  function dispose(){
    disposed=true;pause(true)
    for(const m of motors)m.ch.dispose()
    for(const c of transient)c?.dispose()
    motors.length=transient.length=0
    ear=world=null
  }
  return {event,at,update,pause,dispose}
}
