// Cuerpo continuo del golfista. Parte de la malla CC0 de MakeHuman que ya usa
// Tiro Libre y arma encima la ropa según las opciones de cada jugador.
import * as T from 'three'
import data from '../tiro-atletas.js'

export const NB=24
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {clamp,smoothstep:smooth,lerp}=T.MathUtils
const {sin,cos,abs,PI,hypot,exp,atan2}=Math
const decode=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer)
export const joints=data.bones.map(b=>V(...b.h))
export const J={
 hip:[joints[16],joints[19]],knee:[joints[17],joints[20]],ankle:[joints[18],joints[21]],
 sho:[joints[9],joints[13]],elb:[joints[10],joints[14]],wri:[joints[11],joints[15]]
}

function part(name){
 const p=data.parts.find(p=>p.name===name),pos=decode(p.pos,Float32Array),n=pos.length/3
 const si=decode(p.si,Uint8Array),sw=decode(p.sw,Uint8Array),col=decode(p.col,Uint8Array)
 const w=new Float32Array(n*NB)
 for(let i=0;i<n;i++)for(let j=0;j<4;j++)w[i*NB+si[4*i+j]]+=sw[4*i+j]/255
 return {n,pos:Float32Array.from(pos),w,col:Float32Array.from(col,c=>(c/255)**2.2),ix:Uint32Array.from(decode(p.idx,Uint16Array)),uv:p.uv?decode(p.uv,Float32Array):null}
}
let source
const raw=()=>source??={skin:part('skin'),shorts:part('shorts'),shirt:part('shirt'),hair:part('hair'),eyes:part('eyes'),
 lashes:data.parts.filter(p=>p.name==='lash').map(p=>({pos:decode(p.pos,Float32Array),ix:decode(p.idx,Uint16Array)}))}

const copy=m=>({n:m.n,pos:m.pos.slice(),w:m.w.slice(),col:m.col.slice(),ix:m.ix.slice(),uv:m.uv})
const at=(m,i)=>V(m.pos[3*i],m.pos[3*i+1],m.pos[3*i+2])
const put=(m,i,v)=>{m.pos[3*i]=v.x;m.pos[3*i+1]=v.y;m.pos[3*i+2]=v.z}

function normals(m){
 const N=new Float32Array(m.n*3),{pos:p,ix}=m
 for(let t=0;t<ix.length;t+=3){
  const a=3*ix[t],b=3*ix[t+1],c=3*ix[t+2]
  const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
  for(const k of [a,b,c]){N[k]+=x;N[k+1]+=y;N[k+2]+=z}
 }
 for(let i=0;i<m.n;i++){const l=hypot(N[3*i],N[3*i+1],N[3*i+2])||1;N[3*i]/=l;N[3*i+1]/=l;N[3*i+2]/=l}
 return N
}
function neighbors(m){
 const list=Array.from({length:m.n},()=>new Set())
 for(let t=0;t<m.ix.length;t+=3)for(let j=0;j<3;j++){const a=m.ix[t+j],b=m.ix[t+(j+1)%3];list[a].add(b);list[b].add(a)}
 return list
}
// Filtra triángulos y descarta los vértices que quedan sueltos.
function keep(m,test){
 const ids=new Int32Array(m.n).fill(-1),ix=[];let n=0
 for(let t=0;t<m.ix.length;t+=3){
  const tri=[m.ix[t],m.ix[t+1],m.ix[t+2]]
  if(!test(...tri))continue
  for(const i of tri){if(ids[i]<0)ids[i]=n++;ix.push(ids[i])}
 }
 const r={n,pos:new Float32Array(3*n),col:new Float32Array(3*n),w:new Float32Array(NB*n),ix:Uint32Array.from(ix),uv:null}
 ids.forEach((k,i)=>{
  if(k<0)return
  r.pos.set(m.pos.subarray(3*i,3*i+3),3*k);r.col.set(m.col.subarray(3*i,3*i+3),3*k)
  r.w.set(m.w.subarray(NB*i,NB*i+NB),NB*k)
 })
 return r
}
function boundary(m){
 const edges=new Map()
 for(let t=0;t<m.ix.length;t+=3)for(let j=0;j<3;j++){
  const a=m.ix[t+j],b=m.ix[t+(j+1)%3],k=Math.min(a,b)*m.n+Math.max(a,b)
  if(edges.has(k))edges.delete(k);else edges.set(k,[a,b])
 }
 const adj=new Map()
 for(const [a,b] of edges.values()){(adj.get(a)||adj.set(a,[]).get(a)).push(b);(adj.get(b)||adj.set(b,[]).get(b)).push(a)}
 return adj
}
function relaxBoundary(m,passes=10){
 const adj=boundary(m)
 for(let k=0;k<passes;k++){
  const old=m.pos.slice()
  for(const [i,l] of adj)for(let c=0;c<3;c++){
   let s=0;for(const j of l)s+=old[3*j+c]
   m.pos[3*i+c]=lerp(old[3*i+c],s/l.length,.5)
  }
 }
 return adj
}
function relax(m,amount,passes=1){
 const near=neighbors(m)
 for(let k=0;k<passes;k++){
  const old=m.pos.slice()
  for(let i=0;i<m.n;i++){
   const a=typeof amount==='function'?amount(old[3*i],old[3*i+1],old[3*i+2]):amount
   if(a<=0||!near[i].size)continue
   for(let c=0;c<3;c++){let s=0;for(const j of near[i])s+=old[3*j+c];m.pos[3*i+c]=lerp(old[3*i+c],s/near[i].size,a)}
  }
 }
}
// Subdivisión de Loop. Da curvatura a la tela antes de agregarle pliegues.
function subdivide(m){
 const edge=new Map(),n0=m.n
 const tri=m.ix.length/3
 for(let t=0;t<tri;t++)for(let j=0;j<3;j++){
  const a=m.ix[3*t+j],b=m.ix[3*t+(j+1)%3],c=m.ix[3*t+(j+2)%3],k=Math.min(a,b)*n0+Math.max(a,b)
  const e=edge.get(k);if(e)e.op.push(c);else edge.set(k,{a,b,op:[c],id:0})
 }
 const n=n0+edge.size,r={n,pos:new Float32Array(3*n),col:new Float32Array(3*n),w:new Float32Array(NB*n),ix:new Uint32Array(m.ix.length*4),uv:null}
 const near=neighbors(m),rim=boundary(m)
 for(let i=0;i<n0;i++){
  r.col.set(m.col.subarray(3*i,3*i+3),3*i);r.w.set(m.w.subarray(NB*i,NB*i+NB),NB*i)
  const b=rim.get(i),k=near[i].size
  for(let c=0;c<3;c++){
   const p=m.pos[3*i+c]
   if(b){let s=0;for(const j of b)s+=m.pos[3*j+c];r.pos[3*i+c]=p*.75+s/b.length*.25;continue}
   let s=0;for(const j of near[i])s+=m.pos[3*j+c]
   const beta=k===3?3/16:3/(8*k);r.pos[3*i+c]=p*(1-k*beta)+s*beta
  }
 }
 let id=n0
 for(const e of edge.values()){
  e.id=id
  for(let c=0;c<3;c++){
   const mid=(m.pos[3*e.a+c]+m.pos[3*e.b+c])/2
   r.pos[3*id+c]=e.op.length===2?mid*.75+(m.pos[3*e.op[0]+c]+m.pos[3*e.op[1]+c])/8:mid
   r.col[3*id+c]=(m.col[3*e.a+c]+m.col[3*e.b+c])/2
  }
  for(let b=0;b<NB;b++)r.w[NB*id+b]=(m.w[NB*e.a+b]+m.w[NB*e.b+b])/2
  id++
 }
 const get=(a,b)=>edge.get(Math.min(a,b)*n0+Math.max(a,b)).id
 for(let t=0;t<tri;t++){
  const a=m.ix[3*t],b=m.ix[3*t+1],c=m.ix[3*t+2],x=get(a,b),y=get(b,c),z=get(c,a)
  r.ix.set([a,x,z,x,b,y,z,y,c,x,y,z],12*t)
 }
 return r
}

