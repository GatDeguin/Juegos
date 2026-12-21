import {clamp} from './flight.mjs'

// Keep the camera cuts aligned to the landmarks even when the pilot dives.
// Away from the arch, use the selected segment's own elapsed time instead.
export function highlight(s,elapsed,ice){
 const u=clamp(ice?(s-1906)/69:(elapsed-7)/2)
 const orbit={angle:1.28+1.78*u*u*(3-2*u),lift:.28-.14*u,radius:2.65}
 const mode=ice
  ?s<1643?'chase':s<1815?'pov':s<1906?'chase':s<1975?'orbit':s<2024?'chase':'pov'
  :elapsed<2?'chase':elapsed<5?'pov':elapsed<7?'chase':elapsed<9?'orbit':'chase'
 return {mode,orbit}
}
