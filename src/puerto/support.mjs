// An insert samples the same two surfaces along 26 directions per solve.
// Bound adjacent vertices in their native Float32 space. A box can be
// excluded only if its far corner cannot improve the current projection.
// Preserve the winning vertex and tie order, including seams and thumbs.
const packet=32*3
export function packets(p,n=p.length,buf=new Float32Array(6*Math.ceil(p.length/packet))){
  for(let j=0,k=0;j<n;j+=packet,k+=6){
    const end=Math.min(n,j+packet)
    let a=p[j],b=p[j+1],c=p[j+2],d=a,e=b,f=c
    for(let i=j+3;i<end;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2]
      if(x<a)a=x;else if(x>d)d=x
      if(y<b)b=y;else if(y>e)e=y
      if(z<c)c=z;else if(z>f)f=z
    }
    buf[k]=a;buf[k+1]=b;buf[k+2]=c
    buf[k+3]=d;buf[k+4]=e;buf[k+5]=f
  }
  return buf
}
export function support(p,n,box,x,y,z,t=0,best=-Infinity){
  const ix=x<0?0:3,iy=y<0?1:4,iz=z<0?2:5
  let slot=-1
  for(let j=0,k=0;j<n;j+=packet,k+=6){
    if(x*box[k+ix]+y*box[k+iy]+z*box[k+iz]+t<=best)continue
    const end=Math.min(n,j+packet)
    for(let i=j;i<end;i+=3){
      const v=x*p[i]+y*p[i+1]+z*p[i+2]+t
      if(v>best){best=v;slot=i}
    }
  }
  return slot
}
