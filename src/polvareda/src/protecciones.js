import {clamp,sstep} from './mate.js'

// El dibujo y la física usan las mismas posiciones, incluso en la curva
// que cruza el origen de la vuelta. Una celda contiene sólo objetos cercanos.
const mapas=new WeakMap()
const celda=(x,z)=>Math.floor(x/6)*4096+Math.floor(z/6)
export function protecciones(t){
  if(mapas.has(t))return mapas.get(t)
  const p=t.p,W=p.w/2,tj=p.tj,curvas=[],vallas=[],zonas=new Map()
  function registrar(o,margen){
    for(let i=Math.floor((o.x-margen)/6);i<=Math.floor((o.x+margen)/6);i++){
      for(let j=Math.floor((o.z-margen)/6);j<=Math.floor((o.z+margen)/6);j++){
        const k=i*4096+j
        if(!zonas.has(k))zonas.set(k,[])
        zonas.get(k).push(o)
      }
    }
  }
  function punto(s,d){
    const e=p.en(s,d)
    e.y=t.alt(e.x,e.z)
    return e
  }
  for(let s=0;s<p.L;s+=3.2){
    const k=p.en(s).k
    if(Math.abs(k)<=.045||tj&&s>tj.s-50&&s<tj.s+70)continue
    const d=Math.sign(k)*(W+1.15),fardo=((s/3.2)|0)%3!==0
    const o={...punto(s,d),s,d,tipo:fardo?'fardo':'gomas'}
    // props.bin. Pila de dos gomas de 68 cm, fardo de 1 m a escala 1,05.
    o.y-=fardo?.05:.04
    o.alto=fardo?.445*1.05:.68
    o.radio=fardo?.235*1.05:.34
    curvas.push(o)
    registrar(o,2.5)
  }
  const n=Math.floor(p.L/4)
  for(const lado of [-1,1])for(let i=0;i<n;i++){
    const s=i*p.L/n,d=lado*(W+2.9)
    if(tj&&s>tj.s-46&&s<tj.s+tj.largo+24&&(lado<0||s>tj.s-6&&s<tj.s+tj.largo+4))continue
    const a=punto(s,d),b=punto(s+p.L/n,d)
    if(Math.abs(a.k)>.14&&Math.sign(a.k)===lado||p.def.sal&&i%2)continue
    const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
    if(l<.001)continue
    const o={tipo:'valla',a,b,i,s,d,x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,dx,dz,l}
    vallas.push(o)
    registrar(o,l*.5+2.4)
  }
  const mapa={curvas,vallas,cerca:(x,z)=>zonas.get(celda(x,z))}
  mapas.set(t,mapa)
  return mapa
}

// Corrige la penetración, disipa la componente normal y deja deslizar
// la tangencial. El resorte de la horquilla absorbe el momento del choque.
function apoyar(m,o,nx,nz,penetracion){
  m.x+=nx*penetracion
  m.z+=nz*penetracion
  const llega=-(nx*m.vx+nz*m.vz)
  if(llega<=0)return
  const valla=o.tipo==='valla',f=clamp(llega/(valla?7:10))
  m.vx+=nx*llega*(valla?1.025:1.13)
  m.vz+=nz*llega*(valla?1.025:1.13)
  if(llega>.55&&m.ultimoContacto!==o&&!(valla&&m.ultimoContacto?.tipo==='valla')){
    m.ultimoContacto=o
    m.tContacto=.34
    const retencion=1-(valla?.08:.23)*f
    m.vx*=retencion
    m.vz*=retencion
    if(!valla){
      m.vHorquilla+=4.6*f
      m.wp=clamp(m.wp-1.45*f,-4,4)
      m.wy-=Math.sign(o.d)*1.8*f
    }
    m.ev.push({t:'proteccion',tipo:o.tipo,f})
  }
  m.vel=Math.hypot(m.vx,m.vy,m.vz)
}

// La envolvente se extiende desde la rueda trasera a la delantera. Un
// salto que pasa por encima de la pila no debe frenar en una pared invisible.
function curva(m,o,x,z){
  const u=clamp((x-m.x)*m.hx+(z-m.z)*m.hz,-.88,.89)
  if(m.y+u*m.fy-m.hd*m.uy-.34>o.y+o.alto)return
  const dx=m.x+m.hx*u-x,dz=m.z+m.hz*u-z
  const r=o.radio+.215,d2=dx*dx+dz*dz
  if(d2>=r*r)return
  const d=Math.sqrt(d2),q=Math.sign(o.d)
  apoyar(m,o,d>1e-6?dx/d:o.tz*q,d>1e-6?dz/d:-o.tx*q,r-d)
}

export function resolverProtecciones(m,dt){
  m.tContacto=Math.max(0,m.tContacto-dt)
  if(!m.tContacto)m.ultimoContacto=null
  const cerca=m.protecciones.cerca(m.x,m.z)
  let postura=0
  if(cerca)for(const o of cerca){
    if(o.tipo!=='valla'){
      if(Math.abs(o.x-m.x)>2||Math.abs(o.z-m.z)>2)continue
      if(o.tipo==='fardo'){
        curva(m,o,o.x-.28*o.tx,o.z-.28*o.tz)
        curva(m,o,o.x+.28*o.tx,o.z+.28*o.tz)
      }
      curva(m,o,o.x,o.z)
      continue
    }
    const {a,b,dx,dz,l}=o
    const u=clamp(((m.x-a.x)*dx+(m.z-a.z)*dz)/(l*l))
    const x=m.x-a.x-u*dx,z=m.z-a.z-u*dz,d2=x*x+z*z
    if(d2>5||m.y-m.hd-.34>a.y+(b.y-a.y)*u+1.4)continue
    const d=Math.sqrt(d2)
    if(d<1e-6)continue
    const nx=x/d,nz=z/d,lado=-(nx*m.rx+nz*m.rz)
    const gesto=lado*(1-sstep(.96,2.22,d))
    if(Math.abs(gesto)>Math.abs(postura))postura=gesto
    // Margen de puño, codo e inclinación real. Al llegar de frente
    // sobresale en cambio la rueda, a 1,11 m del centro de la moto.
    const rasante=Math.abs(nx*m.hx+nz*m.hz)
    const brazo=.67+1.45*Math.max(0,lado*Math.sin(m.roll+m.ro))+.38*rasante
    const margen=Math.max(brazo,.91*rasante+.26)
    if(d<margen)apoyar(m,o,nx,nz,margen-d)
  }
  m.apoyo+=(postura-m.apoyo)*(1-Math.exp(-16*dt))
}