// Giro progresivo del antebrazo: el codo sigue al brazo y la muñeca a la mano.
function twistWeights(m){
 for(let s=0;s<2;s++){
  const from=J.elb[s],d=V().subVectors(J.wri[s],from),l2=d.lengthSq(),b=s?14:10
  for(let i=0;i<m.n;i++){
   const w=m.w[NB*i+b];if(!w)continue
   const t=smooth(at(m,i).sub(from).dot(d)/l2,.1,1)
   m.w[NB*i+b]=w*(1-t);m.w[NB*i+22+s]+=w*t
  }
 }
}

// Contextura: engrosar o afinar alrededor de cada hueso, nunca a lo largo.
const segs=[]
for(let s=0;s<2;s++)segs.push([J.sho[s],J.elb[s],.9,[9,13][s]],[J.elb[s],J.wri[s],.55,[10,14][s]],[J.hip[s],J.knee[s],.8,[16,19][s]],[J.knee[s],J.ankle[s],.5,[17,20][s]])
function physique(m,look){
 const fat=(look.contextura??1)-1,curve=look.torso==='curvo'?1:0
 for(let i=0;i<m.n;i++){
  const p=at(m,i),q=p.clone(),y=p.y
  for(const [a,b,k,id] of segs){
   const w=m.w[NB*i+id]+(id===10?m.w[NB*i+22]:id===14?m.w[NB*i+23]:0)
   if(!w)continue
   const d=V().subVectors(b,a).normalize(),r=V().subVectors(p,a);r.addScaledVector(d,-r.dot(d))
   q.addScaledVector(r,w*k*(fat*.14-curve*.1))
  }
  const trunk=smooth(y,.9,1.02)*(1-smooth(y,1.44,1.54))*(1-smooth(abs(p.x),.16,.24))
  if(trunk){
   const belly=exp(-(((y-1.13)/.12)**2)),waist=exp(-(((y-1.17)/.075)**2)),chest=exp(-(((y-1.345)/.06)**2))
   q.x*=1+trunk*(fat*(.06+.09*belly)-curve*(.1*waist+.045*chest)+curve*.05*exp(-(((y-.97)/.07)**2)))
   if(p.z>.02)q.z+=trunk*(max0(fat)*.055*belly-curve*.012*waist)
   if(curve&&p.z>.03)q.z+=trunk*.034*chest*(exp(-(((abs(p.x)-.078)/.05)**2)))
   else if(curve)q.z+=0
  }
  const hips=exp(-(((y-.94)/.09)**2))*(1-smooth(abs(p.x),.2,.27));q.x*=1+curve*.04*hips+fat*.04*hips
  if(y>1.56&&abs(p.x)<.13){ // cara
   const jaw=smooth(1.69-y,.005,.07)*smooth(p.z,.02,.1)
   q.x*=1+jaw*(fat*.07-curve*.1);q.z-=curve*jaw*.004
   const neck=1-smooth(y,1.6,1.66);q.x*=1+neck*(fat*.07-curve*.13);q.z=lerp(q.z,.02+(q.z-.02)*(1+fat*.06-curve*.1),neck)
   const f=look.cara||0
   q.x*=1+.03*sin(f*2.1)*smooth(abs(y-1.69),.06,.0)+jaw*.05*sin(f*3.7+1)
   const nose=exp(-((p.x/.016)**2+((y-1.69)/.028)**2))*smooth(p.z,.13,.155);q.z+=nose*.006*sin(f*5.3)
  }
  put(m,i,q)
 }
}
const max0=x=>Math.max(0,x)

