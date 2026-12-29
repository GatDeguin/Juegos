// Respuesta de una tira de satén anclada arriba y con el dobladillo libre.
// La excitación corta admite superposición. Integrar una sola vez a 240 Hz
// permite saltar a cualquier fotograma, incluso hacia atrás en una repetición.
const rows=8,rate=240,frames=rate*1.4
const clamp=x=>Math.max(0,Math.min(1,x))
// Un solo patrón para vestuario, peleas y repetición. La prueba de ajuste
// ensaya otros cortes con el mismo integrador y las mismas mallas.
export const satinFit=Object.freeze({pitch:.242,wrap:2.35,settleY:.28,settleZ:.74,
 noise:.00195,detail:.425,roughness:.072,fibre:.075})
function response(stiffness,drag){
 const table=new Float32Array((frames+1)*rows)
 const speed=new Float64Array(rows)
 speed[1]=.56;speed[2]=.76;speed[3]=.47;speed[4]=.16
 for(let t=1;t<=frames;t++){
  const at=rows*t
  for(let j=1;j<rows;j++){
   const i=at-rows+j,x=table[i]
   const curvature=table[i-1]+(j===rows-1?x:table[i+1])-2*x
   const mass=j===rows-1?1.23:1
   speed[j]+=(stiffness*curvature/mass-drag*speed[j])/rate
   table[at+j]=x+speed[j]/rate
  }
 }
 return table
}
const shear=response(9250,11.5),fold=response(17200,15)
function at(table,t,j){
 if(!(t>0&&t<frames))return 0
 const u=Math.floor(t),i=u*rows+j
 return table[i]+(t-u)*(table[i+rows]-table[i])
}

// Las tres últimas hileras de la trencilla son parte de la pernera.
// Anclar su extremo al vivo inferior de la cintura y tensarlo sobre la
// cadera incluso cuando el muslo gira sobre la pelvis al tocar la lona.
export function bindStripe(part,waist){
 const side=part.scale.x,p=part.geometry.attributes.position
 const belt=waist.geometry.attributes.position
 let anchor=0,nearest=Infinity
 for(let j=0;j<belt.count;j++){
  const d=Math.abs(belt.getY(j))+Math.abs(belt.getZ(j)-.027)+Math.abs(side*belt.getX(j)-.271)
  if(d<nearest){anchor=j;nearest=d}
 }
 const width=side*belt.getX(anchor),line=belt.getZ(anchor)
 const rings=new Map()
 let tip=0,best=Infinity
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
  if(!part.userData.activeCloth[j])continue
  const distance=Math.abs(x-.1575)+Math.abs(y+.11)+Math.abs(z-.016)
  if(distance<best){tip=j;best=distance}
  if(y<=-.109)continue
  if(!rings.has(y))rings.set(y,[])
  const f=clamp((.139-Math.abs(z-.012))/.107)*clamp((x-.041)/.044)
  rings.get(y).push(j,x,z,f*f*(3-2*f))
 }
 const v=part.position.clone(),end=v.clone(),centre=v.clone()
 const inverse=part.quaternion.clone(),bend=inverse.clone()
 let reset=false
 return ()=>{
  const dx=side*belt.getX(anchor)-width,dz=belt.getZ(anchor)-line
  inverse.copy(part.quaternion).invert()
  const flex=part.quaternion.w!==1
  end.fromBufferAttribute(p,tip);end.x*=side
  end.applyQuaternion(part.quaternion).add(part.position)
  for(const [y,map] of rings){
   // La pinza de la cadera gira menos que el bajo. Si la pernera
   // arrastra la costura entera, el muslo la levanta sobre el elástico.
   const t=clamp((.039-y)/.149)
   bend.identity().slerp(part.quaternion,t*t*(3-2*t))
   // Interpolar sobre el eje de la cinta, no alrededor del centro del
   // fémur. Este último haría retroceder el vivo con la rodilla elevada.
   const u=clamp((.057-y)/.167),sag=4*u*(1-u)
   const width=.1016+.056*u
   centre.set(side*width,y,.012+.004*u).applyQuaternion(bend).add(part.position)
   const shiftY=.0012+(end.y-.0012)*u-.009*sag-centre.y
   const shiftZ=(.012+dz)*(1-u)+end.z*u-centre.z
   for(let k=0;k<map.length;k+=4){
    const j=map[k],x=map[k+1],z=map[k+2],w=map[k+3]
    if(!w&&!flex&&!reset)continue
    // Las filas alcanzadas por la curva de la cadera ya contienen la
    // postura de hoy. Las otras parten siempre del patrón de reposo.
    if(y<-.07)v.fromBufferAttribute(p,j)
    else v.set(x,y,z)
    v.x*=side
    v.applyQuaternion(bend).add(part.position)
    v.y+=shiftY*w
    v.z+=shiftZ*w
    if(w&&y>.03){
     v.x+=w*(side*(.2699+dx-2.1*(z-.027)**2)-v.x)
    }else if(w){
     const drop=clamp(-v.y/.11)
     const min=.2757-.92*(v.z-.024)**2+dx*(1-drop)
     v.x+=side*w*Math.max(0,min-side*v.x)
    }
    v.sub(part.position).applyQuaternion(inverse)
    p.setXYZ(j,side*v.x,v.y,v.z)
   }
  }
  reset=flex
 }
}

