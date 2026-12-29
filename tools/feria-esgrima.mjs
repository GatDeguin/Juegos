import fs from 'node:fs'
import path from 'node:path'
import {gunzipSync,gzipSync} from 'node:zlib'
import {integrateFoil} from './esgrima.mjs'
import {boleteria} from '../src/feria-puntaje.mjs'
import {talleres,cristaleria} from '../src/feria-oficios.mjs'
import {decorarCaseta} from '../src/feria-luces.mjs'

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
#hud #hmenu{cursor:pointer;align-self:flex-start;background:#39180ee8;font-size:clamp(12px,1.05vw,18px);color:#ffe1b1;box-shadow:inset 0 0 0 1px #ffc36d99,0 5px 13px #10040940}
#hud #hmenu:hover,#hud #hmenu.hover{background:#661e12;box-shadow:inset 0 0 0 2px var(--gold)}
#hud .top{top:2.5vh;left:2vw;right:2vw}
#hud .plate{background:linear-gradient(120deg,#4d1711ec,#200f0bea 72%);border:1px solid #ebb362a1;border-radius:10px;box-shadow:inset 0 0 0 3px #1709023b,inset 0 0 0 4px #f5cd8129,0 6px 18px #18060252}
#htitle{text-shadow:0 2px #3a1208;font-size:clamp(17px,min(2.05vw,3.85vh),36px)}
#hhelp,#hhelp.pulse{animation:none;opacity:.95;line-height:1.32;max-width:42ch;color:#ffead9}
#hud .score{gap:0}
#hud .score div{min-width:4.3em;align-self:center;text-align:center}
#hud .score div+div{border-left:1px solid #ffc16461}
#hud .score span{font-weight:700;letter-spacing:.08em;font-size:clamp(10px,.8vw,14px);color:#ffcf81;text-transform:uppercase;opacity:1}
#hud .score b{font-variant-numeric:tabular-nums;font-size:clamp(26px,min(3.1vw,5vh),58px)}
#hud .score div:first-child{padding-right:12px}
#hud .score div+div{padding-left:12px}
#tickets{position:fixed;inset:0;pointer-events:none;overflow:hidden}
#tickets span{position:absolute;top:0;left:0;font:400 clamp(18px,1.8vw,36px) Rye,serif;text-shadow:0 2px 3px #1b0500;white-space:nowrap;color:#ffdf8a;background:#55150cee;border:1px solid #ffb74d;border-radius:6px;padding:.1em .36em}
#tickets .intento{font:750 clamp(12px,1vw,20px) Archivo,sans-serif;color:white;background:#231513dc;border-color:#ffdd9b9f;padding:.4em .7em}
#cards .card{border-radius:9px;border:1px solid #f4c8857d;text-shadow:0 2px 4px #150602}
#cards .card::after{background:linear-gradient(180deg,transparent 32%,#1a0300a8 64%,#180a06 100%);box-shadow:inset 0 0 0 3px #290b0950,inset 0 0 0 4px #f2cd7d47}
#cards .card small{opacity:.96}
#cards .card.hover,#cards .card:hover{border-color:#ffdb79;transform:translateY(-4px) scale(1.022)}
#cards .card .thumb{transition:transform .48s}
#cards .card:hover .thumb,#cards .card:focus-visible .thumb{transform:scale(1.08)}
#loading progress{display:block;margin:1.3em auto;width:80%;height:6px;accent-color:#ffb543}
#loading #lstat{font-variant-numeric:tabular-nums;color:#ffedc6}
#hud.preparando{visibility:visible;transition:none;opacity:1}
#hud.preparando::before{content:"Abriendo la caseta…";position:absolute;inset:0;display:grid;place-items:center;background:#160804ca;color:var(--gold);font:400 clamp(18px,2vw,34px) Rye,serif}
#hud.preparando .top{visibility:hidden}
@media(max-width:760px){
 #hud .top{flex-wrap:wrap;gap:6px}
 #hud .plate:first-child{max-width:47vw}
 #hud .plate.score{padding:10px 9px}
 #hud .score div{min-width:0}
 #hud .score div:first-child{padding-right:6px}
 #hud .score div+div{padding-left:6px}
 #hud .score span{letter-spacing:0;font-size:9px}
 #hud .score div b{font-size:19px}
 #hud #hmenu{padding:7px 8px}
}
@media(max-width:500px){
 #hud .plate:first-child{box-sizing:border-box;max-width:49vw}
 #hud #hmenu{order:2;position:absolute;right:0;top:64px}
 #hud .top{gap:4px}
}
@media(prefers-reduced-motion:reduce){#menu,#cards .card,#cards .card .thumb,#hud,#loading{transition:none}}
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
  duck('let p=new G.InstancedMesh(t,S.m,y.length)',`(${cristaleria.toString()})(S.m,w);let p=new G.InstancedMesh(t,S.m,y.length)`)
  // Las detonaciones simultáneas de las casetas pueden exceder 0 dBFS.
  duck('RE.gain.value=.8,RE.connect(mA.destination)', `RE.gain.value=.61,(()=>{
    const control=mA.createDynamicsCompressor()
    control.threshold.value=-7;control.knee.value=7;control.ratio.value=12;control.attack.value=.002;control.release.value=.16
    const salida=mA.createGain();salida.gain.value=.73
    RE.connect(control).connect(salida).connect(mA.destination)
  })()`)
  duck('q.booth=Q;let i=dG()',`q.booth=Q;q.detalle=(${decorarCaseta.toString()})(G,Q,q);let i=dG()`)
  duck('function t0(B,A){q.t+=A,','function t0(B,A){q.t+=A,q.detalle.tick(),')
  duck('I.add(s.group);let E=innerWidth,t=innerHeight;',`I.add(s.group);
   q.talleres=(${talleres.toString()})(G,q,KB,{maza:cg,disco:HE,rifle:vI,patos:oB,topo:qQ,topos:TC,racha:()=>ZE});
   let E=innerWidth,t=innerHeight;`)
  duck('q.post.composer.render(A)}var Q0','q.talleres(),q.entradas.update(RI),q.post.composer.render(A)}var Q0')
  duck('function mi(B){','function mi(B){q.entradas.reset();')
  // Corrección horizontal común al render y a los rayos de interacción.
  // Usar zoom mantiene la lente base al cambiar de caseta o rotar el teléfono.
  duck('q.camera.lookAt(pl),q.camera.updateProjectionMatrix()',`q.camera.lookAt(pl),
   q.camera.zoom=q.entradas.encuadre(RI,A),q.camera.updateProjectionMatrix()`)
  duck('eI("hhelp").textContent=RI.help','q.entradas.instruccion(RI)')
  duck('q.flash("+"+B.K.pts,"gold")','q.entradas.ticket("+"+B.K.pts,B.pivot.position,B.h+.06)')
  duck('if(Q.y<-1){A.done=!0;continue}','if(Q.y<-1){A.done=!0;q.entradas.ticket("Fuera",Q,.04,!1);continue}')
  duck('gI.win()}}}MB.left','gI.win()}else q.entradas.ticket(Q.y<Yg-.01?"Fuera":"Sin encestar",Q,.09,!1)}}MB.left')
  // El cambio de ronda, la salida al menú y el último aro no comparten el temporizador.
  duck('setTimeout(()=>q.finish(mD>0?', 'q.cierre=setTimeout(()=>q.finish(mD>0?')
  duck('function mi(B){q.entradas.reset();', 'function mi(B){clearTimeout(q.cierre);q.entradas.reset();')
  duck('if(this.held=null,this.heldInit=!1,E<(I.minFlick??.55)){q.scene.remove(t);return}', 'if(this.held=null,this.heldInit=!1,E<(I.minFlick??.55)){q.scene.remove(t);q.entradas.ticket("Soltá en subida",t.position,.05,!1);return}')
  // Las 18 recetas comparten tamaños y varios programas. Reutilizar la superficie de
  // trabajo entre lecturas. Cada textura de salida conserva su propio búfer de píxeles.
  duck('function gG(B,A,{size:I=1024',`const feriaBake={
    target:null,materials:[],
    surface(w,h){
      if(!this.target)this.target=new fI(w,h,{type:sC,depthBuffer:false})
      else if(this.target.width!==w||this.target.height!==h)this.target.setSize(w,h)
      return this.target
    },
    release(){
      for(const material of this.materials)material.dispose()
      this.materials.length=0
      this.target?.dispose()
      this.target=null
    }
  }
  function gG(B,A,{size:I=1024`)
  duck('let h=new fI(a,n,{type:sC,depthBuffer:!1}),r=[],S=B.getRenderTarget();',
    'let h=feriaBake.surface(a,n),r=[],S=B.getRenderTarget();')
  duck('Vo.remove(c),c.geometry.dispose(),D.dispose(),h.dispose(),{map:r[0]',
    'Vo.remove(c),c.geometry.dispose(),feriaBake.materials.push(D),{map:r[0]')
  duck('function cG(B){let A=(C,Q)=>gG(',`function cG(B){
    try{return feriaPintar(B)}finally{feriaBake.release()}
  }
  function feriaPintar(B){let A=(C,Q)=>gG(`)
  // La escena debe presentar un fotograma antes de retirar la cortina.
  duck('<p id="lstat">', '<progress id="preparacion" max="6" value="0" aria-label="Preparación"></progress><p role="status" id="lstat">')
  duck('await qA.init();try{', 'eI("preparacion").value=1;await qA.init();try{')
  duck('cG(A),Kl("Encendiendo', 'Kl("Pintando madera y metal…"),eI("preparacion").value=2,await g0(),await g0(),cG(A),eI("preparacion").value=3,Kl("Encendiendo')
  duck('for(let s of KB)s.group=s.build()', 'Kl("Montando las ocho casetas…");eI("preparacion").value=4;await g0();await g0();for(let s of KB)s.group=s.build()')
  duck('i.visible=!0,A.compile(I,g),KB.forEach',`i.visible=!0,
   q.entradas=(${boleteria.toString()})(G,q,O),
   Kl("Preparando las luces y los reflejos…"),eI("preparacion").value=5,await g0(),await g0(),
   await A.compileAsync(I,g),KB.forEach`)
  duck('eI("loading").classList.add("off"),window.__live=!0,mi(', 'Kl("Abriendo la feria…");eI("preparacion").value=6;await g0();await g0();mi(')
  duck('let e=performance.now();XD(0),A.setAnimationLoop',`XD(0);t0(performance.now(),.016);await g0();await g0();
   eI("loading").classList.add("off");window.__live=!0;
   let e=performance.now();A.setAnimationLoop`)
  duck('mi(+A.dataset.i)', 'abrirCaseta(+A.dataset.i)')
  duck('function gd(){',`const listas=new Set;
   async function abrirCaseta(id){
    if(!WE||q.cambiando)return;
    if(listas.has(id))return mi(id);
    q.cambiando=true;
    const hud=eI("hud");hud.classList.add("preparando");eI("menu").setAttribute("inert","");
    try{
     eI("menu").classList.remove("on");await g0();await g0();
     if(eI("menu").classList.contains("on"))return;
     mi(id);await g0();await g0();listas.add(id)
    }finally{
     q.cambiando=false;hud.classList.remove("preparando");eI("menu").removeAttribute("inert")
    }
   }
   function gd(){`)
  // El stock se descuenta al soltar, nunca al tomar. La unidad que
  // está en la mano ya forma parte del total.
  for(const key of ['MB','xC','iB','NB'])duck(`q.left=${key}.left+(${key}.held?1:0)`,`q.left=${key}.left`)
  duck('I<MB.left-(MB.held,0)','I<MB.left-(MB.held?1:0)')
  duck('Q<xC.left','Q<xC.left-(xC.held?1:0)')
  duck('Q<iB.left','Q<iB.left-(iB.held?1:0)')
  duck('Math.min(3,NB.left)','Math.min(3,NB.left-(NB.held?1:0))')
  // Bajar la sujeción sobre el eje vertical de la cámara deja ver el blanco.
  // La parábola de Rapier se sigue calculando desde el punto real de salida.
  duck('C.y-=.03,this.held.position.lerp(C,','C.addScaledVector(new G.Vector3(0,1,0).applyQuaternion(q.camera.quaternion),-(I.bajo||.03)),this.held.position.lerp(C,')
  duck('count:XG,holdDist:.5,angle:.95','count:XG,holdDist:.552,bajo:.183,angle:.95')
  duck('count:he*ce,holdDist:.45,angle:.12','count:he*ce,holdDist:.49,bajo:.123,angle:.12')
  duck('count:El,holdDist:.45,angle:.14','count:El,holdDist:.48,bajo:.111,angle:.14')
  duck('count:8,holdDist:.5,holdRot','count:8,holdDist:.5,bajo:.092,holdRot')
  duck('I.kind==="tin"?(I.av=', 'I.kind==="tin"?(q.detalle.hit(B.point),I.av=')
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
  const mini=html.indexOf('window.__THUMBS=')+'window.__THUMBS='.length
  const fin=html.indexOf('}',mini)+1
  const keys=Object.keys(JSON.parse(html.slice(mini,fin)))
  if(keys.join()!=='aros,dianas,martillo,patitos,latigo,latas,topo,canasta')throw Error('Cartelera de Feria inesperada')
  const thumbs=Object.fromEntries(keys.map(k=>[k,'data:image/webp;base64,'+fs.readFileSync('src/feria-miniaturas/'+k+'.webp').toString('base64')]))
  html=html.slice(0,mini)+JSON.stringify(thumbs)+html.slice(fin)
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

export function buildFeria({modules,pack}){
  const fair=fs.readFileSync('Feria_Nocturna.html','utf8')
  write('docs/Feria_Nocturna.html',feria(fair,modules,null))
  if(pack)write('Feria-Nocturna-Offline.html',feria(fair,modules,pack))
}

export function buildArcade({modules,pack}){
  buildFeria({modules,pack})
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
