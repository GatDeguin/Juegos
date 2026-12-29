// Ejes del jugador. Lateral positivo del lado de la raqueta, profundidad
// positiva hacia la red. Las mismas poses sirven para ambas manos y fondos.
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const mix=(a,b,k)=>a+k*(b-a)

// Preparación y liberación de la pelota. La fase libre es una parábola, con
// deriva horizontal. Su tiempo de subida no depende de los cuadros dibujados.
export function newToss(p,ball,time,g){
  const smaller=p.rig.sex==='f'
  const release=p.cpu?.2:.135,hit=p.cpu?1.025:.575
  const height=smaller?2.45:2.68
  const span=hit-release,duration=(p.cpu?20:14)/240
  // La ventana de entrada manual es corta. Soltar con el brazo más alto
  // sitúa el ápice 17 ms antes del contacto ideal sin cambiar la gravedad.
  const y0=p.cpu?(smaller?1.33:1.49):height-g*span*(span*.5-.017)
  const x=p.x-p.hs*.103,z=p.z-p.side*.405
  return {t0:time,p,x,z,y0,release,x0:ball.x,z0:ball.z,yStart:ball.y,
    vx:p.hs*.258/span,vy0:(height-y0)/span+g*span*.5,vz:-p.side*.09/span,
    hitAt:p.cpu?hit:Infinity,prep:hit-duration,duration}
}
export function tossPosition(a,t,b,g){
  const d=t-a.release
  if(d>=0){
    b.x=a.x+a.vx*d;b.z=a.z+a.vz*d;b.y=a.y0+a.vy0*d-.5*g*d*d
    b.vx=a.vx;b.vy=a.vy0-g*d;b.vz=a.vz;return
  }
  const u=clamp(t/a.release),s=ease(u),h=u*u*d
  b.x=mix(a.x0,a.x,s)+a.vx*h;b.y=mix(a.yStart,a.y0,s)+a.vy0*h;b.z=mix(a.z0,a.z,s)+a.vz*h
  const k=6*u*(1-u)/a.release,m=3*u*u-2*u
  b.vx=(a.x-a.x0)*k+a.vx*m;b.vy=(a.y0-a.yStart)*k+a.vy0*m;b.vz=(a.z-a.z0)*k+a.vz*m
}

export function resetAction(v){
  v.advance=v.air=v.kick=v.stepIn=v.coil=v.extension=v.pronate=v.brace=v.swingSide=v.through=0
  v.shift=0
}

