import home from './home.webp'
import finish from './finish.webp'
import map from './map.webp'
import poses from './poses.webp'
import {zones} from './race.mjs'
const ice='#d5ff21'
const mark='<svg viewBox="0 0 100 68" width="92" fill="currentColor"><path d="M0 0h25l23 33L74 0h26L48 66Z"/><path d="M35 0h28L48 19Z"/></svg>'
const ico=(d,w=32,thick=2.2)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+thick+'" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'
const arrow=ico('<path d="M3 12h17m-7-7 7 7-7 7"/>',38)
const camIcon=ico('<rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l6-4v12l-6-4Z"/>',35)
const play=ico('<path fill="currentColor" d="M6 4l13 8-13 8z"/>',26)
const brand='<div class="brand"><span class="lime">'+mark+'</span>DESNIVEL</div>'
const status=(label)=>'<div class="badge"><i class="dot"></i>'+label+'</div>'
const header=(text)=>brand+'<div class="top label">'+text+'</div>'
const controls=['ACELERÁ','FRENÁ','GIRÁ','SALTÁ']
const icons=['M6 11l6-6 6 6M6 19l6-6 6 6','M8 5v14M16 5v14','M4 20V13Q4 8 10 8H20M15 3l5 5-5 5','M2 18q10-24 20 0m-6-1 6 1 1-6'].map(s=>ico('<path d="'+s+'"/>',25,2.8))
 const line='M1215 172L1322 198Q1386 216 1363 248L1320 276L1241 302Q1189 340 1164 332L1084 312L943 378L987 443L820 507Q740 524 781 590L710 651L870 803L923 871L1190 778L1230 796L1460 679L1560 622L1649 584L1726 499'
 const post=(x,y,k,s,left=false)=>`<div class="place ${left?'left':''}" style="left:${x}px;top:${y}px"><i>${k}</i><b>${s}</b></div>`
