// La revisión lee las articulaciones y los puntos de las dos hojas sin volver
// a calcular la jugada. Solo se conservan la frase reciente y la anterior.
export function revision(g,player,opponent,blade,rivalBlade,getPointer){
 const hud=document.getElementById('hud')
 const area=document.createElement('div')
 area.id='frase'
 area.innerHTML=`
  <button id="parar" type="button">P · Pausa</button>
  <section hidden aria-label="Pausa del asalto">
   <h2>Pausa</h2>
   <div hidden id="detalle">
    <canvas width="900" height="322" aria-label="Esquema lateral de la última frase"></canvas>
    <div id="datos"></div>
    <input type="range" min="0" step="1" aria-label="Cuadro de la frase">
    <div id="fallo"></div>
   </div>
   <div id="acciones">
    <button id="revisar" type="button">J · Última frase</button>
    <button id="seguir" type="button">P · Seguir</button>
   </div>
  </section>`
 document.body.append(area)
 const find=selector=>area.querySelector(selector)
 const panel=find('section'),show=find('#revisar'),detail=find('#detalle'),bar=find('input')
 const title=find('h2'),ctx=find('canvas').getContext('2d')
 let buffer=[],last=null,playing=false,animation,active=false
 const joints=['head','chest','pelvis','shR','elR','wrR','shL','elL','wrL','knR','anR','knL','anL']
 const xy=o=>[o.z,o.y]
 const pose=(f,b)=>({body:joints.map(k=>xy(f.world[k])),foil:b.p.map(xy)})
 const part={head:'máscara',torso:'peto',armU:'brazo',armF:'antebrazo',legR:'pierna',legL:'pierna'}
 function capture(){
  if(g.state!=='fight'&&g.state!=='lockout')return
  const prev=buffer.at(-1)
  if(prev&&prev.hits===g.hits.length&&g.t-prev.t<1/30-1e-6)return
  buffer.push({t:g.t,hits:g.hits.length,me:pose(player,blade),rival:pose(opponent,rivalBlade)})
  while(buffer.length&&g.t-buffer[0].t>2.3)buffer.shift()
 }
 function decision(text){
  if(buffer.length)last={frames:buffer,verdict:text,hits:g.hits.map(h=>({...h}))}
  buffer=[]
 }
 function draw(){
  const frame=last.frames[+bar.value],x=frame.me.body[2][0],z=frame.rival.body[2][0]
  const zoom=Math.min(140,820/(Math.abs(x-z)+1.9)),mid=(x+z)/2
  const X=p=>450+(p[0]-mid)*zoom,Y=p=>291-p[1]*zoom
  ctx.fillStyle='#111f32';ctx.fillRect(0,0,900,322)
  ctx.strokeStyle='#78909f';ctx.lineWidth=2;ctx.beginPath()
  ctx.moveTo(0,291);ctx.lineTo(900,291);ctx.stroke()
  for(let i=-7;i<=7;i++)ctx.fillRect(X([i]),292,1,10)
  for(const [who,pose,color,name] of [['op',frame.rival,'#ff9788','Rival'],['pl',frame.me,'#90efc6','Vos']]){
   const {body,foil}=pose,tip=foil.at(-1)
   const path=(points,w)=>{
    ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round'
    ctx.beginPath()
    for(const p of points)ctx.lineTo(X(p),Y(p))
    ctx.stroke()
   }
   ctx.fillStyle=color;ctx.font='bold 19px system-ui';ctx.textAlign='center'
   ctx.fillText(name,X(body[2]),319)
   for(const leg of [[10,9,2,11,12],[8,7,6,1,3,4,5]])path(leg.map(j=>body[j]),.073*zoom)
   path([body[1],body[2]],.21*zoom)
   path([body[1],body[0]],.08*zoom)
   ctx.beginPath();ctx.ellipse(X(body[0]),Y(body[0]),.125*zoom,.153*zoom,0,0,Math.PI*2);ctx.fill()
   for(const foot of [body[10],body[12]]){
    const dir=who==='pl'?-1:1
    const sole=[foot[0],foot[1]-.044]
    path([foot,sole,[sole[0]+dir*.11,sole[1]]],.058*zoom)
   }
   path([body[5],foil[0]],.05*zoom)
   path([[foil[0][0],foil[0][1]-.06],[foil[0][0],foil[0][1]+.06]],.025*zoom)
   path(foil,3)
   const touch=last.hits.find(h=>h.who===who&&frame.t>=h.t)
   ctx.beginPath();ctx.arc(X(tip),Y(tip),4,0,Math.PI*2);ctx.fill()
   if(touch){
    ctx.fillText(part[touch.part]||touch.part,who==='pl'?810:90,29)
    if(frame.t-touch.t<.07){ctx.beginPath();ctx.arc(X(tip),Y(tip),12,0,Math.PI*2);ctx.stroke()}
   }
  }
  const time=Math.round(1000*(frame.t-last.hits[0].t))
  find('#datos').textContent='Caderas en pista · '+Math.abs(x-z).toFixed(2).replace('.',',')+' m · '+(time>0?'+':'')+time+' ms desde el primer contacto'
 }
 function stop(){
  playing=false;cancelAnimationFrame(animation)
  show.textContent=detail.hidden?'J · Última frase':'Reproducir ×0,35'
 }
 function review(){
  if(!last)return
  if(playing){stop();return}
  detail.hidden=false;title.textContent='Última frase · esquema lateral'
  find('#fallo').textContent=last.verdict
  bar.max=last.frames.length-1
  if(+bar.value>=+bar.max)bar.value=0
  const at=performance.now(),start=last.frames[+bar.value].t
  playing=true;show.textContent='Detener'
  function play(now){
   const t=start+(now-at)*.00035
   while(+bar.value<+bar.max&&last.frames[+bar.value+1].t<=t)bar.value=+bar.value+1
   draw()
   if(+bar.value>=+bar.max)stop()
   else animation=requestAnimationFrame(play)
  }
  play(at)
 }
 function pause(on){
  active=on;panel.hidden=!on
  const input=getPointer()
  if(input){input.keys={};input.down=input.lungeQ=false}
  document.body.classList.toggle('enPausa',on)
  detail.hidden=true;title.textContent='Pausa del asalto'
  bar.value=0;show.hidden=!last
  stop()
 }
 const ready=()=>hud.classList.contains('on')
 bar.oninput=()=>{stop();draw()}
 show.onclick=review
 find('#parar').onclick=()=>pause(true)
 find('#seguir').onclick=()=>pause(false)
 addEventListener('keydown',e=>{
  if(!ready()||e.altKey||e.ctrlKey||e.metaKey)return
  const p=e.code==='KeyP',j=e.code==='KeyJ'&&last,h=e.code==='KeyH'
  if(p||j||h||active&&e.code==='Escape'){
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat)return
   if(p||e.code==='Escape')pause(!active)
   else if(j){if(!active)pause(true);review()}
   else if(!active)document.body.classList.toggle('tomaLimpia')
  }else if(active&&!area.contains(e.target))e.stopImmediatePropagation()
 },true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready()&&!active&&g.state!=='over')pause(true)})
 return {capture,decision,clear(){buffer=[]},reset(){pause(false);buffer=[];last=null;document.body.classList.remove('tomaLimpia')},get paused(){return active}}
}
