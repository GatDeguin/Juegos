// Fixed, indexed xyz grids used every frame. Match BufferGeometry's
// triangle order and accumulation precision without materialising vectors.
// When a reference is supplied, accumulate only the difference in area
// normals. This keeps the sculpt's UV splits and authored shading intact.
export function accumulateSurface(out,p,ix,ref=null){
  out.fill(0)
  for(let i=0;i<ix.length;i+=3){
    const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2]
    const u=p[c]-p[b],v=p[c+1]-p[b+1],w=p[c+2]-p[b+2]
    const l=p[a]-p[b],m=p[a+1]-p[b+1],n=p[a+2]-p[b+2]
    let x=v*n-w*m,y=w*l-u*n,z=u*m-v*l
    if(ref){
      const U=ref[c]-ref[b],V=ref[c+1]-ref[b+1],W=ref[c+2]-ref[b+2]
      const L=ref[a]-ref[b],M=ref[a+1]-ref[b+1],N=ref[a+2]-ref[b+2]
      x-=V*N-W*M;y-=W*L-U*N;z-=U*M-V*L
    }
    out[a]+=x;out[a+1]+=y;out[a+2]+=z
    out[b]+=x;out[b+1]+=y;out[b+2]+=z
    out[c]+=x;out[c+1]+=y;out[c+2]+=z
  }
}
export function gridNormals(g){
  const {position,normal}=g.attributes
  const out=normal.array
  accumulateSurface(out,position.array,g.index.array)
  for(let i=0;i<out.length;i+=3){
    const x=out[i],y=out[i+1],z=out[i+2]
    const r=1/(Math.sqrt(x*x+y*y+z*z)||1)
    out[i]=x*r;out[i+1]=y*r;out[i+2]=z*r
  }
  position.needsUpdate=normal.needsUpdate=true
}
