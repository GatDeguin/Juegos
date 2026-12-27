// Se inserta en la exportación junto con las mallas y el controlador.
export function tocado(T,escena,jugador,rival,hoja,estado,camara){
 const aro=new T.Mesh(new T.RingGeometry(.028,.039,36),new T.MeshBasicMaterial({
  color:0xffce49,transparent:true,opacity:0,depthWrite:false,depthTest:false
 }))
 const borde=new T.Mesh(new T.RingGeometry(.022,.045,36),new T.MeshBasicMaterial({
  color:0x152432,transparent:true,opacity:0,depthWrite:false,depthTest:false
 }))
 borde.renderOrder=20;aro.renderOrder=21;aro.add(borde)
 aro.name='Contacto del florete'
 aro.visible=false
 escena.add(aro)
 let golpe=null,partida=null
 const suave=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
 function reset(){
  partida=golpe=null
  aro.visible=false
  rival.reaccion=hoja.flexion=0
 }
 function marca(contacto){
  if(contacto.name!=='torso')return
  const centro=rival.colliders.torso
  const eje=centro.b.clone().sub(centro.a)
  const u=contacto.point.clone().sub(centro.a).dot(eje)/Math.max(.001,eje.lengthSq())
  const punto=centro.a.clone().lerp(centro.b,u)
  golpe={t:estado.t,u,delta:contacto.point.clone().sub(punto),
   fuerza:.55+.45*Math.min(1,estado.pTipVel.length()/4)}
 }
 function pose(distancia,ultimo){
  const pausa=estado.state==='halt',t=estado.stateT
  if(pausa&&!partida)partida=[jugador.root.z,rival.root.z]
  if(pausa&&!ultimo){
   // Los pies siguen los destinos de la guardia mediante el paso normal
   // del tirador. Terminar antes de la orden da tiempo para apoyar ambos.
   const u=suave((t-.31)/2.18)
   jugador.root.z=partida[0]+(distancia-partida[0])*u
   rival.root.z=partida[1]+(-distancia-partida[1])*u
  }
  // La reacción empieza tras el arbitraje para conservar las colisiones
  // y la prioridad durante toda la ventana de doble tocado.
  rival.reaccion=pausa&&golpe?golpe.fuerza*suave(t/.09)*(1-suave((t-.09)/.45)):0
 }
 function dibuja(){
  if(!golpe)return
  const t=estado.t-golpe.t
  aro.visible=t<.79
  hoja.flexion=.038*golpe.fuerza*suave(t/.055)*(1-suave((t-.055)/.32))
  if(!aro.visible){golpe=null;return}
  const {a,b}=rival.colliders.torso
  aro.position.lerpVectors(a,b,golpe.u).add(golpe.delta)
  aro.position.addScaledVector(camara.position.clone().sub(aro.position).normalize(),.012)
  aro.quaternion.copy(camara.quaternion)
  aro.scale.setScalar(.84+.79*suave(t/.37))
  aro.material.opacity=.94*(1-suave((t-.26)/.53))
  borde.material.opacity=aro.material.opacity*.74
 }
 return {reset,marca,pose,dibuja}
}
