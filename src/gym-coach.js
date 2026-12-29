import {stations} from './vision/gym-circuit.mjs'
const names={
  pads:['Manoplas','Focus mitts'],double:['Pera loca','Double-end bag'],shadow:['Sombra','Shadowboxing'],
  feet:['Juego de pies','Footwork'],combos:['Combinaciones','Combinations'],
  distance:['Distancia','Range'],rounds:['Resistencia','Endurance']
}
const descriptions={
  pads:['Seguí las manoplas de Beto Sosa','Follow Beto Sosa’s pads'],
  double:['Pegá y esquivá el rebote','Punch, then slip the rebound'],
  shadow:['Golpeá al aire y salí en ángulo','Punch the air and step out'],
  feet:['Pisá las marcas en guardia','Keep your guard on each mark'],
  combos:['Acertá al aro con ritmo','Hit the ring on the beat'],
  distance:['Salí cuando vuelva la bolsa','Move as the bag swings back'],
  rounds:['3 asaltos de 30 s y dos pausas','3 × 30 s with two breaks']
}
const notes={
  miss:['Al aire · buscá distancia','Miss · check your reach'],
  hand:['Cambiá de mano','Switch hands'],
  high:['Apuntá arriba','Aim higher'],low:['Bajá al cuerpo','Aim lower'],
  shape:['Revisá el tipo de golpe','Check the punch type'],
  pad:['Buscá la manopla adelantada','Aim for the forward mitt'],
  ring:['Buscá el centro del aro','Aim for the centre of the ring'],
  edge:['Roce · pegá al centro','Glancing blow · aim for centre'],
  wait:['Dejala volver','Let it swing back'],
  center:['Volvé al centro','Back to centre'],
  guard:['Subí los dos guantes','Bring both hands up'],
  retry:['Repetí el intercambio','Try the exchange again'],
  hands:['Mostrá los dos puños','Keep both hands in view'],
  otherSide:['Al otro lado','Other side'],
  covered:['✓ Guardia firme','✓ Guard up'],planted:['✓ En la marca','✓ On the mark'],
  fast:['Un poco más despacio','Slow down a little'],
  slow:['Acortá la pausa','Shorten the gap'],beat:['✓ A tiempo','✓ On the beat'],
  form:['✓ Buen gesto','✓ Good form'],clean:['✓ En el blanco','✓ On target'],
  next:['✓ Serie lograda','✓ Set complete'],clear:['✓ Buena salida','✓ Clear'],
  caught:['Te alcanzó · salí antes','Caught · move sooner'],
  breathe:['Soltá los brazos y recuperá','Relax your arms and recover'],
  tired:['Sin resto · esperá un pulso','Low energy · skip a beat']
}
const el=id=>document.getElementById(id)
function put(id,t){
  const node=el(id),value=String(t)
  if(node.textContent!==value)node.textContent=value
}
const pct=(a,b)=>b?Math.round(100*a/b)+'%':'—'
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')