// El doblez bajo el tiro se mantiene fijo. Las copias de cada vértice
// de costura comparten posición de reposo y los mismos pesos de la tira.
export function sewLeg(part,fit=satinFit){
 const p=part.geometry.attributes.position
 const used=new Uint8Array(p.count)
 for(const i of part.geometry.index.array)used[i]=1
 // El corte de normales duras deja copias sin triángulos. Tampoco deben
 // acumular corrección de suelo al evaluar dos veces una misma postura.
 part.userData.activeCloth=used
 const free=[],grain=[]
 for(let i=0;i<p.count;i++){
  const y=-p.getY(i)
  if(!used[i]||y<=.14)continue
  const s=clamp((y-.14)/.315)*(rows-1),j=Math.min(rows-2,Math.floor(s))
  const a=Math.atan2(p.getZ(i)-.008,p.getX(i)-.006)
  const pleat=.68*Math.sin(6*a+5*y)+.32*Math.sin(11*a-7*y)
  free.push(3*i,4*j,s-j,Math.cos(a)*pleat,Math.sin(a)*pleat,Math.sin(3*a+6*y),
   p.getX(i)-.009,p.getZ(i)-.002)
  // Dos escalas de ruido periódico en el patrón en reposo. Guardar la
  // altura y su gradiente, también para las copias de una normal partida.
  // La franja con entretela y el vivo dejan de arrugarse al acercarse.
  if(y>=.411||!fit.noise)continue
  const side=part.scale.x,h=Math.sin(a),g=Math.cos(a)
  const len=(y-.14)/.271,edge=4*len*(1-len)
  const mask=g>0?clamp((Math.abs(p.getZ(i)-.013)-.033)*22):1
  const k=fit.noise*mask*mask*(3-2*mask)
  if(!k)continue
  const warp=3*a+9*y+side*.89,weft=5*a-17*y+side*1.24
  const u=9*a+22*y+side+.82*Math.sin(warp),v=17*a-34*y+side*3+.66*Math.sin(weft)
  const z=Math.sin(u)+fit.detail*Math.sin(v)
  const m=Math.cos(u),n=Math.cos(v)*fit.detail
  const da=m*(9+2.46*Math.cos(warp))+n*(17+3.3*Math.cos(weft))
  const dy=m*(22+7.38*Math.cos(warp))-n*(34+11.22*Math.cos(weft))
  const d=k*edge*edge,radial=d*da/.165
  grain.push(3*i,g*d*z,h*d*z,h*radial,d*dy+8*k*edge*(1-2*len)*z/.271,-g*radial)
 }
 const map=Float32Array.from(free),bias=Float32Array.from(grain)
 const modes=new Float32Array(rows*4)
 return (context,turn,step,fall)=>{
  if(context.quality===0||context.reduced)return
  const {age,hit,stride}=context,side=part.scale.x
  const weight=1-(fall?.blend||0)
  if(!weight)return
  const cuff=part.userData.cuff
  const impulse=hit?clamp((hit.impulse??(hit.force||0)*14)/17)*
   (hit.blocked?.21:hit.contact==='glance'?.13:hit.high?.72:1):0
  const t=impulse?age*rate/60:0
  const lift=clamp((step?.lift||0)/.043)
  const moving=stride&&step&&stride.foot?.side===step.side
  const phase=moving?stride.t*rate/60:lift*rate*.083
  const kick=lift*(moving?clamp(Math.hypot(stride.dx,stride.dz)*8):.63)
  // La bota despega y apoya en una sola muestra. La tela libre tarda
  // unas hileras más en copiar la flexión. La corrección se anula en
  // los dos apoyos, incluso si una repetición salta el final del paso.
  const settle=moving?weight*.043*lift*(1-lift):0
  const turnLoad=clamp(Math.abs(turn)*1.4)
  const bent=clamp((1-cuff.dy)*1.24)
  const pressure=weight*(.0013*bent+.0012*turnLoad+.0034*lift)
  for(let j=1;j<rows;j++){
   const s=j/(rows-1),a=4*j
   const pulse=weight*impulse*at(shear,t,j)
   const gait=weight*kick*at(shear,phase,j)
   const rumple=weight*(impulse*at(fold,t,j)+kick*at(fold,phase,j))
   // La parte superior de la pernera lleva carga antes que el ruedo.
   // Los dos laterales ceden al mismo golpe en el mismo eje del ring.
   modes[a]=s*(pulse*.21*side*(hit?.side||0)-gait*.21+.0019*turn*side*weight)
   modes[a+1]=s*(gait*.32+rumple*.15-s*settle*fit.settleY)
   modes[a+2]=s*(pulse*.39-gait*.47-s*settle*fit.settleZ)
   modes[a+3]=s*(pressure+rumple*.36)
  }
  const attrs=part.geometry.attributes,pos=attrs.position.array,n=attrs.normal.array
  const scale=(rows-1)/(.315*Math.max(.42,cuff.dy))
  // El ruedo sigue en parte la inclinación del muslo. En el suelo,
  // el giro ya lo aporta el hueso y se suprime este ángulo adicional.
  const pitchX=fit.pitch*cuff.dx*side*weight,pitchZ=fit.pitch*cuff.dz*weight
  const wrapX=pitchX*fit.wrap,wrapZ=pitchZ*fit.wrap
  for(let j=0;j<map.length;j+=8){
   const i=map[j],r=map[j+1],f=map[j+2],x=map[j+3],z=map[j+4],curl=map[j+5]
   const reach=(r*.25+f)/(rows-1),angle=pitchX*map[j+6]+pitchZ*map[j+7]
   // Al subir el frente, el vivo se recoge en el plano de flexión.
   // Desplazarlo sólo en altura estiraba el bajo como una visera.
   const u=reach*reach,tilt=angle*u
   const dx=modes[r+4]-modes[r],dy=modes[r+5]-modes[r+1]
   const dz=modes[r+6]-modes[r+2],ds=modes[r+7]-modes[r+3]
   const swell=modes[r+3]+f*ds
   pos[i]+=modes[r]+f*dx+x*swell-wrapX*tilt
   pos[i+1]+=modes[r+1]+f*dy+curl*swell*.7+tilt
   pos[i+2]+=modes[r+2]+f*dz+z*swell-wrapZ*tilt
   let nx=n[i],nz=n[i+2]
   // Inversa traspuesta para el giro y recogido de los dos labios.
   const slope=-scale*angle*2*reach/(rows-1)
   const lift=1-scale*(dy+.7*curl*ds)
   let ny=(n[i+1]+scale*(nx*(dx+x*ds)+nz*(dz+z*ds)))/lift
   const change=(ny-nx*wrapX-nz*wrapZ)/Math.max(.2,1+slope/lift-u*(pitchX*wrapX+pitchZ*wrapZ))
   nx-=change*pitchX*u
   nz-=change*pitchZ*u
   ny-=change*slope/lift
   const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
   n[i]=nx*inv;n[i+1]=ny*inv;n[i+2]=nz*inv
  }
  const slack=weight*(.71+.21*bent+.08*lift)
  for(let j=0;j<bias.length;j+=6){
   const i=bias[j]
   pos[i]+=bias[j+1]*slack
   pos[i+2]+=bias[j+2]*slack
   const x=n[i]+bias[j+3]*slack,y=n[i+1]+bias[j+4]*slack,z=n[i+2]+bias[j+5]*slack
   const s=1/Math.sqrt(x*x+y*y+z*z)
   n[i]=x*s;n[i+1]=y*s;n[i+2]=z*s
  }
 }
}
