import fs from 'node:fs'

// Golf.html es la entrega autónoma original. Ante una exportación distinta,
// fallar antes de publicar una versión que inicie la cámara en la portada.
function patch(html,from,to){
  if(!html.includes(from)||html.indexOf(from)!==html.lastIndexOf(from))throw Error('Revisá la integración de Golf en '+from.slice(0,60))
  return html.replace(from,()=>to)
}

function integrate(html,menu){
  html=patch(html,'</head>',`<link rel="icon" href="data:,">
<style>
#library{position:fixed;z-index:9;left:max(12px,2.2vw,env(safe-area-inset-left));top:max(12px,2.2vw,env(safe-area-inset-top));padding:.62em 1em;border:1px solid #ffffff52;border-radius:2em;color:white;background:#071610c9;text-decoration:none;font:600 clamp(13px,1.05vw,19px) system-ui}
#library:is(:focus-visible,:hover){outline:2px solid #f2c416}
body:has(#topL:not(.hidden)) #library{top:calc(2.2vw + clamp(107px,11vw,228px))}
body:has(#loading) #library{visibility:hidden}
body #title{text-align:center;padding:56px 5vw 22px;overflow:auto;justify-content:safe center;text-shadow:0 2px 7px #000}
body #title>*{flex-shrink:0}
body #title .hint{max-width:52em;line-height:1.5;opacity:.94}
body #title .row{flex-wrap:wrap;justify-content:center;gap:.85em}
body #title .btn:disabled{opacity:.75}
body #gl,#golfPad{touch-action:none;user-select:none}
#golfPad,.touchHelp{display:none}
@media(max-width:680px),(pointer:coarse){
  body #keys,body #gest,.keyboardHelp{display:none!important}
  .touchHelp{display:block}
  body #bottom{bottom:calc(62px + env(safe-area-inset-bottom))}
  #golfPad{position:absolute;bottom:calc(10px + env(safe-area-inset-bottom));width:100%;justify-content:center;gap:5px}
  #topL:not(.hidden)~#golfPad{display:flex}
  #golfPad button{pointer-events:auto;font:600 14px system-ui;min-width:44px;height:44px;padding:0 8px;color:white;background:#071610d9;border:1px solid #ffffff70;border-radius:12px}
  #golfPad button:active{color:#071610;background:var(--acc)}
  body #cam,body #lower{bottom:calc(68px + 6em + env(safe-area-inset-bottom))}
}
@media(max-width:680px){
  body #title h1{font-size:clamp(36px,12vw,58px)}
  body #title .row{flex-direction:column}
  body #hud{font-size:clamp(11px,2.8vw,14px)}
  body:has(#topL:not(.hidden)) #library{top:calc(2.2vw + 107px);font-size:11px}
  body #camLbl{top:calc(2.2vw + 108px);left:65%;white-space:nowrap;font-size:10px;letter-spacing:.04em}
  body #title{gap:.9em}
  body #meter{width:48vw}
  body #cam{width:32vw}
  body #lower{max-width:60vw}
}
@media(max-height:500px){
  body #title{font-size:13px;gap:.65em;padding:12px 8vw}
  body #title h1{font-size:2.8em}
  body #title .row{flex-direction:row}
  body #title .btn{padding:.6em .95em}
  body #hud{font-size:11px}
  body:has(#topL:not(.hidden)) #library{top:calc(2.2vw + 85px);font-size:11px}
  body #cam{width:16vw;bottom:8px}
  body #lower{max-width:21vw;bottom:8px}
}
</style></head>`)
  html=patch(html,'<body>',`<body><a id="library" href="${menu}">← Biblioteca</a><script>
const library=document.getElementById('library')
if(new URLSearchParams(location.search).has('test')) library.hidden=true
library.addEventListener('keydown',e=>e.stopPropagation())
</script>`)
  // El panel usa los controles del juego, incluido el ajuste continuo al mantener la flecha.
  html=patch(html,'<div id="banner" class="panel">',`<div id="golfPad" role="group" aria-label="Controles de golf">
    <button data-aim="1" aria-label="Apuntar a la izquierda">←</button>
    <button data-aim="-1" aria-label="Apuntar a la derecha">→</button>
    <button data-club="-1" aria-label="Palo anterior">Palo ↑</button>
    <button data-club="1" aria-label="Palo siguiente">Palo ↓</button>
    <button data-view>Cámara</button>
  </div><div id="banner" class="panel">`)
  html=patch(html,'function iE(){bn.onSwing=',`function iE(){
 const pad=document.getElementById("golfPad");
 Yt.domElement.addEventListener("contextmenu",event=>event.preventDefault());
 Yt.domElement.addEventListener("pointercancel",()=>{
  if(bn.charging){bn.charging=false;it.setMeter(0,"TOCÁ Y MANTENÉ")}
 });
 pad.onkeydown=ev=>ev.stopPropagation();
 pad.onpointerdown=ev=>{
  const dir=Number(ev.target.dataset.aim);
  if(!ev.isPrimary||!dir||A.state!=="address"||bn.charging||A.swing.anim)return;
  ev.target.setPointerCapture(ev.pointerId);
  ym(dir*.009);A.aimKey=dir
 };
 pad.onlostpointercapture=ev=>{if(ev.target.dataset.aim)A.aimKey=0};
 pad.onclick=ev=>{
  const data=ev.target.dataset;
  if(data.view!==undefined)Uv();
  else if(A.state==="address"&&!bn.charging&&!A.swing.anim){
   if(data.club)_m(Number(data.club));
   if(data.aim&&ev.detail===0)ym(Number(data.aim)*.009)
  }
  ev.target.blur()
 };
 bn.onSwing=`)
  html=patch(html,'A.hudOn=!A.hudOn,','A.hudOn=!A.hudOn,document.getElementById("library").hidden=!A.hudOn,')
  html=patch(html,'"MANTEN\\xC9 ESPACIO"','(matchMedia("(max-width:680px),(pointer:coarse)").matches?"TOCÁ Y MANTENÉ":"MANTENÉ ESPACIO")')
  html=patch(html,'A.camPromise=sE();let e=async t=>{ti.init(),ti.resume();',`A.camPromise=null;
const keyboard=document.getElementById("bKey"),webcam=document.getElementById("bCam");
s.addEventListener("keydown",e=>{
 if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){
  e.preventDefault();(e.target===keyboard?webcam:keyboard).focus()
 }
});
let e=async t=>{
 if(keyboard.disabled)return;
 keyboard.disabled=webcam.disabled=true;
 ti.init();ti.resume();
 if(t){webcam.textContent="Iniciando cámara…";A.camPromise=sE()}
`)
  html=patch(html,'document.getElementById("bCam").focus()',`keyboard.focus()`)
  html=patch(html,'<p>Golf de cuerpo entero con la webcam. Parate a 2,5\\u20133 m de la c\\xE1mara, de frente, que se vean de la cabeza a los pies. Tu golfista copia tu swing: junt\\xE1 las manos abajo y quedate quieto hasta ver \\xAB\\xA1LISTO!\\xBB, y hac\\xE9 el swing. La velocidad de las manos en el impacto define la potencia.</p>',`<p><strong>3 hoyos · Par 11</strong></p>
    <p class="keyboardHelp">Con ← → apuntás y con ↑ ↓ cambiás de palo. Mantené Espacio, Enter o el clic y soltá para golpear. Cambiá de vista con C.</p>
    <p class="touchHelp">Apuntá con las flechas y elegí un palo. Mantené el dedo sobre la cancha para cargar potencia y soltá para golpear.</p>
    <p>Con cámara, parate de frente a unos 2,5 a 3 metros, de cuerpo entero. Juntá las manos abajo y esperá a ver «¡LISTO!». Cuanto más rápido hagas el swing, más fuerte será el golpe.</p>`)
  html=patch(html,'<div class="hint">Gestos: ambas manos arriba = cambiar c\\xE1mara \\xB7 una mano arriba = cambiar palo \\xB7 brazo extendido al costado = apuntar \\xB7 los men\\xFAs se eligen se\\xF1alando con la mano</div>',
    '<div class="hint">Con cámara, extendé un brazo al costado para apuntar. Levantá una mano para cambiar de palo o las dos para cambiar de vista.</div>')
  html=patch(html,'Teclado / control remoto','Jugar sin cámara')
  // Una negativa al permiso debe llevar al teclado sin volver a solicitarlo.
  html=patch(html,'console.warn("pose failed, falling back to motion detection",e),at=null',`
 const stream=at?.video?.srcObject;
 stream?.getTracks().forEach(track=>track.stop());at=null;
 if(!stream){
  document.getElementById("cam").style.display="none";
  it.banner("Sin cámara","Mantené y soltá sobre la cancha",4000);return false
 }
 console.warn("Detección de movimiento alternativa",e)`)
  html=patch(html,'function oE(){A.title=!0',`window.addEventListener("pagehide",()=>{
 for(const detector of [at,zt])detector?.video?.srcObject?.getTracks().forEach(track=>track.stop())
});
function oE(){A.title=!0`)
  return html
}

