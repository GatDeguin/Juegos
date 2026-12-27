// Radios de apoyo sobre el parqué. Reservamos el carril del salto hasta la
// caída, incluso cuando el sistema ya eligió al receptor del siguiente toque.
const radio=.695, mira=.89, banda=.66
const abre=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
function peso(j,p){
  if(j===p.sacador&&p.fase==='saque')return 0
  if(j.vuelo)return .015
  if(j===p.yo&&p.fase==='punto')return 0
  if(j===p.yo&&p.acc||j===p.plan?.j)return .038
  if(j.a==='blo'||j.a==='rem'||j.a==='rec'||j.a==='arm')return .095
  return j===p.yo?.22:1
}
function limite(j,p){
  const s=j.e?1:-1
  const b=j===p.yo?banda:j.a==='blo'?.435:.35
  if(s*j.y<b){ j.y=s*b; j.vy=s*Math.max(0,s*j.vy) }
}
export function separar(p,h){
  const J=p.J,n=p.S.por
  const fiesta=p.fase==='punto'?abre(0,.62,p.t-p.tf):0
  for(const j of J){
    limite(j,p)
    j.cede=peso(j,p)
  }
  for(let pass=0;pass<6;pass++){
    let repetir=false
    for(let i=0;i<J.length;i++){
      const a=J[i]
      for(let k=i+1;k<(a.e+1)*n;k++){
        const b=J[k]
        const x=b.x-a.x,y=b.y-a.y,d2=x*x+y*y
        if(d2>8)continue
        const libre=(a===p.yo?mira+fiesta*.525:radio+fiesta*.116)
        if(pass>0&&d2>=libre*libre)continue
        const d=Math.sqrt(d2),nx=d>.00001?x/d:1,ny=d>.00001?y/d:0
        const w=a.cede+b.cede,wa=w?a.cede/w:.5,wb=1-wa
        const vx=b.vx-a.vx,vy=b.vy-a.vy,vn=nx*vx+ny*vy
        if(!pass&&vn<-.2&&d>libre){
          // Un paso lateral antes de cruzarse. La componente tangencial decide
          // de qué lado pasar y se conserva durante la corrección de apoyo.
          const tang=nx*vy-ny*vx
          const u=Math.min(.32,(d-libre*.25)/-vn)
          const distancia=Math.hypot(x+vx*u,y+vy*u)
          if(distancia<libre+.32){
            const fuerza=abre(libre+.32,libre*.39,distancia)
            const lado=Math.abs(tang)>.024?Math.sign(tang):Math.sign(a.i-b.i)
            const dv=h*24*lado*fuerza
            a.vx+=ny*dv*wa;a.vy-=nx*dv*wa
            b.vx-=ny*dv*wb;b.vy+=nx*dv*wb
          }
        }
        if(d>=libre)continue
        const falta=libre-d
        repetir ||= falta>.0005
        a.x-=nx*falta*wa;a.y-=ny*falta*wa
        b.x+=nx*falta*wb;b.y+=ny*falta*wb
        if(vn<0){
          a.vx+=nx*vn*wa;a.vy+=ny*vn*wa
          b.vx-=nx*vn*wb;b.vy-=ny*vn*wb
        }
        limite(a,p);limite(b,p)
      }
    }
    if(!repetir)break
  }
}

// Las cinco posiciones se reparten de izquierda a derecha. Al lado de la red
// el grupo se abre hacia los laterales en lugar de pasar por detrás del ojo.
export function reunir(p){
  const yo=p.yo, equipo=p.eq(0).slice(1).sort((a,b)=>a.x-b.x||a.i-b.i)
  const borde=Math.max(-p.S.w+2.42,Math.min(p.S.w-2.42,yo.x))
  const frente=yo.y< -2.18
  const mitad=(equipo.length-1)/2
  equipo.forEach((j,i)=>{
    const u=i-mitad,sg=u<0?-1:1
    if(frente){
      j.tx=borde+u*1.055
      j.ty=Math.min(-.78,yo.y+1.82-.27*u*u)
    }else{
      j.tx=borde+(u?sg*(1.58+.57*(Math.abs(u)-1)):0)
      j.ty=Math.min(-.85,yo.y-.27)-(u?Math.abs(u)>1?1.27:0:1.67)
    }
    j.vel=3.42
  })
}

// No ligar la altura al tiempo del último contacto. Éste puede cambiar en el
// aire al adjudicar un punto, al salvar un rebote o al comenzar otro toque.
export function salto(p,j,g,h){
  if(!j.vuelo){
    if(!j.salto)return
    if(j.a!=='blo'&&j.a!=='rem'){j.salto=0;return}
    const subida=Math.sqrt(2*j.salto/g)
    const centro=j.tc-(j.a==='rem'?.02:0)
    if(p.t<centro-subida)return
    const apice=Math.max(p.t+subida-h,centro)
    // El último apoyo frena la carrera. Durante el vuelo el centro de masa
    // conserva su impulso y no sigue al balón con aceleraciones de carrera.
    for(const eje of ['x','y']){
      const v='v'+eje, objetivo=(j['t'+eje]-j[eje])/subida
      const limite=Math.abs(j[v])+.24
      j[v]=Math.max(-limite,Math.min(limite,objetivo))
    }
    j.vuelo={apice,subida,altura:j.salto,accion:j.a,tc:j.tc}
  }
  const salto=j.vuelo
  const u=p.t-salto.apice
  if(u<salto.subida){
    j.z=Math.max(0,salto.altura-g*u*u/2)
    return
  }
  j.z=0
  j.vuelo=null
  if(salto.altura>.3)p.e('cae',{j})
  j.aterriza=p.t
  if(j.tc===salto.tc&&j.a===salto.accion){
    j.a='base'
    if(p.fase==='juego')p.base(j)
  }
  if(j.tc===salto.tc||j.a!=='blo'&&j.a!=='rem')j.salto=0
}
