// Shared by the flash and the delayed thunder. The game clock freezes with
// the ride and follows the replay cursor, including after a backward seek.
export const stormCycle=t=>(t+4.04)/9.9
export function thunderAge(t){
 const cycle=stormCycle(t),index=Math.floor(cycle)
 if(index<1)return -1
 const distance=[515,434,604,477][(index+3)%4]
 return (cycle-index)*9.9-.42-distance/343
}