// El pulgar de la malla está abierto. Para sostener el palo lo apoyamos a lo largo de la vara.
export const grip={c:V(.5495,1.078,.282),a:V(-.2296,.3667,.9015).normalize()}
function closeThumb(m){
 const near=neighbors(m)
 for(const s of [1,-1]){
  // Distancia por la superficie desde la punta: separa el pulgar de los otros dedos.
  const tip=s>0?V(.433,1.11,.292):V(-.437,1.113,.364),to=s>0?V(-.028,.03,.092):V(-.01,.021,.095);let first=0,best=9
  for(let i=0;i<m.n;i++){const d=at(m,i).distanceTo(tip);if(d<best){best=d;first=i}}
  const far=new Map([[first,0]]),queue=[first]
  while(queue.length){const i=queue.shift(),a=at(m,i),d=far.get(i);for(const j of near[i]){const e=d+a.distanceTo(at(m,j));if(e<.09&&e<(far.get(j)??9)-1e-6){far.set(j,e);queue.push(j)}}}
  const B=V();let n=0;for(const [i,d] of far)if(d>.062&&d<.078){B.add(at(m,i));n++}
  B.divideScalar(n||1);const d=at(m,first).sub(B),q=new T.Quaternion().setFromUnitVectors(d.clone().normalize(),to.clone().normalize())
  for(const [i,e] of far){const p=at(m,i),w=1-smooth(e,.038,.086),r=q.clone().slerp(new T.Quaternion(),1-w);put(m,i,p.clone().sub(B).applyQuaternion(r).add(B))}
 }
}

function pack(m,extra={}){
 const g=new T.BufferGeometry(),si=new Uint8Array(4*m.n),sw=new Float32Array(4*m.n)
 for(let i=0;i<m.n;i++){
  const best=[];for(let b=0;b<NB;b++){const w=m.w[NB*i+b];if(w>.004)best.push([w,b])}
  best.sort((a,b)=>b[0]-a[0]);best.length=Math.min(4,best.length)
  const sum=best.reduce((s,x)=>s+x[0],0)||1
  best.forEach(([w,b],j)=>{si[4*i+j]=b;sw[4*i+j]=w/sum})
 }
 g.setAttribute('position',new T.BufferAttribute(m.pos,3));g.setAttribute('normal',new T.BufferAttribute(extra.normal||normals(m),3))
 g.setAttribute('color',new T.BufferAttribute(m.col,3));g.setAttribute('rest',new T.BufferAttribute(m.pos.slice(),3))
 g.setAttribute('uv',new T.BufferAttribute(m.uv||new Float32Array(2*m.n),2))
 g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4))
 g.setIndex(new T.BufferAttribute(m.ix,1));return g
}
export function rigid(geo,bone){
 const g=geo,n=g.attributes.position.count,si=new Uint8Array(4*n),sw=new Float32Array(4*n)
 for(let i=0;i<n;i++){si[4*i]=bone;sw[4*i]=1}
 if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(new Float32Array(3*n).fill(1),3))
 g.setAttribute('rest',g.attributes.position.clone())
 g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));return g
}

const lum=(c,i)=>c[3*i]*.3+c[3*i+1]*.6+c[3*i+2]*.1

