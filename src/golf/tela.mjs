// Integración de Verlet para tela y mechones, con cápsulas del cuerpo como obstáculo.
import * as T from 'three'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),t1=V(),t2=V(),t3=V()

function push(p,i,caps,skin){
 for(const [a,b,r] of caps){
  t1.subVectors(b,a);const l=t1.lengthSq(),x=p[i]-a.x,y=p[i+1]-a.y,z=p[i+2]-a.z
  const t=l>1e-8?Math.max(0,Math.min(1,(x*t1.x+y*t1.y+z*t1.z)/l)):0
  const dx=x-t1.x*t,dy=y-t1.y*t,dz=z-t1.z*t,d=Math.hypot(dx,dy,dz),R=r+skin
  if(d<R&&d>1e-6){const k=R/d-1;p[i]+=dx*k;p[i+1]+=dy*k;p[i+2]+=dz*k}
 }
}
export class Cloth{
 constructor(o){
  this.o=o;const {cols,rows,h}=o,n=(cols+1)*(rows+1);this.n=n
  this.p=new Float32Array(3*n);this.q=new Float32Array(3*n);this.rest=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,f=j/rows,v=o.pin(u).clone();v.y-=h*f
   if(o.flare){const a=u*2*Math.PI,r=o.flare*f+(o.pleat||0)*Math.sin(a*14)*f;v.x+=Math.sin(a)*r;v.z+=Math.cos(a)*r}
   else v.z+=(o.fold||0)*.04*Math.sin(u*9)*f
   this.rest.push(v)}
  const links=[],id=(i,j)=>j*(cols+1)+i,add=(a,b,k)=>links.push([a,b,this.rest[a].distanceTo(this.rest[b]),k])
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   if(i<cols)add(id(i,j),id(i+1,j),1);if(j<rows)add(id(i,j),id(i,j+1),1)
   if(i<cols&&j<rows){add(id(i,j),id(i+1,j+1),.6);add(id(i+1,j),id(i,j+1),.6)}
   if(j<rows-1)add(id(i,j),id(i,j+2),.3)
  }
  this.links=links
  this.pins=this.rest.slice(0,cols+1).map(v=>v.clone())
  this.prev=this.pins.map(v=>v.clone())
  this.remainder=0
  const g=this.geo=new T.PlaneGeometry(1,1,cols,rows)
  g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(3*n).fill(1),3))
  g.setAttribute('rest',new T.Float32BufferAttribute(this.rest.flatMap(v=>v.toArray()),3))
 }
 update(dt,M,wind,caps,time,reset){
  const {cols,rows,closed}=this.o,{p,q}=this,n=cols+1
  const {pins,prev}=this
  for(let i=0;i<n;i++)pins[i].copy(this.rest[i]).applyMatrix4(M)
  if(reset||!this.ready||dt>.10||pins[0].distanceTo(prev[0])>.36){
   this.rest.forEach((v,i)=>t2.copy(v).applyMatrix4(M).toArray(p,3*i))
   q.set(p);this.remainder=0;this.ready=true
   for(let i=0;i<n;i++)prev[i].copy(pins[i])
  }
  // El paso de Verlet y su amortiguación son independientes del refresco.
  // Interpolar los anclajes evita dar un tirón con cada cuadro de cámara.
  const h=1/120,span=Math.min(.1,Math.max(0,dt)),elapsed=this.remainder+span
  const steps=Math.floor(elapsed/h+1e-8)
  this.remainder=Math.max(0,elapsed-steps*h)
  for(let s=0;s<steps;s++){
   const lag=(steps-s-1)*h+this.remainder,t=time-lag
   const g1=(.62+.43*Math.sin(t*2.3))*h*h
   for(let i=n;i<this.n;i++){
    const u=i%n/cols,v=Math.floor(i/n)/rows
    const pressure=g1*(.63+.37*Math.sin(6.283*u+v*2.3-t*5))
    for(let c=0;c<3;c++){
     const k=3*i+c,velocity=(p[k]-q[k])*.966
     q[k]=p[k];p[k]+=velocity+(c===1?-9.81*h*h:(c?wind.z:wind.x)*pressure)
    }
   }
   for(let i=0;i<n;i++)t2.lerpVectors(prev[i],pins[i],1-lag/span).toArray(p,3*i)
   for(let it=0;it<5;it++){
    for(const [a,b,l,k] of this.links){
     const A=3*a,B=3*b,x=p[B]-p[A],y=p[B+1]-p[A+1],z=p[B+2]-p[A+2],d=Math.hypot(x,y,z)+1e-9,e=(d-l)/d*k,fa=a<n?0:b<n?1:.5,fb=b<n?0:a<n?1:.5
     p[A]+=x*e*fa;p[A+1]+=y*e*fa;p[A+2]+=z*e*fa;p[B]-=x*e*fb;p[B+1]-=y*e*fb;p[B+2]-=z*e*fb}
    if(closed)for(let j=1;j<=rows;j++){const a=3*j*n,b=a+3*cols;for(let c=0;c<3;c++){const m=(p[a+c]+p[b+c])/2;p[a+c]=p[b+c]=m}}
   }
   for(let i=n;i<this.n;i++)push(p,3*i,caps,.006)
  }
  const attr=this.geo.attributes.position
  attr.array.set(p)
  for(let i=0;i<n;i++){prev[i].copy(pins[i]);pins[i].toArray(attr.array,3*i)}
  attr.needsUpdate=true;this.geo.computeVertexNormals()
  if(closed){const N=this.geo.attributes.normal.array;for(let j=0;j<=rows;j++){const a=3*j*n,b=a+3*cols;for(let c=0;c<3;c++){const m=(N[a+c]+N[b+c])/2;N[a+c]=N[b+c]=m}}}
 }
}
export class Strands{
 constructor(roots,width){
  this.delta=new T.Matrix4();this.last=new T.Matrix4();this.step=0
  this.roots=roots;this.width=width;this.k=7;const n=roots.length*this.k
  this.p=new Float32Array(3*n);this.q=new Float32Array(3*n)
  const g=this.geo=new T.BufferGeometry(),ix=[],uv=[],col=[]
  roots.forEach((r,i)=>{const s=.55+.6*Math.abs(Math.sin(i*12.9));for(let j=0;j<this.k;j++){for(const e of [0,1]){uv.push(e,j/(this.k-1));const c=s*(.75+.35*e);col.push(c,c,c)}if(j){const a=2*(i*this.k+j);ix.push(a-2,a-1,a,a-1,a+1,a)}}})
  g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(6*n),3));g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(6*n),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix)
 }
 update(dt,M,wind,caps,time,reset){
  const {p,q,k,roots}=this,center=V(0,1.722,.045).applyMatrix4(M)
  const first=roots[0].p.clone().applyMatrix4(M)
  const delta=this.delta.multiplyMatrices(M,this.last.clone().invert())
  const turn=delta.elements[0]+delta.elements[5]+delta.elements[10]
  // Un nuevo apoyo tras cambiar de golpe puede estar a sólo unos cm.
  // No interpretar ese salto ni una pausa como velocidad de las puntas.
  reset=reset||!this.step||dt>.12||turn<2.5||Math.hypot(first.x-p[0],first.y-p[1],first.z-p[2])>.13
  this.last.copy(M)
  const steps=reset?9:3,h=Math.min(Math.max(dt,0),1/30)/3
  const velocity=reset?0:Math.min(1.35,h/this.step)
  this.step=h
  const root=V(),d=V(),fall=V(),old=V(),now=V()
  roots.forEach((r,i)=>{
   root.copy(r.p).applyMatrix4(M);d.copy(r.d).transformDirection(M)
   const seg=r.len/(k-1),o=3*i*k
   for(let j=2;j<k;j++){
    const a=o+3*j,f=(j-1)/(k-2)
    if(reset){
     // La dirección de nacimiento manda en la raíz. El resto cae en
     // coordenadas del mundo, incluso al inclinarse para un putt.
     if(j===2)now.copy(root).addScaledVector(d,seg)
     fall.copy(d).multiplyScalar(1-f*.68);fall.y-=.6+1.3*f
     now.addScaledVector(fall.normalize(),seg).toArray(p,a)
     now.toArray(q,a)
    }else{
     // Transportar también el historial evita sumar dos veces la
     // aceleración de la cabeza. Las puntas conservan más inercia.
     const carry=1-.48*f*f
     for(const buf of [p,q]){
      old.fromArray(buf,a)
      now.copy(old).applyMatrix4(delta)
      old.lerp(now,carry).toArray(buf,a)
     }
    }
   }
   root.toArray(p,o);t1.copy(root).addScaledVector(d,seg).toArray(p,o+3)
   for(let s=0;s<steps;s++){
    const hh=reset?.0001:h*h,drag=(reset?.72:Math.exp(-11*h))*(s?1:velocity)
    for(let j=2;j<k;j++){
     const a=o+3*j,air=hh*(.58+.18*Math.sin(time*3.1+i+j*.6))
     for(let c=0;c<3;c++){
      const b=a+c,v=(p[b]-q[b])*drag
      q[b]=p[b];p[b]+=v+(c===1?-9.81*hh:(c?wind.z:wind.x)*air)
     }
    }
    for(let it=0;it<3;it++){
     for(let j=2;j<k;j++){
      const a=o+3*(j-1),b=a+3
      if(it===2)push(p,b,caps,.004+.002*(i%3))
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=Math.hypot(x,y,z)||1
      if(j===2||it===2){const e=seg/l;p[b]=p[a]+x*e;p[b+1]=p[a+1]+y*e;p[b+2]=p[a+2]+z*e}
      else{const f=(l-seg)/l*.5;p[a]+=x*f;p[a+1]+=y*f;p[a+2]+=z*f;p[b]-=x*f;p[b+1]-=y*f;p[b+2]-=z*f}
     }
    }
   }
   if(reset)q.set(p.subarray(o,o+3*k),o)
  })
  const P=this.geo.attributes.position.array,N=this.geo.attributes.normal.array,previous=V()
  roots.forEach((r,i)=>{for(let j=0;j<k;j++){
   const a=3*(i*k+j),b=3*(i*k+Math.min(k-1,j+1)),c=3*(i*k+Math.max(0,j-1));t1.set(p[b]-p[c],p[b+1]-p[c+1],p[b+2]-p[c+2]).normalize()
   t2.set(p[a]-center.x,(p[a+1]-center.y)*.3,p[a+2]-center.z).normalize()
   t3.crossVectors(t2,t1)
   if(t3.lengthSq()<1e-8)t3.set(1,0,0).transformDirection(M)
   t3.normalize()
   if(j&&t3.dot(previous)<0)t3.negate()
   previous.copy(t3)
   const w=this.width*(1-.75*Math.pow(j/(k-1),2))*.5
   for(const e of [0,1]){const o=2*a+3*e,f=(e*2-1)*w;P[o]=p[a]+t3.x*f;P[o+1]=p[a+1]+t3.y*f;P[o+2]=p[a+2]+t3.z*f;N[o]=t2.x;N[o+1]=t2.y;N[o+2]=t2.z}
  }})
  this.geo.attributes.position.needsUpdate=this.geo.attributes.normal.needsUpdate=true
 }
}
