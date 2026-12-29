import {ramp} from './arm.mjs'
const clip=(v,k=1)=>Math.min(k,Math.max(0,v))
function pulse(age,peak,end){
  if(age<=0||age>=end)return 0
  const x=age/peak
  return x*Math.exp(1-x)*(1-ramp(age,end*.6,end))
}

// A single cue for the ear and the eye. The target can be leaning past
// the centre of the ring, so measure the struck side in its own frame.
// 0 temple, 1 hard frontal, 2 lost focus, 3 lateral drag, 4 winded.
// Only use the fight clock. No presentation choice advances the combat RNG.
export function sightCue(hit,center,move,previous){
  if(!hit||hit.blocked||hit.deflect||hit.contact&&hit.contact!=='clean'||hit.force<=0)return null
  const dx=(hit.point?.[0]??0)-(center?.[0]??0)
  const side=Math.abs(dx)>.014?Math.sign(dx):hit.side<0?-1:1
  const frame=hit.frame,elapsed=frame-(previous?.frame??-1000)
  const lightAt=previous?.lightAt??-1000,earAt=previous?.earAt??-1000
  const force=clip((hit.force??.86)/1.2)*(.72+.28*clip(hit.square??1))*(.61+.39*ramp(elapsed,12,34))
  const sideOn=move===2||move===5||Math.abs(hit.reaction?.[0]||0)>.61
  let id=4
  if(hit.high){
    if(sideOn){
      id=move===5?3:0
      if(id===previous?.id)id=3-id
      if(id===0&&(force<.54||frame-earAt<480))id=3
    }else{
      id=(move===4||force>.83)&&force>.62?1:2
      if(id===1&&(frame-lightAt<120||elapsed<35))id=2
    }
  }
  return {id,side,force,frame,lightAt:id===1?frame:lightAt,earAt:id===0?frame:earAt}
}

// All times are fractional simulation ticks, including the presentation of a
// third knockdown. Camera response is independent of the renderer frame rate.
// No random shake, no periodic flashes, no writes to fight or tracking state.
export function impactSight(f,phase=0,intensity=1,flashes=true,floorFrame=28){
  const hit=f?.duel?.homeHit,fall=f?.state==='count'&&f.down==='player'
  if(!(intensity>0)||!hit&&!fall||f.lost||f.replayShot)return null
  if(!fall&&(f.state&&f.state!=='fight'||hit.frame<=f.duel.sightCutoff))return null
  const age=(fall?f.player.t:f.frame-hit.frame)+phase
  if(age<0||age>=(fall?floorFrame+106:39))return null
  const high=hit?.high!==false,guard=!!hit?.blocked,brush=hit?.contact==='glance'
  const cue=!fall&&!guard&&!brush&&hit?.pov
  const [x,y,z]=hit?.reaction||[-.32*(hit?.side||1),0,-.94]
  const side=hit?.side||1
  const full=clip(intensity)
  const strength=full*clip(hit?.force??.86,1.34)*(guard?(hit.deflect?.085:.18):brush?.2:1)
  const eyes=guard||brush?0:strength*(high?1:.32)
  const angle=x*.82-side*.29
  const kick=strength*(pulse(age,2.65,13)-.21*pulse(age-6,3.85,14))
  const settle=strength*pulse(age-.75,4.35,19)
  const canvas=fall?age-floorFrame:-200
  const landing=full*pulse(canvas,2.35,13)
  const faint=fall?full*ramp(age,3,19)*(1-ramp(canvas,6,99)):0
  const drift=(faint*.88+eyes*.22*pulse(age-3,8,36))*(1-clip(f.rise||0))
  const spin=Math.sin(age*.127+.56)*drift
  const stun=eyes*pulse(age,3.6,20)
  // Leave room to see the next hand. A knockdown uses its own landing
  // reflex, never an overlay inherited from the previous exchange.
  const id=cue?cue.id:-1,amount=cue?full*cue.force:0
  const blink=clip((cue?amount*(high?.47:.16):eyes*.66)*pulse(age-1.25,2.3,8.6)+
    (fall?.71*full*pulse(age-3.25,3.7,13):0)+.88*landing,.96)
  const soften=id===2?amount*pulse(age,5.1,35):0
  const blur=clip((cue?stun*.26+.85*soften:stun*.89)+faint*.7+.6*landing+drift*.22)
  const flash=id===1?amount*.22*pulse(age+.18,1.12,4.2):0
  return {
    lateral:.062*kick*x+.021*spin,
    lift:(high?.045*y:.012*y-.049)*kick-.009*settle-.036*landing,
    back:Math.max(0,-z)*(.084*kick+.026*settle),
    yaw:-.116*angle*kick-.021*spin,
    roll:-.074*angle*kick+.034*spin+.041*side*landing,
    pitch:(high?.063+.075*y:-.093)*kick-.074*landing+.013*drift*Math.cos(.105*age),
    blur,blink:flashes?blink:.24*blink,
    flash:flashes?flash:0,
    split:cue?(id===3?cue.side*amount*.0145*pulse(age,4.1,23):0):
      ((high?angle:side)*.44*stun+.65*spin)*.013,
    ear:id===0?cue.side*amount*pulse(age,5.35,31):0,
    gray:id===1?amount*.65*pulse(age-1.25,6.1,32):0,
    wind:id===4?amount*pulse(age,6.45,38):0,
    soften
  }
}