export function buildGolf(portable){
  const original=fs.readFileSync('Golf.html','utf8')
  const files=new Map()
  // La versión web usa los mismos recursos de Pose que la autónoma. El
  // navegador solo los pide si se elige la cámara y se autoriza el video.
  const web=original.replace(/<script type="text\/plain" id="mp_(\w+)">([\w+/=]+)<\/script>/g,(_,id,encoded)=>{
    const file=id.replace(/_([a-z0-9]+)$/,'.$1')
    files.set(file,Buffer.from(encoded,'base64'))
    return ''
  })
  const expected=['pose.js','pose_landmark_lite.tflite','pose_web.binarypb','pose_solution_packed_assets.data',
    'pose_solution_packed_assets_loader.js','pose_solution_simd_wasm_bin.js','pose_solution_simd_wasm_bin.wasm']
  if(files.size!==expected.length||!expected.every(name=>files.get(name)?.length))throw Error('Recursos de Golf incompletos')
  const start=web.indexOf('function Sv(s){if(kd[s])')
  const end=web.indexOf('function Vw(s)',start)
  if(start<0||end<0)throw Error('Cambió el cargador de Golf')
  const local=web.slice(0,start)+'function Sv(s){return new URL("golf/"+s,document.baseURI).href}function wv(){return true}'+web.slice(end)
  const site=integrate(local,'index.html').replace(/[ \t]+$/gm,'').replace(/^ +\t+/gm,s=>s.replaceAll('\t','  '))
  fs.mkdirSync('docs/golf',{recursive:true})
  for(const [file,bytes] of files)fs.writeFileSync('docs/golf/'+file,bytes)
  fs.writeFileSync('docs/Golf.html',site)
  if(portable)fs.writeFileSync('Golf-Offline.html',integrate(original,'Jugar.html'))
  console.log('Golf.html',Math.round(Buffer.byteLength(site)/1024),'KiB web')
}
