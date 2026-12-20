export const teams=[
 {name:'Del Sur',base:'#7cc8ee',stripe:'#ffffff',ink:'#14213d',short:'#14213d',sock:'#f1f6fc'},
 {name:'Unión',base:'#ad182c',ink:'#fff4e6',short:'#f2f2f2',sock:'#aa1327'},
 {name:'Ferroviario',base:'#00664e',stripe:'#073f32',ink:'#fff9e7',short:'#f2f2ed',sock:'#00664e'},
 {name:'Atlético Sol',base:'#ffbf26',stripe:'#ffdb60',ink:'#1c2143',short:'#202653',sock:'#ffc61e'},
 {name:'Puerto Azul',base:'#103696',stripe:'#081e56',ink:'#f3faff',short:'#0a1b47',sock:'#0a2a77'},
 {name:'Estrella',base:'#44126e',stripe:'#701493',ink:'#ffe8cc',short:'#230f39',sock:'#f7f2ff'}
]
export const plays={libre:'Tiro libre',penal:'Penal',corner:'Córner',centro:'Centro al área',pase:'Pase atrás',lateral:'Falta lateral',larga:'Larga distancia',copa:'Copa mixta'}
export const grounds={sur:'Monumental del Sur',puerto:'Dársena Norte',sierra:'Estadio de la Sierra'}
export const faces=['Bruno','Mateo','Iván','Tadeo','Lucas','Andrés']
export const shades=['Canela','Morena','Ébano','Clara','Cobriza']
export const hair=['Castaño','Negro','Rubio','Cobrizo','Plata']
export const boots=['Azul noche','Blanco','Coral','Lima','Oro']
export function profile(i,foot){
 return {name:'Jugador '+(i+1),team:i,number:[10,7,11,9,8,6][i],face:i,skin:i%5,hair:i%4,boot:i%5,foot}
}
export function prepare(S){
 if(!Object.hasOwn(plays,S.play))S.play='libre'
 if(!Object.hasOwn(grounds,S.ground))S.ground='sur'
 if(!Number.isInteger(S.players)||S.players<1||S.players>6)S.players=1
 S.squad=teams.map((_,i)=>{
  const p=profile(i,S.foot),s=S.squad?.[i]
  if(!s)return p
  for(const [key,max] of Object.entries({team:teams.length,face:faces.length,skin:shades.length,hair:hair.length,boot:boots.length}))
   if(Number.isInteger(s[key])&&s[key]>=0&&s[key]<max)p[key]=s[key]
  if(typeof s.name==='string'&&s.name.trim())p.name=s.name.trim().slice(0,14)
  if(Number.isInteger(s.number)&&s.number>0&&s.number<100)p.number=s.number
  if(['L','R'].includes(s.foot))p.foot=s.foot
  return p
 })
}
export function situation(play,index){
 const side=index%2===0?-1:1
 const kind=play==='copa'?['penal','libre','corner','pase','centro','lateral','larga'][(index-1)%7]:play
 const wide=kind==='corner'||kind==='centro'||kind==='pase'
 const spot={
  penal:[0,11,0],corner:[33.38,.63,0],centro:[23,16,0],pase:[14.2,3.9,0],
  lateral:[18.5,19.5,2],larga:[6.2,32.5,5]
 }[kind]
 const lane=wide?side*[0,1.86,-1.34,.92,-1.72,1.2][(index-1)%6]:0
 return {kind,side,wide,lane,spot:spot&&{x:side*spot[0],z:spot[1],n:spot[2]},height:kind==='pase'?.24:1.93,
  depth:kind==='corner'?7.2:kind==='pase'?10.5:8.6}
}

// Un tiro de cada participante por fecha. Sólo se avanza tras cerrar la repetición.
export class Match{
 constructor(profiles){
  this.rows=profiles.map(p=>({profile:p,points:0,goals:0,streak:0,log:[],history:[]}))
  this.current=0
  this.round=1
  this.layout=null
 }
 get active(){return this.rows[this.current]}
 get multi(){return this.rows.length>1}
 advance(count){
  if(this.current+1<this.rows.length)this.current++
  else {
   if(this.round>=count)return false
   this.current=0;this.round++;this.layout=null
  }
  return true
 }
 table(){return [...this.rows].sort((a,b)=>b.points-a.points||b.goals-a.goals)}
}

