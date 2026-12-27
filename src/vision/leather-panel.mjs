import {leatherLoad} from './bag-mechanics.mjs'
// Coordenadas de la piel en reposo. Cada abolladura se mide sobre la tela
// desenrollada, incluso si cruza la costura trasera. Unidades del modelo 3D.
const radius=.31
const range=.34
export function leatherPanel(geo){
 const p=geo.attributes.position,n=geo.attributes.normal
 const base=p.array.slice(),normals=n.array.slice(),angle=new Float32Array(p.count)
 for(let i=0;i<p.count;i++)angle[i]=Math.atan2(base[3*i],base[3*i+2])
 const width=geo.parameters.radialSegments+1
 const step=geo.parameters.height/geo.parameters.heightSegments
 return {p,n,base,normals,angle,width,step,from:Infinity,to:0}
}
export function bendLeather(panel,model){
 const {p,n,base,normals,angle,width,step}=panel
 let from=Infinity,to=0
 const first=base[1],rows=p.count/width
 for(const hit of model.dents){
  if(model.frame-hit.frame>20||!hit.compression)continue
  const sy=hit.height*1.48
  from=Math.min(from,Math.max(0,Math.floor((first-sy-range)/step))*width*3)
  to=Math.max(to,Math.min(rows,Math.ceil((first-sy+range)/step)+1)*width*3)
 }
 const start=Math.min(from,panel.from),end=Math.max(to,panel.to)
 if(start>=end)return
 panel.from=from;panel.to=to
 const xyz=p.array,normal=n.array
 xyz.set(base.subarray(start,end),start)
 normal.set(normals.subarray(start,end),start)
 for(const hit of model.dents){
  const t=model.frame-hit.frame
  if(t<0||t>20||!hit.compression)continue
  // El guante comprime en los primeros 2 cuadros. La carga se propaga
  // por el relleno y el cuero recupera tensión antes de la siguiente mano.
  const depth=1.58*hit.compression*leatherLoad(t)
  const sy=hit.height*1.48,slip=Math.min(1,(hit.slip||0)*.23)
  const center=hit.angle,spread=.102+.018*slip+.014*t/(t+3)
  const ring=.141+.005*t,soft=Math.min(1,t/3)
  for(let j=from;j<to;j+=3){
   const dy=base[j+1]-sy
   let dx=angle[j/3]-center
   if(dx>Math.PI)dx-=2*Math.PI
   else if(dx<-Math.PI)dx+=2*Math.PI
   dx*=radius
   const d2=dx*dx+dy*dy*1.25
   if(d2>=range*range)continue
   const d=Math.sqrt(d2)
   const cup=Math.exp(-d2/(spread*spread))
   const lip=(.116+.117*soft)*Math.exp(-((d-ring)**2)/.0021)
   // Pliegue secundario bajo compresión, con desplazamiento por rozamiento.
   const wave=(56+18*slip)*dy+dx*23*hit.side
   const crease=.021*lip*Math.sin(wave)
   const push=depth*(cup-lip+crease)
   const r=Math.hypot(base[j],base[j+2]),x=base[j]/r,z=base[j+2]/r
   const current=xyz[j]*x+xyz[j+2]*z
   const move=Math.min(push,current-r+.105)
   xyz[j]-=x*move;xyz[j+2]-=z*move
   // Derivadas de la hendidura en las direcciones tangente y vertical.
   const gradient=depth*(-2*cup/(spread*spread)+2*(d-ring)*lip/(.0021*Math.max(.0001,d)))
   const side=dx*gradient/Math.max(.63,1-push/radius)
   const nx=normal[j]+z*side,ny=normal[j+1]+1.25*dy*gradient,nz=normal[j+2]-x*side
   const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
   normal[j]=nx*inv;normal[j+1]=ny*inv;normal[j+2]=nz*inv
  }
 }
 for(const attr of [p,n]){
  attr.clearUpdateRanges()
  attr.addUpdateRange(start,end-start)
  attr.needsUpdate=true
 }
}
