import {clamp,lerp} from './flight.mjs'

// Transverse motion of a tensioned fabric grid in local metres. Ram pressure
// restores the inflated profile. Warp and weft have different stiffness.
// Replay evaluates a short fixed window ending at t, independent of FPS.
export function membraneGrid(cols,rows,sail){
 const stride=cols+1,count=stride*(rows+1)
 const y=new Float32Array(count),speed=new Float32Array(count),force=new Float32Array(count)
 const dt=1/120,steps=24
 function solve(t,load,brake,bank){
  y.fill(0);speed.fill(0)
  const spanK=sail?770:1230,chordK=sail?995:1650,restore=sail?198:430
  for(let tick=1;tick<=steps;tick++){
   const time=t+(tick-steps)*dt
   for(let i=0;i<=cols;i++){
    const x=2*i/cols-1
    const pull=sail?clamp(brake+.84*x*bank,0,1):0
    const gust=Math.sin(time*(sail?9:38)+x*8)+.51*Math.sin(time*(sail?19:56)-x*17)
    for(let j=1;j<=rows;j++){
     const k=i+stride*j,v=j/rows
     const stretch=spanK*(y[i?k-1:k]+y[i<cols?k+1:k]-2*y[k])
     const bend=chordK*(y[k-stride]+y[j<rows?k+stride:k]-2*y[k])
     const drag=(sail?13:8)*gust*v*v
     const tension=sail?pull*148*v**4:0
     force[k]=stretch+bend-restore*y[k]+load*(drag-tension)
    }
   }
   for(let k=stride;k<count;k++){
    speed[k]=(speed[k]+force[k]*dt)*.868
    y[k]+=speed[k]*dt
   }
  }
 }
 function sample(u,v){
  const a=clamp(u)*cols,b=clamp(v)*rows
  const x=Math.min(cols-1,Math.floor(a)),j=Math.min(rows-1,Math.floor(b))
  const k=x+j*stride
  return lerp(lerp(y[k],y[k+1],a-x),lerp(y[k+stride],y[k+stride+1],a-x),b-j)
 }
 return {solve,sample}
}
