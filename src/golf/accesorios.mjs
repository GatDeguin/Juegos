// Cuello, cinturón, zapatos, sombreros y lentes. Todo se modela por fórmulas.
import * as T from 'three'
import {J,rigid} from './malla.mjs'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {clamp,smoothstep:smooth,lerp}=T.MathUtils,{sin,cos,PI,abs,pow,hypot,sign,sqrt}=Math
const bump=(x,c,w)=>Math.exp(-(((x-c)/w)**2))

export function sheet(nu,nv,f){ // superficie paramétrica u,v en 0..1
 const p=[],uv=[],ix=[]
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const q=f(i/nu,j/nv);p.push(q.x,q.y,q.z);uv.push(i/nu,j/nv)
  if(i<nu&&j<nv){const a=j*(nu+1)+i;ix.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g
}
export function merge(list){
 const out=new T.BufferGeometry(),ix=[];let n=0
 const names=Object.keys(list[0].attributes).filter(k=>list.every(g=>g.attributes[k])),acc=Object.fromEntries(names.map(k=>[k,[]]))
 for(const g of list){
  for(const k of names){const a=acc[k],src=g.attributes[k].array;for(let i=0;i<src.length;i++)a.push(src[i])}
  const count=g.attributes.position.count
  if(g.index)for(const i of g.index.array)ix.push(i+n);else for(let i=0;i<count;i++)ix.push(i+n)
  n+=count
 }
 for(const k of names)out.setAttribute(k,k==='skinIndex'?new T.BufferAttribute(Uint8Array.from(acc[k]),4):new T.Float32BufferAttribute(acc[k],list[0].attributes[k].itemSize))
 out.setIndex(ix);return out
}
function ringRadii(geo,y0,y1,c,bins=40){
 const r=new Float32Array(bins),p=geo.attributes.rest.array
 for(let i=0;i<p.length;i+=3)if(p[i+1]>y0&&p[i+1]<y1&&abs(p[i])<.26){const a=Math.atan2(p[i]-c.x,p[i+2]-c.z),b=Math.floor((a+PI)/(2*PI)*bins)%bins;r[b]=Math.max(r[b],hypot(p[i]-c.x,p[i+2]-c.z))}
 for(let i=0;i<bins;i++)if(!r[i])r[i]=r[(i+bins-1)%bins]||.12
 for(let k=0;k<3;k++){const q=r.slice();for(let i=0;i<bins;i++)r[i]=(q[i]*2+q[(i+1)%bins]+q[(i+bins-1)%bins])/4}
 return a=>{const f=(((a+PI)/(2*PI)%1+1)%1)*bins-.5,i=Math.floor(f);return lerp(r[(i+bins)%bins],r[(i+1+bins)%bins],f-i)}
}
const frontZ=(geo,y,x=0)=>{const p=geo.attributes.rest.array;let best=9,z=.12;for(let i=0;i<p.length;i+=3)if(p[i+2]>.03){const d=hypot(p[i]-x,p[i+1]-y);if(d<best){best=d;z=p[i+2]}}return z}

export function accessories(look,body){
 const out=[],add=(g,bone,mat)=>out.push([rigid(g,bone),mat]),c=V(0,0,.015)
 // Cuello de polo con dos puntas y tapeta con botones. Sigue el borde real de la remera.
 const neck=body.neck,ring=(a,dr,dy,k=1)=>{const n=neck(a),r=n.r*k+dr;return V(sin(a)*r,n.y+dy,n.z+cos(a)*r)}
 if(look.cuello!=='redondo'){
  for(const s of [-1,1])add(sheet(30,9,(u,v)=>{
   const a=s*lerp(.1,PI+.03,u),front=pow(1-u,4),t=v*9
   const stand=.024-.012*front,fall=.05+.01*front
   if(t<3)return ring(a,.002-.006*t/3,-.006+(stand+.006)*t/3,1-.09*t/3)
   const f=(t-3)/6;return ring(a+s*.1*front*f,-.004+.024*smooth(f,0,.35)+.014*f,stand+.004*sin(Math.min(1,f*4)*PI)-fall*f,.91+.05*f)
  }),5,'trim')
  add(sheet(48,6,(u,v)=>{const a=u*2*PI,b=sin(v*PI);return ring(a,.0025+.002*b-.006*v,-.02+.028*v,1-.05*v)}),5,'shirt')
  const z0=y=>Math.max(frontZ(body.shirt,y),frontZ(body.shirt,y,.012),frontZ(body.shirt,y,-.012))+.0026
  add(sheet(4,14,(u,v)=>{const y=lerp(1.535,1.385,v),x=(u-.5)*.032;return V(x,y,z0(y)-pow(abs(u-.5)*2,4)*.004)}),5,'shirt')
  for(let i=0;i<3;i++){const y=1.5-i*.042,b=new T.CylinderGeometry(.0048,.0052,.0024,14);b.rotateX(PI/2-.12);b.translate(0,y,z0(y)+.0012);add(b,5,'trim')}
 }else add(sheet(48,6,(u,v)=>{const a=u*2*PI,b=sin(v*PI);return ring(a,.003+.003*b-.008*v,-.012+.022*v,1-.05*v)}),5,'trim')
 // Cinturón apoyado en el pantalón.
 const R=ringRadii(body.pants,1.018,1.05,c),yb=1.03,zb=c.z+R(0)+.007
 add(sheet(64,3,(u,v)=>{const a=u*2*PI,r=R(a)+.0035+.0015*sin(v*PI);return V(c.x+sin(a)*r,yb-(v-.5)*.034,c.z+cos(a)*r)}),0,'leather')
 const fr=new T.Shape([[-.024,-.019],[.024,-.019],[.024,.019],[-.024,.019]].map(p=>new T.Vector2(...p)))
 fr.holes.push(new T.Path([[-.017,-.012],[-.017,.012],[.017,.012],[.017,-.012]].map(p=>new T.Vector2(...p))))
 {const g=new T.ExtrudeGeometry(fr,{depth:.003,bevelSize:.0012,bevelThickness:.0012,bevelSegments:3});g.translate(0,yb,zb-.002);add(g,0,'metal')}
 if(look.pantalon!=='pollera')for(const a of [-1.9,-.75,.75,1.9,PI]){const r=R(a)+.0058,g=new T.BoxGeometry(.009,.046,.004);g.rotateY(a);g.translate(c.x+sin(a)*r,yb,c.z+cos(a)*r);add(g,0,'pants')}
 // Zapatos: horma por secciones, suela y cordones.
 const contour=a=>sign(sin(a))*pow(abs(sin(a)),.6)
 for(let s=0;s<2;s++){
  const ax=J.ankle[s].x,bone=s?21:18,k=s?-1:1,bow=z=>k*.004*smooth(z,.02,.12)
  const w=z=>z<-.03?.033+.004*smooth(z,-.07,-.03):lerp(.037,.0495,smooth(z,-.02,.12))*sqrt(Math.max(.02,1-pow(clamp((z-.1)/.112,0,1),2.6)))
  const top=z=>lerp(.108,.054,smooth(z,-.005,.115))-.027*pow(clamp((z-.1)/.11,0,1),2)
  add(sheet(28,34,(u,v)=>{
   const z=lerp(-.074,.21,v),a=u*PI,hw=w(z)*(.25+.75*sqrt(smooth(v,0,.09))),x=-cos(a)
   const h=(top(z)-.016)*(.55+.45*smooth(v,0,.05)),lace=.0035*bump(z,.075,.045)*bump(x,0,.5)
   return V(ax+sign(x)*pow(abs(x),.72)*hw+bow(z),.016+pow(sin(a),.62)*h+lace,z)
  }),bone,'shoe')
  add(sheet(40,4,(u,v)=>{const a=u*2*PI,z=.068+cos(a)*.145,hw=w(clamp(z,-.073,.209))+.0045,x=contour(a)*hw*(v>.9?.94:1);return V(ax+x+bow(z),.021-.0215*v,z)}),bone,'sole')
  for(let i=0;i<5;i++){const z=.045+i*.019,g=new T.CapsuleGeometry(.0021,.036-.002*i,3,7);g.rotateZ(PI/2);g.rotateY((i%2?1:-1)*.2);g.translate(ax,top(z)+.0035,z);add(g,bone,'trim')}
  add(sheet(26,5,(u,v)=>{const a=u*2*PI,r=.0415+.005*sin(v*PI);return V(ax+sin(a)*r*.93,.092+.013*(v-.5)-.007*cos(a),-.012+cos(a)*(r+.006))}),bone,'shoe')
  add(sheet(22,5,(u,v)=>{const a=u*2*PI,r=.0385+.003*v;return V(ax+sin(a)*r*.92,lerp(.07,.148,v),lerp(-.008,.006,v)+cos(a)*r)}),s?20:17,'trim')
 }
 // Sombreros.
 const hc=V(0,1.764,.043),big=look.pelo==='rulos'||look.pelo==='largo'?.006:0
 const crown=(rx,ry,rz,tilt=.06,e=.86)=>sheet(48,14,(u,v)=>{const a=u*2*PI,t=v*PI/2,r=pow(Math.max(0,cos(t)),e)*(1-(tilt?.17:0)*pow(1-v,2)*smooth(-cos(a),-.1,1)),seam=.0011*pow(abs(cos(a*3)),24);return V(hc.x+sin(a)*(rx+big-seam)*r,hc.y+sin(t)*(ry+big)-(.014+.029*tilt/.06*(1-cos(a)))*pow(1-v,2),hc.z+cos(a)*(rz+big-seam)*r)})
 const brim=()=>sheet(34,8,(u,v)=>{const a=lerp(-1.18,1.18,u),e=Math.max(0,cos(a/1.18*PI/2)),ext=.012+.078*pow(e,.55)*v;return V(sin(a)*(.096+big+ext*.35),hc.y-.002-.012*cos(a)-.012*v*e-.03*pow(abs(sin(a)),2.4)*(.3+v*.7),hc.z+cos(a)*(.1165+big)+ext*pow(e,.4))})
 if(look.gorra==='gorra'||!look.gorra){
  add(crown(.0965,.092,.121),7,'cap');add(brim(),7,'cap')
  {const g=new T.SphereGeometry(.007,12,8);g.scale(1,.5,1);g.translate(0,hc.y+.093+big,hc.z);add(g,7,'trim')}
  add(sheet(10,10,(u,v)=>{const a=(u-.5)*.42,t=lerp(.18,.62,v)+.05*cos((u-.5)*PI),r=pow(cos(t),.86),k=Math.max(abs(u-.5),abs(v-.5))>.49?0:.0022;return V(sin(a)*(.0965+big+k)*r,hc.y+sin(t)*(.092+big+k)-.0025,hc.z+cos(a)*(.121+big+k)*r)}),7,'trim')
 }else if(look.gorra==='visera'){
  add(sheet(48,3,(u,v)=>{const a=u*2*PI;return V(sin(a)*(.0965+big-.004*v),hc.y-.004+.034*v-.01*cos(a),hc.z+cos(a)*(.1195+big-.005*v))}),7,'cap');add(brim(),7,'cap')
 }else if(look.gorra==='piluso'){
  add(crown(.098,.088,.122,0,.62),7,'cap')
  add(sheet(60,6,(u,v)=>{const a=u*2*PI,e=v*.062;return V(sin(a)*(.098+big+e),hc.y-.004-v*.036+.005*sin(a*3+1)*v,hc.z+cos(a)*(.122+big+e))}),7,'cap')
  add(sheet(60,2,(u,v)=>{const a=u*2*PI;return V(sin(a)*(.0995+big),hc.y+.022*v,hc.z+cos(a)*(.1235+big))}),7,'trim')
 }else if(look.gorra==='boina'){
  add(sheet(60,20,(u,v)=>{ // boina caída hacia un costado
   const a=u*2*PI,t=v*v*(3-2*v),r=v<.3?lerp(.094,.128,smooth(v,0,.3)):.128*sqrt(Math.max(0,1-pow((v-.3)/.7,2.4)))
   const y=v<.3?.026*smooth(v,0,.3):.026+.04*smooth(v,.3,1),lean=.022*(v<.3?v/.3:1)
   return V(sin(a)*r*.98+lean*.6,hc.y+.004+y-lean*sin(a)*1.1*r/.128-.01*cos(a)*(1-t)*r/.128+.0016*sin(a*7+v*5),hc.z-.006+cos(a)*r*1.16)}),7,'cap')
  add(sheet(48,2,(u,v)=>{const a=u*2*PI;return V(sin(a)*(.0935+big),hc.y-.01+.024*v-.008*cos(a),hc.z+cos(a)*(.1145+big))}),7,'leather')
 }
 if(look.lentes==='sol'||look.lentes==='vista'){
  for(const s of [-1,1]){
   add(sheet(12,8,(u,v)=>{const q=2*u-1,a=q*.235+s*.315,h=(v-.5)*-.037*pow(Math.max(0,1-pow(abs(q),3.2)),.42)-.0015*q*s;return V(sin(a)*.104,1.7185+h,.05+cos(a)*.111)}),7,look.lentes==='sol'?'lens':'glass')
   add(new T.TubeGeometry(new T.CatmullRomCurve3([V(s*.061,1.73,.138),V(s*.081,1.728,.11),V(s*.087,1.722,.05),V(s*.083,1.708,.028)]),14,.0017,7),7,'frame')
  }
  add(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>{const a=(i/6-1)*.62;return V(sin(a)*.1055,1.7365-.002*cos(a*5),.05+cos(a)*.1125)})),30,.0018,7),7,'frame')
 }
 return out
}
