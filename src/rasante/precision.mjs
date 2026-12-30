// Each badge requires one continuous, unpenalised flight. Calibration and
// race timing are independent. Persist the best tier for this route only.
export const goals=['Terminá sin reinicios','Sostené 80 m a menos de 2 m','Lográ 130 m y un paso a menos de 60 cm','Dominaste los tres desafíos']
export function rating(f,pass){
 if(!f.done||f.crashes||f.penalty)return 0
 if(pass<80)return 1
 return pass>=130&&f.best<.6?3:2
}
export function challenges(storage){
 const key=id=>'rasante-mastery-'+id
 const level=id=>{
  try{const n=Number(storage?.getItem(key(id)));return [1,2,3].includes(n)?n:0}catch{return 0}
 }
 function finish(f,pass){
  const before=level(f.id),score=rating(f,pass)
  const best=Math.max(before,score)
  if(best>before)try{storage?.setItem(key(f.id),String(best))}catch{}
  return {before,score,best}
 }
 return {level,finish}
}
export function ribbons(n){
 return '<span class="ribbons" aria-label="'+n+' de 3">'+[1,2,3].map(i=>'<i class="'+(i<=n?'earned':'')+'"></i>').join('')+'</span>'
}
export function rankRun(f,pass){
 return {score:Math.max(0,Math.floor(pass)-30*Math.round(f.penalty/2)),time:f.t+f.penalty}
}
export function winner(a,b){
 const delta=(a.badge||0)-(b.badge||0)||a.score-b.score||Math.round(100*b.time)-Math.round(100*a.time)
 return delta===0?-1:delta>0?0:1
}
