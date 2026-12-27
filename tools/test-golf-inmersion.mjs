import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import * as T from 'three'
import {puttEstimate,puttLaunch} from '../src/golf/putt.mjs'
import {followBall} from '../src/golf/camaras.mjs'
import {integrateGolf} from './golf.mjs'

// Ejecutar el integrador de la fuente original, sin copiar su física al test.
const html=readFileSync(new URL('../src/base/golf.html',import.meta.url),'utf8')
const raw=html.slice(html.indexOf('var xi={m:.04593'),html.indexOf('function Bw(s)'))
const {Dd,Kr}=runInNewContext(raw+';({Dd,Kr})')
const state={aim:0,lie:'green',ball:new T.Vector3(0,.02135,0)}
let rolls=0
function measure(slope){
 const world={
  normalAt(x,z,w){const len=Math.hypot(1,slope);w[0]=0;w[1]=1/len;w[2]=-slope/len},
  heightAt:(x,z)=>slope*z,surfaceAt:()=>state.lie,pondAt:()=>null,
  rng:()=>{rolls++;return .5},oob:500
 }
 const distance=6.6,power=2.4/(distance*1.3)
 const estimate=puttEstimate(state,power,distance,Kr,world,Dd)
 assert.equal(rolls,0)
 const shot=Dd(world,state.ball.toArray(),puttLaunch(state,power,0,distance,Kr))
 assert.equal(estimate,shot.total)
 assert.equal(shot.result,'rest')
 return estimate
}
const flat=measure(0),up=measure(.02),down=measure(-.02)
assert.ok(up<flat&&flat<down&&Math.abs(flat-2.4)<.05)
state.lie='fringe'
measure(.01)
assert.ok(rolls>0)

const v=(...xyz)=>new T.Vector3(...xyz)
const d={tPos:v(),tLook:v(),T:v(0,0,1),landCam:v(0,3,-20),cam:{aspect:1.6},
 golfer:{F:v(1,0,0)},cut(){this.cuts=(this.cuts||0)+1}}
for(const [distance,h] of [[130,35],[80,35],[48,18],[38,3]]){
 const ball=v(0,h,distance-20)
 followBall(d,ball,()=>0)
 const pitch=Math.atan2(d.tLook.y-d.tPos.y,distance)
 const half=T.MathUtils.degToRad(d.tFov/2)
 assert.ok(pitch-half<-.05)
 assert.ok(Math.atan2(h-d.tPos.y,distance)<pitch+half)
}
assert.equal(d.cuts,1)
d.putt=true
followBall(d,v(0,.02,.5),()=>0)
assert.ok(d.tPos.x>1&&d.tPos.y>.8)

// La integración también debe producir JavaScript válido con la fuente actual.
// El teclado y el avatar se integran antes de aplicar las mejoras de cámara.
const integrated=integrateGolf(html,'','')
const scripts=[...integrated.matchAll(/<script>([\s\S]*?)<\/script>/g)]
assert.ok(scripts.some(m=>m[1].includes('GolfPlus.puttEstimate(')))
for(const script of scripts)new Function(script[1])
console.log('GOLF OK: previsión y simulación coinciden. Golpe calibrado a 2,4 m', {up,flat,down})
