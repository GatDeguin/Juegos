// Bake visibility into unused vertex channels of the glacier. Project the
// actual triangles, including the arch and surrounding rock, onto a sloping
// plane along each light direction. Height relative to the plane is depth.
// This runs once. Both eyes, reflection and the low quality pass share it.
export function skylight(pieces){
 const width=480,height=1830,scale=1.25
 const z=new Float32Array(width*height)
 const layers=pieces.filter(p=>p.start<2130&&p.end>820).map(({m})=>{
  const {attributes:a,index}=m.geometry
  const receiver=m.material.defines?.GLACIER&&!m.material.defines.ICEBED
  return {v:a.position.array,c:receiver?a.color.array:null,ix:index.array,q:new Float32Array(a.position.array.length)}
 })
 const rays=[[-66/65,36/65],[.04,.16],[-.83,-.18],[.92,.33],[.24,-.97],[-.39,1.13]]
 for(let n=0;n<rays.length;n++){
  z.fill(-1e4)
  const [dx,ds]=rays[n]
  for(const {v,q,ix} of layers){
   for(let j=0;j<v.length;j+=3){
    const s=-v[j+2],h=(v[j+1]+.22*s+282)/(1+ds*.22)
    q[j]=width*.5+scale*(v[j]-h*dx)
    q[j+1]=scale*(s-h*ds-750)
    q[j+2]=h
   }
   rasterize(q,ix,z,width,height)
  }
  for(const {q,c} of layers)if(c){
   for(let i=0;i<q.length;i+=3){
    const x=Math.floor(q[i]),y=Math.floor(q[i+1])
    let light=0
    if(x<1||y<1||x>=width-1||y>=height-1)light=1
    else{
     const u=q[i]-x,w=q[i+1]-y,h=q[i+2]+1.55
     for(let j=0;j<2;j++)for(let k=0;k<2;k++){
      const a=z[(y+j)*width+x+k]
      light+=(j?w:1-w)*(k?u:1-u)*Math.min(1,Math.max(0,(h-a)*.82))
     }
    }
    if(n===0){c[i+1]=0;c[i+2]=light}
    else c[i+1]+=light/(rays.length-1)
   }
  }
 }
}

export function rasterize(q,ix,z,width,height){
 for(let i=0;i<ix.length;i+=3){
  const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2],x=q[a],y=q[a+1]
  const l=Math.max(0,Math.ceil(Math.min(x,q[b],q[c]))),r=Math.min(width-1,Math.floor(Math.max(x,q[b],q[c])))
  if(l>r)continue
  const t=Math.max(0,Math.ceil(Math.min(y,q[b+1],q[c+1]))),d=Math.min(height-1,Math.floor(Math.max(y,q[b+1],q[c+1])))
  if(t>d)continue
  const bx=q[b]-x,by=q[b+1]-y,cx=q[c]-x,cy=q[c+1]-y
  const det=bx*cy-by*cx
  if(Math.abs(det)<1e-6)continue
  const inv=1/det,h=q[a+2],hb=q[b+2]-h,hc=q[c+2]-h
  for(let j=t;j<=d;j++)for(let k=l;k<=r;k++){
   const u=((k-x)*cy-(j-y)*cx)*inv,w=((j-y)*bx-(k-x)*by)*inv
   if(u>=0&&w>=0&&u+w<=1){
    const index=j*width+k
    z[index]=Math.max(z[index],h+u*hb+w*hc)
   }
  }
 }
}

// One sun projection across the 4 km course. Shearing around a sloping plane
// keeps the bottom of each valley within the same narrow texture. Distances
// are metres above this plane. The GPU projects with the same transform.
export function sunlight(pieces){
 const width=640,height=4096,dx=-66/65,ds=36/65
 const depth=new Float32Array(width*height).fill(-512)
 for(const {m,start} of pieces){
  if(start>=3800)continue
  const v=m.geometry.attributes.position.array,q=new Float32Array(v.length)
  for(let i=0;i<v.length;i+=3){
   const s=-v[i+2],h=(v[i+1]+.36*s+147)/(1+ds*.36)
   q[i]=width*.5+v[i]-dx*h
   q[i+1]=144+s-ds*h
   q[i+2]=h
  }
  rasterize(q,m.geometry.index.array,depth,width,height)
 }
 return {width,height,depth}
}
