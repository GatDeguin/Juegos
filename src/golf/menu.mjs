// Menú de partida, editor de avatares, tarjeta de puntajes y carteles de turno.
import {OPTIONS,COLORS,COLOR_LABEL,DEFAULT_LOOK,PRESETS,cleanLook} from './guardado.mjs'
import {MAX_PLAYERS,NAME_LENGTH,cleanNames} from './partida.mjs'
import sierra from './vistas/sierra.jpg'
import costa from './vistas/costa.jpg'
import bosque from './vistas/bosque.jpg'
import desierto from './vistas/desierto.jpg'

const VIEW={sierra,costa,bosque,desierto}
const CSS=`
/* Marcador de torneo. El panel inferior respeta el área del golpe. */
#hud{--gpInk:#081c18ef;--gpGold:#ffdb8a;--gpFog:#c6dfd7;font-size:clamp(13px,min(1.3vw,2.38vh),26px);font-variant-numeric:tabular-nums}
#hud .panel:not(#score){background:linear-gradient(115deg,#10372fe8,var(--gpInk));border-radius:.3em;border:1px solid #def5dc33;box-shadow:0 .28em .9em #011b141f}
#hud #topL,#hud #bottom{gap:0;align-items:stretch}
#hud #holeBox,#hud #club{background:linear-gradient(124deg,#115245f5,#093c35f5);border-right:2px solid var(--gpGold);border-radius:.3em 0 0 .3em}
#hud #holeBox .n{font:700 2.4em/1 Georgia,serif;color:#fff9e7}
#hud #holeBox .l,#hud #club .s,#hud #meter .lbl,#hud #infoBox .k{font-size:.7em;color:var(--gpFog);font-weight:600;letter-spacing:.11em;opacity:1}
#hud #holeBox .l,#hud #club .s:first-child,#hud #mVal{color:var(--gpGold)}
#hud #infoBox,#hud #meter{border-radius:0 .3em .3em 0;border-left:0;align-content:center}
#hud #infoBox{gap:.14em 1.45em;padding:.65em .92em}
#hud #infoBox .v{text-align:right}
#hud #infoBox #hDist{color:var(--gpGold)}
#hud #windArrow{width:2em;height:2em;border-radius:50%;outline:1px solid #fff6c559;padding:.17em;background:#03120d7d}
#hud #windArrow path{fill:var(--gpGold)}
#hud #total{border-bottom:2px solid var(--gpGold);padding:.36em 1em}
#hud #bottom{bottom:max(3vw,4.9vh);max-width:96vw}
#hud #club{display:grid;grid-template-columns:auto auto;align-items:baseline;text-align:left;gap:.04em .7em;padding:.5em 1em}
#hud #club .s:first-child{grid-column:1/-1}
#hud #club .n{font-size:1.1em}
#hud #club #cDist{font-size:.84em;white-space:nowrap}
#hud #meter{width:clamp(16em,30vw,32em);padding:.55em .94em}
#hud #bar{height:.55em;background:#c2e0cb35;border-radius:.11em}
#hud #bar:after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(10% - 1px),#fff6 10%);pointer-events:none}
#hud #fill{background:linear-gradient(90deg,#54dcb0 0%,#d2e974 60%,#ffd678 78%,#fd8267 100%);border-radius:.11em}
#hud #tick{width:.16em;background:#fffce7}
#hud #keys{bottom:max(.52vw,.75vh);font-size:clamp(10px,min(1vw,1.72vh),16px);background:#081914c9;color:#f1f7ef}
#hud #lower{border-left:3px solid var(--gpGold);max-width:23vw}
@media(max-width:910px),(max-height:465px){
 #hud #keys{display:none!important}
 #hud #bottom{bottom:2vh}
 #hud #lower{bottom:calc(4.9em + 2vh);max-width:54vw}
 #hud #club{padding:.44em .55em}
 #hud #meter{width:min(50vw,21em)}
 #hud #infoBox{gap:.08em .68em;padding:.38em .62em}
 #hud #topR{gap:.28em}
}
@media(max-height:465px){#hud{font-size:clamp(10px,2.65vh,12px)}}
@media(max-width:520px){#hud{font-size:11px}#hud #wind{padding:.36em .52em}#hud #infoBox #gpWho{max-width:6em;text-overflow:ellipsis;overflow:hidden}#hud #lower{max-width:85vw}}

body #title{gap:clamp(8px,1.6vh,20px);padding:clamp(12px,2.4vh,30px) max(14px,4vw);justify-content:space-between;overflow:hidden;background:linear-gradient(180deg,#04100aa8,#04100a38 28%,#04100a66 62%,#04100ad9)}
body #title h1{font-size:clamp(34px,min(5.4vw,9vh),92px);line-height:1}
#gpSub{font-size:clamp(13px,1.15vw,20px);font-weight:700;margin-top:-.5em!important}
body #title>#gpSetup{flex:0 1 auto;min-height:0;overflow:auto;width:min(100%,1180px);display:grid;grid-template-columns:1.15fr 1fr;gap:clamp(10px,1.4vw,24px);font-size:clamp(13px,1.02vw,19px);text-align:left;scrollbar-width:thin;scrollbar-color:#ffffff60 transparent;padding:3px}
#gpSetup h2{font-size:1em;margin:0 0 .6em;font-weight:700}
.gpCard,.gpBox{background:linear-gradient(180deg,#12201ad4,#08110dcc);border:1px solid #ffffff26;border-radius:.7em;backdrop-filter:blur(9px)}
.gpBox{padding:.9em 1em}
#gpCourses{display:grid;grid-template-columns:1fr 1fr;gap:.65em}
.gpCard{position:relative;overflow:hidden;padding:0;color:#fff;font:inherit;text-align:left;cursor:pointer;aspect-ratio:16/8.6;isolation:isolate;transition:border-color .2s}
.gpCard img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;transition:transform .7s}
.gpCard:hover img{transform:scale(1.05)}
.gpCard::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(0deg,#030a07e0,#030a0733 62%,transparent)}
.gpCard span{position:absolute;left:.85em;right:.85em;bottom:.65em;display:block}
.gpCard b{display:block;font-size:1.28em;line-height:1.1}
.gpCard small{display:block;font-size:.8em;line-height:1.3;opacity:.92;margin-top:.15em}
.gpCard[aria-checked=true]{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)}
.gpCard[aria-checked=true]::before{content:"Elegida";position:absolute;right:.6em;top:.6em;background:var(--acc);color:#111;font-weight:800;font-size:.72em;padding:.15em .6em;border-radius:1em;text-shadow:none}
.gpPlayer{display:grid;grid-template-columns:2.5em 1fr auto 2.2em;gap:.5em;align-items:center;margin-bottom:.45em}
.gpPlayer svg{width:2.5em;height:2.5em;display:block;border-radius:50%;background:#ffffff1c}
.gpPlayer input{width:100%;min-width:0;font:inherit;font-weight:650;color:#fff;background:#00000059;border:1px solid #ffffff38;border-radius:.45em;padding:.5em .65em}
.gpB{font:inherit;font-weight:650;color:#fff;background:#ffffff1f;border:1px solid #ffffff38;border-radius:.45em;padding:.5em .8em;cursor:pointer;min-height:2.3em}
.gpB:hover{background:#ffffff36}
.gpB[aria-checked=true],.gpB[aria-selected=true]{background:var(--acc);border-color:var(--acc);color:#111;text-shadow:none}
.gpB:focus-visible,.gpCard:focus-visible,.gpPlayer input:focus-visible,.gpSw:focus-visible,#gpEdit input:focus-visible,#gpHelp summary:focus-visible{outline:3px solid #fff;outline-offset:1px}
.gpX{padding:0;width:2.2em}
.gpLine{display:flex;flex-wrap:wrap;gap:.4em;align-items:center}
#gpMode{margin-top:.75em}#gpMode p,#gpQ p{font-size:.84em;text-align:left;margin:.4em 0 0}
.gpFog{margin-top:.85em}
.gpFog .gpLine{gap:.34em}
.gpFog p{font-size:.9em;margin:.45em 0 0;line-height:1.35}
#gpSetup .gpFog p{text-align:left}
.gpFog b{display:block;margin-bottom:.5em}
#score .gpFog{margin:1em auto 1.35em;text-align:center}
#score .gpFog .gpLine{justify-content:center;margin:.45em 0}
#score .gpFog .gpB{font-size:1em;min-height:36px}
#score:has(.gpFog){max-height:94dvh;overflow:auto}
#gpQ{margin-top:.85em;padding-top:.75em;border-top:1px solid #ffffff24}
#gpHelp{width:min(100%,60em);font-size:clamp(12px,.95vw,17px)}
#gpHelp summary{cursor:pointer;font-weight:700;padding:.2em}
#gpHelp[open]{background:#08110de6;border-radius:.7em;padding:.5em 1.1em .9em;max-height:34vh;overflow:auto}
#gpHelp p,#gpHelp .hint{margin:.5em auto 0!important;font-size:1em!important;opacity:.95!important}
#gpEdit{position:absolute;right:max(14px,3vw);top:3vh;bottom:3vh;width:min(40vw,540px);display:flex;flex-direction:column;gap:.8em;font-size:clamp(13px,1vw,18px);text-align:left}
#gpEdit header{display:grid;grid-template-columns:1fr auto;gap:.6em;align-items:end}
#gpEdit label{display:block;font-weight:700}
#gpEdit header input{display:block;width:100%;margin-top:.3em;font:inherit;font-size:1.25em;font-weight:750;color:#fff;background:#00000059;border:1px solid #ffffff38;border-radius:.4em;padding:.35em .6em}
#gpOpts{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:.95em;padding:3px;scrollbar-width:thin;scrollbar-color:#ffffff60 transparent}
#gpOpts fieldset{border:0;padding:0;margin:0;min-width:0}
#gpOpts legend{font-weight:700;padding:0;margin-bottom:.4em}
#gpOpts input[type=range]{width:100%;accent-color:var(--acc);height:1.8em}
.gpSw{width:2.3em;height:2.3em;border-radius:50%;border:2px solid #ffffff66;cursor:pointer;padding:0}
.gpSw[aria-checked=true]{border-color:#fff;box-shadow:0 0 0 3px var(--acc)}
#gpDrag{position:absolute;inset:0;right:calc(min(40vw,540px) + 5vw);cursor:grab;touch-action:none}
#gpDrag:active{cursor:grabbing}
#gpDrag span{position:absolute;bottom:3vh;left:0;right:0;font-size:clamp(12px,1vw,17px)}
#title.gpEditing{background:linear-gradient(90deg,transparent 45%,#04100a99)!important}
#title.gpEditing>:not(#gpEdit):not(#gpDrag){display:none!important}
body #banner{top:21%}
body.gpEnd #banner,body.gpEnd #hud>:not(#score):not(#gpBars),body.gpEnd #gpBars{visibility:hidden}
#gpBars{pointer-events:auto;width:2.6em;height:2.6em;font:700 1em system-ui;color:#fff;cursor:pointer;padding:0}
#score .gpTop td{color:var(--acc);font-weight:900}
#score .gpName{text-align:left;max-width:11em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
body #score{max-width:96vw;overflow:auto;box-sizing:border-box}
body #score :is(td,th){padding:.55em clamp(.26em,1vw,.88em);white-space:nowrap}
@media(max-width:700px){body #score table{font-size:clamp(11px,2.5vw,15px)}body #score :is(td,th){padding:.5em .2em}body #score .gpName{max-width:16vw}}
#score .gpRow{display:flex;justify-content:center;flex-wrap:wrap;gap:.8em;margin-top:1.1em}
#score .gpSmall{text-align:center;margin:0}
#score .gpMap{display:flex;align-items:center;gap:1em;margin:0 auto;max-width:24em;text-align:left}
#score .gpMap canvas{width:clamp(72px,13vw,124px);height:auto;flex-shrink:0;border:1px solid #efe8be7a;border-radius:.24em}
#score .gpMap p{white-space:normal;margin:.3em 0;line-height:1.35}
@media(max-width:820px){
 body #title{padding:12px 14px calc(12px + env(safe-area-inset-bottom))}
 body #title>#gpSetup{grid-template-columns:1fr;font-size:14px;gap:10px;flex:1 1 auto;align-content:start}
 body #title .row{gap:8px;width:100%}body #title .row .btn{width:100%;padding:.75em}
 #gpEdit{left:0;right:0;top:auto;bottom:0;width:auto;height:54vh;border-radius:1em 1em 0 0;padding-bottom:calc(12px + env(safe-area-inset-bottom));font-size:14px}
 #gpDrag{right:0;bottom:54vh}#gpDrag span{bottom:8px}
 #title.gpEditing{background:none!important}
 body #score{min-width:94vw;padding:1em .6em}
}
@media(max-height:500px){
 body #title>#gpSetup{grid-template-columns:1.1fr 1fr;font-size:12px}.gpCard small,#gpSub{display:none}
 body #title h1{font-size:26px}body #title .row{width:auto}body #title .row .btn{width:auto}
 #gpEdit{left:auto;right:8px;top:8px;bottom:8px;height:auto;width:52vw;border-radius:.7em;font-size:12px}#gpDrag{right:54vw;bottom:0}
}
@media(prefers-reduced-motion:reduce){.gpCard,.gpCard img{transition:none}}
`
const make=(tag,props={},...kids)=>{
 const e=document.createElement(tag)
 for(const [k,v] of Object.entries(props)){if(k==='on')for(const [t,f] of Object.entries(v))e.addEventListener(t,f);else if(k in e)e[k]=v;else e.setAttribute(k,v)}
 e.append(...kids.flat().filter(x=>x!==null&&x!==undefined));return e
}
const face=look=>{ // retrato chico con los colores elegidos
 const hat={gorra:'<path d="M9 15a11 9 0 0 1 22 0h5v2H9z"/>',visera:'<path d="M9 14h22l5 3H9z"/>',piluso:'<path d="M10 14a10 8 0 0 1 20 0l4 4H6z"/>',boina:'<path d="M7 13q2-8 14-8 13 0 12 7-2 3-13 3T7 13z"/>',no:''}[look.gorra]
 const hair=look.pelo==='pelado'?'':`<path fill="${look.colorPelo}" d="${look.pelo==='largo'||look.pelo==='cola'?'M8 30V16a12 11 0 0 1 24 0v14h-4V17H12v13z':look.pelo==='rulos'?'M7 20a13 13 0 1 1 26 0l-4-4H11z':'M10 18a10 10 0 0 1 20 0l-2-3H12z'}"/>`
 return `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="${look.color1}" d="M4 42q2-12 16-12t16 12z"/><rect x="16.5" y="24" width="7" height="8" fill="${look.piel}"/><ellipse cx="20" cy="18.5" rx="8.6" ry="10" fill="${look.piel}"/>${hair}<g fill="${look.colorGorra}">${hat}</g></svg>`
}
let css
export const styles=()=>{if(!css)document.head.append(css=make('style',{textContent:CSS}))}

