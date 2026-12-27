// Distancias en metros. El rumbo y la pendiente son compartidos por la pista
// y la simulación. La coordenada lateral siempre crece hacia la derecha.
import {trip,sliding} from './fall.js'
import {stance,pushEnd,brakeForce} from './stance.js'
export const LENGTH = 1800, WIDTH = 4.15, BONUS = 1.5
export const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b, x))
export const approach = (x, target, rate, dt) => x + (target-x)*(1-Math.exp(-rate*dt))
export const sectors = ['El mirador', 'Los cipreses', 'La caleta']
const bends = [
  [0,.04],[60,.32],[140,-.34],[235,.42],[318,-.17],[415,.37],[520,-.46],[604,.24],
  [670,.32],[739,-.27],[800,.26],[882,-.42],[945,.33],[1018,-.19],[1090,.47],[1190,-.29],
  [1265,.33],[1340,-.46],[1410,.19],[1465,-.22],[1536,.46],[1612,-.39],[1690,.36],[1760,.02]
]
function heading(s){
  for(let i=1;i<bends.length;i++){
    const [end,b]=bends[i], [start,a]=bends[i-1]
    if(s<=end) return a+(b-a)*(.5-.5*Math.cos(Math.PI*clamp((s-start)/(end-start))))
  }
  return bends.at(-1)[1]
}
export const grade = s => .095+.034*Math.cos(s*Math.PI/90)+.029*Math.sin(s*Math.PI/50)
const path=[]
for(let i=-25, x=0, y=0, z=0;i<=LENGTH+200;i++){
  const h=heading(i), mid=heading(i+.5), g=grade(i+.5), f=Math.sqrt(1-g*g)
  path.push({x,y,z,h,curve: (heading(i+2)-heading(i-2))*.25})
  x+=Math.sin(mid)*f; z-=Math.cos(mid)*f; y-=g
}
export function track(s, offset=0, height=0){
  const n=clamp(s+25,0,path.length-1.01), i=Math.floor(n), u=n-i, a=path[i], b=path[i+1]
  const h=a.h+(b.h-a.h)*u, curve=a.curve+(b.curve-a.curve)*u
  const bank=-curve*4.4
  return {
    x:a.x+(b.x-a.x)*u+offset*Math.cos(h),
    z:a.z+(b.z-a.z)*u+offset*Math.sin(h),
    y:a.y+(b.y-a.y)*u+height+offset*bank, h,bank,curve
  }
}
export const gates = [0,1.65,-1.8,1.4,-1.25,-1.9,1.8,-1.5,1.65,0,-1.75,1.55,-1.75,1.8,1.5,-1.45,1.85,-1.8,1.55,0,-1.85,1.7,-1.65,0]
  .map((x,i)=>({s:54+i*74,x,half:i<8?1.48:i<16?1.32:1.2}))
