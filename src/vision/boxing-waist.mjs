import * as T from 'three'

// Secciones de la cintura en el espacio de la pelvis. La cinta tensa
// une los puntos de apoyo sin hundirse en los huecos entre abdominales.
const sectors=32,arc=2*Math.PI/sectors,offset=.028
const dx=Float64Array.from({length:sectors},(_,i)=>Math.sin(i*arc))
const dz=Float64Array.from({length:sectors},(_,i)=>Math.cos(i*arc))
const ring=()=>new Float64Array(sectors)

function edges(geo){
 const {position,skinIndex,skinWeight}=geo.attributes
 const allowed=new Uint8Array(position.count)
 for(let i=0;i<allowed.length;i++){
  const y=position.getY(i)
  if(!skinIndex){allowed[i]=y>=0;continue}
  // La parte alta del abdomen puede tapar la cinta mientras se levanta.
  // El apoyo del pantalón termina debajo de las costillas.
  if(y<.14||y>.423||Math.abs(position.getX(i))>.38)continue
  let torso=true
  for(let j=i*4;j<i*4+4;j++){
   if(skinWeight.array[j]&&skinIndex.array[j]>3)torso=false
  }
  allowed[i]=Number(torso)
 }
 const ind=geo.index.array,list=[],seen=new Set()
 for(let i=0;i<ind.length;i++){
  const a=ind[i],b=ind[i%3===2?i-2:i+1]
  if(!allowed[a]||!allowed[b])continue
  const key=Math.min(a,b)*position.count+Math.max(a,b)
  if(!seen.has(key)){seen.add(key);list.push(a*3,b*3)}
 }
 return Uint32Array.from(list)
}

function section(points,lines,height,support,radius,vertices){
 support.fill(0)
 for(let i=0;i<lines.length;i+=2){
  const a=lines[i],b=lines[i+1],u=points[a+1],v=points[b+1]
  if((u<height)===(v<height))continue
  const t=(height-u)/(v-u)
  const x=points[a]+t*(points[b]-points[a])
  const z=points[a+2]+t*(points[b+2]-points[a+2])-offset
  for(let j=0;j<sectors;j++)support[j]=Math.max(support[j],x*dx[j]+z*dz[j])
 }
 // Al incorporarse, el abdomen se pliega sobre la goma. Tensar también
 // las filas vecinas antes de que un nuevo pliegue alcance el plano.
 if(vertices)for(let v=0;v<vertices.length;v++){
  const i=vertices[v],d=Math.abs(points[i+1]-height)
  if(d>.052)continue
  const x=points[i],z=points[i+2]-offset
  const penalty=d*(1.18+3000*d*d)
  for(let j=0;j<sectors;j++)support[j]=Math.max(support[j],x*dx[j]+z*dz[j]-penalty)
 }
 // Intersectar cada radio con los planos de soporte de la sección.
 for(let i=0;i<sectors;i++){
  let r=support[i]
  for(let j=1;j<sectors/4;j++){
   r=Math.min(r,Math.min(support[(i+j)%sectors],support[(i+sectors-j)%sectors])/dz[j])
  }
  radius[i]=r
 }
}

