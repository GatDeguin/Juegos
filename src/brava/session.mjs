export const boards=[0xd32b0d,0x079789,0xef9a18,0x4843ba]
export const names=['Coral','Jade','Ámbar','Índigo']
export function session(count,players,wind){
 const riders=Array.from({length:count},(_,i)=>{
   const p=players[i]||{}
   return {id:i,name:p.name?.trim().slice(0,14)||'Surfista '+(i+1),
     board:boards[p.board]?p.board:i,cam:!!p.cam,seated:!!p.seated,southpaw:!!p.southpaw,short:!!p.short}
 })
 const scores=[]
 return {
   riders,wind,scores,
   get current(){return riders[scores.length]},
   finish(s){
     if(!this.current)return
     scores.push({...this.current,score:s.failed?0:Math.floor(s.score),failed:!!s.failed,lines:s.lines})
   },
   ranking(){return [...scores].sort((a,b)=>b.score-a.score||b.lines-a.lines||a.id-b.id)}
 }
}

// User names stay in text nodes and input values.
export function lineup(riders){
 const list=document.createElement('div')
 list.className='lineup'
 for(const p of riders){
   const row=document.createElement('div')
   const name=document.createElement('input')
   name.value=p.name;name.maxLength=14;name.setAttribute('aria-label','Nombre '+(p.id+1))
   name.oninput=()=>p.name=name.value
   row.append(name)
   function select(label,values,current,change){
     const field=document.createElement('select')
     field.setAttribute('aria-label',label+' '+(p.id+1))
     for(const v of values)field.add(new Option(v))
     field.selectedIndex=current
     field.onchange=()=>change(field.selectedIndex)
     row.append(field)
   }
   select('Control',['Manual','Webcam'],+p.cam,i=>p.cam=!!i)
   const paint=()=>row.style.borderColor='#'+boards[p.board].toString(16).padStart(6,'0')
   select('Tabla',names,p.board,i=>{p.board=i;paint()})
   paint()
   list.append(row)
 }
 return list
}