// Eje de la pierna y, más arriba, centro de cada mitad de la cadera.
const axis=(y,s)=>{
 const k=s?-1:1,t=clamp((y-.0757)/(.5445-.0757),0,1),u=clamp((y-.5445)/(.86-.5445),0,1)
 return {x:k*(y<.5445?lerp(.2049,.1518,t):lerp(.1518,.098,u)),z:y<.5445?lerp(.0153,.0302,t)-.004:lerp(.026,.018,u)}
}
let grid // mide por rayos la forma de pierna y cadera; se calcula una sola vez
function measure(){
 if(grid)return grid
 const rows=78,cols=40,y0=.088,y1=1.034,tris=[],hit=[],v=raw()
 for(const m of [v.shorts,v.skin])for(let t=0;t<m.ix.length;t+=3){
  const id=[m.ix[t],m.ix[t+1],m.ix[t+2]],p=id.map(i=>at(m,i));if(p[0].x<-.001||p.some(q=>q.y>1.03||q.x>.27))continue
  if(m===v.skin&&p.some(q=>q.y>.67))continue
  tris.push({m,id,p,lo:Math.min(...p.map(q=>q.y)),hi:Math.max(...p.map(q=>q.y))})
 }
 const ray=new T.Ray(),q=V(),bar=V()
 for(let j=0;j<rows;j++){
  const y=lerp(y0,y1,j/(rows-1)),yy=Math.min(y,.985),c=axis(yy,0),near=tris.filter(t=>t.lo<=yy&&t.hi>=yy)
  let zF=-9,zB=9;for(const t of near)for(const q of t.p)if(q.x<.05){zF=Math.max(zF,q.z);zB=Math.min(zB,q.z)}
  for(let i=0;i<cols;i++){
   const a=i/cols*2*PI;ray.origin.set(c.x,yy,c.z);ray.direction.set(sin(a),0,cos(a));let best=-1,w=null
   for(const t of near){
    const h=ray.intersectTriangle(t.p[0],t.p[1],t.p[2],false,q);if(!h)continue
    const d=q.distanceTo(ray.origin);if(d<=best)continue
    best=d;T.Triangle.getBarycoord(q,t.p[0],t.p[1],t.p[2],bar);w=new Float32Array(NB)
    for(let b=0;b<NB;b++)w[b]=bar.x*t.m.w[NB*t.id[0]+b]+bar.y*t.m.w[NB*t.id[1]+b]+bar.z*t.m.w[NB*t.id[2]+b]
   }
   const wall=sin(a)<0?c.x/-sin(a):9
   if(y>.868&&(best<0||best>wall)){
    best=wall;const k=cos(a);if(zF>zB&&abs(k)>.05)best=Math.min(best,Math.max(.03,((k>0?zF:zB)-c.z)/k)) // sin pasar del vientre ni de la cola
   }
   hit.push({y,d:best,w})
  }
 }
 const get=(j,i)=>hit[j*cols+(i+cols)%cols]
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){ // rellena rayos sin impacto con el vecino útil más cercano
  const h=get(j,i);if(h.d>0&&h.w)continue
  for(let k=1;k<cols/2;k++){const n=[get(j,i+k),get(j,i-k),j>=k?get(j-k,i):null,j+k<rows?get(j+k,i):null].find(n=>n&&n.d>0&&n.w);if(n){if(h.d<=0)h.d=n.d;h.w=n.w;break}}
 }
 for(let k=0;k<2;k++){const old=hit.map(h=>h.d);for(let j=1;j<rows-1;j++)for(let i=0;i<cols;i++){const g=(a,b)=>old[a*cols+(b+cols)%cols];hit[j*cols+i].d=g(j,i)*.4+(g(j-1,i)+g(j+1,i)+g(j,i-1)+g(j,i+1))*.15}}
 // El short de origen es ancho en el muslo: lo reemplaza una transición recta hasta la rodilla.
 const row=y=>Math.round((y-y0)/(y1-y0)*(rows-1)),a=row(.5),b=row(.835)
 for(let i=0;i<cols;i++){const da=hit[a*cols+i].d,db=hit[b*cols+i].d;for(let j=a+1;j<b;j++){const t=(j-a)/(b-a);hit[j*cols+i].d=lerp(da,db,t*.6+t*t*.4)}}
 return grid={rows,cols,hit}
}
function loft(bottom){
 const {rows,cols,hit}=measure(),list=[],side=[],ix=[],W=[]
 const first=Math.max(0,hit.findIndex(h=>h.y>=bottom)/cols)
 for(let s=0;s<2;s++)for(let j=first;j<rows;j++)for(let i=0;i<cols;i++){
  const h=hit[j*cols+i],c=axis(Math.min(h.y,.985),0),a=i/cols*2*PI,k=s?-1:1
  list.push(k*Math.max(0,c.x+sin(a)*h.d),h.y,c.z+cos(a)*h.d);side.push(s)
  const w=new Float32Array(NB);h.w?.forEach((x,b)=>w[s&&b>=16&&b<=18?b+3:b]+=x);W.push(w)
  if(j>first){const n=(j-first)*cols+i+s*(rows-first)*cols,m=(j-first)*cols+(i+1)%cols+s*(rows-first)*cols;s?ix.push(n-cols,n,m-cols,m-cols,n,m):ix.push(n-cols,m-cols,n,m-cols,m,n)}
 }
 const n=side.length,m={n,pos:Float32Array.from(list),col:new Float32Array(3*n).fill(1),w:new Float32Array(NB*n),ix:Uint32Array.from(ix),uv:null,side}
 W.forEach((w,i)=>m.w.set(w,NB*i));return m
}
// Borde superior de la remera, por ángulo alrededor del cuello.
function neckRing(m,bins=32){
 const c=V(0,0,.024),R=new Float32Array(bins),Y=new Float32Array(bins),N=new Float32Array(bins)
 for(const i of boundary(m).keys()){const p=at(m,i);if(p.y<1.5)continue;const b=Math.floor((atan2(p.x,p.z-c.z)+PI)/(2*PI)*bins)%bins;R[b]+=hypot(p.x,p.z-c.z);Y[b]+=p.y;N[b]++}
 for(let i=0;i<bins;i++){if(N[i]){R[i]/=N[i];Y[i]/=N[i]}else{R[i]=R[(i+bins-1)%bins];Y[i]=Y[(i+bins-1)%bins]}}
 for(const A of [R,Y])for(let k=0;k<3;k++){const q=A.slice();for(let i=0;i<bins;i++)A[i]=(2*q[i]+q[(i+1)%bins]+q[(i+bins-1)%bins])/4}
 const read=(A,a)=>{const f=(((a+PI)/(2*PI)%1+1)%1)*bins-.5,i=Math.floor(f);return lerp(A[(i+bins)%bins],A[(i+1)%bins],f-i)}
 return a=>({r:read(R,a),y:read(Y,a),z:c.z})
}

