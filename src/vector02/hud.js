import {schematic} from './plates.js'
import {clamp} from './mission.js'
import {projection} from './projection.js'
const dark='#04111ced',white='#f6fcff',cyan='#65f8f4',yellow='#ffca55',red='#ff594c'
const grenades={flash:{name:'CEGADORA',ink:'#ffdb83'},smoke:{name:'HUMO',ink:'#c4beff'}}
const TAU=Math.PI*2
export const num=n=>String(n).padStart(2,'0')
export function instruments(canvas){
 const c=canvas.getContext('2d')
 let scale=1
 function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function line(x,y,X,Y,col,width=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=width;c.strokeStyle=col;c.stroke()
 }
 function ring(x,y,r,col,a=1,w=3){
   if(a<=0)return
   c.beginPath();c.arc(x,y,r,-TAU/4,TAU*(a-.25));c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 function text(str,x,y,size,col=white,align='left'){
   c.fillStyle=col;c.font='800 '+size*scale+'px Barlow, sans-serif'
   c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y)
 }
 function pill(str,x,y,col,size=21){
  c.font='800 '+size*scale+'px Barlow,sans-serif'
  const w=c.measureText(str).width+26,h=size*scale+13
  x=clamp(x,w/2+5,1595-w/2);y=clamp(y,20,875)
  rect(x-w/2,y-h/2,w,h,dark);text(str,x,y,size,col,'center')
 }
 const optics=projection(c,{line,rect,ring,text})
 // La señal de rescate sigue la lente inferior, fuera del abanico de luz.
 // El ojo de Zero es rojo como en la portada, la identificación aliada
 // conserva texto y silueta propios incluso con el color desactivado.
 function allyTag(link){
   if(!link)return
   const x=Math.round(link.x*1600),y=Math.round(link.y*900)
   const width=(link.code?130:76)*scale
   const end=x-19,start=end-width,base=y+20
   if(start<4||base>864)return
   c.save()
   c.globalAlpha=link.alpha
   line(x,y+2,end,base,'#8bfaffb3',1.4)
   rect(start,base-13*scale,width,26*scale,'#04141fdf')
   rect(start,base-13*scale,3,26*scale,cyan)
   text('ZERO',start+12,base,18,cyan)
   if(link.code)text(link.code,end-11,base,19,white,'right')
   else{
     line(end-18,base-4,end-13,base,cyan,2)
     line(end-13,base,end-18,base+4,cyan,2)
   }
   c.restore()
 }
 const mint='#65ffb3'
 // El reflejo en el borde sigue la procedencia, no el punto final
 // de la bala en la cámara. El centro queda libre para responder.
 function wound(g){
   const h=g.injury
   const urgent=g.hp===1&&g.phase==='fight'
   if(!h&&!urgent)return
   c.save()
   if(urgent){
     const pulse=g.reduced?.14:.116+.12*Math.pow(.5+.5*Math.sin(g.t*5.18),3)
     const edge=c.createLinearGradient(0,675,0,900)
     edge.addColorStop(0,'#a8130900');edge.addColorStop(1,'rgba(218,41,11,'+pulse+')')
     rect(0,675,1600,225,edge)
   }
   if(h){
     const life=clamp(1-h.age/(h.heavy?.88:.68))
     const x=800+710*h.side,y=h.low?628:h.high?184:400
     const top=Math.abs(h.side)<.34
     const cx=top?x:(h.side>0?1620:-20),cy=top?(h.low?928:-28):y
     const halo=c.createRadialGradient(cx,cy,0,cx,cy,h.heavy?710:533)
     c.globalAlpha=life*(g.reduced?.19:.61)
     halo.addColorStop(0,'#ff6b36');halo.addColorStop(.35,'#d42f19aa');halo.addColorStop(1,'#871a0b00')
     rect(0,0,1600,900,halo)
     if(life>0){
       c.translate(cx,cy)
       c.rotate(top?(h.low?-1:1)*Math.PI/2:h.side>0?Math.PI:0)
       const d=g.reduced?0:13*life*life
       c.globalAlpha=life
       for(let j=0;j<3;j++){
         const u=50+d+j*12,r=75-j*12
         for(const s of [-1,1])line(u,s*r,u+19,0,j?'#fa5435':'#ffdcc0',j?3:5)
       }
       // Se astilla el revestimiento del visor en el borde alcanzado.
       // Mantener libres la retícula y el campo de lectura del centro.
       if(!g.reduced&&(h.critical||h.heavy||g.fallSide)){
         const spread=clamp(h.age/.125)
         c.globalAlpha=.72*life
         for(let k=0;k<6;k++){
           let a=0,b=0
           const direction=(k-2.5)*.417
           for(let j=0;j<5;j++){
             const bend=Math.sin(k*11.2+j*7.37+h.side*3.2)
             const step=clamp(spread*5-j)*(23+7*bend)
             const v=a+step*Math.cos(direction+.29*bend),w=b+step*Math.sin(direction+.29*bend)
             line(a,b,v,w,'#341b2299',3)
             line(a,b-1,v,w-1,'#feeae6b3',1.6-j*.23)
             if(j===2)line(v,w,v+step*.63,w-step*bend,'#fbd6ce9c',1)
             a=v;b=w
           }
         }
       }
       // Breve pestañeo asimétrico sólo con golpes pesados.
       if(h.heavy&&!g.reduced&&h.age<.235){
         c.restore();c.save()
         const depth=98*Math.sin(h.age/.235*Math.PI)**2
         const v=c.createLinearGradient(0,0,0,depth+1)
         v.addColorStop(0,'#0a0c16bc');v.addColorStop(1,'#0b0d1400')
         rect(0,0,1600,depth,v)
       }
     }
   }
   c.restore()
 }
 function vitality(g){
   const fx=g.recovery,r=g.injury
   const heal=fx&&!fx.stored&&fx.age<1.22
   const hold=heal&&fx.automatic&&!g.reduced?.19:0
   const ready=heal?clamp((fx.age-hold)/.34):0
   for(let i=0;i<g.maxHP;i++){
     const x=145+38*i,live=i<g.hp
     const rising=heal&&i===g.hp-1
     rect(x,823,33,13,live&&!rising?(g.hp===1?red:cyan):'#475261')
     if(rising)rect(x,823,g.reduced?33:33*ready,13,mint)
     if(r&&r.lost===i&&r.age<.48&&(!live||heal&&fx.age<hold)){
       const p=g.reduced?1:clamp(r.age/.48)
       rect(x,823+7*p,33*(1-p),13-7*p,red)
     }
   }
   if(g.file.aidUntil||heal){
     const x=166+38*g.maxHP
     c.save()
     c.globalAlpha=g.file.aidUntil?1:clamp((1.22-fx.age)/.26)
     if(!g.reduced&&heal)c.translate(0,-8*ready)
     rect(x-13,816,26,26,'#053c2c')
     rect(x-8,826,16,6,mint);rect(x-3,821,6,16,mint)
     if(heal)text('+1',x+20,830,19,mint)
     c.restore()
   }
 }
 // La silueta acompaña a la mano y luego al proyectil. Mantenerla en
 // el mismo lado del aro aunque la mira atraviese su centro.
 function grenadeMark(kind,x,y,r,side){
   const ink=grenades[kind].ink
   x=clamp(x+side*(r+17),19,1581)
   y=clamp(y,22,852)
   c.beginPath();c.arc(x,y,14,0,TAU);c.fillStyle=dark;c.fill()
   if(kind==='flash'){
     ring(x,y,3,ink,1,2)
     for(let i=0;i<8;i++){
       const angle=TAU*i/8,dx=Math.cos(angle),dy=Math.sin(angle)
       line(x+dx*6,y+dy*6,x+dx*11,y+dy*11,ink,2)
     }
   }else{
     for(const k of [-5,0,5]){
       c.beginPath();c.moveTo(x-8,y+k+1)
       c.bezierCurveTo(x-3,y+k-5,x+3,y+k+5,x+8,y+k-1)
       c.strokeStyle=ink;c.lineWidth=2;c.stroke()
     }
   }
 }
 // Una única exposición con recuperación continua. La posimagen fría
 // permanece en el punto de impacto, debajo de todos los instrumentos.
 function exposure(d){
   const x=1600*clamp(d.x),y=900*clamp(d.y)
   const k=clamp(d.power)*(1-clamp(d.age/d.duration))**2
   const rise=clamp(d.age/.055)
   const wash=c.createRadialGradient(x,y,0,x,y,490)
   wash.addColorStop(0,'#fff3d2b8');wash.addColorStop(.3,'#ffdf9e80');wash.addColorStop(1,'#ffcc7800')
   c.save()
   c.globalAlpha=k*rise*(.41+.59*Math.exp(-d.age*6))
   rect(x-490,y-490,980,980,wash)
   if(d.age>.065&&d.age<.39){
     const ghost=c.createRadialGradient(x,y,0,x,y,123)
     ghost.addColorStop(0,'#223e6555');ghost.addColorStop(.41,'#3a577e45');ghost.addColorStop(1,'#4c719400')
     c.globalAlpha=k*clamp((d.age-.065)/.08)*clamp((.39-d.age)/.245)
     rect(x-123,y-123,246,246,ghost)
   }
   c.restore()
 }
 function grenadeAlert(g,source,flight,ready){
   const kind=source.payload,{name,ink}=grenades[kind]
   // No prometer protección si el escudo se agota antes del impacto.
   const remaining=flight?source.duration-source.age:source.next+1.49+.15*(1-g.level)
   const protectedNow=kind==='flash'&&(ready||g.relay>remaining)
   let action
   if(protectedNow)action=ready?'Mantené la cobertura':'Escudo activo'
   else if(kind==='flash')action=flight?'Interceptá o cubrite':'Cubrite antes del destello'
   else action=ready?'La cobertura no frena la nube':flight?'Interceptá la granada':'Frená al lanzador'
   pill(name+'   /   '+action,800,790,protectedNow?cyan:ink,22)
 }
 function equipment(g,pts,input){
  const job=g.sector.job
  const tracked=g.tracking,k=g.signed
  const x=pts[k].x*1600,y=pts[k].y*900
  const locked=g.focus===k,ink=locked?cyan:yellow
  let help='Apuntá a la marca y confirmá con clic, F o pinza'
  const mark=(x,y,r,col)=>{
   ring(x,y,r,'#07121bd9',1,8);ring(x,y,r,col,1,3)
   for(const j of [-1,1]){
    line(x+j*(r-8),y,x+j*(r+10),y,col,3)
    line(x,y+j*(r-8),x,y+j*(r+10),col,3)
   }
  }
  if(job==='board'){
   for(let j=-12;j<=12;j++)rect(799+30*j,y+52,2,j%3?6:11,white)
   pill('ACOPLE   '+Math.floor(g.hold/.92*100)+' %',800,366,ink)
   help='Acompañá el enganche con la mira hasta fijarlo'
  }else if(job==='brake'){
   const valve=pts[0].x*1600,cy=pts[0].y*900,cx=.612*1600
   text(k?'ABIERTA':'VÁLVULA',valve,604,23,k?cyan:white,'center')
   for(let j=0;j<=24;j++){
    const a=-2.77+.099*j
    line(cx+Math.cos(a)*138,cy+Math.sin(a)*138,cx+Math.cos(a)*151,cy+Math.sin(a)*151,j<4?red:white,j%3?2:5)
   }
   for(const side of [-1,1])rect(cx-56,cy+78+side*2,112*clamp(g.hold/.92),2,ink)
   text((5*clamp(g.hold/.92)).toFixed(1).replace('.',',')+' BAR',cx,cy+54,28,cyan,'center')
   help=k?'Seguí la punta de la aguja con la mira hasta llegar a 5 bar':'Abrí la válvula con clic, F o pinza'
  }else if(job==='relay'){
   for(let i=0;i<60;i++){
     const a=i*TAU/60,dx=Math.cos(a),dy=Math.sin(a),r=i%5?184:176
     line(800+dx*r,459+dy*r,800+dx*192,459+dy*192,i<60*g.hold/.92?cyan:'#72bfc7',i%5?1.5:3)
   }
   for(const s of [-1,1]){
     line(800+s*39,459,800+s*165,459,'#40a1a877')
     line(800,459+s*39,800,459+s*165,'#40a1a877')
   }
   ring(x,y,16,ink,1,7)
   help='Seguí la señal con la mira hasta aislarla'
  }else if(job==='off'){
   if(k)help='Confirmá el corte en el centro del núcleo'
   else pill('QUITAR SEGURO',x,y+98,ink,22)
  }else if(['case','deliver','locks'].includes(job)){
   if(k&&job==='locks'){
     const x=pts[0].x*1600,y=pts[0].y*900
     line(x-10,y,x-2,y+8,cyan,4);line(x-2,y+8,x+15,y-11,cyan,4)
   }
   pill(g.task[1][k].toUpperCase(),x,job==='locks'?y+98:job==='deliver'&&k?685:657,ink,22)
  }else return false
  const wide=tracked&&g.prefs.assist
  if(job!=='deliver'||!k)mark(x,y,wide?97:tracked?71:job==='off'&&k?86:55,ink)
  if(g.hold>0)ring(x,y,wide?103:77,cyan,Math.max(g.pull?.value||0,clamp(g.hold/.92)),6)
  if(tracked&&g.entry&&locked)help='Mové un poco la mira para empezar'
  if(input.cam&&!tracked)help=job==='brake'?'Señalá la válvula y mantené la mira o hacé una pinza':'Señalá la marca y mantené la mira o hacé una pinza'
  if(input.cam&&job==='locks')help='Mantené la mira en el seguro o bajá la palma para tirar de él'
  pill(help,800,738,cyan,24)
  return true
 }
 function action(g,input){
  const panels=optics.project(g,input)
  if(!panels&&!g.terminal&&equipment(g,g.targets(),input))return
  const hint=input.cam?'Señalá con la palma · Pinza o mantené la mira para confirmar':'Apuntá y confirmá con clic o F'
  pill(g.terminal?(g.entry&&g.focus===0?'Mové la mira y volvé a señalar · No dispares':'Mantené la mira sobre la persona · No dispares'):hint,800,742,cyan,23)
 }
 // Un renglón entre el brazal y la corredera. Queda debajo de las
 // instrucciones del equipo, los avisos de peligro y la recarga.
 function transmission(g){
   const r=g.radio
   if(!r||g.phase==='clear'||g.phase==='failed')return
   if(r.scale!==scale){
     r.scale=scale
     r.lines=[]
     r.sender=r.who.toUpperCase()
     c.font='800 '+20*scale+'px Barlow, sans-serif'
     r.indent=c.measureText(r.sender).width+23
     c.font='800 '+23*scale+'px Barlow, sans-serif'
     const width=810-r.indent
     let end=g.entrance?.5:g.walkIn?.28:0
     const add=str=>{
       const w=c.measureText(str).width+r.indent
       end+=Math.max(1.82,.42+str.length/15)
       r.lines.push({str,w,end})
     }
     for(const sentence of r.message.match(/[^.!?]+[.!?]*/g)||[]){
       let line=''
       for(const word of sentence.trim().split(/\s+/)){
         const next=line?line+' '+word:word
         if(line&&c.measureText(next).width>width){add(line);line=word}
         else line=next
       }
       if(line)add(line)
     }
   }
   const part=r.lines.find(line=>line.end>g.t)
   if(!part)return
   const x=800-part.w/2
   rect(x-14,843,part.w+28,46,dark)
   rect(x-14,843,3,46,cyan)
   text(r.sender,x,866,20,cyan)
   text(part.str,x+r.indent,866,23)
 }
 function paint(g,input){
  c.clearRect(0,0,1600,900);scale=g.prefs.large?1.19:1
  if(g.entrance&&g.t<.5)return
  if(g.phase==='failed'){
    const t=clamp(g.transition/g.endDelay)
    if(g.fallSide)wound(g)
    const onset=g.fallSide&&!g.reduced?clamp(t*6):1
    rect(0,0,1600,900,'rgba(2,12,22,'+(.48*onset+.52*clamp((t-.6)/.4))+')')
    pill(g.message,800,384,yellow,26)
    pill('ZERO   /   RESTABLECIENDO ENLACE',800,451,cyan,22)
    rect(597,491,406,4,dark);rect(597,491,406*t,4,cyan)
    return
  }
  if(g.relink&&g.t<.31&&!g.reduced){rect(0,0,1600,900,'rgba(2,12,22,'+(1-g.t/.31)+')');return}
  const task=g.phase==='task',s=g.sector,aim=g.aim
  if(g.phase==='clear'&&g.exit&&!g.reduced){
   if(g.mode==='duo'&&g.transition>g.endDelay-1.5)pill('RELEVO   /   JUGADOR '+(2-s.index%2),800,740,yellow,27)
   else if(g.transition<1.48) pill(g.task?.[2]||'Sector seguro',800,763,cyan,26)
   if(g.fade>0){c.globalAlpha=g.fade;rect(0,0,1600,900,'#030810');c.globalAlpha=1}
   return
  }
  if(g.walkIn&&g.t<.28&&!g.reduced){
   c.globalAlpha=1-clamp(g.t/.28);rect(0,0,1600,900,'#030810');c.globalAlpha=1
   return
  }
  const dazzle=g.phase==='fight'&&g.dazzle
  const recovering=dazzle&&dazzle.age<dazzle.duration&&dazzle.power>0
  if(recovering&&!g.reduced)exposure(dazzle)
  const grad=c.createLinearGradient(0,0,0,900)
  grad.addColorStop(0,'#030b17de');grad.addColorStop(.154,'#0000');grad.addColorStop(.803,'#0000');grad.addColorStop(1,'#030a14e8')
  rect(0,0,1600,900,grad)
  wound(g)
  const expanded=g.prefs.instruments||g.prefs.large||g.reduced
  const quiet=!expanded&&g.phase==='fight'&&g.cover<.54
  if(!quiet){
  rect(36,35,5,58,cyan)
  text(num(s.m+1)+'  /  '+num(s.s+1)+'    '+s.name.toUpperCase(),55,43,20,cyan)
  text(s.title.toUpperCase(),54,78,34)
  text(String(g.file.score).padStart(7,'0'),1467,51,36,white,'right')
  text('RESCATES   '+num(g.file.saved),1467,87,19,cyan,'right')
  }
  if(g.mode==='duo')pill('JUGADOR '+(1+s.index%2),g.phase==='travel'?800:1210,g.phase==='travel'?136:57,yellow,g.phase==='travel'?29:20)
  if(g.phase==='travel')pill(s.hint,800,714,white,26)
  if(expanded&&g.phase==='fight'&&g.aux&&!g.aux.used){
    const v=g.beacon,x=v.x*1600,y=v.y*900
    const tag={exit:'SALIDA',shock:'CORTE',pulse:'ESCUDO'}[g.aux.resource]
    pill(tag,x,y-105,g.aux.resource==='exit'?yellow:cyan,18)
  }
  if(g.phase==='fight'&&(g.shutdown>0||g.relay>0))pill(g.shutdown>0?'CORTE   '+g.shutdown.toFixed(1):'ESCUDO   '+g.relay.toFixed(1),800,81,cyan)
  if(task&&g.handoff){
    allyTag(g.zeroLink)
    pill('ZERO   /   '+g.handoff,800,744,cyan,23)
    rect(645,774,310*clamp(g.actionTime/.62),3,cyan)
    return
  }
  if(task)action(g,input)
  allyTag(g.zeroLink)
  if(!task&&Number.isFinite(g.seconds))pill(g.seconds.toFixed(1)+' s',800,50,g.seconds<=5?red:yellow,27)
  let winding=null,inFlight=null
  for(const u of g.units){
    if(!u.hp||u.age<0||u.inside||u.leave>.84)continue
    const v=g.head(u),x=v.x*1600,y=v.y*900
    const preparing=g.phase==='fight'&&u.throwing>0&&grenades[u.payload]
    if(preparing){
      if(!winding||u.next<winding.next)winding=u
      const at=u.grip?g.project(u.grip.x,u.grip.y,u.grip.z):v
      grenadeMark(u.payload,at.x*1600,at.y*900,22,u.sign)
    }
    if(x<0||x>1600)continue
    if(u.friend){
      const height=(.84-.16*u.duck)*900/v.d
      const label=u.rescued?'A SALVO':u.kind==='civil'?'CIVIL':g.task[1][0].toUpperCase()
      if(expanded||task||u.held>0||u.rescued||g.phase==='travel'||Math.hypot(g.aim.x*1600-x,g.aim.y*900-y)<137)
        pill(label,x,y-height,cyan,18)
      else if(!u.rescued){
        const h=u.badge?u.badge.y*900-12:y-height,cx=u.badge?u.badge.x*1600:x
        line(cx-7,h,cx+7,h,dark,8);line(cx,h-7,cx,h+7,dark,8)
        line(cx-6,h,cx+6,h,cyan,3);line(cx,h-6,cx,h+6,cyan,3)
      }
      if(u.held>0&&!u.rescued)ring(x,y,27,cyan,clamp(u.held/.57))
      if(task)ring(x,y,37,cyan)
      continue
    }
    if(task)continue
    const r=clamp((u.kind==='boss'?1.34:u.kind==='drone'?.47:.41)*900/v.d,27,103)
    const boss=u.kind==='boss',guard=boss&&g.bossShield
    const col=guard?cyan:u.warn>.61?red:yellow
    if(u.warn>0){
      if(expanded){
        ring(x,y,r+6,'#07121a99',1,7);ring(x,y,r+6,col,u.warn,4)
        if(u.warn>.61&&!preparing)pill('!',x+r+14,y,col,21)
      }else{
        const q=u.throwing?u.grip:u.muzzle
        const at=q?g.project(q.x,q.y,q.z):v
        const xx=1600*at.x,yy=900*at.y,rad=14+8*(1-u.warn)
        ring(xx,yy,rad,'#07121ac0',u.warn,5);ring(xx,yy,rad,col,u.warn,2.5)
      }
    }
    const top=s.index===26&&!expanded&&u.kind==='guard'&&v.d>11?y+r+12:y-r-18
    const lock=Math.hypot(g.aim.x*1600-x,g.aim.y*900-y)<r*1.82
    if(expanded||lock||boss||u.hit)optics.health(u,x,top,guard,lock)
    if(g.squad?.u===u&&(expanded||lock)){
     for(const side of [-1,1]){
      line(x+side*(r+12),y-14,x+side*(r+12),y+14,cyan,3)
      line(x+side*(r+12),y-14,x+side*(r+4),y-14,cyan,3)
     }
     if(!boss)pill('APOYO 07',x,top-20,cyan,16)
    }
    if(u.zone&&u.hit>.08&&!boss){
     const part={head:'SENSOR',core:'NÚCLEO',arm:'BRAZO',leg:'PATA',rear:'PATA TRASERA',rotor:'ROTOR'}[u.zone.replace(/[LR]$/,'')]
     if(part&&u.damage[u.zone]>=1)pill((part==='PATA'&&u.kind==='guard'?'PIERNA':part)+'  ×',x,top-(g.squad?.u===u?54:20),yellow,16)
    }
    if(boss)pill(guard?'CAMPO · BAJÁ LOS DRONES':'NÚCLEO',x,top-24,guard?cyan:white,19)
  }
  for(const p of g.projectiles){
    if(!p.thrown)continue
    const v=g.mark(p),x=v.x*1600,y=v.y*900
    const r=clamp(309/v.d,22,80),type=grenades[p.payload]
    if(!type){ring(x,y,r,yellow,1,3);continue}
    if(!inFlight||p.duration-p.age<inFlight.duration-inFlight.age)inFlight=p
    ring(x,y,r,dark,1,6)
    ring(x,y,r,type.ink,1,3)
    grenadeMark(p.payload,x,y,r,p.x<0?-1:1)
  }
  if(!task&&g.phase!=='clear'){
    const ready=g.cover>.54
    // Las dos pantallas coinciden con el brazal y el visor del arma. El
    // arco indica carga también por longitud, incluso sin ver el color.
    if(!quiet||g.reload||g.hp<2||g.ammo[g.weapon]<3||g.aim.y>.55||g.injury||g.recovery||g.file.aidUntil||g.aim.x>.73){
    for(const side of [-1,1]){
      const left=side<0
      const x=left?84:1514,y=816,charge=left?g.hp/g.maxHP:g.reload||g.ammo[g.weapon]/g.gun.cap
      c.save()
      c.translate(x,y)
      c.fillStyle='#03111bdc';c.beginPath();c.arc(0,0,38,0,TAU);c.fill()
      c.drawImage(schematic(left?(ready?'knuckle':'cuff'):(g.reload?'brake':'sight')),-32,-32,64,64)
      ring(0,0,37,'#457282a0',1,2)
      ring(0,0,37,charge<.21?yellow:cyan,charge,3)
      for(let n=0;n<8;n++){c.rotate(TAU/8);rect(-1,-43,2,4,'#d5ffffab')}
      c.restore()
    }
    optics.caption(ready?'A CUBIERTO':'VECTOR  /  BLINDAJE',145,798,17,cyan)
    if(ready){
      const b=g.plate,ink=b.left<=3?yellow:cyan
      optics.caption((b.age<b.duration?'EN MOVIMIENTO':'COBERTURA')+'   '+num(b.left)+' / 10',145,746,17,ink)
      for(let j=0;j<10;j++)rect(145+20*j,760,16,5,j<b.left?ink:'#475261')
    }
    vitality(g)
    text(num(g.ammo[g.weapon])+' / '+g.gun.cap,1453,816,40,g.ammo[g.weapon]?white:yellow,'right')
    optics.caption(g.loadout.hud+'  /  '+g.gun.name.toUpperCase(),1452,771,16,cyan,'right')
    for(let n=0;n<g.gun.cap;n++)rect(1452-134+n*(135/g.gun.cap),851,135/g.gun.cap-1,5,n<g.ammo[g.weapon]?cyan:'#59799086')
    }
    if(recovering){
      pill('DESTELLO   /   RECUPERANDO VISOR',800,735,grenades.flash.ink,18)
      rect(675,754,250*clamp(dazzle.age/dazzle.duration),3,grenades.flash.ink)
    }
    // Una sola orden en la franja inferior. Priorizar el impacto próximo
    // sobre la preparación de otro lanzamiento y evitar sugerir salir.
    if(g.phase==='fight'&&(inFlight||winding)){
      grenadeAlert(g,inFlight||winding,!!inFlight,ready)
      if(ready&&g.reload)rect(675,821,250*g.reload,7,cyan)
    }else if(ready){
      const b=g.plate
      const tip=b.age<b.duration?(b.to<b.from?'←   CAMBIO DE COBERTURA':'CAMBIO DE COBERTURA   →'):
        g.brace>.12?'TIRO A CIEGAS':g.reload>0?'RECARGANDO':
        input.cam?'PINZA CON LA OTRA MANO · TIRO A CIEGAS':'DISPARÁ A CIEGAS · SOLTÁ LA COBERTURA PARA ASOMARTE'
      pill(tip,800,802,cyan,18)
      if(g.reload)rect(675,833,250*g.reload,7,cyan)
    }else if(g.danger>.62)pill('¡CUBRITE!',800,790,red,28)
    else if(s.index===0&&g.t<9&&g.phase==='fight')pill(input.cam?'Pinza para disparar · Puño para cubrirte':'Clic para disparar · Espacio para cubrirte y recargar',800,795,white,22)
  }
  transmission(g)
  if(g.phase==='clear'&&g.file.finished&&!g.terminal&&s.job==='off'){
   const n=g.reduced?12:Math.floor(clamp((g.transition-.38)/1.67)*12)
   for(let j=0;j<12;j++){
     const x=464+56*j
     rect(x,574,49,47,j<n?cyan:dark)
     text(num(j+1),x+24,598,20,j<n?dark:white,'center')
   }
   pill(n<12?'ÍCARO DESCONECTADA   /   CONTROL LOCAL   '+num(n)+' DE 12':g.task[2],800,673,cyan,26)
   return
  }
  if(g.phase==='clear'){pill(g.task?.[2]||'Sector seguro',800,673,cyan,26);return}
  else if(g.messageTime>0)pill(g.message,800,task?685:120,yellow,21)
  if(input.lost&&(task||g.phase==='fight'))pill(input.status,800,302,cyan,31)
  const x=aim.x*1600,y=aim.y*900,r=14+g.kick*9,col=g.hit>.1?yellow:g.cover>.54?cyan:white
  if(input.progress>0||g.hold>0&&!g.tracking&&!['brake','locks','case','deliver','off'].includes(g.sector.job))ring(x,y,34,cyan,g.hold>0?g.hold/.92:input.progress,5)
  if(g.phase==='fight'&&!input.lost&&g.cover<.5){
    const target=g.trace(aim)
    if(target?.u?.friend){
      if(!target.u.rescued){
        ring(x,y,26,cyan,1,2)
        line(x-16,y+18,x+16,y-18,cyan,3)
      }
    }else if(target?.kit){
      const k=target.q
      const label=g.hp===g.maxHP?'BOTIQUÍN   /   GUARDAR +1':'BOTIQUÍN   /   CURAR +1'
      pill(label,k.x*1600,k.y*900-.29*900/k.d-27,mint,19)
      ring(x,y,23,mint,1,2)
    }else if(target?.gate){
      pill('ZERO  /  TRABAR',x,y-46,yellow,17)
    }else if(target?.b){
      // Distinguir una placa destructible del sensor que queda detrás.
      // Una marca por punto de resistencia, sólo al apuntar al objeto.
      const {hp,max}=target.b
      const left=x-max*5,base=y-32
      rect(left-2,base-2,max*10+3,10,'#06121def')
      for(let i=0;i<max;i++)rect(left+10*i,base,8,6,i<hp?yellow:'#44565e')
    }else if(target?.u&&!g.reduced&&g.hit>.1){
      const offset=22+7*(1-g.hit)
      for(const a of [-1,1])for(const b of [-1,1])
        line(x+a*offset,y+b*offset,x+a*(offset+6),y+b*(offset+6),yellow,3)
    }
  }
  if(g.phase==='fight'&&g.cover>.5)return
  ring(x,y,r,'#07121be0',1,5);ring(x,y,r,col,1,2)
  for(const j of [-1,1]){
    line(x+j*(r-4),y,x+j*(r+9),y,col,2.5)
    line(x,y+j*(r-4),x,y+j*(r+9),col,2.5)
  }
  rect(x-2,y-2,4,4,col)
 }
 return paint
}
