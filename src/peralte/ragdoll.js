// Ragdoll activo en el sistema de la calzada (+Z hacia atrás). La traslación
// del conjunto pertenece a la carrera. Las articulaciones conservan el impulso
// relativo. Una unidad es un metro y la masa está en kg.
const hz=120,dt=1/hz
export const pad=.052
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))

function create(f){
  const nodes=[],links=[],arms=[],frames=[]
  const edge=f.kind==='edge',side=f.side,k=clamp(f.speed/18,.5,1.48)
  const tuck=f.tuck, hip=.78-.19*tuck, shoulder=1.16-.315*tuck
  function point(name,mass,r,x,y,z,vx,vy,vz){
    const p={name,w:1/mass,r,x,y,z,ox:x-vx*dt,oy:y-vy*dt,oz:z-vz*dt}
    nodes.push(p)
    return p
  }
  function link(a,b,min,max=min){links.push({a,b,min,max})}
  // Cabeza, cintura escapular y pelvis. Las diagonales limitan la torsión
  // sin fijar un ángulo de caída ni bloquear la rotación del tronco.
  const sway=side*(edge?.86:.32)*k
  const head=point('head',5,.161,0,shoulder+.18,-.175,sway,-.36,-1.42*k)
  for(const d of [-1,1]){
    const lead=d===side,roll=lead?1:-1
    const a=point('shoulder'+d,13,.116,d*.188,shoulder,0,sway,-.53-roll*(edge?.89:.34),-1.13*k)
    const b=point('hip'+d,10,.12,d*.132,hip,Math.sqrt(.52**2-(shoulder-hip)**2),0,.11,-.27*k)
    const knee=point('knee'+d,5,.081,d*.162,hip*.56,b.z-.294,.34*d,-.1,.41*k)
    const foot=point('foot'+d,2,.079,d*.078,.144,b.z+.029+.157*d,.27*d,.86,1.32*k)
    const elbow=point('elbow'+d,2,.076,.486*d,shoulder-.189,.028,.52*d,-.91,-1.15*k)
    const hand=point('hand'+d,1,pad,.53*d,shoulder-.423,-.286,-.58*d,lead?-1.63:-.52,-2.57*k)
    link(a,head,.294,.325)
    link(a,b,.52);link(b,knee,.444);link(knee,foot,.433);link(b,foot,.38,.863)
    link(a,elbow,.354);link(elbow,hand,.396);link(a,hand,.235,.743)
    link(head,hand,.32,1);link(head,elbow,.29,.7)
    arms.push({d,lead,a,b,knee,foot,elbow,hand})
  }
  const [l,r]=arms
  link(l.a,r.a,.376);link(l.b,r.b,.264)
  link(l.a,r.b,.584,.62);link(r.a,l.b,.584,.62)
  link(l.knee,r.knee,.19,.62);link(l.foot,r.foot,.15,.86)
  link(l.hand,r.hand,.28,1.14)
  const contacts=[]
  function snapshot(){
    const data={}
    for(const p of nodes)data[p.name]={x:p.x,y:p.y,z:p.z}
    frames.push(data)
  }
  snapshot()
  function step(){
    const t=frames.length*dt
    for(const p of nodes){
      const dx=p.x-p.ox,dy=p.y-p.oy,dz=p.z-p.oz
      p.down=-dy*hz
      p.ox=p.x;p.oy=p.y;p.oz=p.z
      p.x+=dx*.989;p.y+=dy*.996-9.81*dt*dt;p.z+=dz*.989
    }
    // Reflejo de protección. Fuerzas limitadas, que ceden a medida que el
    // peso comprime el codo. Las rodillas se deslizan y los pies se levantan.
    const cx=(l.a.x+r.a.x)*.5,cy=(l.a.y+r.a.y)*.5,cz=(l.a.z+r.a.z)*.5
    function muscle(p,axis,ref,goal,stiffness,damping){
      const prev='o'+axis
      const v=p[axis]-p[prev]-(ref[axis]-ref[prev])
      p[axis]+=clamp((goal-p[axis])*stiffness*dt*dt-v*damping*dt,-.004,.004)
    }
    muscle(head,'x',l.a,cx+sway*.033,180,16)
    muscle(head,'y',l.a,cy+.143,145,14)
    muscle(head,'z',l.a,cz-.176,182,16)
    for(const {d,a,b,knee,foot,elbow,hand,lead} of arms){
      // La palma que soporta el primer impacto se recoge antes.
      const push=clamp((t-(lead?.79:.98))*2.4,0,1)
      const reach=(lead?.647:.723)-push*(lead?.164:.093)
      if(push>0&&hand.hit){
        // Par de extensión sobre un brazo con apoyo. El codo flexionado
        // levanta el pecho y deja de empujar al alcanzar la extensión.
        const effort=push*clamp(17.5-72*(a.y-.27)-12*(a.y-a.oy)*hz,0,22)
        a.y+=effort*dt*dt
        elbow.y+=effort*.85*dt*dt
        hand.y-=effort*dt*dt
      }
      const brace=hand.y>pad+.001
      muscle(hand,'x',a,cx+d*((lead?.213:.252)+.025*k+.039*push),brace?184:127,15)
      muscle(hand,'z',a,cz-reach,brace?232:129,18)
      hand.y-=(lead?6:3)*dt*dt
      muscle(elbow,'x',a,cx+d*(lead?.452:.413),131,13)
      muscle(elbow,'z',a,cz-.25+push*.134,116,14)
      const fold=!lead?(edge?1:.63)*clamp((t-.18)*5,0,1):0
      if(fold&&knee.y<.12&&t<.49)foot.y+=dt*dt*fold*12
      muscle(knee,'x',b,b.x+d*(.088+fold*.302),105,9)
      muscle(knee,'z',b,b.z+.419-fold*.276,104,9)
      muscle(foot,'z',b,b.z+.829-fold*.348,103,9)
      muscle(foot,'x',b,b.x+d*(.15+.23*fold)-sway*.24,47,6)
    }
    // Verlet + proyección de restricciones de distancia y contactos
    // unilaterales. Se reparte la corrección por masa inversa.
    for(let n=0;n<10;n++){
      for(const {a,b,min,max} of links){
        const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
        const len=Math.sqrt(x*x+y*y+z*z)||1e-9
        if(len>=min&&len<=max)continue
        const error=(len-clamp(len,min,max))/(len*(a.w+b.w))
        const u=a.w*error,v=b.w*error
        a.x+=x*u;a.y+=y*u;a.z+=z*u
        b.x-=x*v;b.y-=y*v;b.z-=z*v
      }
      for(const p of nodes)if(p.y<p.r)p.y=p.r
    }
    for(const p of nodes)if(p.y<=p.r+.00025){
      p.y=p.r
      const impact=Math.max(0,p.down),palm=p===l.hand||p===r.hand
      if(palm&&!p.hit){
        p.hit=true
        contacts.push({t,side:p===l.hand?-1:1,impact})
      }
      // Rozamiento de Coulomb en el plano de apoyo y restitución pequeña.
      const dx=p.x-p.ox,dz=p.z-p.oz
      const friction=Math.min(1,(palm?.22:.47)*(impact+9.81*dt)*dt/(Math.hypot(dx,dz)||1e-9))
      p.ox+=friction*dx;p.oz+=friction*dz
      p.oy=p.y-(impact>.6?impact*dt*(palm?.025:.106):0)
    }
    snapshot()
  }
  function sample(age){
    const at=clamp(age*hz,0,200),i=Math.floor(at),u=at-i
    while(frames.length<=i+1)step()
    const a=frames[i],b=frames[i+1],pose={}
    for(const {name} of nodes){
      const p=a[name],q=b[name]
      pose[name]={x:p.x+(q.x-p.x)*u,y:p.y+(q.y-p.y)*u,z:p.z+(q.z-p.z)*u}
    }
    return pose
  }
  return {sample,contacts}
}
// El historial de una caída vive exactamente lo que vive su repetición.
// La primera visualización y el rebobinado usan los mismos pasos a 120 Hz.
const rigs=new WeakMap()
export function physics(f){
  if(!rigs.has(f))rigs.set(f,create(f))
  return rigs.get(f)
}
