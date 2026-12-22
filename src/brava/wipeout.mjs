import {clamp,dt,smooth} from './surf.mjs'

// The failed tick remains the last scored sample. The camera may scrub the
// runout in either direction without advancing gameplay or a player's turn.
export const fallTicks=132
export function wipeout(frames){
 const origin=frames.at(-1)
 const landing=origin.failed==='Recepción dura',lip=origin.failed==='Te alcanzó el labio'
 const impact=landing?.43:lip?.51:.57
 const film=frames.slice()
 for(let i=1;i<=fallTicks;i++){
   const age=i*dt,prev=film.at(-1)
   const after=Math.max(0,age-impact)
   // The rail bites before the swimmer hits. Water drag then arrests travel.
   const speed=origin.speed*Math.exp(-age*.89-after*4.62)
   const d=prev.d+(prev.speed+speed)*dt*.5
   const recoil=1-Math.exp(-2.28*age)
   const offset=(.45+.14*origin.dx)*recoil-(landing?.61:.48)*smooth(impact-.02,impact+.56,age)
   const x=Math.min(1.055,origin.x+offset)
   const roll=(landing?1.1:.79)*Math.sin(age*8.8)*Math.exp(-age*1.84)
   const pulse=Math.exp(-((age-impact-.075)**2)/.022)
   const unload=1-smooth(0,.56,age)
   const entry=landing?Math.exp(-age*6):0
   const rail={...prev,rails:undefined,wake:undefined,distances:undefined,origin:!!prev.origin}
   film.push({...origin,origin,impact,age,landing,lip,tick:origin.tick+i,t:origin.t+age,
     speed,d,x,dx:(x-prev.x)/dt,air:0,up:0,load:entry,reach:0,grip:0,inside:0,
     heading:origin.heading*unload-1.7*recoil+.48*Math.sin(4*age),
     bank:origin.bank*unload+.12*recoil-roll,lean:origin.lean*unload,
     splash:clamp(origin.splash*unload+entry*.81+pulse*.95),lensWet:pulse,runoff:age,
     distances:[prev.d,...prev.distances.slice(0,27)],rails:[rail,...prev.rails.slice(0,21)],
     wake:i%4?prev.wake:[[d,x,prev.lean,unload,prev.splash],...prev.wake.slice(0,15)]})
 }
 return film
}
