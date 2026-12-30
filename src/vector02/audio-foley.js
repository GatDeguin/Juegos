// El contacto excita el material. Cada modo tiene su tiempo de caída y
// vuelve a vibrar con los rebotes de la misma pieza. Tres tomas por material
// en memoria, independientes del azar del combate y de los demás buses.
const sat=x=>Math.min(1,Math.max(0,x))
const ease=x=>sat(x)**2*(3-2*sat(x))
const tau=2*Math.PI

// Duración, modos en Hz, decaimiento del primero, aspereza, ataques en ms.
const bodies={
  catch:[.087,[405,877,1368,3481,5371,7960],.009,.88,[0,3,16,19]],
  spring:[.141,[316,777,2032,4326,5931],.015,.72,[0,8,21,33,37,40]],
  guide:[.109,[241,514,1161,3198,5441],.008,.91,[0,7,19,26,32,44,49,52]],
  seat:[.126,[138,429,1033,2671,6084],.017,.74,[0,3,17,23]],
  bolt:[.183,[175,315,877,1990,4175,6187],.021,.68,[0,19,24,29]],
  buckle:[.145,[1231,2582,4729,8925],.021,.47,[0,24,34,53]],
  pad:[.122,[151,359,703,1189],.020,.76,[0,11,23]],
  grate:[.195,[241,608,731,1754,3081],.041,.66,[0,13,21]],
  paw:[.106,[451,913,2187,4381],.013,.76,[0,9,26]],
  tread:[.167,[117,276,846,1928,3610],.025,.72,[0,16,32]],
  grind:[.229,[144,585,1127,2387,5038],.026,.89,[0,18,33,43,55,66,77,94,112,124]],
  hinge:[.266,[94,274,616,1061,2410],.047,.69,[0,5,27,52,65]],
  timber:[.162,[204,492,807,2079],.026,.61,[0,6,18]],
  drop:[.161,[919,1544,3772,6911],.012,.88,[0,11,17,32,61,67,79,94,113]],
}
// Bandas de fricción en Hz, duración y tiempos del esfuerzo de cada roce.
const friction={
  nylon:[.194,637,1964,5238,.026,.051],
  cuff:[.105,285,1133,2750,.013,.034],
  grit:[.152,517,1925,4250,.003,.044],
  slide:[.314,258,890,3063,.051,.115],
  breath:[.321,522,1290,2383,.074,.103],
  gasp:[.312,739,1651,3200,.027,.071],
  hiss:[.246,860,3192,6510,.009,.058]
}
function noiseSource(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
function print(ctx,key,take){
  const hit=bodies[key],spec=hit||friction[key]
  const hz=Math.min(ctx.sampleRate,36000)
  const seed=key.charCodeAt(0)*211+key.charCodeAt(key.length-1)*141+take*617
  const random=noiseSource(seed),n=Math.round(hz*spec[0])
  const buffer=ctx.createBuffer(1,n,hz),pcm=buffer.getChannelData(0)
  if(hit){
    const [,modes,decay,rough,times]=hit
    const exc=new Float32Array(n)
    for(let j=0;j<times.length;j++){
      const start=Math.round(times[j]*hz*.001*(.88+random()*.23))
      const duration=Math.round(hz*(.003+(.002+random()*.012)*rough))
      const amp=j?(.31+.54*random())*(1-.56*j/times.length):1
      for(let k=0;k<duration&&start+k<n;k++){
        const envelope=(1-k/duration)**2
        const v=(2*random()-1)*envelope*amp
        exc[start+k]+=v*.071
        pcm[start+k]+=v*rough
      }
      exc[start]+=.36*amp
    }
    modes.forEach((freq,j)=>{
      const pitch=freq*(.88+random()*.24)
      const r=Math.exp(-(1+.53*j)/(hz*decay*.68))
      const pole=2*r*Math.cos(tau*pitch/hz),damp=r*r
      const strength=Math.sin(tau*pitch/hz)*(.40+random()*.34)/(1+.34*j)
      let p=0,q=0
      for(let i=0;i<n;i++){
        const y=pole*p-damp*q+strength*exc[i]
        pcm[i]+=y;q=p;p=y
      }
    })
    // El contacto seco no es ruido blanco. Restar agudos de la cara
    // opuesta y reforzar la masa de goma o acero que recibe la carga.
    const solid=key==='pad'||key==='tread'||key==='hinge'||key==='seat'
    let top=0,mass=0,low=0,grain=0,pressure=0
    for(let i=0;i<n;i++){
      const t=i/hz
      top+=.46*(pcm[i]-top)
      mass+=.058*(top-mass)
      low+=.014*(mass-low)
      grain+=.27*(2*random()-1-grain)
      pressure+=.052*(grain-pressure)
      const texture=grain*(solid?.23:.24)+pressure*(solid?1.75:.57)
      pcm[i]=.65*top+1.47*mass+1.93*low+texture*ease(t/.003)*Math.exp(-t/(spec[0]*.27))
    }
  }else{
    const [,low,mid,high,rise,release]=spec
    const voice=key==='breath'||key==='gasp'
    // La tela arrastra pequeñas fibras. Una exhalación tiene en cambio
    // un flujo continuo que modula tres bandas de aire, sin palabras.
    const l=1-Math.exp(-tau*low/hz),m=1-Math.exp(-tau*mid/hz),h=1-Math.exp(-tau*high/hz)
    let a=0,b=0,c=0,grain=0,slow=.5,roll=0
    for(let i=0;i<n;i++){
      const t=i/hz
      const x=random()*2-1
      slow+=(x-slow)*.008
      if(!voice&&random()<.007)grain=random()
      grain*=.989
      const flow=1+.44*slow+(voice?0:grain*3)
      a+=l*(x-a);b+=m*(x-b);c+=h*(x-c)
      roll+=(b-a+(c-b)*(.42+slow)-roll)*(voice?.14:.38)
      pcm[i]=roll*flow*ease(t/rise)*Math.exp(-Math.max(0,t-rise)/release)
    }
  }
  let peak=.001
  for(let i=0;i<n;i++){
    pcm[i]*=Math.min(1,(n-1-i)/(.009*hz),i/(.00013*hz))
    peak=Math.max(peak,Math.abs(pcm[i]))
  }
  for(let i=0;i<n;i++)pcm[i]/=peak
  return buffer
}

export function createFoley(ctx,{near,world,spatial}){
  const bank=new Map(),live=new Set(),random=noiseSource(0x5a7341)
  let tracks=new WeakMap(),mission,load=0,type=-1,breathAt=0,stepsAt=0
  const vary=()=>.944+random()*.111
  // Un emisor por racimo de contactos. Los aparatos cercanos conservan
  // la lateralidad del equipo. En escena, pan estéreo sólo como respaldo.
  function route(t,p,point,y=0,duration=.44){
    if(point&&Number.isFinite(point.x)&&Number.isFinite(point.z)){
      const input=spatial?.at({x:point.x,y,z:point.z},world,t,duration)
      if(input)return input
    }
    const channel=ctx.createStereoPanner()
    channel.pan.value=Math.min(1,Math.max(-1,p||0))
    channel.connect(point?world:near)
    return channel
  }
  function cue(out,key,t,level,rate=1){
    if(live.size>=36)return
    let takes=bank.get(key)
    if(!takes){takes={index:0,data:[]};bank.set(key,takes)}
    takes.index=(takes.index+1+(random()>.5?1:0))%3
    const src=ctx.createBufferSource(),amp=ctx.createGain()
    src.buffer=takes.data[takes.index]??=print(ctx,key,takes.index)
    src.playbackRate.value=rate*vary()
    amp.gain.value=level*vary()
    src.connect(amp).connect(out)
    src.onended=()=>live.delete(src)
    live.add(src);src.start(t)
  }
  function reset(){
    for(const s of live)s.stop()
    live.clear()
    tracks=new WeakMap();mission=undefined;type=-1;load=0;stepsAt=breathAt=0
  }
  function step(t,count,sector,routeId){
    const side=count%2?-.19:.19,foot=route(t,side)
    const m=sector.m,roof=m===6&&routeId===2,wet=m===0||m===6&&!roof
    const metal=roof||m===1||m===3||m===7||m===9||m===6&&sector.s===1
    cue(foot,metal?'grate':m===2?'pad':'grit',t+.012,.122,metal?.87:1)
    if(wet)cue(foot,'drop',t+.034,.112,.88)
    const pack=route(t,-side)
    cue(pack,'nylon',t+.041,.087,.94)
    if(count%2)cue(pack,'buckle',t+.068,.051,.76)
  }
  function play(name,t,p,w=0,e={}){
    const speed=w===2?.79:w===1?1.13:1
    switch(name){
      case 'shot':{
        const out=route(t,.24)
        cue(out,'catch',t+.005,.118,speed)
        cue(out,w===2?'bolt':'spring',t+(w===2?.082:w===1?.033:.041),w===1?.098:.164,speed)
        break
      }
      case 'switch':
      case 'cover':
      case 'uncover':{
        const down=name==='cover'
        cue(route(t,down?.24:-.21),'nylon',t,.132,down?.81:1.14)
        cue(route(t,down?-.11:.13),'buckle',t+(down?.074:.015),.074,.87)
        if(down){
          const material=({steel:'grate',alloy:'grate',glass:'pad',polymer:'pad',timber:'timber'})[e?.surface]||'grit'
          cue(route(t,-.17),material,t+.058,.1,e?.surface==='alloy'?1.38:.88)
        }
        break
      }
      case 'reload':
        cue(route(t,.13),w===2?'bolt':'seat',t,.175,speed)
        break
      case 'block':
        if(e?.shatter)cue(route(t,p),'grind',t+.046,.17,.78)
        break
      case 'hit':
      case 'kill':
        if(e?.detached)cue(route(t,p,e.u,.88),'grind',t+.009,.183,e.u?.kind==='guard'?.83:1.25)
        break
      case 'medevac':{
        const s=e?.step
        if(!s)break
        const out=route(t,p,e,e.y??.65)
        if(s==='hit')cue(out,'gasp',t+.04,.161,.81)
        if(s==='grip')cue(out,'buckle',t+.076,.128,.87)
        if(s==='drag')cue(out,'slide',t,.17,.92)
        if(s==='safe')cue(out,'pad',t,.169,.68)
        if(s==='return'||s==='relief')cue(out,'nylon',t,.128)
        break
      }
      case 'dispatch':
      case 'unlock':
      case 'crossing':
      case 'gate':{
        const out=route(t,p,e?.bay||e?.aux||e,1.13)
        if(name==='gate'&&!e?.aux){
          cue(out,e?.job==='case'||e?.job==='deliver'?'cuff':'catch',t,.094)
          if(e?.done)cue(out,'seat',t+.057,.118,.93)
        }else{
          cue(out,'hinge',t,.177,.83)
          cue(out,'hiss',t+.028,.094,.72)
        }
        break
      }
    }
  }
  // Marcas de la mano y la celda en relevo() de actor-alloy.js. No programar
  // el cierre de antemano: ocultarse se puede cancelar en cualquier momento.
  function reload(g,t){
    const w=g.weapon,now=g.reload||0
    if(type!==w){load=0;type=w}
    if(now>load){
      const speed=w===2?.77:w===1?1.14:1
      const cross=phase=>load<phase&&now>=phase
      if(cross(.153))cue(route(t,.14),'catch',t,.202,speed)
      if(cross(.266)){
        cue(route(t,-.21),'spring',t,.152,speed)
        cue(route(t,-.29),'cuff',t+.014,.105,.86)
      }
      if(cross(.423))cue(route(t,-.32),'nylon',t,.119,.92)
      if(cross(.553))cue(route(t,-.145),'guide',t,.183,speed)
      if(cross(.718))cue(route(t,-.48),'pad',t,.081,.92)
      if(cross(.754))cue(route(t,.083),'seat',t,.249,speed)
      if(w===2&&cross(.915))cue(route(t,.11),'bolt',t,.208,.8)
    }
    load=now
  }
  function update(g){
    const t=ctx.currentTime+.003
    if(g!==mission){
      tracks=new WeakMap();mission=g;load=0;type=-1;stepsAt=breathAt=0
    }
    reload(g,t)
    if(!g.camera||g.phase==='failed')return
    const c=g.camera
    let nearest,nearestD=Infinity
    function body(u,ally=false){
      if(!ally&&(!u.hp||u.inside||u.age<0))return
      if(!Number.isFinite(u.x)||!Number.isFinite(u.z))return
      const human=ally||u.friend,hound=u.kind==='hound'
      if(!human&&!hound&&u.kind!=='guard'&&!u.grounded)return
      let prev=tracks.get(u)
      if(!prev){
        prev={x:u.x,z:u.z,t:g.t,heard:-1,progress:human?0:((u.variant||0)*.39+.08)%1}
        tracks.set(u,prev)
      }
      const dx=u.x-c.x,dz=u.z-c.z,range=Math.hypot(dx,dz)
      const side=dx/Math.max(.03,range)
      const dt=g.t-prev.t,travel=Math.hypot(u.x-prev.x,u.z-prev.z)
      prev.t=g.t;prev.x=u.x;prev.z=u.z
      if(range>16||u.z>c.z+.9)return
      if(u.grounded){
        const down=u.kind==='drone'?u.y<=.19:u.collapse>=.88
        if(down&&!prev.landed){
          prev.landed=true
          const out=route(t,side,u,.16)
          cue(out,'hinge',t,.262,hound?1.11:.8)
          cue(out,'grind',t+.014,.158,.73)
        }
        return
      }
      if(u.panic&&!u.rescued){
        const panic=u.panic
        const scared=panic.shock>.48||panic.haze>.51
        if(scared&&!prev.flinch&&t>=breathAt){
          cue(route(t,side,u,1.54-.4*(u.duck||0)),'gasp',t,.157,.88+.28*(panic.seed||0))
          breathAt=t+.98
        }
        prev.flinch=scared
      }
      if(!(dt>0)||dt>.16||travel>.84||travel<dt*.16||u.disarmed||u.stun>0||u.jammed>g.t||
         (!human&&g.shutdown)||ally&&!u.ready)return
      // Los apoyos de los guardias y sabuesos alternan cada medio ciclo.
      // A mucha velocidad respetar la distancia pero mezclar sólo el más
      // próximo por ventana para que se entienda la dirección de avance.
      const speed=travel/dt
      const stride=human?.718:hound?.245+.18*ease(speed/3.8):.215+.295*ease((speed-.2)/3.5)
      prev.progress+=travel/stride
      if(prev.progress<1)return
      prev.progress%=1
      if(t<stepsAt||t-prev.heard<(hound?.102:.138)||range>=nearestD)return
      nearestD=range
      nearest={u,prev,side,human,hound,speed}
    }
    if(g.units)for(const u of g.units)body(u)
    if(g.allies)for(const u of g.allies)body(u,true)
    if(nearest){
      const {u,prev,side,human,hound,speed}=nearest
      const out=route(t,side,u,.08,.22),level=.065+.124*sat(speed/3.2)
      if(human){
        cue(out,'pad',t,level,1.14)
        cue(out,'grit',t+.017,level*.49)
      }else{
        cue(out,hound?'paw':'tread',t,level,hound?1.12:.925)
        cue(out,hound?'catch':'spring',t+.018,level*.56,hound?.88:.72)
      }
      stepsAt=t+.043;prev.heard=t
    }
  }
  return {play,step,update,reset}
}
