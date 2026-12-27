import {sites} from './game.js'
const get=id=>document.getElementById(id)
const read=key=>{try{return JSON.parse(localStorage.getItem('apogeo.'+key))}catch{return null}}
const write=(key,v)=>{try{localStorage.setItem('apogeo.'+key,JSON.stringify(v))}catch{}}
const presets={
 mode:{campaign:'Historia completa',practice:'Práctica · 1 puesto',duel:'Duelo · 2 personas'},
 difficulty:{guided:'Asistida',normal:'Normal',expert:'Experta'},
 station:sites.map(s=>s.zone+' · '+s.name),
 quality:{auto:'Automática',high:'Alta',eco:'Económica'},
 rayTracing:{auto:'Automático',on:'Activado',off:'Desactivado'},
 hand:{right:'Derecha',left:'Izquierda'},
 color:{'#b32116':'Granate','#1363ad':'Azul','#d48a0c':'Ámbar','#159579':'Jade'}
}
const select=(type,title,suffix='')=>'<label>'+title+'<select id="'+type+suffix+'">'+Object.entries(presets[type]).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'
const card=i=>'<div class="crew" id="crew'+i+'"><label>Tripulante '+(i+1)+'<input id="name'+i+'" maxlength="16" autocomplete="off"></label>'+select('hand','Mano',i)+select('color','Banda',i)+'</div>'
const value=(v,group,def)=>Object.hasOwn(presets[group],v)?String(v):def
const clean=(name,i)=>String(name||'').trim().slice(0,16)||'EVA '+(i+1)
const profile=(p,i)=>({name:clean(p?.name,i),hand:value(p?.hand,'hand','right'),color:value(p?.color,'color',i?'#1363ad':'#b32116')})
const old=read('plan')
const level=(n,initial)=>Number.isFinite(n)?Math.min(100,Math.max(0,n)):initial
export const plan={
 music:level(old?.music,56),fx:level(old?.fx,84)||84,
 mode:value(old?.mode,'mode','campaign'),station:value(old?.station,'station','0'),
 difficulty:value(old?.difficulty,'difficulty','normal'),quality:value(old?.quality,'quality','auto'),
 rayTracing:value(old?.rayTracing,'rayTracing','auto'),
 stable:old?.stable??matchMedia('(prefers-reduced-motion: reduce)').matches,
 players:[0,1].map(i=>profile(old?.players?.[i],i))
}
export function description(){
 return (plan.mode==='campaign'?'Del eclipse al rescate. Cuatro reparaciones en órbita.':
  (plan.mode==='duel'?'Duelo':'Práctica')+' · '+sites[plan.station].name)+(plan.difficulty==='normal'?'':' · '+presets.difficulty[plan.difficulty])
}
export const mixer=()=>'<div class="plan mixer">'+['music','fx'].map((id,i)=>'<label><span>'+(i?'Efectos y traje':'Música')+' · <output id="'+id+'Level">'+plan[id]+' %</output></span><input type="range" id="'+id+'" min="0" max="100" value="'+plan[id]+'"></label>').join('')+'</div>'
export function listen(sound,live=false){
 for(const id of ['music','fx'])get(id).oninput=()=>{
  get(id+'Level').textContent=get(id).value+' %'
  if(live){
   plan[id]=Number(get(id).value)
   sound.mix(plan);write('plan',plan)
  }
 }
}
export function configure(dialog,close){
 dialog('plan','PROGRAMA EVA','Plan de vuelo',
 '<div class="plan">'+select('mode','Modalidad')+select('difficulty','Dificultad')+'</div>'+
 '<div id="location">'+select('station','Puesto')+'</div>'+card(0)+card(1)+
 '<div class="plan">'+select('quality','Calidad gráfica')+select('rayTracing','Trazado de rayos')+'</div>'+
 '<label class="calm"><input type="checkbox" id="stable"> Cámara estable</label>'+
 mixer()+'<p id="rules"></p><div id="record"></div>',[['Guardar',save],['Cancelar',close]],close)
 listen()
 for(const id of ['mode','station','difficulty','quality','rayTracing'])get(id).value=plan[id]
 for(const [i,p] of plan.players.entries())for(const id of ['hand','color','name'])get(id+i).value=p[id]
 get('stable').checked=plan.stable
 function refresh(){
  const mode=get('mode').value,level=get('difficulty').value
  get('location').hidden=mode==='campaign'
  get('crew1').hidden=mode!=='duel'
  const invite=mode==='duel'?'Se turnan en el mismo puesto. Cada persona puede calibrar su mano. ':''
  get('rules').textContent=invite+({guided:'Más oxígeno, más margen para apuntar.',normal:'Conservá oxígeno y evitá soltar antes de tiempo para sumar puntos.',expert:'Menos oxígeno, mayor precisión y más puntos por reparación.'})[level]
  const scores=[0,1].slice(0,mode==='duel'?2:1).map(i=>{
   const name=clean(get('name'+i).value,i)
   const best=read(key(mode,level,get('station').value,name))
   return best?.score?name+' · '+best.score+' pts':''})
  get('record').textContent=scores.filter(Boolean).join('  /  ')
 }
 get('content').oninput=refresh
 refresh()
 function save(){
  for(const id of ['mode','station','difficulty','quality','rayTracing'])plan[id]=get(id).value
  plan.stable=get('stable').checked
  plan.music=Number(get('music').value);plan.fx=Number(get('fx').value)
  plan.players=plan.players.map((_,i)=>profile({name:get('name'+i).value,hand:get('hand'+i).value,color:get('color'+i).value},i))
  write('plan',plan);close()
 }
}
const key=(mode,diff,station,name)=>JSON.stringify(['best',mode,diff,mode==='campaign'?'all':station,name])
export function result(i,times,scores,misses,failed=false){
 const name=plan.players[i].name,slot=key(plan.mode,plan.difficulty,plan.station,name)
 const time=times.reduce((a,b)=>a+b,0),score=failed?0:scores.reduce((a,b)=>a+b,0)
 const prev=read(slot)
 const best=Math.max(score,Number(prev?.score)||0),fast=Math.min(time,Number(prev?.time)||Infinity)
 if(!failed)write(slot,{score:best,time:fast})
 return {name,score,time,misses,failed,best,fast}
}
export const safe=text=>text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])