// Arco de un golpe de fondo, con t=0 en el plano exacto de las cuerdas.
// La cabeza pasa por la pelota con velocidad finita. El brazo contrario
// apunta en la preparación y actúa de contrapeso en el revés a una mano.
export function groundStroke(p,v,plane,t,lateral,style,grip,weight=1){
  const h=p.hs,s=p.side,fore=lateral===h,turn=lateral*s
  const cut=style==='slice'||style==='drop',block=style==='volley'||style==='drop'
  const attack=clamp(1+t/.138),rise=1-ease((t+.285)/.188)
  const after=Math.max(0,t),finish=ease((after-.045)/.189)
  const phase=ease((t+.49)/.206)*(1-ease((t-.29)/.31))*weight
  if(!phase)return
  const impact=t<0?attack**1.83:1
  const recovery=1-ease(after/.113)
  const forward=1-Math.exp(-after*(block?11:15))
  const power=block?.43:cut?.77:1
  const low=clamp((1.1-plane.y)/.64)
  const coil=ease((t+.515)/.22)*(1-ease((t+.18)/.26))
  const open=ease((t+.077)/.27)
  const brace=ease((t+.43)/.29)*(1-ease((t-.093)/.285))*weight
  const scale=p.rig.sex==='f'?.9:1
  v.brace=brace;v.swingSide=turn;v.through=phase*ease((t+.068)/.178)
  v.shift=turn*(.098*coil-.083*open)*phase
  v.advance=phase*(.025+.136*open)
  v.yaw=mix(v.yaw,turn*(-.49*coil+.28*open),phase)
  v.turn=mix(v.turn,turn*(-.68*coil+.66*open*power),phase)
  v.bank=mix(v.bank,turn*(.12*low-.145*open),phase)
  v.crouch=mix(v.crouch,.42+(.19+.31*low)*(1-open)-.16*open,phase)
  v.lean=mix(v.lean,.1+.2*low-.21*open,phase)
  v.look=mix(v.look,turn*(.79*coil-.74*open),phase)
  v.pitch=mix(v.pitch,.18*low-.095*open,phase)

  const bx=plane.x,by=plane.y,bz=plane.z
  // La mano guía un bucle, la punta cae por debajo de la bola en el
  // liftado. En el cortado llega desde arriba y termina más adelante.
  const high=block?.24:rise
  const x0=lateral*(.62+.15*high)
  const y0=(cut?.32:-.28)+high*.95
  const z0=s*(.66-.27*high)*power
  let dx=mix(x0,plane.dx,impact),dy=mix(y0,plane.dy,impact),dz=mix(z0,plane.dz,impact)
  const arc=finish*(block?.28:1)
  dx=mix(dx,-lateral*(cut?.89:fore?.86:.26),arc)
  dy=mix(dy,cut?-.18:fore?.45:.92,arc)+(cut?-.18:.45)*Math.sin(Math.PI*forward)*power
  dz=mix(dz,s*(cut?-.45:fore?.43:.26),arc)-s*.25*Math.sin(Math.PI*forward)*power
  // Al envolver el hombro, las dos orientaciones son casi opuestas.
  // Pasar por encima de la mano evita que el eje normalizado se invierta.
  if(fore&&!block&&!cut){
    const loop=4*arc*(1-arc)
    dy+=.61*loop
    dz-=s*.37*loop
  }
  const norm=Math.hypot(dx,dy,dz)||1
  dx/=norm;dy/=norm;dz/=norm
  const away=1-impact
  let rx=mix(p.x+lateral*(.93-.29*high),bx,impact)
  let ry=mix(Math.max(.35,by+(cut?.24:-.28)),by,impact)+high*(1.73-Math.max(.35,by))*scale
  let rz=bz+s*(.86-.13*high)*power*away
  if(t>=0){
    const swing=fore?.72:.68
    const endX=p.x-lateral*(block?.09:swing)
    const endY=(cut?.92:block?1.53:fore?1.77:2.12)*scale
    const sweep=forward*power
    rx=mix(bx-lateral*.22*sweep,endX,arc)
    ry=mix(by+(cut?-.19:.48)*sweep,endY,arc)
    rz=mix(bz-s*.55*sweep,p.z-s*(cut?.68:fore?.46:.42),arc)
  }
  v.rx=mix(v.rx,rx,phase);v.ry=mix(v.ry,ry,phase);v.rz=mix(v.rz,rz,phase)
  v.dx=mix(v.dx,dx,phase);v.dy=mix(v.dy,dy,phase);v.dz=mix(v.dz,dz,phase)
  const n=Math.hypot(v.dx,v.dy,v.dz)||1
  v.dx/=n;v.dy/=n;v.dz/=n
  v.contact=phase*ease((t+.102)/.102)*recovery
  v.pronate=turn*power*phase*(-.52*coil*(1-impact)+.87*finish)
  if(p.free)return
  const guide=ease((t+.43)/.18)*(1-ease((t+.153)/.195))
  const counter=ease((t+.13)/.245)
  v.fon=1;v.open=.62+.19*guide
  const freeX=fore?p.x-h*(.19+.25*counter):p.x-h*(.37+.29*counter)
  const freeZ=p.z-s*(fore?.54-.38*counter:.31-.61*counter)
  const throat=!fore?guide*.86:0
  v.fx=mix(v.fx,mix(freeX,rx-dx*grip*.66,throat),phase)
  v.fy=mix(v.fy,mix((1.14+.17*guide+.085*counter)*scale,ry-dy*grip*.66,throat),phase)
  v.fz=mix(v.fz,mix(freeZ,rz-dz*grip*.66,throat),phase)
}

