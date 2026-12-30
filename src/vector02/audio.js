import {director} from './audio-director.js'
import {consoleSound} from './audio-console.js'
import {atmosphere} from './audio-atmosphere.js'
import {createFoley} from './audio-foley.js'
import {soundField} from './audio-space.js'
import {recordings} from './audio-recordings.js'
import {masterChain} from './audio-master.js'
import {scoreBar,bpm} from './audio-score.js'

const limit=(v,min=0,max=1)=>Number.isFinite(v)?Math.min(max,Math.max(min,v)):min
// Frecuencia del motor, turbulencia, siseo, nivel del lecho y primeras
// reflexiones. La continuidad del tren se conserva entre los cuatro andenes.
const rooms=[
  [93,764,4250,.89,.79],[111,848,3490,1.07,.55],[124,476,1120,.91,1.17],
  [113,331,1670,.72,1.24],[72,609,2101,.74,.48],[82,470,1130,.51,.92],
  [89,970,2650,.82,.47],[132,733,2280,.61,1.16],[114,545,1290,.58,1.02],
  [71,422,1740,.91,1.28],[63,710,1840,.2,.6]
]
// Recorrido extra en metros de las reflexiones laterales y de fondo.
// El primer par vuelve rápido en los coches. En exterior domina una
// fachada distante. Los últimos valores son absorción y envío difuso.
const paths=[
  [5,12,36,61,.85,.19],[11,24,45,79,.64,.09],[2.2,3.8,11,21,.73,.135],
  [2.7,4.9,13,23,1.22,.21],[12,29,49,82,.75,.102],[3,6,14,27,.71,.14],
  [14,27,55,92,.63,.085],[5,9,17,32,1.06,.23],[4,7,15,25,.77,.16],
  [8,14,29,47,.92,.29],[6,13,30,49,.84,.178]
]
// Cuerpo, velocidad de reproducción, banda de roce y restos al romperse.
// El contacto con el vidrio entero no debe disparar el tintineo de esquirlas.
const barriers={
  steel:   ['plate',.79,3750,'chip'],
  alloy:   ['plate',1.37,5420,'servo'],
  polymer: ['polymer',1,1420,'panel'],
  concrete:['concrete',1,2890,'stone'],
  timber:  ['timber',1,2090,'timber'],
  glass:   ['pane',1,6420,'glass']
}
// Una muestra por proyectil real. En la triple, el cierre rápido de
// la corredera deja espacio para la siguiente bala de la misma V-9.
// Cuerpo, régimen, nivel, corte de aire y tono del actuador del guardia.
const guardArms=[
  ['v9',.94,.46,5510,408],
  ['v9',1.29,.401,7350,1530],
  ['fulgor',1.17,.395,9970,2460],
  ['trueno',.91,.383,4180,166]
]
// Motor bajo carga, banda del carril, tope y purga neumática. El
// pestillo y el movimiento comparten herrajes a ambos lados del corte.
const leaves={
  tram:[115,1780,'panel',.114],viaduct:[91,1630,'plate',.073],
  couple:[79,1360,'plate',.123],platform:[128,2050,'panel',.088],
  precinct:[163,950,'polymer',0],lift:[99,1110,'panel',.047],
  dock:[76,1210,'plate',.081],skywalk:[141,1770,'polymer',.038],
  pier:[86,1450,'plate',.055],core:[64,680,'plate',.109],
  vault:[71,860,'plate',.122],coach:[137,1570,'panel',.104],
  arcade:[155,1250,'polymer',.024],lab:[176,1510,'polymer',.067],
  police:[148,1080,'panel',0],station:[117,1890,'panel',.071]
}
function glide(param,to,at,duration=.035){
  const from=param.value
  param.cancelScheduledValues(at)
  param.setValueAtTime(from,at)
  param.linearRampToValueAtTime(to,at+duration)
}

// Banco mono generado una vez por contexto. Separar el frente de presión,
// la resonancia de la recámara y la turbulencia evita afinar ruido blanco
// como si fuera una nota. El decaimiento está expresado en segundos.
function ordnance(ctx,random){
  const rate=ctx.sampleRate,bank={}
  for(const [name,hz,decay,crack,body] of [
    ['v9',123,.034,.010,1],['fulgor',167,.022,.014,.71],
    ['trueno',76,.076,.026,1.26],['squad',141,.026,.009,.87],
    ['bot',217,.041,.006,.74],['blast',53,.207,.043,1.28]
  ]){
    const buffer=bank[name]=ctx.createBuffer(1,Math.ceil(rate*decay*7),rate)
    const data=buffer.getChannelData(0),rad=2*Math.PI/rate
    const fade=t=>Math.exp(-1/(rate*t))
    const snap=fade(crack),roll=fade(decay),drop=fade(decay*.14)
    const lo=1-fade(1/(6.28*hz*1.9)),mid=1-fade(1/(6.28*hz*7))
    let bass=0,smoke=0,prev=0,phase=0,high=1,low=1,sweep=1
    for(let i=0;i<data.length;i++){
      const white=random()*2-1
      smoke+=mid*(white-smoke)
      bass+=lo*(smoke-bass)
      phase+=hz*rad*(.77+1.84*sweep+.32*low)
      const front=(white-prev)*.23+.36*(white-smoke)
      const gas=(smoke-bass)*.88+bass*2.4
      const shock=.45*Math.sin(phase)+.13*Math.sin(phase*2.67)*low
      data[i]=Math.min(1,i/(rate*.00042))*(front*high+(shock+gas)*body*low)
      prev=white;high*=snap;low*=roll;sweep*=drop
    }
  }
  // El cuerpo de la detonación es turbulencia ancha de presión, con
  // bolsas de combustión secundarias y sin una fundamental sostenida.
  const fire=bank.burn=ctx.createBuffer(1,Math.ceil(rate*1.14),rate)
  const burn=fire.getChannelData(0)
  let low=0,mid=0,high=0
  for(let i=0;i<burn.length;i++){
    const t=i/rate,w=random()*2-1
    high+=(w-high)*8800/rate
    mid+=(high-mid)*1760/rate
    low+=(mid-low)*374/rate
    const pocket=1+.54*Math.sin(t*37+2*Math.sin(t*26))+.31*Math.sin(t*89)
    burn[i]=(low*4.9+(mid-low)*2.65+(high-mid)*.58)*pocket*Math.min(1,150*t)*Math.exp(-5.8*t)
  }
  // Modos inarmónicos amortiguados. El golpe y los rebotes se reproducen
  // con una sola fuente por contacto, aun en la lluvia de fragmentos.
  for(const [name,length,frequencies,ring,noise,bounces] of [
    ['plate',.26,[346,863,1397,3311],.047,.61,0],
    ['servo',.17,[522,1129,2587,4101],.023,.72,1],
    ['glass',.33,[1961,3569,4617,6830],.038,.52,4],
    ['rotor',.31,[712,1519,2186,3721],.032,.51,3],
    ['panel',.19,[143,232,362,756],.027,.63,1],
    ['chip',.39,[1167,2754,3700,5142],.012,.74,3],
    ['stone',.18,[211,291,756,1331],.009,.94,3],
    ['polymer',.095,[132,248,367,674],.016,.31,0],
    ['concrete',.069,[105,168,517,946],.009,.89,0],
    ['timber',.142,[204,487,1017,1586],.024,.49,0],
    ['pane',.29,[915,2081,3637,5719],.053,.36,0],
    ['ceramic',.175,[583,1258,2332,3127],.024,.39,0]
  ]){
    const b=bank[name]=ctx.createBuffer(1,Math.ceil(rate*length),rate)
    const samples=b.getChannelData(0)
    let start=0
    for(let n=0;n<=bounces;n++){
      const speed=name==='rotor'?1-n*.105:.92+.16*random()
      const level=Math.pow(.61,n)
      let prev=0
      for(let i=start;i<samples.length&&i<start+rate*.03;i++){
        const w=random()*2-1,t=(i-start)/rate
        samples[i]+=(w-prev*.72)*noise*level*Math.exp(-228*t)
        prev=w
      }
      for(const hz of frequencies){
        const omega=hz*speed*2*Math.PI/rate
        const decay=Math.exp(-(1+hz/7200)/(rate*ring))
        const a=2*decay*Math.cos(omega),b=decay*decay
        let z=0,y=.244*level*Math.sin(omega)
        for(let i=start;i<samples.length;i++){
          samples[i]+=y
          const next=a*y-b*z
          z=y;y=next
        }
      }
      start+=Math.floor(rate*(name==='rotor'?.041+n*.016:(length/(bounces+1))*(1.09-.19*n)*(.8+.38*random())))
    }
    for(let i=1;i<=rate*.009;i++)samples[samples.length-i]*=i/(rate*.009)
  }
  return bank
}