// Editor compartido por la portada, la pausa y el cierre de la serie.
export function lobby(S,{save,preview,ground,changeMode}){
 const el=id=>document.getElementById(id)
 const opts=(id,entries)=>{
  const list=Array.isArray(entries)?entries.map((v,i)=>[i,v]):Object.entries(entries)
  el(id).replaceChildren(...list.map(([k,v])=>new Option(v,k)))
 }
 let index=0
 const p=()=>S.squad[index]
 opts('playSel',plays);opts('groundSel',grounds)
 opts('clubSel',teams.map(t=>t.name));opts('skinSel',shades);opts('hairSel',hair);opts('bootSel',boots);opts('faceSel',faces)
 const select={clubSel:'team',skinSel:'skin',hairSel:'hair',faceSel:'face',bootSel:'boot',legSel:'foot'}
 function title(){
  el('fixture').textContent=plays[S.play]+'  /  '+grounds[S.ground]
  el('teamBtn').textContent=S.players>1?S.players+' jugadores · Editar':'Multijugador y avatar'
  el('sideName').textContent=p().name
  el('sideClub').textContent=teams[p().team].name+'   /   '+String(p().number).padStart(2,'0')
  el('sideLabel').style.borderColor=teams[p().team].base
 }
 function tabs(){
  const slots=el('slots')
  while(slots.children.length>S.players)slots.lastElementChild.remove()
  S.squad.slice(0,S.players).forEach((person,i)=>{
   const b=slots.children[i]||slots.appendChild(document.createElement('button'))
   b.textContent=person.name;b.setAttribute('aria-pressed',String(i===index))
   b.style.setProperty('--club',teams[person.team].base)
   b.onclick=()=>edit(i)
  })
 }
 function edit(i){
  index=i;tabs()
  for(const [id,key] of Object.entries(select))el(id).value=p()[key]
  el('numberIn').value=p().number;el('nameIn').value=p().name
  title();preview(p())
 }
 function refresh(){
  el('playersSel').value=S.players;el('playSel').value=S.play;el('groundSel').value=S.ground
  el('lengthSel').value=S.shots
  el('howPlay').textContent=({
   copa:'Alterná penales, tiros libres, córners y pases. Con 7 rondas jugás todas las variantes.',
   corner:'Apuntá al círculo dorado. Buscá al delantero de cabeza en el área.',
   pase:'Desde la línea de fondo, buscá al delantero con un pase bajo para que defina de primera.',
   centro:'Poné la pelota en la carrera del delantero. Puede cabecear o definir de pie.',
   penal:'Desde los once metros, mano a mano con el arquero.',
   libre:'Leé la barrera. En Ajustes podés practicar 12 faltas desde ambos perfiles.',
   lateral:'Seis posiciones sobre la banda. Probá el exterior para sorprender al primer palo.',
   larga:'Seis posiciones de larga distancia. Probá la caída rápida para superar la barrera.'
  })[S.play]
  title()
 }
 el('playersSel').onchange=e=>{S.players=+e.target.value;edit(Math.min(index,S.players-1));save()}
 el('playSel').onchange=e=>{S.play=e.target.value;changeMode();refresh();save()}
 el('groundSel').onchange=e=>{S.ground=e.target.value;ground();refresh();save()}
 el('lengthSel').onchange=e=>{S.shots=+e.target.value;el('shotsSel').value=S.shots;save()}
 for(const [id,key] of Object.entries(select))el(id).onchange=e=>{
  p()[key]=key==='foot'?e.target.value:+e.target.value
  if(key==='foot'&&!index)el('footSel').value=S.foot=p().foot
  title();tabs();preview(p());save()
 }
 el('nameIn').onchange=e=>{p().name=e.target.value.trim()||profile(index).name;e.target.value=p().name;tabs();title();preview(p());save()}
 el('numberIn').onchange=e=>{p().number=Math.min(99,Math.max(1,Math.round(+e.target.value)||10));e.target.value=p().number;title();preview(p());save()}
 function open(show){
  el('locker').hidden=!show;el('welcome').hidden=show;el('intro').classList.toggle('editing',show)
  refresh();edit(0);el('intro').scrollTop=0
 }
 el('teamBtn').onclick=()=>open(true)
 el('readyBtn').onclick=()=>open(false)
 el('rotateBtn').onclick=()=>el('intro').classList.toggle('front')
 refresh()
 return {open,refresh}
}
