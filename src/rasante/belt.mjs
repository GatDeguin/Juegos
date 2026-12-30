import * as T from 'three'
import {path,valley,wall,lerp} from './flight.mjs'
import widths from './contact-belt.json' with {type:'json'}

// See tools/rasante-belt.mjs. Each character describes an adaptive step in
// 32nds of a cell. Every old column survives, including the two end faces.
// Contact queries remain independent of mesh quality and of this cache.
export function columnsFor(s0,side,n){
 const columns=[0],steps=widths[s0+side]
 if(n!==52||!steps)throw new Error('Recalcular la malla con tools/rasante-belt.mjs')
 for(const d of steps)columns.push(columns.at(-1)+parseInt(d,36)/32)
 if(columns.at(-1)!==n)throw new Error('Malla de contacto incompleta')
 return columns
}
export function precisionBelt(geo,s0,side,levels,n){
 if(s0<100||s0>=3600)return geo
 const start=levels.indexOf(-4),end=levels.indexOf(4)
 if(start<0||end<0)return geo
 const cols=columnsFor(s0,side,n),nx=cols.length,stride=n+1
 const old=geo.attributes,base=old.position.count
 const heights=Array.from({length:27},(_,i)=>(i-13)*.25)
 const size=base+heights.length*nx
 const a={}
 for(const attr of ['position','uv','color']){
  const comp=old[attr].itemSize
  const arr=new Float32Array(size*comp)
  arr.set(old[attr].array)
  a[attr]=arr
 }
 for(let k=0;k<nx;k++){
  const l=cols[k],x=Math.min(n-1,Math.floor(l)),u=l-x,s=s0+50*l/n
  const baseline=path(s),bounds=valley(s)
  for(let j=0;j<heights.length;j++){
   const h=heights[j],i=base+j*nx+k
   a.position[i*3]=wall(s,side,h,bounds)
   a.position[i*3+1]=baseline+h
   a.position[i*3+2]=-s
   let row=start
   while(levels[row+1]<h)row++
   const t=(h-levels[row])/(levels[row+1]-levels[row])
   for(const attr of ['uv','color']){
    const c=old[attr].itemSize,p=old[attr].array
    for(let ch=0;ch<c;ch++){
     const p0=(row*stride+x)*c+ch,p1=p0+stride*c
     a[attr][i*c+ch]=lerp(lerp(p[p0],p[p0+c],u),lerp(p[p1],p[p1+c],u),t)
    }
   }
  }
 }
 const idx=geo.index.array,tri=[]
 for(let i=0;i<idx.length;i+=6){
  const row=Math.floor(idx[i]/stride)
  if(row<start||row>=end)for(let j=0;j<6;j++)tri.push(idx[i+j])
 }
 const last=base+(heights.length-1)*nx
 for(let k=0;k<nx-1;k++){
  for(let j=0;j<heights.length-1;j++){
   const i=base+j*nx+k
   tri.push(i,i+1,i+1+nx,i,i+1+nx,i+nx)
  }
  const m=Math.floor(cols[k]),advance=cols[k+1]>=m+1
  const lo=start*stride+m,hi=end*stride+m
  tri.push(lo,base+k+1,base+k,last+k,last+k+1,hi)
  if(advance)tri.push(lo,lo+1,base+k+1,last+k+1,hi+1,hi)
 }
 geo.deleteAttribute('normal')
 for(const attr of ['position','uv','color'])geo.setAttribute(attr,new T.BufferAttribute(a[attr],old[attr].itemSize))
 geo.setIndex(tri);geo.computeVertexNormals()
 if(typeof location!=='undefined'&&location.search.includes('qa=1'))geo.userData.contact={base,nx,ny:heights.length,s0,side}
 return geo
}