// El codo sube antes que la cabeza de la raqueta. La empuñadura recorre
// un arco corto mientras la cabeza cae detrás de la espalda y acelera.
export function service(p,v,toss,t,hit,age,ball,finish,grip,radius){
  const pre=!!toss,h=p.hs,s=p.side,hand=h*s
  const k=pre?clamp(t/toss.prep):1
  const load=ease(k/.68),drop=ease((k-.63)/.37),start=ease(k/.34)
  // Desde el fondo del bucle se acelera sin frenar antes del contacto.
  // En control directo se conservan los catorce pasos desde la orden.
  const snap=pre?(p.cpu?finish*finish*(1.67-.67*finish):finish):1
  const ready=pre?1:1-ease((age-.37)/.31)
  const body=pre?start:ready
  const unwind=pre?0:ease(age/.22)
  const landing=pre?0:ease((age-.085)/.184)
  const drive=pre?.4*drop+.6*snap:1
  const up=pre?ease((k-.85)/.15)*.21+.79*snap:1-ease(age/.168)
  const scale=p.rig.sex==='f'?.905:1
  v.air=up*.135
  v.kick=pre?0:ease(age/.205)*(1-ease((age-.25)/.26))
  v.stepIn=pre?0:ease(age/.16)*ready
  v.advance=(.137*drive+.19*unwind)*ready
  v.coil=body*(1-.66*drive)
  v.extension=(pre?drop:1-ease(age/.24))
  v.crouch=mix(v.crouch,.39+.47*load-.82*drive+.64*landing,body)
  v.turn=mix(v.turn,hand*(-.61+.54*drive+.51*unwind),body)
  v.yaw=mix(v.yaw,hand*(-.49+.48*drive+.32*unwind),body)
  v.bank=mix(v.bank,hand*(.27*load-.48*drive+.17*landing),body)
  v.lean=mix(v.lean,-.47*load+.54*drive+.45*unwind,body)
  v.pitch=mix(v.pitch,-.68+.55*unwind,body)
  v.look=mix(v.look,hand*(.64-.66*drive-.33*unwind),body)
  v.stance=body;v.reach=0
  v.shift=hand*(.083*load-.139*drive)*ready
  const target=pre?ball:hit
  const px=pre?p.x:hit.baseX,pz=pre?p.z:hit.baseZ
  const z=pre?0:Math.min(age,.4)
  const across=ease((z-.025)/.203)
  const down=ease(z/.22)
  const pitch=mix(.59-.65*load-1.92*drop,.25,snap)+2.35*(1-Math.exp(-z*13))
  const lat=mix(.65-.38*load-.16*drop,.03,snap)-.6*across
  const side=Math.sin(lat),vertical=Math.cos(lat)*Math.cos(pitch),front=Math.cos(lat)*Math.sin(pitch)
  const ax=h*side,ay=vertical,az=-s*front
  const gy=(.92+.72*load+.123*drop)*scale
  const gx=px+h*(.46+.086*load-.155*drop),gz=pz-s*(.34-.64*load+.13*drop)
  const handX=mix(gx,target.x-h*.03*grip,snap)-h*.53*across
  const handY=mix(gy,target.y-.968*grip,snap)-1.04*scale*down
  const handZ=mix(gz,target.z+s*.247*grip,snap)-s*(.28*down+.16*Math.sin(down*Math.PI))
  const amount=pre?start:ready
  v.dx=mix(v.dx,ax,amount);v.dy=mix(v.dy,ay,amount);v.dz=mix(v.dz,az,amount)
  const len=Math.hypot(v.dx,v.dy,v.dz)||1
  v.dx/=len;v.dy/=len;v.dz/=len
  const face=Math.sqrt(Math.max(.0001,1-az*az))
  v.contact=pre?snap:1-ease(z/.075)
  const press=radius*v.contact
  v.rx=mix(v.rx,handX+ax*grip-press*s*az*ax/face,amount)
  v.ry=mix(v.ry,handY+ay*grip-press*s*az*ay/face,amount)
  v.rz=mix(v.rz,handZ+az*grip+press*s*face,amount)
  v.pronate=hand*(.93*drop*(1-snap)-.87*unwind)*ready
  if(pre){
    const lift=ease((t-toss.release*.65)/.19)
    const fold=ease((k-.85)/.15)*.43+snap*.57
    v.fon=1;v.open=ease(t/toss.release);v.hold=1-ease((t-.02)/toss.release)
    v.fx=mix(ball.x,p.x-h*(.13+.12*fold),lift)
    v.fy=mix(ball.y-.098,(2.115-.7*fold)*scale,lift)
    v.fz=mix(ball.z+s*.068,p.z-s*(.255+.25*fold),lift)
  }else{
    v.fon=1;v.open=.58
    v.fx=mix(v.fx,p.x-h*(.25+.17*unwind),ready)
    v.fy=mix(v.fy,scale*(1.415-.48*unwind),ready)
    v.fz=mix(v.fz,p.z-s*(.505-.33*unwind),ready)
  }
}