// Contorno de una boca de manga, medido alrededor del hueso.
const BINS=36
function cuffRing(m,s,pick,d,x,y){
 const R=new Float32Array(BINS),lo=new Float32Array(BINS).fill(9),hi=new Float32Array(BINS).fill(-9),C=V(),w=new Float32Array(NB)
 const list=[...boundary(m).keys()].filter(i=>(m.pos[3*i]>0?0:1)===s&&pick(m.pos[3*i],m.pos[3*i+1]));if(!list.length)return null
 for(const i of list){C.add(at(m,i));for(let b=0;b<NB;b++)w[b]+=m.w[NB*i+b]}
 C.divideScalar(list.length);for(let b=0;b<NB;b++)w[b]/=list.length
 for(const i of list){const v=at(m,i).sub(C),t=v.dot(d);v.addScaledVector(d,-t);const b=Math.floor((atan2(v.dot(y),v.dot(x))+PI)/(2*PI)*BINS)%BINS;R[b]=Math.max(R[b],v.length());lo[b]=Math.min(lo[b],t);hi[b]=Math.max(hi[b],t)}
 for(let b=0;b<BINS;b++)if(!R[b]){let k=1;while(k<BINS&&!R[(b+k)%BINS])k++;for(const A of [R,lo,hi])A[b]=A[(b+k)%BINS]}
 for(const A of [R,lo,hi])for(let k=0;k<4;k++){const q=A.slice();for(let b=0;b<BINS;b++)A[b]=(2*q[b]+q[(b+1)%BINS]+q[(b+BINS-1)%BINS])/4}
 return {C,R,lo,hi,w}
}
function tube(rows,f,weight){ // f(fila,ángulo,índice) da el punto; weight(fila) sus huesos
 const n=BINS*rows,r={n,pos:new Float32Array(3*n),col:new Float32Array(3*n).fill(1),w:new Float32Array(NB*n),ix:null,uv:null},ix=[]
 for(let b=0;b<BINS;b++)for(let k=0;k<rows;k++){const i=b*rows+k,j=((b+1)%BINS)*rows+k;put(r,i,f(k,(b+.5)/BINS*2*PI-PI,b));r.w.set(weight(k),NB*i);if(k<rows-1)ix.push(i,j,i+1,j,j+1,i+1)}
 r.ix=Uint32Array.from(ix);return r
}
const frameOf=(a,b)=>{const d=V().subVectors(b,a).normalize(),x=V(0,0,1).addScaledVector(d,-d.z).normalize();return [d,x,V().crossVectors(d,x)]}
// Dobladillo: banda cosida que tapa el borde de la manga.
function hem(m,pick,ends){
 const P=[[-.017,.0004],[-.0155,.003],[-.004,.0036],[.0032,.003],[.0042,.0008],[.003,-.0025],[-.008,-.003]]
 return [0,1].flatMap(s=>{const [d,x,y]=frameOf(ends[0][s],ends[1][s]),c=cuffRing(m,s,pick,d,x,y);if(!c)return []
  return [pack(tube(P.length,(k,a,b)=>c.C.clone().addScaledVector(d,c.hi[b]+P[k][0]).addScaledVector(x,cos(a)*(c.R[b]+P[k][1])).addScaledVector(y,sin(a)*(c.R[b]+P[k][1])),()=>c.w))]})
}
// Une la manga larga con el hombro de la remera.
function sleeveJoin(shirt,arms){
 return [0,1].flatMap(s=>{const [d,x,y]=frameOf(J.sho[s],J.elb[s]),A=cuffRing(shirt,s,(x,y)=>abs(x)>.2&&y>1.2,d,x,y),B=cuffRing(arms,s,x=>abs(x)<.36,d,x,y);if(!A||!B)return []
  const n=13,point=(c,t,r,a)=>c.C.clone().addScaledVector(d,t).addScaledVector(x,cos(a)*r).addScaledVector(y,sin(a)*r)
  return [pack(tube(n,(k,a,b)=>{const u=k/(n-1),p=point(A,A.lo[b]-.022,A.R[b]-.0015,a),q=point(B,B.hi[b]+.03,B.R[b]+.0022,a);return p.lerp(q,u).addScaledVector(x,cos(a)*.0045*sin(u*PI)).addScaledVector(y,sin(a)*.0045*sin(u*PI))},k=>A.w.map((v,i)=>lerp(v,B.w[i],k/(n-1)))))]})
}