// The brackets stay readable without colour. Only counts survive the round.
export function gymMap(b,tx){
  const bins=b.mapBins,counts=b.contactCounts
  if(!counts.some(Boolean)||b.circuit?.air)return ''
  const maps=bins.map((map,side)=>{
    const color=side?'#ffcb54':'#64dcff'
    const hand=side?tx('Derecha','Right'):tx('Izquierda','Left')
    let dots=''
    for(let i=0;i<map.length;i++)if(map[i]){
      const r=Math.min(6,2.6+Math.sqrt(map[i]))
      dots+='<circle cx="'+(10+i%13*5)+'" cy="'+(6+Math.floor(i/13)*4)+'" r="'+r.toFixed(2)+'" fill="'+color+'" stroke="#00172e"/>'
    }
    return '<div><svg viewBox="0 0 80 104" aria-hidden="true">'+
      '<rect x="6" y="2" width="68" height="100" rx="12" fill="#142a43" stroke="#7894af"/>'+
      '<path d="M6 52H74M40 2V102" stroke="#8aa2bf" stroke-dasharray="2 3"/>'+
      '<g fill="none" stroke="#96b9ce77"><circle cx="40" cy="32" r="12"/><circle cx="40" cy="70" r="12"/></g>'+dots+
      '</svg><div><b style="color:'+color+'">'+hand+'</b>'+
      '<span>'+tx('Arriba ','High ')+counts[side]+'</span><span>'+tx('Abajo ','Low ')+counts[side+2]+'</span></div></div>'
  })
  return '<div class="clubMap" aria-label="'+tx('Mapa de impactos','Strike map')+'">'+maps.join('')+'</div>'
}
export function roundLog(row,tx){
  const [id,wins,rpm,p,seconds,points,tempo,n,cam,kg,mode]=row
  const kind=stations[id-6],feet=kind==='feet',rounds=kind==='rounds'
  const progress=wins+'/3'+(rounds?tx(' por tiempo',' timed rounds'):'')
  return '<div class="line">'+tx(...names[kind])+' · '+progress+(kg?' · '+kg+' kg':'')+(cam?' · Webcam':'')+
    (mode&&!feet?' · '+tx('Mano y altura','Hand and height'):'')+
    '</div><p>'+seconds+' s · '+rpm+tx(feet?(rpm===1?' paso/min':' pasos/min'):(rpm===1?' golpe/min':' golpes/min'),
      feet?(rpm===1?' step/min':' steps/min'):(rpm===1?' punch/min':' punches/min'))+
    (rounds?' · '+n+' '+tx(n===1?'intento':'intentos',n===1?'attempt':'attempts'):'')+
    ' · '+p+'% '+(feet?tx('del recorrido','complete'):tx('de aciertos','correct'))+
    (tempo<0?'':' · '+tempo+'% '+tx('a tiempo','on time'))+' · '+points+' pts</p>'
}
export function circuitSummary(b,tx,rows){
  const c=b.circuit,kind=c.kind,feet=kind==='feet',rounds=kind==='rounds',kg=b.marked?b.mass:0
  const seconds=Math.max(1,Math.round(b.elapsed/60))
  const rpm=Math.round((feet?c.steps:b.high+b.low)*60/seconds)
  const percent=Math.round(100*(feet?c.steps/c.totalMarks:c.success/Math.max(c.attempts,1)))
  const timing=c.beats?Math.round(100*c.tempo/c.beats):-1
  const row=[6+stations.indexOf(kind),c.wins,rpm,percent,seconds,b.score,timing,c.attempts,+!!c.usedCamera,kg,+(c.simple||!!c.padHelp)]
  const prev=rows.find(r=>r[0]===row[0]&&r[8]===row[8]&&r[9]===kg&&r[10]===row[10])
  const rates=[[rounds?tx('Asaltos de 30 s','30 s rounds'):tx('Series','Sets'),c.wins+'/3'],
    [tx('Tiempo','Time'),clock(b.started?seconds:0)],[tx('Mejor racha','Best streak'),'×'+b.best],
    [feet?tx('Marcas','Marks'):tx('Aciertos','Correct'),feet?c.steps+'/'+c.totalMarks:c.success+'/'+c.attempts],
    [tx(feet?'Pasos/min':'Golpes/min',feet?'Steps/min':'Punches/min'),rpm],
    [feet?tx('Recorrido','Course'):tx('Precisión','Accuracy'),feet?percent+'%':pct(c.success,c.attempts)]]
  if(c.defended+c.failed)rates[2]=[tx('Esquivas','Slips'),c.defended+'/'+(c.defended+c.failed)]
  if(timing>=0)rates[2]=[tx('A tiempo','On time'),timing+'%']
  const previous=!prev?'':'<p>'+tx('Anterior','Previous')+' · '+prev[1]+'/3'+(rounds?tx(' por tiempo',' timed rounds'):'')+' · '+prev[2]+'/min · '+prev[3]+'%'+
    (prev[6]>=0?' · '+prev[6]+'% '+tx('a tiempo','on time'):'')+'</p>'
  const areas=rounds?'<div class="line">'+tx('Aciertos por asalto','Hits per round')+
    '　'+c.stage.map(s=>s.hits+'/'+s.tries).join('　·　')+'</div>':''
  const title=tx(...names[kind])
  const status=!c.completed?tx('Sesión parcial','Partial session'):rounds?
    tx('Tiempo cumplido','Time up')+(!c.success?tx(' · Sin aciertos',' · No correct punches'):''):tx('Completado','Completed')
  const html='<div class="line clubResult">'+status+' · '+b.score+' PTS'+
    (c.usedCamera?' · Webcam':'')+'</div><div class="stats">'+rates.map(([name,value])=>'<div><b>'+value+'</b>'+name+'</div>').join('')+
    '</div>'+areas+gymMap(b,tx)+previous
  return {title,html,row:b.started?row:null}
}