// Cola difusa común. Las primeras reflexiones se calculan aparte para
// conservar la posición del ataque incluso en el coche blindado.
function diffuse(ctx,random){
  const node=ctx.createConvolver(),rate=ctx.sampleRate
  const ir=ctx.createBuffer(2,Math.ceil(rate*.97),rate)
  for(let c=0;c<2;c++){
    const data=ir.getChannelData(c)
    let a=0
    for(let i=Math.ceil(.049*rate);i<data.length;i++){
      const t=i/rate-.049
      a+=(random()*2-1-a)*(.49/(1+6*t))
      data[i]=a*Math.min(1,t*37)*Math.exp(-6.6*t)*Math.sqrt(27/rate)
    }
  }
  node.normalize=false;node.buffer=ir
  return node
}

function mixer(ctx){
  const gain=(level,out)=>{
    const node=ctx.createGain()
    node.gain.value=level
    if(out)node.connect(out)
    return node
  }
  const filter=(type,hz,q=1)=>{
    const b=ctx.createBiquadFilter()
    b.type=type;b.frequency.value=hz;b.Q.value=q
    return b
  }
  const pan=x=>{const p=ctx.createStereoPanner();p.pan.value=limit(x,-1,1);return p}
  const {master,game,program,force,panel,voice,score:music,ui}=masterChain(ctx,gain,filter)
  const scene=gain(.96),early=gain(.82),ambient=gain(0)
  const occlusion=filter('highshelf',1360),direct=gain(1,occlusion)
  // El visor conserva la prioridad sobre las ráfagas y el cascote.
  // El disparo de Vector y los avisos no pasan por esta reducción.
  const combat=gain(1,scene)
  const field=soundField(ctx,combat)
  const foley=createFoley(ctx,{near:scene,world:combat,spatial:field})
  let priorityUntil=0
  function foreground(t,duration){
    priorityUntil=Math.max(priorityUntil,t+duration)
    glide(combat.gain,.57,t,.012)
    combat.gain.setTargetAtTime(1,priorityUntil,.077)
  }
  scene.connect(direct);ambient.connect(direct)
  occlusion.connect(force);scene.connect(early)
  const duck=gain(1,music),scoreA=gain(1,duck),scoreB=gain(.8,duck)
  // Los reflejos próximos son estéreo. No realimentar el campo de sonido
  // del arma, ni volver a comprimir el retorno o el canal de señales.
  const taps=[]
  for(const [time,cut,amount,side] of [[.017,4700,.18,-.66],[.041,3820,.135,.73],[.088,1670,.088,-.31],[.143,910,.061,.39]]){
    const echo=ctx.createDelay(.32),wall=filter('lowpass',cut)
    echo.delayTime.value=time
    early.connect(echo).connect(wall).connect(pan(side)).connect(gain(amount,occlusion))
    taps.push({echo,wall,cut})
  }
  const echo=ctx.createDelay(.5);echo.delayTime.value=.291
  scoreB.connect(echo).connect(filter('lowpass',2520)).connect(pan(.36)).connect(gain(.16,duck))
  const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=noise.getChannelData(0)
  let seed=47713,offset=0
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<data.length;i++)data[i]=random()*2-1
  const stems=recordings(ctx,{gain,pan,filter,random})
  const bank=ordnance(ctx,random)
  const diffuseReturn=gain(.178,occlusion)
  early.connect(filter('highpass',188)).connect(diffuse(ctx,random)).connect(diffuseReturn)
  function report(name,t,x,level,rate=1,cut=0,out=scene){
    const src=ctx.createBufferSource()
    src.buffer=bank[name];src.playbackRate.value=rate*(.955+random()*.09)
    const dry=cut?src.connect(filter('lowpass',cut,-2)):src
    dry.connect(pan(x)).connect(gain(level,out))
    src.start(t)
  }
  const waves={}
  for(const [key,weights] of Object.entries({
    celli:[1,.44,.35,.14,.12,.1,.16,.085,.055,.04,.05,.03],
    reed:[1,.12,.45,.28,.11,.21,.05,.04,.02],
    bell:[1,.27,.08,.02,.12,0,0,.035],sub:[1,.38,.21,.15,.03,.035]
  }))waves[key]=ctx.createPeriodicWave(new Float32Array(weights.length+1),new Float32Array([0,...weights]))
  const underlay=[[90,.158,0],[635,.04,-.86],[753,.035,.8],[2870,.012,.04]].map(([hz,level,x],i)=>{
    const src=ctx.createBufferSource(),band=filter('bandpass',hz,.88)
    src.buffer=noise;src.loop=true;src.playbackRate.value=.855+.075*i
    src.connect(band).connect(pan(x)).connect(gain(level*.52,ambient));src.start(0,i*.73)
    return {src,band}
  })
  function envelope(out,t,d,volume,attack,side){
    const g=gain(0)
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(volume,t+Math.min(attack,.59*d))
    if(d>.3)g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume*.46),t+d*.6)
    g.gain.exponentialRampToValueAtTime(.00005,t+d)
    g.gain.linearRampToValueAtTime(0,t+d+.004)
    if(side)g.connect(pan(side)).connect(out)
    else g.connect(out)
    return g
  }
  function tone(out,t,type,hz,d,v,end=hz,attack=.004,x=0){
    const osc=ctx.createOscillator()
    if(waves[type])osc.setPeriodicWave(waves[type])
    else osc.type=type
    osc.frequency.setValueAtTime(hz,t)
    if(hz!==end)osc.frequency.exponentialRampToValueAtTime(end,t+d*.7)
    osc.connect(envelope(out,t,d,v,attack,x))
    osc.start(t);osc.stop(t+d+.009)
  }
  function air(out,t,hz,end,d,v,attack=.002,x=0,buffer=noise){
    const source=ctx.createBufferSource(),band=filter('bandpass',hz,1.18)
    source.buffer=buffer;source.loop=true
    band.frequency.setValueAtTime(hz,t);band.frequency.exponentialRampToValueAtTime(end,t+d)
    source.connect(band).connect(envelope(out,t,d,v,attack,x))
    offset=(offset+.197)%4
    source.start(t,offset);source.stop(t+d+.009)
  }
  const weather=atmosphere(ctx,{ambient,ui,stems,filter,gain,glide,tone,air,random})
  const musicDirector=director(ctx,{stems,filter,gain,glide,duck})
  const score={parts:[scoreA,scoreB],tone,air,danger:0,step:0}
  let mission=-1,next=0,track=0,crowd=0,paused=false,covered=false,dipUntil=0,volume=.74
  const consoleFX=consoleSound(ctx,{ui,stems,air,tone,report,volume:()=>volume})
  let support,world,speaking,activity=0,drip=0
  // Murmullo colectivo sin texto. Superponer pulsos de periodos distintos
  // al aire para evitar un siseo continuo. No hay una voz solista.
  const crowdBed=ctx.createBuffer(1,noise.length,ctx.sampleRate)
  const murmurData=crowdBed.getChannelData(0)
  for(let i=0;i<data.length;i++)murmurData[i]=.48*data[i]
  for(const hz of [106,139,167,191,226]){
    let phase=0,step=hz/ctx.sampleRate
    for(let i=0;i<data.length;i++){
      phase+=step
      if(phase>=1){phase--;step=hz*(1+.071*data[i])/ctx.sampleRate}
      murmurData[i]+=.088*(phase<.29?1-phase/.29:0)
    }
  }
  function murmur(out,t,x,v){
    let at=t
    const formant=380+random()*310
    for(let n=0;n<3;n++){
      const d=.155+random()*.19,hz=formant*(.86+random()*.37)
      air(out,at,hz,hz*.81,d,v*1.45,.071,x,crowdBed)
      air(out,at,hz*2.91,hz*2.28,d,.48*v,.061,x,crowdBed)
      at+=d*.73
    }
  }
  // La lluvia se decide por sector. Los motores siguen la malla y los
  // apoyos dependen de la distancia recorrida, no de un temporizador.
  function actors(t){
    if(!world||t<activity)return
    activity=t+.08
    const roof=mission===6&&world.file.route===2
    if(t>drip&&(mission<=1||mission===6&&!roof)&&world.camera.z>-17){
      const x=random()*1.8-.9
      air(ambient,t,5600,2140,.245,.043,.047,x)
      tone(ambient,t+.019,'sine',1020+1420*random(),.083,.018,3610,.002,x)
      drip=t+.085+.39*random()
    }
  }
  function footsteps(t,x,level){
    for(let i=0;i<5;i++){
      const at=t+.178*i+random()*.022
      const side=limit(x*(1+i*.29),-.94,.94),v=level*(1-i*.148)
      tone(scene,at,'sine',111+random()*28,.115,v,61,.006,side)
      air(scene,at+.017,1230+random()*460,270,.137,v*1.34,.009,side)
    }
  }
  // El arrastre y las dos vueltas pueden solaparse. Seguir el reloj del
  // rescate en lugar de programar dos segundos de pasos por adelantado.
  const carries=new Map()
  function medevac(t,e){
    const {step,side,x=side*3.4,y=1,z=-4.65}=e
    const c=world?.camera
    const dx=x-(c?.x??0),dz=z-(c?.z??0)
    const d=Math.hypot(dx,y-(c?.y??1.58),dz),k=1/(.79+.094*d)
    const at=t+d/343,s=limit(1.13*dx/Math.hypot(dx,dz),-.92,.92)
    if(step==='hit'){
      report('plate',at,s,.361*k,.89,4610,combat)
      report('polymer',at+.007,s,.246*k,.75,2110,combat)
      air(combat,at+.035,1730,349,.17,.139*k,.016,s)
    }else if(step==='grip'){
      // La correa tensa la tela y después asienta el cierre.
      air(combat,at,783,2060,.17,.154*k,.036,s)
      report('servo',at+.044,s,.133*k,1.13,5190,combat)
    }else if(step==='safe'){
      carries.delete('drag')
      report('panel',at,s,.172*k,.73,1950,combat)
      air(combat,at+.008,1291,267,.151,.127*k,.013,s)
    }else if(step==='drag'||step==='return'||step==='relief'){
      const start=world?.evac?.time??world?.t??ctx.currentTime
      carries.set(step,{x,z,slot:e.slot,start,contact:-1,rescue:world?.evac})
    }
  }
  function carrySteps(){
    for(const [step,a] of carries){
      const drag=step==='drag',relief=step==='relief'
      const dt=(a.rescue?.time??world?.t??ctx.currentTime)-a.start
      const p=dt/(drag?1.95:.95)
      if(p>=1||p<0||a.rescue!==world?.evac){carries.delete(step);continue}
      // Cinco apoyos sobre un recorrido de unos 3,5 m. Si faltó un
      // cuadro sólo suena el apoyo vigente y nunca una ráfaga atrasada.
      const f=p*p*(3-2*p),n=Math.floor(f*5+.23)
      if(n===a.contact||n>=5)continue
      a.contact=n
      const agent=world?.allies?.[a.slot]
      const dx=(agent?.x??a.x)-(world?.camera?.x??0)
      const dz=(agent?.z??a.z)-(world?.camera?.z??0)
      const range=Math.hypot(dx,dz)
      const side=limit(dx/range+(n%2?.03:-.03),-.95,.95)
      const k=(relief?.79:1)*(n%2?.89:1)/(.82+.081*range)
      const at=ctx.currentTime+.003+range/343
      const steel=mission===7||mission===9||mission===6&&world?.file?.route===2
      const pitch=(relief?1.07:.97)*(.94+.12*random())
      report('polymer',at,side,.228*k,pitch*.93,1740,combat)
      air(combat,at+.012,steel?2230:1280,333,.111,.124*k,.005,side)
      if(steel)report('plate',at+.019,side,.073*k,.73*pitch,1840,combat)
      if(drag){
        air(combat,at+.016,417,1312,.31,.197*k,.043,side)
        air(combat,at+.054,2137,463,.263,.112*k,.021,side)
      }
    }
  }
  // Apoyos de Vector según la fase del balanceo, en metros desde la salida.
  // Un salto de cuadro o volver del silencio no acumula golpes pendientes.
  let lastStep=0,walkSector=-1
  function playerFootsteps(distance,sector,route,running){
    if(!running||!sector||!Number.isFinite(distance)||distance<=0){
      lastStep=0
      return
    }
    if(walkSector!==sector.index){walkSector=sector.index;lastStep=0}
    const step=Math.floor(distance/1.46+.5)
    if(step<=lastStep)return
    lastStep=step
    if(!volume||paused||ctx.state==='closed')return

    const {m,s}=sector,roof=m===6&&route===2
    const wet=m===0||m===6&&!roof
    const steel=roof||m===1||m===3||m===7||m===9||m===6&&s===1
    const rubber=m===2
    const t=ctx.currentTime+.003,pitch=.91+random()*.18
    foley.step(t,step,sector,route)
    const contact=pan((step%2?-1:1)*(.12+.055*random()))
    contact.connect(gain((step===1?.83:1)*(.89+.2*random()),scene))
    // Tacón, compresión de la suela y segundo apoyo de la puntera.
    const toe=t+.043+.023*random(),edge=(rubber?930:steel?2780:1840)*pitch
    air(contact,t,edge,490,.073,rubber?.085:.121,.002)
    air(contact,t,348*pitch,99,.167,.28,.006)
    tone(contact,t+.002,'sine',126*pitch,.178,.104,54,.008)
    air(contact,toe,edge*.68,355,.113,.124,.005)
    tone(contact,toe,'sine',152*pitch,.098,.045,82,.005)
    air(contact,toe+.023,910,2180,.142,.043,.031)
    if(steel){
      // Vibración corta de la chapa, con las reflexiones de la sala actual.
      tone(contact,t+.004,'sine',363*pitch,.216,.029,326*pitch,.003)
      air(contact,toe,3810,1530,.111,.05)
    }
    if(wet){
      const splash=.052+.059*random()
      air(contact,t+.013,721,3620,.209,splash,.027)
      for(let i=0;i<4;i++){
        const at=toe+.028*i+random()*.019
        air(contact,at,1710+random()*3350,910,.048,splash*(.76-i*.12),.001)
      }
    }
  }
  function barrierHit(t,x,b,broken,out){
    const [body,speed,edge,debris]=barriers[b?.surface]??['panel',1,2680,'chip']
    const camera=world?.camera
    const d=limit(Math.hypot((b?.x??0)-(camera?.x??0),(b?.z??-6)-(camera?.z??0)),1,32)
    const at=t+d/343,k=1/(1+.043*d)
    report(body,at,x,(broken?.55:.398)*k,speed,Math.min(edge*2.5,12200)/(1+.06*d),out)
    if(!broken)return
    report(debris,at+.12,x,.225*k,1.17*speed,0,out)
    air(scene,at,edge,246,.246,.28*k,.0015,x)
    tone(scene,at,'sine',402*speed,.302,.17*k,181*speed,.002,x)
    for(let j=0;j<3;j++)air(scene,at+.04+.09*j,edge*(1+random()*.44),682,.18,.16*k,.0015,x+random()*.23-.11)
  }
  // El último impacto rompe el parapeto de Vector en primer plano.
  // La caída se abre hacia ambos bordes a partir del punto golpeado.
  function collapse(t,x,surface){
    const [body,speed,edge,debris]=barriers[surface]??barriers.steel
    report(body,t,x,.55,speed*.83,edge*1.83,combat)
    tone(combat,t+.009,'sine',147,.31,.226,46,.004,x)
    air(combat,t+.014,edge*1.36,306,.236,.32,.003,x)
    for(const side of [-1,1]){
      const at=t+(side*x>=0?.048:.116)
      report(debris,at,x*.44+side*.49,.261,speed*(side<0?.94:1.18),edge*2,combat)
      report(body,at+.127,x*.23+side*.62,.166,speed*.53,edge*.92,combat)
    }
  }
  function reinforce(t,x,surface,move){
    const [body,speed,edge]=barriers[surface]??barriers.steel
    const side=move?.side||1,time=move?.duration||.59
    // El material se viene abajo detrás del hombro. Dos apoyos cortos,
    // roce del equipo y recepción contra el nuevo puesto.
    report(body,t+.019,x,.31,speed*.74,edge,combat)
    air(combat,t+.027,186,3180,.32,.21,.079,x)
    report(body,t+.133,-side*.53,.16,speed*.88,edge*1.56,combat)
    if(move?.duration===0)return
    footsteps(t+.11,-side*.26,.114)
    if(time>.8)footsteps(t+.36,side*.11,.12)
    air(combat,t+time*.39,366,2250,time*.39,.12,.108,side*.31)
    footsteps(t+time*.72,side*.42,.145)
    report(body,t+time*.89,side*.54,.14,speed*.68,edge*.77,combat)
  }
  // El impacto se oye dentro del traje. La rotura llega por el flanco
  // golpeado, el peso se transmite al torso y el aire sale por el visor.
  function armorHit(t,x,impact,pitch){
    const {heavy,critical}=impact??{}
    const side=Number.isFinite(impact?.side)?limit(impact.side,-1,1)*.83:x
    dip(critical?.44:heavy?.34:.23,heavy?.36:.48)
    foreground(t,heavy?.118:.073)
    report('ceramic',t,side,heavy?.37:.29,(heavy?.75:1.11)*pitch,heavy?4760:6830,panel)
    air(panel,t,5580*pitch,789,.092,heavy?.32:.26,.001,side)
    report('polymer',t+.006,side*.55,.34,(heavy?.58:.77)*pitch,1270,panel)
    tone(panel,t+.004,'sine',heavy?154:192,heavy?.266:.173,heavy?.28:.21,heavy?43:58,.005,side*.31)
    if(heavy)report('plate',t+.036,side*.66,.21,.69*pitch,1750,panel)
    air(panel,t+.051,1170*pitch,331,heavy?.271:.162,heavy?.23:.159,.032,side*.16)
    if(critical){
      // Última barra. Pulso doble, grave y corto para dejar libre el aviso de tiro.
      for(const delay of [.136,.268]){
        tone(panel,t+delay,'sine',delay<.2?115:96,.134,.147,51,.009)
        air(panel,t+delay,435,167,.086,.104,.008)
      }
    }
  }
  // La caja pertenece al escenario. El cartucho cierra en el cinturón
  // si queda de reserva. La válvula del traje sólo abre al recuperar vida.
  function medkit(t,x,stored,pitch){
    report('panel',t,x,.318,1.24*pitch,3680)
    air(scene,t+.004,5410,987,.088,.181,.001,x)
    report('chip',t+.016,x,.182,1.32*pitch,5480)
    if(!stored)return heal(t+.079)
    report('servo',t+.069,x*.41,.192,1.21,4270,panel)
    report('polymer',t+.124,-.16,.242,1.13,2190,panel)
    tone(panel,t+.13,'sine',1200,.1,.09,935,.004,-.16)
  }
  function heal(t){
    report('servo',t,-.14,.14,.89,2910,panel)
    air(panel,t+.008,3040,649,.214,.221,.014,-.11)
    tone(panel,t+.043,'sine',468,.161,.105,889,.015)
    tone(panel,t+.139,'sine',885,.141,.071,1324,.008)
  }
  // Un golpe y una caída por pieza grande. Los fragmentos pequeños se
  // sintetizan juntos para no crear una fuente por cada triángulo roto.
  let lastCollapse=-1
  function fracture(t,x,event,out){
    const d=limit(event?.distance??7,1,32),at=t+d/343
    const broken=event?.destroyed,glass=event?.surface==='glass',metal=event?.surface==='metal'
    const near=1/(1+.046*d),pitch=.92+.16*random()
    const k=near*(broken?.63+.37*limit((t-lastCollapse)/.24):.72)
    const cut=(glass?14800:metal?7600:10400)/(1+.043*d)
    report(glass?'pane':metal?'plate':'ceramic',at,x,.46*k,metal?.84*pitch:pitch,cut,out)
    if(!broken)return
    lastCollapse=t
    const edge=limit(x+(random()-.5)*.24,-.94,.94)
    if(glass){
      air(out,at,7380,1630,.18,.239*k,.001,x)
      report('glass',at+.016,x,.327*k,1.11*pitch,cut,out)
      report('chip',at+.122,edge,.23*k,.93*pitch,cut,out)
    }else if(metal){
      tone(out,at+.012,'triangle',233*pitch,.28,.131*k,63,.006,x)
      air(out,at+.021,3290,435,.217,.28*k,.007,x)
      report('plate',at+.143,edge,.281*k,.55*pitch,cut,out)
    }else{
      report('stone',at+.01,x,.334*k,1.22*pitch,cut,out)
      report('ceramic',at+.106,edge,.218*k,1.53*pitch,cut,out)
      report('stone',at+.173,edge,.157*k,.85*pitch,cut,out)
    }
  }
  function contact(t,x,event,out,level=1){
    const zone=event?.zone??'',kind=event?.u?.kind
    const rotor=zone.startsWith('rotor'),visor=zone==='head'
    const surface=rotor?'rotor':visor?'glass':!kind?'panel':zone==='core'?'plate':'servo'
    const d=limit(Math.hypot((event?.u?.x??0)-(world?.camera?.x??0),(event?.u?.z??-6)-(world?.camera?.z??0)),1,32)
    const at=t+d/343,k=level/(1+.043*d)
    const speed=kind==='boss'?.71:kind==='drone'?1.16:kind==='hound'?1.09:1
    report(surface,at,x,.398*k,speed,12200/(1+.06*d),out)
    if(event?.critical){
      report('chip',at+.012,x*.93,.23*k,1.34,0,out)
      air(out,at+.019,950,3920,.156,.226*k,.007,x)
    }else if(rotor){
      tone(out,at+.013,'triangle',942,.243,.083*k,181,.013,x)
    }
  }
  // El silbido sigue al proyectil, no al fogonazo. El barrido cambia de
  // pendiente al pasar cerca de cámara y se corta al interceptarlo.
  function pass(out,t,d,level,pitch){
    const band=filter('bandpass',3400,4.2),src=ctx.createBufferSource()
    src.buffer=noise
    const high=4380*pitch
    band.frequency.setValueAtTime(high*.62,t)
    band.frequency.exponentialRampToValueAtTime(high,t+d*.68)
    band.frequency.exponentialRampToValueAtTime(high*.36,t+d)
    const env=gain(0,out)
    env.gain.setValueAtTime(.0001,t)
    env.gain.exponentialRampToValueAtTime(level,t+d*.77)
    env.gain.linearRampToValueAtTime(0,t+d)
    src.connect(band).connect(env)
    src.start(t,random()*2,d)
  }
  function volley(){
    if(!support)return
    const {side,target,u,end}=support,t=ctx.currentTime
    if(u?.hp<=0||t>end){support=null;return}
    // Mismo pulso del fogonazo de squad.js. Programar sólo la próxima
    // bala para que la patrulla se calle cuando cae su blanco.
    if(support.at<t+.024&&support.at<end){
      const at=Math.max(t,support.at)
      const muzzle=field.event('squad',support,scene,at)
      report('squad',at,muzzle?0:side,.389,side<0?.94:1.08,0,muzzle||scene)
      stems.one('crack',muzzle||scene,at,muzzle?0:side,.26,1.17,7900,.21)
      // El arco eléctrico viaja entre el tirador de un flanco y su blanco.
      const arc=pan(side)
      arc.connect(scene)
      arc.pan.setValueAtTime(side,at)
      arc.pan.linearRampToValueAtTime(target,at+.044)
      tone(arc,at+.005,'triangle',1630,.084,.092,475,.003)
      air(arc,at+.012,2390,5370,.063,.174,.014)
      report(u?.kind==='drone'?'rotor':'servo',at+.044,target,.169,1.21,0,field.event('hit',{u},scene,at+.044)||scene)
      support.at=at+.17
    }
  }
  function location(index){
    const t=ctx.currentTime
    weather.place(index,world)
    if(index===mission)return
    mission=index
    const [rumble,wind,hiss,level,reflection]=rooms[index]
    const path=paths[index]
    taps.forEach(({echo,wall,cut},i)=>{
      echo.delayTime.setValueAtTime(path[i]/343,t)
      glide(wall.frequency,cut*path[4],t,.12)
    })
    glide(diffuseReturn.gain,path[5],t,.17)
    const hz=[rumble,wind*.92,wind*1.11,hiss]
    underlay.forEach(({band},i)=>glide(band.frequency,hz[i],t,.56))
    glide(ambient.gain,level,t,.42);glide(early.gain,reflection,t,.21)
    shelter(false)
    next=t+.038;track=t+.233;crowd=t+.28;score.step=0
  }
  function shelter(on,deployTime){
    if(covered===on)return
    covered=on
    // Tras la barrera se pierde primero la ruta directa. La cola lateral
    // conserva más cuerpo y las señales del visor no pasan por el obstáculo.
    glide(direct.gain,on?.62:1,ctx.currentTime,deployTime??(on?.044:.1))
    glide(occlusion.gain,on?-11:0,ctx.currentTime,deployTime??(on?.054:.118))
  }
  let depth=1
  function dip(duration,amount=.49){
    const t=ctx.currentTime
    if(t>=dipUntil)depth=1
    if(t+duration<dipUntil&&amount>=depth)return
    depth=Math.min(depth,amount)
    dipUntil=Math.max(dipUntil,t+duration)
    glide(duck.gain,depth,t,.017)
    duck.gain.setTargetAtTime(1,dipUntil,.119)
  }
  // Sólo suena un contacto confirmado. La entrada y salida de la mira,
  // incluso con seguimiento intermitente, no accionan el mecanismo.
  let confirmedAt=-1
  function operate(t,x,e){
    const {job,action=0,done=false,aux}=e
    if(done)confirmedAt=t
    const side=limit(x*(job==='locks'?2.1:1.16),-.8,.8)
    const tap=(name,delay,v,speed,cut=4700)=>report(name,t+delay,side,v,speed,cut,combat)
    const rub=(delay,from,to,d,v)=>air(combat,t+delay,from,to,d,v,.009,side)
    const motor=(delay,from,to,d,v)=>tone(combat,t+delay,'triangle',from,d,v,to,.014,side)
    dip(done?.28:.17,.76)
    if(job==='locks'||job==='off'&&!action){
      // Pasador, resorte y tope de la tapa. La segunda traba libera peso.
      tap('servo',0,.194,action?1.18:1.01)
      rub(.009,2010,673,.081,.117)
      tap('plate',.052,.136,action?.81:1.12,3190)
      if(done)tap('panel',.126,.179,.81,1890)
    }else if(job==='case'||job==='deliver'&&!action){
      const take=job==='case'
      tap(take?'servo':'polymer',0,take?.13:.29,take?.94:.73)
      rub(.011,take?493:1470,take?1630:381,.183,.169)
      tap(take?'polymer':'panel',take?.092:.031,.169,take?1.13:.86,2120)
      if(!take)tap('servo',.086,.096,.91)
    }else if(job==='brake'){
      // Abrir la válvula y asentar la presión son acciones diferentes.
      tap('plate',0,.163,action?.67:1.16,2960)
      if(!action)tap('servo',.064,.111,.92)
      rub(.034,action?2710:589,action?477:2690,action?.252:.332,.198)
      if(action)tap('polymer',.143,.191,.76)
    }else if(job==='board'||job==='uncouple'){
      const lock=job==='board'
      tap('plate',0,.219,lock?.69:.93,3260)
      rub(.019,lock?920:2977,lock?194:766,.194,.183)
      motor(.024,lock?162:211,lock?58:134,.167,.115)
      tap(lock?'panel':'servo',.113,lock?.243:.148,lock?.63:.88,2340)
    }else if(job==='doors'||job==='seal'||job==='stop'&&!action||aux?.resource==='exit'){
      const heavy=job==='seal'
      tap('servo',0,.159,heavy?.65:.96)
      motor(.036,heavy?82:119,heavy?169:248,.38,.091)
      rub(.049,289,1584,.36,.157)
      tap('plate',.319,.123,heavy?.47:.81,2370)
    }else if(job==='off'||job==='stop'||aux?.resource==='shock'){
      tap('panel',0,.223,.79,2110)
      motor(.012,job==='off'?204:304,51,.329,.113)
      rub(.006,3610,231,.179,.161)
    }else if(aux?.resource==='pulse'||job==='relay'){
      tap('servo',0,.118,1.19)
      motor(.019,221,aux?614:391,.142,.069)
      rub(.012,417,3120,.134,.135)
    }else{
      // Mandos de operador. La firma roza la superficie, el conmutador
      // local tiene retorno mecánico y la radio cierra su canal.
      const radio=job==='vera'||job==='orsini'
      const physical=job==='local'||job==='start'
      if(job==='deliver')rub(0,1876,756,.129,.146)
      if(radio)rub(.013,2681,1296,.103,.114)
      const d=job==='deliver'?.095:0
      tap(physical?'panel':'polymer',d,.165,1.04+.087*action,2760)
      if(physical)tap('servo',d+.047,.092,1.04+.092*action)
      else tone(panel,t+d+.024,'sine',radio?498:827,.068,.049,radio?412:1091,.003,side)
    }
  }
  function clock(){
    if(paused||mission<0||!volume||ctx.state!=='running')return
    const t=ctx.currentTime
    actors(t)
    weather.update(t)
    volley()
    if(t>crowd){
      const level=[1,.26,1,0,.82,.57,.21,.39,.35,0,0][mission]
      if(level){
        const x=random()<.5?-.72:.72
        murmur(ambient,t,x,.098*level)
        murmur(ambient,t+.29,-x*.79,.074*level)
      }
      crowd=t+.93+random()*1.7
    }
    const boss=mission===9&&score.danger>.55,beat=15/(bpm[mission]+(boss?10:0))
    if(next<t)next=t+.008
    while(!musicDirector.live&&stems.errors.length&&next<t+.154){
      scoreBar.call(score,mission,boss,next,beat)
      score.step=(score.step+1)%256
      next+=beat
    }
    if(track<t){
      // La cadencia de las juntas de vía está desacoplada de la música.
      if(mission===0){
        const side=random()*.46-.23
        for(const dt of [0,.082]){
          tone(ambient,t+dt,'sine',133,.152,.047,56,.004,side)
          air(ambient,t+dt,1270,268,.123,.038,.006,-side)
        }
        track=t+(mission===0?1.51:.54)+random()*.09
      }else{
        const side=random()>.5?.71:-.71
        air(ambient,t,510,mission>=7?2300:175,.59,.056,.14,side)
        track=t+1.9+random()*2.84
      }
    }
  }
  const played=new Map()
  const flights=new Map()
  let smokeVent=null
  function closeVent(){
    if(smokeVent)glide(smokeVent.gain,0,ctx.currentTime,.039)
    smokeVent=null
  }
  function deploy(t,p,e,pitch){
    const at=e.at,ear=world?.camera
    const d=at&&ear?limit(Math.hypot(at.x-ear.x,at.z-ear.z),1,32):2
    const v=1/(1+.128*Math.max(0,d-1))
    if(e.payload==='smoke'){
      // Rebote de la carcasa, apertura de la válvula y caída de presión.
      // El escape queda anclado al punto de caída, no a la mira.
      closeVent()
      smokeVent=gain(v,combat)
      const jet=pan(p)
      jet.connect(smokeVent)
      report('panel',t,p,.23,.78,2430,smokeVent)
      report('servo',t+.054,p,.157,.73,3150,smokeVent)
      air(jet,t+.071,3730*pitch,1250,.214,.228,.009)
      air(jet,t+.092,2110*pitch,636,1.48,.197,.118)
      air(jet,t+.109,331,592,1.21,.221,.073)
      air(jet,t+.628,1190*pitch,317,.91,.098,.142)
    }else{
      // La protección amortigua tanto el frente como su retorno. La cola
      // es presión de banda ancha, sin un tono de tinnitus sostenido.
      const safe=e.protected||covered,k=v*(safe?.34:1)
      report('blast',t,p,.414*k,1.89*pitch,safe?752:3320,combat)
      air(combat,t,safe?831:2930,292,.117,.323*k,.001,p)
      air(combat,t+.018,348,109,.357,.271*k,.006,p)
      air(combat,t+.079,safe?492:1023,312,.276,.161*k,.038,-p*.47)
      if(!safe)dip(.31,.66)
    }
  }
  let lastBlast=-1
  function doorway(t,p,path,unlock,pitch){
    const [motor,rail,stop,vent]=leaves[path]??leaves.station
    const hz=motor*pitch,speed=Math.sqrt(hz/137)
    // Pasador, retorno de resorte y descompresión previa. El bus de
    // escena atenuado por la radio conserva las reflexiones del lugar.
    if(unlock){
      report('servo',t,p,.127,speed*1.17,rail*2.3,combat)
      report(stop,t+.046,p,.161,speed,rail*1.46,combat)
      if(vent)air(combat,t+.079,rail*2.45,731,.197,vent,.018,p)
      return
    }
    tone(combat,t,'triangle',hz*.66,.26,.049,hz*1.52,.093,p)
    tone(combat,t+.108,'triangle',hz*1.54,.41,.044,hz*.79,.083,p)
    for(const side of [-1,1]){
      const at=t+(side>0?.013:0),edge=limit(p+side*.49,-.88,.88)
      const carriage=pan(p)
      carriage.connect(combat)
      carriage.pan.setValueAtTime(p,at)
      carriage.pan.linearRampToValueAtTime(edge,t+.48)
      air(carriage,at,rail*.54,rail,.464,.072,.133)
      if(stop==='plate')report('servo',at+.23,edge*.55,.053,speed,rail*1.45,combat)
      else if(vent>.08)air(carriage,at+.18,rail*1.42,541,.318,.052,.057)
      report(stop,at+.507,edge,.103,speed,rail*1.13,combat)
    }
  }
  function interrupt(id){
    if(id===undefined)closeVent()
    for(const [key,shot] of flights)if(id===undefined||id===key||shot.end<ctx.currentTime){
      if(shot.end>ctx.currentTime)glide(shot.output.gain,0,ctx.currentTime,.024)
      flights.delete(key)
    }
  }
  function play(name,x=.5,weapon=0,projectile){
    if(paused||ctx.state==='closed')return
    if(name==='cover'||name==='uncover'||name==='gate')shelter(name==='cover')
    const broken=name==='block'&&projectile?.shatter===true
    if(broken)shelter(false)
    if(name==='reinforce'&&projectile?.covered)shelter(true,.52)
    if(['clear','lost','win'].includes(name)){interrupt();support=null;carries.clear();shelter(false)}
    if(name==='throw'||name==='intercept')interrupt(projectile??null)
    if(!volume)return
    const t=ctx.currentTime+.0016,p=limit((x-.5)*1.65,-.84,.84),pitch=.95+.1*random()
    const rate={damage:.11,danger:.34,radio:.17,cover:.09,wrong:.12,evac:.25,breach:.42,blast:.055,debris:.037}[name]??.024
    const payload=projectile?.payload
    const canister=payload==='smoke'||payload==='flash'
    const suppress=name==='throw'&&projectile?.pressure===true
    // Un tiro de presión no puede silenciar un disparo peligroso por
    // el mismo flanco ni un contacto previo ocultar la rotura final.
    const key=broken?'collapse':suppress?'pressure'+Math.sign(p):
      canister?name+payload+Math.sign(p):name==='medevac'?name+projectile?.side+projectile?.step:
      name==='shatter'?name+Math.sign(p)+(projectile?.destroyed?'fall':'hit'):
      ['evac','blast','throw','ricochet','hit','break','debris'].includes(name)?name+Math.sign(p):name
    if(t-(played.get(key)??-1)<rate)return
    played.set(key,t)
    foley.play(name,t,p,weapon,projectile)
    if(name==='danger'||name==='radio'||name==='wrong')foreground(t,name==='radio'?.68:.31)
    const bus=['wrong','rescue','switch','gate','clear','radio','win','lost','reload','danger'].includes(name)?panel:scene
    const destination=name==='throw'||name==='shatter'?combat:bus
    const point=field.event(name,projectile,destination,t)
    const out=point||destination
    const atPan=point?0:p
    const ring=(a,b,d,v,delay=0,s=p,type='sine')=>tone(out,t+delay,type,a,d,v,b,.002,s)
    const hiss=(a,b,d,v,delay=0,s=p,attack=.0015)=>air(out,t+delay,a,b,d,v,attack,s)
    switch(name){
      case 'shot':{
        // Una llamada equivale a una bala, incluso en el triple de la V-9.
        const heavy=weapon===2,auto=weapon===1,muzzle=.057+p*.071
        dip(heavy?.28:.111,heavy?.47:.62)
        stems.muzzle(scene,t,muzzle,weapon,pitch)
        report(heavy?'trueno':auto?'fulgor':'v9',t,muzzle,heavy?.63:auto?.414:.516)
        // Dos frentes breves separados del mecanismo. El segundo, más
        // oscuro, cierra antes del próximo disparo incluso en la Fulgor.
        const vent=heavy?.016:auto?.005:.009
        hiss((auto?8730:heavy?3940:6720)*pitch,1650,.033,auto?.225:.31,0,muzzle,.00035)
        hiss(heavy?570:auto?1490:1050,263,heavy?.168:.096,heavy?.49:.354,vent*random()+.004,muzzle)
        hiss((auto?6640:4230)*pitch,741,heavy?.217:.086,.24,0,muzzle,.0007)
        ring((heavy?126:auto?248:181)*pitch,heavy?44:68,heavy?.268:.135,.157,.005,muzzle)
        // Cierre de corredera y retorno de la bomba, siempre del lado del arma.
        hiss(5770,1540,.048,.17,auto?.028:.043,.24)
        ring(881*pitch,511,.059,.058,auto?.032:.048,.18,'triangle')
        if(heavy){
          hiss(876,296,.193,.259,.066,-.15)
          hiss(2710,580,.135,.24,.278,-.18)
          ring(238,112,.108,.13,.383,.15,'triangle')
          hiss(5100,910,.085,.19,.387,.19)
        }else if(!auto||random()>.51){
          const at=.18+.09*random()
          report('chip',t+at,.44+.26*random(),.038,.88+random()*.24,5100)
        }
        break
      }
      case 'hit':
        if(projectile?.b)barrierHit(t,atPan,projectile.b,false,out)
        else contact(t,atPan,projectile,out)
        break
      case 'kill':
        // La rotura es inmediata. La onda de presión llega en blast.
        contact(t,atPan,projectile,out,.89)
        hiss(5710,690,.177,.21)
        ring(1321*pitch,347,.181,.088,.007,p,'triangle')
        break
      case 'blast':{
        const {kind,distance=7}=projectile||{}
        const d=limit(distance,1,36),boss=kind==='boss',light=kind==='drone'
        // Cuando hay detonaciones en cadena conservar el crujido de cada
        // baja y atenuar las colas graves que ya están sonando.
        const spacing=limit((t-lastBlast)/.54)
        lastBlast=t
        const scale=(boss?1.19:light?.77:1)/(1+.068*(d-1))*(.54+.46*spacing)
        const dt=d/343,cut=12500/(1+d*.14)
        dip(boss?.78:.28,boss?.34:.55)
        stems.one('cannon',out,t+dt,atPan,.61*scale,boss?.56:light?1.08:.71,cut,boss?2.1:1.2)
        report('blast',t+dt,atPan,.73*scale,boss?.79:light?1.37:1,cut,out)
        report('burn',t+dt+.023+.018*random(),p*.68,.53*scale,boss?.81:light?1.51:1,cut*.79,out)
        report('plate',t+dt+.007,atPan,.43*scale,boss?.48:light?1.41:.81,cut,out)
        hiss(cut*.79,277,.251,.45*scale,dt,p,.002)
        if(boss)report('blast',t+dt+.146,-.37*p,.52*scale,1.31,1620)
        for(let i=0;i<(boss?6:light?2:4);i++){
          const at=t+dt+.083+i*.114+random()*.083,s=p+(random()-.5)*.94
          report(i%2?'chip':'servo',at,s,(.185-i*.018)*scale,.64+.67*random(),cut)
        }
        break
      }
      case 'evac':
        murmur(scene,t,p,.135)
        hiss(1700,409,.43,.075,.04,p,.088)
        break
      case 'breach':
        dip(.45,.48)
        report('trueno',t,p,.58,.72,2210)
        hiss(2380,410,.259,.26,.041)
        ring(216,63,.284,.17,.023,p,'triangle')
        footsteps(t+.088,-.57,.101);footsteps(t+.198,.57,.092)
        break
      case 'ricochet':{
        const away=p<0?-.83:.83
        report('plate',t,atPan,.28,1.42,0,out)
        hiss(6390*pitch,1900,.118,.254,.015)
        ring(2470*pitch,951,.172,.079,.028)
        hiss(2103,570,.22,.119,.069,away,.029)
        break
      }
      case 'shatter':fracture(t,atPan,projectile,out);break
      case 'medevac':if(projectile)medevac(t,projectile);break
      case 'throw':{
        const shot=projectile?.thrown===false
        const target=projectile?.target
        const duration=limit(projectile?.duration??1.32,target?.078:.18,1.85)
        const output=gain(1,shot||canister?combat:scene),fly=pan(p)
        flights.set(projectile??null,{output,end:t+duration,suppress})
        fly.connect(output)
        fly.pan.setValueAtTime(p,t)
        const end=target&&world?limit((world.project(target.x,target.y,target.z).x-.5)*1.65,-.84,.84):
          projectile?.side?projectile.side*.82:limit((projectile?.endX??0)*.28,-.82,.82)
        fly.pan.linearRampToValueAtTime(end,t+duration)
        if(canister){
          const smoke=payload==='smoke'
          report('servo',t,p,.166,smoke?.72:1.13,3430,out)
          tone(fly,t,'triangle',smoke?186:265,.164,.12,74)
          air(fly,t+.042,smoke?675:1250,483,duration-.042,.141,duration*.39)
          // Traqueteo del cartucho sobre su eje. Al interceptarlo también
          // se silencian los contactos programados y el aire de llegada.
          for(const q of smoke?[.31,.72]:[.31,.38,.72,.79])
            air(fly,t+duration*q,smoke?1210:2220,710,.068,.125,.001)
          pass(fly,t+duration*.68,duration*.32,.197,smoke?.24:.37)
        }else if(shot){
          const d=limit(Math.hypot((projectile.from?.x??0)-(world?.camera?.x??0),
            (projectile.from?.z??projectile.z??-6)-(world?.camera?.z??0)),1,32)
          const {kind,followup}=projectile
          const arm=kind==='guard'&&guardArms[projectile.loadout]
          if(suppress){
            // Ráfaga periférica. Conservar boca y dirección, sin el
            // silbido agudo que anuncia una bala dirigida al jugador.
            const [body,speed,level,cut]=arm||['bot',1,.44,6100]
            const v=.44/((.87+.037*d)*Math.sqrt(1+.19*(flights.size-1)))
            report(body,t,p,level*v,speed*pitch,cut*.63/(1+.09*d),out)
            if(arm)stems.one('crack',out,t,p,.29*v,speed*pitch,cut*.64,.126)
            air(fly,t+.027,1860*pitch,592,duration-.027,.192*v,duration*.43)
            break
          }
          const drone=kind==='drone',boss=kind==='boss',hound=kind==='hound'
          const speed=drone?1.47:boss?.63:hound?.89:1
          // Cada ataque acústico procede de un proyectil existente.
          // Los pulsos siguientes tienen menos cola y dejan libre el
          // silbido de aproximación si ya cruzan varios la pantalla.
          let active=0
          for(const shot of flights.values())if(!shot.suppress)active++
          const pressure=1/Math.sqrt(1+.36*(active-1))
          const v=pressure*(followup?.72:1)/(.87+.037*d)
          const cut=(drone?12900:boss?4740:hound?6650:8640)/(1+.09*d)
          if(!arm)report(hound?'squad':'bot',t,p,(hound?.45:.54)*v,pitch*speed*(followup?1.052:1),cut,out)
          if(arm){
            const [body,rate,level,edge,servo]=arm
            const heavy=body==='trueno',burst=projectile.loadout===1||body==='fulgor'
            report(body,t,p,level*v,pitch*rate,edge/(1+.09*d),out)
            stems.one(heavy?'cannon':'crack',out,t,p,.4*v,rate*pitch,cut,burst?.164:.43)
            air(fly,t+.002,edge*pitch,heavy?315:1420,heavy?.153:burst?.044:.082,.221*v)
            tone(out,t+.014,'triangle',servo*pitch,heavy?.214:burst?.052:.091,
              (heavy?.129:.082)*v,servo*.33,.002,p)
            if(heavy&&!followup)report('panel',t+.076,p,.179*v,.77,2320,out)
          }else if(drone){
            tone(fly,t,'sine',2120*pitch,.087,.166*v,559,.001)
            if(!followup)report('rotor',t+.014,p,.154*v,1.31,cut,out)
          }else if(hound){
            air(fly,t,2760,344,.085,.247*v)
            if(!followup)report('servo',t+.031,p,.214*v,.76,cut,out)
          }else if(boss){
            tone(fly,t,'sine',179*pitch,.184,.25*v,49,.002)
            if(!followup)report('trueno',t+.016,p,.27*v,.84,cut,out)
          }else{
            tone(fly,t,'triangle',981*pitch,followup?.089:.142,.166*v,193)
            if(!followup)air(fly,t,5220,1120,.114,.213*v)
          }
          // La bala que va al mobiliario queda lejos del oído de Vector.
          if(!followup||active<4)
            pass(fly,t+.047,duration-.047,(target?.119:followup?.31:.595)*pressure,speed*pitch)
        }else{
          tone(fly,t,'triangle',195,.19,.17,61)
          air(fly,t+.072,420,2820,duration-.072,.268,duration*.59)
          pass(fly,t+duration*.69,duration*.31,.36,.53)
        }
        break
      }
      case 'debris':{
        const v=limit((projectile?.velocity??3)/6,.1,1)
        const metal=[1,3,7,9].includes(mission)
        report(metal?'plate':'stone',t,atPan,.285*v,.62+random()*.36,0,out)
        report('chip',t+.009,atPan,.169*v,.69+random()*.48,0,out)
        break
      }
      case 'break':
        barrierHit(t,atPan,projectile?.b,true,out)
        break
      case 'intercept':
        if(canister){
          report('plate',t,p,.291,.98*pitch,4030,combat)
          report('chip',t+.027,p*.79,.178,1.06,3990,combat)
          air(combat,t+.018,payload==='smoke'?2010:3460,611,.147,.199,.004,p)
          break
        }
        hiss(4930,1290,.219,.26);ring(159,47,.31,.194);hiss(5800,3270,.208,.13,.052,-p*.68);break
      case 'deploy':if(canister)deploy(t,p,projectile,pitch);break
      case 'reinforce':reinforce(t,p,projectile?.surface,projectile);break
      case 'block':
        if(broken)collapse(t,p,projectile.surface)
        else if(projectile?.u||projectile?.surface==='field'){
          hiss(873,4200,.173,.279)
          ring(790,220,.216,.173,0,p,'triangle')
          ring(1300,517,.267,.076,.034,-.45*p)
        }else{
          const [body,speed,edge]=barriers[projectile?.surface]??barriers.steel
          report(body,t,p,.47,speed,edge*2.2)
          ring(143,53,.22,.25);hiss(edge,790,.137,.31)
        }
        break
      case 'damage':armorHit(t,p,projectile?.impact,pitch);break
      case 'medkit':medkit(t,p,projectile?.stored,pitch);break
      case 'heal':heal(t+.061);break
      case 'switch':
        // Liberación del seguro, giro sobre el arnés y asiento del retén.
        hiss(5100*pitch,1560,.041,.235,.002,-.19)
        hiss(515,1280,.192,.15,.026,.12,.051)
        ring(192*pitch,115,.106,.142,.115,.18,'sub')
        hiss(3170,940,.078,.205,.123,.17)
        ring(1330*pitch,1270*pitch,.094,.035,.129,.15,'bell');break
      case 'cover':
      case 'uncover':{
        const enter=name==='cover',side=enter?-.13:.15
        const [body,speed,edge]=barriers[projectile?.surface]??barriers.steel
        // Al bajar, la mano apoya al final del roce. Al salir, suelta primero.
        report(body,t+(enter?.056:0),side,enter?.194:.076,speed*.86,edge)
        if(enter){
          hiss(edge*.76,470,.271,.25,0,side,.032)
          ring(166,67,.228,.194,.056)
        }else hiss(570,edge*.94,.152,.143,0,side,.039)
        break
      }
      case 'reload':
        stems.one('latch',panel,t,-.11,.32,.89)
        stems.one('slide',panel,t+.085,.18,.35,1.22)
        hiss(6160,821,.091,.28,0,-.13);hiss(3790,590,.11,.28,.066,.15);ring(236,113,.141,.169,.074);break
      case 'squad':
        dip(.34,.71)
        support={slot:projectile?.slot,side:(projectile?.side??Math.sign(p))*.81,target:p,u:projectile?.u,
          end:t+limit(projectile?.duration??.54,.1,1.3),at:t}
        volley()
        break
      case 'snap':
        if(projectile?.aux){
          // El freno de emergencia traba el carril en el dintel real.
          report('servo',t,p,.193,.73,4010,combat)
          report('plate',t+.056,p,.18,.66,2680,combat)
        }else{
          hiss(5920,1447,.116,.191);ring(1370,837,.107,.103,0,p,'triangle');ring(544,130,.165,.122,.031)
        }
        break
      case 'zero':
        // Microservo a un lado del casco y resonancia corta de la carcasa.
        hiss(3400,690,.128,.154,.008,-.34)
        ring(492*pitch,1038,.156,.051,.015,-.31,'reed')
        ring(1469,1440,.163,.046,.115,-.21,'bell')
        hiss(4400,1950,.067,.075,.131,-.2);break
      case 'radio':
        dip(.97,.37)
        hiss(3760,1920,.034,.107)
        hiss(1530,820,.157,.106,.016)
        hiss(4680,2350,.046,.091,.059)
        ring(1082,1012,.062,.049,.051,.1,'bell');break
      case 'danger':
        // Aviso doble. Mantener el flanco de la amenaza y abrir espacio
        // en el bus de combate sin tapar el comienzo de un aviso de voz.
        dip(.35,.49)
        for(const d of [0,.143]){
          const base=d?895:694
          hiss(2540,730,.071,.165,d,p)
          ring(base,base*1.106,.149,.122,d+.003,p,'bell')
          ring(base*1.017,base*1.112,.098,.048,d+.009,p*.7)
          ring(169,91,.104,.095,d+.007,p,'sub')
        }
        break
      case 'relocate':
        hiss(654,1723,.113,.14,.014,p)
        ring(198,93,.131,.103,.04,p,'triangle')
        for(const delay of [.17,.39,.64]){ring(104,63,.087,.11,delay,p);hiss(1582,617,.063,.09,delay,p)}
        break
      case 'dispatch':{
        const dock=projectile?.bay,pan=dock?limit(dock.x*.26,-.86,.86):p
        const f=projectile?.kind==='hound'?1.32:projectile?.kind==='drone'?1.6:.93
        ring(812,816,.077,.042,.014,pan)
        hiss(1850,470,.19,.104,.09,pan)
        ring(174*f,64*f,.42,.089,.105,pan,'triangle')
        hiss(524,3160,.23,.064,.138,pan,.05)
        ring(119,53,.12,.135,.515,pan)
        hiss(2790,350,.068,.14,.516,pan)
        break
      }
      case 'unlock':
      case 'crossing':
        doorway(t,p,projectile?.path??world?.exit?.passage?.type,name==='unlock',pitch)
        break
      case 'gate':operate(t,p,projectile??{});break
      case 'wrong':
        dip(.52)
        hiss(2130,270,.217,.148)
        ring(353,206,.26,.143,0,p,'reed')
        ring(290,129,.304,.108,.117,p,'sub')
        hiss(1690,482,.129,.118,.146,p);break
      case 'rescue':
        dip(.28)
        hiss(781,4380,.226,.096,.012,p,.046)
        ring(594,593,.165,.116,0,p,'bell')
        ring(892,895,.274,.106,.095,p*.55,'bell')
        ring(1782,1789,.221,.028,.102,p*.31)
        hiss(2770,1360,.172,.059,.131,p*.51);break
      case 'clear':
      case 'lost':
      case 'win':{
        const win=name==='win',lost=name==='lost'
        if(name==='clear'&&t-confirmedAt<.05){
          // El último mando ya dio su acuse. Dejar oír su recorrido.
          confirmedAt=-1
          break
        }
        dip(win?1.44:.68,.34)
        hiss(lost?3270:665,lost?182:2860,.64,.178,.02,0,.094)
        ring(lost?194:91,lost?38:53,.66,.227)
        ring(lost?609:368,lost?143:832,.23,.129,.143)
        if(win){hiss(610,3650,1.3,.153,.29,0,.45);ring(216,91,.94,.194,.43)}
        break
      }
    }
  }
  return {
    master,play,footsteps:playerFootsteps,ready:Promise.all([weather.ready,musicDirector.ready]),errors:stems.errors,
    ui:consoleFX.cue,
    radio(element){
      ctx.createMediaElementSource(element).connect(voice)
      const engage=()=>{
        if(element.paused)return
        speaking=element
        glide(program.gain,.687,ctx.currentTime,.027)
      }
      const release=()=>{
        if(speaking!==element)return
        speaking=null
        glide(program.gain,1,ctx.currentTime,.235)
      }
      element.addEventListener('playing',engage)
      for(const type of ['ended','pause','error','waiting'])element.addEventListener(type,release)
      return element
    },
    page(id){
      if(id==='home'){
        world=null;field.update(null);carries.clear();shelter(false)
        lastStep=0;walkSector=-1
      }
      weather.backdrop(id);consoleFX.page(id);musicDirector.page(id)
    },
    setVolume(v){
      volume=limit(v)
      field.pause(paused||!volume)
      if(!volume){support=null;carries.clear();closeVent();foley.reset()}
      glide(master.gain,volume,ctx.currentTime,.021)
    },
    update(m,d,g){
      if(g!==world)carries.clear()
      world=g
      field.update(g)
      if(g&&!paused&&volume)foley.update(g)
      if(g)for(const u of g.units)if(u.debrisCue){
        const hit=u.debrisCue
        u.debrisCue=null
        if(!g.reduced)play('debris',g.project(hit.x,0,hit.z).x,0,hit)
      }
      location(Number.isInteger(m)&&m>=0&&m<10?m:10)
      if(!paused&&volume&&carries.size)carrySteps()
      score.danger=limit(d)
      // Un cambio de acústica aislado no debe iniciar una pista sin escena.
      if(g)musicDirector.update(mission,score.danger,g)
      clock()
    },
    pause(on){
      if(!!on===paused)return
      paused=!!on;interrupt();support=null
      field.pause(paused||!volume)
      musicDirector.pause(paused)
      if(paused)foley.reset()
      glide(game.gain,on?0:1,ctx.currentTime,.028)
      if(!on){next=ctx.currentTime+.03;track=ctx.currentTime+.19}
    },
    dispose(){interrupt();weather.dispose();musicDirector.dispose();foley.reset();field.dispose();carries.clear();underlay.forEach(b=>b.src.stop());master.disconnect()}
  }
}

