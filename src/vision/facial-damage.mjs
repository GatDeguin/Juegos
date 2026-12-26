// Cosmetic history lives for the bout, including rests and counts. Only
// scoring events write it. Seeking a tape rebuilds it from the same impacts.
// Coordinates are in the head's unscaled atlas, before skinning.
const clip=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const smooth=x=>clip(x)**2*(3-2*clip(x))
const pair=(x,y,width,height,threshold)=>[-1,1].map(s=>[s*x,y,width,height,threshold])
export const regions=[
  ...pair(.364,8.286,.218,.111,1.53), // brow ridge
  ...pair(.431,7.944,.261,.206,2.16), // cheekbone
  [0,7.785,.149,.211,1.43],         // nose
  ...pair(.118,7.501,.158,.105,1.61), // lip
  ...pair(.379,7.504,.266,.218,2.89)  // jaw
]
export class FacialDamage{
  constructor(){
    this.zones=regions.map(([x,y])=>({x,y,count:0,load:0,frame:0,cut:0,flow:0,bruise:0,puff:0}))
    this.count=0
  }
  add(hit){
    if(!hit?.high||hit.blocked||!hit.offset||!(hit.force>0))return
    const [x,y,z]=hit.offset,[pitch=0,yaw=0,roll=0]=hit.attitude||[]
    const lateral=clip(x+z*Math.sin(yaw)+y*Math.sin(roll),-.12,.12)
    const level=clip(y-z*Math.sin(pitch+.132)-x*Math.sin(roll),-.14,.092)
    const side=lateral<0?0:1
    const upward=hit.direction?.[1]>.52
    const zone=level>.006?side:level<-.068?
      (Math.abs(lateral)<.052||upward?5:7)+side:
      Math.abs(lateral)<.035?4:2+side
    const item=this.zones[zone]
    const [cx,cy,rx,ry,threshold]=regions[zone]
    const incidence=clip(hit.square??1)
    const force=clip(hit.force,0,1.68)
    const work=force**1.64*(.36+.64*incidence)
    const age=hit.frame-item.frame
    if(!item.count){
      // Fix the centre of the first mark to the fighter. Later punches can
      // deepen and reopen it, without dragging a scar across the face.
      item.x=cx+clip(lateral*7.9-cx,-rx,rx)*.28
      item.y=cy+clip(8.03+level*7.6-cy,-ry,ry)*.32
      item.sign=side?1:-1
    }else{
      item.puff=puff(item,age)
      item.bruise=bruise(item,age)
      item.flow=flow(item,age)
    }
    this.count++
    item.count++
    item.frame=hit.frame
    item.load=Math.min(9,item.load+work*(1+.061*Math.min(4,item.count-1)))
    const split=item.load+.36*work*(1-incidence)+.24*Math.max(force-1,0)
    if(split>threshold&&work>.18){
      item.cut=Math.max(item.cut,clip(.24+(split-threshold)*.36))
    }
    item.heat=clip(.38*force+.48*work)
    hit.blood=item.cut*clip(.27+.62*work)
    hit.facialZone=zone
  }
}
const puff=(s,t)=>s.puff+(1-Math.exp(-.31*s.load)-s.puff)*smooth(t/78)
const bruise=(s,t)=>s.bruise+(1-Math.exp(-.46*s.load)-s.bruise)*smooth(t/97)
const flow=(s,t)=>s.flow+(s.cut-s.flow)*smooth(t/138)

// Read-only sampling, including fractional frames inside the speed ramp.
export function sampleDamage(history,time,masks,fluids,swelling){
  let active=0
  for(let i=0;i<regions.length;i++){
    const s=history?.zones[i],t=s?time-s.frame:-1,k=i*4
    if(t<0||!s?.count){
      if(masks[k+2]||masks[k+3]||fluids[k]||swelling[i]){
        masks.fill(0,k,k+4);fluids.fill(0,k,k+4);swelling[i]=0
      }
      continue
    }
    active++
    masks[k]=s.x;masks[k+1]=s.y
    masks[k+2]=bruise(s,t)
    masks[k+3]=s.heat*(.19+.81*Math.exp(-t/89))*smooth((t+.25)/4)
    fluids[k]=s.cut
    fluids[k+1]=flow(s,t)
    fluids[k+2]=s.cut*(.12+.88*Math.exp(-t/372))
    fluids[k+3]=s.sign
    swelling[i]=puff(s,t)
  }
  return active
}
