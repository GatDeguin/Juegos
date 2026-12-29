// Física a 240 Hz. La bola rueda con fricción de Coulomb en el punto de contacto; los palos chocan en Rapier.
export const DT=1/240,LW=1.0541,GW=.235,HP=18.288,IN=.0254,G=9.81;
export const RB=.10795,RC=.0635;
export const LUGARES=(()=>{const s=12*IN,q=s*Math.sqrt(3)/2,o=[];for(let i=0;i<4;i++)for(let j=0;j<=i;j++)o.push([(j-i/2)*s,HP+i*q]);return o})();
export const BOLAS={
  caucho:{n:'Caucho',agarre:.42,k:.40,m:6.4,d:'Va derecho. Para rematar palos sueltos.'},
  granate:{n:'Granate',agarre:.78,k:.36,m:6.4,d:'Uretano. Dobla temprano y parejo.'},
  corrientes:{n:'Corrientes',agarre:1.0,k:.335,m:6.8,d:'Reactiva. Patina largo, engancha tarde y entra fuerte.'},
  marea:{n:'Marea',agarre:1.14,k:.325,m:6.8,d:'Reactiva de garra. Para pistas con mucho aceite.'},
  jade:{n:'Jade',agarre:.92,k:.35,m:6.1,d:'Equilibrada. La que perdona.'},
  chica:{n:'Chica',agarre:.6,k:.4,m:1.6,d:'Sin agujeros. Entra en la palma.'}};
