// Reglas de la partida por turnos. No conoce la pantalla ni el render.
export const MAX_PLAYERS=4,NAME_LENGTH=14

export function cleanNames(names){
 const used=new Set()
 return names.map((raw,i)=>{
  const base=[...String(raw??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim()].slice(0,NAME_LENGTH).join('').trim()||'Jugador '+(i+1)
  let name=base
  for(let n=2;used.has(name.toLocaleLowerCase('es'));n++)name=[...base].slice(0,NAME_LENGTH-2).join('').trim()+' '+n
  used.add(name.toLocaleLowerCase('es'));return name
 })
}

export class Match{
 constructor({players,mode='golpes',pars}){
  const names=cleanNames(players.map(p=>p.name))
  this.players=players.slice(0,MAX_PLAYERS).map((p,i)=>({...p,name:names[i],scores:[],strokes:0,ball:null,done:false}))
  this.mode=this.players.length>1&&mode==='hoyos'?'hoyos':'golpes';this.pars=pars;this.hole=0;this.current=0;this.order=this.players.map((_,i)=>i)
 }
 get player(){return this.players[this.current]}
 get solo(){return this.players.length===1}
 startHole(hole){
  // Sale primero quien hizo menos golpes en el hoyo anterior; si hay empate, se mantiene el orden.
  if(hole>0)this.order=this.order.map((p,i)=>({p,i,s:this.players[p].scores[hole-1]??99})).sort((a,b)=>a.s-b.s||a.i-b.i).map(x=>x.p)
  else this.order=this.players.map((_,i)=>i)
  this.hole=hole;for(const p of this.players)Object.assign(p,{strokes:0,ball:null,done:false})
  this.current=this.order[0];return this.current
 }
 save(ball,strokes,distance){Object.assign(this.player,{ball:{...ball,distance},strokes})}
 finish(score){const p=this.player;p.scores[this.hole]=score;p.strokes=score;p.done=true}
 // Primero salen todos desde el tee. Después juega quien quedó más lejos.
 next(){
  const left=this.order.filter(i=>!this.players[i].done);if(!left.length)return -1
  const tee=left.find(i=>!this.players[i].ball)
  this.current=tee??left.reduce((a,b)=>this.players[b].ball.distance>this.players[a].ball.distance+1e-6?b:a)
  return this.current
 }
 total(i){return this.players[i].scores.reduce((s,x)=>s+(x||0),0)}
 toPar(i){return this.players[i].scores.reduce((s,x,h)=>s+(x?x-this.pars[h]:0),0)}
 winner(hole){
  const s=this.players.map(p=>p.scores[hole]);if(s.some(x=>!x))return -1
  const m=Math.min(...s);return s.filter(x=>x===m).length===1?s.indexOf(m):-1
 }
 wins(i){return this.pars.reduce((n,_,h)=>n+(this.winner(h)===i),0)}
 ranking(){
  return this.players.map((p,i)=>({i,name:p.name,total:this.total(i),toPar:this.toPar(i),wins:this.wins(i)}))
   .sort((a,b)=>(this.mode==='hoyos'?b.wins-a.wins:0)||a.total-b.total||a.i-b.i)
 }
 // Nombres de quienes ganan la ronda; puede haber empate.
 champions(){const r=this.ranking(),k=this.mode==='hoyos'?'wins':'total';return r.filter(x=>x[k]===r[0][k]).map(x=>x.name)}
 get over(){return this.players.every(p=>this.pars.every((_,h)=>p.scores[h]))}
}
