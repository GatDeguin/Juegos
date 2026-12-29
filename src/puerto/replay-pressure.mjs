import {contactMs,freezeMs,insertMs,movingMs,fractureRhythm,resonantBends} from '../vision/impact-replay.mjs'

const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
export const replayMix=Object.freeze({
  room:.10213,weight:.21186,load:.14062,grain:.77422,carry:.66743,soft:.10878
})

// The close-up is projected from the insert camera. Distances are metres
// in that camera, never pixels or positions from the player's POV.
function surface(shot){
  const {hit}=shot,body=!hit.high,jaw=!body&&hit.technique===1024
  const z=Number.isFinite(shot.soundDepth)?clamp(shot.soundDepth,.77,1.77):1.14
  const speed=clamp(hit.square??1)
  const near=clamp(1.15/z,.71,1.16)
  return {body,jaw,speed,near,pitch:clamp(.92+.085*near,.94,1.05)}
}

// Both damped modes advance with positive phase. A single interpolated
// turn keeps the release off the critical path of the shutter frame.
const table=Float32Array.from({length:4097},(_,i)=>Math.sin(i*(2*Math.PI/4096)))
function sine(phase){
  const turn=phase*(4096/(2*Math.PI)),step=turn|0,index=step&4095
  return table[index]+(turn-step)*(table[index+1]-table[index])
}

// A short, damped response to compression. Each impulse excites only
// two modes and a band of friction noise. The propagation follows the
// three root times and the taper of the visual branches in fisuras.js.
// Render once when the anatomical view opens; no frame loop or timer.
function pressure(ctx,shot,pos,shape,mix){
  const rate=24000,span=freezeMs*.001
  const buf=ctx.createBuffer(2,Math.ceil(.948*span*rate),rate)
  const left=buf.getChannelData(0),right=buf.getChannelData(1)
  const {body,jaw,speed,near,pitch}=shape
  const {hit,study,fracture}=shot
  let seed=(hit.frame|0)^((hit.technique||0)<<12)^(hit.side*0x51a3)^(study.index*0x9125)
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const root=body?72:jaw?108:139
  const density=.79+.21*speed
  const twist=(hit.side<0?-1:1)*(body?.21:jaw?.116:.155)
  function pulse(time,weight,mode,decay,grain,sweep,pan,attack,ring=1,stereo){
    const origin=Math.round(span*time*rate),count=Math.min(buf.length-origin,Math.ceil(decay*7*rate))
    if(count<1)return
    const angle=(1+clamp(pos+(stereo??twist*pan),-.86,.86))*Math.PI*.25
    const gain=weight*density*near
    const L=Math.cos(angle)*gain,R=Math.sin(angle)*gain
    const step=2*Math.PI*mode*pitch/rate
    const damp=Math.exp(-1/(decay*rate)),release=Math.exp(-1/(.012*rate))
    const lp=1-Math.exp(-2*Math.PI*grain*near/rate)
    const hp=1-Math.exp(-2*Math.PI*.19*grain/rate)
    const rise=1/(rate*attack)
    // Keep the seeded stream local while the response rings. Restore
    // its exact unsigned state before choosing the next visible branch.
    let lo=0,mid=0,phase=0,tail=1,load=1,state=seed|0
    for(let j=0;j<count;j++){
      state=(Math.imul(state,1664525)+1013904223)|0
      mid+=lp*((state>>>0)/2147483648-1-mid)
      lo+=hp*(mid-lo)
      phase+=step*(1+sweep*load)
      const resonant=.58*sine(phase)+.29*sine(phase*1.86+.28)
      const x=(resonant*ring+mix.grain*(mid-lo)*2.1)*tail*Math.min(1,j*rise,(count-j)/80)
      left[j+origin]+=x*L
      right[j+origin]+=x*R
      tail*=damp;load*=release
    }
    seed=state>>>0
  }
  if(fracture){
    const g=mix.load,grain=body?1540:jaw?2280:3010
    // Keep the three trunk times tied to branchMap. Change the
    // mechanical response between them. A hinge releases twice, the
    // arch scatters early and the loaded rib bends back more slowly.
    const {fork,cross}=fractureRhythm(hit,study)
    const flex=.943+.124*random()
    if(body){
      pulse(.006,.97,root*flex,.062,grain*.46,1.53,0,.0032)
      pulse(fork,.56,root*1.27,.046,grain*.774,.97,-.52,.0021)
      pulse(cross,.424,root*.886,.051,grain*.56,.73,.72,.0042)
      pulse(.036,.403,root*.73,.186,417,.29,.29,.068,.34)
      pulse(.29,.248,106,.151,728,.27,-.46,.096,.088)
    }else if(jaw){
      pulse(.006,.96,root*flex,.029,grain*.65,1.51,0,.00127)
      // A very short answering clack under the mouthguard, then
      // a quieter creak as the angular acceleration changes sign.
      pulse(.018*flex,.436,390,.011,grain*1.67,1.18,-.37,.0011,.38)
      pulse(fork,.635,root*1.77,.018,grain,1.07,-.55,.0017)
      pulse(cross,.28,root*1.27,.023,grain*.87,1.48,.69,.0034)
      pulse(.047,.364,root*.85,.149,grain*.299,.64,.34,.026,.45)
    }else{
      pulse(.006,.95,root*flex,.036,grain*.58,1.12,0,.0017)
      pulse(.032*flex,.342,421,.012,grain*1.2,.82,.58,.0014,.55)
      pulse(fork,.448,root*1.51,.023,grain,.88,-.51,.0029)
      pulse(cross,.34,root*1.2,.026,grain*.84,.97,.73,.0038)
      pulse(.064,.34,root*.69,.154,grain*.35,.55,.39,.037,.33)
    }
    // Unequal side branches, strongest at the trunk. Their attack
    // softens along the moving front instead of repeating the punch.
    for(const {t,strength,x,stereo} of resonantBends(shot.bends,hit,study)){
      const stress=clamp(.79*strength,.31,1.07)
      const decay=(body?.015:jaw?.0045:.007)+.008*random()
      const accent=stress*(.58+.58*random())
      const load=mix.carry*(1-(body?.671:.714)*t)*(.277+.863*accent)
      pulse(t,load,root*(2.62+2.09*random()),decay,
        grain*(1.42-.64*t),.7+random(),2*x,(body?.0026:.001)+.0026*t,body?.55:.38,stereo)
    }
    return {buf,gain:g}
  }
  // Tissue deforms continuously. Use a slower, darker pulse with no
  // brittle branches, including when a suspected fissure was rejected.
  pulse(.004,1,root*.81,.087,body?510:795,1.06,0,.015)
  pulse(.107,.64,root*.6,.095,body?390:639,.52,.49,.028)
  pulse(.308,.23,root*.73,.102,375,.62,-.27,.061)
  return {buf,gain:mix.soft}
}

