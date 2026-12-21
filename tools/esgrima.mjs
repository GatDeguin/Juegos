import {foilControls} from '../src/esgrima-control.mjs'

// Anclajes únicos de la exportación original. El juego y sus pruebas
// comparten el controlador, las articulaciones y la misma punta física.
export function integrateFoil(source,patch){
  let html=source
  const change=(a,b)=>{html=patch(html,a,b)}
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
    x=Math.max(v*1.8,a*.25)
    if(this.roi?.hand&&Math.hypot(g-this.roi.cx,p-this.roi.cy)<x*.5){
      g=g*.72+this.roi.cx*.28
      p=p*.72+this.roi.cy*.28
      x=Math.max(x*.65+this.roi.size*.35,a*.23)
    }
    x=Math.min(x,a*.65)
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
  change('function ju(n){He.root.set(0,0,2)',`function ju(n){
    He.g.scale.x=De.lefty?-1:1
    nn.init=Ai.init=q.pl.init=false
    q.pTipPrev=null
    q.pTipVel.set(0,0,0)
    He.root.set(0,0,2)`)
  section('let w=D0().lerpVectors(ue.colliders.torso.a,ue.colliders.torso.b,.6);if(He.guardWorld)', 'i.lunge>0&&(r.z-=i.lunge*.1)', '\n')
  change('x&&w("pl",x),y&&w("op",y)', 'x&&t?.tracked&&w("pl",x),y&&w("op",y)')
  change('(i.lunge>.05||i.ext>.7&&q.pTipVel.z<-.6)', 't?.tracked&&(i.lunge>.05||i.ext>.7&&q.pTipVel.z<-.6)')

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
    window.__stepFoil=(source,count=1)=>{
      Gr=source
      q.state="fight"
      for(let k=0;k<count;k++)_3(1/120)
    }
    window.__resetFoil=()=>ju()
    se("menu")`)
  section('<b>Con webcam</b>', '<li>Solo el peto metálico', `<b>Con webcam</b> — Parate a 2–3 m de frente y con la mano vacía. Mové el brazo para ubicar la guarda, incliná la muñeca para apuntar y girá el puño para rotar la hoja. Da un paso para avanzar o retroceder. Para el fondo, avanzá rápido y extendé el brazo.
      <ul><li><b>Mouse</b> — Mové para apuntar y mantené el clic para extender el brazo. Clic derecho o <kbd>Espacio</kbd> para el fondo. <kbd>W</kbd>/<kbd>S</kbd> o flechas para desplazarte.</li>
      <li><kbd>Shift</kbd> + mouse mueve solo la guarda. La rueda o <kbd>Q</kbd>/<kbd>E</kbd> giran la hoja. <kbd>Shift</kbd> + rueda ajusta la extensión. <kbd>R</kbd> centra la guardia.</li>
      `)
  return html
}
