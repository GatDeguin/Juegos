// CPU reference for Pulso's screen-space radiometry approximations.
// node tools/test-pulso-luz.mjs [--optimize]   (no browser, network or files)
import assert from 'node:assert/strict'
import {isMainThread,parentPort,Worker,workerData} from 'node:worker_threads'
import * as lighting from '../src/puerto/rays.js'
import * as mat from '../src/puerto/lona.js'

const {abs,sqrt,max,min,sin,cos,PI}=Math
const clamp=x=>min(1,max(0,x))
function smooth(a,b,x){
  const f=clamp((x-a)/(b-a))
  return f*f*(3-2*f)
}
function seed(n){
  return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
}
// Fibonacci disk. Use a different azimuth and count for the holdout.
function bundle(n,phase){
  const xy=new Float64Array(n*3)
  for(let i=0;i<n;i++){
    const r=sqrt((i+.5)/n),a=i*PI*(3-sqrt(5))+phase
    xy[3*i]=cos(a)*r
    xy[3*i+1]=sin(a)*r
    xy[3*i+2]=sqrt(1-r*r)
  }
  return xy
}

// Intersection of a ray with the *finite* segment inflated by a sphere.
// Independent of the approximate screen footprint under test. Local frame:
// Z points towards the lamp / normal, X along the projected segment.
function hit(x,y,z,q,x0,y0,z0,dx,dy,dz,r){
  const a=x*x+y*y+z*z,b=x*dx+y*dy+z*dz,c=dx*dx+dy*dy+dz*dz
  const p=x*x0+y*y0+z*z0,d=dx*x0+dy*y0+dz*z0
  const h=clamp((b*p-a*d)/max(1e-14,a*c-b*b)),u=(p+b*h)/a
  if(u<=0||u>q)return false
  const i=x0+h*dx-u*x,j=y0+h*dy-u*y,k=z0+h*dz-u*z
  return i*i+j*j+k*k<r*r
}
function integrate(rays,test){
  let v=0
  for(let i=0;i<rays.length;i+=3)v+=Number(test(rays[i],rays[i+1],rays[i+2]))
  return v*3/rays.length
}

// Diameters, segment lengths and light apertures measured in Pulso #qa
// (guard, bag and close-up). Randomize orientation, depth and silhouette.
const anatomy=[[.087,.47],[.117,.48],[.074,.37],[.116,.084],[.142,.135],[.182,.45],[.304,1.214]]
function silhouette(r,disc,edge){
  const [R,L]=anatomy[Math.floor(r()*anatomy.length)]
  const Z=1.18*R+r()*(edge?1.9:3.7)
  const spread=edge?.036+.285*r():[.062,.175,.215,.498][Math.floor(r()*4)]
  const w=Z*spread,tilt=(r()-.5)*1.84,Lz=tilt*L,Lx=sqrt(1-tilt*tilt)*L
  const x=-(r()*Lx)+(r()-.5)*(R+w)*1.9
  const y=r()*(R+w)*1.12
  const t=clamp(-x/max(Lx,1e-7)),z=Z-t*Lz
  if(min(z,z+Lz)<R*1.05)return silhouette(r,disc,edge)
  const ref=integrate(disc,(a,b)=>hit(a*spread,b*spread,1,100,x,y,z,Lx,0,Lz,R))
  const d=Math.hypot(x+t*Lx,y),w0=.009+w
  const old=edge?Number(d<R):min(1,R/w0)**2*(1-smooth(R-w0,R+w0,d))
  return {q:[R,w,Lx,t,d],ref,old}
}
function blocked([r,w,len,u,d],[arc,k,bias,slope]){
  const s=r/w,lim=min(w,r),m=max(w,r)
  const straight=min(1,u*len/w)+min(1,(1-u)*len/w)
  const area=min(1,s*(s+arc*straight))
  const center=m-bias*lim*lim/m
  const edge=lim*k+slope*(w-lim)
  return area*(1-smooth(center-edge,center+edge,d))
}

