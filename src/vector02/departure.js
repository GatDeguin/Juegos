import {destinationName} from './portal.js'

const sat=x=>Math.min(1,Math.max(0,x))
const smooth=x=>sat(x)**2*(3-2*sat(x))
const stride=1.46
// La última hoja ocupa el mismo plano relativo a ambos lados del corte.
// Cambia el mundo tras ella y la apertura deja ver la patrulla siguiente.
export const clearance=1.084
export function passageFor(g){
 const {index:i,m}=g.sector
 if(i===29)return null
 const roof=g.file.route===2,d=g.access
 const side=i===11||i===16
 // El coche suelto y el portón de la comisaría quedan detrás del jugador.
 const x=side?(i===11?4.41:5.68):d.x
 const z=side?(i===11?-11.82:-10.05):m===9?-23.57:d.z-6.67
 const type=i===2?'tram':i===3||i===4?'viaduct':i===5?'couple':
  i===11?'platform':i===16?'precinct':i===17?(roof?'lift':'dock'):
  m===6&&i!==20?(roof?'skywalk':'pier'):m===9?'core':
  i===8||i===9||i===10?'vault':i===26?'core':
  m===2?'coach':i===12||i===13?'arcade':m>=6?'lab':m===4||m===5?'police':'station'
 const title=destinationName(i,roof)
 return {type,x,z,side,title,id:i+2}
}
export function departure(g){
 const {index,job}=g.sector
 if(g.reduced||g.mode==='practice'||index===29)return null
 const target=passageFor(g)
 const {side}=target
 const passage=!(index%3===2&&g.mode==='replay')?target:null
 const x=side?target.x-clearance:target.x,depth=side?-target.z:-g.access.z
 const distance=-target.z-(side?0:clearance)
 const delay=['vera','orsini'].includes(job)?1.15:job==='uncouple'||index===16?.94:
   ['locks','case','deliver'].includes(job)?.68:g.task?.34:.16
 const duration=delay+(side?2.8:.53+distance/(index===3||index===4?8.6:7.33))
 const curve=(index%2===0?-1:1)*(.29+.081*((index*7)%4))
 return {x,depth,distance,curve,delay,duration,side,passage,startX:g.camera.x,startY:g.camera.y,cover:g.cover}
}

export function walk(g){
 const r=g.exit,c=g.camera,t=g.transition
 if(!r||g.reduced)return
 const rise=smooth(t/.36)
 g.cover=r.cover*(1-rise)
 const u=sat((t-r.delay)/(r.duration-r.delay))
 // Velocidad de traslación trapezoidal. Desacelerar ante el sensor.
 const a=.116,b=.178,k=1-(a+b)*.5
 const v=(u<a?u*u/(2*a):u>1-b?k-(1-u)**2/(2*b):u-a*.5)/k
 const move=smooth(u/a)*smooth((1-u)/b)
 const axis=smooth(v/.7),arc=Math.sin(Math.PI*Math.min(1,v/.73))**2
 // El giro hacia el andén empieza antes que los últimos pasos laterales.
 const x=r.side?r.x*smooth((v-.53)/.47):r.x*axis+arc*r.curve
 const z=-r.distance*(r.side?1-(1-sat(v/.966))**1.43:v)
 g.walkDistance=(g.walkDistance||0)+Math.hypot(x-(r.prevX||0),z-(r.prevZ||0))
 r.prevX=x;r.prevZ=z
 const step=g.walkDistance*Math.PI/stride
 c.x=x+r.startX*(1-rise)+.026*move*Math.sin(step)
 c.y=r.startY+(1.58-r.startY)*rise+.021*move*Math.cos(2*step)
 c.z=z
 g.turn=r.side?-Math.PI*.5*smooth((v-.47)/.454):
    Math.atan2(x-r.x,Math.max(1,r.depth+z))*smooth(u/.17)
 g.tilt=0
 g.fade=r.passage?0:smooth((t-r.duration+.24)/.217)
 if(r.passage&&!r.cued&&t>=r.duration-.28){
   r.cued=true
   g.emit('unlock')
 }
}

// El primer fotograma del nuevo sector conserva el punto de vista.
// Las hojas se apartan antes de que el jugador pase entre ellas.
export function enter(g){
 const t=g.t,c=g.camera,p=smooth((t-.18)/1.78)
 const stridePhase=4*p*Math.PI/stride
 const arc=4*p*(1-p)
 c.x=arc*((g.sector.index%2?.26:-.26)+.022*Math.sin(stridePhase))
 c.y=1.58+arc*.018*Math.cos(2*stridePhase)
 c.z=4*(1-p)
 g.walkDistance=4*p
 if(!g.entered){g.entered=true;g.emit('crossing',{x:.5},{path:g.entrance.type})}
}