const TABS={
 cuerpo:['Cuerpo',['torso','contextura','piel','guante']],
 cabeza:['Cabeza',['cara','ojos','pelo','colorPelo','barba','gorra','colorGorra','lentes']],
 ropa:['Ropa',['color1','color2','estampa','manga','cuello','pantalon','colorPantalon','colorZapato','toalla']]
}
// Grupos de opciones: las flechas mueven y eligen, como en un control nativo.
const arrows=(box,list,go)=>box.addEventListener('keydown',e=>{
 const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return
 const l=list(),i=l.indexOf(document.activeElement);if(i<0)return;e.preventDefault();e.stopPropagation();go((i+d+l.length)%l.length)
})
const choice=(label,options,value,set)=>{
 const b=options.map(([v,t],i)=>make('button',{type:'button',className:'gpB',role:'radio','aria-checked':v===value,tabIndex:v===value?0:-1,textContent:t,on:{click:()=>set(options[i][0])}}))
 const g=make('div',{className:'gpLine',role:'radiogroup','aria-label':label},b);arrows(g,()=>b,i=>set(options[i][0]));return g
}
const focusIn=box=>box.querySelector('[role=radio][tabindex="0"]')?.focus()

// La selección se aplica al render actual. No recarga la cancha ni la ronda.
function fogControl(plus){
 const options=[['auto','Auto'],['off','Sin niebla'],['original','Original']]
 const hints={auto:'Bruma suave al amanecer y en la costa.',off:'Vista despejada en todas las canchas.',original:'Conserva la intensidad original de cada cancha.'}
 const box=make('div',{className:'gpFog'})
 function draw(){
  const mode=plus.saved.fog
  box.replaceChildren(make('b',{textContent:'Niebla'}),choice('Niebla',options,mode,v=>{
   plus.saved.fog=v;plus.save();draw();focusIn(box)
  }),make('p',{textContent:hints[mode]}))
 }
 draw()
 return box
}

