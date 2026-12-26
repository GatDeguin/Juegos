// A compact forest of static triangle meshes. Each root has its own coordinate
// system (station, service bay, astronaut). Rigid motion only changes the ray.
export const width=1024
const bins=12,leafSize=6
const area=(w,h,d)=>w*h+h*d+d*w
function storage(length,components){
 return new Float32Array(Math.ceil(length*components/(width*4))*width*4)
}
// Pre-order layout with escape links. On a miss a ray can jump past all
// descendants without a per-fragment stack. Split by binned surface area.
export function tree(triangles,roots){
 const count=triangles.length/12
 const ids=new Uint32Array(count)
 const centre=new Float32Array(count*3)
 const box=new Float32Array(count*6)
 for(let i=0;i<count;i++){
  ids[i]=i
  for(let k=0;k<3;k++){
   const a=triangles[i*12+k],b=a+triangles[i*12+k+4],c=a+triangles[i*12+k+8]
   const lo=Math.min(a,b,c),hi=Math.max(a,b,c)
   box[i*6+k]=lo;box[i*6+3+k]=hi;centre[i*3+k]=(lo+hi)*.5
  }
 }
 const nodes=new Float32Array(count*16),faces=storage(count,12)
 const coords=new Float32Array(bins*6),cost=new Float32Array(bins),population=new Uint32Array(bins)
 const low=new Float32Array(3),high=new Float32Array(3)
 let head=0,largest=0
 function split(start,end,depth){
  largest=Math.max(depth,largest)
  const index=head++,offset=index*8
  let x=Infinity,y=x,z=x,X=-x,Y=-x,Z=-x
  low.fill(Infinity);high.fill(-Infinity)
  for(let i=start;i<end;i++){
   const p=ids[i]*6,c=p/2
   x=Math.min(x,box[p]);y=Math.min(y,box[p+1]);z=Math.min(z,box[p+2])
   X=Math.max(X,box[p+3]);Y=Math.max(Y,box[p+4]);Z=Math.max(Z,box[p+5])
   for(let a=0;a<3;a++){low[a]=Math.min(low[a],centre[c+a]);high[a]=Math.max(high[a],centre[c+a])}
  }
  // Padding covers round-off when reconstructing the two edges from p0.
  const pad=.00001
  nodes[offset]=x-pad;nodes[offset+1]=y-pad;nodes[offset+2]=z-pad
  nodes[offset+4]=X+pad;nodes[offset+5]=Y+pad;nodes[offset+6]=Z+pad
  if(end-start<=leafSize){
   nodes[offset+3]=-(start+1);nodes[offset+7]=end-start
   for(let i=start;i<end;i++)for(let k=0;k<12;k++)faces[i*12+k]=triangles[ids[i]*12+k]
   return
  }
  let best=Infinity,axis=-1,plane=0
  for(let a=0;a<3 && depth<32;a++){
   const delta=high[a]-low[a]
   if(delta<1e-7)continue
   const factor=(bins-.0001)/delta
   population.fill(0)
   for(let i=0;i<bins;i++){
    const k=i*6
    coords[k]=coords[k+1]=coords[k+2]=Infinity
    coords[k+3]=coords[k+4]=coords[k+5]=-Infinity
   }
   for(let i=start;i<end;i++){
    const id=ids[i],k=id*6,cell=Math.floor((centre[id*3+a]-low[a])*factor),c=cell*6
    population[cell]++
    for(let j=0;j<3;j++){
     coords[c+j]=Math.min(coords[c+j],box[k+j])
     coords[c+j+3]=Math.max(coords[c+j+3],box[k+j+3])
    }
   }
   let l=Infinity,b=l,n=l,r=-l,t=-l,f=-l,num=0
   for(let i=0;i<bins-1;i++){
    const j=i*6
    l=Math.min(l,coords[j]);b=Math.min(b,coords[j+1]);n=Math.min(n,coords[j+2])
    r=Math.max(r,coords[j+3]);t=Math.max(t,coords[j+4]);f=Math.max(f,coords[j+5])
    num+=population[i]
    cost[i]=num*area(r-l,t-b,f-n)
   }
   l=b=n=Infinity;r=t=f=-l;num=0
   for(let i=bins-1;i>0;i--){
    const j=i*6
    l=Math.min(l,coords[j]);b=Math.min(b,coords[j+1]);n=Math.min(n,coords[j+2])
    r=Math.max(r,coords[j+3]);t=Math.max(t,coords[j+4]);f=Math.max(f,coords[j+5])
    num+=population[i]
    const h=cost[i-1]+num*area(r-l,t-b,f-n)
    if(h<best){best=h;axis=a;plane=low[a]+i/factor}
   }
  }
  let mid=start
  if(axis>=0)for(let i=start;i<end;i++){
   const id=ids[i]
   if(centre[id*3+axis]<plane){ids[i]=ids[mid];ids[mid++]=id}
  }
  if(mid===start||mid===end)mid=(start+end)>>1
  split(start,mid,depth+1)
  nodes[offset+7]=head // right child, also convenient for validation
  split(mid,end,depth+1)
  nodes[offset+3]=head
 }
 const ranges=roots.map(([start,end])=>{
  const root=head
  if(end>start)split(start,end,0)
  return {x:root,y:head}
 })
 const bounds=storage(head,8);bounds.set(nodes.subarray(0,head*8))
 return {bounds,faces,ranges,depth:largest,count,nodes:head}
}