export function startRoom(audio,group,shot,at,k,pos,mix=replayMix){
  const seconds=(shot.scan?insertMs:movingMs)*.001
  const room=audio.m.bus(group.bus)
  audio.m.level(audio.focus,.13,.044)
  // Only the audience recedes; the clock, instructions and speech keep
  // their normal mix. Fade back through the release of the same insert.
  room.gain.setTargetAtTime(.56,at+contactMs*.001,.085)
  if(shot.scan)room.gain.setTargetAtTime(.29,at+shot.study.start*.001,.104)
  audio.sample(audio.bank?.stands||audio.m.samples.room,at,mix.room*k,.54,-pos*.24,seconds,0,{bus:room,voices:group.voices})
  audio.m.noise(at,476,167,contactMs*.001,.14*k,pos*.34,group.bus,.042,.73)
  return seconds
}

export function slowLoad(audio,group,shot,at,k,pos,mix=replayMix){
  const shape=surface(shot)
  const {body,jaw,near,speed,pitch}=shape
  const pressure=mix.weight*k*near*(.65+.35*speed),front=pos*.68
  // Preserve the short leading edge at near-natural speed. Stretch the
  // loading, crease and release separately: slowing the entire recording
  // stretched its room tail into the foreground on every type of hit.
  const recorded=audio.recorded(at,k*(body?.318:.398),pitch*(body?.73:jaw?.89:.98),
    front,body?.17:.131,0,group)
  const leather=(recorded?1:1.2)*k
  audio.material(body?'cushion':'seam',at,leather*(body?.446:.483),
    (body?.79:jaw?.86:1)*pitch,front,0,group)
  audio.material(body?'chest':'bone',at+(body?.014:.006),pressure*(body?2.57:1.94),
    (body?.76:jaw?.84:.94)*pitch,front*.78,0,group)
  audio.material(body?'fill':'cushion',at+(body?.039:.021),pressure*(body?1.67:1.19),
    (body?.715:jaw?.76:.826)*pitch,front*.54,0,group)
  audio.material('load',at+(body?.021:jaw?.012:.011),pressure*(body?2.68:3.19),
    (body?.82:jaw?.936:.98)*pitch,front*.45,0,group)
  audio.material(body?'wrap':'skid',at+(body?.099:.044),pressure*(body?.96:.71),
    (body?.59:.65)*pitch,pos*.81,0,group)
  // Draw the first breath and the strain of the leather into the slow
  // shot. No extra impact, and no echo scheduled beyond a skipped take.
  if(body){
    audio.m.noise(at+.105,627,272,.786,.75*pressure,front*.74,group.bus,.113,.72)
    audio.m.noise(at+.155,2210,592,.476,.21*pressure,front*.86,group.bus,.092,.82)
  }else if(jaw){
    audio.material('palm',at+.033,.66*pressure,.724*pitch,front*.72,0,group)
    audio.material('wrap',at+.127,.58*pressure,.57*pitch,pos*.66,0,group)
  }
  // A distant, quiet wall return belongs to this insert's cuttable bus.
  audio.m.noise(at+(body?.142:.126),body?281:586,112,body?.388:.279,
    .39*pressure,-pos*.71,group.bus,.064,.69)
}

export function showInjury(audio,group,shot,at,k,pos,mix=replayMix){
  const {buf,gain}=pressure(audio.ctx,shot,pos,surface(shot),mix)
  // Pan is already encoded separately for each radiating branch.
  audio.sample(buf,at,k*gain,1,0,0,0,group)
}
