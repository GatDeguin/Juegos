// Piezas para armar utilería: formas paramétricas unidas en pocas mallas y un
// único material que resuelve madera, pintura gastada, piedra, tejas y plantas.
import * as T from 'three'
import {st} from './estado.mjs'

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,PI,sqrt,max,min}=Math
// Tipo de superficie que lee el sombreador.
export const PINTURA=0,MADERA=1,PIEDRA=2,TEJA=3,LUZ=4,PLANTA=5,ROCA=6,TRONCO=7

let seed=1
export const reseed=n=>{seed=n}
export const rnd=()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}

export function rbox(w,h,d,r=.02){ // caja con aristas redondeadas
 const g=new T.BoxGeometry(1,1,1,5,5,5),p=g.attributes.position,n=g.attributes.normal,S=[w,h,d];r=min(r,w/2.01,h/2.01,d/2.01)
 for(let i=0;i<p.count;i++){
  const v=[p.getX(i),p.getY(i),p.getZ(i)].map((t,k)=>{const s=Math.round((t+.5)*5),H=S[k]/2;return [-H,-H+r*.35,-H+r,H-r,H-r*.35,H][s]}),q=v.map((x,k)=>T.MathUtils.clamp(x,-S[k]/2+r,S[k]/2-r)),e=v.map((x,k)=>x-q[k]),l=Math.hypot(...e)
  if(l>1e-7){for(let k=0;k<3;k++)v[k]=q[k]+e[k]/l*r;n.setXYZ(i,e[0]/l,e[1]/l,e[2]/l)}
  p.setXYZ(i,...v)
 }
 return g
}
export const cyl=(a,b,h,n=14,open=false)=>new T.CylinderGeometry(a,b,h,n,1,open)
export const lathe=(pts,n=24)=>new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),n)
// Tubo a lo largo de una curva, con radio variable y costillas.
export function sweep(pts,radius,{n=16,m=10,ribs=0,depth=0}={}){
 const c=pts.isCurve?pts:new T.CatmullRomCurve3(pts),f=c.computeFrenetFrames(n,false),P=[],N=[],ix=[]
 for(let i=0;i<=n;i++){const t=i/n,o=c.getPointAt(t),R=radius(t)
  for(let j=0;j<=m;j++){const a=j/m*2*PI,r=R*(1-depth*(.5-.5*cos(a*ribs))),d=f.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(f.binormals[i],sin(a));P.push(o.x+d.x*r,o.y+d.y*r,o.z+d.z*r);N.push(d.x,d.y,d.z)
   if(i<n&&j<m){const k=i*(m+1)+j;ix.push(k,k+m+1,k+1,k+1,k+m+1,k+m+2)}}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(ix);g.computeVertexNormals();return g
}
export function surface(nu,nv,f){
 const p=[],ix=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const q=f(i/nu,j/nv);p.push(q.x,q.y,q.z);if(i<nu&&j<nv){const a=j*(nu+1)+i;ix.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g
}
// Suma de piezas con color y superficie propios: se dibujan de una sola vez.
export class Kit{
 constructor(){this.p=[];this.n=[];this.c=[];this.s=[];this.q=[];this.i=[]}
 add(geo,color,kind=PINTURA,{at=[0,0,0],rot=[0,0,0],scale=1,rough=.7,metal=0,shade}={}){
  const m=new T.Matrix4().compose(V(...at),new T.Quaternion().setFromEuler(new T.Euler(...rot)),typeof scale==='number'?V(scale,scale,scale):V(...scale)),nm=new T.Matrix3().getNormalMatrix(m)
  const P=geo.attributes.position,N=geo.attributes.normal,C=new T.Color(color),v=V(),b=this.p.length/3,o=rnd()*40
  geo.computeBoundingBox();const z=geo.boundingBox.getSize(V()),S=z.toArray(),ax=[0,1,2].sort((a,b)=>S[b]-S[a])
  for(let i=0;i<P.count;i++){
   const L=[P.getX(i),P.getY(i),P.getZ(i)];v.set(...L).applyMatrix4(m);this.p.push(v.x,v.y,v.z);this.q.push(L[ax[0]]+o,L[ax[1]]+o*.37,L[ax[2]]-o*.71)
   const k=shade?shade(...L):1;this.c.push(C.r*k,C.g*k,C.b*k);this.s.push(kind,rough,metal);v.set(N.getX(i),N.getY(i),N.getZ(i)).applyMatrix3(nm).normalize();this.n.push(v.x,v.y,v.z)
  }
  const flip=m.determinant()<0
  if(geo.index)for(let i=0;i<geo.index.count;i+=3){const a=geo.index.getX(i),c=geo.index.getX(i+1),d=geo.index.getX(i+2);this.i.push(b+a,b+(flip?d:c),b+(flip?c:d))}
  else for(let i=0;i<P.count;i++)this.i.push(b+i)
  geo.dispose();return this
 }
 box(w,h,d,color,kind,x,y,z,o={}){return this.add(o.r===0?new T.BoxGeometry(w,h,d):rbox(w,h,d,o.r||min(w,h,d)*.14),color,kind,{...o,at:[x,y,z]})}
 bar(a,b,r,color,kind=PINTURA,o={}){ // barra entre dos puntos
  const d=V().subVectors(b,a),l=d.length(),g=o.flat?rbox(r*2,l,o.flat,r*.3):cyl(r,r,l,o.n||8),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),e=new T.Euler().setFromQuaternion(q)
  return this.add(g,color,kind,{...o,at:V().addVectors(a,b).multiplyScalar(.5).toArray(),rot:[e.x,e.y,e.z]})
 }
 geometry(){
  const g=new T.BufferGeometry(),f=(k,a)=>g.setAttribute(k,new T.Float32BufferAttribute(a,3))
  f('position',this.p);f('normal',this.n);f('color',this.c);f('surf',this.s);f('grain',this.q);g.setIndex(this.i);g.computeBoundingSphere();return g
 }
}

const NOISE=`
float gh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gf(vec3 p){return gn(p)*.55+gn(p*2.03+7.1)*.28+gn(p*4.1+3.7)*.17;}
`
export const wind={uT:{value:0},uW:{value:new T.Vector2()}}
export function propMaterial({moss=0}={}){
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),uMoss={value:moss}
 m.onBeforeCompile=s=>{
  Object.assign(s.uniforms,wind,{uMoss})
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 surf,grain;varying vec3 vS,vG,vWN,vWP;varying float vUp;uniform float uT;uniform vec2 uW;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
vS=surf;vG=grain;vUp=position.y;vec3 org=vec3(0.);
#ifdef USE_INSTANCING
org=instanceMatrix[3].xyz;vWN=mat3(instanceMatrix)*normal;vG+=fract(org.x*.37+org.z*.71)*9.;
#else
vWN=mat3(modelMatrix)*normal;
#endif
if(surf.x>4.5&&surf.x<5.5){float a=min(position.y*position.y*.16,.5),w=length(uW);vec2 d=uW/(w+.01);float g=sin(uT*(1.6+w*.16)+org.x*.31+org.z*.27+position.x*3.)*.6+sin(uT*3.7+position.x*6.+position.z*5.)*.25+.7;transformed.xz+=d*a*min(w*.055,.6)*g;}
#ifdef USE_INSTANCING
vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
vWP=(modelMatrix*vec4(transformed,1.)).xyz;
#endif`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vS,vG,vWN,vWP;varying float vUp;uniform float uMoss;${NOISE}
float relief(float lod){float o=0.;
 if(vS.x<.5)o=gf(vG*14.)*.0012;
 else if(vS.x<1.5)o=(gn(vec3(vG.x*1.6,vG.yz*55.))*.6+gn(vec3(vG.x*3.,vG.yz*130.))*.4)*.0035*lod;
 else if(vS.x<2.5){vec2 q=vec2(abs(normalize(vWN).x)>.6?vWP.z:vWP.x,vWP.y)*vec2(2.1,3.6);float r=floor(q.y);q.x+=mod(r,2.)*.5+gh(vec3(r,2.,5.))*.3;vec2 f=abs(fract(q)-.5);float j=smoothstep(.5,.43,f.x)*smoothstep(.5,.42,f.y);o=j*.03*lod+gf(vWP*9.)*.02*lod;}
 else if(vS.x<3.5){float x=vG.x*4.2;o=(abs(sin(x*3.14159))*.05+fract(vG.y*2.6)*.03)*lod;}
 else if(vS.x<5.5)o=0.;
 else if(vS.x<6.5)o=(gf(vG*3.)*.1+gf(vG*13.)*.03)*lod;
 else o=(smoothstep(.3,.65,gn(vec3(vG.x*2.4,vG.yz*13.)))*.05+gn(vec3(vG.x*9.,vG.yz*34.))*.012)*lod;
 return o;
}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
{float k=vS.x,n=gf(vG*5.);vec3 nw=normalize(vWN);if(k<3.5||k>4.5)diffuseColor.rgb*=.66;
 if(k<.5){float chip=smoothstep(.72,.76,gf(vG*vec3(11.,11.,11.)+3.));diffuseColor.rgb*=.86+.22*n;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.15,.1),chip*.35*(1.-vS.z));}
 else if(k<1.5){float g=gn(vec3(vG.x*1.6,vG.yz*55.)),r=gn(vec3(vG.x*.7,vG.yz*16.));diffuseColor.rgb*=mix(.55,1.18,g*.45+r*.55);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4)))*1.2,.35*n);}
 else if(k<2.5){vec2 q=vec2(abs(nw.x)>.6?vWP.z:vWP.x,vWP.y)*vec2(2.1,3.6);float r=floor(q.y);q.x+=mod(r,2.)*.5+gh(vec3(r,2.,5.))*.3;diffuseColor.rgb*=.62+.6*gh(vec3(floor(q),3.))*.6+.25*n;}
 else if(k<3.5)diffuseColor.rgb*=(.8+.32*gh(vec3(floor(vG.x*4.2),floor(vG.y*2.6),1.)))*(.8+.3*n)*(.62+.38*smoothstep(0.,.22,fract(vG.y*2.6)))*(.7+.3*abs(sin(vG.x*13.195)));
 else if(k<5.5&&k>4.5)diffuseColor.rgb*=.8+.4*gn(vWP*2.);
 else if(k<6.5&&k>5.5){diffuseColor.rgb*=.5+.95*gf(vG*2.2);float up=smoothstep(.35,.85,nw.y+gf(vG*4.)*.5-.25);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.075,.018)*(.7+.8*n),up*uMoss);}
 else if(k>6.5){diffuseColor.rgb*=.45+1.*gn(vec3(vG.x*2.4,vG.yz*13.));float up=smoothstep(.2,.9,nw.y+n*.5-.2);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.075,.018),up*uMoss*.8);}
}`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vS.y+(gf(vG*18.)-.5)*.35,.08,1.);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=vS.z;')
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float px=length(fwidth(vWP)),lod=1.-smoothstep(.01,.06,px);if(vS.x<4.||vS.x>5.5){float h=relief(lod);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float d=dot(sx,r1);vec3 gr=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(max(abs(d),1e-9)*normal-gr);}}`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
if(vS.x>3.5&&vS.x<4.5)totalEmissiveRadiance+=diffuseColor.rgb*vS.z*30.;`)
   .replace('float metalnessFactor=vS.z;','float metalnessFactor=vS.x>3.5&&vS.x<4.5?0.:vS.z;')
 }
 m.customProgramCacheKey=()=>'utileria';return m
}
export function rockGeometry(s,detail=3){
 const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,v=V(),N=st.perlin
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i);let r=1+.28*N(v.x*1.1+s*3.1,v.z*1.1+v.y*.9+s)+.14*N(v.x*2.7-s,v.y*2.7+v.z*2.1+s*2)
  // Caras planas: corta la esfera con algunos planos para que parezca piedra partida.
  for(let k=0;k<7;k++){const a=k*2.4+s,y=sin(k*1.7+s*2)*.8,c=sqrt(1-y*y),d=v.x*cos(a)*c+v.y*y+v.z*sin(a)*c;if(d>0)r=min(r,(.74+.12*sin(k*3+s))/max(d,.05))}
  v.multiplyScalar(r);p.setXYZ(i,v.x,v.y*.72,v.z)
 }
 // Une vértices repetidos para un sombreado continuo.
 const map=new Map(),P=[],ix=[];for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(4)).join();if(!map.has(k)){map.set(k,P.length/3);P.push(p.getX(i),p.getY(i),p.getZ(i))}ix.push(map.get(k))}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(P,3));o.setIndex(ix);o.computeVertexNormals();g.dispose();return o
}