export function circuitMenu(tx,button,camera,simple,kg,locked){
  const choices=stations.map((id,i)=>button('station-'+id,
    tx(...names[id])+'<small>'+tx(...descriptions[id])+'</small>',i===6?'clock':'train','discipline')).join('')
  const level=simple||locked?tx('Mano y altura','Hand and height'):tx('Técnica completa','All punch types')
  return '<div class="clubGrid">'+choices+camera+'</div><div class="clubBar">'+
    (locked?'<div class="line">'+level+'</div>':button('simpleDrill',level,'check'))+
    button('bagWeight',tx('Bolsa','Bag')+' · '+kg+' kg','train')+
    button('gymLog',tx('Mis asaltos','My rounds'),'clock')+'</div>'+
    '<p>'+tx('Con Boxeo 3D, mantené los puños en cuadro. Los pasos se guían por el torso. El modo «Mano y altura» permite practicar solo con rectos.',
      'For 3D boxing keep both fists in view. Torso motion guides your steps. Hand and height mode accepts straight punches throughout.')+'</p>'
}
function task(c,en,cam,touch,key,pad){
  const g=c.goal
  const tx=(a,b)=>en?b:a
  const k=i=>pad?pad.key(i):touch?['↑ L','↑ R','↓ L','↓ R','←','→','↓','◇'][i]:key(i)
  if(g){
    const hand=g.side>0?tx('Derecha','Right'):tx('Izquierda','Left')
    const code=(g.high?0:2)+(g.side>0?1:0)
    const punch=g.technique===512?tx('Gancho','Hook'):g.technique===1024?'Upper':g.digit===1?'Jab':tx('Directo','Cross')
    const input=cam?'':pad?pad.stroke(g.bits):g.technique?(g.high?'':'Shift + ')+g.digit:k(code)
    return [punch+' · '+(g.high?tx('arriba','high'):tx('abajo','low')),hand+(input?'　'+input:'')]
  }
  const dir=side=>side<0?tx('Izquierda','Left'):tx('Derecha','Right')
  const a=c.action
  if(a==='end')return [tx('Circuito completo','Circuit complete'),'✓']
  if(a==='rest')return [tx('Descanso','Rest'),tx('Recuperá energía','Regain energy')]
  if(a==='d'){
    const exit=c.rebound?.exit
    const move=exit?dir(exit):tx('Atrás o al costado','Back or sideways')
    const input=exit?k(exit<0?4:5):k(6)+' / '+k(4)+' / '+k(5)
    return [tx('Esquivá','Slip'),move+(cam?'':'　'+input)]
  }
  const guard=cam?tx('Puños arriba','Fists up'):tx('Guardia','Guard')+'　'+k(7)
  if(a==='g'||a==='c')return [a==='g'?tx('Cerrá la guardia','Cover up'):tx('Al centro','To centre'),guard]
  const side=a==='l'?-1:1,motion=a==='b'?tx('Paso atrás','Step back'):dir(side)
  return [motion,guard+(cam?'':' + '+k(a==='b'?6:side<0?4:5))]
}