export const cones = gates.flatMap(({x,s},i)=>{
  if(i<2 || i%5===0) return []
  const side=x>0?-1:1
  const group=[{x:side*1.6,s:s-9}]
  if(i>=7) group.push({x:side*2.65,s:s-10.5})
  if(i>=11) group.push({x:side*-.1,s:s+34})
  return group
})
export function race(){
  return {s:0,x:0,v:0,vx:0,t:0,steer:0,tuck:0,brake:0,pressure:0,launch:0,peak:0,gate:0,hits:0,
    cone:0,knocked:new Set(),impacts:new Map(),strikes:0,shake:0,edge:false,sector:0,finish:false,
    fall:null,falls:0,safeUntil:0,
    load:0,slide:0,turn:0,roll:0,travel:0,chain:0,longest:0,centers:0,split:[],accumulator:0}
}
export function advance(r,input,elapsed,onEvent){
  const tick=1/120
  r.accumulator+=elapsed
  while(r.accumulator+1e-9>=tick&&!r.finish){
    r.accumulator-=tick
    step(r,input,tick,onEvent)
  }
}
export function step(r, input, dt, onEvent){
  if(r.finish)return
  const prevX=r.x
  if(r.fall)sliding(r,dt,onEvent)
  else ride(r,input,dt,onEvent)
  progress(r,dt,prevX,onEvent)
}
function canFall(r){
  return !r.fall&&r.t>=r.safeUntil&&r.s<LENGTH-20
}
function ride(r,input,dt,onEvent){
  const {curve,bank}=track(r.s), k=r.v/20
  if(!r.t&&r.v>0)r.launch=pushEnd
  if(r.launch<pushEnd&&(r.launch>0||!input.brake))r.launch=Math.min(pushEnd,r.launch+dt)
  r.pressure=approach(r.pressure,input.brake,9,dt)
  r.brake=brakeForce(r.pressure)
  r.tuck=approach(r.tuck,input.brake?0:input.tuck,6,dt)
  r.steer=approach(r.steer,input.steer,11,dt)
  r.load=approach(r.load,r.steer,9.2,dt)
  const lateral=Math.abs(r.load)
  const skid=clamp((lateral-.31)*1.8)*clamp((k-.39)*2.1)*r.brake
  r.slide=approach(r.slide,skid,skid>r.slide?8:5,dt)
  r.shake=Math.max(0,r.shake-dt*2.6)
  // La tabla sigue la tangente. La inercia en una curva empuja hacia afuera.
  const drift=-curve*r.v*r.v*.34
  const target=(.77*r.steer+.23*r.load)*(3.25+2.28*k)*clamp(r.v/5)*(1-.23*r.slide)+drift
  // En el sistema de la carretera hay que descontar la aceleración del
  // propio arco. El peralte aporta apoyo y el freno consume adherencia.
  const arc=curve*r.v*r.v, gravity=-9.81*bank
  const grip=(r.edge?6.4:10.1)*(1-.28*r.slide)
  const braking=Math.min(grip*.9,6.6*r.brake+1.5*r.slide)
  const capacity=Math.sqrt(grip*grip-braking*braking)
  const requested=(target-r.vx)*(6.7+2*r.brake-4*r.slide)+arc-gravity
  const lateralForce=clamp(requested,-capacity,capacity)
  r.vx+=(lateralForce+gravity-arc)*dt
  r.turn=approach(r.turn,lateralForce,11,dt)
  // El peso carga primero los bujes, luego la tabla se asienta.
  r.roll=approach(r.roll,clamp(r.turn*.018+r.load*.041,-.21,.21),14,dt)
  r.x+=r.vx*dt
  const edge=Math.abs(r.x)>WIDTH-.48
  if(edge && !r.edge){
    if(canFall(r)&&r.v>9&&(Math.abs(r.vx)>3.8||r.slide>.34)){
      trip(r,'edge',Math.sign(r.x),r.v,onEvent)
      return
    }
    if(r.v>11){r.v*=.85;r.shake=.65}
    onEvent('edge')
  }
  r.edge=edge
  if(Math.abs(r.x)>WIDTH-.2){
    r.x=Math.sign(r.x)*(WIDTH-.2)
    r.vx=-Math.sign(r.x)*.9
  }
  const kick=r.launch<pushEnd&&!input.brake?7.5*stance(r).push:0
  const acc=kick+1.48+grade(r.s)*14.3+.55*r.tuck-(.0086-.0031*r.tuck)*r.v*r.v
  const drag=(edge?4.2*clamp(r.v/8):0)+r.steer*r.steer*k*.85
  r.v=input.brake&&!r.v?0:clamp(r.v+(acc-braking-drag)*dt,0,26)
  r.peak=Math.max(r.v,r.peak)
}
function progress(r,dt,prevX,onEvent){
  if(r.v>0)dt=Math.min(dt,(LENGTH-r.s)/r.v)
  r.travel+=Math.hypot(r.v,r.vx)*dt*(1-.32*r.slide)
  r.s+=r.v*dt;r.t+=dt
  const sector=Math.min(2,Math.floor(r.s/600))
  if(sector!==r.sector){r.split.push(r.t);r.sector=sector;onEvent('sector')}
  const gate=gates[r.gate]
  if(gate && r.s>=gate.s){
    r.gate++
    const error=Math.abs(r.x-gate.x)
    if(!r.fall&&error<=gate.half){
      r.hits++;r.chain++;r.longest=Math.max(r.longest,r.chain)
      if(error<gate.half*.32)r.centers++
      onEvent('pass')
    }else{r.chain=0;onEvent('miss')}
  }
  const obstacle=cones[r.cone]
  if(obstacle && r.s>=obstacle.s-.38){
    const offset=obstacle.x-(r.x+(prevX-r.x)*clamp((r.s-obstacle.s+.38)/Math.max(1e-9,r.v*dt)))
    if(!r.fall&&Math.abs(offset)<.5){
      const side=Math.sign(offset)||1,power=(1-.63*Math.abs(offset)/.5)*clamp(r.v/17,.37,1)
      r.impacts.set(r.cone,{t:r.t,side,power,speed:r.v})
      r.knocked.add(r.cone);r.v*=1-.37*power;r.vx-=side*.72*power
      r.strikes++;r.chain=0;r.shake=power;onEvent('crash')
      const speed=r.impacts.get(r.cone).speed
      if(canFall(r)&&speed>16&&power>.86)trip(r,'cone',-side,r.v,onEvent)
    }
    r.cone++
  }
  if(r.s>=LENGTH-1e-6){r.finish=true;onEvent('finish')}
}
export function time(sec){
  const n=Math.round(sec*100)
  return Math.floor(n/6000)+':'+('0'+Math.floor(n/100)%60).slice(-2)+','+('0'+n%100).slice(-2)
}
