import assert from 'node:assert/strict'
import {createRace,step,half,railReach} from '../src/desnivel/race.mjs'

for(const hz of [60,120,240]){
  const r=createRace()
  for(let i=0;i<hz*2.8;i++)step(r,{go:1,turn:0,brake:0},1/hz)
  const initial=r.v*3.6
  for(let i=0;i<hz;i++)step(r,{go:0,turn:1,brake:1},1/hz)
  const after=r.v*3.6
  assert.ok(initial>42&&initial<47&&after>16&&after<24)
  for(const side of [-1,1]){
    const run=createRace()
    let graze=false
    for(let i=0;i<hz*14&&run.s<54;i++){
      step(run,{go:+(run.s<22),brake:+(run.v>7&&run.s>21),turn:run.s>36?side:0},1/hz)
      assert.equal(run.reset,0)
      const room=half(run.s)-side*run.x
      assert.ok(room+1e-6>=railReach(run.s,run.lean,side))
      if(run.graze){
        assert.equal(Math.sign(run.graze.force),side)
        graze=true
      }
    }
    assert.ok(graze&&run.s>=54)
  }
  console.log(hz,'Hz, km/h al acelerar y frenar en curva',initial.toFixed(1),after.toFixed(1))
}
