// Oficios previos a la alarma. El reloj de la escolta es independiente
// del de ataque, que sólo avanza cuando Vector recupera el control.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function fade(t,a,b){
 const u=clamp((t-a)/(b-a),0,1)
 return u*u*(3-2*u)
}
const arc=a=>Math.atan2(Math.sin(a),Math.cos(a))
function station(g,u){
 const seed=g.sector.index*5+u.slot*7+g.file.route
 const side=u.anchor===0?g.patrol.flank:u.sign
 const passenger=g.units.find(v=>v.kind==='civil'&&v.sign===side)||
   g.units.find(v=>v.kind==='civil')
 const job=u.kind==='drone'?'sweep':u.kind==='boss'?'power':
   u.kind==='hound'?(seed%2?'trail':'scent'):
   u.gallery?'watch':passenger&&(!u.slot||seed%2)?'control':
   seed%3===0?'relay':seed%3===1?'walk':'watch'
 return {job,side,passenger:job==='control'?passenger:null,
   phase:seed*1.79,notice:.66+(seed%5)*.129,arm:0}
}

// Siempre terminar en la posición de la primera muestra de combate.
// El sabueso orienta el chasis con la velocidad, no con la mirada.
export function onPost(g,u){
 const d=u.duty??=station(g,u)
 const {job,notice,side,phase}=d,t=g.t
 const engage=fade(t,notice+.08,1.87)
 const remain=1-engage
 d.arm=0
 u.run=0
 if(job==='sweep'){
   u.x+=side*.59*Math.sin(1.83*t+phase)*remain
   u.y+=(.23*Math.sin(2.81*t+phase)-.34)*remain
   u.z-=.52*remain
   u.run=.31*remain
 }else if(job==='walk'||job==='trail'){
   const stride=job==='walk'?1.27:1.54
   const time=clamp(t/1.8,0,1)
   u.z-=stride*(1-time)*(1-time)
   u.run=.57*(1-time)
 }else if(job==='control'||job==='relay'){
   // Una señal de alto hacia el pasaje o mano al receptor del casco.
   d.arm=remain*(.91+.09*Math.sin(4.17*t+phase))*(job==='control'?1:-1)
 }
}

// El visor reacciona antes que la base. Al tomar el control ya no hay
// ningún desplazamiento visual que desplace la óptica fuera de su blanco.
export function dutyFacing(g,u,o){
 if(!u.patrolling||g.phase!=='travel'||g.reduced)return null
 const d=u.duty??=station(g,u)
 const {job,notice,side,phase,passenger}=d,t=g.t
 const body=1-fade(t,notice+.08,1.87)
 const eye=1-fade(t,notice,notice+.39)
 const sweep=Math.sin(t*3.47+phase)
 let yaw=0,pitch=0,look=0
 if(job==='control'){
   const to=Math.atan2(passenger.x-u.x,passenger.z-u.z)
   yaw=clamp(arc(to-o.rotation.y),-1.55,1.55)
   pitch=.17+.15*Math.sin(t*4.13)
 }else if(job==='sweep'){
   yaw=.64*side+.41*sweep
   pitch=.48+.19*Math.sin(t*3.81+phase)
 }else if(job==='scent'||job==='trail'){
   yaw=job==='scent'?side*.71:clamp(-o.rotation.y,-.42,.42)
   pitch=(job==='scent'?.49:.27)+.11*Math.cos(t*7.1+phase)
   look=.47*sweep
 }else if(job==='power'){
   pitch=.23
   look=.46*sweep
 }else if(job==='walk'){
   yaw=-o.rotation.y
   look=.64*side+.18*sweep
 }else{
   yaw=side*(job==='relay'?.73:1.19)
   pitch=job==='relay'?.135:.06+.11*sweep
   look=.38*sweep
 }
 o.rotation.y+=body*yaw
 d.head=pitch*eye
 d.look=clamp(eye*look+(eye-body)*yaw,-.81,.81)
 return d
}