export function fitWaist(waist){
 const pelvis=waist.parent,body=pelvis.parent?.children.find(m=>m.isSkinnedMesh)
 if(!body)return null
 const {position,normal}=waist.geometry.attributes,base=position.array.slice(),norm=normal.array.slice()
 const belt=edges(waist.geometry),lines=edges(body.geometry)
 const {skinWeight,skinIndex,position:skin}=body.geometry.attributes
 const vertices=Uint32Array.from(new Set(lines))
 const navel=vertices.filter(i=>skin.array[i+1]>.366&&skin.array[i+1]<.38&&
   skin.array[i+2]>.17&&Math.abs(skin.array[i])<.04)
 const local=new Float32Array(skin.count*3)
 const inverse=new T.Matrix4(),matrices=Array.from({length:4},()=>new T.Matrix4())
 const support=ring(),lo=ring(),mid=ring(),hi=ring(),lower=ring(),middle=ring(),upper=ring()
 section(base,belt,.07,support,lo)
 section(base,belt,.105,support,mid)
 section(base,belt,.14,support,hi)
 const bind=[]
 for(let i=0;i<base.length;i+=3){
  const x=base[i],y=base[i+1],z=base[i+2]-offset
  if(y<=-.11)continue
  const r=Math.hypot(x,z),a=Math.atan2(x,z)/arc+sectors,j=Math.floor(a)
  if(r<.01)continue
  const smooth=T.MathUtils.smoothstep
  const patch=(1-smooth(Math.abs(x),.077,.128))*smooth(y,.001,.033)*(1-smooth(y,.115,.14))
  bind.push(i,x/r,z/r,j%sectors,a-j,Math.min(y/.07,2),y>0?smooth(z/r,-.18,.63):0,patch)
 }
 const map=Float64Array.from(bind)
 let active=false
 return quality=>{
  const p=position.array,n=normal.array
  if(quality===0){
   if(active){p.set(base);n.set(waist.userData.basis||norm);position.needsUpdate=normal.needsUpdate=true}
   active=false
   return
  }
  // El esqueleto ya recibió la pose de este fotograma, pero la matriz
  // mundial todavía corresponde al anterior. Usar sólo el espacio local.
  inverse.compose(pelvis.position,pelvis.quaternion,pelvis.scale).invert()
  for(let i=0;i<4;i++)matrices[i].multiplyMatrices(inverse,body.skeleton.bones[i].matrix)
  const src=skin.array,weights=skinWeight.array,bones=skinIndex.array
  for(let v=0;v<vertices.length;v++){
   const i=vertices[v],x=src[i],y=src[i+1],z=src[i+2]
   let X=0,Y=0,Z=0
   for(let j=0;j<4;j++){
    const k=i/3*4+j,w=weights[k]
    if(!w)continue
    const e=matrices[bones[k]].elements
    X+=w*(e[0]*x+e[4]*y+e[8]*z+e[12])
    Y+=w*(e[1]*x+e[5]*y+e[9]*z+e[13])
    Z+=w*(e[2]*x+e[6]*y+e[10]*z+e[14])
   }
   local[i]=X;local[i+1]=Y;local[i+2]=Z
  }
  // Al plegarse el tronco, la cinturilla se comprime en vertical por
  // delante. Medir los aros en esa misma coordenada acortada. La parte
  // lumbar conserva la altura y la prenda deja sitio al pliegue de piel.
  let height=0
  for(let i=0;i<navel.length;i++)height+=local[navel[i]+1]
  const bend=navel.length?T.MathUtils.clamp((.152-height/navel.length)/.132,0,.61):0
  if(bend)for(let v=0;v<vertices.length;v++){
   const i=vertices[v],x=local[i],z=local[i+2]-offset
   const front=T.MathUtils.smoothstep(z/Math.sqrt(x*x+z*z+.00001),-.18,.63)
   local[i+1]/=1-bend*front
  }
  section(local,lines,.07,support,lower,vertices)
  section(local,lines,.105,support,middle,vertices)
  section(local,lines,.14,support,upper,vertices)
  for(let i=0;i<sectors;i++){
   const top=T.MathUtils.clamp(upper[i]+.012-hi[i],-.087,.057)
   const centre=T.MathUtils.clamp(middle[i]+.015-mid[i],-.061,.047)
   const low=T.MathUtils.clamp(lower[i]+.017-lo[i],-.065,.04)
   lower[i]=Math.max(.75*top,low,centre-.034)
   middle[i]=Math.max(.5*(lower[i]+top),centre)
   upper[i]=Math.max(top,middle[i]-.042)
  }
  for(let v=0;v<map.length;v+=8){
   const i=map[v],x=map[v+1],z=map[v+2],j=map[v+3],k=(j+1)%sectors
   const f=map[v+4],u=map[v+5]
   const a=lower[j]+f*(lower[k]-lower[j]),b=middle[j]+f*(middle[k]-middle[j])
   // Prolongar parte de la tensión hasta el canesú. Fijar la costura
   // inferior a su ancho de reposo producía un vuelo rígido de perfil.
   const c=upper[j]+f*(upper[k]-upper[j]),start=.56*a
   let slope=u<0?start*.07/.11:u<1?a-start:u<1.5?2*(b-a):2*(c-b)
   const move=u<1?start+u*slope:u<1.5?a+(u-1)*slope:b+(u-1.5)*slope
   const stretch=1-bend*map[v+6]
   let tx=x*move,tz=z*move
   const patch=map[v+7]
   if(patch){
    // El aplique bordado es más firme que la goma. Deformar fondo,
    // ribete y galones con el mismo plano para conservar su espesor.
    const axis=z>0?0:sectors/2,sign=z>0?1:-1
    const start=.78*lower[axis],tilt=middle[axis]-start
    const skew=middle[(axis+1)%sectors]-middle[(axis+sectors-1)%sectors]
    tx+=patch*(base[i]*lower[axis]/.25-tx)
    tz+=patch*(sign*(start+(u-.5)*tilt)+base[i]*skew/(.5*dx[1])-tz)
    slope+=patch*(tilt-slope)
   }
   p[i]=base[i]+tx;p[i+1]=base[i+1]*stretch;p[i+2]=base[i+2]+tz
   const nx=norm[i],nz=norm[i+2]
   const ny=(norm[i+1]-(nx*x+nz*z)*slope/.07)/stretch
   const scale=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
   n[i]=nx*scale;n[i+1]=ny*scale;n[i+2]=nz*scale
  }
  active=true
  position.needsUpdate=normal.needsUpdate=true
 }
}