export function openMenu({plus,root}){
 styles()
 const s=plus.saved,setup={players:s.players.map(p=>({name:p.name,look:{...p.look}})),mode:s.mode,course:plus.st.course.id}
 const row=root.querySelector('.row'),h1=root.querySelector('h1'),sub=root.querySelector('p'),texts=[...root.querySelectorAll('p,.hint')].filter(x=>x!==sub)
 sub.id='gpSub'
 const store=()=>{Object.assign(s,{players:setup.players,mode:setup.mode,course:setup.course});plus.save()}
 const tidy=()=>cleanNames(setup.players.map(x=>x.name)).forEach((n,k)=>setup.players[k].name=n)

 const cards=plus.courses.map(c=>make('button',{type:'button',className:'gpCard',role:'radio',on:{click:()=>pick(c.id)}},make('img',{src:VIEW[c.id],alt:'',draggable:false}),make('span',{},make('b',{textContent:c.name}),make('small',{textContent:c.when+'. '+c.tagline}))))
 const pick=(id,focus)=>{
  setup.course=id;const i=plus.courses.findIndex(x=>x.id===id),c=plus.courses[i]
  cards.forEach((b,k)=>{b.setAttribute('aria-checked',k===i);b.tabIndex=k===i?0:-1});if(focus)cards[i].focus()
  sub.textContent=c.name+' · '+c.holes.length+' hoyos · Par '+c.holes.reduce((n,h)=>n+h.par,0);store()
 }
 const grid=make('div',{id:'gpCourses',role:'radiogroup','aria-label':'Cancha'},cards);arrows(grid,()=>cards,i=>pick(plus.courses[i].id,true))

 const list=make('div'),add=make('button',{type:'button',className:'gpB',textContent:'Sumar jugador',on:{click:()=>{
  const i=setup.players.length,used=setup.players.map(p=>p.name);let n=i+1;while(used.includes('Jugador '+n))n++
  setup.players.push({name:'Jugador '+n,look:{...PRESETS[i%PRESETS.length]}});draw();store();list.querySelectorAll('input')[i].select()
 }}})
 const mode=make('div',{id:'gpMode'}),quality=make('div',{id:'gpQ'})
 const draw=()=>{
  list.replaceChildren(...setup.players.map((p,i)=>make('div',{className:'gpPlayer'},
   make('div',{innerHTML:face(p.look)}),
   make('input',{value:p.name,maxLength:NAME_LENGTH,'aria-label':'Nombre del jugador '+(i+1),autocomplete:'off',spellcheck:false,on:{input:e=>{p.name=e.target.value},change:e=>{tidy();e.target.value=p.name;store()}}}),
   make('button',{type:'button',className:'gpB',textContent:'Vestir','aria-label':'Vestir a '+p.name,on:{click:()=>edit(i)}}),
   setup.players.length>1?make('button',{type:'button',className:'gpB gpX',textContent:'×','aria-label':'Quitar a '+p.name,on:{click:()=>{setup.players.splice(i,1);draw();store();add.focus()}}}):null)))
  add.hidden=setup.players.length>=MAX_PLAYERS
  mode.replaceChildren(...(setup.players.length<2?[]:[choice('Cómo se gana',[['golpes','Por golpes'],['hoyos','Por hoyos']],setup.mode,v=>{setup.mode=v;draw();store();focusIn(mode)}),
   make('p',{textContent:setup.mode==='hoyos'?'Gana quien se lleva más hoyos.':'Gana quien termina con menos golpes.'})]))
 }
 const q=plus.st.quality
 quality.append(make('h2',{textContent:'Calidad de imagen'}),choice('Calidad de imagen',[['high','Alta'],['med','Media'],['low','Baja']],q,v=>{
  if(v===q)return;s.quality=v;store();const u=new URL(location.href);if(u.searchParams.has('q')){u.searchParams.delete('q');location.replace(u.href)}else location.reload()
 }),make('p',{textContent:'Si el juego va lento, bajala. El cambio recarga la página.'}))
 const help=make('details',{id:'gpHelp'},make('summary',{textContent:'Cómo se juega'}),make('p',{textContent:'De a varios, se turnan en el mismo equipo. Primero salen todos y después juega quien está más lejos del hoyo.'}),texts)
 root.replaceChildren(h1,sub,make('div',{id:'gpSetup'},make('section',{className:'gpBox'},make('h2',{textContent:'Cancha'}),grid),make('section',{className:'gpBox'},make('h2',{textContent:'Jugadores'}),list,add,mode,quality,fogControl(plus))),help,row)
 draw();pick(setup.course)

 // Editor: el avatar se ve parado en la cancha, con la luz real.
 const edit=i=>{
  plus.preparePlayers(setup.players);const p=setup.players[i],view=plus.edit={i,yaw:-.35,zoom:0,spin:true};let tab='cuerpo',timer
  const apply=()=>{clearTimeout(timer);timer=setTimeout(()=>plus.avatars[i].setLook(p.look),30)}
  const name=make('input',{value:p.name,maxLength:NAME_LENGTH,autocomplete:'off',spellcheck:false,on:{input:e=>{p.name=e.target.value}}})
  const opts=make('div',{id:'gpOpts'}),ids=Object.keys(TABS),tabs=ids.map(id=>make('button',{type:'button',className:'gpB',role:'tab',textContent:TABS[id][0],on:{click:()=>{tab=id;fill();opts.scrollTop=0}}}))
  const done=()=>{clearTimeout(timer);plus.avatars[i].setLook(p.look);plus.edit=null;panel.remove();drag.remove();root.classList.remove('gpEditing');tidy();draw();store();list.children[i].querySelector('.gpB').focus()}
  const fill=k0=>{
   tabs.forEach((b,k)=>{const on=ids[k]===tab;b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});view.zoom=tab==='cabeza'?1:0
   opts.replaceChildren(...TABS[tab][1].map(k=>{
    const L=p.look,set=v=>{L[k]=v;apply();const y=opts.scrollTop;fill(k);opts.scrollTop=y};let body
    if(OPTIONS[k])body=choice(OPTIONS[k].label,OPTIONS[k].values,L[k],set)
    else if(COLORS[k]){
     const b=COLORS[k].map((c,n)=>make('button',{type:'button',className:'gpSw',role:'radio','aria-checked':c===L[k],tabIndex:c===L[k]?0:-1,'aria-label':COLOR_LABEL[k]+', tono '+(n+1),style:'background:'+c,on:{click:()=>set(c)}}))
     if(!b.some(x=>x.tabIndex===0))b[0].tabIndex=0
     body=make('div',{className:'gpLine',role:'radiogroup','aria-label':COLOR_LABEL[k]},b);arrows(body,()=>b,n=>set(COLORS[k][n]))
    }else{
     const [t,max,step]=k==='cara'?['Rasgos',9,1]:['Contextura',2.2,.1],r=make('input',{type:'range',min:0,max,step,on:{input:e=>{L[k]=Number(e.target.value);apply()}}});r.value=L[k]
     return make('fieldset',{},make('label',{},t,r))
    }
    const f=make('fieldset',{},make('legend',{textContent:OPTIONS[k]?.label||'Color: '+COLOR_LABEL[k].toLowerCase()}),body);f.dataset.k=k;return f
   }))
   if(k0){const f=opts.querySelector(`[data-k=${k0}]`);f&&focusIn(f)}
  }
  const random=()=>{
   const any=a=>a[Math.floor(Math.random()*a.length)],L={};for(const [k,o] of Object.entries(OPTIONS))L[k]=any(o.values)[0];for(const [k,c] of Object.entries(COLORS))L[k]=any(c)
   if(Math.random()<.65)L.barba='no';if(Math.random()<.6)L.lentes='no';L.contextura=+(Math.random()*2.2).toFixed(1);L.cara=Math.floor(Math.random()*10);p.look=cleanLook(L,DEFAULT_LOOK);apply();fill()
  }
  const strip=make('div',{className:'gpLine',role:'tablist','aria-label':'Qué cambiar'},tabs);arrows(strip,()=>tabs,n=>{tabs[n].click();tabs[n].focus()})
  const panel=make('div',{id:'gpEdit',className:'gpBox',role:'dialog','aria-label':'Aspecto del jugador',on:{keydown:e=>{if(e.key==='Escape')done()}}},
   make('header',{},make('label',{},'Nombre',name),make('button',{type:'button',className:'gpB',textContent:'Al azar',on:{click:random}})),strip,opts,make('button',{type:'button',className:'btn',id:'gpDone',textContent:'Listo',on:{click:done}}))
  const drag=make('div',{id:'gpDrag'},make('span',{textContent:'Arrastrá para girar'}))
  drag.onpointerdown=e=>{drag.setPointerCapture(e.pointerId);view.spin=false};drag.onpointermove=e=>{if(drag.hasPointerCapture(e.pointerId))view.yaw+=e.movementX*.011}
  root.append(drag,panel);root.classList.add('gpEditing');fill();tabs[0].focus()
 }
 root.addEventListener('keydown',e=>e.stopPropagation())
 return ()=>{tidy();return setup}
}