export const NT=39,NF=60;
export class Aceite{
  constructor(tipo='social'){this.g=new Float32Array(NT*NF);this.tipo=tipo;this.pintar()}
  pintar(){const t=this.tipo,L=t==='deporte'?39:t==='salina'?33:40;for(let f=0;f<NF;f++)for(let b=0;b<NT;b++){const d=Math.abs(b-19)/19;let w=t==='deporte'?1-.22*d:1-Math.min(1,Math.max(0,(d-.52)/.34))*.88;let l=f<L-8?1:Math.max(0,1-(f-(L-8))/9);if(t==='salina')w*=.82;this.g[f*NT+b]=w*l}this.version=(this.version||0)+1}
  en(x,y){const b=(x+LW/2)/LW*NT-.5,f=y/.3048-.5,b0=Math.floor(b),f0=Math.floor(f),u=b-b0,v=f-f0,c=(i,j)=>i<0||i>=NT||j>=NF?0:this.g[Math.max(0,j)*NT+i];return (c(b0,f0)*(1-u)+c(b0+1,f0)*u)*(1-v)+(c(b0,f0+1)*(1-u)+c(b0+1,f0+1)*u)*v}
  gastar(tr,fz=1){
    let lleva=0,ultimo=-1
    for(const [x,y,fase] of tr){
      if(fase==='aire'||fase==='canaleta')continue
      const b=(x+LW/2)/LW*NT-.5,f=Math.floor(y/.3048)
      if(f<0||f>=NF||Math.abs(x)>LW/2||f===ultimo)continue
      ultimo=f
      // Una huella continua por franja. El aceite se recoge en el centro
      // húmedo y se deposita más adelante, sólo mientras quede en la bola.
      for(let i=Math.max(0,Math.floor(b)-1);i<=Math.min(NT-1,Math.ceil(b)+1);i++){
        const j=f*NT+i,w=fz*Math.exp(-.84*(i-b)**2)
        const delta=this.g[j]>.15?-this.g[j]*.017*w:Math.min(lleva,.012*w)
        this.g[j]+=delta;lleva-=delta
      }
    }
    if(ultimo>=0)this.version++
  }
}
// El gesto expresa el esfuerzo para la bola de referencia. A igual trabajo,
// la velocidad de salida depende de la masa acoplada de brazo y bola. Las
// rpm dependen además de la inercia que la muñeca debe vencer al final.
export function entrega({v=7.7,rpm=200,eje=30,alto=0,chico=false,bola='corrientes'}){
  const b=chico?BOLAS.chica:BOLAS[bola],R=chico?RC:RB
  const carga=chico?1:Math.sqrt((6.8+2.1)/(b.m+2.1))
  const giro=chico?1:Math.sqrt((6.8*.335+.55)/(b.m*b.k+.55))
  const velocidad=v*carga
  const fuerza=Math.max(0,Math.min(1,(velocidad-5.6)/4.6))
  const elevacion=Math.max(-.018,Math.min(.135,alto))
  const z=R+(chico?.051:.058)+.023*fuerza+elevacion
  const vz=-.27+.52*fuerza+2.4*elevacion
  const tiempo=.337*Math.sqrt((b.m+2.1)/(chico?3.7:8.9))*(chico?.87:1)*Math.sqrt(7.7/v)
  return {v:velocidad,rpm:rpm*giro,eje,z,vz,tiempo,bola,chico}
}
// Velocidades ya físicas. El eje se mide desde la dirección de avance,
// de modo que un tiro recto a una esquina no recibe efecto lateral.
export function giroInicial({ang=0,eje=30,rpm=200,chico=false}){
  const e=(eje-ang)*Math.PI/180,w=rpm*2*Math.PI/60
  const inclinacion=(chico?.08:.21)*Math.sin(eje*Math.PI/180),plano=w*Math.cos(inclinacion)
  return {wx:-plano*Math.cos(e),wy:-plano*Math.sin(e),wz:w*Math.sin(inclinacion)}
}
export function lanzar({x=0,v=8,ang=0,rpm=200,eje=30,z=.13,vz=0,bola='corrientes',chico=false,y=.05,viento=0}){
  const R=chico?RC:RB,a=ang*Math.PI/180
  return {x,y,z:Math.max(R,z),vx:v*Math.sin(a),vy:v*Math.cos(a),vz,
    ...giroInicial({ang,eje,rpm,chico}),
    R,b:chico?BOLAS.chica:BOLAS[bola],canaleta:0,t:0,golpe:0,fase:'aire',viento,desl:0}
}
// Envolvente del centro de una esfera sobre la misma elipse de la malla.
// Tabulada una vez por radio para no resolver el contacto en cada predicción.
function perfilCanal(R){
  const h=new Float64Array(257)
  for(let i=0;i<h.length;i++){
    const x=i*GW/512
    h[i]=-1
    for(let j=0;j<=256;j++){
      const t=j*Math.PI/512,d=x-GW/2*Math.cos(t)
      if(Math.abs(d)<R)h[i]=Math.max(h[i],Math.sqrt(R*R-d*d)-(j?.004+.085*Math.sin(t):0))
    }
  }
  return h
}
const canales=[perfilCanal(RB),perfilCanal(RC)]
function canal(s){
  const {R,canaleta:lado}=s,c=lado*(LW+GW)/2,h=canales[+(R===RC)]
  s.vz-=G*DT
  s.x+=s.vx*DT;s.z+=s.vz*DT
  const limite=GW/2-R
  if(Math.abs(s.x-c)>limite&&s.vx*(s.x-c)>0&&Math.abs(s.x)>Math.abs(c)){
    s.x=c+lado*limite
    s.vx*=-.34
  }
  const u=Math.min(256,Math.abs(s.x-c)*512/GW),i=Math.min(255,Math.floor(u))
  const suelo=h[i]+(h[i+1]-h[i])*(u-i)
  if(s.z<=suelo){
    const pendiente=(h[i+1]-h[i])*512/GW*Math.sign(s.x-c)
    const nz=1/Math.hypot(1,pendiente),nx=-pendiente*nz
    const v=Math.max(0,-s.vx*nx-s.vz*nz)
    if(v>.28)s.golpe=v
    s.z=suelo
    const J=v*(s.golpe?1.19:1)
    s.vx+=nx*J;s.vz+=nz*J
    rozar(s,nx,nz,.24*J)
    s.vx*=1-2.6*DT
    s.vy=Math.max(0,s.vy-.31*DT)
  }
  s.y+=s.vy*DT
  s.fase='canaleta';s.aceite=0
  return s
}
// Impulso tangencial por unidad de masa. La velocidad del punto de contacto
// incluye el giro. El límite estático impide invertir el deslizamiento.
function rozar(s,nx,nz,limite){
  const {R,b}=s
  const u=s.vx*nz-s.vz*nx-s.wy*R,v=s.vy+(s.wx*nz-s.wz*nx)*R
  const L=Math.hypot(u,v),k=1+1/b.k
  const j=Math.min(limite,L/k),a=L>0?-j/L:0
  s.vx+=a*u*nz;s.vz-=a*u*nx;s.vy+=a*v
  const w=a/(b.k*R)
  s.wx+=w*v*nz;s.wy-=w*u;s.wz-=w*v*nx
  s.desl=Math.max(0,L-j*k)
}
export function pasoBola(s,ac){
  const {R,b}=s
  s.golpe=0;s.t+=DT
  if(s.canaleta)return canal(s)
  if(s.viento)s.vx+=s.viento*DT*(R<.08?2.2:1)*.5
  // Separar el vuelo dentro del paso de 1/240 s. En el primer apoyo
  // el impulso de la pista sólo puede actuar a partir del instante de cruce.
  const h=Math.max(0,s.z-R)
  let resto=DT
  if(h>0||s.vz>0){
    const velocidad=Math.sqrt(s.vz*s.vz+2*G*h)
    const vuelo=Math.min(DT,(s.vz+velocidad)/G)
    s.x+=s.vx*vuelo;s.y+=s.vy*vuelo
    s.z=Math.max(R,s.z+s.vz*vuelo-.5*G*vuelo*vuelo)
    s.vz-=G*vuelo
    resto-=vuelo
  }
  if(resto>0){
    const v=Math.max(0,-s.vz)
    if(v>.25)s.golpe=v
    s.vz=s.golpe?v*(R===RC?.235:.19):0
    s.z=R
    // Promediar el aceite sobre el ancho de la huella. La película reduce
    // la tracción al patinar y el material manda en el tramo seco.
    const ancho=R*.106
    const oil=s.aceite=ac?.en?(.6*ac.en(s.x,s.y)+.2*(ac.en(s.x-ancho,s.y)+ac.en(s.x+ancho,s.y))):0
    const patina=Math.hypot(s.vx-s.wy*R,s.vy+s.wx*R)
    const adherencia=1+.14/(1+patina*patina)
    s.mu=(.034*oil+(1-oil)*.202*b.agarre)*adherencia
    const J=v+s.vz+(s.golpe?0:G*resto)
    rozar(s,0,1,s.mu*J)
    // La torsión sólo disipa energía en contacto. El radio efectivo de la
    // mancha es pequeño respecto del radio de la bola.
    s.wz-=Math.sign(s.wz)*Math.min(Math.abs(s.wz),.064*s.mu*J/(b.k*R))
    if(s.desl>1e-7)s.fase=oil>.35?'patina':'engancha'
    else{
      const V=Math.hypot(s.vx,s.vy)
      const freno=(.038+.036*b.agarre)*(1-.32*oil)
      const k=V>0?Math.max(0,1-freno*resto/V):0
      s.vx*=k;s.vy*=k;s.wx=-s.vy/R;s.wy=s.vx/R
      s.fase='rueda'
    }
    s.x+=s.vx*resto;s.y+=s.vy*resto
    if(s.golpe){s.z+=s.vz*resto-.5*G*resto*resto;s.vz-=G*resto}
  }else{s.fase='aire';s.desl=0}
  if(Math.abs(s.x)>LW/2&&s.y<17.9)s.canaleta=Math.sign(s.x)
  return s
}
export function trayectoria(t,ac,cada=6){const s=lanzar(t),P=[];let i=0;while(s.y<17.9&&s.t<9){pasoBola(s,ac);if(i++%cada===0)P.push([s.x,s.y,s.fase])}return {fin:s,puntos:P,entrada:Math.atan2(-s.vx,s.vy)*180/Math.PI,x:s.x,canaleta:!!s.canaleta}}
// La ayuda y los rivales prueban la misma pista. A partir de la suelta
// no se cambia la posición ni la rotación para corregir el rumbo.
export function apuntar(x,objetivo,salida,aceite,probarTablas=false){
  const lado=Math.sign(salida.eje)||1
  const tablas=probarTablas?[x,0,-.16*lado,-.29*lado,-.4*lado]:[x]
  let mejor,coste=Infinity
  for(const inicio of tablas){
    let a=-5,b=5
    const t={...salida,x:inicio}
    for(let i=0;i<16;i++){
      t.ang=(a+b)*.5
      const q=trayectoria(t,aceite,999)
      if((q.canaleta?q.fin.canaleta*2:q.x)<objetivo)a=t.ang
      else b=t.ang
    }
    const ang=t.ang=(a+b)*.5
    if(!probarTablas)return {x:inicio,ang}
    // Con mucho giro, la búsqueda puede converger justo al borde entre
    // canaleta y retorno. Validar la línea por dentro de la pista.
    const q=trayectoria(t,aceite,10)
    const margen=LW/2-Math.max(...q.puntos.map(p=>Math.abs(p[0])))
    const error=(q.canaleta?2:0)+Math.abs(q.x-objetivo)+Math.max(0,.052-margen)
    if(error<coste){mejor={x:inicio,ang};coste=error}
    if(coste<.002)break
  }
  return mejor
}
const perfil=(()=>{const h=[0,.4,.75,2.25,3.375,4.5,5.875,7.25,8.625,9.375,10,10.875,11.75,12.625,13.5],d=[2.0,2.25,2.828,3.906,4.51,4.766,4.563,3.703,2.472,1.965,1.797,1.87,2.094,2.406,2.547];
  return z=>{const q=z/IN;if(q>=13.5)return Math.sqrt(Math.max(0,1-((q-13.5)/1.5)**2))*1.273*IN;let i=0;while(i<h.length-2&&q>h[i+1])i++;const m=k=>{if(k===0||k===h.length-1)return k?(d[k]-d[k-1])/(h[k]-h[k-1]):(d[1]-d[0])/(h[1]-h[0]);const a=(d[k]-d[k-1])/(h[k]-h[k-1]),b=(d[k+1]-d[k])/(h[k+1]-h[k]);return a*b<=0?0:2*a*b/(a+b)},t=(q-h[i])/(h[i+1]-h[i]),H=h[i+1]-h[i],t2=t*t,t3=t2*t;return ((2*t3-3*t2+1)*d[i]+(t3-2*t2+t)*H*m(i)+(-2*t3+3*t2)*d[i+1]+(t3-t2)*H*m(i+1))/2*IN}})();
