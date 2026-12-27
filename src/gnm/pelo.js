// El casquete se recorta sobre los mismos triángulos de GNM que forman
// el cuero cabelludo. Las raíces se mantienen cosidas a esa superficie.
const {abs,min,max,sin,cos,hypot,sqrt,floor,exp,atan2}=Math
const ramp=(x,a,b)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
export function corte(p,flags,skin,style,vertex){
 const index=[],cache=new Map()
 let seed=16573+style*421
 const dice=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const curled=style===2||style===5,side=style===3?-1:1
 const sweep=[1,.15,0,1,.18,0,.8,.24,.43][style]??.4
 const height=[16,4,12,22,6,21,20,3,10][style]??9
 function threshold(x,z){
  const back=ramp(-z,102,145)
  const temple=ramp(z,-52,-18),forehead=ramp(z,-28,8)
  const variation=2.7*sin(.046*x+style)+1.9*cos(.089*x+.11*z)+.66*sin(.42*x+.2*z)
  return -14-49*back+24*temple+46*forehead+7*exp(-(((z+89)/14)**2))+variation+2*(style%3)
 }
 const distance=new Float32Array(flags.length)
 for(let i=0;i<flags.length;i++){
  const x=p[3*i],y=p[3*i+1],z=p[3*i+2]
  distance[i]=!(flags[i]&128)||flags[i]&4||y<-91?-100:y-threshold(x,z)
 }
 const vertexAt=i=>({id:i,x:p[3*i],y:p[3*i+1],z:p[3*i+2],gap:distance[i]})
 function edge(a,b){
  const t=a.gap/(a.gap-b.gap)
  return {id:flags.length+min(a.id,b.id)*flags.length+max(a.id,b.id),
   x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z),gap:0}
 }
 function anchor({x,y,z,gap,id}){
  if(cache.has(id))return cache.get(id)
  const nx=x/76,ny=(y-10)/97,nz=(z+78)/89
  const l=hypot(nx,ny,nz)||1
  const root=ramp(gap,0,16)
  const top=ramp(y,1,85),facing=ramp(z,-103,5),ridge=exp(-(((x+side*35)/5.6)**2))*sweep
  const grain=curled?.18*sin(x*.51+z*.38)*cos(y*.48-z*.28):.052*sin(.4*z+.56*x)
  const mass=1+height*(.13+.87*top)*(.56+.44*facing)*(1-.45*ridge+grain)
  const offset=.27+root*mass
  const tone=(.61+.36*dice())*(1-.38*ridge*top)*(.85+.22*top)
  const u=atan2(nx,nz)/6.283185+.5
  const pos={x:x+offset*nx/l+sweep*side*top*root*3.4,
   y:y+offset*ny/l,z:z+offset*nz/l-sweep*top*root*2.2,
   nx:nx/l,ny:ny/l,nz:nz/l,top,root,u}
  pos.i=vertex(pos.x,pos.y,pos.z,tone,tone,tone,u,0)
  cache.set(id,pos)
  return pos
 }
 let amount=0
 function tuft(a,b,c){
  index.push(a.i,b.i,c.i)
  const ax=b.x-a.x,ay=b.y-a.y,az=b.z-a.z,bx=c.x-a.x,by=c.y-a.y,bz=c.z-a.z
  const area=hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)*.5
  const count=min(26,floor(area*(curled?.081:.069)+dice()))
  for(let j=0;j<count&&amount<4920;j++,amount++){
   const s=sqrt(dice()),u=s*dice(),v=s-u,w=1-s
   const x=a.x+ax*u+bx*v,y=a.y+ay*u+by*v,z=a.z+az*u+bz*v
   const nx=a.nx*w+b.nx*u+c.nx*v,ny=a.ny*w+b.ny*u+c.ny*v,nz=a.nz*w+b.nz*u+c.nz*v
   const top=a.top*w+b.top*u+c.top*v,root=a.root*w+b.root*u+c.root*v
   const wave=.65*sin(.338*x+.1*z)*sin(y*.7)+.35*cos(.413*z+.17*x)
   let tx=side*sweep*(.77*top+.08)+.25*(dice()-.5),ty=top*(.56+.33*sweep)-.78*(1-top),tz=-.83*top-.3
   if(curled){tx+=.96*wave;tz+=.83*sin(y*.48-x*.44)}
   const dot=nx*tx+ny*ty+nz*tz
   tx-=nx*dot;ty-=ny*dot;tz-=nz*dot
   const t=hypot(tx,ty,tz)||1;tx/=t;ty/=t;tz/=t
   const sx=ny*tz-nz*ty,sy=nz*tx-nx*tz,sz=nx*ty-ny*tx
   const width=(.33+.91*dice())*(.55+.65*root)
   const len=(2+height*(.38+.34*dice())*root)*(.63+.77*top)
   const bend=(curled?2.1*wave:.6*(dice()-.5))*root
   const lift=.76+(.96+height*.33)*dice()*root
   const tone=(.43+1.03*dice())*(.91+.18*top)
   const col=(l,f,k,h)=>{
    const turn=len*l,lat=width*f+bend*sin(l*3.67),rise=k*lift
    return vertex(x+tx*turn+sx*lat+nx*rise,y+ty*turn+sy*lat+ny*rise,z+tz*turn+sz*lat+nz*rise,
     tone*h,tone*h,tone*h,a.u+.007*f,l)
   }
   const i=col(0,-1,-.04,.69)
   col(0,1,-.04,.71);col(.56,-.68,.91,1.12);col(.56,.68,.9,1.04);col(1,0,.45,.87)
   index.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4)
  }
 }
 for(let i=0;i<skin.length;i+=3){
  const a=skin[i],b=skin[i+1],c=skin[i+2]
  if(max(distance[a],distance[b],distance[c])<=0)continue
  const tri=[vertexAt(a),vertexAt(b),vertexAt(c)],clip=[]
  for(let k=0;k<3;k++){
   const l=tri[k],r=tri[(k+1)%3]
   if(l.gap>0)clip.push(anchor(l))
   if((l.gap>0)!==(r.gap>0))clip.push(anchor(edge(l,r)))
  }
  for(let j=2;j<clip.length;j++)tuft(clip[0],clip[j-1],clip[j])
 }
 return index
}