// True finite rectangles. Oblique bundles are not circular on the lamp:
// integrate the actual plane hit, including the change in distance.
function panel(r,disc,ground){
  const [a,b]=[[.908,.3535],[1.13,.4],[1.12,1.24],[1.195,1.87]][Math.floor(r()*4)]
  const d=1.55+6*r(),s=ground?.18+.32*r():.035+.24*r()
  const f=.33+.67*r(),h=sqrt(1-f*f),w=d*s
  const x=(2*r()-1)*(a+w/f),y=(2*r()-1)*(b+w)
  const ref=integrate(disc,(p,q)=>{
    const den=f-p*h*s
    if(den<.00001)return false
    const t=d*f/den
    return abs(x+p*s*t/f)<a && abs(y+q*s*t)<b
  })
  const old=smooth(-w-.018,w+.018,a-abs(x))*min(1,a/(w+.018))*
            smooth(-w-.018,w+.018,b-abs(y))*min(1,b/(w+.018))
  return {q:[x,y,a,b,w,f],ref,old}
}
function rectangle([x,y,u,v,w,f],[scale,tilt,offset]){
  const h=w*scale+offset
  const d=h*sqrt(1+tilt*(1-f*f)/(f*f))
  return (smooth(-d,d,u-x)-smooth(-d,d,-u-x))*(smooth(-h,h,v-y)-smooth(-h,h,-v-y))
}

// Cosine-weighted hemisphere gives the diffuse form factor of a capsule.
// The legacy approximation used only the nearest sphere's solid angle.
function makeBlocker(r,azimuth){
  const [R,L0]=anatomy[Math.floor(r()*anatomy.length)]
  const L=L0*(.38+r()*.62)
  const D=R*(1.08+4.4*r()),k=.05+.95*r(),rad=D*sqrt(1-k*k)
  const cx=rad*cos(azimuth),cy=rad*sin(azimuth),cz=k*D
  const t=r(),j=2*PI*r()
  const ex=-sin(azimuth)*cos(j)+cos(azimuth)*k*sin(j)
  const ey=cos(azimuth)*cos(j)+sin(azimuth)*k*sin(j)
  const ez=-sqrt(1-k*k)*sin(j)
  const dx=L*ex,dy=L*ey,dz=L*ez
  return {coords:[cx-dx*t,cy-dy*t,cz-dz*t,dx,dy,dz,R],q:[R/D,k,L/D,t]}
}
function factor(r,disc){
  const {coords,q}=makeBlocker(r,2*PI*r())
  const ref=integrate(disc,(x,y,z)=>hit(x,y,z,100,...coords))
  return {q,ref,old:q[0]*q[0]*q[1]}
}
function form([r,cosine,len,t],[scale,atten,grazing]){
  const a=len*t,b=len*(1-t)
  const span=a/sqrt(1+atten*a*a)+b/sqrt(1+atten*b*b)
  return min(1,(r*r+scale*r*span*(1-r*r))*(cosine+grazing*r*(1-cosine)))
}
function occlusion(r,disc){
  const count=2+Math.floor(3*r()),base=TAU*r(),separation=2.5*r()
  const shape=Array.from({length:count},(_,j)=>makeBlocker(r,base+j*separation))
  let total=0
  const angular=new Float64Array(count)
  for(let j=0;j<disc.length;j+=3){
    let shade=0
    for(let i=0;i<count;i++)if(hit(disc[j],disc[j+1],disc[j+2],100,...shape[i].coords)){
      angular[i]++
      shade=1
    }
    total+=shade
  }
  const n=disc.length/3,peak=max(...angular)/n,sum=angular.reduce((s,x)=>s+x,0)/n
  return {q:[peak,sum],ref:total/n,old:peak}
}
const TAU=2*PI
function union([peak,sum],[gain,overlap]){
  return clamp(peak+(sum-peak)*gain*(1-peak)/(1+overlap*(sum-peak)))
}

