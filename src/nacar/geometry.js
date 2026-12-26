import * as T from 'three'

export const TAU=Math.PI*2
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export const tint=(color,k=1)=>[(color>>16)*k/255,((color>>8)&255)*k/255,(color&255)*k/255]
export const mul=(color,k)=>color.map(v=>v*k)

// Batch parametric surfaces into a single indexed mesh with per-vertex paint.
export class Sculpt{
  pos=[]
  col=[]
  idx=[]
  constructor(lod=false){if(lod)this.reduced=[]}
  point(x,y,z,c){
    this.pos.push(x,y,z)
    this.col.push(...c)
    return this.pos.length/3-1
  }
  patch(n,m,fn,wrap=true){
    const stride=wrap?n:n+1
    // A second index buffer reuses the exact positions, paint and normals of
    // the full surface. Keep the seam, tips and last row of every patch.
    if(this.reduced){
      const base=this.pos.length/3
      const along=n>18?3:n>=6?2:1,across=m>20?3:m>=5?2:1
      for(let y=0;y<m;y+=across){
        const top=base+y*stride,bottom=base+Math.min(m,y+across)*stride
        for(let i=0;i<n;i+=along){
          const k=i+along<n?i+along:wrap?0:n
          this.reduced.push(top+i,bottom+i,bottom+k,bottom+k,top+k,top+i)
        }
      }
    }
    for(let j=0;j<=m;j++)for(let i=0;i<stride;i++){
      const v=fn(i/n,j/m,i,j)
      const a=this.point(...v)
      if(j&&(i<n)){
        const b=wrap&&i===n-1?a+1-n:a+1
        this.idx.push(a-stride,a,b,b,b-stride,a-stride)
      }
    }
  }
  oval(x,y,z,rx,ry,rz,c,n=12,m=8,shape=null){
    this.patch(n,m,(s,t)=>{
      const u=s*TAU,h=(t-.5)*Math.PI,r=Math.cos(h)
      const a=r*Math.cos(u),b=Math.sin(h),d=r*Math.sin(u)
      if(shape)return shape(a,b,d,s,t)
      return [x+rx*a,y+ry*b,z+rz*d,c]
    })
  }
  // A tapered sweep along an open centreline. The first axis can be pinned to a reference vector.
  tube(path,c,n=7,ref=null){
    const centers=path.map(v=>new T.Vector3(...v))
    const frames=path.map((p,i)=>{
      const w=centers[Math.min(i+1,path.length-1)].clone().sub(centers[Math.max(0,i-1)]).normalize()
      const u=new T.Vector3(...(ref||[0,0,1])).cross(w)
      if(u.lengthSq()<.001)u.set(0,1,0).cross(w)
      u.normalize()
      const v=u.clone().cross(w)
      return [u,v]
    })
    this.patch(n,path.length-1,(s,t,i,j)=>{
      const [x,y,z,r,r2=r]=path[j], [u,v]=frames[j]
      const a=Math.cos(s*TAU)*r,b=Math.sin(s*TAU)*r2
      return [x+u.x*a+v.x*b,y+u.y*a+v.y*b,z+u.z*a+v.z*b,typeof c==='function'?c(t,s,j):c]
    })
  }
  face(points,c){
    let v
    for(const p of points){
      const i=this.point(...p,c)
      if(v===undefined)v=i
      if(i-v>1)this.idx.push(v,i-1,i)
    }
  }
  build(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    geo.setIndex(this.idx)
    if(this.reduced)geo.userData.low=new Uint32Array(this.reduced)
    geo.computeVertexNormals()
    return geo
  }
}
