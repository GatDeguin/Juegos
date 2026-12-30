// Line medals are deliberately independent of both the time trial and the old rank.
import {envelope,wall,path,clamp,dt,routes} from './flight.mjs'
import {guide} from './coach.mjs'
export const gates=[1819,1848]
export const outsideTarget=30
export const lineName={Arco:'Ojo de cristal',Exterior:'Filo de escarcha'}
export function lateral(f){
 let clearance=Infinity
 for(const [x,y,s,r] of envelope(f))clearance=Math.min(clearance,x-wall(s,0,y-path(s))-r)
 return clearance
}
export const validBand=d=>d>=.6&&d<2
export const low=d=>d>0&&d<2
export const whole=n=>Math.max(0,Math.floor(n))
export function statusOf(f,t){
 const clean=!!f.done&&!f.penalty&&!f.crashes&&!f.pass
 const inside=clean&&f.arc==='Arco'&&t.iceBest>=80&&t.iceGap<.6
 const outside=clean&&f.arc==='Exterior'&&t.tags===3&&t.wallMeters>=outsideTarget&&t.returned
 return {clean,inside,outside,earned:inside||outside?f.arc:''}
}
export class Lines {
 constructor(){
  this.failures=[];this.rescue=0;this.exit=0;this.lastGap=Infinity;this.saved=0
  this.bestExit=0;this.active=0;this.recovered=Infinity;this.held=0;this.turns=[]
  this.clear()
 }
 clear(){
  this.side=Infinity;this.wallMeters=0;this.tags=0;this.iceBest=0;this.iceGap=Infinity
  this.iceSpan=0;this.iceMin=Infinity;this.returned=false;this.s=null;this.held=0
  this.prevLow=false;this.armed=false;this.lastGap=Infinity;this.active=0;this.entry=0
 }
 add(f,pass){
  const {s,ticks,reset,gap}=f
  if(reset&&!this.reset){
   this.failures.push({tick:ticks,lost:pass.length,mark:s,...f.hit})
   this.active=0;this.armed=false
  }
  if(f.pass!==this.lap){this.clear();this.lap=f.pass}
  this.reset=reset
  if(reset)return
  const ds=this.s===null?0:Math.max(0,s-this.s)
  const inside=low(gap)
  if(inside&&!this.prevLow){this.entry=ticks;this.active=0}
  if(inside&&this.prevLow)this.active+=ds
  if(!inside&&this.prevLow){
   this.exit=ticks
   if(this.active>this.saved){this.saved=this.active;this.bestExit=ticks}
   this.active=0
  }
  if(gap>0&&gap<.65&&gap<this.lastGap&&(!this.armed||gap<this.margin)){this.armed=true;this.nearAt=ticks;this.margin=gap}
  if(this.armed&&gap>this.margin+.16&&ticks-this.nearAt>=60&&this.margin<this.recovered){
   this.rescue=this.nearAt;this.recovered=this.margin;this.armed=false
  }
  if(f.arc==='Arco'&&s>1740&&s<2050){
   // The sub-60 cm pass and 80 m must belong to the SAME continuous link.
   this.iceSpan=inside&&this.prevLow&&this.s>=1740?this.iceSpan+ds:0
   this.iceMin=inside?Math.min(this.iceMin,gap):Infinity
   this.iceBest=Math.max(this.iceBest,this.iceSpan)
   if(this.iceSpan>=80)this.iceGap=Math.min(this.iceGap,this.iceMin)
  }
  if(f.arc==='Exterior'){
   // The corrugated face splits the safe band. Ignore the floor and add only
   // intervals for which BOTH samples clear the left wall by 0.60 to <2 m.
   if(s>=1790&&s<1890){
    const d=lateral(f)
    if(validBand(d)&&validBand(this.side))this.wallMeters+=ds
    this.side=d
    for(let i=0;i<2;i++)if(this.s<gates[i]&&s>=gates[i]&&d>0&&d<3.2)this.tags|=1<<i
   }else this.side=Infinity
   if(s>1940&&s<2040&&Math.abs(f.x)<6)this.returned=true
  }
  this.s=s;this.prevLow=inside;this.lastGap=gap
 }
 decision(f,pass,goal){
  const {clean,earned}=statusOf(f,this)
  const loss=this.failures.at(-1)
  const mark=whole(pass.best)
  const tick=loss?.tick||this.rescue||this.bestExit||f.bestAt
  if(!clean){
   if(loss){
    const why=loss.material==='lecho'?'Soltá la picada antes':loss.mark>1640&&loss.mark<1705?'Empezá el giro antes':'Dejá más margen al girar'
    return {tick,title:loss.part+' · '+Math.floor(loss.mark)+' m',hint:why+'. Perdiste '+whole(loss.lost)+' m de racha.'}
   }
   return {tick,title:'Hubo un reinicio',hint:'Cruzá sin volver al control para ganar una insignia.'}
  }
  if(goal.line&&goal.line!==f.arc)return {tick:f.bestAt,title:'Llegaste por '+f.arc,hint:'Probá por '+goal.line+' en el próximo vuelo.'}
  if(goal.target&&mark<goal.target){
   const d=goal.target-mark
   return {tick:this.bestExit||tick,title:mark+' de '+goal.target+' m',hint:'Te '+(d===1?'faltó 1 m':'faltaron '+d+' m')+'. Mantené el paso por debajo de 2 m.'}
  }
  if(earned)return {tick,title:lineName[earned],hint:earned==='Arco'?'Arco, 80 m seguidos y paso bajo 60 cm.':whole(this.wallMeters)+' m laterales y regreso al centro.'}
  if(goal.line==='Exterior')return {tick,title:whole(this.wallMeters)+' de 30 m laterales',hint:this.tags!==3?'Pasá junto a las dos balizas.':!this.returned?'Volvé al centro al dejar la pared.':'Sumá entre 60 cm y 2 m de la pared izquierda.'}
  if(goal.line==='Arco'||goal.target===130&&f.best>=.6)return {tick,title:'Paso limpio',hint:this.iceBest<80?'Buscá 80 m seguidos a la salida del arco.':'Picá un instante para bajar de 60 cm.'}
  return {tick,title:f.arc?'Paso limpio · '+f.arc:'Etapa limpia',hint:goal.target?'Lograste '+mark+' m. Probá la otra línea.':mark>=80?'Ya pasaste los 80 m. Repetilo sin chocar.':'Ahora encadená 80 m a menos de 2 m.'}
 }
}
export function logbook(store,id){
 const key='rasante-lines-2-'+id
 function read(){
  try{
   const v=JSON.parse(store?.getItem(key)||'{}')
   if(v&&typeof v==='object'&&!Array.isArray(v))return v
  }catch{}
  return {}
 }
 function save(f,lines,pass){
  const v=read()
  const {earned,clean}=statusOf(f,lines)
  if(!clean)return v
  v.clean=(v.clean||0)+1
  v.last=f.arc
  if(f.arc){
   const k=f.arc,old=v[k]||{}
   v[k]={badge:!!(earned||old.badge),time:Math.min(old.time||Infinity,f.t),distance:Math.max(old.distance||0,pass.best),wall:Math.max(old.wall||0,lines.wallMeters)}
  }
  v.both=!!(v.Arco?.badge&&v.Exterior?.badge)
  try{store?.setItem(key,JSON.stringify(v))}catch{}
  return v
 }
 return {read,save}
}
export function mission(v={},best=0,line=''){
 if(line==='Arco')return {line,text:'Arco · 80 m y paso bajo 60 cm'}
 if(line==='Exterior')return {line,text:'Exterior · sumá 30 m de pared y volvé'}
 if(!v.clean)return {text:'Cruzá sin chocar'}
 if(v.clean===1||best<80)return {target:80,text:'80 m seguidos a menos de 2 m'}
 if(!v.both&&v.last&&v.clean%2===0)return mission(v,best,!v.Exterior?.badge?'Exterior':'Arco')
 return {target:whole(best)+1,text:'Superá tu racha de '+whole(best)+' m'}
}
export const presets=['Paseo','Arcade','Precisión']
// Move instruction thresholds only. The real station still determines the
// sensors, collision, proximity alarm, rewards, finish and all replay data.
export function cueStation(f,ms){
 if(!(ms>0)||f.hit||f.reset)return f.s
 return f.s+Math.cos(f.pitch)*Math.cos(f.yaw)*f.speed*clamp(ms,0,160)*.001
}
export function advice(f,level,lines,goal,web,touch,assist=false,lag=0){
 if(f.reset||f.hit)return guide(f).label
 const side=goal?.line||f.arc
 if(level===2)return ''
 const s=web?cueStation(f,lag):f.s
 if(f.id==='needle'||s<1100){
  if(s>370&&s<510)return 'La aguja se acerca · elegí un lado'
  if(s>=530&&s<650&&f.x< -7)return 'Volvé al centro →'
  if(s>=670&&s<741&&f.x>4)return '← Cerrá hacia el centro'
 }
 if(s>=1545&&s<1680&&goal?.line){
  const x=(f.x+f.vx/3.55+(12+.106*f.speed)*f.roll/7)*(side==='Exterior'?-1:1)
  return x<(side==='Exterior'?15.7:10.75)?side==='Exterior'?'← Buscá la ladera':'Hacia el arco →':'Nivelá las alas'
 }
 if(s>=1705&&s<1890&&side==='Exterior'&&(goal?.line||f.x< -13)){
  if(s<1790)return 'Ladera izquierda · dos balizas'
  if(s<1830)return 'Mantené la línea'
  return 'Volvé al centro →'
 }
 if(level===0&&s>1490&&s<=1545)return 'Elegí un lado · evitá el centro'
 if(level===0&&s>2990&&s<=3045)return 'Se cierra el bosque · elegí un lado'
 // Solo hombros uses a key or button for diving. That input bypasses inference.
 const diveAt=web&&assist?f.s:s
 if(diveAt>1815&&diveAt<=1865&&side==='Arco'&&(goal?.line||goal?.target>=80))
  return web?assist?'Tocá Picar o pulsá ↑':'Juntá los codos un instante':touch?'Arrastrá arriba y soltá':'Picá un instante · ↑'
 if(diveAt>1865&&diveAt<1930&&f.tuck>.13)return web&&assist?'Soltá Picar o ↑':'¡Abrí las alas!'
 // Only preview directional advice. Confirmation of a clean exit is always
 // based on the real station, even if a predicted crossing is imminent.
 if(web&&s!==f.s){
  const projected=guide({...f,s})
  if(projected.choose||projected.dir||s>1545&&s<1680||s>3045&&s<3185)return projected.label
 }
 return guide(f).label
}
export function warning(f){
 if(f.reset||f.hit)return ''
 const z=f.s<1680?1680:f.s>3000&&f.s<3185?3185:0
 if(z&&z-f.s<Math.max(20,f.speed*.86)&&Math.abs(f.x+(z-f.s)*f.vx/Math.max(12,f.speed)-(z===3185?1:0))<7)
  return f.x<0?'← Salí por izquierda':'Salí por derecha →'
 if(f.gap<.65&&f.fall<-.7&&f.tuck>.13&&f.s>=1800&&f.s<2050)return '↑ Abrí las alas'
 return ''
}
export function segment(history,tick,seconds=2){
 const n=Math.round(seconds/dt),last=history.length-1
 const from=Math.round(clamp(tick-Math.round(1.45/dt),0,Math.max(0,last-n)))
 return {from,to:Math.min(last,from+n)}
}
