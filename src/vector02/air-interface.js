// El puntero del visor usa las mismas coordenadas que el arma. La pinza
// selecciona el control situado debajo y exige abrir antes del siguiente.
export function opticalMenu(stage,screen,input,focus){
 const cursor=document.createElement('div')
 cursor.id='air';cursor.hidden=true
 cursor.innerHTML='<i></i><b></b>'
 const hint=document.createElement('div');hint.id='airHint';hint.hidden=true
 stage.append(cursor,hint)
 let armed=false,over=null,hold=0,still=0,previous=null
 const activate=node=>{
   if(node.tagName==='SELECT'){
     node.selectedIndex=(node.selectedIndex+1)%node.options.length
     node.dispatchEvent(new Event('input',{bubbles:true}))
   }else if(node.type==='range'){
     const box=node.getBoundingClientRect(),r=stage.getBoundingClientRect()
     const position=(r.left+input.aim.x*r.width-box.left)/box.width
     node.value=String(Math.round(20*Math.min(1,Math.max(0,position)))/20)
     node.dispatchEvent(new Event('input',{bubbles:true}))
   }else node.click()
 }
 function point(node){
   if(node===over)return
   over?.classList.remove('optical')
   over=node;over?.classList.add('optical');hold=0
   if(node)focus?.(node)
 }
 function reset(){
   armed=false;point(null);hold=still=0;previous=null
   cursor.hidden=hint.hidden=true
 }
 function frame(page,age,dt){
   const visible=input.cam&&!input.lost
   if(!visible){
     if(!cursor.hidden||armed)reset()
     return
   }
   const x=input.aim.x,y=input.aim.y,down=input.fire
   cursor.style.transform='translate3d('+Math.round(1600*x-24)+'px,'+Math.round(900*y-24)+'px,0)'
   cursor.hidden=false
   if(input.gesture==='open'&&!down)armed=true
   if(!previous||Math.hypot((x-previous.x)*1.778,y-previous.y)>.046){
     previous={x,y};still=0
   }else still+=dt
   const rect=stage.getBoundingClientRect()
   const el=document.elementFromPoint(rect.left+rect.width*x,rect.top+rect.height*y)
   let node=el?.closest('button,label,input,select')
   if(node?.tagName==='LABEL')node=node.querySelector('select,input')
   if(!screen.contains(node)||node?.disabled)node=null
   const center=Math.hypot((x-.5)*1.6,y-.49)<.24
   const primary=screen.querySelector('.primary')
   let shortcut=false
   if(!node&&center&&['home','result','pause'].includes(page)){
     node=primary;shortcut=true
   }
   point(node)
   const name=over?.tagName==='BUTTON'?over.innerText.trim():over?.tagName==='SELECT'?'Cambiar opción':over?.type==='range'?'Elegir volumen':'Alternar'
   hint.hidden=page==='pair'||!node||!shortcut
   if(!hint.hidden)hint.textContent='PINZA   /   '+name
   if(!down&&over&&age>.6&&still>.16&&input.gesture==='open'&&armed&&
      over.tagName==='BUTTON'&&!['accept','cam','link','retry'].includes(over.dataset.a)&&!shortcut){
     hold+=dt
   }else hold=0
   cursor.style.setProperty('--arc',Math.min(360,hold*300)+'deg')
   cursor.classList.toggle('grab',!!down)
   if(!armed||!over||age<.33||(!down&&hold<1.2))return
   const chosen=over
   armed=false;hold=0;still=0
   activate(chosen)
 }
 return {frame,reset}
}

const svg=(body,v='0 0 240 160')=>'<svg viewBox="'+v+'" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+body+'</svg>'
// Vista frontal del compañero. Alas en flecha, doble deriva y cardán central.
export const zeroIcon=svg(`<g stroke="currentColor" stroke-width="3" stroke-linejoin="round" fill="#081a2a">
 <path d="M84 68 69 28 78 30 101 57M156 68 171 28 162 30 139 57"/>
 <path d="M81 68 6 78 6 83 81 89M159 68 234 78 234 83 159 89"/>
 <path d="M80 78 88 116 101 116 104 88M160 78 152 116 139 116 136 88"/>
 <path d="M71 75 85 57 106 48H134L155 57 169 75 160 92 135 99H105L80 92Z"/>
 <path d="M85 57 104 74H136L155 57M72 77 101 85M168 77 139 85M108 57H132"/>
 <circle cx="120" cy="87" r="21"/><circle cx="120" cy="87" r="12"/>
 <circle cx="120" cy="87" r="5" fill="#ff473a" stroke="none"/>
 <path d="M115 117H125" stroke-width="5"/></g>`)
export const sight=svg(`<g stroke="#89faff" stroke-width="1.5" opacity=".85">
 <circle cx="120" cy="80" r="62" stroke-dasharray="3 6"/>
 <path d="M41 66V35H66M174 35H199V66M41 94v29H66m108 0h25V94M102 14h36M103 146h34"/>
 <path d="M199 63 216 34h53"/><circle cx="199" cy="63" r="3" fill="currentColor"/>
 </g><text x="221" y="28" font-family="Mono,monospace" font-size="14" fill="#c9fbff">ZERO</text>`,'0 0 354 160')
