import fs from 'node:fs'
import path from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {integrateFoil} from './esgrima.mjs'

// Los originales son exportaciones completas. Si cambia el formato, detener
// el build para evitar una edición sin conexión que aún dependa de una CDN.
function patch(source,from,to){
  if(!source.includes(from)||source.indexOf(from)!==source.lastIndexOf(from))throw Error('Revisá la integración en '+from.slice(0,80))
  return source.replace(from,()=>to)
}
function write(file,html){
  fs.writeFileSync(file,html.replace(/[ \t]+$/gm,'').replace(/^ +\t+/gm,s=>s.replaceAll('\t','  ')))
  if(file.startsWith('docs/'))console.log(file,Math.round(Buffer.byteLength(html)/1024),'KiB web')
}

const icon='<link rel="icon" href="data:,">'
function fonts(modules,offline){
  function face(pkg,name){
    const dir=path.join(modules,pkg),file=name+'.woff2'
    const data=fs.readFileSync(path.join(dir,'files',file))
    if(offline)return 'data:font/woff2;base64,'+data.toString('base64')
    fs.writeFileSync('docs/'+file,data)
    const license=fs.readFileSync(path.join(dir,'LICENSE'),'utf8')
    fs.writeFileSync('docs/licencias/'+path.basename(pkg)+'.txt',license.replace(/[ \t]+$/gm,'').trimEnd()+'\n')
    return file
  }
  return `@font-face{font-family:Rye;font-display:swap;src:url(${face('@fontsource/rye','rye-latin-400-normal')})}
@font-face{font-family:Archivo;font-display:swap;font-weight:100 900;font-stretch:62% 125%;src:url(${face('@fontsource-variable/archivo','archivo-latin-standard-normal')})}`
}

const feriaStyle=`
#menu{overflow:auto;justify-content:safe flex-end;align-items:center}
#menu header,#cards{flex-shrink:0}
#menu header{align-items:center}
#menu header p{flex:1 1 23ch}
#cards .card{box-sizing:border-box;cursor:pointer}
#cards .card:focus-visible,#fsb:focus-visible,#camb:focus-visible,#hmenu:focus-visible{outline:3px solid var(--gold);outline-offset:3px}
#menu:not(.on),#hud:not(.on),#result:not(.on){visibility:hidden}
#stage{touch-action:none}
#menu.on~#pip:not(.on)~#cursor,#result.on~#pip:not(.on)~#cursor{display:none}
#menu.on~#pip.on{top:2vh;bottom:auto;width:min(17vw,22vh)}
#menu.on~#pip.on~#cursor{display:block}
#hud #hmenu{cursor:pointer}
@media(orientation:portrait),(max-height:520px){#menu.on~#pip.on{visibility:hidden}}
@media(orientation:landscape){
 #menu header,#cards{max-width:min(1500px,154vh)}
 #menu h1{font-size:clamp(30px,min(4vw,7vh),78px)}
 #menu .hb button{padding:10px 14px}
 #cards{grid-template-columns:repeat(4,minmax(0,1fr))}
 #cards .card b{font-size:clamp(15px,min(1.7vw,3.1vh),32px)}
 #cards .card small{font-size:clamp(11px,min(1vw,1.8vh),17px)}
}
@media(max-height:520px) and (orientation:landscape){
 #menu header p,#cards .card small{display:none}
 #cards .card b{font-size:clamp(12px,2vw,17px)}
 #menu .hb button{font-size:12px;padding:8px 10px}
}
@media(orientation:portrait){
 #menu{justify-content:safe center;padding:18px 4vw;gap:18px}
 #menu header{align-items:center;justify-content:center;text-align:center;gap:12px}
 #menu header p{flex-basis:100%;max-width:48ch}
 #menu h1{font-size:clamp(26px,8vw,60px)}
 #menu .hb{justify-content:center}
 #menu .hb button{padding:11px 13px;font-size:13px}
 #cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 #cards .card{aspect-ratio:1.45;padding:10px}
 #cards .card b{font-size:clamp(15px,4.1vw,26px)}
 #cards .card small{display:none}
 .plate{border-radius:10px;padding:7px}
 #hmenu{padding:8px;font-size:13px}
 #htitle{font-size:16px}
 #hhelp{font-size:11px}
 #hud .score{gap:7px}
 #hud .score b{font-size:21px}
 #hud .score span{font-size:10px}
 #flash{font-size:7vw}
}`

