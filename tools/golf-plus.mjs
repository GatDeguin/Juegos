// Suma a Golf el avatar, el multijugador, los escenarios y el render nuevos.
// Trabaja sobre el juego original con anclajes únicos: si alguno cambia, la
// compilación se detiene en lugar de publicar una versión a medias.
export function bundlePlus(esbuild){
  return esbuild.buildSync({entryPoints:['src/golf/index.mjs'],bundle:true,write:false,format:'iife',globalName:'GolfPlus',
    alias:{three:'./src/golf/three.cjs'},target:'es2022',charset:'utf8',minify:true,legalComments:'none',loader:{'.jpg':'dataurl'}}).outputFiles[0].text
    .replaceAll('</script','<\\/script')
}

export function integratePlus(source,code){
  let html=source
  const index=token=>{
    const i=html.indexOf(token)
    if(i<0||html.indexOf(token,i+1)>=0)throw Error('Revisá la integración de Golf en '+token.slice(0,70))
    return i
  }
  const change=(from,to)=>{const i=index(from);html=html.slice(0,i)+to+html.slice(i+from.length)}
  const section=(start,end,to)=>{const i=index(start),j=html.indexOf(end,i);if(j<0)throw Error('Se movió '+end.slice(0,70));html=html.slice(0,i)+to+html.slice(j)}
  const after=(token,extra)=>change(token,token+extra)

  change('Golf Serrano · 3 hoyos','Golf Serrano · 8 hoyos')
  change('3 hoyos · Par 11','8 hoyos · Par 30')
  // Una bandera por hoyo y capacidad idéntica en GLSL y en el empaquetador.
  const limit={SEG:32,GREEN:8,BUNK:32,TEE:8}
  for(const [key,attr,prior] of [['SEG','seg',16],['GREEN','g',4],['BUNK','b',24],['TEE','t',4]]){
    const size=limit[key]
    change('#define N'+key+' '+prior,'#define N'+key+' '+size)
    for(const side of ['A','B'])change('i(n.'+attr+side+','+prior+')','i(n.'+attr+side+','+size+')')
  }
  change('this.flagTex=[1,2,3].map(d=>jx(d))','this.flagTex=Kn.map((_,i)=>jx(i+1))')
  change('this.flagTex[(e-1)%3]','this.flagTex[e-1]')
  // Descartar fuera del radio de influencia antes de calcular contornos y potencias.
  change('for(let o of Sa){let a=Ui(s,e,o);','for(let o of Sa){if(Math.abs(s-o.c[0])>23||Math.abs(e-o.c[1])>23)continue;let a=Ui(s,e,o);')
  change('let a=Gx(s,e,Sn[o].tee);','let tee=Sn[o].tee;if(Math.abs(s-tee.c[0])>48||Math.abs(e-tee.c[1])>48)continue;let a=Gx(s,e,tee);')
  change('let a=Sn[o].green,l=Ui(s,e,a);','let a=Sn[o].green;if(Math.abs(s-a.c[0])>48||Math.abs(e-a.c[1])>48)continue;let l=Ui(s,e,a);')
  after('if(i>=uNBunk) break;',' vec2 delta=p-uBunkA[i].xy; if(dot(delta,delta)>625.)continue;')
  after('if(i>=uNGreen) break;',' vec2 delta=p-uGreenA[i].xy; if(dot(delta,delta)>1600.)continue;')
  after('vec2 q=p-uTeeA[i].xy;',' if(dot(q,q)>625.)continue;')
  change(' km/h</div>`,5200)',' km/h</div>${t.tip?"<div style=\'max-width:min(72vw,38em);font-size:.96em;line-height:1.25;margin-top:.28em\'>"+t.tip+"</div>":""}`,5200)')

  // El módulo nuevo usa el mismo Three.js que el juego.
  change('function Mn(s){return function(){s|=0',`var __golfThree=$n;${code}\nfunction Mn(s){return function(){s|=0`)

  // Las canchas dejan de ser constantes: se recargan al elegir un escenario.
  section('Sn=[{name:"Hoyo 1"','function im(s,e)',`Sn=[],Bi=[],Kn=Sn,Ma=[],Sa=[],__c=null,__n=null,Tw=[],zx=[],Aw=[];
function setCourse(course){
 __n??=GolfPlus.noise(kc,bs,Bx,Jn);__c=course;Sn.length=Bi.length=Ma.length=Sa.length=0
 Sn.push(...structuredClone(course.holes));Bi.push(...structuredClone(course.ponds))
 Sn.forEach((e,s)=>{
  const t=e.fairway
  for(let o=0;o<t.length-1;o++)Ma.push({a:t[o],b:t[o+1],W:e.fwW,hole:s})
  Sa.push(...e.bunkers)
  const n=e.tee.c,i=t.length?t[0]:e.green.c
  e.tee.ang=Math.atan2(i[0]-n[0],i[1]-n[1]);e.path=[n,...t,e.green.c];e.length=0
  for(let o=0;o<e.path.length-1;o++)e.length+=Math.hypot(e.path[o+1][0]-e.path[o][0],e.path[o+1][1]-e.path[o][1])
 })
 if(Sn.length>${limit.GREEN}||Sn.length>${limit.TEE}||Sa.length>${limit.BUNK}||Ma.length>${limit.SEG}||Bi.length>3)throw Error('Capacidad del terreno excedida en '+course.name)
 Tw=Sn.map(s=>Gc(...s.green.c))
 zx=Sn.map(s=>{const t=s.path.at(-2),n=s.green.c,i=n[0]-t[0],r=n[1]-t[1],o=Math.hypot(i,r);return[.016*i/o,.016*r/o]})
 Aw=Sn.map(s=>Gc(...s.tee.c)+s.tee.raise)
 for(const s of Bi)s.level=Gc(...s.c)-1.1
}
`)
  section('function Gc(s,e){return','function Rw(s,e)',`function Gc(s,e){return __c.base(s,e,__n)}function Yr(s,e){return __c.natural(s,e,__n)}`)
  change('function Zr(s,e){','function Zr(s,e){if(__c.sea!==undefined&&nt(s,e)<__c.sea)return"water";')
  // La cota mínima de la orilla llegaba hasta tres radios de la laguna
  // y terminaba en un escalón de una celda. Fundir sólo la ladera exterior.
  change('h=Math.max(h,l+.12*Jn(1,1.08,a)-.05)',
    'h=qr(Math.max(h,l+.12*Jn(1,1.08,a)-.05),h,Jn(2.15,3,a))')
  // La guía de putt debe superar el relieve y el sesgo de profundidad.
  change('r.makeTranslation(c,nt(c,h)+.004,h)','r.makeTranslation(c,nt(c,h)+.011,h)')
  change('new le(2,2,2),transparent:!0,opacity:.7,depthWrite:!1,fog:!1}),this.n)',
    'new le(6,6.2,5.8),transparent:!0,opacity:.58,depthWrite:!1,fog:!1}),this.n)')
  // No muestrear los 332 hoyuelos cuando no ocupan un píxel.
  change('vec3 on = normalize(vObjN);','vec3 on = normalize(vObjN); float resolved=1.-smoothstep(.034,.17,length(fwidth(on))); if(resolved>0.){')
  change('normal = normalize(normal + vNM * dnObj);','normal = normalize(normal + vNM * dnObj * resolved); }')
  change('if(Ui(s,e,t)<1)return t;return null}','if(Ui(s,e,t)<1)return t;return __c.sea!==undefined&&nt(s,e)<__c.sea+.02?{level:__c.sea,sea:!0}:null}')
  change('(Bi.find(u=>Vc(l,c)===u)?.level??-1e9)','(Vc(l,c)?.level??-1e9)')

  // Paleta, mar y roca por escenario.
  change('uTime:{value:0}}}var tv=','uTime:{value:0},...GolfPlus.courseUniforms(__c)}}var tv=')
  section('vec3 cRough  = vec3(0.042','float dry = smoothstep(0.5,0.8',`vec3 cRough=uPal[0],cDry=uPal[1],cCut=uPal[2],cFair=uPal[3],cGreen=uPal[4],cSand=uPal[5],cDirt=uPal[6];
  `)
  change('struct Surf {','uniform vec3 uPal[9]; uniform float uGrassy, uSea, uStrata, uForest;\nstruct Surf {')
  change('grassAmt = 1.0 - S.sand;','grassAmt = (1.0 - S.sand)*mix(uGrassy,1.0,clamp(S.cut+S.fw+S.green+S.tee+S.fringe,0.0,1.0));')
  change('    grassAmt *= 1.-max(wet,bed);\n  }',`    grassAmt *= 1.-max(wet,bed);
  }
  if(uSea>-900.){
    float bn=(n2.r-0.5)*1.6+(n1.g-0.5)*1.4, b=(1.-smoothstep(uSea+1.5,uSea+3.4,h+bn))*(1.-max(S.green,S.tee));
    vec3 beach=cSand*(0.86+0.22*n2.r)*(0.82+0.36*t1.b);
    float damp=1.-smoothstep(uSea+0.15,uSea+0.9,h+bn*0.25);
    beach*=mix(vec3(1.),vec3(0.5,0.47,0.45),damp); beach=mix(beach,beach*vec3(0.55,0.62,0.6),1.-smoothstep(uSea-2.5,uSea,h));
    col=mix(col,beach,b); rough=mix(rough,mix(0.96,0.42,damp),b); grassAmt*=1.-b;
  }`)
  change('vec3 canopy = vec3(0.030,0.052,0.018)','forestM*=uForest; vec3 canopy = uPal[8]')
  change(`diffuseColor.rgb = alb;
        float cavityAO = 1.0;`,`GP_GROUND
        diffuseColor.rgb = alb;
        float cavityAO = 1.0;`)
  change('for(let H=0;H<6e4&&d.length<1400;H++)','for(let H=0;H<6e4&&d.length<__c.trees;H++)')
  change('ce=q>30&&te>13;','ce=q>30&&te>13&&GolfPlus.plantable(N,X,nt);')
  change('let se=u()<.16?','let se=u()<__c.pines?')
  change('l+c.length,0)<16e3;a++','l+c.length,0)<__c.far;a++')
  section('function ov(s){let n=new yn(12e3,12e3,300,300);','let r=new xe(n,s);return r.receiveShadow=!0,r.name="terrainOuter"',`
  var Fw;
  function ov(s){let n=new yn(12e3,12e3,300,300);Fw=GolfPlus.horizon(n,Yr,nt);`)
  section('function Fw(s,e){let r=(s+6e3)/40','function hv(s,e,t){','')
  change('let p=Math.min(Yr(h,u),Fw(h,u)),x=r()<.3?2:r()<.5?0:1','let p=Fw(h,u);if(__c.sea!==undefined&&p<__c.sea+4)continue;let x=r()<.3?2:r()<.5?0:1')
  change('let n=1+kn()*5.5,i=kn()*Math.PI*2;','let n=(w=>w[0]+kn()*(w[1]-w[0]))(__c.wind||[1,6.5]),i=kn()*Math.PI*2;')
  change('mix(tee_c, cDirt*(0.7+0.6*t1.b), divot*0.8)','mix(tee_c, mix(cDirt,cRough,0.55)*(0.7+0.6*t1.b), divot*0.3)')
  change('.55*se.tint));for(let se of[q,te,ce])','.55*se.tint)).map(k=>k.multiply(new le(...__c.leaf)));for(let se of[q,te,ce])')
  change('r.customProgramCacheKey=()=>"terrain"+(i.far?"F":"N")','GolfPlus.ground(r,s,i),r.customProgramCacheKey=()=>"terrain"+(i.far?"F":"N")+(i.near?"D":"")')

  // Carga repetible del mundo.
  change('Yt.outputColorSpace=Ht,Qr(.05),await eo(),Vx(),',`Yt.outputColorSpace=Ht;PLUS.boot();await __world();await __start()}
async function __world(){Qr(.05),await eo(),Vx(),`)
  change('let e=Zx(256),t=$x(512),n=Jx(256),i=Qx(1024);','let[e,t,n,i]=__tex??=[Zx(256),$x(512),Jx(256),Qx(1024)];')
  section('let r=sv(Yt,lm);iv(','yt=new Ei','let r=PLUS.light(sv(Yt,__c.sky),__c);$e.fog_fragment="";')
  change('yt.environmentIntensity=.85','yt.environmentIntensity=__c.env')
  // En el vuelo se llega a ver el cielo de frente. Romper las bandas
  // horizontales con remolinos de distinta escala y sombrear el interior.
  change('float cloudNoise = clamp( fbm( cloudUV * 1000.0, evolve ) * 0.7 + 0.5, 0.0, 1.0 );',`
    vec2 q=cloudUV*1390.;
    float shear=noise(q*2.2+evolve);
    vec2 lobes=q+vec2(.17*shear,.09*noise(q*3.8-evolve));
    float wisps=noise(lobes*17.5+shear)*.085+noise(q*35.+evolve)*.045;
    float resolve=smoothstep(.06,.21,direction.y);
    float cloudNoise=clamp(.53+.73*fbm(lobes,evolve)+resolve*wisps,0.,1.);`)
  change('vec3 cloudColor = skyAmbient + sunColor * shade;',`
    float slope=noise(lobes*3.1+vSunDirection.xz*.42)-noise(lobes*3.1);
    float body=smoothstep(.08,.39,depth);
    vec3 cloudColor=skyAmbient*mix(vec3(1.),vec3(.60,.70,.85),body)
      +sunColor*shade*clamp(1.-body*.38-.32*slope,.44,1.35);`)
  change('yt.add(rv(l)),','yt.add(rv(l)),__mats=(near=>cm(zi,t,Qs.aoTex,near,{near:!0})),')
  change('ef=uv(n,r.sunDir,new le(r.sunColor).multiplyScalar(r.sunIntensity),ss.map(x=>x.mesh))','ef=PLUS.water({normals:n,height:h,hide:ss.map(x=>x.mesh),Mirror:Id,blob:im})')
  change('Pa.init(yt),Bv.init(yt),zv.init(yt)','Bv.init(yt),PLUS.particles(Pa)')
  change('yt.add(cn.group),mt.golfer=cn','yt.add(cn.group),mt.golfer=cn,PLUS.world({markers:vm,near:__mats(a),height:h,noise:e,detail:t,helpers:[no,io.mesh,rs,er.mesh]})')
  // El entorno se captura por caras durante la presentación y el reposo.
  change('try{eE(A.ball.x,A.ball.z)}catch(t){console.warn(t)}','')
  section('var Jd=null,mm=null,gm=null;function eE(s,e){','function Ov(){','')
  change('function Sm(s){','function Sm(s){PLUS.refreshEnvironment();')
  change('let d=window.innerWidth*Yt.getPixelRatio(),f=','}async function __start(){let d=window.innerWidth*Yt.getPixelRatio(),f=')
  change('ws=new $d(Yt,','ws=new GolfPlus.Post(Yt,')
  change('ef.forEach(m=>m.material.uniforms.time.value+=s*.35)','0')
  change('Pa.update(s),zv.update(s)','Pa.update(s)')
  change('async function Kw(){',`var __tex=null,__mats=null;
async function __load(course){
 Yt.setAnimationLoop(null);Yc.style.opacity="1";document.body.appendChild(Yc);await eo()
 const view=mt.camMode;PLUS.dispose(yt);setCourse(course);await __world();mt.setCamMode(view);PLUS.ready()
 Zc(0,!0);Yt.compile(yt,Rn);Yc.style.opacity="0";setTimeout(()=>Yc.remove(),700);Tv||Yt.setAnimationLoop(aE)
}
var PLUS=GolfPlus.install({THREE:$n,Bloom:Ca,quality:$w,test:Tv,course:()=>__c,setCourse,load:__load,
 get A(){return A},get renderer(){return Yt},get scene(){return yt},get camera(){return Rn},get director(){return mt},get post(){return ws},
 get sun(){return ei},get golfer(){return cn},get ball(){return Pt},get flag(){return qc},get hud(){return it},get audio(){return ti},get meter(){return bn},
 get tracker(){return at},get grass(){return ss},get uniforms(){return zi},get trees(){return Qs},get holes(){return Kn},get ponds(){return Bi},get bunkers(){return Sa},
 get tee(){return fn},get marks(){return Bv},rng:()=>kn(),height:nt,normal:Wx,surface:Zr,pond:Vc,place:tr,address:$c,startHole:Zc,distance:nr,swing:bm})
async function Kw(){`)
  change('if(Zc(0,!0),Yt.compile(yt,Rn)','if(PLUS.ready(),Zc(0,!0),Yt.compile(yt,Rn)')

  change('$w=Lv.get("q")||"high"','$w=Lv.get("q")||GolfPlus.savedQuality()||"high"')

  // Menú: jugadores, cancha y calidad antes de empezar.
  change('if(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){','if([keyboard,webcam].includes(e.target)&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)){')
  change('t&&await A.camPromise,','t&&await A.camPromise,await PLUS.play(),')
  change('onclick=()=>e(!1),keyboard.focus()','onclick=()=>e(!1),PLUS.openMenu(s),keyboard.focus()')

  // Misma calibración para el medidor y el golpe. La previsión incluye
  // pendiente, rodadura y cambios de superficie, sin afectar el golpe real.
  section('if(t){let o=Math.max(.5,s*Math.max(3.5,nr()*1.3))','else n=Ld(A.club,s,A.aim,e,A.lie)',
    'if(t)n=GolfPlus.puttLaunch(A,s,e,nr(),Kr);')
  change('(bn.power*Math.max(3.5,nr()*1.3)).toFixed(1)','"≈ "+GolfPlus.puttEstimate(A,bn.power,nr(),Kr,Nv(true),Dd).toFixed(1)')
  change('(s*Math.max(3.5,nr()*1.3)).toFixed(1)','"≈ "+A.sim.total.toFixed(1)')

  // El primer cuadro de la tarjeta lateral ya muestra las mismas cifras que el centro.
  change('<b data-v="${o[1]}">0</b>','<b>${o[1]}</b>')
  section('let n=[...t.querySelectorAll("b")],i=performance.now(),r=()=>','clearTimeout(this._st)','')
  // La estela muestra sólo el último tramo del vuelo y decae en el primer bote.
  change('constructor(){this.max=2400;let e=new qe;this.pos=', 'constructor(){this.max=GolfPlus.MAX_TRACE;let e=new qe;this.pos=')
  change('new le(5,1.2,.25)','new le(1.25,.89,.45)')
  change('Math.max(.02,f*.0019)','Math.max(.011,f*.00115)')
  change('vec3(3.0)*core)*uOpacity*(0.45+0.55*vT)','vec3(.75)*core)*uOpacity*smoothstep(.0,.57,vT)')
  section('A.tracePts=A.sim.samples.filter','io.set(A.tracePts)','GolfPlus.startTrace(A,t),')
  change('let v=A.sim.samples.filter(y=>y[0]<=A.playT&&y[8]===1).length;A.traceN=v','')
  change('update(e,t,n=1){let i=Math.min(t,this.points.length,this.max)','update(e,t,n=1,start=0){let i=Math.min(t,this.points.length-start,this.max)')
  change('let h=this.points[c],u=this.points[Math.min(i-1,c+1)],d=this.points[Math.max(0,c-1)]','let h=this.points[start+c],u=this.points[start+Math.min(i-1,c+1)],d=this.points[start+Math.max(0,c-1)]')
  change(',this.geo.attributes.position.needsUpdate=!0,this.geo.attributes.aT.needsUpdate=!0',';for(const key of ["position","aT"]){const a=this.geo.attributes[key];a.clearUpdateRanges();a.addUpdateRange(0,2*i*a.itemSize);a.needsUpdate=true}')
  section(',A.state==="flight"?io.update(Rn,A.traceN,1):','let c=A.skyInfo.sunDir,h=',';GolfPlus.traceFrame(A,io,Rn);')
  // Cada pie despega por separado. Compartir la textura sí, la opacidad no.
  change('this.footShadows=[0,1].map(()=>{let b=new xe(new yn(.17,.4),c)','this.footShadows=[0,1].map(i=>{let b=new xe(new yn(.17,.4),i?c.clone():c)')
  change('this.tPos.y+=e*.25,this.tFov=Math.max(30,this.tFov-e*4)','this.tFov=Math.max(30,this.tFov-e*4)')
  section('else if(this.landCam&&this.flightT>this.cutTime){','else this.tLook.lerp(t,1-Math.exp(-e*5))',
    'else if((this.landCam&&this.flightT>this.cutTime)||(this.putt&&this.flightT>.09))GolfPlus.followBall(this,t,nt);')
  change('holed(e){this.mode="holed";','holed(e){this.mode="holed";if(this.putt&&this._cutDone){this.tLook.copy(e);this.focusTarget=e.clone();return}')

  // Turnos, resultados y efectos.
  change('function Zc(s,e){','function Zc(s,e){PLUS.startHole(s);')
  change('A.stateT>1.6&&(A.onTee=!1,$c(!1))','A.stateT>PLUS.settle()&&PLUS.next()')
  change('A.state==="holed"&&A.stateT>4.2&&!A.scoreShown){','A.state==="holed"&&A.stateT>4.2&&!A.scoreShown&&!PLUS.nextAfterHole()){')
  change('it.scorecard(Kn,A.scores,m,','PLUS.scorecard(m,')
  change('A.scores=[],it.setTotal(0),A.scoreShown=!1','PLUS.restart(),A.scoreShown=!1')
  change('Zc(A.hole+1,!0)},3500)','Zc(A.hole+1,!0)},PLUS.cardTime())')
  after('t=new R(s.end[0],s.end[1],s.end[2]);','PLUS.result(s.result);')
  change('A.strokes++,bn.enabled=!1;let t=!!A.club','A.strokes++,bn.enabled=!1;it.el("shot").classList.remove("show");PLUS.hit(s,e);let t=!!A.club')
  after('let y=m[A.evIdx++];','PLUS.event(y);')
  change('lE(s);let n=nt(','lE(s);PLUS.tick(s);let n=nt(')
 after('Pt.scale.setScalar(Math.min(M,40))',',PLUS.ballShape()')
  change('window.GOLF={ready:!1,','window.GOLF={plus:PLUS,ready:!1,')
  return html
}
