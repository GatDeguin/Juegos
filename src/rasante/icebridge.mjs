import {archGap,eye,path,blend,clamp} from './flight.mjs'

// One isosurface joins both abutments to the overhanging shelf. The playable
// belt uses the exact swept collision radius. Erosion grows above/below it.
const {abs,min,max}=Math
const origin=path(eye)
function join(a,b,k){
 const d=max(k-abs(a-b),0)/k
 return min(a,b)-d*d*k*.25
}
export function underside(x,noise){
 return 8+4.3*noise(.061*x,8)+1.6*noise(.27*x,4)+2.3*blend(x,-12,7)-3.7*blend(x,19,32)
}
export function iceBridge(noise){
 const range=(a,count,step)=>Array.from({length:count},(_,i)=>a+i*step)
 // Keep the playable belt at centimetric precision, but spend fewer
 // vertices on submerged buttresses and the back of the summit.
 const xs=[...range(-91,24,3),...range(-19,14,.8),...range(-7.8,46,.4),...range(10.6,28,.5),...range(24.6,35,.4),...range(38.6,9,1.8)]
 const ys=[...range(-90,13,6),...range(-12,5,1.6),...range(-4,9,.4),...range(-.4,12,.125),...range(1.1,8,.3625),...range(4,16,.6),...range(13.6,22,2.2)]
 const zs=[...range(-24,8,2),...range(-8,40,.4),...range(8,10,2)]
 const nx=xs.length,ny=ys.length,nz=zs.length,plane=nx*ny
 const grid=new Float32Array(plane*nz).fill(40)
 // Separate broad shear planes from narrow chipped lips. Avoid evaluating
 // the underside of the left span where the second route needs open air.
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const x=xs[i],h=ys[j]
  if(h<3&&(x< -17||x>49||x>12&&x<21&&h> -29))continue
  const u=x+h*.32
  const ridge=noise(u*.074,34),chip=noise(u*.42,h*.28)
  const fault=noise(u*.17,h*.054)
  const shear=blend(fault,.37,.48)
  const step=blend(noise(.15*x,.15*h),.43,.56)
  const ceiling=underside(x,noise)
  const crown=32+ridge*10+step*4+3*chip
  const thickness=6+3.2*ridge+4*shear+.75*chip
  const exposure=blend(abs(h),3.3,10)
  // Freeze/thaw follows oblique joints in the shelf. Keep the notches
  // above both flight paths, including their clearance margin.
  const lip=blend(h,4.1,8)*(1-blend(h,13,19))
  const joint=noise((x-.21*h)*.43+2.4,.072*h)
  const tooth=blend(joint,.36,.62)*(.56+.44*ridge)
  const front=3.7*shear+1.6*step+1.3*chip-1.7
  for(let k=0;k<nz;k++){
   const z=zs[k]
   const n=noise(u*.27+z*.164,h*.29-z*.04)
   const spur=(1-abs(2*n-1))**5
   const skirt=blend(-h,11,48)*blend(x,-14,0)
   const shaft=abs(x-34)+.68*abs(z)-9.3
   const column=x< -17||h>31?40:min(archGap(x,h,eye-z),max(shaft,h+18,-h-78))
   const foot=column+exposure*(.94*spur-.85*step-.63*shear+.39*chip-3.7*skirt)
   const fracture=lip*(1.49*tooth-.32-.67*spur+.35*(n-.5))
   const ledge=max(ceiling-h+abs(z)*.43+spur-fracture,h-crown+abs(z)*.57,
    abs(z-front)-thickness+spur*1.62,abs(x+18)-64)
   // Ice builds up in the sheltered junction on the left. Fill only the
   // narrow through-hole above the abutment, leaving the main eye clear.
   const shoulder=lip*(1-blend(abs(x+4),3.2,8.2))*(1-blend(abs(z),3.2,7.5))
   grid[i+j*nx+k*plane]=join(foot-fracture*.68,ledge,6.6+6.4*shoulder)
  }
 }
 // Surface nets. One shared vertex per crossing cell gives continuous
 // normals where the roof branches into the two sides of the opening.
 const ids=new Int32Array(grid.length).fill(-1)
 const stride=[1,nx,plane],offset=[0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1]
 const p=[],uv=[],rgb=[],ix=[]
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  const q=i+j*nx+k*plane,inside=grid[q]<0
  let mask=0
  for(let m=0;m<8;m++)if(grid[q+offset[m]]<0)mask|=1<<m
  if(mask===0||mask===255)continue
  let a=0,b=0,c=0,samples=0
  for(let m=0;m<7;m++)for(let d=0;d<3;d++){
   const bit=1<<d
   if(m&bit)continue
   const start=q+offset[m],v=grid[start],w=grid[start+stride[d]]
   if((v<0)===(w<0))continue
   const t=v/(v-w)
   a+=d===0?t:m&1
   b+=d===1?t:(m>>1)&1
   c+=d===2?t:(m>>2)&1
   samples++
  }
  let x=xs[i]+a/samples*(xs[i+1]-xs[i])
  let y=ys[j]+b/samples*(ys[j+1]-ys[j])
  let z=zs[k]+c/samples*(zs[k+1]-zs[k])
  // Project the playable band back onto the continuous surface. Use the
  // distance gradient, including the oblique station of each section.
  if(abs(y)<3.3){
   const d=archGap(x,y,eye-z),e=.001
   const dx=archGap(x+e,y,eye-z)-d,dy=archGap(x,y+e,eye-z)-d,dz=archGap(x,y,eye-z-e)-d
   const step=d*e/max(1e-9,dx*dx+dy*dy+dz*dz)
   x-=step*dx;y-=step*dy;z-=step*dz
  }
  const n=noise(.23*x+.07*y,.18*y+.08*z)
  const shelter=blend(y,3,21)*(1-blend(y,21,30))*(1-blend(abs(z),4,11))
  const lum=clamp(.52+.43*n+.019*y-.33*shelter,.18,1.18)
  ids[q]=p.length/3
  p.push(x,origin+y,z-eye)
  uv.push(.027*x+.019*z,.031*y-.008*x+.014*z)
  rgb.push(lum,lum*1.19,lum*1.34)
  for(let d=0;d<3;d++){
   if((grid[q+stride[d]]<0)===inside)continue
   const s=stride[(d+1)%3],t=stride[(d+2)%3]
   const A=ids[q],B=ids[q-s],C=ids[q-s-t],D=ids[q-t]
   if(!(B>=0&&C>=0&&D>=0))continue
   if(inside)ix.push(A,B,C,A,C,D)
   else ix.push(A,D,C,A,C,B)
  }
 }
 return {p,uv,rgb,ix}
}
