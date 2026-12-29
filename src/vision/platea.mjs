// The booking belongs to this bout, including in an old tape where the
// opponent is the only progression information we have. Never read live
// profile values or consume the duel's random stream during playback.
const bound=x=>Number.isFinite(x)?Math.max(0,Math.min(17,x)):0
const profiles=new WeakMap()
const neutral={fill:1,gain:1,press:0,pairs:false}
export function house(opts){
  if(!opts||typeof opts!=='object')return neutral
  const prior=profiles.get(opts)
  if(prior)return prior
  const practice=opts.mode==='practice'||opts.mode==='tutorial'
  const chapter=opts.mode==='campaign'?bound(opts.rival):0
  const cleared=Math.max(chapter,bound(opts.grada?.cleared))
  const wins=bound(opts.grada?.wins??cleared)
  const level=(.73*cleared+.27*wins)/17
  const fill=practice?.11:.255+.745*level
  const result={
    fill,
    gain:practice?.17:.36+.77*level,
    press:practice?0:3+2*(level>=.33)+2*(level>=.67),
    pairs:!practice&&cleared>=9
  }
  profiles.set(opts,result)
  return result
}

// The first three cover the two sides of the ring and the far corner.
// Coordinates refer to physical row and seat, independent of the view.
export const rowOfPress=[[2,-4],[2,4],[2,15],[1,1],[2,9],[2,-7],[1,18]]

// Both the shutter sound and the light read this timeline. A saved fight
// runs at 60 ticks/s even when the renderer presents fewer frames.
export class Shutters{
  frame=-Infinity
  tick(f,room){
    if(this.opts!==f.opts||this.last>f.frame){
      this.opts=f.opts
      this.frame=-Infinity
    }
    this.last=f.frame
    if(!room.press||f.lost||f.replayShot||f.state!=='fight')return 0
    const a=f.duel.last,b=f.duel.homeHit
    const hit=!a||b?.frame>a.frame?b:a
    const age=f.frame-hit?.frame
    if(age>=3&&age<=9&&hit.frame-this.frame>226-100*room.fill&&
      !hit.blocked&&(!hit.contact||hit.contact==='clean')&&hit.force>=.97-.39*room.fill){
      this.frame=hit.frame
      const pick=Math.imul((hit.frame^(f.opts.seed||0))>>>0,2654435761)>>>0
      this.index=pick%room.press
      this.side=(pick>>>10)&1?1:-1
    }
    // A short discharge followed by a faint optical tail. Zero between
    // flashes, during an insert, on a lost tracker or under the count.
    const t=f.frame-this.frame-3
    return t>=0&&t<7?Math.exp(-.49*t):0
  }
}
