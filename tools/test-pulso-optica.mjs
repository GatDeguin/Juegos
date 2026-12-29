// Compare the fixed-cost samples in Pulso's shader against a dense disc
// and a two-lobe scattering PSF, including edges not used when tuning.
import assert from 'node:assert/strict'
import {disk,halo,grade,spiral} from '../src/vision/pelicula.mjs'
const optimize=process.argv.includes('--optimize')
const {sqrt,sin,cos,PI,exp,abs,round,max,min}=Math
const smooth=(x,a,b)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
function reference(x,tail){
  if(!tail)return .5+(Math.asin(x)+x*sqrt(max(0,1-x*x)))/PI
  // Integrate the two small-angle scatter lobes numerically.
  let a=0
  for(let k=0;k<600;k++){
    const t=x*(k+.5)/600
    a+=.845*exp(-.5*t*t)+.155*exp(-.125*t*t)*.5
  }
  return .5+a*x/(600*sqrt(2*PI))
}
function chart(tail,validation){
 const samples=[]
 for(let i=0;i<36;i++){
   const r=(i+.5)/36,x=tail?r*3.5:r
   const expected=reference(x,tail)
   for(let j=0;j<24;j++){
     const a=(j+(validation?.513:0))*PI/12
     samples.push([cos(a),sin(a),x,expected])
   }
 }
 return taps=>{
   let err=0
   for(const [c,s,x,q] of samples){
    let mean=0
    for(const [u,v] of taps)mean+=smooth(x-u*c-v*s,tail?-.328:-.205,tail?.328:.205)
    err+=(q-.1*mean)**2
   }
   return sqrt(err/samples.length)
 }
}
function solve(start,loss,other){
 let keep=start,best=loss(start),accepted=0
 for(let k=0;k<100;k++){
   const moves=other(keep,k)
   for(const pick of moves){
     const score=loss(pick)
     if(score>=best)continue
     best=score;keep=pick
     accepted++
   }
 }
 return {keep,accepted}
}
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4
const display=x=>x<=.0031308?x*12.92:1.055*x**(1/2.4)-.055
const cool=[.92,.975,1.08],warm=[1.07,1.016,.95]
function card(validation){
 const samples=[]
 // Linear-light split toning. Keep neutral white and black. Raise the
 // shoulders of the response smoothly so detail in gold is not clipped.
 for(let i=1;i<=32;i++)for(const c of [[1,1,1],[1,.88,.44],[.46,.59,1],[1,.68,.48],[1,.97,.9],[.41,1,.64]]){
   const rgb=c.map(a=>a*(i-(validation?.639:.073))/32)
   const y=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]
   const exposure=linear(y)
   const blend=exposure/(exposure+.109)
   const w=(1-Math.pow(exposure,1.31))*.78
   for(let j=0;j<3;j++){
     const target=display(linear(rgb[j])*(1+w*(cool[j]**2*(1-blend)+warm[j]**2*blend-1)))
     samples.push([rgb[j],y,cool[j],warm[j],target])
   }
 }
 return fit=>{
   let error=0
   for(const [x,y,c,h,w] of samples){
     const split=(c-1+(h-c)*smooth(y,.022,fit[1]))*(fit[0]-fit[2]*smooth(y,fit[3],1))
     const result=x*(1+split)
     error+=(result-w)**2+2*max(0,result-1)**2
   }
   return sqrt(error/samples.length)
 }
}
const fixed=x=>round(x*1e5)/1e5
const limits=[[.49,1.02],[.63,.963],[.39,1.08],[.27,.77]]
for(const [name,start,actual] of [['disk',spiral(false),disk],['halo',spiral(true),halo],['grade',[.97,.87,.93,.64],grade]]){
 const tail=name==='halo',color=name==='grade'
 const training=color?card(false):chart(tail,false)
 const holdout=color?card(true):chart(tail,true)
 const moves=color?(point,k)=>{
   const j=k%4,[a,b]=limits[j],step=.132*.78**Math.floor(k/4)
   return [-1,1].map(sign=>point.map((x,i)=>i===j?max(a,min(b,x+step*sign)):x))
 }:(point,k)=>{
   const step=(tail?.39:.114)*.68**Math.floor(k/10)
   const tests=[]
   for(let i=0;i<8;i++){
     const theta=i*PI/4
     const trial=point.map(([x,y],j)=>j===k%10?[x+step*cos(theta),y+step*sin(theta)]:[x,y])
     const center=[0,1].map(d=>trial.reduce((s,p)=>s+p[d],0)*.1)
     tests.push(trial.map(([x,y])=>[x-center[0],y-center[1]]))
   }
   return tests
 }
 let test=actual
 if(optimize){
  const result=solve(start,training,moves)
  test=color?result.keep.map(fixed):result.keep.map(a=>a.map(fixed))
  assert.deepEqual(test,actual)
  console.log(name,100,'rondas',result.accepted,'cambios seleccionados')
 }
 console.log(name,'RMS',holdout(start),holdout(test))
 assert.ok(holdout(test)<holdout(start))
 if(!color)assert.ok(test.every(a=>Math.hypot(...a)<(tail?3.63:1.11)))
}
