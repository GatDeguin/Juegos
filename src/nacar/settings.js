const get=id=>document.getElementById(id)
const qualities={eco:'Eco',medium:'Medio',high:'Alto',ultra:'Ultra'}
export const modes={calm:'Tranquila',classic:'Clásica',current:'Contracorriente'}
const equipment={gold:'Ámbar',aqua:'Turquesa',ember:'Coral',pearl:'Nácar'}
const defaults={music:.55,sea:.78,fx:.86,players:1,route:'classic',accent:'gold',sensitivity:100}
const store='nacar.settings.v1'
const names=['Buzo 1','Buzo 2','Buzo 3','Buzo 4']
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const valid=(obj,id,fallback)=>Object.hasOwn(obj,id)?id:fallback

export function readSettings(){
  const settings={...defaults,names:[...names],quality:matchMedia('(pointer:coarse)').matches?'medium':'high',
    stable:matchMedia('(prefers-reduced-motion: reduce)').matches}
  try{
    const saved=JSON.parse(localStorage.getItem(store))||{}
    for(const key of ['music','sea','fx'])if(Number.isFinite(saved[key]))settings[key]=clamp(saved[key],0,1)
    if(!(settings.sea>0||settings.fx>0)){settings.sea=defaults.sea;settings.fx=defaults.fx}
    settings.players=clamp(Math.round(Number(saved.players)||1),1,4)
    settings.sensitivity=clamp(Math.round(Number(saved.sensitivity)||100),60,150)
    settings.route=valid(modes,saved.route,'classic')
    settings.quality=valid(qualities,localStorage.getItem('nacar.quality')||saved.quality,settings.quality)
    settings.accent=valid(equipment,saved.accent,'gold')
    settings.immersive=saved.immersive===true
    if(typeof saved.stable==='boolean')settings.stable=saved.stable
    if(Array.isArray(saved.names))settings.names=names.map((d,i)=>String(saved.names[i]||d).slice(0,15))
  }catch{}
  return settings
}
function save(settings){
  try{
    localStorage.setItem(store,JSON.stringify(settings))
    localStorage.setItem('nacar.quality',settings.quality)
  }catch{}
}

const select=(id,text,opts)=>'<label>'+text+'<select id="'+id+'">'+
  Object.entries(opts).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label>'
const slider=(id,title,lo=0,hi=100)=>'<label class="vol">'+title+'<output id="'+id+'Value" for="'+id+'"></output>'+
  '<input type="range" id="'+id+'" min="'+lo+'" max="'+hi+'"></label>'

export function settingsView({prefs,sound,panel,apply,close,isMuted,enable,inDive}){
  let playing=false
  function silence(){
    if(playing)sound.preview(false)
    playing=false
  }
  function done(){silence();apply();close()}
  panel('settings','Ajustes',
    '<div class="tabs"><button data-tab="mix">Sonido</button><button data-tab="party">Partida</button><button data-tab="look">Imagen</button></div>'+
    '<div class="setting" id="mix">'+slider('music','Música')+slider('sea','Arrecife y respiración')+slider('fx','Efectos y avisos')+
      '<div class="options"><button id="listen" class="outline"></button><button id="resetMix" class="text">Restablecer</button></div></div>'+
    '<div class="setting" id="party" hidden><fieldset '+(inDive?'disabled':'')+'>'+
      select('players','Jugadores',{1:'Una persona',2:'2 por turnos',3:'3 por turnos',4:'4 por turnos'})+
      '<div class="names" id="names"></div>'+select('route','Ruta',modes)+'</fieldset>'+
      '<small id="rule"></small>'+slider('sensitivity','Sensibilidad de la webcam',60,150)+'</div>'+
    '<div class="setting" id="look" hidden>'+select('quality','Calidad',qualities)+
      select('accent','Guantes',equipment)+
      '<label>Cámara estable<input id="stable" type="checkbox"></label>'+
      '<label>Vista inmersiva<input id="immersive" type="checkbox"></label>'+
      '<small id="profile"></small></div>',
    [['Listo',done]],done)
  const tabs=[...document.querySelectorAll('[data-tab]')]
  const listen=get('listen')
  function listenLabel(){
    listen.ariaPressed=String(playing)
    listen.textContent=playing?'Detener':isMuted()?'Activar y probar':'Probar mezcla'
  }
  for(const button of tabs)button.onclick=()=>{
    silence();listenLabel()
    for(const other of tabs){
      other.ariaPressed=String(other===button)
      get(other.dataset.tab).hidden=other!==button
    }
  }
  tabs[0].click()
  function levels(key){
    const input=get(key),mult=key==='sensitivity'?1:100
    input.value=Math.round(prefs[key]*mult)
    get(key+'Value').value=input.value+' %'
    input.oninput=()=>{
      prefs[key]=Number(input.value)/mult
      get(key+'Value').value=input.value+' %'
      if(key!=='sensitivity')sound.balance(key,prefs[key])
      save(prefs)
    }
    input.onchange=()=>{if(playing&&key==='fx')sound.play('test')}
  }
  const tracks=['music','sea','fx']
  for(const key of [...tracks,'sensitivity'])levels(key)
  listen.onclick=()=>{
    if(playing)silence()
    else{
      enable()
      if(!isMuted()){playing=true;sound.preview(true)}
    }
    listenLabel()
  }
  get('resetMix').onclick=()=>{
    for(const key of tracks){prefs[key]=defaults[key];levels(key);sound.balance(key,prefs[key])}
    save(prefs)
    if(playing)sound.play('test')
  }
  function refreshNames(){
    const fields=get('names')
    fields.replaceChildren()
    for(let i=0;i<prefs.players;i++){
      const label=document.createElement('label'),input=document.createElement('input')
      label.textContent='Jugador '+(i+1)
      input.type='text';input.maxLength=15;input.placeholder=names[i];input.autocomplete='off'
      input.value=prefs.names[i]
      input.oninput=()=>{prefs.names[i]=input.value.trim()||names[i];save(prefs)}
      label.append(input);fields.append(label)
    }
  }
  function labels(){
    get('rule').textContent=inDive?'Para cambiar la ruta o los turnos, volvé al menú.':
      ({calm:'Más margen para juntar perlas y menos medusas.',classic:'Juntá nueve perlas y sumá puntos por cada acierto seguido.',
      current:'Ruta invertida, más velocidad y menos margen para apuntar.'})[prefs.route]+
      (prefs.players>1?' Cada persona elige cómo jugar al empezar su turno.':'')
    get('profile').textContent=({eco:'Menor resolución, con prioridad a la fluidez.',medium:'Sombras y reflejos más livianos para pantallas chicas.',
      high:'Agua, sombras suaves y reflejos en alta definición.',ultra:'Más resolución y suavizado para equipos con GPU dedicada.'})[prefs.quality]+
      ' La cámara estable quita el balanceo al nadar.'
  }
  refreshNames();labels()
  for(const key of ['players','route','quality','accent']){
    get(key).value=prefs[key]
    get(key).onchange=()=>{
      prefs[key]=key==='players'?Number(get(key).value):get(key).value
      if(key==='players')refreshNames()
      labels();save(prefs)
    }
  }
  for(const key of ['stable','immersive']){
    get(key).checked=!!prefs[key]
    get(key).onchange=()=>{prefs[key]=get(key).checked;save(prefs);apply()}
  }
  tabs[0].focus({preventScroll:true})
  return silence
}
