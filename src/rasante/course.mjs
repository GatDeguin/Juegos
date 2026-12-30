import {step,start,routes,frame,clock} from './flight.mjs'
import {Pass} from './coach.mjs'
import {rankRun} from './precision.mjs'

export const sections=['needle','ice','trees']
export const tasks={
 needle:'Entre la pared y la aguja, pasá por la izquierda',
 ice:'Cruzá el arco y encadená 80 m sobre hielo',
 trees:'Pasá por la derecha y volvé al centro'
}
export const secrets={
 needle:'Cornisa · pasá por fuera de la primera aguja a menos de 60 cm',
 ice:'Ojo de cristal · enlazá el arco con un paso bajo 60 cm',
 trees:'Bosque sur · pasá a la izquierda de la aguja central'
}
export function inspectStage(f,history,pass,lines){
 const at=s=>history.find(a=>a.s>=s&&!a.reset)
 const clean=f.done&&!f.penalty&&!f.crashes
 const gates=[
  at(540)?.x<-12.8&&at(540).gap>0&&at(540).gap<.6,
  f.arc==='Arco'&&lines.iceBest>=80&&lines.iceGap<.6,
  at(3185)?.x<-5.3
 ]
 const passed=[
  at(540)?.x<-12.8,
  f.arc==='Arco'&&lines.iceBest>=80,
  at(3185)?.x>6&&Math.abs(at(3370)?.x)<6
 ]
 const i=sections.indexOf(f.id)
 return {passed:!!(clean&&passed[i]),secrets:gates.map(k=>!!k&&clean),...rankRun(f,pass.best),chain:pass.best,clean}
}
export function cupBook(storage){
 const key='rasante-copa-2'
 function read(){
  try{
   const v=JSON.parse(storage.getItem(key))
   if(v&&typeof v==='object'&&v.secrets?.length===3&&Array.isArray(v.secrets))return v
  }catch{}
  return {secrets:[false,false,false]}
 }
 function save(f,history,pass,lines){
  const v=read(),r=inspectStage(f,history,pass,lines)
  if(!sections.includes(f.id)&&f.id!=='valley')return {v,r}
  v.secrets=v.secrets.map((p,i)=>!!(p||r.secrets[i]))
  const a=v[f.id]
  if(f.done&&r.passed&&(!a||r.score>a.score||r.score===a.score&&r.time<a.time))v[f.id]=r
  if(f.id==='valley'&&r.clean&&sections.every(k=>v[k]))v.final=Math.max(Number(v.final)||0,r.score+sections.reduce((n,k)=>n+v[k].score,0))
  storage.setItem(key,JSON.stringify(v))
  return {v,r}
 }
 return {read,save}
}
// A lesson has its own history and can never submit to either board.
export const examples={
 neutral:['Sin girar','El centro lleva a la columna.',1480],
 late:['Giro tardío','La inercia te lleva a la columna. Empezá antes.',1480],
 early:['Giro a tiempo','Soltá el giro cuando estés alineado con el hueco.',1480],
 high:['Sin picar','Paso limpio, pero a más de 60 cm.',1750],
 brief:['Picada corta','Recogé las alas y soltá al llegar al hielo.',1750],
 deep:['Picada larga','No queda altura para recuperar.',1750]
}
export function lesson(name){
 const [title,caption,s0]=examples[name]
 const f=start(s0===1480?'turn':'dive'),frames=[frame(f)]
 const pass=new Pass()
 while(!f.done&&f.t<10){
  const s=f.s
  const turn=name==='early'?+(s>1574&&s<1622):name==='late'?+(s>1638&&s<1682):0
  const dive=+(s>1860&&s<(name==='deep'?1880:name==='brief'?1870:0))
  step(f,{turn,dive});pass.add(f);frames.push({...frame(f),turn,dive,chain:pass.length})
  if(f.crashes&&f.reset<=37)break
 }
 return {title,caption,frames,clock:clock(f.t),gap:f.best,clean:!f.crashes,name}
}
