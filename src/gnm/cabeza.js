// Google GNM Head OpenXR v4.0, Apache-2.0. Datos de tools/gnm-anatomia.py.
// La piel, los ojos y los dientes comparten el marco de las articulaciones
// oculares. Las distancias de trabajo están expresadas en milímetros.
import raw from './anatomia.js'
import {corte} from './pelo.js'

const {abs,hypot,min,max,exp,sin}=Math
const sat=x=>min(1,max(0,x))
function ramp(x,a,b){const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
function unpack(s,C=Uint8Array){
 if(Uint8Array.fromBase64)return new C(Uint8Array.fromBase64(s).buffer)
 const t=atob(s),a=new Uint8Array(t.length)
 for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i)
 return new C(a.buffer)
}
const base=unpack(raw.p,Int16Array),flags=unpack(raw.flags),shade=unpack(raw.shade)
const parts=raw.tri.map(s=>unpack(s,Uint16Array))
function mode([axis,index,data]){
 return {scale:axis.map(v=>1000*v),ids:unpack(index,Uint16Array),values:unpack(data,Int8Array)}
}
const identity=raw.shape.map(mode),shapes=raw.morph.map(mode)
const motions=['parpadeo','respirar','atencion','sonrisa','esfuerzo']

// Combinaciones fijas de los modos de identidad. Los rasgos se mantienen
// constantes tanto al cambiar de indumentaria como al repetir una jugada.
const traits=[
 [.72,-.62,.5,-.2,.43,-.54,.75,.64,.22,-.12],
 [-.83,.14,-.22,.83,.69,.27,-.73,-.6,.84,-.52],
 [1.1,1.04,.66,.22,-.26,.39,-.18,.4,-1.09,-.15],
 [-.24,-1.2,.05,-1.02,-.73,.88,.66,.22,.09,1.03],
 [.07,.52,-.93,-.27,1.26,-.39,-.62,.83,.79,-.55],
 [-.69,.57,.73,.48,-1.09,.59,.35,-.89,.61,.75],
 [.55,-.72,-.78,1.17,.63,-.43,-.46,.49,-.59,.33],
 [-.02,-.32,1.25,.05,.27,1.07,-.45,.61,-.26,.47],
 [.31,.29,-.41,-.95,-.62,-.52,1.02,-1.2,-.31,-.89]
]
function add(field,coeff,target){
 const {ids,values,scale}=field
 const x=scale[0]*coeff,y=scale[1]*coeff,z=scale[2]*coeff
 for(let i=0;i<ids.length;i++){
  const k=ids[i]*3
  target[k]+=values[3*i]*x
  target[k+1]+=values[3*i+1]*y
  target[k+2]+=values[3*i+2]*z
 }
}
function sculpt(id){
 const p=Float32Array.from(base,v=>v/64)
 const pivot=raw.pivots[0].map(v=>v.map(x=>1000*x))
 traits[id].forEach((c,i)=>{
  add(identity[i],c,p)
  for(let eye=0;eye<2;eye++)for(let k=0;k<3;k++)pivot[eye][k]+=1000*raw.pivots[i+1][eye][k]*c
 })
 for(let k=0;k<3;k++){
  const mid=.5*(pivot[0][k]+pivot[1][k])
  for(let i=k;i<p.length;i+=3)p[i]-=mid
  for(const eye of pivot)eye[k]-=mid
 }
 return {p,pivot}
}

