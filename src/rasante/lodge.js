import {pilots} from './turns.mjs'
import {goals,ribbons} from './precision.mjs'
import {clock,routes} from './flight.mjs'
import {presets,lineName,whole} from './lines.mjs'
import {palette,rule} from './league.mjs'
export const flag='<i class="flag"></i>'
export function meters(d){
 if(!Number.isFinite(d))return '—'
 if(d>0&&d<.01)return '< 0,01 m'
 // A rounded reading must never cross the threshold displayed to the player.
 const value=d<.6?Math.min(d,.59):d<2?Math.min(d,1.99):d
 return value.toFixed(d<3?2:1).replace('.',',')+' m'
}
export const diffText=value=>Math.abs(value)<.005?'0,00 s':(value<0?'−':'+')+Math.abs(value).toFixed(2).replace('.',',')+' s'
export const timeText=value=>Number.isFinite(value)?clock(value):'—'
export const ghostName=k=>({time:'Mejor tiempo',chain:'Mejor racha',guest:'Invitado'})[k]
export const legend='Postura local, sin micrófono. Menú apaga la cámara.'
export const drills={
 turn:'Elegí un lado antes de la columna y nivelá las alas.',
 dive:'Picá un instante al llegar al espejo. Soltá para no tocar.',
 flare:'Soltá la picada al ver el hielo plano. Volvé a planear.',
 leave:'Cruzá la meta y abrí la vela. Girá y frená en el aire.'
}
export const progress=v=>`<div class="lineAwards">${['Arco','Exterior','Doble'].map(k=>`<span class="${(k==='Doble'?v.both:v[k]?.badge)?'earned':''}">◆ ${k}</span>`).join('')}</div>`
export function lodge({btn,brand,opts,mark}){
 const controls=(mobile=false)=>`<div class="controlPair">${btn('keys','Teclado',mobile?'secondary':'primary','key')}${btn('touch','Táctil',mobile?'primary':'secondary')}</div>
  ${btn('camera','Webcam opcional','secondary','cam')}<small class="locality">${legend}</small>`
 const heading=(name,title)=>`<div class="tag">${flag} ${name}</div><h2>${title}</h2>`
 const lineTable=v=>`<div class="records">${['Arco','Exterior'].map(k=>`<div><b>${k}</b><span>${timeText(v[k]?.time)}</span><span>${whole(v[k]?.distance||0)} m</span></div>`).join('')}</div>`
 const back=()=>btn('home','Menú','plain')
 return {
  home({id,best,opponent,category,night,mode,duel,pilot,book,goal,persistent,level}){
   const mobile=matchMedia('(pointer:coarse)').matches
   return `${brand()}${opts()}<div class="cover"><div class="tag">${flag} PATAGONIA <i></i> ARGENTINA</div>
   <h1>RASANTE</h1><div class="under">VUELO DE PRECISIÓN</div>
   <div class="choices"><div class="routes">${['ice','valley'].map(k=>`<button aria-pressed="${k===id}" data-do="${k}">${routes[k].name}<small>${k==='valley'?'4 km · Desde la cima':'Práctica · 15 s'}</small></button>`).join('')}</div>
   <div class="homeGoal">${goal.text}</div>
   ${controls(mobile)}
   <div class="homeActions">${btn('duel','Duelo en casa','homeDuel') }${btn('explore','Más desafíos','homeExplore')}</div>
   <div class="footButtons">${btn('pilots','<i style="background:'+pilots[pilot].color+'"></i> Traje','plain suitPick')}${btn('settings',presets[level]+' · Ajustes','plain')}${btn('help','Cómo volar','plain')}</div>
   </div></div>
   ${Number.isFinite(best.time)?`<div class="pb"><span>MEJOR TIEMPO</span><b>${clock(best.time)}</b><span>MEJOR RACHA</span><b>${whole(best.distance)} m</b>${opponent?btn('ghost',duel?'Fantasma · '+ghostName(category):'Fantasma apagado','duel'):''}${progress(book)}</div>`:''}
   <div class="stages">${btn('mode',mode==='pov'?'POV':'3.ª persona')}<i></i>${btn('moon',night?'Luna llena':'Atardecer')}<i></i>${persistent?'SIN CUENTA':'MARCAS SOLO EN ESTA SESIÓN'}</div>
   ${persistent?'':'<p class="noSave">El navegador no guarda marcas al cerrar.</p>'}`
  },
  launch({id,goal,body,assist,touch,level,match,mode}){
   const title=body?'Nivelá los hombros'+(assist?'':' y abrí los brazos'):touch?'Tocá para volar':'Espacio o tocá para '+(id==='valley'?'saltar':'volar')
   const steer=body?'Hombro abajo para girar · '+(assist?'↑ para picar':'Recogé los codos para picar'):touch?'Arrastrá a los lados y hacia arriba para picar':'← → Giro · ↑ Picada · C Cámara · P Pausa'
   return `<div class="launch">${mark}<div><b>${title}</b><small>${steer}</small>
    <span class="mission">${goal.text}</span></div></div>`
  },
  exchange(match,id){
   const p=match.pilot
   return `<div class="sheet lounge"><div class="tag">${flag} ${match.kind==='coop'?'EQUIPO':'DUELO EN CASA'} · TURNO ${match.index+1} / ${match.pilots.length}</div>
    <h2 style="color:${p.color}">${p.name}</h2><div class="standings">${match.board()}</div>
    <p class="target">${match.index&&match.kind!=='coop'?'Superá · ':''}${match.target}</p>
    <p>${routes[id].name} · ${match.kind==='coop'?'Sumen las mejores rachas de cada piloto para llegar a '+match.goal+' m.':rule}</p>
    ${match.objective?'<p>Primero cuenta la insignia '+match.objective+'. A igual insignia, deciden los puntos.</p>':''}
    ${controls(matchMedia('(pointer:coarse)').matches)}
    ${match.index?'':btn('family','Configurar 2 a 4 pilotos','plain')}${btn('home','Salir del duelo','plain')}</div>`
  },
  family(seats,kind,objective){
   return `<div class="sheet lounge">${heading('2 a 4 pilotos · Ojo de Hielo','En casa')}
    <p>Elegí un alias y tocá el traje para cambiar de color. Cada puesto guarda sus marcas en este equipo.</p>
    <div class="familyRows">${seats.map(({name,dye},i)=>`<div><input maxlength="10" data-seat="${i}" aria-label="Nombre del piloto ${i+1}" value="${name}"><button data-do="dye${i}" style="color:${palette[dye].color}">◆ ${palette[dye].name}</button></div>`).join('')}</div>
    <div class="footButtons">${seats.length>2?btn('removeSeat','− Piloto','plain'):''}${seats.length<4?btn('addSeat','+ Piloto','plain'):''}</div>
    <div class="settings">${btn('kind',kind==='coop'?'Cooperativo':'Copa por puntos')}${kind==='coop'?'':btn('goal','Meta · '+(objective||'Racha'))}</div>
    <p class="hint">${kind==='coop'?'Sumen '+seats.length*80+' m de racha entre todos.':objective?'Ambos compiten por la misma insignia. Después deciden los puntos y el tiempo.':rule}</p>
    ${btn('startFamily','Primer turno','primary')}${back()}</div>`
  },
  explore(v,guest,id,medals,extra=''){
   return `<div class="sheet lounge">${heading('Patagonia · Fitz Roy','Desafíos')}
   <p>Descenso ficticio inspirado en el Fitz Roy. Practicá una maniobra o uní los tres sectores.</p>
   ${btn('cup','Copa patagónica','primary')}
   <h3>Dos líneas · Ojo de Hielo</h3>${progress(v)}${lineTable(v)}
   <div class="linesMenu">${btn('trainArco','Arco <small>80 m seguidos y un paso bajo 60 cm sobre hielo</small>','secondary')}
   ${btn('trainExterior','Exterior <small>Dos balizas, sumá 30 m a 0,60–2 m de la ladera y volvé</small>','secondary')}</div>
   <h3>Escuela de vuelo</h3>
   <div class="settings">${Object.keys(drills).map(k=>btn('train'+k,routes[k].name)).join('')}</div>
   ${btn('examples','Ver tres intentos · giro y picada','secondary')}
   <h3>En casa</h3>${btn('family','Copa local y cooperativo','secondary')}
   <div class="settings">${btn('rivals','Fantasmas · '+routes[id].name)}${btn('lab','Experimentos')}</div>
   ${extra}${back()}</div>`
  },
  result({f,id,web,match,recap,pass,lines,opponent,category,goal,persistent,extra=''}){
   const special=!!f.trial,landing=id==='landing'
   const v=recap.book,loss=lines.failures.at(-1),feedback=recap.feedback
   const heading=match?match.title():feedback.title
   const restart=match?btn('advance',match.first?'Turno de '+match.next.name:'Revancha','primary'):btn('restart','Reintentar','primary','play')
   const rival=recap.delta==null?'':' · '+diffText(recap.delta)
   const focus=landing?'Aproximación':loss?'Ver choque · 2 s':f.id==='lake'&&f.splash?'Ver el toque · 2 s':lines.rescue&&feedback.tick===lines.rescue?'Ver salvada · 2 s':lines.bestExit&&feedback.tick===lines.bestExit?'Ver corte · 2 s':'Ver paso · 2 s'
   const ghost=landing?'Distancia al blanco · tiempo fuera del valle':f.exhausted?'Sin marca':opponent?'Fantasma · '+ghostName(category)+rival:recap.saved?'Nuevo fantasma · mejor tiempo':'Un vuelo limpio guarda tu fantasma'
   return `${brand()}<section class="result report">
    <div class="tag">${flag} ${match?routes[id].name:goal.text}</div>
    <h2>${heading}</h2><p class="reason">${feedback.hint}</p>
    ${landing?'<div class="target">'+(f.rescued?'Probá una apertura anterior.':'Apertura · '+clock(f.opened.t))+'</div>':`<div class="summary"><div>RACHA<b>${whole(pass.best)} m</b></div><div>PASO MÍN.<b>${meters(f.best)}</b></div><div>TIEMPO<b>${clock(recap.time)}</b></div></div>`}
    ${special&&!match?'':match?`<div class="standings">${match.board()}</div><p class="cheer">${match.celebration()}</p>`:
      `<div class="medal">${ribbons(recap.medal.best)}<span>${recap.medal.best>recap.medal.before?'Nuevo nivel · ':''}${goals[recap.medal.best]}</span></div>
      ${['ice','valley'].includes(id)?progress(v):''}`}
    <p class="outcome">${ghost}${recap.personal?' · '+recap.personal:''}</p><p class="detail">${f.trial?.name||f.arc||routes[id].name} · ${Math.round(f.fastest*3.6)} km/h · ${f.crashes} ${f.crashes===1?'choque':'choques'} · +${f.penalty} s</p>
    ${persistent?'':'<p>Marcas solo en esta sesión.</p>'}${extra}
    <div class="resultActions">${restart}${btn('moment',focus,'secondary')}</div>
    <div class="resultLinks">${!special&&!match&&!recap.stage&&['ice','valley'].includes(id)?btn('otherSide','Cambiar de lado')+btn('duel','Pasá el turno'):''}
    ${!match&&!landing&&f.done&&!f.penalty?btn('export','Exportar rival'):''}${!match&&!special&&f.crashes>=2?btn('practice','Practicar el tramo'):''}</div>
    <div class="resultLinks media">${btn('replay','Mejor paso')}${btn('fullReplay','Vuelo completo')}${btn('orbitPhoto','Órbita y foto')}${f.t>=12?btn('create','Clip 12 s'):''}</div>
    <div class="footButtons">${back()}${!match?btn('explore','Desafíos','plain'):''}${web?btn('stopCamera','Apagar webcam','plain'):''}</div></section>`
  }
 }
}
