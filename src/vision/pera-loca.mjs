// Ring metres, +Z away from Vega. The top cord carries both the preload
// of the lower cord and the weight of the bag. No motion on a cue alone.
const rest=[0,1.659,.724],bottom=.526,top=2.515
const radius=.113,half=.017,mass=.46,dt=1/240
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const norm=a=>Math.sqrt(dot(a,a))
const unit=a=>scale(a,1/Math.max(norm(a),1e-8))
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

// Two stretched elastic lines. Tension acts along each line, with no
// pushing on a slack end. The transverse restoring force grows with throw.
// Use the same four substeps for the playable trajectory and its forecast.
function advance(p,v,settle=false){
  for(let k=0;k<4;k++){
    const x=p[0],z=p[2]-rest[2],r2=x*x+z*z
    const a=top-p[1],b=p[1]-bottom
    const la=Math.sqrt(a*a+r2),lb=Math.sqrt(b*b+r2)
    const ta=Math.max(0,22.21+72*(la-(top-rest[1])))/Math.max(.01,la)
    const tb=Math.max(0,12.40+72*(lb-(rest[1]-bottom)))/Math.max(.01,lb)
    const drag=1.04+.105*norm(v)+(settle?4.8:0)
    v[0]-=((ta+tb)*x+drag*v[0])*dt
    v[1]+=(ta*a-tb*b-9.81-(drag+2.9)*v[1])*dt
    v[2]-=((ta+tb)*z+drag*v[2])*dt
    for(let i=0;i<3;i++)p[i]+=v[i]*dt
  }
}

// A glancing hit can spin the shell without sending it back towards
// the boxer. Only the first approaching extremum can demand a dodge.
function forecast(center,velocity){
  const p=center.slice(),v=velocity.slice()
  if(v[2]<=0)return null
  let peak=p[2]
  for(let age=1;age<=68;age++){
    const before=v[2]
    advance(p,v)
    peak=Math.max(peak,p[2])
    if(before<0&&v[2]>=0){
      const travel=rest[2]-p[2]
      if(age<27||travel<.15||Math.abs(p[0])>.205)return null
      return {age,travel,peak,center:p}
    }
  }
  return null
}

// Fast local flattening of the air bladder. Shared by the rendered shell
// and the supported fist, with no renewed impulse on a held hand.
export function pearLoad(age){
  if(age<0||age>=12)return 0
  if(age<1)return .72+.28*age
  return (1+.46*(age-1))*Math.exp(-.74*(age-1))
}

export class DoubleEnd{
  constructor(){
    this.frame=0
    this.center=rest.slice()
    this.v=[0,0,0]
    this.axis=[0,1,0]
    this.tilt=[0,0,0]
    this.omega=[0,0,0]
    this.twist=0
    this.radius=radius
    this.half=half
    this.anchors=[[0,bottom,rest[2]],[0,top,rest[2]]]
    this.dents=[]
    this.impact=this.threat=this.arrival=null
    this.eta=0
    this.danger=this.returning=this.settle=false
  }
  point(h){return add(this.center,this.axis,h)}
  shape(){
    // Ring keeps the previous shape until the next camera sample.
    const bottom=this.point(-half),top=this.point(half)
    return {bag:true,bottom,top,center:this.center.slice(),pads:[[bottom,top,radius,'head']]}
  }
  step(frame,goal){
    this.frame=frame
    this.goal=goal
    this.threat=null
    const approach=this.v[2]<0
    advance(this.center,this.v,this.settle)
    // Damp the secondary oscillations after the first return. Engage
    // at the turning point, without snapping the bag back into range.
    if(approach&&this.v[2]>=0)this.settle=true
    // Pitch and roll about the swivels, with a slower return for twist.
    for(let i=0;i<3;i++){
      const eq=i===0?-.32*(this.center[2]-rest[2]):i===2?.32*this.center[0]:0
      this.omega[i]-=((this.tilt[i]-eq)*(i===1?17:176)+this.omega[i]*(i===1?3.5:9))/60
      this.tilt[i]+=this.omega[i]/60
    }
    this.axis=unit([-this.tilt[2],1,this.tilt[0]])
    this.twist=this.tilt[1]
    while(this.dents.length&&frame-this.dents[0].frame>=12)this.dents.shift()
    this.danger=!!this.arrival
    this.eta=this.arrival?Math.max(0,this.arrival.frame-frame):0
    this.returning=this.danger&&this.v[2]<0
    if(this.arrival&&!this.eta){
      this.threat={...this.arrival,center:this.center.slice()}
      this.arrival=null
      this.returning=false
    }
  }
  press(h,frame){
    this.frame=frame
    const n=unit(h.normal),lever=add(h.point,this.center,-1)
    const relative=add(scale(h.direction,h.speed??h.power*3.5),this.v,-1)
    const closing=Math.max(0,-dot(relative,n))
    const slip=add(relative,n,closing),tangent=norm(slip)
    const fistMass=3.3+4*(h.transfer||0)
    const impulse=1.26*closing/(1/mass+1/fistMass)
    const drag=Math.min(.4*impulse,.47*mass*tangent)
    const strike=add(scale(n,-impulse),unit(slip),drag)
    const torque=cross(lever,strike)
    // The elastic limit of the ties and compressed cover absorbs excess
    // energy. Retain momentum from a still-moving target on combinations.
    const incoming=this.v
    this.v=add(incoming,strike,1/mass)
    const speed=norm(this.v)
    if(speed>5.55)this.v=scale(this.v,5.55/speed)
    for(let i=0;i<3;i++)this.omega[i]=clamp(this.omega[i]+torque[i]*61,-9,9)
    const strength=clamp(impulse/2.43)
    const hit=this.impact={...h,frame,zone:'head',high:true,mass,point:h.point.slice(),
      impulse,slip:tangent,power:1.55*strength,compression:.022*strength,normal:n,
      angle:this.twist,axis:this.axis.slice(),axial:clamp(dot(lever,this.axis),-half,half),
      dv:add(this.v,incoming,-1),height:lever[1],double:true}
    this.dents.push(hit)
    const pending=forecast(this.center,this.v)
    this.danger=!!pending
    this.eta=pending?.age??0
    this.returning=this.settle=false
    this.arrival=pending&&{...pending,frame:frame+pending.age,hitFrame:frame,side:h.side}
    return hit
  }
  give(touch){
    const hit=touch?.bagContact
    return hit?hit.compression*pearLoad(this.frame-hit.frame):.009*clamp(touch?.power||0)
  }
  squeeze(side){
    const hit=this.dents.findLast(d=>d.side===side)
    return hit?hit.power/1.55*pearLoad(this.frame-hit.frame):0
  }
  support(arm,glove,touch,age){
    const offset=add(arm.fist,this.center,-1)
    const axial=clamp(dot(offset,this.axis),-half,half)
    const radial=add(offset,this.axis,-axial),distance=norm(radial)
    let n=distance>.0001?unit(radial):[0,0,-1]
    let depth=radius+glove-distance
    // A sparse frame can jump right through the centre. Hold to the
    // original side until the bag escapes or the glove has withdrawn.
    if(touch&&age<=5&&dot(n,touch.normal)<.5&&distance<radius+glove+.055){
      n=touch.normal
      depth=radius+glove-dot(radial,n)
    }
    const delta=depth-(touch?this.give(touch):.002)
    if(delta<=0)return arm
    return {...arm,fist:add(arm.fist,n,delta),elbow:add(arm.elbow,n,.36*delta)}
  }
}