const par=n=>n===0?'E':n>0?'+'+n:String(n)
const names=l=>l.length<2?l[0]:l.slice(0,-1).join(', ')+' y '+l.at(-1)
export function scoreCard(match,end,again,api){
 styles()
 const box=api.hud.el('score'),champs=match.champions(),holes=match.mode==='hoyos',rank=match.ranking()
 const cell=(t,c='')=>make('td',{textContent:t,className:c})
 const title=!end?'Tarjeta':match.solo?'Ronda terminada':champs.length===1?'Ganó '+champs[0]:'Empataron '+names(champs)
 const rows=rank.map(r=>{
  const p=match.players[r.i]
  return make('tr',{className:end&&!match.solo&&champs.includes(r.name)?'gpTop':''},cell(match.solo?'Golpes':p.name,'gpName'),match.pars.map((par,h)=>{
   const s=p.scores[h],d=cell(s||'–');if(s){const k=s-par;d.style.fontWeight=800;d.style.color=holes&&match.winner(h)===r.i?'var(--acc)':k<0?'#ff8a80':k>0?'#9fd0ff':'#fff'}return d}),
   cell(r.total||'–'),cell(r.total?par(r.toPar):'–'),holes?cell(r.wins):null)
 })
 box.replaceChildren(make('h2',{textContent:title}),make('table',{},make('tr',{},['Hoyo',...match.pars.map((_,h)=>h+1),'Total','Al par',...(holes?['Hoyos']:[])].map((t,i)=>make('th',{textContent:t,className:i?'':'gpName'}))),
  make('tr',{},cell('Par','gpName'),match.pars.map(p=>cell(p)),cell(match.pars.reduce((a,b)=>a+b,0)),cell(''),holes?cell(''):null),rows))
 if(end)box.append(make('div',{className:'gpRow'},make('button',{className:'btn',id:'again',textContent:'Jugar otra vez',on:{click:again}}),make('button',{className:'btn sec',textContent:'Volver al menú',on:{click:()=>location.reload()}})))
 box.style.display='block';document.body.classList.toggle('gpEnd',!!end);if(end)box.querySelector('#again').focus()
}

