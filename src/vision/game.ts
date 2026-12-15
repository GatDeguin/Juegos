export type Point={x:number,y:number}
export interface Hand extends Point {
  side:number,active:boolean,grip:boolean,open:boolean,depth:number,tilt:number,
  pose?:import('./joints.ts').FingerPose,roll?:number,spread?:number[],curl:number[],wrist:Point|null,elbow:Point|null
}
export type Mode='mouse'|'camera'
export const blank=(side:number):Hand=>({
  side,active:false,x:.65*side,y:-.49,grip:false,open:true,depth:0,tilt:0,
  curl:[.34,.22,.32,.43,.55],wrist:null,elbow:null
})
export const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n))
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
