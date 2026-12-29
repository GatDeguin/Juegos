// Relative velocity at the struck point, in ring metres per second. The
// glove and the target can come from different clocks (camera and 60 Hz).
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const add=(a,b,k)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
const unit=v=>{
  const n=Math.max(1e-9,Math.hypot(...v))
  return v.map(x=>x/n)
}
const still=[0,0,0]

export function resolveContact(hit,velocity,target=still,active=false){
  const n=hit.normal,relative=add(velocity,target,-1)
  const closing=-dot(relative,n),normalSpeed=Math.max(0,closing)
  const tangent=add(relative,n,closing),tangentSpeed=Math.hypot(...tangent)
  const speed=Math.max(1e-9,Math.hypot(normalSpeed,tangentSpeed))
  const square=normalSpeed/speed,slip=tangentSpeed/speed
  let contact=square<.52?'glance':'clean'
  if(hit.blocked){
    // A glove actively meeting the punch is a clash. A parry must steer
    // across the incoming line, with no credit for simply pulling away.
    const axis=unit(velocity),opposed=-dot(target,axis)
    const lateral=Math.hypot(...add(target,axis,opposed))
    const clash=active&&hit.zone==='glove'&&opposed>.72&&opposed>lateral*.7&&
      -dot(velocity,n)>.45&&dot(target,n)>.35
    const parry=lateral>.85&&lateral>Math.abs(opposed)*.85&&dot(target,n)>-.32
    contact=clash?'clash':parry?'parry':'guard'
  }
  // Limit tangential impulse to sliding friction. The original direction
  // remains available for the glove, while the target recoils along the
  // resultant. A fast brush cannot pull the head along the whole arc.
  const grip=hit.zone==='glove'?.46:hit.blocked?.31:.36
  const shear=Math.min(tangentSpeed,grip*normalSpeed)
  const reaction=unit(add(n.map(x=>-x*normalSpeed),unit(tangent),shear))
  return {contact,zone:hit.zone,square,slip,normalSpeed,tangentSpeed,
    deflect:contact==='parry',reaction,transferSpeed:Math.hypot(normalSpeed,shear)}
}

// Inferred contacts for button controls have no sampled surface motion.
export function buttonContact(high,blocked,speed,square=1){
  const slip=Math.sqrt(Math.max(0,1-square*square))
  return {contact:blocked?'guard':'clean',zone:blocked?'glove':high?'head':'body',
    square,slip,normalSpeed:speed*square,tangentSpeed:speed*slip,deflect:false}
}
