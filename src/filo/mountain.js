// Distances in metres, d positive downhill. The renderer and contact solver sample the same surface.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export const approach=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt))
export const rnd=i=>{const x=Math.sin(i*731.733+23.453)*82353.132;return x-Math.floor(x)}
export const routes=[
 ['La cornisa',4800,920,'Travesía completa',[0,780,1510,2220,3170,3820,4800]],
 ['El bosque',950,173,'Esquivá las lengas',[0,0,950,950,950,950,950]],
 ['Parque',920,155,'Cajones y saltos',[0,0,0,920,920,920,920]],
 ['Glaciar',1080,216,'Hielo y velocidad',[0,0,0,0,1080,1080,1080]],
 ['Aurora',1250,230,'Descenso nocturno',[0,0,0,0,0,0,1250]],
 ['Escuela',380,50,'Primeras curvas',[0,380,380,380,380,380,380]]
]
export const zoneNames=['La cornisa','Las lengas','Parque','Glaciar azul','Viento cruzado','Aurora austral']
export const boards=[
 {label:'Clásica',drag:1,limit:26.6,turn:1,pop:1},
 {label:'Velocidad',drag:.73,limit:31.6,turn:.96,pop:1},
 {label:'Giro corto',drag:1,limit:26.6,turn:1.24,pop:1},
 {label:'Acrobacia',drag:1,limit:26.6,turn:1.04,pop:1.19}
]
export const dt=1/120
// After a stalled browser frame, the last input must not steer through an entire obstacle.
export const frameStep=ms=>clamp(ms*.001,0,6*dt)
export function course(id){
 const [name,length,drop,subtitle,limits]=routes[id],school=id===5
 const zone=d=>{let i=0;while(i<5&&d>=limits[i+1])i++;return d>=length?zone(length-1):i}
 const center=d=>10*Math.sin(d*.024)+5*Math.sin(d*.043)+15*Math.sin(d*.009)
 const tangent=d=>(center(d+1)-center(d-1))*.5
 const grade=drop/length
 const base=d=>-grade*d+1.5*Math.sin(d*.057)+.32*Math.sin(d*.113)
 const wh=[9,7.5,10,7.6,8,10]
 const half=d=>school?11:wh[zone(d)]
 const finale=school?-1:length-(id===3?128:94)
 // En Glaciar dejamos cielo abierto hasta después de la recepción.
 const iceEnd=id===3?finale-44:limits[4]
 const features=[],gates=[],jumps=[],boxes=[]
 function add(kind,d,x=0,w=1){features.push({kind,d,x,w})}
 for(let d=54;d<length-45;d+=school?42:63){
   const z=zone(d)
   if(z===2||!school&&d>finale-21)continue
   const x=Math.sin(gates.length*2.24+.8)*(school?2.8:3.65)
   const g={kind:'gate',d,x,w:school?3.45:2.65}
   gates.push(g);features.push(g)
 }
 if(!school){
  for(let d=limits[1]+61,n=0;d<limits[2]-38;d+=86,n++){
   if(n%3===1)add('log',d,0,7.8)
   else add('tree',d,(n%2?-1:1)*(2.9+rnd(d)*1.3),.67)
  }
  for(let d=limits[2]+56,n=0;d<Math.min(limits[3]-65,finale-99);d+=101,n++){
   if(n%3===0){add('rail',d,0,1.25);boxes.push(d)}
   else {add('jump',d,0,4.8);jumps.push(d)}
  }
  add('jump',finale,0,4.8)
  jumps.push(finale)
  for(let d=limits[4]+60;d<limits[5]-50;d+=72)add('rock',d,rnd(d)<.5?-4:4,1.45)
 }
 features.sort((a,b)=>a.d-b.d)
 function lift(d,x){
  if(Math.abs(x)>5.8)return 0
  let h=0
  for(const top of jumps){
   const u=d-top
   if(u>=-13&&u<15){h=(top===finale?3.3:2.5)*(u<=0?((u+13)/13)**2:1-smooth(u/15));break}
  }
  return h*smooth((5.8-Math.abs(x))/1.4)
 }
 function shoulder(x,z){
  const gap=x-(school?11:wh[z])
  return ((z===0&&!school)||z===5)?-Math.pow(Math.max(0,gap+2),1.32)*.28:
    Math.min(6,Math.pow(Math.max(0,gap+1),1.4)*.19)
 }
 function bed(d,x=0){
  const side=Math.abs(x),z=zone(d)
  // Join adjacent cross-sections, including the out-of-bounds skirt.
  // A step from a negative cornice to a raised forest bank made a sheer wall.
  let hill=shoulder(side,z)
  if(!id&&side>6.5){
   const mixAt=i=>mix(shoulder(side,i-1),shoulder(side,i),smooth((d-limits[i]+48)/96))
   if(z>0&&d<limits[z]+48)hill=mixAt(z)
   else if(z<5&&d>limits[z+1]-48)hill=mixAt(z+1)
  }
  const uneven=.13*Math.sin(x*.62+d*.12)+.075*Math.sin(x*1.16-d*.27)
  const h=base(d)+hill+(.4+smooth(side/6))*uneven+.042*x*Math.sin(d*.065)+lift(d,x)
  // Grade the snow under both terraces to the same datum as the barrier.
  // Blend back into the bank beyond the rear bench, retaining the skyline.
  if(d>length-34&&d<length+28&&side>half(d)-.36&&side<21){
   const edge=Math.max(10,half(d))
   const t=smooth((d-length+34)/14)*smooth((length+28-d)/13)*
     smooth((side-half(d)+.36)/(edge-half(d)+.36))*smooth((21-side)/6)
   if(t>0)return mix(h,bed(d,Math.sign(x)*(half(d)-.36))-.1,t)
  }
  return h
 }
 // The metal deck is level across its width. Snow ramps lead onto
 // and off it. They use the same heights for the mesh and the rider.
 function y(d,x=0,terrain=false){
  const h=bed(d,x)
  if(Math.abs(x)>2.2||!boxes.length||d<boxes[0]-4||d>boxes.at(-1)+17)return h
  for(const start of boxes){
   const t=d-start
   if(t< -4||t>17)continue
   const flat=smooth((2.2-Math.abs(x))/.95)
   const ramp=smooth((Math.min(t,13-t)+4)/4)
   const under=terrain?.32*smooth(Math.min(t,13-t)/2.4):0
   return mix(h,bed(d,0)+.414*ramp-under,flat)
  }
  return h
 }
 function tunnel(d){
   if(zone(d)!==3)return 0
   const t=d-limits[3]
   const p=t%152
   return smooth(Math.min((p-19)/12,(133-p)/12,(iceEnd-d-10)/10))
 }
 function climate(d){
   const z=zone(d)
   const fade=i=>smooth(Math.min((d-limits[i]+32)/66,(limits[i+1]-d+35)/66))
   const night=limits[5]===length?0:limits[5]===0?1:smooth((d-limits[5]+85)/166)
   return {z,night,ice:tunnel(d),forest:z===1?fade(1):0,storm:z===4?fade(4):0,park:z===2?fade(2):0}
 }
 return {id,name,length,drop,subtitle,school,limits,zone,half,y,bed,base,center,tangent,features,gates,climate,tunnel,iceEnd,finale}
}
// Project the simulated centreline and the rider's lateral displacement onto the illustrated map.
// Resample by metres, so braking, frame rate and time spent at rest cannot stretch a turn.
export function routeLine(c,history){
 const count=Math.ceil(c.length/4),points=[]
 let j=0
 const origin=c.center(0),end=c.center(c.length)
 for(let i=0;i<=count;i++){
  const u=i/count,d=u*c.length
  let x=0
  if(history?.length){
   while(j+1<history.length&&history[j+1].d<=d)j++
   const a=history[j],b=history[j+1]||a
   x=mix(a.x,b.x,clamp((d-a.d)/Math.max(.000001,b.d-a.d)))
  }
  const bend=c.center(d)-mix(origin,end,u)
  const offset=clamp(500/c.length,.43,1.15)*bend+1.54*x
  const altitude=(-c.base(d)+c.base(0))/(c.base(0)-c.base(c.length))
  const east=884-u*318+38*Math.sin(2*Math.PI*u)+offset
  const south=83+355*altitude+offset*.39
  points.push([+east.toFixed(2),+south.toFixed(2)])
 }
 return points
}
// Predict the boardslide only on a line that reaches the box. Store the exit for replay.
export function grabAmount(s){return s.grip*smooth((s.air-.025)/.30)}
export function slideAmount(c,s){
 const next=c.features[s.next]
 if(s.rail)return smooth((16.8-(s.rail-s.d))/7.5)*smooth((s.rail-s.d+3.8)/7.5)*smooth((s.t-(s.mount??-1))/.19)
 if(s.lastRail&&s.lastRail>s.d-3.8)return smooth((s.lastRail-s.d+3.8)/7.5)
 if(next?.kind!=='rail'||s.airTime||next.d-s.d>=3.8)return 0
 const miss=Math.abs(s.x+s.vx*(next.d-s.d)/Math.max(s.v,1)-next.x)
 return smooth((3.8+s.d-next.d)/7.5)*smooth((next.w+.21-miss)/.42)
}
export function initial(){
 return {d:0,x:0,v:3,vx:0,t:0,air:0,rise:0,lean:0,tuck:0,edge:0,brake:0,spin:0,grip:0,airTime:0,
  last:0,switched:false,align:0,lookSide:1,grabTime:0,score:0,streak:0,won:0,combo:0,top:0,next:0,rail:0,land:0,bump:0,boost:0,ang:0}
}
export function simulate(c,s,u,h,emit){
 const board=boards[c.school?0:u.board]||boards[0]
 const z=c.zone(s.d),ice=z===3&&s.d<c.iceEnd,wind=z===4?Math.sin(s.d*.112)*2.9:0
 s.t+=h
 const previousHeight=s.airTime?c.y(s.d,s.x)+s.air:0
 s.lean=approach(s.lean,clamp(u.turn,-1,1),8,h)
 s.tuck=approach(s.tuck,u.tuck,10,h)
 s.brake=approach(s.brake,u.brake,9,h)
 s.land*=Math.exp(-h*7);s.bump*=Math.exp(-h*6);s.boost=Math.max(0,s.boost-h)
 const slope=clamp((c.y(s.d-.8,s.x)-c.y(s.d+.8,s.x))/1.6,-.28,.56)
 const grounded=!s.airTime
 // Al salir de un 180 cambia el pie adelantado. La tabla conserva el
 // ángulo residual mientras el cuerpo vuelve a cargar el nuevo canto.
 s.lookSide=approach(s.lookSide,s.switched?-1:1,7,h)
 if(grounded){
  s.align=approach(s.align,0,14,h)
  s.grip=approach(s.grip,0,19,h)
 }
 const grip=ice?.68:1, side=Math.abs(s.x),limit=c.half(s.d)
 const target=s.lean*Math.min(10*board.turn,s.v*.72)
 const edge=clamp((side-limit+2.8)/2.8)
 if(grounded){
  const correction=-(.39*s.x+edge*12*Math.sign(s.x))*(u.assist?1:.44)
  const accel=(target-s.vx)*3.6*board.turn*grip+wind+correction
  s.vx+=clamp(accel,-18*board.turn,18*board.turn)*h
  s.edge=approach(s.edge,clamp(Math.abs(s.lean)*.72+Math.abs(accel)/34+u.skid*.3+s.brake),9,h)
  const drag=(.0057-s.tuck*.0022)*s.v*s.v*board.drag
  s.v+=h*(9.81*slope/Math.sqrt(1+slope*slope)+1.33+(s.boost?2.8:0)-drag-.23*grip-s.edge*.83-s.brake*10-u.skid*1.25-edge*3.4)
 }else s.v+=h*.4
 s.v=clamp(s.v,2.25,c.school?10:board.limit)
 s.top=Math.max(s.top,s.v)
 s.x+=s.vx*h
 s.d=Math.min(c.length,s.d+h*s.v*Math.sqrt(1-clamp(s.vx**2/s.v**2,0,.65)))
 if(side>limit){s.x=Math.sign(s.x)*(limit-.26);s.vx=-Math.sign(s.x)*2.1;s.v*=.74;s.streak=0;s.bump=1;emit('Borde de pista','hit')}
 const takeoff=(v,grade=slope)=>{
  s.rail=0;s.airTime=.001;s.rise=v-grade*s.v;s.spin=0;s.align=0;s.last=0;s.grabTime=0;s.grip=0;emit('','jump')
 }
 if(u.jump&&grounded&&!s.rail&&s.land<.26){
  const lip=c.features[s.next]
  if(lip?.kind==='jump'&&Math.abs(s.x-lip.x)<lip.w&&lip.d-s.d<s.v*.18)s.pop=1+.7*s.tuck
  else takeoff((3.65+s.tuck*1.85)*board.pop)
 }
 const ride=f=>{
  s.rail=f.d+13;s.lastRail=s.rail;s.vx=0
  s.mountD=s.d;s.mount=s.land>.99?s.t:-1
  emit(s.mount<0?'Boardslide':'','rail')
 }
 while(s.next<c.features.length&&s.d>=c.features[s.next].d){
  const f=c.features[s.next++],dist=Math.abs(f.x-s.x)
  if(f.kind==='gate'){
    if(dist<f.w){
     s.won++;s.streak++;s.combo=Math.max(s.combo,s.streak)
     const pts=100+Math.min(5,s.streak-1)*25+(dist<.65?50:0)
     s.score+=pts;s.boost=.62
     emit((dist<.65?'Centro':s.streak>1?'Enlace ×'+s.streak:'Puerta')+'  +'+pts,'gate')
    }else{s.streak=0;emit('Puerta perdida','miss')}
  }else if(f.kind==='jump'){
    const grade=(c.base(s.d-1)-c.base(s.d+1))*.5
    if(dist<f.w&&!s.airTime)takeoff(((f.d===c.finale?8:5.8)+Math.max(s.pop||0,s.tuck*1.35)+s.v*.046)*board.pop,grade)
    s.pop=0
  }else if(f.kind==='rail'&&dist<f.w&&!s.airTime){
    ride(f)
  }else if(f.kind==='log'&&s.tuck>.42){
    s.score+=160;emit('Paso bajo  +160','gate')
  }else if((f.kind==='tree'||f.kind==='rock'||f.kind==='log')&&dist<f.w+.29&&(f.kind==='log'||s.air<1.1)){
    emit('Caída','fall');return
  }
 }
 if(s.rail){
  s.x=approach(s.x,0,4,h);s.vx=0
  if(s.d>=s.rail){
   // Rozar el extremo con la punta de la tabla no completa el truco.
   const slide=s.rail-s.mountD>=2&&s.t-s.mount>=.14
   s.rail=0
   if(slide){s.score+=250;s.land=.6;emit('Boardslide  +250','gate')}
   else s.lastRail=0
  }
 }
 if(s.airTime){
  // Integrate in world space. Terrain only decides where flight ends.
  const ground=c.y(s.d,s.x),clearance=s.air
  s.air=(grounded?0:previousHeight-ground)+h*(s.rise-4.905*h)
  s.airTime+=h;s.rise-=9.81*h
  s.spin+=h*clamp(u.spin,-1,1)*Math.PI*2.35
  s.grip=approach(s.grip,u.grab?1:0,13,h)
  // La mano debe llegar al canto en vuelo. Un toque de un cuadro
  // no cuenta como agarre, y la ficha se cobra recién al aterrizar.
  s.grabTime=grabAmount(s)>.87?s.grabTime+h:0
  if(s.grabTime>=.042)s.last=1
  if(s.air<=0){
   const speed=Math.max(0,(clearance-s.air)/h)
   const spins=Math.round(Math.abs(s.spin)/Math.PI)
   if(Math.abs(Math.sin(s.spin))>.90&&s.airTime>.72){emit('Alineá la tabla','fall',speed);return}
   const points=(s.last?450:80)+spins*180
   s.score+=points
   emit((s.last?'Indy':'Aterrizaje')+(spins?' '+spins*180+'°':'')+'  +'+points,'land',speed)
   if(spins%2)s.switched=!s.switched
   s.align=s.spin-Math.sign(s.spin)*spins*Math.PI
   s.land=1;s.rise=0;s.spin=s.last=s.airTime=s.air=s.grabTime=0
   const f=c.features[s.next-1]
   if(f?.kind==='rail'&&s.d<f.d+13&&Math.abs(s.x-f.x)<f.w)ride(f)
  }
 }
 s.ang=approach(s.ang,Math.atan2(s.vx,s.v),9,h)
}

// Pick a grounded turn from the saved 30 Hz history, giving linked edges priority.
// A straight run still has a reproducible fallback at its fastest supported point.
export function bestTurn(c,history){
 let best=-Infinity,index=0
 for(let i=0;i<history.length;i++){
  const f=history[i]
  if(f.airTime||f.rail||f.d>=c.length-5)continue
  const last=history[Math.max(0,i-11)],early=history[Math.max(0,i-26)]
  const linked=Math.max(0,-early.lean*f.lean)
  const angle=Math.atan(c.tangent(f.d))+f.ang
  const prev=Math.atan(c.tangent(early.d))+early.ang
  const score=1.65*Math.abs(f.lean)+f.edge+.95*linked+.54*Math.abs(angle-prev)
   +.006*f.v-.68*f.bump-.63*f.land-(last.airTime||last.rail?1:0)
  if(score>best){best=score;index=i}
 }
 return index
}