// El detector se carga al aceptar video. En la edición portátil los mismos
// archivos comprimidos se leen desde el HTML, también bajo file://.
async function loadFeriaVision(){
  const embedded=document.getElementById('feria-assets')
  const pack=embedded&&JSON.parse(embedded.textContent)
  const asset=async(file,type)=>{
    if(!pack)return new URL(file,document.baseURI).href
    const bytes=Uint8Array.from(atob(pack[file]),ch=>ch.charCodeAt(0))
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type}))
  }
  const [tasks,wasmLoaderPath,wasmBinaryPath,modelAssetPath]=await Promise.all([
    asset('vision/tasks.js','text/javascript'),asset('vision/wasm/vision_wasm_internal.js','text/javascript'),
    asset('vision/wasm/vision_wasm_internal.wasm','application/wasm'),asset('models/hand.task','application/octet-stream')
  ])
  await import(tasks)
  return {vision:window.vision,wasm:{wasmLoaderPath,wasmBinaryPath},modelAssetPath}
}

function feria(source,modules,pack){
  let assets=''
  if(pack){
    const files={'vision/tasks.js':gzipSync(fs.readFileSync('docs/vision/tasks.js')).toString('base64')}
    for(const f of ['vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm','models/hand.task'])files[f]=pack[f]
    assets='<script type="application/json" id="feria-assets">'+JSON.stringify(files)+'</script>'
  }
  const start=source.indexOf('<link rel="preconnect"'),end=source.indexOf('<style>',start)
  if(start<0||end<0)throw Error('Revisá las fuentes de Feria')
  let html=source.slice(0,start)+icon+'<style>'+fonts(modules,!!pack)+'</style>'+assets+source.slice(end)
  // Keep the duck lanes periodic, including the shorter water trough.
  // All shots share a cork mesh resource. Arc and tumble depend on flight time.
  const duck=(a,b)=>{html=patch(html,a,b)}
  // Conservar el contraste de los blancos y hornear un patrón por tablón.
  duck('new YE(new G.Vector2(g,C),.5,.32,1.4)',`new YE(new G.Vector2(g,C),.31,.215,1.85)`)
  duck('Cg(y,{power:3,scale:.55})',`Cg(y,{power:2.15,scale:.55})`)
  duck('y?["#ffffff","#c9c5bb"]',`y?["#f5ecdb","#acaca7"]`)
  duck('color:16764698,roughness:.32,clearcoat:.8,clearcoatRoughness:.2,sheen:.3',`color:16760336,roughness:.49,clearcoat:.36,clearcoatRoughness:.34,sheen:.19`)
  duck('p:[6,.7,0,1.4],seed:9',`p:[17,.63,0,1.4],seed:9`)
  duck('g[h].repeat.set(3,.25)',`g[h].repeat.set(1,.82)`)
  duck('float wearN=fbm(uv*vec2(N*2.,4.)*3.',`vec2 rubbed=uv+vec2(off*.41,hs(vec2(pi,13.))*.77);
  float wearN=fbm(rubbed*vec2(N*2.,4.)*3.`)
  duck('float chip=fbm(uv*vec2(N*5.,9.)*2.',`float chip=fbm(rubbed*vec2(N*5.,9.)*2.`)
  duck('wearN*.55+chip*.45',`wearN*.55+chip*.45+(off-.52)*.095`)
  duck('B.arc(A*.8,I*.2,I*.09,0,7)','B.arc(A*.78,I*.115,I*.051,0,7)')
  duck('B.arc(A*.8,I*.2,I*.14,0,7)','B.arc(A*.78,I*.115,I*.105,0,7)')
  duck('x:-EB+(h+.5)*2*EB/tB.n','x:-(EB-.3)+(h+.5)*2*(EB-.3)/tB.n')
  duck('vI.position.set(.19,-.2,-.42)','vI.position.set(.231,-.238,-.42)')
  duck('vI.position.set(.19,-.2+gQ*.012,-.42+gQ*.05)','vI.position.set(.231,-.238+gQ*.016,-.42+gQ*.05)')
  duck('function rF(){if(JQ<=0)return;', 'let corkStock;function rF(){if(JQ<=0)return;')
  duck('g=new G.Mesh(new G.CylinderGeometry(.008,.006,.016,10),new G.MeshStandardMaterial({map:q.T.cork.map,roughness:.9}))',
       'g=(corkStock??=new G.Mesh(new G.CylinderGeometry(.008,.006,.016,10),new G.MeshStandardMaterial({map:q.T.cork.map,roughness:.9}))).clone()')
  duck('i.m.position.lerpVectors(i.from,i.to,E),i.m.rotation.x+=B*30','i.m.position.lerpVectors(i.from,i.to,E),i.m.position.y+=4.905*i.dur*i.dur*E*(1-E),i.m.rotation.x+=B*30')
  duck('I.av=-22,gI.clank(g,1.2)','I.av=-14-13*qI((B.point.y-I.pivot.position.y)/.24,0,1),gI.clank(g,1.2)')
  html=patch(html,'<script>window.__THUMBS=',`<style>${feriaStyle}</style><script>${loadFeriaVision.toString()}
window.__THUMBS=`)
  html=patch(html,'let g="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21",C=await import(g+"/vision_bundle.mjs"),Q=await C.FilesetResolver.forVisionTasks(g+"/wasm"),i=E=>({baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task"',
    'const {vision:C,wasm:Q,modelAssetPath}=await loadFeriaVision(),i=E=>({baseOptions:{modelAssetPath')
  html=patch(html,'async function tG(B){',`function stopFeriaVideo(){
 kQ?.srcObject?.getTracks().forEach(t=>t.stop());
 if(kQ)kQ.srcObject=null;
 GD?.close();GD=null;O.handReady=false;O.source="mouse";O.present=false;
 eI("pip").classList.remove("on");eI("camb").textContent="Activar cámara"
}
window.addEventListener("pagehide",stopFeriaVideo);
async function tG(B){`)
  html=patch(html,'uE(),eI("camb").disabled=!0,await tG(A=>eI("camb").textContent=A)||(eI("camb").disabled=!1)',`
 uE();
 if(GD){stopFeriaVideo();return}
 const button=eI("camb");
 button.disabled=true;
 if(await tG(msg=>button.textContent=msg))button.textContent="Desactivar cámara";
 button.disabled=false`)
  html=patch(html,'for(let g of I){if(!g.offsetParent','for(let g of I){if(getComputedStyle(g).visibility==="hidden")continue;if(!g.offsetParent')
  html=patch(html,'catch(I){return console.warn(I),A("Sin','catch(I){stopFeriaVideo();return console.warn(I),A("Sin')
  html=patch(html,'Ocho casetas, una mano. Activa la cámara y juega desde el sofá: apunta con la palma, cierra la mano para agarrar y mantén el cursor sobre una caseta para entrar. Sin cámara, usa el ratón.',
    'Elegí una caseta con el mouse o tocá la pantalla. Con cámara, apuntá con la palma, mantenela sobre una caseta para entrar y cerrá la mano para agarrar.')
  return html
}

