// A single frame of the existing dialogue analyser drives both portraits.
// Only scalar filter state survives the frame. No microphone or second decoder.
const states=new WeakMap()
const frequencies=[375,563,750,938,1170,1450,1730,2010,2290,2570,2850,3350,4400]
const factors=new Float64Array(frequencies.length)
const power=new Float64Array(frequencies.length)
let windowed=new Float32Array(0),hann=new Float32Array(0),lastRate=0
const clamp=x=>Math.min(1,Math.max(0,x))
function ramp(x,a,b){
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}

// Short overlapping bands estimate openness and rounding. These are
// continuous acoustic cues, not a phoneme recognizer or a timed transcript.
export function speechTarget(level,pcm,hz=48000,out={}){
  const energy=clamp(level||0)
  out.energy=energy
  let opening=.58,rounding=0
  if(energy>.022&&pcm?.length>=128){
    const n=pcm.length
    if(n!==hann.length){
      windowed=new Float32Array(n);hann=new Float32Array(n)
      for(let i=0;i<n;i++)hann[i]=.5-.5*Math.cos(2*Math.PI*i/(n-1))
    }
    if(hz!==lastRate){
      for(let j=0;j<factors.length;j++)factors[j]=2*Math.cos(2*Math.PI*frequencies[j]/hz)
      lastRate=hz
    }
    let bias=0
    for(let i=0;i<n;i++)bias+=pcm[i]
    bias/=n
    for(let i=0;i<n;i++)windowed[i]=(pcm[i]-bias)*hann[i]
    for(let j=0;j<factors.length;j++){
      const k=factors[j]
      let a=0,b=0
      for(let i=0;i<n;i++){
        const v=windowed[i]+k*a-b
        b=a;a=v
      }
      power[j]=Math.max(0,a*a+b*b-k*a*b)
    }
    windowed.fill(0)
    const [low,v1,v2,v3,h1,h2,h3,h4,h5,h6,h7,b1,b2]=power
    const first=low+v1+v2+v3
    const middle=h1+h2+h3,high=h4+h5+h6+h7
    const upper=middle+high+b1+b2
    if(first+upper>1){
      const aperture=(v1*.28+v2*.79+v3)/(first+1)
      const narrow=(high+.02*first)/(middle+high+.055*first+1)
      const hiss=(b1+b2)/(upper+first+1)
      opening=(.28+.72*ramp(aperture,.09,.68))*(1-.72*ramp(hiss,.14,.51))
      rounding=(1-2*ramp(narrow,.11,.68))*(1-.48*opening)
    }
  }
  const voice=ramp(energy,.017,.275)
  out.open=voice*opening*(.69+.31*energy)
  out.round=voice*rounding
  return out
}

// Attack, release, lip rounding and stress in seconds. Calibrated on
// chapters 1–8 with test-pulso-diccion.mjs --all --optimize.
const kinetics=[.01681,.01573,.01465,.01369]
export function articulate(p,target,dt,k=kinetics){
  const jawTime=target.open>p.open?k[0]:k[1]
  // Two coupled first-order stages, integrated exactly for variable dt.
  // The leading stage lets the lips stop without snapping shut on a dip.
  const a=dt/jawTime,b=dt/k[2],c=dt/k[3]
  const ea=Math.exp(-a),eb=Math.exp(-b),ec=Math.exp(-c)
  const x=(p.leadOpen||0)-target.open,y=(p.leadRound||0)-target.round,z=(p.leadEnergy||0)-target.energy
  p.open=target.open+(p.open-target.open+x*a)*ea
  p.round=target.round+(p.round-target.round+y*b)*eb
  p.energy=target.energy+(p.energy-target.energy+z*c)*ec
  p.leadOpen=target.open+x*ea
  p.leadRound=target.round+y*eb
  p.leadEnergy=target.energy+z*ec
  return p
}

const still=Object.freeze({open:0,round:0,energy:0})
export function diccion(cut){
  if(!cut||cut.award||!cut.line)return still
  const t=cut.t??cut.elapsed??cut.speechTime??0
  let state=states.get(cut)
  if(!state||state.index!==cut.index||state.line!==cut.line||t<state.t){
    state={index:cut.index,line:cut.line,t:t-1/60,pose:{...still},target:{}}
    states.set(cut,state)
  }
  if(t===state.t)return state.pose
  const time=t-state.t
  state.t=t
  // nextLine can be issued after frame() sampled the preceding speaker.
  const goal=speechTarget(cut.elapsed===0&&cut.speechTime>0?0:cut.level,cut.speechPCM,cut.speechHz,state.target)
  return articulate(state.pose,goal,time)
}
