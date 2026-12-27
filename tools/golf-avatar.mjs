// Puente entre el paquete original de Golf y la captura de postura.
// Los anclajes son únicos para detectar cambios al importar otra exportación.
export function integrateAvatar(source,tracker){
  let html=source
  function index(token){
    const i=html.indexOf(token)
    if(i<0||html.lastIndexOf(token)!==i)throw Error('Revisá el avatar de Golf en '+token)
    return i
  }
  function change(from,to){
    const i=index(from)
    html=html.slice(0,i)+to+html.slice(i+from.length)
  }
  function section(start,end,to){
    const i=index(start),j=index(end)
    if(j<=i)throw Error('Se movió '+end)
    html=html.slice(0,i)+to+html.slice(j)
  }

  // El original intentaba convertir una reflexión en un cuaternión. Usar
  // una base dextrógira, con la punta hacia afuera y la cara hacia el hoyo.
  change('i=t.lie,r=new _t(-Math.sin(i),-Math.cos(i),0)','i=t.lie,r=new _t(Math.sin(i),Math.cos(i),0)')
  section('x.position.y=0,n.add(x);let g;if(s==="wood"||s==="hybrid")','n.traverse(v=>{v.isMesh&&(v.castShadow=!0,v.receiveShadow=!0)});let m=g.clone()',`
    x.position.y=.026
    n.add(x)
    const face=GolfTracking.createClubHead($n,s,e,c),g=face.position
    `)
  change('lie:i,faceLocal:m,kind:s','lie:i,faceLocal:m,kind:s,face')
  change('chrome:new ot({color:15132394,metalness:1,roughness:.14})',
    'chrome:new ot({color:0xe6e9eb,metalness:.84,roughness:.22})')
  change('faceMetal:new ot({color:9277590,metalness:1,roughness:.35})',
    'faceMetal:new ot({color:0xbac2c7,metalness:.78,roughness:.32})')
  change('grooves:new ot({color:6974834,metalness:1,roughness:.5})',
    'grooves:new ot({color:0x2b3237,metalness:.68,roughness:.52})')
  change('this.kind=Hw(e);for(let t in this.clubs)',
    'this.kind=Hw(e);this.clubs[this.kind].face.rotation.x=-Hn.degToRad(e.loft);for(let t in this.clubs)')
  section('!i&&this.kind!=="wood"&&c.addScaledVector(this.T,.08)','let x=this.hoselAddr.clone().addScaledVector(c,n.len-.055)',`
    const [h,u,d]=Bd(c,this.T)
    this.Qaddr=js(h,u,d)
    const loft=-n.face.rotation.x
    const normal=this.T.clone().multiplyScalar(Math.cos(loft)).addScaledVector(Ot,Math.sin(loft))
    this.hoselAddr=e.clone().addScaledVector(normal,-xi.R).sub(n.faceLocal.clone().applyQuaternion(this.Qaddr))
    `)
  change('clubState(e){let t=this.clubs[this.kind]', 'clubState(e,impact=false){let t=this.clubs[this.kind]')
  change('return{qc:a,shaft:l,hosel:c,lead:o,trail:h}',`
    if(!impact&&Math.abs(e)<.22){
      const gap=-.006*(1-Hn.smootherstep(Math.abs(e),0,.22))
      for(const point of [o,h,c])point.addScaledVector(this.T,gap)
    }
    return{qc:a,shaft:l,hosel:c,lead:o,trail:h}`)
  change('l=this.clubState(e),c=this.clubs[this.kind]','l=this.clubState(e,n.impact),c=this.clubs[this.kind]')

  // Ambos puños giran con la vara. El original aplicaba el cuaternión de la
  // mano izquierda sobre this.T y rotaba la base del personaje en cada cuadro.
  change('this.L={thigh:.45,shin:.45,upper:.29,fore:.265}','this.L={thigh:.45,shin:.45,upper:.32,fore:.29}')
  change('(a?.85:this.kind==="wood"?.68:.76)','(a?.975:this.kind==="wood"?.73:this.kind==="wedge"?.94:.875)')
  change('p=a?.08:.13','p=this.kind==="wood"?.145:.22')
  change('.addScaledVector(r,-.1-(a?0:.05))','.addScaledVector(r,a?-.1:-.065)')
  change('.addScaledVector(i,d),g=new wt()', '.addScaledVector(i,d+(a?.035:.075)),g=new wt()')
  change('let h=a?e*.15:Hn.clamp(e*.5','let h=(n.body?.turn||0)+(a?e*.15:Hn.clamp(e*.5')
  change(',-1.65,1.75),u=a?0:Hn.clamp(e*.24',',-1.65,1.75)),u=(n.body?.turn||0)*.45+(a?0:Hn.clamp(e*.24')
  change(',-.75,1.3),d=a?0:e>0?',',-.75,1.3)),d=(n.body?.sway||0)+(a?0:e>0?')
  change('*.06:e*.015,f=','*.06:e*.015),f=(n.body?.tilt||0)+')
  change('1.06-p*.5','1.06-p*.5-(n.body?.bend||0)')
  section('let he=(gt,ve)=>{let It=(ve?i:i.clone().negate())','ee=gt.clone().add(new _t(.02,0,.085)',`
let he=(gt,ve)=>{
 let Se=l.qc.clone().multiply(new wt().setFromAxisAngle(Ot,ve?-1.27:-2.48)),`)
  change('this.handL.position.copy(l.lead)',`
this.constrainGrip(l,D,U,Q.wrist,pe.wrist,y);
c.group.position.copy(l.hosel);
this.handL.position.copy(l.lead)`)
  // Proyectar el conjunto palo + puños sobre el alcance de los dos brazos
  // antes de calcular los codos. Se conservan las longitudes de los huesos.
  change('}breathe(e){let t=1+.012',`}
constrainGrip(club,left,right,first,second,spine){
 // En el remate la bisagra del palo sigue su plano, pero las manos se
 // elevan con el giro del pecho. Resolver ambas a la vez evita atravesar
 // el cuerpo o separar el grip del palo. En el impacto no hay corrección.
 const shift=new _t(),theta=this.theta,r=Math.abs(theta)
 if(this.kind!=='putter'&&r>.12){
  const lat=left.clone().sub(right).normalize()
  const front=new _t().crossVectors(lat,spine).normalize()
  const out=theta>0,blend=Hn.smootherstep(r,.12,1.24)
  const lift=Hn.smootherstep(r,.42,2.78)
  const side=(out?1:-1)*(.128+.052*lift)
  const high=-.315+(out?.478:.403)*lift
  const away=.35-.057*lift
  const target=left.clone().lerp(right,.5)
    .addScaledVector(lat,side).addScaledVector(spine,high).addScaledVector(front,away)
  shift.copy(target).addScaledVector(first,-.5).addScaledVector(second,-.5).multiplyScalar(blend)
 }
 const delta=new _t(),reach=(this.L.upper+this.L.fore)*.987
 const fit=(shoulder,wrist)=>{
  delta.copy(wrist).add(shift).sub(shoulder)
  const d=delta.length()
  if(d<=reach)return false
  shift.addScaledVector(delta,reach/d-1)
  return true
 }
 for(let j=0;j<8;j++){
  const moved=fit(left,first)
  if(!fit(right,second)&&!moved)break
 }
 for(const point of [club.hosel,club.lead,club.trail,first,second])point.add(shift)
}
breathe(e){let t=1+.012`)

  // Base del pie derecho. En la terminación gira sobre la punta de la
  // suela visible (z=.213, tobillo en .0153), no sobre el centro del pie.
  // El talón se despega después del golpe. El putt conserva ambos apoyos.
  change('a?0:e>0?Math.min(e,1.2)*.06:e*.015',
    'a?0:.106*Hn.smootherstep(e,0,2.05)-.038*Hn.smootherstep(-e,0,2.36)')
  section('let fe=a?0:Hn.clamp((e-.4)/1.2,0,1)','je=zd(oe,Je,this.L.thigh',`
   let fe=a?0:Hn.smootherstep(e,.22,2.17),roll=fe*.68
   const planted=r.clone().addScaledVector(i,-.1).normalize()
   const forward=r.clone().addScaledVector(i,-.1-.43*fe).normalize()
   const toe=.213-.0153
   const Je=de.clone().addScaledVector(Ot,.085),
    Ue=Ae.clone().addScaledVector(planted,toe)
     .addScaledVector(forward,.085*Math.sin(roll)-toe*Math.cos(roll))
     .addScaledVector(Ot,.085*Math.cos(roll)+toe*Math.sin(roll)),
   `)
  change('B=r.clone().addScaledVector(i,-.1+fe*.6).normalize()','B=forward')
  change('crossVectors(Ot,B).normalize(),-fe*.9),[,,]', 'crossVectors(Ot,B).normalize(),roll),[,,]')
  change('crossVectors(Ot,B).normalize(),-fe*.9);this.shoeR', 'crossVectors(Ot,B).normalize(),roll);this.shoeR')

  // No convertir el movimiento de fondo en un tiro si Pose deja de responder.
  section('var bv={nose:0,lSh:11','Wd=class{constructor(){this.charging',tracker+'\nvar ')
  change('bn=new Wd,zt=null,Rv=', 'bn=new Wd,Rv=')
  change('zt&&zt.arm(!1),at&&at.arm(!1)','at&&at.arm(!1)')
  // Presentar al jugador antes de aceptar la postura. La interpolación del
  // sobrevuelo podía seguir durante la subida, sobre todo a pocos FPS.
  change('mt.address(A.ball,A.aim,e,s),tf()', 'mt.address(A.ball,A.aim,e,s||!!at?.ok),tf()')
  change('else if(l==="tv")this.tPos.copy(a)',`else if(l==="third"&&at?.ok){
    this.tPos.copy(e).addScaledVector(i,n?-3.45:-4.35).addScaledVector(r,n?.92:1.16)
    this.tPos.y=e.y+(n?1.38:1.67)
    this.tLook.copy(e).addScaledVector(i,n?5:13).addScaledVector(r,-.5)
    this.tLook.y=e.y-(n?.46:1.25)
    this.tFov=n?45:40
    this.focusTarget=a.clone().add(new ln(0,1,0))
  }else if(l==="tv")this.tPos.copy(a)`)
  change('zt&&zt.update(e,s),rE(s)','rE(s)')
  change('zt?"SWING \\xB7 quieto para armar":','')
  html=html.replaceAll('let n=at||zt;','let n=at;')
  section('async function sE(){let s=document.getElementById("camCv")','var Kd=null,Wc=0;',`
function canSwing(){
 return A.state==="address"&&!A.swing.anim&&!bn.charging&&!A.aimKey
}
async function sE(){
 const panel=document.getElementById("cam")
 const retry=document.getElementById("retryPose")
 retry.hidden=true
 panel.style.display="block"
 it.camState("Iniciando seguimiento…","#ffd65a")
 const camera=at=new GolfTracking.GolfCamera(document.getElementById("camCv"),Sv,Vw)
 camera.onFailure=()=>{
  if(camera!==at)return
  at=null
  panel.style.display="none"
  it.showGestureHelp(false)
  retry.hidden=false
  it.banner("Sin cámara","Podés jugar con Espacio o clic",3200)
 }
 retry.onclick=()=>{if(!at)sE()}
 camera.onSwing=shot=>{
  if(!canSwing())return
  const from=Math.min(0,A.swing.theta)
  const dur=Math.min(.095,Math.max(.012,-from/shot.speed))
  A.swing.anim={phase:"down",t:0,from,dur,shot,tracked:true}
  bn.enabled=false
 }
 camera.onAim=(dir,dt)=>{if(canSwing())ym(dir*dt*.35)}
 camera.onGesture=cmd=>{
  if(A.title||bn.charging||A.swing.anim&&A.state==="address")return
  if(A.state==="intro"){Mm();return}
  if(cmd==="camera")Uv()
  else if(canSwing())_m(cmd==="clubUp"?-1:1)
 }
 try{
  await camera.start()
  if(camera.closed)return false
  it.showGestureHelp(true)
  it.camState("Manos juntas, abajo","#fff")
  return true
 }catch{camera.fail();return false}
}
window.addEventListener("pagehide",()=>{at?.close()})
window.addEventListener("pageshow",event=>{if(event.persisted&&at?.closed)at.onFailure()})
`)
  change('<body>','<body><button id="retryPose" type="button" hidden>Reintentar cámara</button>')
  change('body #gl,#golfPad{',`#retryPose{position:fixed;right:2.2vw;bottom:calc(9em + env(safe-area-inset-bottom));z-index:6;background:#11251dea;color:white;border:1px solid #ffffff50;border-radius:2em;font:600 14px system-ui;padding:10px 14px}
body:has(#title) #retryPose{display:none}
body #camState{line-height:1.3;max-width:96%;letter-spacing:.02em;font-size:clamp(11px,.95vw,18px)}
body #gl,#golfPad{`)
  section('A.stateT>.8&&!at.armed&&!A.swing.anim&&at.arm','}else if(A.state==="flight"){A.playT+=s',`
 const manual=bn.charging||A.aimKey||A.swing.anim&&!A.swing.anim.tracked
 if(manual&&at.armed)at.arm(false)
 if(A.stateT>.55&&!at.armed&&canSwing())at.arm(true,!!A.club.putter)
 it.camState(manual?"Control manual":at.hint,at.state==="ready"?"#8aff9c":at.state==="back"?"#ffda69":"#fff")
 if(!manual&&!A.swing.anim){
  const range=A.club.putter?.55:2.6
  it.setMeter(Math.max(0,-A.swing.theta)/range,at.state==="ready"?"¡LISTO!":at.state==="swing"?"BAJADA":"SUBIDA")
 }
}`)

  // El vector de entrada ya está filtrado en tiempo de video. Interpolar en el
  // render y pasar por theta cero antes de iniciar la física de la pelota.
  change('r=l.from*(1-c*c*(.4+.6*c))','r=l.from*(l.tracked?1-c:1-c*c*(.4+.6*c))')
  change('e.anim={phase:"follow",t:0,from:0,power:h.power},wm(h),e.anim={phase:"follow",t:0,from:0,power:h.power}',
    'wm(h),e.anim={phase:"follow",t:0,power:h.power,tracked:l.tracked,peak:0}')
  section('let c=Math.min(1,l.t/(t?.5:.55))','if(e.freeze!==void 0&&(r=e.freeze),e.theta=r,cn.ball)',`
 const elapsed=Math.min(1,l.t/(t?.5:.55))
 const normal=(t?Math.max(.12,i*l.power):i*(.55+.45*Math.min(1,l.power)))*(1-(1-elapsed)**3)
 if(l.tracked){
  if(o&&at.state==="fired"&&l.t<1.2)l.peak=Math.max(l.peak,at.theta)
  const finish=Math.max(l.peak,normal*(t?.72:.55))
  r+=(finish-r)*(1-Math.exp(-s*28))
 }else r=normal
}
}else if(A.state==="address"){
 if(bn.charging)r=n*bn.power
 else if(at?.ok){
  const target=o&&!at.gesture?at.theta:0
  r+=(target-r)*(1-Math.exp(-s*(o&&!at.gesture?42:10)))
 }else{
  const wave=t?0:(Math.sin(A.stateT*2.4)*.5+.5)*Math.max(0,Math.sin(A.stateT*.55))*.22
  r+=(-wave-r)*(1-Math.exp(-s*6))
 }
 r=Hn.clamp(r,t?-.65:-2.8,t?.65:2.85)
}
`)
  change('cn.pose(r,s,c),cn.breathe(A.stateT)',`
 const body=e.body??={turn:0,tilt:0,sway:0,bend:0}
 const useBody=o&&!at.gesture&&!bn.charging&&(A.state==="address"||e.anim?.tracked&&A.stateT<1)
 for(const key in body)body[key]+=((useBody?at.body[key]:0)-body[key])*(1-Math.exp(-s*22))
 const weight=Math.min(1,Math.abs(r)*3)
 c.body={turn:body.turn*weight,tilt:body.tilt*weight,sway:body.sway*weight,bend:body.bend*weight}
 c.impact=!!e.anim
 cn.pose(r,s,c),cn.breathe(A.stateT)`)
  change('Ambas manos arriba: cambiar','Manos separadas arriba: cambiar')
  change('present:at.present,state:at.state','present:at.present,state:at.state,theta:at.theta,armed:at.armed,hint:at.hint,frames:at.frames')
  return html
}
