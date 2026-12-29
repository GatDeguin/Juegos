/* Igual que en Pulso, las palmas se asignan en conjunto y por instante
   de captura. Las coordenadas x se espejan aquí una sola vez. */
function lecturaDeBrazos(p,asp,t,anterior){
  const visible=q=>q && Number.isFinite(q.x+q.y) && Math.min(q.visibility??1,q.presence??1)>.38
    && q.x>=0 && q.x<=1 && q.y>=0 && q.y<=1
  if(!visible(p?.[11])||!visible(p[12]))return null
  const punto=q=>visible(q)?{u:(1-q.x)*asp,v:q.y}:null
  const distancia=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v)
  const inicio=p[11].x>p[12].x?11:12
  const par=[inicio,23-inicio].map(i=>({
    hombro:punto(p[i]),codo:punto(p[i+2]),mano:punto(p[i+4])
  }))
  const ancho=distancia(par[0].hombro,par[1].hombro)
  if(ancho<.112||par[1].hombro.u-par[0].hombro.u<ancho*.6)return null
  // Una inversión simultánea de etiquetas no debe intercambiar los brazos.
  if(anterior&&t-anterior.t<115)for(const k of ['codo','mano']){
    const a=par[0][k],b=par[1][k],x=anterior.par[0][k],y=anterior.par[1][k]
    if(a&&b&&x&&y&&Math.min(distancia(a,x),distancia(b,y))>.47*ancho &&
       Math.max(distancia(a,y),distancia(b,x))<.22*ancho){
      par[0][k]=b;par[1][k]=a
    }
  }
  for(const brazo of par){
    const {hombro:h,codo:e,mano:w}=brazo
    if(!e||!w||distancia(h,e)>ancho*1.42||distancia(e,w)>ancho*1.62)continue
    // Polo del codo respecto al segmento hombro-muñeca, sin depender del zoom.
    const x=(e.u-(h.u+w.u)*.5)/ancho,y=((h.v+w.v)*.5-e.v)/ancho
    if(Math.hypot(x,y)<.035)continue
    brazo.polo={x:clamp(x*3.8,-1,1),y:clamp(y*3.8,-1,.42)}
  }
  return {par,ancho,t}
}

function asignarPalmas(cam,manos,t,asp){
  const izq=cam.lefty, pista=cam.brazos
  const pose=pista&&Math.abs(pista.t-t)<=68?pista:null
  const anterior=cam.last, libre=cam.otra
  const primera=izq?0:1
  const cerca=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v)
  const historial=cam.cal&&anterior&&t-anterior.t<260
  function coste(h,id,prev){
    const w=pose?.par[id].mano,ancho=pose?.ancho||.4
    let c=0
    if(w){
      const d=Math.hypot((1-h.l[0].x)*asp-w.u,h.l[0].y-w.v)/ancho
      c+=Math.min(.91,d)*1.65
    }
    if(historial&&prev&&t-prev.t<260){
      const dt=clamp((t-prev.t)/1000,0,.059)
      const salto=Math.hypot(h.u-prev.u-prev.du*dt,h.v-prev.v-prev.dv*dt)
      c+=Math.min(.8,salto/ancho)*(w ? .46 : 1)
      c+=Math.min(.12,Math.abs(Math.log(h.s/prev.s))*.16)
    }else if(!w)c+=(id===1?-.12:.12)*(h.u-asp*.5)
    // Aprender la etiqueta al calibrar. Un giro de palma puede invertirla.
    if(cam.etiqueta&&h.etiqueta&&h.conf>.78)
      c+=((id===primera)!==(cam.etiqueta===h.etiqueta)) ? .17 : 0
    return c
  }
  let a=manos[0],b=manos[1]
  const principal=h=>coste(h,primera,anterior),otra=h=>coste(h,1-primera,libre)
  if(b){
    if(principal(b)+otra(a)<principal(a)+otra(b))[a,b]=[b,a]
  }else{
    // Si sólo queda la mano de apoyo no entregarle el arma ni inventar un tajo.
    const ambas=pose?.par.every(q=>q.mano)
    const apoyo=pose?.par[1-primera].mano
    if(apoyo&&!ambas&&Math.hypot((1-a.l[0].x)*asp-apoyo.u,a.l[0].y-apoyo.v)<pose.ancho*.17
        &&(!historial||cerca(a,anterior)>.11))return []
    const conocida=historial&&libre&&t-libre.t<240&&cerca(a,libre)<.115&&cerca(a,anterior)>.16
    if((ambas||conocida)&&otra(a)+.26<principal(a))return []
    if(!ambas&&cam.etiqueta&&a.etiqueta&&a.etiqueta!==cam.etiqueta&&a.conf>.91&&
        (!historial||cerca(a,anterior)>.19))return []
  }
  for(const [h,prev] of [[a,anterior],[b,libre]])if(h){
    const dt=prev?(t-prev.t)/1000:0
    h.t=t;h.du=h.dv=0
    if(dt>.005&&dt<.12){
      h.du=clamp((h.u-prev.u)/dt,-3,3)
      h.dv=clamp((h.v-prev.v)/dt,-3,3)
    }
  }
  if(b)cam.otra=b
  return [a,b]
}

// La pose sólo modifica la dirección de flexión. El arma y las dos longitudes
// del brazo siguen definiendo el alcance y los contactos de la repetición.
function guiarCodo(pl,lado,polo,dt){
  const activo=input.mode==='cam'&&Cam.mode==='mano'&&Cam.seen&&Cam.cal&&Cam.brazos
  const i=lado>0?1:0
  const dato=activo&&Math.abs(Cam.pt-activo.t)<150&&Cam.lost<.15
    && activo.par[Cam.lefty?1-i:i].polo
  if(!pl.guias)pl.guias=[V(),V()]
  const g=pl.guias[i], mezcla=1-Math.exp(-dt*(dato?18:10))
  const fuerza=activo?(lado>0?1:Math.max(input.guardia,pl.sw)):0
  g.x=lerp(g.x,dato?dato.x*(Cam.lefty?-1:1):0,mezcla)
  g.y=lerp(g.y,dato?dato.y:0,mezcla)
  g.z=lerp(g.z,dato?1:0,mezcla)
  if(fuerza&&g.z>.001){
    const k=fuerza*.59*g.z
    polo.addScaledVector(pl.right,(g.x-polo.dot(pl.right))*k)
    polo.y=Math.min(-.19,lerp(polo.y,g.y,k))
  }
}
