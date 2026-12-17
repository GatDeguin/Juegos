// Tiempo en segundos de video. Los ángulos están en radianes, y las distancias
// de imagen se expresan en alturas del torso para independizarse de la cámara.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const mix=(a,b,t)=>a+(b-a)*t
const gain=(dt,tau)=>1-Math.exp(-dt/tau)
const visible=(p,min=.48)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
  &&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&(p.visibility??1)>=min
const center=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const neutral=()=>({turn:0,sway:0,bend:0,tilt:0})

function depth(world,a,b){
  const z=world?.[a]?.z,other=world?.[b]?.z
  return Number.isFinite(z)&&Number.isFinite(other)?(z+other)/2:null
}

export class GolfSwing{
  constructor(){
    this.sens=1
    this.armed=false
    this.putt=false
    this.cursor={x:.5,y:.5,visible:false}
    this.lastTime=null
    this.body=neutral()
    this.reset()
  }
  reset(){
    this.present=false
    this.cursor.visible=false
    this.poseTime=null
    this.lastGrip=null
    this.lastPair=null
    this.scale=0
    this.theta=0
    this.gesture=null
    this.held=0
    this.commandIssued=false
    this.hint='Entrá en cuadro'
    this.body=neutral()
    this.cancel()
  }
  cancel(){
    this.state='idle'
    this.still=null
    this.base=null
    this.side=0
    this.history=[]
    this.speedNow=0
    this.top=0
    this.topDepth=null
    this.backFrames=0
  }
  arm(enabled,putt=false){
    this.armed=enabled
    this.putt=putt
    this.cancel()
    this.theta=0
  }
  lost(t,reason){
    this.cursor.visible=false
    this.held=0
    this.gesture=null
    this.hint=reason
    // Conservar la postura en una oclusión corta, nunca extrapolar un golpe.
    if(this.poseTime===null||t-this.poseTime>.18){
      this.reset()
      this.hint=reason
    }
  }
  commands(command,dt){
    if(command!==this.gesture){
      this.held=0
      this.commandIssued=false
    }
    this.gesture=command
    if(!command)return false
    this.cancel()
    this.theta=0
    this.body=neutral()
    this.held+=dt
    const aim=command.startsWith('aim')
    this.hint=aim?'Apuntando':command==='camera'?'Cambiar vista':'Cambiar palo'
    if(aim){
      if(this.held>.13)this.onAim?.(command==='aimLeft'?1:-1,dt)
    }else if(!this.commandIssued&&this.held>=.66){
      this.commandIssued=true
      this.onGesture?.(command)
    }
    return true
  }
  update({poseLandmarks:p,poseWorldLandmarks:w},t,aspect=4/3){
    if(!Number.isFinite(t)||!Number.isFinite(aspect)||aspect<=0)return
    if(this.lastTime!==null&&t<=this.lastTime)return
    let dt=this.lastTime===null?0:t-this.lastTime
    this.lastTime=t
    if(dt>.22){this.reset();dt=0}
    if(!p||![11,12,23,24].every(i=>visible(p[i],.42)))return this.lost(t,'Mostrá hombros y cadera')
    const shoulder=center(p[11],p[12]),hip=center(p[23],p[24])
    const length=Math.hypot((shoulder.x-hip.x)*aspect,hip.y-shoulder.y)
    if(length<.095||length>.65||hip.y-shoulder.y<length*.64)return this.lost(t,'Ajustá la distancia')
    if(this.scale&&Math.abs(length/this.scale-1)>.45)return this.lost(t,'Volvé al centro')
    this.scale=this.scale?mix(this.scale,length,gain(dt,.18)):length
    const scale=this.scale
    const left=p[15],right=p[16]
    if(!visible(left,.16)||!visible(right,.16))return this.lost(t,'Mostrá las dos manos')
    if(this.poseTime!==null&&t-this.poseTime>.19){this.reset();this.scale=length}
    const hand=center(left,right)
    const separation=Math.hypot((left.x-right.x)*aspect,left.y-right.y)/scale
    const moving=this.state==='back'||this.state==='swing'
    const strong=(left.visibility??1)>(right.visibility??1)?left:right
    const weaker=Math.min(left.visibility??1,right.visibility??1)
    const pair=weaker>=.45||(weaker>=.28&&visible(strong,.62)&&separation<(moving?.40:.52))
    // Al cruzar los brazos, Pose puede ubicar la muñeca ocluida junto al
    // codo. Seguir la otra solo en la subida y lejos del punto de impacto.
    const covered=!pair&&moving&&this.top<-.38&&this.lastPair!==null&&t-this.lastPair<.42
      &&visible(strong,.72)&&separation<.96&&(strong.x-shoulder.x)*aspect*this.side<-.30*scale
    if(!pair&&!covered)return this.lost(t,'Mostrá las dos manos')
    if(covered){
      hand.x=mix(hand.x,strong.x,.88)
      hand.y=mix(hand.y,strong.y,.88)
    }else this.lastPair=t
    const grip=covered||separation<(moving?.74:.55)
    const head=visible(p[0])?p[0].y:shoulder.y-scale*.32
    const up=h=>h.y<head-scale*.08
    const low=h=>h.y>shoulder.y+scale*.40
    const lateral=(h,s,sign)=>sign*(h.x-s.x)*aspect>scale*.76&&Math.abs(h.y-s.y)<scale*.47
    const pointer=left.y<right.y?left:right
    this.cursor.visible=pointer.y<shoulder.y+scale*.22
    this.cursor.x=clamp(.5-(pointer.x-shoulder.x)*aspect/(scale*2.4),0,1)
    this.cursor.y=clamp(.5+(pointer.y-shoulder.y+scale*.38)/(scale*1.65),0,1)
    this.present=true
    this.poseTime=t
    let cmd=null
    if(!moving&&this.state!=='fired'&&!grip){
      if(up(left)&&up(right))cmd='camera'
      else if(up(left)&&low(right))cmd='clubUp'
      else if(up(right)&&low(left))cmd='clubDown'
      else if(lateral(left,p[11],1)&&low(right))cmd='aimLeft'
      else if(lateral(right,p[12],-1)&&low(left))cmd='aimRight'
    }
    if(this.commands(cmd,dt))return
    if(!grip){
      this.hint='Juntá las manos'
      if(this.lastGrip===null||t-this.lastGrip>.14){this.cancel();this.theta=0;this.body=neutral()}
      return
    }
    const gap=this.lastGrip===null?0:t-this.lastGrip
    if(gap>.19)this.cancel()
    this.lastGrip=t
    const dx=(hand.x-shoulder.x)*aspect/scale,dy=(hand.y-shoulder.y)/scale
    const zHand=depth(w,15,16),zShoulder=depth(w,11,12)
    const depthNow=zHand===null||zShoulder===null?null:zHand-zShoulder
    const turn=zShoulder===null?0:clamp((w[11].z-w[12].z)*2.3,-1,1)
    const current={x:dx,y:dy,turn,hipX:hip.x,hipY:hip.y,tilt:(p[11].y-p[12].y)/scale}
    if(!this.armed&&this.state!=='fired'){this.hint='Manos juntas, abajo';return}
    if(this.state==='idle'){
      this.hint='Manos juntas, abajo'
      this.theta=0
      this.body=neutral()
      if(Math.abs(dx)>.46||dy<.67||dy>1.92||hand.y<hip.y-.30*scale){this.still=null;return}
      if(!this.still||Math.hypot(dx-this.still.x,dy-this.still.y)>(this.putt?.075:.125)){
        this.still={...current,t,count:1}
        return
      }
      const b=this.still
      b.count++
      for(const key of Object.keys(current))b[key]=mix(b[key],current[key],gain(dt,.11))
      this.hint='Quedate quieto'
      if(t-b.t>=.38&&b.count>=5){
        this.base=b
        this.state='ready'
        this.hint='¡Listo! Hacé el swing'
        this.history=[{t,angle:0}]
      }
      return
    }
    const b=this.base
    // Una persona puede girar a derecha o izquierda. El lado queda fijado
    // hasta terminar el golpe para que cruzar el centro no invierta el arco.
    const lateralGrip=dx-b.x
    const raw=Math.atan2(lateralGrip,dy)
    const amplitude=Math.min(this.putt?.58:2.62,Math.abs(raw)*(this.putt?1.03:1.32))
    const start=this.putt?.074:.24
    if(this.state==='ready'){
      this.hint='¡Listo! Hacé el swing'
      if(amplitude<start){
        this.theta=0
        if(dy<.5||Math.abs(dy-b.y)>.5)this.cancel()
        return
      }
      if(dy<.36||amplitude>Math.max(.72,dt*10)){this.cancel();return}
      this.side=lateralGrip<0?1:-1
      this.state='back'
      this.started=t
      this.topT=t
      this.history=[]
    }
    const side=this.side
    const before=this.state!=='fired'
    const sign=dy<0?(before?-1:1):Math.sign(lateralGrip)*side
    const input=sign*amplitude
    const prev=this.theta
    const last=this.history.at(-1)
    const delta=last?t-last.t:dt
    const limit=(this.putt?6:24)*delta+(this.putt?.07:.16)
    if(last&&Math.abs(input-last.angle)>limit){
      this.hint='Mantené las manos visibles'
      if(delta>.13)this.cancel()
      return
    }
    const speed=Math.abs(input-prev)/Math.max(.008,delta)
    this.theta=mix(prev,input,gain(delta,speed>2?.012:.034))
    if(Math.abs(this.theta)<.012)this.theta=0
    const follow=gain(dt,.071),weight=Math.min(1,Math.abs(this.theta)*1.65)
    const offsets={
      turn:clamp((turn-b.turn)*side*.24,-.20,.20),
      sway:clamp((hip.x-b.hipX)*aspect*side/scale*.30,-.068,.068),
      bend:clamp((hip.y-b.hipY)/scale*.25,-.042,.042),
      tilt:clamp((current.tilt-b.tilt)*side*.30,-.09,.09)
    }
    for(const key in this.body)this.body[key]=mix(this.body[key],offsets[key]*weight,follow)
    this.history.push({t,angle:input})
    while(this.history.length>2&&this.history[1].t<t-.095)this.history.shift()
    if(!before)return
    if(t-this.started>4){this.cancel();this.hint='Volvé a la postura inicial';return}
    const minArc=this.putt?.11:.66
    if(input<this.top){
      this.top=input
      this.topT=t
      if(pair)this.topDepth=depthNow
      this.state='back'
    }
    if(input<=-start*.65)this.backFrames++
    if(this.state==='back'){
      this.hint='Subida'
      if(this.top<=-minArc&&input-this.top>(this.putt?.035:.12))this.state='swing'
      else if(input>-start*.22&&t-this.started>.10){this.cancel();return}
    }
    if(this.state!=='swing')return
    this.hint='Bajada'
    if(t-this.topT>1.45){this.cancel();return}
    if(input<0)return
    // Estimar la velocidad en el cruce, no con la diferencia de dos callbacks.
    // Interpolar el instante de contacto si un cuadro salta de un lado al otro.
    if(!pair||!last||last.angle>=0||delta>.135||this.backFrames<2||t-this.started<.115){this.cancel();return}
    const hitT=last.t+delta*(-last.angle)/(input-last.angle)
    const windowStart=Math.max(this.topT,hitT-.10)
    let first=this.history.findIndex(h=>h.t>=windowStart)
    if(first<1)first=1
    const a=this.history[first-1],c=this.history[first]
    const startT=clamp(windowStart,a.t,c.t)
    const startAngle=mix(a.angle,c.angle,(startT-a.t)/(c.t-a.t))
    const velocity=-startAngle/Math.max(.015,hitT-startT)
    if(velocity<(this.putt?.20:1.35)){this.cancel();return}
    this.speedNow=velocity
    const power=clamp((this.putt?velocity*.125+Math.min(1,-this.top/.60)*.40:(velocity-.85)/13.8)*this.sens,this.putt?.03:.05,1.08)
    const path=this.topDepth===null||depthNow===null?0:clamp((depthNow-this.topDepth)*2.4,-.8,.8)
    this.state='fired'
    this.armed=false
    this.hint='Impacto'
    this.onSwing?.({power,path,speed:velocity})
  }
}