export function buildBody(look){
 const src=raw(),out={}
 const skin=copy(src.skin);closeThumb(skin)
 const base=copy(skin);twistWeights(skin)
 const longSleeve=look.manga==='larga',short=look.pantalon==='bermuda',skirt=look.pantalon==='pollera'
 const female=look.torso==='curvo'
 // --- Piel visible
 physique(skin,look)
 const tone=new T.Color(look.piel||'#c98f6a'),hairC=new T.Color(look.colorPelo||'#2b1b12')
 const ref=[.672,.392,.256] // tono medio de la malla, en lineal
 const armT=(p,s)=>V().subVectors(p,J.sho[s]).dot(V().subVectors(J.elb[s],J.sho[s]))/J.sho[s].distanceToSquared(J.elb[s])
 for(let i=0;i<skin.n;i++){
  const [x,y,z]=src.skin.pos.subarray(3*i,3*i+3),c=skin.col
  const head=y>1.56&&abs(x)<.13
  const brow=head?exp(-(((abs(x)-.033)/.024)**4+((y-1.743)/.0115)**4))*smooth(z,.1,.125):0
  const dark=head?smooth(.30-lum(src.skin.col,i),0,.16)*brow:0
  const lips=head?exp(-((x/.026)**4+((y-1.637)/.0115)**4))*smooth(z,.12,.14):0
  const rel=[c[3*i]/ref[0],c[3*i+1]/ref[1],c[3*i+2]/ref[2]]
  const flush=head?.5*exp(-(((abs(x)-.052)/.024)**2+((y-1.682)/.022)**2))*smooth(z,.08,.12)+.5*exp(-((x/.012)**2+((y-1.69)/.014)**2))*smooth(z,.14,.16):0
  const ear=head?smooth(abs(x),.076,.088)*exp(-(((y-1.7)/.035)**2)):0
  const knuckle=abs(x)>.5?.25*smooth(z,.28,.33):0
  let rgb=[tone.r,tone.g,tone.b].map((v,k)=>v*lerp(1,clamp(rel[k],.35,1.25),head?.62:y<.62?.22:.8))
  const red=.1*flush+.12*ear+.12*knuckle+lips*.17
  rgb=[rgb[0]*(1+red*.5),rgb[1]*(1-red*.95),rgb[2]*(1-red*.8)]
  const beard=look.barba&&look.barba!=='no'&&head?smooth(1.705-y,0,.045)*smooth(z,.02,.07)*smooth(y,1.575,1.605)*(1-lips)*(1-exp(-((x/.02)**2+((y-1.662)/.012)**2))*(look.barba==='candado'?0:.4))*(look.barba==='candado'?smooth(.045-abs(x),0,.014)*smooth(1.672-y,-.004,.01):1):0
  const cover=clamp(dark*(female?.75:1)+beard*(look.barba==='sombra'?.35:.86),0,1)
  for(let k=0;k<3;k++)c[3*i+k]=lerp(rgb[k],[hairC.r,hairC.g,hairC.b][k]*.8+.004,cover)
 }
 const neckline=1.505
 out.skin=pack(keep(skin,(a,b,c)=>[a,b,c].some(i=>{
  const x=src.skin.pos[3*i],y=src.skin.pos[3*i+1],z=src.skin.pos[3*i+2],s=x>0?0:1
  if(abs(x)>.215&&y>.8&&(y>1||abs(x)>.35)){const t=armT(V(x,y,z),s);return longSleeve?V(x,y,z).sub(J.elb[s]).dot(V().subVectors(J.wri[s],J.elb[s]))/J.elb[s].distanceToSquared(J.wri[s])>.82:t>.42}
  if(y>neckline&&abs(x)<.15)return true
  return (short&&y<.60||skirt&&y<.86)&&y>.085
 })),{})
 // --- Remera o polo
 let shirt=copy(src.shirt)
 relaxBoundary(shirt,14)
 relax(shirt,(x,y)=>y<1.44&&abs(x)<.2?.55:.3,9)
 {const N=normals(shirt)
  for(let i=0;i<shirt.n;i++){
   const p=at(shirt,i),s=p.x>0?0:1,k=s?-1:1,o=.006*(1-smooth(p.y,1.4,1.5));for(let c=0;c<3;c++)shirt.pos[3*i+c]+=N[3*i+c]*o
   const q=at(shirt,i),d=V().subVectors(J.elb[s],J.sho[s]).normalize(),v=V().subVectors(q,J.sho[s]),t=v.dot(d),out=smooth(abs(q.x),.17,.25)
   v.addScaledVector(d,-t);q.addScaledVector(v,-out*(longSleeve?.24+.3*smooth(t,.07,.14):.25-.13*smooth(t,.04,.14)))
   const cap=exp(-(((abs(q.x)-.215)/.07)**2+((q.y-1.52)/.05)**2));q.y-=.028*cap;q.x-=k*.012*cap
   put(shirt,i,q)
  }}
 if(longSleeve){
  // La manga larga sale de la piel del brazo, separada de ella y más suelta en el codo.
  const arms=keep(base,(a,b,c)=>[a,b,c].every(i=>{const x=base.pos[3*i],s=x>0?0:1,p=at(base,i);return abs(x)>.22&&armT(p,s)>.22&&p.clone().sub(J.elb[s]).dot(V().subVectors(J.wri[s],J.elb[s]))/J.elb[s].distanceToSquared(J.wri[s])<.94}))
  relax(arms,.5,4);const N=normals(arms)
  for(let i=0;i<arms.n;i++){const s=arms.pos[3*i]>0?0:1,t=at(arms,i).sub(J.elb[s]).dot(V().subVectors(J.wri[s],J.elb[s]))/J.elb[s].distanceToSquared(J.wri[s]),o=.011+.009*(1-smooth(abs(t-.1),0,.5))-.004*smooth(t,.75,.92),f=lerp(-.002,o,smooth(armT(at(arms,i),s),.45,.85));for(let k=0;k<3;k++)arms.pos[3*i+k]+=N[3*i+k]*f}
  relaxBoundary(arms,10);out.arms=arms
 }
 shirt=subdivide(shirt);if(shirt.n<9000)shirt=subdivide(shirt)
 twistWeights(shirt);physique(shirt,look)
 drape(shirt,look,.0015,'torso')
 for(let i=0;i<shirt.n;i++){shirt.col.fill(1,3*i,3*i+3)
  const y=shirt.pos[3*i+1],t=1-smooth(y,1.032,1.075),k=1-.1*t;if(abs(shirt.pos[3*i])<.23&&t){shirt.pos[3*i]*=k;shirt.pos[3*i+2]=.012+(shirt.pos[3*i+2]-.012)*k}}
 out.neck=neckRing(shirt);out.hems=longSleeve?[]:hem(shirt,(x,y)=>abs(x)>.2&&y>1.2,[J.sho,J.elb])
 out.shirt=pack(shirt)
 if(out.arms){const a=subdivide(out.arms);twistWeights(a);physique(a,look);drape(a,look,.0012,'arm');a.col.fill(1);out.hems=hem(a,x=>abs(x)>.36,[J.elb,J.wri]);out.joins=sleeveJoin(shirt,a);out.arms=pack(a)}
 // --- Pantalón, bermuda o pollera
 const pants=loft(short?.555:skirt?.655:.088)
 for(let i=0;i<pants.n;i++){
  const y=pants.pos[3*i+1],x=pants.pos[3*i],s=pants.side[i],c=axis(y,s)
  const dx=x-c.x,dz=pants.pos[3*i+2]-c.z,l=hypot(dx,dz)||1,inner=smooth(.03-abs(x),0,.03)*smooth(y,.8,.88)
  const fit=skirt?.004:short?.011+smooth(.82-y,0,.26)*.02:.011+.006*smooth(.8-y,0,.2)
  let R=l+fit*(1-inner)
  if(!short&&!skirt&&y<.62)R=lerp(R,.079-.009*smooth(.62-y,0,.5)+.004*smooth(.14-y,0,.05),smooth(.66-y,0,.2)*.88) // caída recta
  pants.pos[3*i]=c.x+dx/l*R;pants.pos[3*i+2]=c.z+dz/l*R
  if(abs(x)<.0015&&y>.86)pants.pos[3*i]=0
  const waist=1-.085*smooth(y,.955,1.03);pants.pos[3*i]*=waist;pants.pos[3*i+2]=.014+(pants.pos[3*i+2]-.014)*waist
 }
 physique(pants,look);drape(pants,look,.0024,'leg');pants.col.fill(1)
 for(let i=0;i<pants.n;i++){const y=pants.pos[3*i+1],ao=smooth(y,.72,.88)*smooth(.05-abs(pants.pos[3*i]),0,.05)*(1-smooth(y,.9,.97))*.4;for(let k=0;k<3;k++)pants.col[3*i+k]=1-ao}
 out.pants=pack(pants)
 // --- Ojos y pestañas
 const eyes=copy(src.eyes);physique(eyes,look);out.eyes=pack(eyes)
 {const uv=out.eyes.attributes.uv.array,p=src.eyes.pos;for(let i=0;i<eyes.n;i++){uv[2*i]=.5+(p[3*i]-Math.sign(p[3*i])*.0304)/.0315;uv[2*i+1]=.5+(p[3*i+1]-1.718)/.031}}
 {const pos=[],ix=[];for(const l of src.lashes){const o=pos.length/3;pos.push(...l.pos);for(const i of l.ix)ix.push(i+o)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();out.lashes=rigid(g,7)}
 return out
}

// Pliegues modelados sobre la malla. Nacen en codos, axilas, cintura, rodillas y bajos.
function drape(m,look,size,zone){
 const N=normals(m),seed=(look.cara||0)*1.7+3
 for(let i=0;i<m.n;i++){
  const x=m.pos[3*i],y=m.pos[3*i+1],z=m.pos[3*i+2],s=x>0?0:1
  let h=0
  if(zone==='torso'){
   const side=smooth(abs(x),.05,.16),low=1-smooth(y,1.05,1.25),pit=exp(-(((abs(x)-.17)/.05)**2+((y-1.36)/.07)**2))
   h=low*(sin(y*95+x*38*(z>0?1:-1)+seed)+.6*sin(y*57-x*61+seed*2))*(.5+.5*side)*1.3
   h+=pit*1.8*sin((abs(x)*.75+y)*130+seed)
   h+=.45*sin(x*41+seed)*sin(y*19+z*23)*(1-low)
   h+=smooth(abs(x),.24,.3)*sin((abs(x)-y)*80+z*55+seed)*.5
  }else if(zone==='arm'){
   const t=at(m,i).distanceTo(J.elb[s]);h=2*exp(-((t/.075)**2))*sin((abs(x)-y)*125+z*20)+.9*sin(abs(x)*90-y*60+z*88+seed)*smooth(t,.05,.16)
  }else{
   const knee=exp(-(((y-.55)/.085)**2)),crotch=exp(-(((y-.83)/.07)**2)),hem=exp(-(((y-.13)/.06)**2)),a=atan2(z-.02,abs(x)-.16)
   h=knee*1.15*sin(y*105+a*2.2+seed+s)+crotch*1.2*sin((y*1.05+abs(x))*96+seed)+hem*1.7*sin(y*130+a*1.5+seed+s*2)
   h+=.5*sin(a*3+y*13+seed+s)*smooth(.8-y,0,.2)
   const front=smooth(z,.04,.1)*exp(-(((abs(x)-.14)/.006)**2))*(look.pantalon==='largo'?1:0);h+=front*1.1 // raya planchada
  }
  h*=size
  for(let k=0;k<3;k++)m.pos[3*i+k]+=N[3*i+k]*h
 }
}

// Pelo: casquete de base más mechones finos. Devuelve también raíces para los largos.
export function buildHair(look){
 const style=look.pelo||'corto';if(style==='pelado')return null
 const m=copy(raw().hair);relaxBoundary(m,16);relax(m,.3,2);physique(m,look)
 const covered=['gorra','piluso','boina'].includes(look.gorra||'gorra')
 let seed=look.cara*977+5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
 const c=V(0,1.735,.045),N=normals(m)
 // Lo que tapa el sombrero queda por dentro de su copa.
 const under=p=>{
  if(covered&&p.y>1.752-.045*clamp((.043-p.z)/.1,0,1)){const k=hypot(p.x/.089,max0(p.y-1.764)/.084,(p.z-.043)/.113);if(k>1){p.x/=k;p.z=.043+(p.z-.043)/k;p.y=p.y>1.764?1.764+(p.y-1.764)/k:p.y}}
  if(look.gorra==='visera'&&p.y>1.745&&p.y<1.806){const k=hypot(p.x/.086,(p.z-.043)/.106);if(k>1){p.x/=k;p.z=.043+(p.z-.043)/k}}
  return p}
 const whorl=V(.012,1.845,-.012)
 const big=style==='rulos'?.02:style==='largo'?.006:style==='cola'?.001:.003
 for(let i=0;i<m.n;i++){
  const p=at(m,i),top=smooth(p.y,1.72,1.8),n=V(N[3*i],N[3*i+1],N[3*i+2])
  const ear=exp(-(((p.y-1.70)/.03)**2+((p.z-.045)/.022)**2))*smooth(abs(p.x),.07,.08)
  p.addScaledVector(n,covered?-.004*top:big*(.4+.6*top));p.x-=Math.sign(p.x)*.012*ear;p.y+=.008*ear
  under(p);put(m,i,p);for(let b=0;b<NB;b++)m.w[NB*i+b]=b===7?1:0
  const v=.55+.15*sin(p.x*900+p.z*300);m.col.fill(v,3*i,3*i+3)
 }
 const cap=pack(m),pos=[],nor=[],col=[],uv=[],ix=[],roots=[]
 const tri=m.ix.length/3,area=[];let total=0
 for(let t=0;t<tri;t++){const [a,b,d]=[0,1,2].map(j=>at(m,m.ix[3*t+j]));const s=V().subVectors(b,a).cross(V().subVectors(d,a)).length()/2;total+=s;area.push(s)}
 const count=style==='rulos'?5200:style==='corto'?7600:9000
 for(let t=0;t<tri;t++){
  const [a,b,d]=[0,1,2].map(j=>at(m,m.ix[3*t+j])),k=Math.floor(area[t]/total*count+rnd())
  for(let j=0;j<k;j++){
   const u=Math.sqrt(rnd()),v=rnd(),p=a.clone().multiplyScalar(1-u).addScaledVector(b,u*(1-v)).addScaledVector(d,u*v)
   const n=p.clone().sub(c).normalize(),top=smooth(p.y,1.73,1.8);if((covered&&p.y>1.742)||(look.gorra==='visera'&&p.y>1.75&&p.y<1.815))continue
   // Dirección de peinado: hacia adelante y al costado, o hacia atrás si es largo.
   const back=style==='cola'||style==='largo'
   const dir=style==='cola'?V(p.x*-1.5,.15,-1.3):p.clone().sub(whorl).normalize().add(V((.35*Math.sign(look.cara%2-.5)+(rnd()-.5)*.35)*top,-.2,(rnd()-.5)*.3+.25*top))
   dir.addScaledVector(n,-dir.dot(n)).normalize()
   const len=(covered?.5:1)*(style==='rulos'?.026:style==='corto'?.016+.022*top:.04)*(.6+.7*rnd()),lift=covered?.05:(style==='rulos'?.9:style==='corto'?.24+.22*top:.05)
   const w=(.0006+.0007*rnd())*(style==='rulos'?1.3:1),side=V().crossVectors(n,dir).normalize(),shade=.35+.9*rnd()*rnd()+.25*top
   const steps=style==='rulos'?6:3,o=pos.length/3,phase=rnd()*6.3
   for(let q=0;q<=steps;q++){
    const f=q/steps,pt=p.clone().addScaledVector(n,-.001+len*f*lift).addScaledVector(dir,len*f*(style==='rulos'?.35:1)).addScaledVector(n,-(style==='corto'?.35:.1)*len*f*f)
    if(covered||look.gorra==='visera')under(pt)
    if(style==='rulos')pt.addScaledVector(side,.0045*cos(phase+f*7)).addScaledVector(dir,.0045*sin(phase+f*7))
    const wd=w*(1-.8*f)
    for(const e of [-1,1]){pos.push(pt.x+side.x*wd*e,pt.y+side.y*wd*e,pt.z+side.z*wd*e);nor.push(n.x,n.y,n.z);col.push(shade,shade,shade);uv.push(e*.5+.5,f)}
    if(q){const z=o+2*q;ix.push(z-2,z-1,z,z-1,z+1,z)}
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix)
 // Raíces de los mechones simulados: nuca para el pelo largo, un solo nudo para la cola.
 if(style==='cola')for(let i=0;i<46;i++){const a=i*2.4,r=.011*Math.sqrt(i/46);roots.push({p:V(r*cos(a),1.772+r*sin(a),-.062),d:V(cos(a)*.25,.15+sin(a)*.2,-1).normalize(),len:.2+.07*rnd()})}
 if(style==='largo')for(let i=0;i<190;i++){const a=lerp(-2.25,2.25,i/189)+(rnd()-.5)*.05,h=rnd();roots.push({p:V((.093-.012*h)*sin(a),1.735+.045*h-(abs(a)>1.9?.0:0),.04-(.112-.016*h)*cos(a)),d:V(sin(a)*.3,-1,-cos(a)*.3).normalize(),len:.2+.05*h+.05*rnd()})}
 return {cap,strands:rigid(g,7),roots}
}