export const radioPalo=(z,chico)=>chico?perfil(z/.63)*.868:perfil(z);
export const ALTO=c=>c?.381*.63:.381;
export function enVertical(t,q){
  return 1-2*(q.x*q.x+q.y*q.y)>.93&&t.z>-.012&&Math.abs(t.x)<LW/2+.02&&t.y<19.3
}
// Integrar discos del perfil de revolución. Los cascos sólo determinan
// dónde hay contacto. Cambiar su resolución no cambia el centro de masa.
function propiedadesPino(chico){
  const h=ALTO(chico),masa=chico?.66:1.56,dz=h/256
  let suma=0,momento=0,transversal=0,axial=0
  for(let i=0;i<256;i++){
    const z=(i+.5)*dz,r=radioPalo(z,chico)
    const dm=r*r*(1.09-.18*z/h)
    suma+=dm;momento+=dm*z
    transversal+=dm*(z*z+r*r*.25+dz*dz/12)
    axial+=dm*r*r*.5
  }
  const z=momento/suma,I=masa*(transversal/suma-z*z)
  // El cuello se estrecha hacia el anillo inferior de la cabeza. Un único
  // casco convexo rellenaría el hueco por el que pasan otros pinos.
  const cortes=[.006,.012,.024,.044,.065,.085,.105,.116,.135,.154,.173,.192,
    .207,.219,.233,.248,.26,.275,.294,.314,.331,.344,.356,.367,.376,.3809]
  const cascos=[]
  for(const [a,b] of [[0,12],[12,15],[15,18],[18,25]]){
    const vertices=[]
    for(let i=a;i<=b;i++){
      const altura=i===0?.006:cortes[i]*h/.381
      const r=radioPalo(altura,chico)
      for(let j=0;j<20;j++){
        const angulo=(j+.5*(i%2))*Math.PI/10
        vertices.push(r*Math.cos(angulo),r*Math.sin(angulo),altura)
      }
    }
    cascos.push(new Float32Array(vertices))
  }
  return {masa,centro:{x:0,y:0,z},inercia:{x:I,y:I,z:masa*axial/suma},cascos}
}
const pinos=[propiedadesPino(false),propiedadesPino(true)]
export class Mesa{ // los diez palos
  constructor(RAPIER,chico=false){this.RA=RAPIER;this.chico=chico;this.nuevo()}
  nuevo(){const R=this.RA,w=this.w=new R.World({x:0,y:0,z:-G});w.timestep=DT;w.integrationParameters.numSolverIterations=8;w.maxCcdSubsteps=3;
    const f=(hx,hy,hz,x,y,z,fr,re)=>{const c=w.createCollider(R.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setFriction(fr).setRestitution(re));return c};
    this.piso=f(LW/2,1.6,.1,0,17.65,-.1,.32,.16);this.piso.setRestitutionCombineRule(R.CoefficientCombineRule.Min);for(const q of[-1,1]){this[q<0?'pl':'pr']=f(.02,1.6,.7,q*(LW/2+GW+.02),18.65,.35,.25,.55);f(GW/2,1.6,.1,q*(LW/2+GW/2),17.65,-.19,.3,.3)}
    f(1,.8,.05,0,20.0,-.40,.6,.1);this.telon=f(1,.05,.8,0,19.98,.3,.9,.035);
    this.telon.setRestitutionCombineRule(R.CoefficientCombineRule.Min);f(1,.6,.02,0,18.6,1.6,.2,.2);
    this.p=[];this.contactos=[];this.eq=new R.EventQueue(true);this.b=null;this.t=0}
  armar(faltan=[],pos){
    for(const p of this.p)if(p)this.w.removeRigidBody(p)
    this.p=[]
    const R=this.RA,ch=this.chico,{masa,centro,inercia,cascos}=pinos[+ch]
    for(let i=0;i<10;i++){
      if(faltan.includes(i)){this.p.push(null);continue}
      const [x,y]=pos?.[i]||LUGARES[i]
      const b=this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,.0004)
        .setAdditionalMassProperties(masa,centro,inercia,{x:0,y:0,z:0,w:1})
        .setLinearDamping(.035).setAngularDamping(.095).setCcdEnabled(true))
      const unir=forma=>this.w.createCollider(forma.setDensity(0)
        .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(40),b)
      unir(R.ColliderDesc.cylinder(.003,radioPalo(0,ch))
        .setRotation({x:Math.SQRT1_2,y:0,z:0,w:Math.SQRT1_2}).setTranslation(0,0,.003)
        .setFriction(.32).setRestitution(.09))
      for(const vertices of cascos)unir(R.ColliderDesc.convexHull(vertices)
        .setFriction(.235).setRestitution(.59))
      this.p.push(b)
    }
    this.ultimo=new Map;this.hm=new Map;for(let i=0;i<10;i++)if(this.p[i])for(let k=0;k<this.p[i].numColliders();k++)this.hm.set(this.p[i].collider(k).handle,i);for(let i=0;i<120;i++)this.w.step(this.eq);this.eq.clear();this.t=0}
  bola(s,rot){
    const R=this.RA,desc=R.RigidBodyDesc.dynamic().setTranslation(s.x,s.y,s.z)
      .setLinvel(s.vx,s.vy,s.vz).setAngvel({x:s.wx,y:s.wy,z:s.wz}).setCcdEnabled(true)
    if(rot)desc.setRotation(rot)
    const b=this.b=this.w.createRigidBody(desc)
    // Misma inercia que durante la aproximación, incluso para los núcleos reactivos.
    const I=s.b.k*s.b.m*s.R**2
    const forma=R.ColliderDesc.ball(s.R).setMassProperties(s.b.m,{x:0,y:0,z:0},
      {x:I,y:I,z:I},{x:0,y:0,z:0,w:1}).setFriction(.065+.074*s.b.agarre).setRestitution(.54)
    this.hb=this.w.createCollider(forma,b).handle
  }
  quitarBola(){if(this.b){this.w.removeRigidBody(this.b);this.b=null;this.hb=-1}}
  paso(){
    this.w.step(this.eq)
    this.t+=DT
    this.contactos.length=0
    // Rapier entrega fuerzas por cada sección del pino. Retener el choque de
    // mayor impulso por par de cuerpos, incluyendo contactos de punta al girar.
    this.eq.drainContactForceEvents(e=>{
      const a=e.collider1(),b=e.collider2(),i=this.hm.get(a),j=this.hm.get(b)
      if(i===j)return
      const bola=a===this.hb||b===this.hb
      const tipo=bola?'bola':i!=null&&j!=null?'palo':'madera'
      const p=i??j,q=tipo==='palo'?j:bola?10:11
      const par=Math.min(p,q)*12+Math.max(p,q)
      const previo=this.ultimo.get(par)
      if(previo&&previo.t!==this.t&&this.t-previo.t<.033)return
      const impulso=e.totalForceMagnitude()*DT
      if(previo?.t===this.t&&previo.impulso>=impulso)return
      // Velocidad equivalente a partir de la masa reducida y la restitución.
      const otro=bola?this.b:this.p[q]
      const f=impulso*(this.p[p].invMass()+(otro?.invMass()??0))/(tipo==='madera'?1.16:tipo==='bola'?1.565:1.59)
      if(f<.35)return
      let punto,normal,mayor=-1
      this.w.contactPair(this.w.getCollider(a),this.w.getCollider(b),h=>{
        if(!h.numSolverContacts())return
        let peso=0
        for(let k=0;k<h.numContacts();k++)peso+=h.contactImpulse(k)
        if(peso>mayor){mayor=peso;punto=h.solverContactPoint(0);normal=h.normal()}
      })
      if(!punto)return
      const pin=this.p[p].worldCom()
      const {x,y,z}=punto
      const signo=(pin.x-x)*normal.x+(pin.y-y)*normal.y+(pin.z-z)*normal.z<0?-1:1
      const c={tipo,f,x,y,z,nx:normal.x*signo,ny:normal.y*signo,nz:normal.z*signo,impulso,p,q,t:this.t}
      if(previo?.t===this.t)Object.assign(previo,c)
      else{this.contactos.push(c);this.ultimo.set(par,c)}
    })
  }
  // caído: inclinado, fuera de la mesa o apoyado
  parado(i){const b=this.p[i];return !!b&&enVertical(b.translation(),b.rotation())}
  enPie(){return this.p.map((_,i)=>i).filter(i=>this.parado(i))}
  quietos(){for(const b of this.p)if(b&&!b.isSleeping()){const t=b.translation();if(t.z<-.05)continue;const v=b.linvel(),w=b.angvel();if(Math.hypot(v.x,v.y,v.z)>.02||Math.hypot(w.x,w.y,w.z)>.12)return false}return true}
  tambalean(){return this.p.map((b,i)=>{if(!b||!this.parado(i))return 0;const w=b.angvel();return Math.hypot(w.x,w.y)}).reduce((a,b)=>Math.max(a,b),0)}
  poses(out){for(let i=0;i<10;i++){const b=this.p[i];if(b){const t=b.translation(),q=b.rotation();out.set([t.x,t.y,t.z,q.x,q.y,q.z,q.w],i*7)}else out[i*7+2]=-9}return out}
  limpiar(){const pos=[];const f=[];for(let i=0;i<10;i++){if(this.parado(i)){const t=this.p[i].translation();pos[i]=[t.x,t.y]}else f.push(i)}this.quitarBola();this.armar(f,pos);return f}
}
// Tiro completo sin dibujar (rivales y pruebas)
export function simular(mesa,t,ac){const s=lanzar({...t,chico:mesa.chico});let en=false,n=0;while(n++<240*14){if(!en){pasoBola(s,ac);if(s.y>=17.75){if(s.canaleta)break;mesa.bola(s);en=true}}else{mesa.paso();if(mesa.t>1.4&&mesa.quietos()||mesa.t>7)break}}
  const p=mesa.enPie();return {pie:p,x:s.x,canaleta:!!s.canaleta,ang:Math.atan2(-s.vx,s.vy)*180/Math.PI}}
