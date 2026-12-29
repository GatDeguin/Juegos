// SI units, +Z into the gym. The harness constrains the upper attachment
// only. The filling can rock independently of the suspension and rotate.
const radius=.196, half=.60, chain=.62
const dt=1/240
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
const norm=a=>Math.sqrt(dot(a,a))
const unit=a=>scale(a,1/Math.max(norm(a),1e-9))
const pulse=[.04,.12,.18,.21,.19,.14,.08,.04]
// Same compression curve for the surface and the glove supporting it.
// The impact is available to the arm solver from the following tick.
export function leatherLoad(t){
  if(t<0||t>20)return 0
  if(t<2)return t===0?.68:.94
  const release=t-2
  return (1+.339*release)*Math.exp(-.38*release)
}
export class BagMechanics{
  constructor(kg=40){
    this.mass=[25,40,60].includes(kg)?kg:40
    this.inertia=this.mass*(3*radius**2+4*half**2)/12
    this.polar=.5*this.mass*radius**2
    this.hanger=[0,2.64,.825]
    this.anchor=this.hanger
    this.center=[0,1.42,.825];this.axis=[0,1,0]
    this.v=[0,0,0];this.omega=[0,0,0];this.spin=0;this.twist=0
    this.dents=[]
  }
  get offset(){return [this.center[0],this.center[2]-this.anchor[2]]}
  get velocity(){return [this.v[0],this.v[2]]}
  get direction(){return scale(this.axis,-1)}
  point(height){return add(this.center,this.axis,height)}
  // The foam trainer pivots on a weighted base. A narrow head, torso and
  // transverse shoulder pad replace the suspended bag's collision volume.
  trainer(){
    this.dummy=true
    this.anchor=[0,.69,.764]
    this.center=this.pointFromBase()
    this.inertia=this.mass*.54
  }
  pointFromBase(){return add(this.anchor,this.axis,.73)}
  shape(){
    if(this.dummy){
      const y=this.axis,x=unit(cross(y,[0,0,1])),z=cross(x,y)
      const right=add(scale(x,Math.cos(this.twist)),z,Math.sin(this.twist))
      const shoulder=this.point(.014)
      return {bag:true,bottom:this.point(-.426),top:this.point(.426),center:this.center,pads:[
        [this.point(.207),this.point(.276),.13,'head'],
        [this.point(-.303),this.point(-.033),.161,'body'],
        [add(shoulder,right,-.153),add(shoulder,right,.153),.109,'body']
      ]}
    }
    return {bag:true,bottom:this.point(-.426),top:this.point(.426),center:this.center}
  }
  // A sustained glove is a compliant support. Its pressure can slow a
  // returning bag without generating punch events or repeating a score.
  give(touch){
    const impact=touch.bagContact
    return impact?impact.compression*leatherLoad(this.frame-impact.frame):touch.power*.024
  }
  // Each glove follows its own dent, including two hits on the same tick.
  // Release with the leather instead of stretching past the resting shape.
  squeeze(side){
    const hit=this.dents.findLast(d=>d.side===side)
    return hit?hit.power/1.55*leatherLoad(this.frame-hit.frame):0
  }
  support(arm,glove,touch,age){
    const {mass,inertia}=this
    const offset=add(arm.fist,this.center,-1)
    const h=Math.max(-.426,Math.min(.426,dot(offset,this.axis)))
    let armAxis=scale(this.axis,h),distance=Infinity,r=radius
    if(this.dummy)for(const [a,b,size] of this.shape().pads){
      const axis=add(b,a,-1),delta=add(arm.fist,a,-1)
      const u=Math.min(1,Math.max(0,dot(delta,axis)/dot(axis,axis)))
      const nearest=add(add(a,this.center,-1),axis,u)
      const d=norm(add(offset,nearest,-1))
      if(d-size<distance-r){distance=d;r=size;armAxis=nearest}
    }
    const radial=add(offset,armAxis,-1)
    distance=norm(radial)
    const overlap=r+glove-distance
    if(overlap<=0)return arm
    let n=distance>.0001?unit(radial):[0,0,-1]
    let depth=overlap
    // Do not let a sparse video sample flip an extended fist through
    // the centre line on the very next frame after a swept contact.
    if(touch&&age<=8&&dot(n,touch.normal)<.52){
      n=touch.normal
      depth=r+glove-dot(n,radial)
    }
    // The impulse is ending, but the filling is still compressed. Take
    // up sustained pressure gradually without forcing the wrist back at
    // the end of the punch or giving a light brush an instant 8 mm dent.
    const u=touch?Math.max(0,Math.min(1,(age-5)/5)):1
    const hold=u*u*(3-2*u)
    const give=Math.max(touch?this.give(touch):0,.008*hold)
    const correction=Math.max(0,depth-give)
    if(hold>0&&correction>0){
      const speed=dot(n,add(this.v,cross(this.omega,armAxis)))
      const support=hold*Math.min(57,Math.max(0,correction*740+speed*75))/60
      this.v=add(this.v,n,-support/mass)
      this.omega=add(this.omega,cross(armAxis,n),-support/inertia)
    }
    return {fist:add(arm.fist,n,correction),elbow:add(arm.elbow,n,correction*.36)}
  }
  strike(h,d,height,angle,correct){
    const {mass,inertia,polar}=this
    const normal=unit(h.normal),speed=h.speed??h.power*3.5
    const velocity=this.dummy?cross(this.omega,scale(this.axis,.73)):this.v
    const surface=add(velocity,cross(add(this.omega,this.axis,-this.spin),d))
    const relative=add(scale(h.direction,speed),surface,-1)
    const closing=Math.max(0,-dot(relative,normal))
    const fistMass=3.25+4.4*(h.transfer||0)
    const inverse=n=>{
      const lever=cross(d,n),yaw=dot(lever,this.axis)
      return 1/fistMass+1/mass+(dot(lever,lever)-yaw*yaw)/inertia+yaw*yaw/polar
    }
    // Inelastic normal collision. Friction can pull the hide around the
    // filling, but a brush must not accelerate it like a square punch.
    const j=1.115*closing/inverse(normal)
    const slip=add(relative,normal,closing),tangent=unit(slip)
    const shear=Math.min(.49*j,norm(slip)/inverse(tangent))
    const impulse=add(scale(normal,-j),tangent,shear)
    const turn=cross(d,impulse),yaw=dot(turn,this.axis)
    const strength=Math.min(1,j/19)
    const hit={frame:this.frame,mass,side:h.side,point:h.point,height,angle,correct,dummy:!!this.dummy,zone:h.zone,
      power:strength*1.55,impulse:j,compression:Math.min(.054,.0029*j),slip:norm(slip),
      dv:scale(impulse,1/mass),dw:scale(add(turn,this.axis,-yaw),1/inertia),
      ds:-yaw/polar,step:0}
    this.dents.push(hit)
    return hit
  }
  simulate(){
    const {mass,inertia}=this
    for(let k=0;k<4;k++){
      for(const hit of this.dents){
        if(hit.step>=pulse.length)continue
        const weight=pulse[hit.step++]
        this.v=add(this.v,hit.dv,weight)
        this.omega=add(this.omega,hit.dw,weight)
        this.spin+=hit.ds*weight
      }
      if(this.dummy){
        // Convert the linear impulse into torque around the anchored stem.
        // Restore at 240 Hz so a slow video frame cannot change the rebound.
        const lever=scale(this.axis,.73)
        this.omega=add(this.omega,cross(lever,this.v),mass/inertia)
        const restoring=cross(this.axis,[0,1,0])
        this.omega=scale(add(this.omega,restoring,93*dt),Math.exp(-6.8*dt))
        this.omega=add(this.omega,this.axis,-dot(this.axis,this.omega))
        this.axis=unit(add(this.axis,cross(this.omega,this.axis),dt))
        this.center=this.pointFromBase()
        this.v=[0,0,0]
        this.spin-=(45*this.twist+7.2*this.spin)*dt
        this.twist+=this.spin*dt
        continue
      }
      this.spin-=(5.1*this.twist+2.65*this.spin)*dt
      this.twist+=this.spin*dt
      this.v[1]-=9.81*dt
      this.v=scale(this.v,1-dt*(1.18+.24*norm(this.v)))
      this.omega=scale(this.omega,1-dt*3.25)
      // Remove radial velocity at the attachment. Chain tension exerts
      // both a force at the centre of mass and a torque about that centre.
      const arm=scale(this.axis,half),n=unit(add(this.point(half),this.anchor,-1))
      const lever=cross(arm,n)
      const lambda=-(dot(this.v,n)+dot(this.omega,lever))/(1/mass+dot(lever,lever)/inertia)
      this.v=add(this.v,n,lambda/mass)
      this.omega=add(this.omega,lever,lambda/inertia)
      this.center=add(this.center,this.v,dt)
      this.axis=unit(add(this.axis,cross(this.omega,this.axis),dt))
      const rope=add(this.point(half),this.anchor,-1)
      this.center=add(this.center,unit(rope),chain-norm(rope))
    }
    while(this.dents.length&&this.frame-this.dents[0].frame>20)this.dents.shift()
  }
}
