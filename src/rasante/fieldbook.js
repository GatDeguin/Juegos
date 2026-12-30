import {daily,experiments} from './variants.mjs'
import {clock} from './flight.mjs'
import {target} from './landing.mjs'
export function labMenu(btn,auto,code=daily()){
 const pick=k=>btn('exp-'+k,experiments[k].name+'<small>'+experiments[k].info+'</small>','secondary')
 return `<p>Pruebas locales. Las marcas se guardan aparte del vuelo clásico. Los desafíos de viento usan el mismo trazado para cada piloto.</p>
 <h3>Reto del día · UTC</h3><div class="footButtons"><input id="seedCode" aria-label="Código de ocho cifras" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" value="${code}">
 ${btn('exp-today','Jugar código','plain')}</div>
 <div class="linesMenu">${pick('lives')}${pick('pass')}${pick('landing')}</div>
 ${btn('autoLanding',auto?'Apertura asistida':'Apertura manual','plain')}
 <div class="linesMenu">${pick('lake')}${pick('free')}</div>
 <h3>Clima</h3><div class="linesMenu">${['wind','snow','rain','cloud'].map(pick).join('')}</div>
 <h3>Dos pilotos a la vez</h3>
 ${btn('splitScreen','Pantalla dividida','secondary')}
 <p class="hint">Un teclado, dos vistas y un vuelo de práctica por persona.</p>`
}
export function trialCue(f,auto){
 if(f.id==='landing'){
  if(!f.opened)return auto?'Apertura asistida · podés anticiparla':f.t<.7?'Prepará la apertura':f.t<1.6?'¡Abrí ahora!':'¡Última oportunidad!'
  const dx=target.x-f.x,dz=target.s-f.s
  return (Math.abs(dx)>1?(dx<0?'← ':'→ ')+Math.round(Math.abs(dx))+' m · ':'Alineado · ')+(dz>0?Math.round(dz)+' m al blanco':'Pasaste el blanco')+' · ↓ frena'
 }
 if(f.id==='pass'){
  const s=f.s
  return s<2220?'← Primera garganta':s<2460?'Salí por la derecha →':s<2650?'Mantené la derecha':s<2840?'Nivelá o picá bajo la cornisa':s<3030?'Abrí las alas':s<3190?'← Último paso':'Salí por el centro'
 }
 if(f.id==='lake')return f.splash?'Contacto · guante '+(f.splash.arm==='left'?'izquierdo':'derecho'):f.s<4140?'Al llegar al agua, incliná un ala':'Girá y contragirá · evitá picar'
 if(f.trial.key==='lives'&&f.crashes)return 'Quedan '+Math.max(0,3-f.crashes)+' vidas'
 return ''
}
export function resultFor(f,recap,store){
 const out=recap.feedback
 if(f.id==='landing'){
  if(!f.landing){
   out.title='Rescate'
   out.hint='Pasó la ventana de apertura. Probá cerca de un segundo.'
  }else{
   const {dx,ds,distance,dry}=f.landing
   const key='rasante-landing-1-'+f.trial.version
   const old=Number(store.getItem(key)??Infinity)
   if(dry&&distance<old)store.setItem(key,distance)
   out.title=(distance<=target.radius?'¡En el blanco!':dry?'Fuera del círculo':'Rescate en el lago')
   const meters=v=>Math.abs(v).toFixed(1).replace('.',',')+' m'
   const side=Math.abs(dx)<.05?'Alineado':meters(dx)+' a la '+(dx<0?'izquierda':'derecha')
   const depth=Math.abs(ds)<.05?'A la altura del centro':meters(ds)+' '+(ds<0?'antes':'después')
   out.hint=meters(distance)+' del centro · '+side+' · '+depth+'.'
   if(dry)out.hint+=' Mejor · '+meters(Math.min(old,distance))+'.'
  }
 }else if(f.id==='lake'){
  out.title=f.crashes?'Tocaste con el cuerpo':f.splash?'Guante en el agua':'Sobre el lago'
  out.hint=f.splash?'Último toque · '+(f.splash.arm==='left'?'izquierda':'derecha')+' a '+clock(f.splash.t):'Una inclinación corta acerca el guante al agua.'
  if(f.splash)out.tick=Math.round(120*f.splash.t)
 }else if(f.trial.key==='lives'){
  out.title=f.exhausted?'Se agotaron las vidas':'¡Llegaste al lago!'
  out.hint=f.exhausted?'Intentá otra vez desde la cima.':'Te quedaron '+(3-f.crashes)+' vidas.'
 }else if(f.trial.key==='today'){
  out.title=recap.verdict.earned===f.trial.line?'¡Reto logrado!':'Reto · '+f.trial.line
  out.hint='Código '+f.trial.code+' · '+out.hint
 }else if(f.trial.key==='pass'){
  out.title=f.crashes?'Llegaste con reinicios':'¡Cruzaste el paso!'
  if(!f.crashes)out.hint=f.tunnel?'Atravesaste el túnel.':'Línea alta. Probá por debajo de la cornisa.'
 }else if(!f.crashes){out.title='Vuelo limpio';out.hint=f.trial.name+' · '+clock(f.t)}
}