const btn=(id,label,cls='soft',icon='')=>`<button type="button" id="${id}" class="${cls}"><span>${label}</span>${icon}</button>`
const cta=(id,label,icon=arrow)=>btn(id,label,'cta',icon)
const route=`<div class="route"><svg width="1920" height="1080"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#0a0f14" stroke-width="18" d="${line}"/><path stroke="${ice}" stroke-width="9" d="${line}"/></g></svg>
${post(1215,172,'01','MIRADOR',true)}${post(820,507,'02','TEJADOS')}${post(1230,796,'03','RIBERA')}${post(1726,499,'⚑','META',true)}</div>`
const back=btn('home','← Menú')
const manual=btn('manual','Seguir sin cámara')
const keys='<span>← → Girar</span><span>↑ Acelerar</span><span>↓ Frenar</span><span>Espacio · Saltar</span><span>C · Vista</span><span>Esc · Pausa</span>'
const gestures=['Agachate un poco.','Echá el torso hacia atrás.','Acercá un puño y adelantá el otro.','Da un salto corto.']
const corner=html=>'<div class="corner">'+html+'</div>'
const viewButton=btn('swap','C · Vista')
export const timecode=t=>{
 const ms=Math.floor(t*1000)
 return [Math.floor(ms/60000),Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(ms%1000).padStart(3,'0')
}
function sectors(r,old){
  if(r.practice)return ''
  const durations=([a,b],t)=>[a,b-a,t-b]
  const reference=old?.splits?.length===2?durations(old.splits,old.time):null
  const parts=durations(r.splits,r.t).map((seconds,i)=>{
    const delta=reference?Math.round((seconds-reference[i])*1000)/1000:0
    const change=reference?'<small class="'+(delta>0?'behind':'lime')+'">'+(delta>0?'+':'')+delta.toFixed(3)+' s</small>':''
    return '<div><span>'+zones[i]+'</span><b>'+timecode(seconds)+'</b>'+change+'</div>'
  })
  return '<section aria-label="Tiempos por sector" class="sectors">'+parts.join('')+'</section>'
}
export const screens={
 home:()=>`<img class="art" src="${home}"><div class="wash"></div>
 <a class="brand" href="${libraryPath}"><span class="lime">${mark}</span><span class="label">ARCADE EN CASA</span></a>
 <div class="title"><div class="eyebrow">Downhill urbano</div><div class="word"><span>DESNIVEL</span></div><div class="decal"><span>PRAGA</span></div></div>
 <div class="base homeButtons">${cta('cam','JUGAR CON WEBCAM',camIcon)}${btn('keyboard','JUGAR SIN CÁMARA','tile',arrow)}</div>
 ${corner(btn('sound','Sonido')+btn('full','Pantalla completa'))}`,
 map:({web,record})=>`<img class="art" src="${map}"><div class="wash"></div>${brand}${route}
 <div class="selection"><div class="eyebrow">Contrarreloj</div><h1>PRAGA</h1><div class="metrics"><div><div class="label">Distancia</div><h3>1,28 KM</h3></div><div><div class="label">Desnivel</div><h3>−162 M</h3></div></div>
 <div class="label">Vista inicial</div><div class="choice">${btn('pov','POV')}${btn('chase','3.ª PERSONA')}${btn('practice','PRACTICAR SALTO')}</div>
 <p class="personal">${record?'Tu récord &nbsp; '+timecode(record.time):'Primer intento'}</p></div>
 <div class="base">${cta('start',web?'CALIBRAR WEBCAM':'IR A LA LARGADA')}${btn('local','COPA LOCAL')}${back}</div>
 <div class="keyGuide">${web?'La cámara se procesa en tu equipo.':keys}</div>${corner(btn('stable','Cámara')+btn('quality','Calidad')+btn('rays','Ray tracing'))}`,
 cal:()=>`<img class="art" src="${home}" style="opacity:.14"><div class="wash dark"></div>${header('WEBCAM &nbsp; / &nbsp; 01 — 02')}
 <div class="intro"><div class="eyebrow">Calibración</div><h1>TOMÁ EL <br>MANUBRIO</h1><p>Parate de frente, con los pies a la vista. Separá los puños y mantenelos quietos un segundo.</p><div id="detect" class="ok lime" role="status">Iniciando la cámara…</div>
 <div id="learn" hidden><p>Para ajustar la sensibilidad, elegí un gesto y mantenelo tres segundos.</p><div class="options">${btn('left','1 · Izquierda')}${btn('right','2 · Derecha')}${btn('back','3 · Freno')}</div><small id="learned"></small></div></div>
 <div class="viewFinder"><div class="viewhead">${status('WEBCAM')}<div class="label" id="signal">POSTURA NEUTRA</div></div><div id="mirror"></div><div class="vline"></div></div>
 ${corner(btn('positionMode','Postura'))}
 <div class="base">${cta('continue','CONTINUAR')}${manual}${back}</div>`,
 test:()=>`${header('WEBCAM &nbsp; / &nbsp; 02 — 02')}<div class="moves"><h1>PROBÁ LOS GESTOS</h1><div class="gestures">${gestures.map((s,i)=>'<section><div class="cam" style="--i:'+i+'"><img src="'+poses+'"></div><h3><b>'+icons[i]+'</b>'+controls[i]+'</h3><p>'+s+'</p></section>').join('')}</div>
 <div id="feedback" class="lime"></div></div>
 <div class="base">${cta('go','IR A LA LARGADA')}${btn('method','Giro')}${btn('recal','Recalibrar')}${back}</div>`,
 league:()=>`<img class="art" src="${finish}"><div class="wash dark"></div>${brand}
 <div class="league"><div class="eyebrow">Praga · Por turnos</div><h1>COPA LOCAL</h1>
 <p>Una bajada por persona. Gana el menor tiempo.</p>
 <div class="choice">${[2,3,4].map(n=>btn('party'+n,n+' pilotos')).join('')}</div>
 <div id="racers">${[1,2,3,4].map(n=>'<label><b>0'+n+'</b><input maxlength="16" aria-label="Piloto '+n+'" placeholder="Piloto '+n+'" autocomplete="off"></label>').join('')}</div></div>
 <div class="base">${cta('launch','PREPARAR COPA')}${btn('map','← Volver')}</div>`,
 turn:()=>`<img class="art" src="${home}"><div class="wash"></div>${brand}
 <div class="league"><div class="eyebrow" id="turnLabel"></div><h1 id="who"></h1>
 <p id="turnHint"></p><div class="choice">${btn('pov','POV')}${btn('chase','3.ª persona')}</div></div>
 <div class="base">${cta('raceTurn','CORRER')}${back}</div>`,
 loading:()=>`<img class="art" src="${map}"><div class="wash dark"></div>${brand}
 <div class="pauseBody"><h1>PRAGA</h1><p role="status" id="preparing">Preparando la ciudad…</p><div class="options">${back}</div></div>`,
 ride:({web})=>`<div class="wash trackshade"></div><div class="cluster"><div class="stage"><b id="zone"></b><span id="sector"></span></div>
 <div class="time"><span id="clock"></span><small id="ms"></small></div><div class="progress"><span id="progress"></span></div><div id="delta" class="split" hidden></div></div>
 <div class="speed"><div id="air" class="air" hidden></div><div class="digits"><span id="speed"></span><small>KM/H</small></div>
 <div class="ticks">${'<i></i>'.repeat(16)}</div></div>
 <div id="prompt" class="instruct" hidden></div><div class="count">3</div>
 ${web?'<div class="lens">'+status('WEBCAM')+'<div id="mirror"></div><div class="verb"></div></div>':''}
 ${corner((web?btn('preview','V · Webcam'):'')+viewButton+btn('pause','Ⅱ'))}
 <div id="touch">${[['a','←'],['d','→'],['s','Freno'],['w','Gas'],[' ','Saltar']].map(([k,l])=>'<button data-key="'+k+'">'+l+'</button>').join('')}</div>`,
 pause:({web,message})=>`<div class="wash dark"></div>${brand}<div class="pauseBody"><h1>PAUSA</h1><p role="status" id="pauseText">${message}</p>
 <div class="options">${cta('resume','SEGUIR')}${btn('restart','Reiniciar')}${back}</div>
 <div class="options">${viewButton}${btn('stable','Cámara')}${btn('sound','Sonido')}${btn('quality','Calidad')}${btn('rays','Ray tracing')}${btn('full','Pantalla completa')}</div>
 <div class="options">${btn('cleanView','H · Ocultar datos')}${web?btn('recal','Recalibrar')+btn('method','Giro')+manual:btn('activate','Activar webcam')}</div>
 <p class="tip">${web?'Agachate para acelerar. Echá el torso atrás para frenar. Girá con los puños y saltá para despegar.':'Para pasar el tranvía, acelerá y saltá al ver el aviso. El puente de la izquierda evita el salto.'}</p><div class="options keyList">${keys}</div></div>`,
 error:({message,web})=>`<div class="wash dark"></div>${brand}<div class="pauseBody"><h1>${web?'WEBCAM':'GRÁFICOS'}</h1><p role="alert">${message}</p><div class="options">${web?cta('activate','REINTENTAR')+manual:''}${back}</div></div>`,
 result:({r,old,isRecord})=>`<img class="art" src="${finish}"><div class="wash"></div>${brand}
 <div class="result"><div class="eyebrow">${r.practice?'Práctica · Tranvía':'Praga &nbsp; / &nbsp; Contrarreloj'}</div><h1 class="lime">${r.practice?'TRAMO COMPLETO':isRecord?'NUEVO RÉCORD':'META'}</h1><div class="finish"><b>${timecode(r.t)}</b><em>${old?((r.t>old.time?'+':'')+(r.t-old.time).toFixed(3)+' s'):''}</em></div>
 <div class="metrics"><div><div class="label">Vel. máxima</div><h3>${Math.round(r.max*3.6)} KM/H</h3></div><div><div class="label">Mejor salto</div><h3>${r.best.toFixed(1).replace('.',',')} M</h3></div><div><div class="label">Caídas</div><h3>${r.falls}</h3></div></div>${sectors(r,old)}</div>
 <div id="technique" class="badge"></div>
 <section id="ranking" hidden aria-label="Clasificación"></section>
 <div class="base">${cta('restart',r.practice?'REPETIR':'OTRA BAJADA')}${btn('replay','VER REPETICIÓN','subcta',play)}${back}</div>`,
 replay:()=>`<div class="wash replay"></div><div class="replayHead"><span>${play}</span>REPETICIÓN</div>${corner(btn('sound','Sonido')+viewButton+btn('exit','Resultados'))}
 <div class="export">${btn('photo','Guardar foto')}${btn('clip','Crear clip · 8 s')}${btn('moment','Última caída')}<span role="status" id="saving"></span></div>
 <div class="timeline">${btn('toggle','Ⅱ')}<span id="position"></span><input type="range" aria-label="Repetición" id="scrub" min="0" max="1000" value="0">${btn('rate','0,5×')}</div>`
}
