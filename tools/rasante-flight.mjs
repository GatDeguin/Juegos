import {start,step,dt,frame} from '../src/rasante/flight.mjs'
// Recorded key transitions for deterministic comparison. No dependence on the renderer.
export function controls(s,outside=false){
 const inside=s>1574&&s<1622
 const leave=s>1720&&s<1762
 const bend=s>3040&&s<3086
 const returnHome=s>3210&&s<3259
 const turn=(outside?-1:1)*(+inside-leave)+bend-returnHome
 return {turn,dive:s>1860&&s<1870?1:0}
}
export function run(id='ice',outside=false,driver=controls){
 const f=start(id),frames=[frame(f)],inputs=[]
 while(!f.done&&f.t<100){
  const input=driver(f.s,outside,f)
  inputs.push(input);step(f,input);frames.push(frame(f))
  if(f.crashes>1)break
 }
 return {f,frames,inputs,dt}
}
