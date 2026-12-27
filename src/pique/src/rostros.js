// La cancha de Pique tiene Z vertical y el esqueleto mira hacia -Y.
// Los modelos GNM se transforman en reposo. La misma matriz de huesos
// que mueve las manos resuelve la nuca en vivo y en las repeticiones.
import * as T from 'three'
import {unirCuello} from './equipo.js'
import {retrato} from '../../gnm/retrato.js'
const {cos,sin,hypot,abs,min,max,exp}=Math
const fade=T.MathUtils.smoothstep

export function prepararTorso(g,J){
 const P=g.attributes.position,I=g.index.array,idx=[]
 const altura=J.zn+.004*J.k
 const arriba=i=>P.getZ(i)>altura&&abs(P.getX(i))<.128
 for(let i=0;i<I.length;i+=3){
  if(arriba(I[i])&&arriba(I[i+1])&&arriba(I[i+2]))continue
  idx.push(I[i],I[i+1],I[i+2])
 }
 g.setIndex(idx)
 // Muestreamos el contorno del cuello original a la altura del corte.
 // Cada vértice del injerto sigue esa sección al girar la cabeza.
 const radio=[],cy=J.skel.eye[1]+.094*J.k
 for(let i=0;i<P.count;i++){
  const z=P.getZ(i),x=P.getX(i),y=P.getY(i)-cy
  if(abs(z-altura)>.011||hypot(x,y)>.092)continue
  const r=hypot(x,y)||1
  radio.push([x/r,y/r,r,z])
 }
 g.userData.seccion={altura,radio,cy}
}

const plantel={r8:[2,1],r15:[6,2],r23:[3,3]}
const opciones=[8,1,7,0,4,5]
export function perfilar(c,J,tono,peinado,n=0){
 const [id,ojos]=plantel[c.key]||[opciones[n]??8,[0,1,2,0,3,0][n]??0]
 const style=({corto:0,rulos:2,afro:5,rapado:7})[peinado]??0
 const actual=c.rostro
 const color=new T.Color(tono).multiply(new T.Color(.97,.96,1.04))
 if(actual?.id===id&&actual.peinado===peinado){
  actual.materials[0].color.copy(color)
  return
 }
 const k=J.k,h=J.skel,ix=c.rig.ix
 const [ex,ey,ez]=h.eye
 const head=retrato(T,{
  id,origin:[0,0,0],scale:[1.035*k,.997*k,1.006*k],style,
  skull:ix.head,chest:ix.neck01,eyeTone:ojos,tint:color,neckWidth:1.05,
  hairColor:J.mesh.pelo.col||0x241811
 })
 const {geometry:g,mesh}=head
 const skin=head.materials[0],base=skin.onBeforeCompile
 skin.customProgramCacheKey=()=> 'pique-gnm-1'
 skin.envMapIntensity=.86
 head.materials[2].color.setScalar(.87)
 head.materials[2].envMapIntensity=.37
 skin.onBeforeCompile=s=>{
  base(s)
  unirCuello(s,c.dermis.color,J.zn,J.skel.eye[1]+.094*J.k)
  s.fragmentShader=s.fragmentShader.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   vec3 wn=inverseTransformDirection(normal,viewMatrix);
   float up=dot(wn,normalize(vec3(-.26,-.44,1.)));
   reflectedLight.indirectDiffuse*=.835+.28*wn.z;
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.197,.208,.249)*(.72+.51*up);
   reflectedLight.indirectSpecular*=.76;
  `)
 }
 const {altura,radio,cy}=c.parts.piel.geometry.userData.seccion
 const {position:v,skinIndex:j,skinWeight:w}=g.attributes
 const {skinVertices}=g.userData.gnm
 for(let i=0;i<v.count;i++){
  let x=v.getX(i),y=ey-v.getZ(i),z=ez+v.getY(i)
  if(i>=skinVertices&&(style===5||style===2)){
   const r=style===5?.041:.012
   const u=fade((z-ez)/k,.018,.086)
   const f=.73+.27*u
   const curl=sin(263*x+129*y)*cos(152*z-210*x)*.065+sin(230*y-192*z)*.07
   const t=r*(1+curl)*f*fade(z,ez-.018*k,ez+.055*k)
   x+=x*t*10.97;y+=(y-ey-.086*k)*t*9.8;z+=t*u*.57
  }
  const l=(altura-z)/k
  if(l>-.012&&i<skinVertices){
   const a=fade(l,-.012,.002),b=fade(l,.002,.013)
   const d=hypot(x,y-cy)||1,nx=x/d,ny=(y-cy)/d
   let suma=0,res=0
   for(const [rx,ry,r,h] of radio){
    const q=exp(-95*(1-rx*nx-ry*ny)-2e4*(altura-h)**2)
    suma+=q;res+=q*r
   }
   const medida=suma>1e-4?res/suma:.059*k
   const ratio=1+a*((medida+.0025-.019*b-.019*fade(l,.011,.038))/max(.027,d)-1)
   x*=ratio;y=cy+(y-cy)*ratio
   const t=fade(l,-.012,-.001)
   if(t>0){
    const q=w.getX(i)*(1-t)
    j.setXY(i,ix.head,ix.neck01);w.setXY(i,q,1-q)
   }
  }
  v.setXYZ(i,x+ex,y,z)
 }
 for(const m of g.morphAttributes.position){
  for(let i=0;i<skinVertices;i++)m.setXYZ(i,m.getX(i),-m.getZ(i),m.getY(i))
 }
 g.computeVertexNormals()
 mesh.bind(c.E,new T.Matrix4())
 mesh.frustumCulled=false
 mesh.visible=c.pov.value<.5
 if(actual){
  c.g.remove(actual.mesh)
  actual.geometry.dispose()
  for(const m of actual.materials)m.dispose()
 }
 c.g.add(mesh)
 c.cabeza=[mesh]
 c.rostro=Object.assign(head,{id,peinado})
}

export function cara(c,t,accion,balon,ganador,quieto,pose){
 const m=c.rostro
 if(!m)return
 c.dermis.pelota.value.fromArray(balon)
 m.mesh.visible=c.pov.value<.5
 if(!m.mesh.visible)return
 const R=c.rig,r=pose?.cabeza||R.r('head'),p=pose?.ojo||R.eyes()
 c.dermis.color.perfil.set(...(pose?.cuello||R.r('neck01')))
 const dx=balon[0]-p[0],dy=balon[1]-p[1],dz=balon[2]-p[2]
 const l=max(.18,hypot(dx,dy,dz))
 const cerca=quieto?0:1-fade(l,4,11)
 const horizontal=(dx*r[0]+dy*r[3]+dz*r[6])/l
 const vertical=(dx*r[2]+dy*r[5]+dz*r[8])/l
 const s=.428*c.K.num,etapa=t+s
 const esfuerzo=min(1,(pose?.vel??accion)*.143+c.sudor.value*.21)
 const lapso=3.81+.35*cos(s)
 const blink=exp(-(((etapa%lapso-.37)/.052)**2))
 m.update({blink:.097+.903*blink,focus:quieto?.115:.52+.3*esfuerzo,
  strain:esfuerzo*.74,smile:ganador?.89:quieto?.113:0,
  breath:.13+.21*c.sudor.value+.068*sin(2.68*etapa),
  x:.38*cerca*horizontal+.025*sin(1.83*etapa),
  y:.277*cerca*vertical+.016*sin(3.04*etapa)})
}
