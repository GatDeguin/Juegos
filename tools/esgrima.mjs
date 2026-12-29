import {foilControls} from '../src/esgrima-control.mjs'
import {sala} from '../src/sala.mjs'
import {traje} from '../src/esgrima-traje.mjs'
import {academia} from '../src/esgrima-academia.mjs'
import {ambiente} from '../src/esgrima-ambiente.mjs'
import {tocado} from '../src/esgrima-tocado.mjs'
import {revision} from '../src/esgrima-revision.mjs'
import {exchange} from '../src/esgrima-frase.mjs'

// Anclajes únicos de la exportación original. El juego y sus pruebas
// comparten el controlador, las articulaciones y la misma punta física.
export function integrateFoil(source,patch){
  let html=source
  const change=(a,b)=>{html=patch(html,a,b)}
  change('as=td(ui,tn,Ot,n),Qu(),',`as=td(ui,tn,Ot,n),as.ambiente=(${ambiente.toString()})(Ki,tn,aE),Qu(),`)
  change('ui.compile(tn,Ot),ga("Listo",1)',`
    const saved=ui.getRenderTarget();ui.setRenderTarget(as.composer.readBuffer)
    try{await ui.compileAsync(tn,Ot)}finally{ui.setRenderTarget(saved)}
    ga("Listo",1)`)
  change('aE=Y7(tn,n)',`aE=Y7(tn,n),(${academia.toString()})(Ki,tn,Yu,aE,n)`)
  change('focus:3,aperture:.0012,maxblur:.0045','focus:3,aperture:.00069,maxblur:.0022')
  // Hacer el cambio de lienzo antes de dibujar. Si se hace al final se
  // presenta un cuadro negro. La estabilidad a 60 Hz permite recuperar escala.
  change('var Hr=1;function Qu()','var Hr=1,resizeFoil=false,stableFoil=0;function Qu()')
  change('p3>20&&Hr>.55?Hr-=.05:p3<14&&Hr<1&&(Hr+=.05),t!==Hr&&Qu()',`
   if(p3>21.8&&Hr>.56){Hr=Math.max(.55,Hr-.05);stableFoil=0}
   else if(p3<17.35&&Hr<1){if(++stableFoil>=3){Hr=Math.min(1,Hr+.05);stableFoil=0}}
   else stableFoil=0;
   resizeFoil=t!==Hr`)
  change('function bm(n){if(_E(n)', 'function bm(n){if(resizeFoil){Qu();resizeFoil=false}if(_E(n)')
  change('as.composer.render(n)}function _a()',`
    as.ambiente(n)
    const shadow=ui.shadowMap,prior=shadow.autoUpdate;
    shadow.autoUpdate=false;shadow.needsUpdate=true;
    try{as.composer.render(n)}finally{shadow.autoUpdate=prior}
  }function _a()`)
  change('ue=new L1(tn,{facing:1}),nn=',`ue=new L1(tn,{facing:1}),(${sala.toString()})(Ki,tn,ue,He),(${traje.toString()})(Ki,ue,He),nn=`)
  change('let z=new pt,e0=new b0(new Ss(.05,.17,8,16),r.shoe);e0.rotation.x=Math.PI/2,e0.scale.set(.95,1,.7),e0.position.set(0,.04,-.06),e0.castShadow=!0;let H=new b0(new an(.095,.018,.27),r.sole);H.position.set(0,.009,-.06),H.castShadow=!0,H.receiveShadow=!0,z.add(e0,H),this.g.add(z),this.m["foot"+G]=z',`let z=new pt;{
 // Cortes transversales desde la puntera hasta el contrafuerte.
 const widths=[.001,.027,.047,.053,.051,.045,.041,.043,.04,.021,.001],
 depth=[-.201,-.195,-.178,-.14,-.104,-.069,-.032,.014,.05,.066,.07],
 top=[.03,.042,.05,.056,.066,.082,.102,.108,.092,.077,.052];
 function fit(sole){
   const geo=new Ms(depth.map((d,j)=>new Z(widths[j],d)),20);
   const a=geo.attributes.position,uv=geo.attributes.uv;
   for(let p=0;p<a.count;p++){
     const j=p%depth.length,d=depth[j],w=widths[j],v=a.getZ(p)/w;
     const base=(j<3?[.018,.008,.002][j]:0)+(j===5?.005:0);
     const bottom=base+.011,high=sole?bottom+.006:top[j],low=sole?base:bottom;
     const h=sole?Math.sign(v)*Math.pow(Math.abs(v),.42):v;
     a.setXYZ(p,a.getX(p)*(sole?1.04:1)+(G==='R'?1:-1)*.006*Math.sin(22*d),low+(high-low)*(1-h)*.5,d);
     uv.setXY(p,uv.getX(p),d*4);
   }
   geo.computeVertexNormals();
   const shoe=new b0(geo,sole?r.sole:r.shoe);
   shoe.castShadow=shoe.receiveShadow=true;z.add(shoe);
 }
 fit(false);fit(true);
 for(let j=0;j<4;j++){
   const lace=new b0(new an(.042,.004,.006),r.sole);
   lace.position.set(0,.067+j*.006,-.103+.014*j);lace.rotation.y=j%2?.16:-.16;z.add(lace);
 }
}this.g.add(z),this.m["foot"+G]=z`)
  // The physical scoreboard has the opponent on the left. Preserve the
  // colour assigned to each player and keep the centre clear for the guard.
  change('<div>Vos</div><div class="n p0" id="sc0">0</div><div id="clock">3:00</div><div class="n p1" id="sc1">0</div><div>Rival</div>',
    '<div>Rival</div><div class="n p1" id="sc1">0</div><div id="clock">3:00</div><div class="n p0" id="sc0">0</div><div>Vos</div>')
  change('#hud{position:fixed;left:0;right:0;bottom:0;', '#hud{position:fixed;left:0;right:0;top:max(8px,env(safe-area-inset-top));')
  change('#msg{position:fixed;left:0;right:0;top:16vh;', '#msg{position:fixed;left:50%;right:auto;bottom:max(7vh,env(safe-area-inset-bottom));width:max-content;max-width:88vw;translate:-50% 0;background:linear-gradient(100deg,#0d1018db,#101725c7);border-radius:6px;padding:10px 22px;')
  change('#msgbig{font:600 clamp(40px,6vw,84px)', '#msgbig{font:600 clamp(24px,3.25vw,52px)')
  change('new It(.34,.12),new yt({map:o.tex','new It(.456,.156),new yt({map:o.tex')
  change('bold 64px "Courier New", monospace\',v.fillText(m,256,100)', 'bold 58px "Courier New", monospace\',v.fillText(m,256,100,166)')
  change('this.sides=6,this.rings=40','this.sides=10,this.rings=40')
  change('let x=this.radius(p)+s;', 'let x=this.radius(p)+s+(this===Ai ? .0018 : .00045);')
  change('steelBlade:new Re({color:10331049,metalness:1,roughness:.22,anisotropy:.8})',
    'steelBlade:new Re({color:0x8398ae,metalness:.83,roughness:.28,anisotropy:.72,clearcoat:.23})')
  function section(a,b,code){
    const i=html.indexOf(a),j=html.indexOf(b,i+a.length)
    if(i<0||i!==html.lastIndexOf(a)||j<0)throw Error('Revisá Esgrima en '+a)
    html=html.slice(0,i)+code+html.slice(j)
  }
  section('var zr=class{constructor(e=1.2,t=.02,i=1)','async function u3(n){',`
const foil=(${foilControls.toString()})(R,Pe,V0,()=>De,vm)
const d3=foil.Pointer
`)
  change('var rE=new V0;function vm(', 'function vm(')
  section('var oE=Array.from({length:21}', 'async init(e){e&&e(', `
class l2 extends foil.Pose {
  constructor(){
    super()
    this.crop=document.createElement('canvas')
    this.crop.width=this.crop.height=256
    this.cctx=this.crop.getContext('2d')
  }
  `)
  section('g(e){return new R((this.lefty?1:-1)*e.x','drawPreview(e,t,i){if(!this.video)', '\n')
  // Mantener la muñeca en el recorte cuando se extiende el brazo hacia
  // cámara y su proyección en la imagen se acorta.
  change('this.lastVT=t;let i=this.pl.detectForVideo(this.video,e);',`
    this.lastVT=t
    this.received=performance.now()
    this.VW=this.video.videoWidth
    this.VH=this.video.videoHeight
    this.fpx=this.VW/2/Math.tan(Wt.degToRad(31))
    const i=this.pl.detectForVideo(this.video,e)
    `)
  change('!i.landmarks||!i.landmarks.length','!i.landmarks?.[0]||!i.worldLandmarks?.[0]')
  change('this.stats.pose++;let o=this.VW',`
    if(!(this.lefty?[11,13,15]:[12,14,16]).every(k=>s[k]&&isFinite(s[k].x)&&isFinite(s[k].y))){
      this.latest=null;this.roi=null;return
    }
    this.stats.pose++;let o=this.VW`)
  section('x=Math.max(v*1.7,a*.16);this.roi&&this.roi.hand','let y=g-x/2,_=p-x/2,C=this.cctx;',`
    x=Math.max(v*1.56,a*.28,Math.hypot((s[11].x-s[12].x)*o,(s[11].y-s[12].y)*a)*1.06)
    if(this.roi?.hand&&Math.hypot(g-this.roi.cx,p-this.roi.cy)<x*.5){
      g=g*.72+this.roi.cx*.28
      p=p*.72+this.roi.cy*.28
      x=Math.max(x*.65+this.roi.size*.35,a*.23)
    }
    x=Math.min(x,a*.73)
    g=Math.max(x*.39,Math.min(o-x*.39,g))
    p=Math.max(x*.39,Math.min(a-x*.39,p))
    `)
  change('P>=0&&b<v*1.2+x*.15','P>=0&&b<x*.345&&w.worldLandmarks?.[P]')
  change('this.latest={lm:s,w:r,hand:T,t:e}', 'this.latest={lm:s,w:r,hand:T,t:t*1000}')
  section('let t=vn.latest,i=t&&t.lm[12]', 'function releaseDetector(input)',`
    g3=vn.readyTime()
    se("calstat").textContent=!vn.latest?"Buscando cuerpo…":g3>0?
      "Quieto en guardia… "+Math.max(0,1.2-g3).toFixed(1)+" s":
      "Asegurate de que se vean el hombro, el codo y la muñeca"
    if(g3>=1.2)Em(vn.guard)
  }
  `)
  change('function Em(){vn?.ready&&vn.calibrate()', 'function Em(sample){vn?.ready&&vn.calibrate(sample)')
  change('se("calnow").onclick=Em','se("calnow").onclick=()=>Em()')
  change('n.code==="KeyC"&&vn&&se("pip").classList.toggle("on")',`
    n.code==="KeyC"&&vn&&se("pip").classList.toggle("on")
    if(n.code==="KeyR"&&!n.repeat&&!n.ctrlKey&&!n.metaKey&&vn&&Gr===vn){
      if(vn.calibrate())va("En garde","Guardia centrada",.85)
      else va("En garde","Mostrá el brazo armado",1)
    }`)

  // Reflejar al tirador zurdo en el mundo, sin invertir su pantalla ni
  // la posición del rival. Reiniciar las partículas entre tocados.
  change('function _a(){q.score=', 'function _a(){Ri.reset();q.score=')
  change('Ai=new D1(tn,i),h2=cE()',`Ai=new D1(tn,i),q.tocado=(${tocado.toString()})(Ki,tn,He,ue,nn,q,Ot),h2=cE()`)
  change('h2=cE(),Zu=lE()',`h2=cE(),q.revision=(${revision.toString()})(q,He,ue,nn,Ai,()=>Ri),Zu=lE()`)
  change('requestAnimationFrame(v3);let e=', 'requestAnimationFrame(v3);if(q.revision.paused){Ku=n;return}let e=')
  change('Ri.reset();q.score=', 'Ri.reset();q.revision.reset();q.score=')
  change('function ya(n){q.state=n', 'function ya(n){if(n==="menu")q.revision.reset();if(n==="over")document.body.classList.remove("tomaLimpia");q.state=n')
  change('q.lockout&&q.t-q.lockout>.3&&mE()', 'q.revision.capture(),q.lockout&&q.t-q.lockout>.3&&mE()')
  change('q.lastPoint=i,q.parried=null', 'q.revision.decision(s),q.lastPoint=i,q.parried=null')
  change('p.speed>2.4&&Zu.emit(p.point,3+(p.speed*2|0),.6)', 'p.speed>3.6&&Zu.emit(p.point,2,.21)')
  change('ue.update(n,Yu.reels[2].position);let u=5', 'ue.update(n,Yu.reels[2].position);He.ajustarTela();ue.ajustarTela();let u=5')
  // La velocidad de los dos apoyos determina el balance. Las posiciones
  // de los pies, la hoja y el blanco se siguen resolviendo en la misma IK.
  change('i.pelvis.set(p.x+.02,x,p.z+.03*a)',`
    const support=((d.front.lift||0)-(d.back.lift||0))/.06
    const transfer=(d.front.lift||0)+(d.back.lift||0)
    i.pelvis.set(p.x+.02-.013*support,x+.15*transfer,p.z+.03*a+.019*support)`)
  change('d.front.lift>.005&&(J.footR.rotation.x=-d.front.lift*4)',`
    J.footR.rotation.x=d.front.lift*(r>.01?1.9:2.6*Math.cos(d.front.t*Math.PI)),
    J.footL.rotation.x=-d.back.lift*1.8`)
  change('let k=Math.min(1,r*1.6),G=',`
    this.freeArm=(this.freeArm||0)+(Math.min(1,r*1.6)-(this.freeArm||0))*(1-Math.exp(-e*(r>.3?25:13)));
    let k=this.freeArm,G=`)
  change('n.crouch=.21+Math.abs(e.vz)*.015',`
    n.crouch=.21+Math.abs(e.vz)*.015+(n===ue&&q.ai.mode==="attack"?.018*Math.sin(Math.PI*Math.min(1,q.ai.t/.16)):0)`)
  change('i.hand.copy(_),i.ext=g', 'i.hand.lerp(_,1-Math.exp(-n*(e.mode==="retreat"?17:46))),i.ext=g')
  change('wi.pos.lerp(t,1-Math.exp(-n*30))','wi.pos.lerp(t,1-Math.exp(-n*24))')
  change('q.hits.push({who:P,valid:', 'P==="pl"&&q.tocado.marca(b),q.hits.push({who:P,valid:')
  change('He.headLook.copy(ue.world?',`
    q.tocado.pose(Gr?.c?.camera?1.14:2,q.score[0]>=De.target||q.score[1]>=De.target)
    He.headLook.copy(ue.world?`)
  change('y=.95-r*.2,_=.06+r*.22','y=.95-r*.2,_=.06+r*.22-.117*(this.reaccion||0)')
  change('nn.updateVisual(),Ai.updateVisual()', 'q.tocado.dibuja(),nn.updateVisual(),Ai.updateVisual()')
  // Flexión visual de la hoja sin mover los extremos ni la punta física.
  change('.addScaledVector(l,.5*u-.5*h),t}updateTube(e)',
    '.addScaledVector(l,.5*u-.5*h),t.y-=(this.flexion||0)*Math.sin(Math.PI*e)**2,t}updateTube(e)')
  change('function ju(n){He.root.set(0,0,2)',`function ju(n){
    q.tocado.reset()
    q.revision.clear()
    He.g.scale.x=De.lefty?-1:1
    nn.init=Ai.init=q.pl.init=false
    q.pTipPrev=null
    q.pTipVel.set(0,0,0)
    He.root.set(0,0,2)`)
  section('let w=D0().lerpVectors(ue.colliders.torso.a,ue.colliders.torso.b,.6);if(He.guardWorld)', 'i.lunge>0&&(r.z-=i.lunge*.1)', '\n')
  change('x&&w("pl",x),y&&w("op",y)', 'x&&t?.tracked&&w("pl",x),y&&w("op",y)')
  change('(i.lunge>.05||i.ext>.7&&q.pTipVel.z<-.6)', 't?.tracked&&(i.lunge>.05||i.ext>.7&&q.pTipVel.z<-.6)')

  // La cámara arranca a una distancia de fondo. La CPU conserva libertad
  // para retroceder. No se cambia la colisión ni se teletransporta la punta.
  change('He.root.set(0,0,2),ue.root.set(0,0,-2)', 'He.root.set(0,0,Gr?.c?.camera?1.14:2),ue.root.set(0,0,Gr?.c?.camera?-1.14:-2)')
  change('e.dist=2.5+Math.random()*1.1','e.dist=Gr?.c?.camera?2.03+Math.random()*.48:2.5+Math.random()*1.1')
  change('i.lunge>0&&(r.z-=i.lunge*.1)',`
    if(t.camera&&t.tracked&&c){
      // En la extensión se amortigua la desviación pequeña del eje de
      // ataque. Fuera del cono se mantiene el desvío intencional.
      const chest=ue.colliders.torso
      const reach=Wt.smoothstep(i.ext,.35,.94)
      if(chest&&He.world?.shR&&reach>0){
        const target=D0().lerpVectors(chest.a,chest.b,.58).sub(He.world.shR).sub(r).normalize()
        const arc=target.angleTo(o)
        const assist=reach*(1-Wt.smoothstep(arc,.08,.29))*(t.handFound?.08:.45)
        o.lerp(target,assist).normalize()
      }
      if(t.holdReach>.56&&t.move>=0&&i.lunge<.04&&He.root.z-ue.root.z>2.08)
        a=Math.max(a,.72*reach)
    }
    i.lunge>0&&(r.z-=i.lunge*.1)`)
  // Al cambiar de guardia o hacer un fondo rápido, la relajación iterativa
  // puede dejar varios milímetros de compresión por tramo. Corregir la
  // longitud conservando tangentes, flexión y velocidad del paso anterior.
  change('collideBody(e,t){let i=null,s=this.tip()',`
    projectLength(){
      let length=0
      for(let i=1;i<this.n;i++)length+=this.p[i].distanceTo(this.p[i-1])
      if(Math.abs(length-this.len)<.004)return
      const offset=Gu.b.set(0,0,0)
      for(let i=2;i<this.n;i++){
        const axis=Gu.c.subVectors(this.p[i],this.p[i-1]).add(offset)
        const size=axis.length()
        if(size>1e-6)offset.addScaledVector(axis,this.seg/size-1)
        else offset.addScaledVector(this.dir,this.seg)
        this.p[i].add(offset)
        this.q[i].add(offset)
      }
    }
    collideBody(e,t){let i=null,s=this.tip()`)
  change('nn.constrain(1),Ai.constrain(1)}i.prevBase', 'nn.constrain(1),Ai.constrain(1);if(w===u){nn.projectLength();Ai.projectLength()}}i.prevBase')
  // Rotar también el perfil de acero alrededor de su eje. La tapa exterior
  // del botón coincide con el último punto de la cadena de colisión.
  change('nn.setBase(D0().lerpVectors(i.prevBase,f,P),D0().lerpVectors(i.prevDir,v,P).normalize(),D0(0,1,0))',
    'nn.setBase(D0().lerpVectors(i.prevBase,f,P),D0().lerpVectors(i.prevDir,v,P).normalize(),D0(0,1,0).applyQuaternion(He.guardQuat))')
  change('Ai.setBase(D0().lerpVectors(s.prevBase,m,P),D0().lerpVectors(s.prevDir,g,P).normalize(),D0(0,1,0))',
    'Ai.setBase(D0().lerpVectors(s.prevBase,m,P),D0().lerpVectors(s.prevDir,g,P).normalize(),D0(0,1,0).applyQuaternion(ue.guardQuat))')
  change('this.button.position.copy(e).addScaledVector(t,.004)','this.button.position.copy(e).addScaledVector(t,-.007)')
  change('this.button.castShadow=!0,e.add(this.mesh,this.tape,this.button)',`
    this.button.castShadow=true
    this.button.add(new b0(new We(.0039,.0039,.004,12),new Ee({color:0xf1e7b4,roughness:.46})))
    e.add(this.mesh,this.tape,this.button)`)
  change('function EE(){se("menu")',`function EE(){
    window.__pasoGuardia=()=>{_3(1/120);vE(1/120)}
    window.__stepFoil=(source,count=1)=>{
      Gr=source
      q.state="fight"
      for(let k=0;k<count;k++)_3(1/120)
    }
    window.__resetFoil=()=>ju()
    se("menu")`)
  section('<b>Con webcam</b>', '<li>Solo el peto metálico', `<b>Con webcam</b> — Parate a 2–3 m de frente y con la mano vacía. Mové el brazo para ubicar la guarda, incliná la muñeca para apuntar y girá el puño para rotar la hoja. Acercate o alejate para moverte. Extendé rápido el brazo hacia el peto para hacer un fondo y recogelo para volver a guardia. Si estás lejos, sostené la extensión para acortar distancia.
      <ul><li><b>Mouse</b> — Mové para apuntar y mantené el clic para extender el brazo. Clic derecho o <kbd>Espacio</kbd> para el fondo. <kbd>W</kbd>/<kbd>S</kbd> o flechas para desplazarte.</li>
      <li><kbd>Shift</kbd> + mouse mueve solo la guarda. La rueda o <kbd>Q</kbd>/<kbd>E</kbd> giran la hoja. <kbd>Shift</kbd> + rueda ajusta la extensión. <kbd>R</kbd> centra la guardia.</li>
      <li><kbd>P</kbd> pausa o reanuda. <kbd>J</kbd> revisa la última frase de costado. <kbd>H</kbd> oculta o muestra los avisos y el marcador.</li>
      `)
  change('</style>\n<div id="hud">',`
#hud.on{top:max(12px,2.6vh,env(safe-area-inset-top))}
#hud .sb{background:#0b1928f2;border-radius:4px;border:1px solid #c9a9757a;box-shadow:0 5px 18px #050c1670;grid-template-columns:minmax(78px,1fr) clamp(43px,4vw,66px) auto clamp(43px,4vw,66px) minmax(78px,1fr);text-align:center}
#hud .sb div{font:700 clamp(14px,1.35vw,22px)/1.14 system-ui,sans-serif;letter-spacing:.035em;padding:.63em 1.15em}
#hud .sb div:first-child,#hud .sb div:last-child{font-size:clamp(12px,1vw,17px);text-transform:uppercase;letter-spacing:.105em}
#hud .sb .n{font:800 clamp(22px,2.2vw,34px)/1.12 system-ui,sans-serif;padding:.29em 0;letter-spacing:0}
#hud .sb .p0{color:#c2ffe3;background:#126344;box-shadow:inset 0 -4px #42ec97}
#hud .sb .p1{color:#ffdedb;background:#882b32;box-shadow:inset 0 -4px #ff574c}
#hud #clock{color:#f7d896;font-variant-numeric:tabular-nums;letter-spacing:.04em}
#hud:not(.on)~#frase,.enPausa #parar,.enPausa #msg,.tomaLimpia #hud,.tomaLimpia #msg,.tomaLimpia #parar,.tomaLimpia #pip,#frase [hidden]{display:none!important}
#frase{font:500 clamp(13px,1.5vw,17px)/1.4 system-ui;color:#f3f5fa;text-align:center}
#frase button{font:600 14px system-ui;background:#15283cea;color:inherit;border:1px solid #c9a975a8;border-radius:5px;padding:9px 15px;cursor:pointer}
#frase button:hover,#frase button:focus-visible{background:#27435d}
#frase #parar{position:fixed;right:12px;bottom:12px;z-index:12;padding:7px 10px}
#frase section{position:fixed;z-index:15;left:50%;top:50%;translate:-50% -50%;background:#0c1829f7;border:1px solid #998563;border-radius:10px;padding:16px;width:min(90vw,760px);max-height:88vh;overflow:auto;box-sizing:border-box}
#frase h2{font:650 18px system-ui;color:#f3d598;margin:0 0 12px}
#frase canvas{position:static;width:100%;height:auto;max-height:44vh;object-fit:contain}
#frase input{display:block;width:100%;margin:10px auto;accent-color:#ddbc84;cursor:pointer}
#frase #acciones{margin-top:12px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap}
#frase #datos{color:#bdd1df}
#frase #seguir{color:#142234;background:#f0d298}
.enPausa #c{pointer-events:none}
@media(max-width:480px){#hud .sb{grid-template-columns:65px 35px auto 35px 65px}#hud .sb div{padding:.5em}}
</style>
<div id="hud">`)
  change('q.tocado=(',`q.exchange=(${exchange.toString()})(Ki,q,He,ue,nn,Ai,De),q.tocado=(`)
  change('q.tocado.reset()', 'q.exchange.reset();q.tocado.reset()')
  change('if(t){r.copy(t.hand)',`
    if(!q.exchange.track(t,c)){q.t-=n;q.stateT-=n;return}
    if(t){r.copy(t.hand)`)
  change('function vE(n){q.state===','function vE(n){if(q.lost&&q.state==="fight")return;q.state===')
  change('gt.farm,E0(.6,-1,.3),i.elR','gt.farm,q.exchange.pole(this,i.shR,F,M,E0(.6,-1,.3)),i.elR')
  change('i.wrL.lerpVectors(z,H,k);','i.wrL.lerpVectors(z,H,k);q.exchange.free(this,i,M,i5,gt.uarm,gt.farm);')
  change('e.mode="attack",e.t=0,e.feint=', 'e.mode="windup",e.t=0,e.feint=')
  change('e.t>.22&&(e.mode="riposte",e.t=0,i.attackT=q.t)', 'e.t>.31&&(e.mode="retreat",e.t=0,e.cool=.8)')
  change('(T-w)/.16','(T-w)/.215')
  change('T>w+.08&&s>1.45','T>w+.13&&s>1.45')
  change('T>w+.08&&(e.lunged','T>w+.13&&(e.lunged')
  change('fE(n);let l=s.aim','fE(n);q.exchange.plan(n);let l=s.aim')
  change('}i.prevBase.copy(f),i.prevDir.copy(v),s.prevBase.copy(m),s.prevDir.copy(g),q.tocado.dibuja()',
    '}if(!e)q.exchange.bind(p,n,f,v);i.prevBase.copy(f),i.prevDir.copy(v),s.prevBase.copy(m),s.prevDir.copy(g),q.tocado.dibuja()')
  change('Zu.emit(p.point,2,.21),pE(p)','Zu.emit(p.point,2,.21)')
  // Limitar la transferencia de impulso a la muñeca. El contacto entre
  // varillas a 600 Hz puede producir varios impulsos en el mismo gesto.
  change('let k=q.t;if(p.speed>.35',`
    i.angVel.clampLength(0,q.ai.mode==='open'?1.12:2.15)
    i.offV.clampLength(0,.53)
    s.angVel.clampLength(0,4.65)
    s.offV.clampLength(0,1)
    let k=q.t;if(p.speed>.35`)
  section('function pE(n){','function mE()', '')
  change('D0(0,.035,-.07)),i=D0().copy(ue.world.chest)','D0(0,.03,-.037)),i=D0().copy(ue.world.chest)')
  change('i.lerp(D0(t.x,t.y-1.05,t.z-4),.5)','i.lerp(D0(t.x,t.y-1.52,t.z-4),.6)')
  change('this===Ai ? .0018 : .00045','this===Ai ? .0015 : .00105')
  change('<li>Solo el peto metálico','<li>Para desviar, cruzá la hoja rival con un barrido corto. Al ver «Hoja desviada», apuntá al peto y extendé el brazo.</li><li>Solo el peto metálico')
  change('#hud.on{top:max(12px',`
#cruce{position:absolute;top:calc(100% + 7px);left:50%;translate:-50%;color:#ffdfb1;pointer-events:none;background:#161923e8;border-radius:4px;overflow:hidden;padding:6px 11px 8px;font:600 clamp(12px,1vw,16px)/1.2 system-ui;white-space:nowrap}
#cruce.turno{color:#aefbd0}
#cruce::after{content:"";position:absolute;inset:auto 0 0;height:3px;background:currentColor;transform-origin:left;transform:scaleX(var(--resto))}
#hud.on{top:max(12px`)
  return html
}
