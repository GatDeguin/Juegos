// All times in seconds of exercise time. The input window used for
// scoring is independent of the 68 ms trip from guard to leather.
export const gloveTravel=.068
const clamp=x=>Math.min(1,Math.max(0,x))

// Signed travel from vertical, in units of the actual board angle.
// After three reflections the free oscillation decays below the board.
function flight(shot,time){
 const p=Math.max(0,(time-shot.contact)/shot.period)
 const x=(3*p)%2,decay=Math.exp(-4*Math.max(0,p-1))
 const up=x<.5||x>=1.5
 const wave=(x<.5?2*x:x<1.5?2-2*x:2*x-4)*decay
 const speed=((up?6:-6)*decay-(p>1?4*wave:0))/shot.period
 return {wave,speed}
}

// Keep at most one incoming segment. Repeated taps never build a chain
// retaining earlier exercises, poses or callbacks.
export function speedShot(tap,period,previous=null,time=tap.when){
 const when=Math.max(tap.when,time)
 const {key,power=1}=tap
 const shot={when,contact:when+gloveTravel,key,power,period:tap.period||period,contacts:[]}
 if(previous&&when>=previous.contact){
  const {wave,speed}=flight(previous,when)
  const start={wave,speed,key:previous.key,power:previous.power,when:previous.when}
  // A near-board swing can finish the outgoing leg before coming
  // back to meet the new glove. Reserve at least half the approach
  // for that return instead of teleporting off the board.
  const i=Math.max(0,Math.ceil(3*(when-previous.contact)/previous.period-.5))
  const next=previous.contact+previous.period*(i+.5)/3
  if(i<3&&next>when+1e-9&&next<=shot.contact&&speed*wave>0){
   start.board=when+Math.min(next-when,gloveTravel*.5)
   shot.contacts.push({at:start.board,kind:'board',key:start.key,power:start.power,index:i})
  }
  shot.start=start
 }
 shot.contacts.push({at:shot.contact,kind:'tap',key,power,index:0})
 for(let i=0;i<3;i++)shot.contacts.push({
  at:shot.contact+shot.period*(i+.5)/3,kind:'board',key,power,index:i
 })
 return shot
}

export function speedSwing(shot,time){
 if(!shot)return 0
 if(time>=shot.contact)return flight(shot,time).wave
 const a=shot.start
 if(!a)return 0
 const u=clamp((time-shot.when)/gloveTravel)
 if(a.board){
  const limit=Math.sign(a.wave),span=a.board-shot.when
  if(time>=a.board)return limit*(shot.contact-time)/(shot.contact-a.board)
  const f=u*gloveTravel/span
  return a.wave+a.speed*span*f+(limit-a.wave-a.speed*span)*f*f
 }
 // A cubic approach preserves the incoming angular velocity. In a
 // regular series the old flight already reaches centre on the beat,
 // so the cubic reduces to that same straight segment.
 const b=Math.max(-1,Math.min(1,a.wave+a.speed*gloveTravel/3)),r=1-u
 return r*((r*r+u*u)*a.wave+3*u*r*b)
}

// The swivel turns with the arc instead of flipping all 13 degrees
// at once when the incoming glove is on the opposite side.
export function speedYaw(shot,time){
 const from=shot?.start?.key==='L'?.115:-.115
 if(!shot)return from
 const to=shot.key==='L'?.115:-.115
 const u=clamp((time-shot.when)/gloveTravel)
 return from+(to-from)*u*u*(3-2*u)
}

// Let the previous hand finish withdrawing while the next one travels.
// A double with the same glove starts from that partial withdrawal.
export function speedHands(shot,time){
 if(!shot)return [0,0]
 const age=time-shot.when,previous=shot.start
 const reach=clamp(Math.min(age/gloveTravel,(.29-age)/(.29-gloveTravel)))
 const arms=shot.key==='L'?[reach,0]:[0,reach]
 if(previous&&age<gloveTravel){
  const past=clamp((.29-(time-previous.when))/(.29-gloveTravel))
  const i=previous.key==='L'?0:1
  if(shot.key===previous.key)arms[i]+=past*(1-reach)
  else arms[i]=past*(1-reach*reach*(3-2*reach))
 }
 return arms
}
