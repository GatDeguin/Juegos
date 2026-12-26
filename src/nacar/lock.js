import {clamp,damp} from './game.js'

// The swim clock stops at the ninth pearl. Only this clock advances at the chest.
export const pulls=3, approach=3.2, release=1.08, opening=1.95
export const activeLock=c=>c?.phase==='pry'||c?.phase==='lift'
export function findChest(){
  return {phase:'approach',time:0,age:0,strokes:0,force:0,stroke:false,hit:-10,queued:0}
}
function transition(c,phase){
  c.phase=phase
  c.age=0
  c.queued=0
  c.force=0
  c.stroke=false
}
export function workLock(c,dt,force,tap,emit){
  c.time+=dt
  c.age+=dt
  if(c.phase==='approach'){
    if(c.age>=approach){transition(c,'pry');emit('wedge')}
  }else if(activeLock(c)){
    // Commit a pull only at the end of its travel. A short click or key
    // press drives the same stroke, including the resistance and rebound.
    // Buffer each distinct press during the return of the lever. A held
    // button contributes a single edge, never a stream of repeated events.
    const remaining=c.phase==='lift'?1:pulls-c.strokes
    c.queued=Math.min(remaining-Number(c.stroke),c.queued+Number(tap))
    if(c.time-c.hit<.31)return
    if(c.queued&&!c.stroke){
      c.queued--
      c.stroke=true
      emit(c.phase==='lift'?'creak':'strain')
    }
    if(!c.stroke){
      c.force=damp(c.force,clamp(force,0,1)*.84,18,dt)
      return
    }
    c.force=Math.min(1,c.force+dt*(c.phase==='lift'?4.6:5.6))
    if(c.force<1)return
    if(c.phase==='lift'){
      transition(c,'opening')
      emit('hinges')
    }else{
      c.hit=c.time
      c.force=0
      c.stroke=false
      if(++c.strokes===pulls){transition(c,'free');emit('snap')}
      else emit('give')
    }
  }else if(c.phase==='free'){
    if(c.age>=release)transition(c,'lift')
  }else if(c.phase==='opening'){
    if(c.age>=opening){transition(c,'treasure');emit('won')}
  }else if(c.phase==='treasure'&&(c.age>5.5||tap&&c.age>.8)){
    transition(c,'done')
  }
}

// One movement, one pull. Taking the stick or face back to neutral re-arms it.
// Holding boost during the swim cannot operate the lock on arrival.
export function leverInput(){
  let drag,tap=0,phase,armed=false
  function reset(){
    drag=null
    phase=null
    tap=0
    armed=false
  }
  function down(e,c){
    if(!e.isPrimary||e.button!==0||!activeLock(c))return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,force:0,moved:false}
  }
  function move(e,c){
    if(!drag||drag.id!==e.pointerId)return
    const dy=e.clientY-drag.y
    if(Math.hypot(dy,e.clientX-drag.x)>9)drag.moved=true
    const travel=clamp(innerHeight*.16,48,124)
    drag.force=clamp(dy*(c.phase==='lift'?-1:1)/travel,0,1)
    if(drag.force>=1&&!drag.pulled){tap++;drag.pulled=true}
    if(drag.force<.15)drag.pulled=false
  }
  function up(e,c){
    if(!drag||drag.id!==e.pointerId)return
    if(e.type==='pointerup'){
      move(e,c)
      if(!drag.moved)tap++
    }
    drag=null
  }
  function key(code,c){
    const use=code==='Space'||code==='Enter'
    if(c.phase==='treasure'&&use||activeLock(c)&&(use||(c.phase==='pry'?
        code==='ArrowDown'||code==='KeyS':code==='ArrowUp'||code==='KeyW')))tap++
  }
  function sample(c,face,pad){
    if(phase!==c.phase){armed=false;phase=c.phase}
    const direction=c.phase==='lift'?1:-1
    const analog=Math.max(0,face==null?0:face*direction/.49,pad.active?pad.y*direction/.66:0,pad.fast?1:0)
    if(analog<.21)armed=true
    if(analog>=1&&armed){tap++;armed=false}
    const result={tap,force:Math.max(drag&&!drag.pulled?drag.force:0,armed?analog:0)}
    tap=0
    return result
  }
  return {down,move,up,key,sample,reset}
}