export function circuitHUD(f,lang,cam,touch,key,notice='',pad=null){
  const b=f.bag,c=b.circuit,en=!!lang,l=en?1:0,tx=(a,b)=>en?b:a
  const [cue,action]=task(c,en,cam,touch,key,pad)
  const rounds=c.kind==='rounds'
  put('bagHits',c.kind==='feet'?c.steps:c.success)
  put('bagCombo','×'+b.chain)
  put('bagScore',b.score)
  put('timer',rounds?clock(Math.ceil((c.resting?c.breakTime:c.clock)/60)):clock(Math.floor(b.elapsed/60)))
  put('clubClock',(rounds?c.resting?tx('Pausa','Rest'):tx('Asalto','Round'):tx('Serie','Set'))+' '+(c.level+1)+'/3')
  const assist=pad&&!pad.stick&&!c.simple&&c.goal?.technique
  put('clubEvent',names[c.kind][l]+(assist?tx(' · Asistido',' · Assisted'):''))
  put('clubTask',cue)
  put('clubAction',action)
  put('clubAim',rounds?tx('Energía','Energy'):c.kind==='feet'?tx('Marcas','Marks'):tx('Aciertos','Correct'))
  put('clubCount',rounds?tx('Aciertos','Correct'):c.kind==='feet'?tx('Pasos','Steps'):tx('Golpes','Hits'))
  const totalMarks=c.totalMarks
  const ratio=rounds?c.energy/100:c.kind==='feet'?c.steps/totalMarks:c.success/Math.max(1,c.attempts)
  put('bagPower',rounds?Math.round(c.energy)+'%':c.kind==='feet'?c.steps+'/'+totalMarks:pct(c.success,c.attempts))
  const meter=el('bagMeter')
  meter.classList.toggle('low',rounds&&c.energy<28)
  meter.style.transform='scaleX('+ratio+')'
  const g=c.goal,r=c.rebound
  const cueNode=el('bagCue')
  cueNode.dataset.zone=g?.high?'high':g?'low':'move'
  const progress=r?(b.frame-r.start)/r.span:c.resting?0:g&&c.due>0?(b.frame-c.lastPunch)/c.beat:
    !g?c.hold/(c.action==='g'?13:18):0
  el('clubBeat').style.transform='scaleX('+Math.min(1,Math.max(0,progress))+')'
  let hint=c.infoEnd>b.frame?notes[c.info]?.[l]:''
  if(!hint){
    if(c.resting)hint=notes.breathe[l]
    else if(r)hint=tx('Mantené la salida','Stay clear')
    else if(c.kind==='pads')hint=tx('Beto · Mirá mi manopla','Beto · Watch the mitt')
    else if(c.kind==='feet')hint=tx('Sostené la guardia','Hold your guard')
    else if(rounds&&c.energy<30)hint=tx('Hacé una pausa','Pace yourself')
    else if(g&&c.due>0)hint=tx('Pegá al llenar la barra','Hit when the bar fills')
    else if(!b.started)hint=descriptions[c.kind][l]
  }
  put('bagFeedback',notice?'':hint||'')
  const call=el('call')
  if(call.textContent!==notice){
    if(!notice)call.replaceChildren()
    else{
      const cue=document.createElement('span')
      cue.textContent=notice
      call.replaceChildren(cue)
    }
  }
  const hints=el('hotkeys')
  const source=pad?pad.stick?'stick':'buttons':'keys'
  if(hints&&!cam&&!touch&&hints.dataset.input!==source){
    hints.dataset.input=source
    const k=i=>'<kbd>'+(pad?pad.key(i):key(i))+'</kbd>'
    hints.innerHTML=(c.kind==='feet'?'':k(0)+k(1)+' '+tx('Arriba','High')+'　'+k(2)+k(3)+' '+tx('Abajo','Low')+'　')+
      k(4)+k(6)+k(5)+' '+tx('Mover','Move')+'　'+k(7)+' '+tx('Guardia','Guard')+(pad?'　Start ':'　 ESC ')+tx('Pausa','Pause')
  }
}
