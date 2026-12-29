// Este módulo se incorpora al HTML de Esgrima con la copia de Three del juego.
// XYZ de la guarda en metros respecto del hombro. La rotación en el espacio
// del tirador se aplica a los dos ejes de la empuñadura, sin ángulos de Euler.
export function foilControls(V,Q,Matrix,settings,estimateDepth){
  const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
  const gain=(dt,tau)=>1-Math.exp(-dt/tau)
  const finite=p=>p&&[p.x,p.y,p.z].every(Number.isFinite)
  const fromCamera=p=>new V(-p.x,-p.y,p.z)
  const side=lefty=>lefty?-1:1
  const rest=lefty=>new V(.03*side(lefty),-.04,-.42)
  const downBlade=new V(0,0,-1)
  const upward=new V(0,1,0)
  const neutral=lefty=>new Q().setFromUnitVectors(downBlade,new V(-.225*side(lefty),-.025,-1).normalize())
  const control=()=>({hand:rest(false),dir:downBlade.clone(),up:upward.clone(),rot:new Q(),
    elbow:new V(),pole:0,freeHand:new V(),freeElbow:new V(),freeWeight:0,lean:0,
    handFound:false,move:0,lunge:false,extend:0,tracked:false,confidence:0})

  function follow(c,pos,rot,dt,rate=1){
    const distance=c.hand.distanceTo(pos)
    const blend=gain(dt,(c.camera?(distance<.019?.029:.015):(distance<.025?.042:.023))/rate)
    c.hand.lerp(pos,Math.min(blend,dt*5/Math.max(.0001,distance)))
    const arc=c.rot.angleTo(rot)
    c.rot.slerp(rot,Math.min(gain(dt,(c.camera?(arc<.052?.028:.011):(arc<.07?.043:.022))/rate),dt*13/Math.max(.0001,arc))).normalize()
    c.dir.copy(downBlade).applyQuaternion(c.rot)
    c.up.copy(upward).applyQuaternion(c.rot)
    c.extend=clamp((-c.hand.z-.42)/.24,0,1)
    return c
  }

  class Pointer {
    constructor(element){
      this.c=control()
      this.reset()
      const point=e=>{
        const rect=element.getBoundingClientRect()
        const x=clamp((e.clientX-rect.left)*2/rect.width-1,-1,1)
        const y=clamp(1-(e.clientY-rect.top)*2/rect.height,-1,1)
        if(e.shiftKey){this.guard={x,y};return}
        this.mx=x
        this.my=y
      }
      element.addEventListener('pointermove',point)
      element.addEventListener('pointerdown',e=>{
        if(e.pointerType!=='mouse')point(e)
        if(e.button===0)this.down=true
        if(e.button===2)this.lungeQ=true
      })
      const release=()=>{this.down=false}
      addEventListener('pointerup',e=>{if(e.button===0)release()})
      addEventListener('pointercancel',release)
      addEventListener('blur',()=>this.reset())
      element.addEventListener('contextmenu',e=>e.preventDefault())
      addEventListener('keydown',e=>{
        if(e.ctrlKey||e.altKey||e.metaKey||!document.querySelector('#hud.on'))return
        this.keys[e.code]=true
        if(e.code==='KeyR')this.reset()
        if(e.code==='Space'){if(!e.repeat)this.lungeQ=true;e.preventDefault()}
      })
      addEventListener('keyup',e=>{this.keys[e.code]=false})
      element.addEventListener('wheel',e=>{
        if(e.ctrlKey)return
        const delta=Math.sign(e.deltaY||e.deltaX)
        if(e.shiftKey)this.reach=clamp(this.reach-delta*.038,-.16,.24)
        else this.roll=clamp(this.roll+delta*.16,-2.1,2.1)
        e.preventDefault()
      },{passive:false})
    }
    reset(){
      this.keys={}
      this.mx=this.my=this.reach=this.roll=0
      this.guard=null
      this.down=this.lungeQ=false
    }
    update(dt){
      const c=this.c,k=this.keys,left=settings().lefty
      const x=this.mx,y=this.my,z=this.down?.24:this.reach
      const pos=rest(left)
      pos.x+=this.guard?this.guard.x*.31:x*.175
      pos.y+=(this.guard?this.guard.y*.29:y*.16)+z*.20
      pos.z-=z
      this.roll=clamp(this.roll+((k.KeyE?1:0)-(k.KeyQ?1:0))*dt*3.7,-2.1,2.1)
      const dir=new V(.92*x-.14*side(left),.68*y+.085-z*.26,-1).normalize()
      const rot=new Q().setFromUnitVectors(downBlade,dir)
      rot.multiply(new Q().setFromAxisAngle(downBlade,-this.roll))
      c.move=(k.KeyW||k.ArrowUp?1:0)-(k.KeyS||k.ArrowDown?1:0)
      c.lunge=this.lungeQ
      this.lungeQ=false
      c.tracked=true
      c.confidence=1
      return follow(c,pos,rot,dt,1.28)
    }
  }

  // El eje longitudinal de la palma y el ancho de los nudillos forman una
  // base ortonormal aun con los dedos cerrados. No usamos las yemas.
  function palm(hand){
    const w=hand?.w
    if(!w||![0,5,9,13,17].every(i=>finite(w[i])))return null
    const index=fromCamera(w[5]),little=fromCamera(w[17])
    const along=fromCamera(w[9]).add(fromCamera(w[13])).multiplyScalar(.5).sub(fromCamera(w[0]))
    const across=index.sub(little)
    if(along.length()<.025||along.length()>.16||across.length()>.14)return null
    along.normalize()
    across.addScaledVector(along,-across.dot(along))
    if(across.length()<.018)return null
    across.normalize()
    const normal=new V().crossVectors(along,across)
    return new Q().setFromRotationMatrix(new Matrix().makeBasis(across,normal,along)).normalize()
  }

  class Pose {
    constructor(){
      this.c=control()
      this.c.camera=true
      this.calib=null
      this.latest=null
      this.lastVT=-1
      this.lefty=false
      this.ready=false
      this.roi=null
      this.stats={pose:0,hand:0}
      this.rotation=new Q()
      this.wrist=new Q()
      this.target=rest(false)
      this.lastSample=null
    }
    measure(){
      const raw=this.latest
      if(!raw||!Number.isFinite(raw.t))return null
      const {w,lm,hand}=raw
      const [shoulder,elbow,wrist]=this.lefty?[11,13,15]:[12,14,16]
      const seen=i=>finite(w?.[i])&&finite(lm?.[i])&&(lm[i].visibility??1)>=.38
      if(![shoulder,elbow,wrist].every(seen))return null
      const point=lm[wrist]
      if(point.x<0||point.x>1||point.y<0||point.y>1)return null
      const forearm=fromCamera(w[wrist]).sub(fromCamera(w[elbow]))
      const off=fromCamera(w[wrist]).sub(fromCamera(w[shoulder]))
      const pole=fromCamera(w[elbow]).sub(fromCamera(w[shoulder]))
      if(forearm.length()<.075||forearm.length()>.56||off.length()>.98)return null
      // La mano recortada da orientación. Mantener el mismo origen de
      // traslación (muñeca de Pose) evita saltos al perder el recorte.
      const torso=[11,12,23,24]
      let depth=null
      if(torso.every(seen)){
        const z=estimateDepth(lm,w,torso,this.VW,this.VH,this.fpx).z
        if(Number.isFinite(z)&&z>.5&&z<6)depth=z
      }
      const other=this.lefty?12:11
      let free=null,center=null
      if([other,other+2,other+4].every(seen)){
        const shoulder=fromCamera(w[other])
        const point=fromCamera(w[other+4]).sub(shoulder)
        const bend=fromCamera(w[other+2]).sub(shoulder)
        const len=bend.distanceTo(point)
        if(bend.length()>.09&&bend.length()<.52&&len>.09&&len<.5&&point.length()<.85)
          free={point,bend}
      }
      // The smaller hand crop resolves fine wrist offsets in the image.
      // Fuse only XY with Pose, with a bounded correction; the depth of
      // HandLandmarker is relative to the hand and cannot be added to Pose.
      const fine=hand?.lm?.[0],width=this.VW,height=this.VH,fpx=this.fpx
      if(finite(fine)&&depth&&width&&height&&fpx){
        const scale=Math.max(.4,depth+w[wrist].z)/fpx
        const dx=(point.x-fine.x)*width*scale,dy=(point.y-fine.y)*height*scale
        const error=Math.hypot(dx,dy)
        const weight=.64*clamp((.125-error)/.055)
        off.x+=weight*dx;off.y+=weight*dy
      }
      if(seen(other)&&width&&fpx)
        center=(.5-.5*(lm[11].x+lm[12].x))*width/fpx
      return {off,forearm:forearm.normalize(),pole,free,center,palm:palm(hand),depth,time:raw.t*.001}
    }
    calibrate(sample=this.measure()){
      if(!sample)return false
      this.calib=sample
      this.drive=[]
      this.armed=false
      this.lastOff=null
      this.c.tracked=this.c.handFound=this.c.lunge=false
      this.c.move=0
      this.c.holdReach=0
      this.c.pole=this.c.freeWeight=this.c.lean=0
      this.lean=0
      this.free=this.pole=null
      this.lastSample=null
      this.c.hand.copy(rest(this.lefty))
      this.c.rot.copy(neutral(this.lefty))
      this.rotation.copy(this.c.rot)
      this.target.copy(this.c.hand)
      this.wrist.identity()
      this.pending=null
      this.lastPalm=-Infinity
      this.age=0
      this.move=this.velocity=this.cool=0
      this.depth=sample.depth
      this.guard=null
      return true
    }
    // Contar imágenes nuevas y tiempo de captura, sin depender de los FPS de dibujo.
    readyTime(){
      const m=this.measure(),base=this.guard
      if(!m||performance.now()-(this.received??performance.now())>370){this.guard=null;return 0}
      if(!base||m.time-base.latest>.32||base.off.distanceTo(m.off)>.083||
        base.forearm.angleTo(m.forearm)>.41){
        this.guard={...m,latest:m.time,count:1}
        return 0
      }
      if(m.time>base.latest){
        base.latest=m.time
        base.count++
        base.off.lerp(m.off,.18)
        base.forearm.lerp(m.forearm,.18).normalize()
        if(m.palm){
          if(!base.palm||base.palm.angleTo(m.palm)>.66)base.palm=m.palm
          else base.palm.slerp(m.palm,.21)
          base.seenPalm=m.time
        }else if(m.time-(base.seenPalm??base.time)>.32)base.palm=null
        if(m.center!=null)base.center=base.center==null?m.center:base.center*.82+m.center*.18
        if(m.depth!=null)base.depth=base.depth==null?m.depth:base.depth*.82+m.depth*.18
      }
      return Math.min(m.time-base.time,base.count*.15)
    }
    sample(m){
      const b=this.calib,c=this.c
      const gap=this.lastSample===null?Infinity:m.time-this.lastSample
      const dt=clamp(gap,.004,.12)
      const reacquired=gap>.24
      this.lastSample=m.time
      this.age=0
      if(reacquired){
        this.drive=[]
        this.armed=false
        this.pending=null
        this.velocity=0
        this.lastOff=null
      }
      const delta=m.off.clone().sub(b.off)
      this.pole=m.pole?.length()>.095&&m.pole.length()<.53?m.pole:null
      this.free=m.free
      this.lean=m.center!=null&&b.center!=null?
        clamp((m.center-b.center)*(b.depth||2.2)*.81,-.23,.23):0
      // El desplazamiento de la muñeca se mide respecto del hombro.
      // La z absoluta de una sola cámara varía mucho con la postura.
      const advance=-delta.z
      const speed=this.lastOff?(this.lastOff.z-m.off.z)/dt:0
      this.lastOff=m.off.clone()
      this.drive=this.drive.filter(row=>m.time-row.time<.27)
      this.drive.push({time:m.time,advance})
      const recent=this.drive[0]
      if(advance<.062&&this.drive.length>=2)this.armed=true
      const extension=advance-recent.advance
      const elapsed=m.time-recent.time
      // Exigir dos avances medidos. Un salto aislado en z por una oclusión
      // debe mover la guarda pero no disparar un fondo involuntario.
      const continuous=this.drive.some(row=>row.advance>recent.advance+.027&&row.advance<advance-.022)
      const attack=continuous&&this.armed&&this.cool<=0&&this.drive.length>=3&&elapsed>.055&&
        extension>.115&&extension/elapsed>.49&&advance>.119&&m.forearm.z<-.37&&
        Math.hypot(delta.x,delta.y)<.34&&speed>-.28
      if(attack){
        c.lunge=true
        this.armed=false
        this.cool=.96
      }
      // Sensibilidad mayor en la zona de extensión. Conservar la retracción.
      if(advance>0)delta.z=-advance*(1.19+.16*clamp(speed,0,1.45))
      delta.x*=1.10;delta.y*=1.07
      // Aplicar el giro medido una sola vez. Si falla la mano, conservar
      // brevemente su giro relativo sin impedir el movimiento del antebrazo.
      const arm=new Q().setFromUnitVectors(b.forearm,m.forearm)
      if(m.palm){
        if(!b.palm)b.palm=arm.clone().multiply(this.wrist).invert().multiply(m.palm)
        const deltaHand=m.palm.clone().multiply(b.palm.clone().invert())
        const relative=arm.clone().invert().multiply(deltaHand)
        const change=this.wrist.angleTo(relative)
        // Dos lecturas consecutivas coherentes confirman un giro rápido,
        // aunque a 60 Hz la muñeca filtrada siga lejos del objetivo.
        const confirmed=this.pending&&m.time-this.pending.time<.16&&this.pending.q.angleTo(relative)<.32
        if(confirmed||change<Math.min(1.55,.46+dt*13)){
          this.wrist.slerp(relative,Math.min(gain(dt,change<.064?.038:.009),dt*18/Math.max(.001,change)))
          this.lastPalm=m.time
        }
        this.pending={q:relative,time:m.time}
      }else this.pending=null
      if(m.time-this.lastPalm>.16)this.wrist.slerp(new Q(),gain(dt,.145))
      c.handFound=m.time===this.lastPalm
      const targetRot=arm.multiply(this.wrist).multiply(neutral(this.lefty))
      // Al enderezar el codo, la inclinación relativa del antebrazo
      // deja de representar la dirección real de la hoja. Con los nudillos
      // ocultos, recuperar el eje hombro–puño de la extensión.
      if(!c.handFound&&m.time-this.lastPalm>.13&&advance>.045&&m.off.z<-.28){
        const direction=new V(delta.x*.91-.16*side(this.lefty),delta.y*.93-.062,-1).normalize()
        const axis=downBlade.clone().applyQuaternion(targetRot)
        const weight=.78*clamp((advance-.045)/.125)*clamp((-m.forearm.z-.46)/.38)
        const swing=new Q().setFromUnitVectors(axis,direction)
        targetRot.premultiply(new Q().slerp(swing,weight))
      }
      const angle=this.rotation.angleTo(targetRot)
      this.rotation.slerp(targetRot,gain(dt,angle<.056?.033:.007)).normalize()
      // Limitar el arco hacia atrás sin anular la pronación de la muñeca.
      const dir=downBlade.clone().applyQuaternion(this.rotation)
      if(dir.z>-.38){
        const limit=new V(dir.x,dir.y,0)
        if(limit.lengthSq()<1e-5)limit.copy(upward)
        limit.setLength(Math.sqrt(1-.38*.38)).z=-.38
        this.rotation.premultiply(new Q().setFromUnitVectors(dir,limit))
      }
      // The measured pivot sits behind the guard. A wrist turn changes
      // the guard centre slightly, while axial roll leaves it in place.
      const goal=rest(this.lefty).add(delta)
      goal.addScaledVector(downBlade.clone().applyQuaternion(this.rotation),.037)
        .addScaledVector(downBlade.clone().applyQuaternion(neutral(this.lefty)),-.037)
      goal.x=clamp(goal.x,-.46,.46)
      goal.y=clamp(goal.y,-.47,.43)
      goal.z=clamp(goal.z,-.72,-.15)
      this.target.lerp(goal,gain(dt,goal.distanceTo(this.target)<.016?.041:.008))
      this.move=0
      if(m.depth==null||this.depth==null||reacquired){
        this.depth=m.depth
        this.velocity=0
      }else if(Math.abs(m.depth-this.depth)<.65){
        const change=(m.depth-this.depth)*gain(dt,.09)
        this.depth+=change
        this.velocity+=(change/dt-this.velocity)*gain(dt,.08)
        if(b.depth==null)b.depth=this.depth
        const step=b.depth-this.depth
        this.move=Math.sign(step)*clamp((Math.abs(step)-.068)*6.6,0,1)
        if(this.armed&&this.cool<=0&&this.velocity<-.70&&step>.105&&goal.z<-.505){
          c.lunge=true
          this.armed=false
          this.cool=1
        }
      }else{
        this.velocity=0
        this.depth=m.depth
        b.depth=m.depth
      }
    }
    update(dt){
      const c=this.c
      c.lunge=false
      this.cool=Math.max(0,(this.cool||0)-dt)
      this.age=(this.age||0)+dt
      if(this.calib&&this.latest&&(this.lastSample===null||this.latest.t>this.lastSample*1000+.001)){
        const m=this.measure()
        if(m)this.sample(m)
      }
      c.tracked=!!this.calib&&this.lastSample!==null&&this.age<.24&&(this.received==null||performance.now()-this.received<280)
      c.confidence=c.tracked?(c.handFound?1:.6):0
      const elbow=c.tracked&&this.pole,free=c.tracked&&this.free
      if(elbow)c.elbow.lerp(elbow,c.pole<.02?1:gain(dt,.034))
      if(free){
        c.freeHand.lerp(free.point,c.freeWeight<.02?1:gain(dt,.032))
        c.freeElbow.lerp(free.bend,c.freeWeight<.02?1:gain(dt,.043))
      }
      c.pole+=((elbow?1:0)-c.pole)*gain(dt,.065)
      c.freeWeight+=((free?1:0)-c.freeWeight)*gain(dt,.093)
      c.lean+=((c.tracked?this.lean:0)-c.lean)*gain(dt,.082)
      c.move=c.tracked?this.move:0
      c.holdReach=c.tracked&&this.target.z<-.568&&!c.lunge?c.holdReach+dt:0
      if(!c.tracked){
        c.handFound=false
        c.lunge=false
        return follow(c,rest(this.lefty),neutral(this.lefty),dt,.17)
      }
      return follow(c,this.target,this.rotation,dt,1.38)
    }
  }
  return {Pointer,Pose}
}