export function turnSign(match,api){
 styles()
 const info=document.getElementById('infoBox');let v=document.getElementById('gpWho')
 if(!v&&info&&!match.solo){v=make('div',{className:'v',id:'gpWho'});info.prepend(make('div',{className:'k',textContent:'Juega'}),v)}
 if(v){v.textContent=match.player.name;v.style.display=v.previousSibling.style.display=match.solo?'none':''}
 if(match.solo)return
 const b=match.player.ball,d=b&&b.distance
 api.hud.banner('Turno de '+match.player.name,b?'Golpe '+(match.player.strokes+1)+' · a '+(d<10?d.toFixed(1).replace('.',','):Math.round(d))+' m del hoyo':'Sale del tee',2200)
}

// Ajustar la visibilidad o salir de la partida sin cerrar el juego.
export function pauseButton(api,plus){
 const top=document.getElementById('topR');if(!top||document.getElementById('gpBars'))return
 styles();const quiet=e=>e.stopPropagation();api.hud.el('score').addEventListener('keydown',quiet) // Enter elige el botón, no golpea
 top.append(make('button',{id:'gpBars',className:'panel',type:'button','aria-label':'Menú de la partida',textContent:'☰',on:{keydown:quiet,click:e=>{
  e.currentTarget.blur();const box=api.hud.el('score');if(box.style.display==='block')return
  const i=api.A.hole,h=api.holes[i],map=api.scene.getObjectByName('Plano del hoyo '+(i+1))?.material.map.image
  const mini=make('canvas',{width:344,height:412,'aria-hidden':'true'})
  if(map)mini.getContext('2d').drawImage(map,390,34,344,412,0,0,344,412)
  box.replaceChildren(make('h2',{textContent:h.name,style:'text-align:center'}),
   make('div',{className:'gpMap'},map?mini:null,make('div',{},make('strong',{textContent:plus.st.course.name+' · Par '+h.par+' · '+Math.round(h.length)+' m por calle'}),make('p',{textContent:h.tip}))),
   fogControl(plus),make('p',{className:'gpSmall',textContent:'Si volvés al menú, perdés los golpes de esta ronda.'}),
   make('div',{className:'gpRow'},make('button',{className:'btn',textContent:'Seguir jugando',on:{click:()=>{box.style.display='none'}}}),make('button',{className:'btn sec',textContent:'Volver al menú',on:{click:()=>location.reload()}})))
  box.style.display='block';box.querySelector('.btn').focus()
 }}}))
}
