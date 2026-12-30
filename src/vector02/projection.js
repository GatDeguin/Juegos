import {schematic} from './plates.js'
// Óptica de Zero. Las piezas del visor se componen en el HUD para que
// el texto y los blancos conserven su tamaño al bajar la resolución 3D.
const ice='#83f4ff',silver='#e3fbff',gold='#ffd28a',edge='#4dddee70'
const unit=n=>Math.max(0,Math.min(1,n))
const ease=n=>1-(1-unit(n))**3
const markings={doors:'ACCESO',seal:'MAMPARO',start:'SEÑAL',uncouple:'ACOPLE',
 copy:'MEMORIA',proof:'CUSTODIA',local:'CONTROL LOCAL',verify:'FOLIO'}
export function projection(c,{line,rect,ring,text}){
 function shape(ps,fill,stroke,width=1.35){
  c.beginPath()
  for(let i=0;i<ps.length;i++)c[i?'lineTo':'moveTo'](...ps[i])
  c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 }
 function caption(t,x,y,size,col=ice,align='left'){
  c.font='600 '+size+'px Mono, monospace'
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.fillText(t,x,y)
 }
 function glass(x,y,w,h,active=false){
  const a=x+w,b=y+h
  const rim=active?gold:ice
  const fill=c.createLinearGradient(x,y,x,b)
  fill.addColorStop(0,active?'#164950f5':'#0e3f55e0')
  fill.addColorStop(.39,'#032133df');fill.addColorStop(1,'#031622ee')
  shape([[x,y+13],[x+13,y],[a-26,y],[a,y+25],[a,b-5],[a-5,b],[x+27,b],[x,b-27]],fill,active?gold:edge,1.7)
  line(x+14,y,a-50,y,rim,2);line(a-53,b,a-5,b,rim,3)
  line(x+6,y+27,x+6,b-43,edge,1)
  for(let i=0;i<4;i++)line(a-38-i*7,y+8,a-34-i*7,y+3,rim,1)
 }
 function source(g,x,y,w,h){
  if(g.terminal||g.castX==null||!g.zeroLink)return
  const px=g.castX*1600,py=g.castY*900
  const strength=g.zeroLink.alpha*(g.reduced?1:Math.min(1,g.actionTime*3))
  const light=c.createLinearGradient(px,py,x+w,py)
  light.addColorStop(0,'#91fdff78');light.addColorStop(.19,'#22d6ff23');light.addColorStop(1,'#47ddff00')
  c.save();c.globalAlpha=strength
  c.globalCompositeOperation='lighter'
  shape([[px,py],[x,y],[x+w,y],[x+w,y+h],[x,y+h]],light)
  for(const dy of [0,h])line(px,py,x,y+dy,'#87faff5e',1.3)
  // El haz nace en la lente que lleva debajo del cardán. Un marcador
  // superpuesto de la óptica enemiga ocultaría la propia montura de Zero.
  const glow=c.createRadialGradient(px,py,0,px,py,19)
  glow.addColorStop(0,'#d9ffff');glow.addColorStop(.23,'#55faff87');glow.addColorStop(1,'#32caff00')
  rect(px-19,py-19,38,38,glow)
  line(px-16,py,px+16,py,'#87faff94',1)
  c.restore()
 }
 // Plano de asalto en proyección oblicua. La trayectoria se dibuja entre
 // hitos de la ruta que realmente se va a jugar.
 function plan(x,y,isRoof,g,focus,pressure){
  c.save()
  c.translate(x,y)
  const drift=g.reduced?0:(g.aim.x-.5)*.16
  const project=(u,v,z=0)=>[(u-v)*17+(u+v)*drift*12,(u+v)*6.8-z*12]
  const segment=(a,b,col,w=1)=>line(...project(...a),...project(...b),col,w)
  const box=(u,v,width,length,h)=>{
   const face=(p,col)=>shape(p.map(a=>project(...a)),col,'#78ebf9b6',1)
   const a=[u,v,h],b=[u+width,v,h],d=[u,v+length,h],e=[u+width,v+length,h]
   face([d,e,[e[0],e[1]],[d[0],d[1]]],'#0b3848ed')
   face([b,e,[e[0],e[1]],[b[0],b[1]]],'#17667bf0')
   face([a,b,e,d],'#287793e0')
   for(let i=1;i<h;i+=1.5)segment([u,v+length,i],[u+width,v+length,i],'#6de7fa82')
  }
  for(let j=-4;j<=4;j++){
    segment([-4,j],[4,j],'#41c7e344');segment([j,-4],[j,4],'#41c7e344')
  }
  if(isRoof){
   box(-3,-3,3,2,3.4);box(1,-3,2,3,3.4);box(-3,1,3,2,2.2)
   segment([1.7,-2.1,3.4],[1.7,-2.1,5.9],silver,2)
   const aerial=project(1.7,-2.1,6.1)
   ring(...aerial,3,gold)
   if(focus)ring(...aerial,7+pressure*6,'#a7f7ffb0',1,1.5)
  }else{
   for(const v of [-3,-1.6,1.8])box(-3,v,2.5,1.15,v===-3?2.5:1.3)
   box(.7,-2,2,2.4,1.3)
   segment([1,2],[1,2,5.2],ice,4);segment([1,2,5.2],[1,-1,5.2],ice,4)
   segment([1,-1,5.2],[1,-1,3.8+pressure*.7],gold,1.6)
   for(let j=1;j<4;j++)segment([1.2,j+.4],[3.8,j+.4],'#57cad889',1.4)
  }
  const path=isRoof?[[-3,4,2.3],[-1,2,2.3],[-1,-1.4,3.5],[1.9,-1.4,3.5]]:[[-1,4,.3],[0,1,.3],[0,-2.8,.3],[2,-3.5,.3]]
  const progress=g.reduced?1.5:((g.actionTime*.31)%1)*3
  for(let i=1;i<path.length;i++){
   segment(path[i-1],path[i],'#021620',6)
   segment(path[i-1],path[i],focus?gold:ice,2.2+pressure*1.3)
   const node=project(...path[i-1])
   ring(...node,3,silver,1,2)
   if(progress>=i-1&&progress<i){
    const q=path[i-1].map((a,j)=>a+(path[i][j]-a)*(progress-i+1))
    const at=project(...q)
    ring(...at,4,ice,1,4)
    ring(...at,7.5,'#a3faff79',1,2)
   }
  }
  ring(...project(...path.at(-1)),7,gold,1,2)
  c.restore()
 }
 // Vista previa del actuador, independiente de la posición de los blancos.
 function mechanism(job,i,x,y,t,col){
  if(job==='start'){
   for(let j=0;j<3;j++)ring(x-17+17*j,y,5,j===0&&!t||j===2&&t?col:edge,1,3)
  }else if(job==='copy'||job==='proof'){
   for(let j=0;j<3;j++){
    const a=x-14+(j-1)*t*7,b=y-7+(j-1)*5
    rect(a,b,28,13,'#031723')
    line(a,b,a+28,b,col,2)
    line(a,b,a,b+12,col)
    line(a+28,b,a+28,b+12,col)
   }
  }else if(job==='stop'&&i){
   line(x-20,y-7,x+20,y-7,col,2)
   for(let j=-1;j<=1;j++)ring(x+16*j,y+3,5,col,1,2)
   if(t>.5)rect(x-4,y-14,8,6,col)
  }else{
   const gap=2+10*t
   for(const side of [-1,1]){
    const a=x+gap*side
    rect(side<0?a-10:a,y-10,10,20,col)
    line(a,y,a+side*14,y,col,3)
   }
   if(job==='uncouple')line(x-gap,y,x+gap,y,edge)
  }
 }
 function panel(g,pts,list){
  const job=g.sector.job,route=job==='route',verify=job==='verify',local=job==='local'
  const H=route?310:verify||local?220:154
  for(let i=0;i<list.length;i++){
   const x=pts[i].x*1600,y=pts[i].y*900,f=i===g.focus,done=i<g.signed&&!verify&&!route
   const top=y+71-H,active=f&&!done
   const age=g.lastAction?.k===i?g.actionTime-g.lastAction.at:Infinity
   const flash=g.reduced?0:1-unit(age/.43)
   const focus=active?(g.reduced?1:ease((g.focusTime??0)/.16)):0
   const progress=active?unit(g.hold/.92):0
   const pressure=done?1:focus*(.42+.58*progress)
   const accent=done?'#75ffce':active?gold:ice
   glass(x-157,top,314,H,active)
   if(f||flash){
    // La montura queda fija. Los topes se cierran hacia el pulsador.
    const inset=g.reduced?0:6*focus+4*progress
    for(const sign of [-1,1]){
     const end=x+(149-inset)*sign
     line(end,y-17,end,y+29,accent,3)
     for(const v of [-17,29])line(end,y+v,end-sign*10,y+v,accent,2)
    }
    if(flash){
     c.save();c.globalAlpha=.19*flash
     rect(x-140,top+14,280,H-35,accent)
     c.restore()
    }
   }
   if(route){
     plan(x,y-132,i,g,f,pressure)
     caption(i?'B    /    AÉREO':'A    /    TERRESTRE',x-123,y-47,17,accent)
     text(i?'Drones en altura':'Guardias y sabuesos',x,y+36,19,ice,'center')
   }else if(verify){
     for(let n=0;n<62;n++){
      const code=list[i].charCodeAt(n%list[i].length)
      if(((code*n+n*3)%11)<6)rect(x-121+4*n,top+32,1+code%3,40,ice)
     }
     // La luz recorre cualquier folio por igual, sin revelar el válido.
     if(active){
      const sweep=g.reduced?.5:ease((g.focusTime??0)/.58)
      const a=x-122+244*sweep
      rect(a-11,top+26,11,51,'#ffe8a336')
      line(a,top+24,a,top+80,gold,3)
     }
   }else if(local){
     for(let j=0;j<4;j++){
      const q=x-88+j*58
      if(j<3)line(q+20,top+54,q+38,top+54,done?accent:edge)
      ring(q,top+54,19,done?accent:edge,1,2)
      if(active)ring(q,top+54,19,gold,unit(progress*4-j),3)
      caption(String(i*4+j+1).padStart(2,'0'),q,top+54,17,done?ice:silver,'center')
     }
   }else{
     mechanism(job,i,x-105,y-37,pressure,accent)
   }
   if(!route){
    const cap=done?(local?'EN LÍNEA':'SALIDA ABIERTA'):job==='stop'?(i?'CINTA':'EVACUACIÓN'):markings[job]||'ENLACE'
    caption(cap+(list.length>1&&!done?'  '+String(i+1).padStart(2,'0'):''),x,y-36,16,accent,'center')
    if(done){
     line(x+103,y-36,x+110,y-29,accent,3)
     line(x+110,y-29,x+124,y-45,accent,3)
    }
   }
   text(list[i].toUpperCase(),x,y+(route?-4:11),route?31:27,done?accent:silver,'center')
   if(active||done){
    rect(x-125,y+57,250,4,'#336077')
    rect(x-125,y+57,250*(done?1:progress),4,accent)
   }
  }
 }
 function project(g,input){
  const [title,list]=g.task,pts=g.targets(),job=g.sector.job
  const key=['case','locks','deliver','off'].includes(job)
  const route=job==='route'
  const x=pts[0].x*1600-157
  const equipment=['relay','board','brake'].includes(job)
  const top=route?332:job==='verify'||job==='local'?422:488
  rect(0,0,1600,900,g.terminal?'#01091124':key||equipment?'#01091109':'#01091161')
  if(!key&&!g.terminal)equipment?source(g,job==='relay'?571:378,job==='board'?402:289,0,job==='board'?190:352):source(g,x,top,1600-2*x,642-top)
  if(key)job==='off'?source(g,622,522,0,121):source(g,524,279,0,342)
  const baseline=key?131:165
  const w=Math.max(500,Math.min(1130,26*title.length))
  const band=c.createLinearGradient(800-w*.57,0,800+w*.57,0)
  for(const [t,col] of [[0,'#061c2b00'],[.14,'#051827cf'],[.5,'#051624ed'],[.86,'#051827cf'],[1,'#061c2b00']])band.addColorStop(t,col)
  rect(800-w*.57,baseline-27,w*1.14,80,band)
  caption(g.terminal?'POLICÍA    /    DETENCIÓN':route?'ZERO    /    PLANO DE ARGOS':'ZERO    /    CONTROL REMOTO',800,baseline-9,16,ice,'center')
  text(title.toUpperCase(),800,baseline+26,31,silver,'center')
  line(800-w*.37,baseline+54,800+w*.37,baseline+54,edge)
  if(route)caption('ESCUADRÓN 07    /    CUATRO AGENTES EN POSICIÓN',800,262,17,silver,'center')
  if(equipment||key||g.terminal)return false
  panel(g,pts,list)
  return true
 }
 function health(u,x,y,guard,lock){
   const n=Math.min(7,u.max),boss=u.kind==='boss',w=boss?137:51
   const col=guard?ice:'#ff7861'
   const left=x-w/2
   // Hasta adquirir un blanco, dos marcas abiertas dejan ver la silueta.
   // El aviso de ataque, el daño y los jefes conservan la lectura completa.
   if(!lock&&!boss&&u.hp===u.max&&!u.warn){
     for(const s of [-1,1]){
       line(x+s*6,y+2,x+s*13,y-1,'#1b0d11c7',5)
       line(x+s*6,y+2,x+s*13,y-1,col,2)
     }
     return
   }
   shape([[left-5,y-5],[left+w+5,y-5],[left+w+5,y+2],[left+w,y+7],[left,y+7],[left-5,y+2]],'#030e18e3',edge,1)
   if(lock&&u.kind==='guard'){
     rect(left-42,y-11,34,22,'#02111eee')
     c.drawImage(schematic('keel'),left-42,y-17,34,34)
   }
   for(let i=0;i<n;i++){
    const q=Math.min(1,Math.max(0,u.hp/u.max*n-i))
    rect(left+i*w/n,y-1,w/n-1.5,5,'#904c514f')
    if(q>0)rect(left+i*w/n,y-1,(w/n-1.5)*q,5,col)
   }
 }
 return {project,health,glass,caption}
}
