import {makeCoach} from './ines.js'
import {diccion} from '../vision/diccion.mjs'
import {taping} from './vendas.js'
import {clubBench,paperCue} from './mesa.js'

// Stay on the same side of the eyeline for both reverses. The coach is a
// third actor and never borrows the current opponent or the fight state.
export function blockCorner(scene){
  const coach=makeCoach(scene)
  let tape,bench
  const play=(w,cut,reduced)=>{
    const {root}=coach
    root.visible=!!cut
    if(bench)bench(null,null,'')
    tape?.prepare(w,cut,reduced,0)
    if(!cut)return
    if(cut.award){
      const a=w.hero,t=reduced?4.6:cut.t
      a.root.visible=true;w.foe.root.visible=false
      a.root.scale.setScalar(.956)
      a.root.position.set(.213,0,.02)
      a.root.rotation.y=-.094-.025*Math.sin(1.24*t)-.235*Math.max(0,Math.min(1,(t-5.88)/.91))
      a.acting={time:t,action:'champion',side:1,fatigue:.35}
      root.position.set(-.672,0,-.241)
      root.rotation.y=.501
      coach.play(cut,t,reduced,0)
      return
    }
    const j=cut.index,n=cut.scene.no,last=j===cut.scene.lines.length-1
    const speech=cut.line.who==='Inés',tip=cut.corner,ending=n===18
    const clip=reduced?0:cut.t,m=reduced?0:1
    const c=w.camera,a=w.hero,breath=.035*Math.sin(1.96*clip+.7*n)*m
    const medium=j===0||n===0&&j===1&&(reduced||cut.progress<.42)||
      j===2&&[1,8,11,15].includes(n)||ending&&(j===1||last)
    const facing=tip||speech
    const arrive=reduced?.5:cut.progress*cut.progress*(3-2*cut.progress)
    const bind=typeof PULSO_HAND==='undefined'||tip?0:n===0?1:ending&&j>=6?2:0
    const insert=tip?'':paperCue(n,j)
    const px=bind?.49:.67,pz=ending?.21:0
    // The fighter listens during each tactical cue. He and his trainer
    // turn toward one another, never toward the opponent's portrait.
    a.root.visible=true;w.foe.root.visible=false
    a.root.scale.setScalar(.94)
    a.root.position.set(px,0,pz+.065)
    a.root.rotation.y=-1.057+breath
    a.acting={time:clip,action:'talk',side:1,voice:speech?0:cut.level||0,fatigue:tip?.09:.048,
      listen:speech,progress:arrive,corner:tip,scene:n,pronounce:cut.line.who==='Vega'&&!reduced?diccion(cut):null,
      watch:bind?((j===0||j===5||ending&&j>=6)?.83:.16+.52*(1-arrive)):insert?.69:0}
    root.position.set(-px,0,pz)
    root.rotation.y=(bind?.97:.64)+breath
    coach.play(cut,clip,reduced,cut.level||0)
    if(bind){
      tape??=taping(scene,coach)
      tape.prepare(w,cut,reduced,bind)
    }
    const wide=c.aspect>1.19,zoom=Math.min(1,c.aspect/(medium?1.69:1.05))
    const field=medium?(wide?34:40):tip?31:32
    c.clearViewOffset()
    c.fov=2*Math.atan(Math.tan(field*Math.PI/360)/zoom)*180/Math.PI
    if(medium){
      const shift=ending?.01:.082*Math.sin(n+.6)
      c.position.set(shift,1.615+.039*arrive,2.49-.117*arrive+pz)
      c.lookAt(0,1.483,pz)
    }else if(facing){
      const change=tip?.08:.04
      c.position.set(.256+change*arrive,1.691+.037*Math.cos(n*2),pz+.968+.29*(1-arrive)*.4)
      c.lookAt(-px+.142,1.571+.029*arrive,pz+.107)
    }else{
      c.position.set(-.157-.036*arrive,1.68,pz+1.11-.076*arrive)
      c.lookAt(px-.145,1.692+.026*arrive,pz+.142)
    }
    c.userData.focusDistance=medium?c.position.z-pz-.13:
      facing?Math.hypot(c.position.x+px-.085,c.position.z-pz-.099):
      Math.hypot(c.position.x-px+.16,c.position.z-pz-.146)
    c.userData.aperture=medium?1.26:1.9
    if(bind&&medium){
      c.position.set(.07,1.586,2.47+pz)
      c.lookAt(0,1.394,pz+.12)
      c.userData.focusDistance=2.24
    }
    if(bind===1&&j===5||bind===2&&(last||j===6)){
      c.position.set((ending?.01:-.04)+.018*(arrive-.5),ending?1.601:1.576,(ending?1.25:1.27)+pz)
      c.lookAt(0,ending?1.259:1.252,pz+.231)
      c.fov=2*Math.atan(Math.tan(31*Math.PI/360)/Math.min(1,c.aspect/1.28))*180/Math.PI
      c.userData.focusDistance=1.086
      c.userData.aperture=1.52
    }
    if(insert){
      bench??=clubBench(scene)
      bench(c,cut,insert,arrive)
    }
    c.updateProjectionMatrix()
  }
  play.congratulate=coach.congratulate
  play.wrapping=hero=>tape?.draw(hero)
  return play
}