function esgrima(source,offline){
  let html=patch(source,'</head>',icon+'</head>')
  // La cámara pertenece al asalto. También se puede cancelar durante la
  // autorización o mientras se cargan los modelos.
  html=patch(html,'i.srcObject=t,i.muted=!0','if(this.cancelled){t.getTracks().forEach(track=>track.stop());return}i.srcObject=t,i.muted=!0')
  html=patch(html,'function Em(){vn.calibrate()',`function releaseDetector(input){
 if(!input)return;
 input.cancelled=true;
 input.video?.srcObject?.getTracks().forEach(track=>track.stop());
 for(const key of ["hl","pl"]){input[key]?.close();input[key]=null}
}
let fallbackTimer;
function stopFencingCamera(){
 clearTimeout(fallbackTimer);
 const current=vn;vn=null;g3=0;Gr=Ri;
 se("pip").classList.remove("on");
 se("calib").classList.remove("on");
 releaseDetector(current)
}
function useMouse(){stopFencingCamera();De.mode="mouse";_a()}
window.addEventListener("pagehide",stopFencingCamera);
function Em(){vn?.ready&&vn.calibrate()`)
  const begin=html.indexOf('try{vn=vn||new l2'),end=html.indexOf('}else Gr=Ri,_a()}function ME()',begin)
  if(begin<0||end<0)throw Error('Cambió la calibración de Esgrima')
  html=html.slice(0,begin)+`
 const input=vn=new l2;
 input.lefty=De.lefty;
 se("calnow").disabled=true;
 try{
  await input.init(message=>{if(vn===input)se("calstat").textContent=message});
  if(vn!==input){releaseDetector(input);return}
  se("calnow").disabled=false;
  ya("calib")
 }catch(error){
  releaseDetector(input);
  if(vn!==input)return;
  se("calstat").textContent="Sin cámara. El asalto sigue con mouse y teclado.";
  fallbackTimer=setTimeout(useMouse,2400)
 }
`+html.slice(end)
  html=patch(html,'se("calcancel").onclick=()=>{se("calib").classList.remove("on"),De.mode="mouse",Gr=Ri,_a()}','se("calcancel").onclick=useMouse')
  html=patch(html,'n.code==="Escape"&&q.state!=="menu"&&(ya("menu"),','n.code==="Escape"&&(q.state!=="menu"||vn)&&(stopFencingCamera(),ya("menu"),')
  html=integrateFoil(html,patch)
  html=patch(html,'<div id="calib">',`<style>
#c{touch-action:none}
@media(max-height:820px){
 #menu .pan{padding-block:18px}
 #menu h1{font-size:clamp(38px,7vh,56px)}
 #menu .sub{margin:6px 0 14px;font-size:16px}
 #menu fieldset{margin-bottom:11px}
 #menu .seg span{padding:9px 14px}
 #menu legend{margin-bottom:4px}
 #menu .row{margin-top:12px}
}
#calib{overflow:auto;align-items:safe center;padding:12px 0}
#calcv{max-height:54vh;object-fit:contain}
@media(max-height:520px){#calib h2{font-size:22px}#calstat{font-size:16px;margin:4px 0}#calib .row{margin-top:6px}}
@media(max-width:600px){.sb div{padding:7px 10px}#pip{width:136px;height:auto}}
</style><div id="calib">`)
  if(!offline){
    // Mantener el runtime de esta exportación y compartir los dos modelos
    // únicamente después de comprobar que coinciden byte por byte.
    const targets={LOADER:'esgrima-vision.js',WASM:'esgrima-vision.wasm',MODEL:'models/pose.task',HAND:'models/hand.task'}
    for(const [key,file] of Object.entries(targets)){
      const tag='<script>window.__MP_'+key+'="',start=html.indexOf(tag),end=html.indexOf('";</script>',start)
      if(start<0||end<0)throw Error('Revisá el recurso de Esgrima '+key)
      const data=gunzipSync(Buffer.from(html.slice(start+tag.length,end),'base64'))
      if(file.startsWith('models/')){
        if(!data.equals(fs.readFileSync('docs/'+file)))throw Error('Cambió el modelo '+file)
      }else fs.writeFileSync('docs/'+file,data)
      html=html.slice(0,start)+html.slice(end+'";</script>'.length)
      html=patch(html,'u3(window.__MP_'+key+')','loadFencingAsset("'+file+'")')
    }
    html=patch(html,'async function u3(n){',`async function loadFencingAsset(file){
 const res=await fetch(file);
 if(!res.ok)throw Error(file+' '+res.status);
 return new Uint8Array(await res.arrayBuffer())
}
async function u3(n){`)
    html=patch(html,'Descomprimiendo modelos de cuerpo y mano (offline)','Cargando modelos de cuerpo y mano')
    html=patch(html,'la webcam lee tu cuerpo en 3D, sin internet.','la webcam sigue tus movimientos en 3D.')
  }
  return html
}

export function buildArcade({modules,pack}){
  const fair=fs.readFileSync('Feria_Nocturna.html','utf8')
  write('docs/Feria_Nocturna.html',feria(fair,modules,null))
  if(pack)write('Feria-Nocturna-Offline.html',feria(fair,modules,pack))
  buildEsgrima(!!pack)
}

export function buildEsgrima(portable=true){
  const foil=fs.readFileSync('src/base/esgrima.html','utf8')
  write('docs/esgrima.html',esgrima(foil,false))
  if(portable){
    const standalone=esgrima(foil,true)
    write('esgrima.html',standalone)
    write('Esgrima-Offline.html',standalone)
  }
}
