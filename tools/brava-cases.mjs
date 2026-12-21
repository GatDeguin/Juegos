import {step,create} from '../src/brava/surf.mjs'
export function drive(s,mode='normal'){
 const t=s.t,phase=t%13
 let turn=phase>5.5&&phase<6.5?1:phase>6.5&&phase<11?.11:0
 if(mode==='reserva'&&t>1&&t<1.49)turn=-.72
 if(mode==='dificil'&&phase>7.1&&phase<7.56)turn=-.48
 const air=t>13&&phase<3.8
 let low=phase>=6.68&&phase<11.58||air&&(phase<1.84||phase>2.55&&phase<3.35)
 if(mode==='depie')low=false
 return {turn,low:+low,reach:+(phase>7.58&&phase<10.95&&mode!=='reserva'||mode==='grab'&&s.air>0&&s.t-s.released<.79)}
}
export function run(mode='normal',limit=2700){
 const s=create(), frames=[{...s}]
 while(s.tick<limit&&!s.failed&&!s.done){
   step(s,drive(s,mode));frames.push({...s})
 }
 return frames
}
