import {run} from '../test-pulso-webcam.mjs'

// Technique, hand, low target, opponent, opening delay, gesture speed.
// Only the opponent's remaining HP is reduced. Keep the real moving guard.
const cases=[
  [0,-1,false,2,72],[0,-1,true,2,72],[1,-1,false,0,108],[1,-1,true,1,72,1.2],
  [2,-1,false,2,0],[2,-1,true,2,72],[3,-1,false,2,72],[4,-1,true,1,72],
  [0,1,false,1,72],[0,1,true,1,72],[1,1,false,1,72],[1,1,true,1,72],
  [2,1,false,1,72,1.2],[2,1,true,1,72],[3,1,false,1,72],[4,1,true,1,72]
]

export function gestures(){
  return cases.map(([kind,side,low,rival,delay,speed=1.45],id)=>({
    id,side,low,rival,delay,seed:[724,812,45678][rival],
    technique:[0,512,1024,4096,8192][kind],
    frames:run(kind,side,low,30,{speed,rotation:.15}).rows.map(r=>Array.from(r.frame))
  }))
}

// Fixed inputs from a sweep across attack speed, guard phase and angle.
// Cover left/right body hooks, shovel hooks and uppercuts. The inputs
// stay the same if the injury classifier changes in a later build.
const flanks=[
  [1,-1,0,0],[1,-1,1,0],[1,-1,3,0],[1,-1,4,0],
  [1,-1,5,0],[1,-1,7,0],[1,-1,8,0],[1,-1,9,0],
  [1,-1,10,96],[1,-1,11,0],[1,-1,12,0],[1,-1,13,0],
  [1,-1,14,96],[1,-1,15,0],[1,-1,16,0],[1,-1,17,0],
  [1,1,5,48],[1,1,6,12],[1,1,8,36,0.37],[1,1,11,36],
  [1,1,12,60],[1,1,15,36],[1,1,16,36],[1,1,17,72],
  [4,-1,0,0],[4,-1,1,0],[4,-1,3,0],[4,-1,4,0],
  [4,-1,5,0],[4,-1,6,48],[4,-1,7,0],[4,-1,8,0],
  [4,-1,9,0],[4,-1,10,96],[4,-1,11,0],[4,-1,12,0],
  [4,-1,13,0],[4,-1,14,96],[4,-1,15,0],[4,-1,16,0],
  [4,-1,17,0],[4,1,0,48],[4,1,4,48],[4,1,5,48],
  [4,1,6,12],[4,1,8,36],[4,1,9,24,0.26],[4,1,10,48],
  [4,1,11,36],[4,1,12,60],[4,1,13,24,0.26],[4,1,15,36],
  [4,1,16,36],[2,-1,4,96,0.37],[2,-1,6,60],[2,1,0,60],
  [2,1,4,48],[2,1,5,48],[2,1,6,48,0.065],[2,1,8,48],
  [2,1,11,36],[2,1,12,60],[2,1,15,36],[2,1,16,36]
]
export function bodyGestures(){
  return flanks.map(([kind,side,rival,delay,rotation=.15],i)=>({
    id:cases.length+i,side,low:true,rival,delay,seed:[724,812,45678,51][rival%4],
    technique:[0,512,1024,4096,8192][kind],
    frames:run(kind,side,true,30,{speed:1.43,rotation}).rows.map(r=>Array.from(r.frame))
  }))
}