// Un único contexto por juego. La salida permanece abierta durante la pausa,
// con el combate silenciado y la consola en su propio canal.
export function createAudio(){
  let ctx,bus,current,menuId,hidden=false,volume=.74,paused=false,mission=-1,danger=0,disposed=false
  function update(dt,m,d=0,g){mission=m;danger=d;current=g;bus?.update(m,d,g)}
  async function unlock(){
    if(disposed)return false
    try{
      if(!ctx){
        const Audio=window.AudioContext||window.webkitAudioContext
        ctx=new Audio({latencyHint:'interactive'})
        bus=mixer(ctx);bus.setVolume(hidden?0:volume);bus.pause(paused)
        if(menuId)bus.page(menuId)
      }
      if(ctx.state!=='running')await ctx.resume()
      if(disposed)return false
      if(!paused&&current)bus.update(mission,danger,current)
      return ctx.state==='running'
    }catch{return false}
  }
  return {unlock,update,
    get ready(){return bus?.ready.then(()=>bus?.errors)},
    radio(url){return bus?.radio(new Audio(url))},
    page(id){
      menuId=id
      if(id==='home')current=null
      bus?.page(id)
    },
    ui(kind,x){bus?.ui(kind,x)},
    get context(){return ctx},get master(){return bus?.master},get volume(){return volume},
    setVolume(v){volume=limit(v);bus?.setVolume(hidden?0:volume)},
    setHidden(on){hidden=!!on;bus?.setVolume(hidden?0:volume)},
    play(name,x=.5,weapon=0,projectile){bus?.play(name,x,weapon,projectile)},
    footsteps(distance,sector,route,running){bus?.footsteps(distance,sector,route,running)},
    pause(on){paused=!!on;bus?.pause(paused)},
    dispose(){disposed=true;bus?.dispose();bus=null;ctx?.close().catch(()=>{});ctx=null}
  }
}