export function gnmHead(T,{
 id=0,origin=[0,0,0],scale=[1,1,1],forward=1,
 skull=2,chest=1,materials=[0,1,2,3],style=id,facialHair=true,
 neckLength=0,neckWidth=1,hair=true
}={}){
 id=(id%traits.length+traits.length)%traits.length
 const {p,pivot}=sculpt(id),len=flags.length
 const maxVertices=hair?62000:len
 const points=new Float32Array(maxVertices*3),tint=new Float32Array(maxVertices*3)
 const uv=new Float32Array(maxVertices*2),ink=new Float32Array(maxVertices*3)
 const bones=new Uint16Array(maxVertices*4),influence=new Float32Array(maxVertices*4)
 const sx=.001*scale[0]*forward,sy=.001*scale[1],sz=.001*scale[2]*forward
 const geom=new T.BufferGeometry()
 const zero=raw.pivots[0][0].map((q,k)=>500*(q+raw.pivots[0][1][k]))
 const beard=facialHair?[.09,.25,.04,.52,.19,.02,.36,.58,.31][id]:0
 let count=0
 function vertex(x,y,z,r,g,b,u,v,w=1){
  const i=count++,j=i*3
  if(i>=maxVertices)throw Error('GNM · presupuesto de vértices')
  points[j]=origin[0]+x*sx;points[j+1]=origin[1]+y*sy;points[j+2]=origin[2]+z*sz
  tint[j]=r;tint[j+1]=g;tint[j+2]=b
  uv[i*2]=u;uv[i*2+1]=v
  bones[i*4]=skull;bones[i*4+1]=chest
  influence[i*4]=w;influence[i*4+1]=1-w
  return i
 }
 for(let i=0;i<len;i++){
  const j=3*i,mask=flags[i],occlusion=shade[i]/255
  let x=p[j],y=p[j+1],z=p[j+2]
  const X=base[j]/64-zero[0],Y=base[j+1]/64-zero[1],Z=base[j+2]/64-zero[2],ax=abs(X)
  // Huesos interpolados en la nuca. La mandíbula gira libremente sobre el cuello.
  const rear=1-ramp(Z,-22,5),throat=ramp(-Y,105,151)*rear
  const rotation=1-ramp(-Y,69,160)*rear
  const radius=hypot(x,(z+94)*1.075)
  const width=neckWidth*(55+16*ramp(-Y,155,186))
  const gain=1+throat*(width/max(28,radius)-1)
  x*=gain;z=(z+94)*gain-94
  y-=neckLength*ramp(-Y,119,181)*rear
  if(mask&8){
   const center=pivot[x>0?0:1]
   vertex(x,y,z,1,1,1,.5+forward*(x-center[0])/30.2,.5+(y-center[1])/30.2)
   continue
  }
  if(mask&(16|32|64)){
   const light=1-.8*occlusion
   const color=mask&16?[.8,.752,.641]:mask&64?[.42,.093,.088]:[.45,.126,.121]
   vertex(x,y,z,light*color[0],light*color[1],light*color[2],X/90,Y/90)
   continue
  }
  const front=ramp(Z,-44,3)*(1-ramp(ax,59,75))
  const mouth=mask&3?1:0,ear=mask&4?1:0
  const blush=front*exp(-(((ax-42)/20)**2+((Y+32)/20)**2))
  const eye=exp(-(((ax-31)/16.3)**4+(Y/9.8)**4))
  const wrinkle=exp(-(((ax-31)/19)**2+((Y-7)/12)**2))*front
  const jaw=(1-ramp(-Y,112,139))*ramp(-Y,58-ax*.81,87-ax*.54)*ramp(Z,-69,-10)
  const moustache=ramp(-Y,45,54)*(1-ramp(-Y,63,71))*(1-ramp(ax,14,29))*front
  const stubble=(.63+.37*sin(1.27*X+5.19*Y+2.88*Z)**2)*beard*min(1,max(jaw,moustache))
  const inner=mask&128?1:.36
  const light=(1-.13*throat)*(1-.72*occlusion)*(1-.18*wrinkle)*(1-.87*stubble*(1-mouth))*inner
  const r=light*(1+.088*blush+.18*ear-.026*mouth)
  const g=light*(1-.09*blush-.18*ear-(mask&1?.55:.39)*mouth)
  const b=light*(1-.037*blush-.07*ear-.18*mouth)
  vertex(x,y,z,r,g,b,(x+.37*z)/118,y/118,rotation)
  // UV frontales ligadas al rostro neutro. Los pliegues no deslizan la textura.
  ink[j]=.5+X*.00513*forward;ink[j+1]=.383-Y*(Y>0?.00391:.00462)
  ink[j+2]=front*(1-eye)*(1-.77*mouth)*ramp(Y,-128,-100)*(1-ramp(Y,44,64))*inner
 }
 const locks=hair?corte(p,flags,parts[0],style,vertex):[]
 const index=[]
 for(const [i,tri] of [parts[0],locks,parts[1],parts[2]].entries()){
  if(!tri.length)continue
  geom.addGroup(index.length,tri.length,materials[i])
  for(const t of tri)index.push(t)
 }
 geom.setIndex(index)
 for(const [name,a,n] of [['position',points,3],['uv',uv,2],['color',tint,3],['ink',ink,3],['skinIndex',bones,4],['skinWeight',influence,4]]){
  geom.setAttribute(name,new T.BufferAttribute(a.slice(0,count*n),n))
 }
 geom.computeVertexNormals()
 geom.morphTargetsRelative=true
 geom.morphAttributes.position=shapes.map((mode,i)=>{
  const delta=new Float32Array(count*3)
  add(mode,1,delta)
  for(let j=0;j<len*3;j+=3){
   delta[j]*=sx;delta[j+1]*=sy;delta[j+2]*=sz
  }
  const attr=new T.BufferAttribute(delta,3);attr.name=motions[i]
  return attr
 })
 geom.userData.gnm={version:4,id,style,skinVertices:len,eye:pivot,origin,scale,forward}
 return geom
}
