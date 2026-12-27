// Estimate where the pilot would level out with no more roll input.
// Never feed this back into the simulation. The player still chooses the line.
export function guide(f){
 const {s,x,vx,speed,roll}=f
 const coast=x+vx/3.55+(12+.106*speed)*roll/7
 const side=coast<0?-1:1
 const east=side>0
 const cue=(label='',dir=0,choose=false)=>({label,dir,choose})
 if(f.reset>27)return cue('Impacto · +2 s')
 if(f.reset)return cue('Volviendo al control')
 if(f.hit)return cue('En vuelo · '+f.checkpoint+' m')
 if(s>1545&&s<1680||s>3045&&s<3185){
  const arch=s<1680
  if(Math.abs(coast)<.55)return cue(arch?'← Exterior    /    Arco →':'← Esquivá la aguja →',0,true)
  const line=arch?(east?'Arco':'Exterior'):'Aguja'
  if(Math.abs(coast)<10.75)return cue(east?line+' · Derecha →':'← Izquierda · '+line,side)
  if(Math.abs(coast)>18)return cue(east?'← Corregí':'Corregí →',-side)
  return cue('Nivelá las alas')
 }
 if(s>1705&&s<1820||s>3200&&s<3320){
  if(Math.abs(coast)>3.5)return cue(east?'← Volvé al centro':'Volvé al centro →',-side)
  return cue(s>3200?'Paso limpio':f.arc==='Arco'?'Arco limpio':'Paso exterior')
 }
 if(s>1820&&s<1860)return cue('Abrí las alas')
 if(s>3820&&s<3970)return cue('Salida al lago')
 return cue()
}

// Longest continuous section within two metres. Delay confirmation by 0.5 s,
// exactly like the closest pass. A retry cannot bridge two separate sections.
export class Pass{
 constructor(){this.best=0;this.length=0;this.tail=[]}
 add(f){
  if(this.pass!==f.pass||f.reset||f.gap<=0){
   this.length=0;this.tail.length=0;this.pass=f.pass
  }else{
   this.length=f.gap<2&&this.previous<2?this.length+Math.max(0,f.s-this.s):0
   this.tail.push(this.length)
   if(this.tail.length>60)this.best=Math.max(this.best,this.tail.shift())
  }
  this.s=f.s;this.previous=f.gap
 }
 close(){this.best=Math.max(this.best,...this.tail)}
}
export function records(storage){
 function read(key,fallback){
  try{const n=Number(storage?.getItem(key));return n>0&&Number.isFinite(n)?n:fallback}catch{return fallback}
 }
 function load(id){
  return {time:read('rasante-1-'+id,Infinity),gap:read('rasante-gap-'+id,Infinity),distance:read('rasante-distance-'+id,0)}
 }
 function finish(f,distance){
  const time=f.t+f.penalty,old=load(f.id)
  const won=time<old.time,gapWon=f.best<old.gap,distanceWon=distance>old.distance
  const save=(key,value)=>{try{storage?.setItem(key+f.id,value)}catch{}}
  if(won)save('rasante-1-',time)
  if(gapWon)save('rasante-gap-',f.best)
  if(distanceWon)save('rasante-distance-',distance)
  return {time,won,gapWon,distanceWon,record:Math.min(time,old.time),bestGap:Math.min(f.best,old.gap),bestDistance:Math.max(distance,old.distance)}
 }
 return {load,finish}
}
