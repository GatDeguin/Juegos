// Piel en coordenadas del escenario. El punto del juego es la diana
// interior, sin el volumen de la mejilla o el arco superciliar. Reconstruir
// la separación sobre la postura de contacto y no sobre el cuadro que se
// ve al arrastrar la barra de repetición.
export const sprayFit=Object.freeze({clearance:.004,rim:1.12,advance:.033,body:.086,side:.224,
  sample:.18,factor:1.005,cap:.8,edge:2.11})
export function sweatOrigin(out,origin,hit,n,axis,d,brow,fit=sprayFit){
  const [ox,oy,oz]=hit.offset
  if(!hit.high){
    // El pectoral del lado adelantado pasa por delante de las costillas.
    // La cámara ya aporta una normal y un punto de contacto medidos.
    out.set(...origin).addScaledVector(axis,d)
    if(hit.normal)return out.addScaledVector(n,.006)
    const x=out.x-origin[0]+1.58*ox,y=out.y-origin[1]
    const yaw=hit.bodyYaw||0
    const across=x-fit.side*yaw,height=y-.025
    const relief=fit.body*Math.exp(-94*across*across-138*height*height)
    const flank=Math.max(0,Math.abs(x)-.126)
    out.z=origin[2]-.001+relief-2.9*flank*flank
    return out
  }
  const cx=origin[0]-1.58*ox,cy=origin[1]-1.48*oy+.022,cz=origin[2]+1.58*oz+.006
  // Deslizar el borde de la película por la superficie. Una corona
  // plana centrada en la diana se hundía en el cuero al pegar a la mandíbula.
  if(brow)out.set(.155*axis.x,.191*axis.y,.174*axis.z)
  else{
    const x=1.58*ox,y=1.48*oy-.022,z=-1.58*oz-.006+(hit.normal?0:fit.advance)
    const r=Math.sqrt((x/.155)**2+(y/.191)**2+(z/.174)**2)
    if(r<.1)out.copy(n).multiplyScalar(.165)
    else out.set(x/r,y/r,z/r)
    out.addScaledVector(axis,d*fit.rim)
  }
  const length=Math.sqrt((out.x/.155)**2+(out.y/.191)**2+(out.z/.174)**2)
  out.multiplyScalar(1/Math.max(.2,length))
  const u=out.x/.155,v=out.y/.191
  const chin=Math.max(0,Math.min(1,(-v-.21)*2.1))*Math.max(0,1-2.7*u*u)
  const browLine=Math.max(0,Math.min(1,(v-.22)*3.2))
  out.multiplyScalar(1+(fit.clearance+.026*chin-.013*(1-browLine)*(1-chin)*u*u+.003*browLine)/.17)
  out.x+=cx;out.y+=cy;out.z+=cz
  return out
}

// Aceleración de una esfera de agua. Tamaño en milímetros, velocidad
// en m/s. Evaluar el arrastre efectivo al soltar la gota, sin acumular
// pasos ni cambiar el resultado de una búsqueda hacia atrás en la cinta.
export function dropletDrag(mm,v,life,fit=sprayFit){
  const speed=Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z)
  const k=drag(speed,mm)
  const fall=9.81*life*fit.sample
  const scale=1/(1+k*life*fit.sample)
  const mid=Math.sqrt((v.x**2+v.z**2)*scale*scale+(v.y*scale-fall*(1+scale)*.5)**2)
  return Math.min(10,fit.factor*drag(mid,mm))
}
function drag(speed,mm){
  const re=133.33*mm*speed
  return re>1000?.198*speed/mm:.081*(1+.15*re**.687)/(mm*mm)
}