// The sole, glove and head patches approximate an occluder whose radius
// is half the contact-quad half-width. Compare integrated irradiance under it.
function contact(r,disc){
  const rad=[.138,.174,.215,.184,.255][Math.floor(r()*5)]
  const h=r()**2*.32,offset=r()*(rad+h)
  const R=rad*.49
  const ref=integrate(disc,(x,y,z)=>hit(x,y,z,100,0,offset,h+R,0,0,0,R))
  const old=patch([rad,h,offset],[9*rad,18*rad*rad,.56,.26,.69])
  return {q:[rad,h,offset],ref,old}
}
function patch([r,h,d],[a,b,k,edge,width]){
  const x=h/r
  const pressure=1/(1+x*(a+b*x)),v=d/(r+k*h)
  const soft=1-smooth(0,1,v),umbra=1-smooth(edge,width,v)
  return pressure*(soft+.48*pressure*(umbra-soft))*(1-clamp((h-.26)/.20))
}

// Each worker keeps a separate train/validation split and a distinct physical
// observable. Ten competing fits per round, with a shrinking search radius.
// No images, caches, logs or fitted coefficients are written to disk.
const models={
  shadow:[silhouette,blocked,[.6,1,.17,.2],[.45,.42,.29,.48]],
  contour:[(r,d)=>silhouette(r,d,true),blocked,[.6,1,.17,.2],[.45,.42,.29,.48]],
  planar:[(r,d)=>panel(r,d,true),rectangle,[1,1,.01],[.4,.65,.12]],
  specular:[panel,rectangle,[1,1,.01],[.4,.65,.12]],
  bounce:[factor,form,[.62,1,.12],[.35,.7,.25]],
  ambient:[occlusion,union,[.78,.38],[.29,.55]],
  contact:[contact,patch,[2,1,.9,.17,.74],[1,.95,.53,.13,.34]]
}
function optimize(id,run){
  const [sample,predict,initial,size]=models[id]
  const index=Object.keys(models).indexOf(id)
  function dataset(n,k,s){
    const r=seed(s+91*index),rays=bundle(k,TAU*r())
    return Array.from({length:n},()=>sample(r,rays))
  }
  const hold=dataset(560,1600,31990)
  const score=(data,p)=>{
    let sum=0
    for(const row of data){
      const v=p?predict(row.q,p):row.old
      sum+=(v-row.ref)**2
    }
    return sqrt(sum/data.length)
  }
  let chosen=initial.slice(),accepted=0
  if(run){
    const data=dataset(1333,1100,665123),r=seed(72857+index)
    let best=score(data,chosen)
    for(let round=0;round<100;round++){
      const center=chosen,scale=.012+.9*(1-round/100)**2
      for(let j=0;j<10;j++){
        const p=center.map((x,i)=>max(0,x+size[i]*scale*(2*r()-1)))
        if(id==='contact'&&p[3]>=p[4])continue
        const loss=score(data,p)
        if(loss<best){chosen=p;best=loss;accepted++}
      }
    }
    chosen=chosen.map(x=>+x.toFixed(4))
  }else chosen=(id==='contact'?mat.contactFit:lighting.lightFit?.[id])
  assert.ok(chosen?.every(Number.isFinite),id)
  const before=score(hold),after=score(hold,chosen)
  return {id,before,after,chosen,accepted,rounds:run?100:0}
}
if(!isMainThread)parentPort.postMessage(optimize(workerData.id,workerData.run))
else{
  const run=process.argv.includes('--optimize')
  const rows=await Promise.all(Object.keys(models).map(id=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{id,run}})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>{if(code)reject(Error('Node '+code))})
  })))
  for(const row of rows)console.log(JSON.stringify(row))
  for(const row of rows){
    assert.ok(row.after<row.before,row.id+' failed validation')
    if(run)assert.ok(row.accepted>0&&row.rounds===100)
  }
}

