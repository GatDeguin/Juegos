import {clamp,smooth,shape,tube} from './surf.mjs'
import {crest,reef,boardMotion} from './break.mjs'

// Linear shallow-water disturbances on top of the long swell, in metres.
// Columns run up the face, rows down the line. Scroll by whole world cells
// so that a stationary patch of foam stays put when the camera accelerates.
export const cell=.125,stepTime=1/30,columns=76,rows=94,left=-7.625
const n=columns*rows,back=52,gravity=9.81,layer=.47
const speed2=gravity*layer
const cfl2=speed2*(stepTime/cell)**2
const field=()=>new Float32Array(n)
const sponge=field()
for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
 const edge=Math.min(i,columns-1-i,j,rows-1-j)
 sponge[j*columns+i]=.68+.32*smooth(0,7,edge)
}

export function waterField(){
 const height=field(),velocity=field(),pressure=field(),air=field(),flow=field()
 const previous=field(),lastAir=field(),head=field()
 const fields=[height,velocity,air,flow]
 let start=0,last
 function clear(){
   for(const grid of fields)grid.fill(0)
   previous.fill(0);lastAir.fill(0)
   start=0;last=null
 }
 // Integrate a compact pressure footprint. Laplacian forcing redistributes
 // displaced volume into the rim instead of adding water at the source.
 function load(x,d,rx,rd,pressureHead,foam,drift=0){
   const u=(x-left)/cell,v=d/cell-start
   const a=rx/cell,b=rd/cell
   const x0=Math.max(1,Math.ceil(u-a)),x1=Math.min(columns-2,u+a)
   const z0=Math.max(1,Math.ceil(v-b)),z1=Math.min(rows-2,v+b)
   for(let j=z0;j<=z1;j++){
     const dz=(j-v)/b
     for(let i=x0;i<=x1;i++){
       const dx=(i-u)/a,q=1-dx*dx-dz*dz
       if(q<=0)continue
       const k=j*columns+i,f=q*q
       pressure[k]+=pressureHead*f
       air[k]+=Math.min(1,foam*f)*(1-air[k])
       flow[k]+=f*(drift+.54*dx)*foam
     }
   }
 }
 function drive(event){
   const {tick,d,x,dx,speed,heading,lean,air:altitude,load:loadFactor,splash,bank,compress,
     age=0,impact,entryX,entryD,entrySpeed,wind=false}=event
   const t=tick/60,wet=1-smooth(.01,.115,altitude)
   if(wet>0){
     const {yaw}=boardMotion({t,x,d,heading,compress,up:0,air:0,bank,load:loadFactor,released:-1,age,origin:!!age})
     const cs=Math.cos(yaw),sn=Math.sin(yaw)
     const drive=wet*(.12+.88*clamp(speed/8))*(1-.73*smooth(.24,.74,age))
     const landing=age?1-smooth(0,.23,age):splash**3
     const dynamic=drive*clamp((speed/9)**2,.3,1.53)
     // Two rows of emitters follow the loaded rail. Water exits the stern
     // with lateral momentum from the turn, including the opposite rail.
     for(let side=-1;side<=1;side+=2){
       const force=clamp(.5+side*(.41*lean+.075*dx),.075,.925)
       for(let j=0;j<5;j++){
         const along=-.42+j*.30,off=side*(.145+.047*Math.sin(.81*j))
         const level=(.52+.21*j)*force
         load(x+off*cs+along*sn,d+off*sn-along*cs,.30,.368,
           level*(.112*dynamic+.218*wet*landing),
           level*(.24*drive+.58*landing),side*(.46+.71*force)+.36*dx)
       }
     }
   }
   if(impact){
     const time=age-impact
     if(time>-.14&&time<.46){
       const hit=Math.exp(-((time-.024)**2)/.009)
       const roll=Math.exp(-((time-.16)**2)/.031)
       const force=entrySpeed**2/(2*gravity)
       load(entryX-.29,entryD+.32,.34,.45,.16*force*Math.exp(-((time+.06)**2)/.004),.28*hit,-.34)
       load(entryX,entryD,.59,.74,force*(.236*hit+.064*roll),.79*hit+.18*roll,-.51)
     }
   }
   // Strike samples follow the actual intersection of the overturning lip
   // and the swell. Vertical kinetic head drives the returning bore.
   if(tube(t)>.46){
     for(let j=22;j<83;j+=2){
       const down=(start+j)*cell,z=d-down
       const w=reef(t,z,down,shape(t,z))
       if(w.curl<.67)continue
       const lip=crest(w,down,t),strike=lip.strike
       if(!strike.power)continue
       const drop=Math.max(0,(lip.takeoff?.[1]??strike.y)-strike.y)
       const speed=Math.sqrt(.71*.71+2*gravity*drop)
       const flux=strike.power*(.39+.61*lip.energy)*clamp(speed/6,.2,1.25)
       const q=flux*smooth(22,30,j)*smooth(83,75,j)
       load(strike.x,down,.42,.33,.109*q,.33*q,.73+.19*wind)
     }
   }
 }
 function advance(sample){
   const origin=Math.floor(sample.d/cell)-back
   const move=(origin-start)*columns
   if(last&&move>0)for(const grid of fields){
     grid.copyWithin(0,move)
     grid.fill(0,0,columns)
     grid.fill(0,Math.max(0,n-move))
   }
   start=origin
   previous.set(height);lastAir.set(air)
   pressure.fill(0)
   drive(sample)
   for(let k=0;k<n;k++)head[k]=height[k]+pressure[k]
   // Symplectic velocity/height update. Courant number ~0.573, below
   // the 2D five-point limit. A sponge damps the four open boundaries.
   for(let j=1;j<rows-1;j++){
     for(let k=j*columns+1,end=k+columns-2;k<end;k++){
       const lap=head[k-1]+head[k+1]+head[k-columns]+head[k+columns]-4*head[k]
       const v=velocity[k]=(.934*velocity[k]+cfl2*lap)*sponge[k]
       height[k]=(height[k]+v)*sponge[k]
       const current=flow[k]=clamp(.922*flow[k]+.69*(head[k-1]-head[k+1]),-2.2,2.2)*sponge[k]
       // Upwind transport of entrained air. Sources only aerate a cell
       // once per step and microbubbles dissipate after the front passes.
       const upstream=lastAir[current>0?k-1:k+1]
       const moved=lastAir[k]+Math.abs(current)*(stepTime/cell)*(upstream-lastAir[k])
       const breaking=smooth(.019,.085,Math.abs(v))*.135
       const injected=air[k]-lastAir[k]
       air[k]=clamp(moved+injected+breaking*(1-moved))*.969*sponge[k]
     }
   }
   last=sample
 }
 function update(s){
   const events=s.pulses
   if(!events?.length){if(last)clear();return}
   if(last===events[0])return
   let index=events.indexOf(last)
   // A different turn can end in the same place. Only a shared immutable
   // sample proves that the earlier forcing belongs to this trajectory.
   if(index<0){clear();index=events.length}
   while(index>0)advance(events[--index])
 }
 // Pack two consecutive wave states into a filtered texture. Interpolation
 // runs at render time, never at the input or playback sampling frequency.
 function pack(pixels){
   for(let k=0;k<n;k++){
     const at=k*4
     pixels[at]=clamp(128.5+previous[k]*345,0,255)
     pixels[at+1]=clamp(128.5+height[k]*345,0,255)
     pixels[at+2]=lastAir[k]*255
     pixels[at+3]=air[k]*255
   }
 }
 return {update,pack,height,velocity,air,flow,pressure,get origin(){return start*cell}}
}
