import {resolverProtecciones} from './protecciones.js'
import {clamp} from './mate.js'

// Secciones en planta de cada moto. Las ruedas pueden ponerse en paralelo
// más cerca que los puños. Usamos el ángulo de whip real y el desplazamiento
// del torso por el peralte. Una moto que vuela por encima no choca.
const formas=[[-.815,.31,0],[-.50,.312,.23],[0,.442,0],[.07,.381,1.12],[.48,.466,1.11],[.81,.318,0]]
function envolvente(m){
  const v=m.volumen||(m.volumen=new Float64Array(3*formas.length))
  const a=m.yaw+m.yo,c=Math.cos(a),s=Math.sin(a),lat=Math.sin(m.roll+m.ro)*(m.aire?.27:1)
  let k=0
  for(const [x,r,y] of formas){
    v[k++]=c*x-s*y*lat
    v[k++]=s*x+c*y*lat
    v[k++]=r
  }
  return v
}

function contacto(p,q){
  const dx=q.x-p.x,dz=q.z-p.z,h=Math.abs(p.y-q.y)
  if(h>1.72||dx*dx+dz*dz>8.8)return false
  const a=p.volumen,b=q.volumen
  let pen=0,nx=0,nz=0
  // Al descolgarse en una pendiente la separación de altura ya incluye la
  // inclinación de las motos. Reducir progresivamente al despegar.
  const factor=h<1.04?1:(1.72-h)/.68
  for(let i=0;i<a.length;i+=3){
    const X=dx-a[i],Z=dz-a[i+1]
    for(let j=0;j<b.length;j+=3){
      const r=(a[i+2]+b[j+2])*factor
      const x=X+b[j],z=Z+b[j+1],d2=x*x+z*z
      if(r<=pen||d2>=(r-pen)*(r-pen))continue
      const d=Math.sqrt(d2)
      pen=r-d
      nx=d>1e-6?x/d:p.rx
      nz=d>1e-6?z/d:p.rz
    }
  }
  if(pen<.0002)return false
  // Impulso normal de masas iguales. El alcance transmite velocidad al
  // piloto delantero, un roce lateral conserva la marcha tangencial.
  const vn=(p.vx-q.vx)*nx+(p.vz-q.vz)*nz
  if(vn>0){
    const k=vn*.54
    p.vx-=nx*k;p.vz-=nz*k;q.vx+=nx*k;q.vz+=nz*k
    if(vn>1.25){
      p.toca=q.toca=1
      for(const m of [p,q])if(!m.enChoque){
        m.enChoque=.32
        m.ev.push({t:'proteccion',tipo:'piloto',f:clamp(vn/8)})
      }
    }
  }
  const d=.5*(pen+.0006)
  p.x-=nx*d;p.z-=nz*d;q.x+=nx*d;q.z+=nz*d
  return true
}
export function choques(ms,dt=0){
  if(ms.length<2)return
  const pares=[]
  for(let i=0;i<ms.length;i++){
    const a=ms[i]
    a.enChoque=Math.max(0,(a.enChoque||0)-dt)
    if(a.cai)continue
    envolvente(a)
    for(let j=i+1;j<ms.length;j++){
      const b=ms[j]
      if(b.cai||Math.abs(b.x-a.x)>3.2||Math.abs(b.z-a.z)>3.2)continue
      pares.push(a,b)
    }
  }
  for(let k=0;k<8;k++){
    let cambio=false
    for(let i=0;i<pares.length;i+=2){
      const a=pares[i],b=pares[i+1]
      if(!contacto(a,b))continue
      cambio=true
      a.vel=Math.hypot(a.vx,a.vy,a.vz)
      b.vel=Math.hypot(b.vx,b.vy,b.vz)
      // La corrección de una pareja no puede empujar al otro tras la valla.
      resolverProtecciones(a,0)
      resolverProtecciones(b,0)
    }
    if(!cambio)break
  }
}

// Buscar un hueco dentro de la pista, siempre a la misma altura de carrera
// o por detrás. Evita volver encima del pelotón o colocar la moto en el pozo.
export function reincorporar(m,otras,v){
  let s=m.s,d=0
  const p=m.p,t=p.tj,u=((s%p.L)+p.L)%p.L
  if(t&&u>t.s-1.4&&u<t.s+t.largo+1.5)s-=u-t.s+30
  encontrar:for(let k=0;k<10;k++){
    for(const lado of [0,1.65,-1.65,3.3,-3.3]){
      const e=p.en(s,lado)
      if(otras.every(a=>a===m||Math.hypot(a.x-e.x,a.z-e.z)>2.6)){d=lado;break encontrar}
    }
    s-=2.7
  }
  const env=m.envT
  m.poner(s,d,v)
  m.s=s;m.envT=env;m.trabado=0
}
