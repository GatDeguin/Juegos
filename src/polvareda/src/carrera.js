// La salida se cronometra desde la caída de la gatera. La primera vuelta
// incluye los 28 m de aproximación. R no debe reiniciar ni sumar vueltas.
export function cruce(c,antes,meta,L,vueltas,t,dt){
  const s=c.m.s,k=c.vs.length,linea=meta+k*L
  if(c.fin||c.m.cai||s<linea||antes>=linea||s<=antes)return
  const marca=t-dt*(s-linea)/(s-antes)
  if(!k){c.vs.push(0);return}
  const parcial=marca-c.tv
  c.vs.push(parcial)
  c.tv=marca
  if(k===vueltas)c.fin=marca
  return {n:k,t:parcial}
}

// La arista no coincide con el final de la plataforma. Exigimos cruzar
// el vacío en el aire y que la rueda trasera llegue a terreno firme.
export function cruceTajo(t,origen,m){
  const j=t.p.tj
  if(!j||!origen)return false
  const u=v=>(v.x-j.x)*j.tx+(v.z-j.z)*j.tz
  const a=u(origen),b=u(m)
  if(a>1.5||b<j.largo+.5)return false
  const f=(j.largo*.5-a)/(b-a)
  return t.tajo(origen.x+(m.x-origen.x)*f,origen.z+(m.z-origen.z)*f)>j.prof*.5 &&
    t.tajo(m.x-m.hx*.72,m.z-m.hz*.72)<.9
}

export function recibir(J,e){
  const m=J.yo.m
  if(J.yo.fin||m.cai||e.cal<1)return
  // El primer contacto de rueda aún puede terminar en un rebote. Un toque
  // posterior no crea otro premio por el mismo vuelo.
  const antes=J.recepcion
  if(!antes||antes.e.dist<e.dist)J.recepcion={e,t:J.tC}
  else antes.t=J.tC
}
export function confirmar(J){
  const r=J.recepcion,m=J.yo.m
  if(!r)return
  if(m.cai||J.yo.fin){J.recepcion=null;return}
  if(J.tC-r.t<.52||m.aire||m.suelo<.12||Math.abs(m.wp)>2.7)return
  J.recepcion=null
  if(J.ter.tajo(m.x,m.z)>1.2)return
  const e=r.e
  if(e.dist>5){
    J.mejorSalto=Math.max(J.mejorSalto,e.dist)
    J.puntuar(e)
  }else if(e.cal===3)J.emit('suave',e)
}
