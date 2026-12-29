// Numerical lighting checks. node tools/test-pulso-piel.mjs --optimize
// The reference is a local diffusion model, not a measured skin standard.
// The mixture-of-Gaussians approach follows GPU Gems 3, ch. 14, §14.4.
// https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-14-advanced-techniques-realistic-real-time-skin
// Lobe sizes, colour weights, paths, parameterisation and samples are ours.
import assert from 'node:assert/strict'
import * as T from 'three'
import {rivalSkin,forearmSkin} from '../src/rival-skin.js'
import {scattering,transmission,finish} from '../src/vision/dermis.mjs'
const {sqrt,abs,exp,cos,sin,log,PI,min,max,round}=Math
const optimize=process.argv.includes('--optimize')
const colors=[[.23,.20,.29,.28],[.41,.38,.17,.04],[.61,.28,.085,.025]]
const channels=[0,1,2]
function curvature(test){
 const out=[]
 for(let i=0;i<18;i++){
   const k=.012+.206*(i+(test?.84:.27))/18
   const chart=[]
   // For each radius integrate the Lambert response over a bent patch.
   for(const [j,radius] of [.13,.49,1.32,2.63].entries()){
     const sigma=Math.hypot(k*radius,.061)
     for(let h=0;h<44;h++){
       const angle=sigma*sqrt(-2*log((h+(test?.366:.601))/44))
       chart.push([j,cos(angle),sin(angle)])
     }
   }
   for(let x=-36;x<=36;x++){
     const t=(x+(test?.31:-.08))/37,d=t*abs(t),l=sqrt(1-d*d)
     const sum=[0,0,0,0]
     for(const [j,a,b] of chart){
       const u=d*a,v=l*b
       // Analytic azimuth integral of max(0,u+v*cos(phi)).
       const phi=Math.acos(min(1,max(-1,-u/max(1.e-9,v))))
       sum[j]+=(u*phi+v*sin(phi))/(PI*44)
     }
     for(const c of channels){
       const target=colors[c].reduce((s,w,j)=>s+w*sum[j],0)
       out.push([k,d,c,target])
     }
   }
 }
 return out
}
function diffuse(p,k,d,c){
 const w=p[0]+p[1+c]*k
 const edge=max(0,1-abs(d)/w)
 return (max(d,0)+p[4+c]*w*edge*edge)/(1.004+p[7+c]*k*k)
}
function thin(test){
 const out=[]
 for(let i=0;i<35;i++){
   const mm=1.8+18*(i+(test?.82:.15))/35
   const t=exp(-.145*mm)
   for(let n=0;n<19;n++){
     const back=(n+(test?.12:.72))/19
     for(const c of channels){
       let target=0
       for(let j=0;j<52;j++){
         // Diffuse incidence, then wavelength-dependent attenuation
         // across an inhomogeneous sheet with a spread of optical paths.
         const u=(j+.5)/52
         const length=mm*(.67+.57*u)/sqrt(.514+.486*back*back)
         target+=[.89,.41,.26][c]*back*exp(-length*[.19,.35,.44][c])/52
       }
       out.push([t,back,c,target])
     }
   }
 }
 return out
}
function transmit(p,t,b,c){
 return t*max(0,p[c]+t*p[c+3])*b*(p[6]+(1-p[6])*b)
}
// Area-integrate an isotropic specular distribution over a pixel. Change
// the incidence angles, footprint and roughness grid in the held-out pass.
function specular(test){
 const out=[]
 for(let i=0;i<12;i++){
  const rough=.258+.34*(i+(test?.2:.54))/12
  const a2=rough**4
  for(let j=0;j<11;j++){
   const dx=(j+(test?.165:.69))*.023,dy=dx*(test?.76:.62)
   const v=dx*dx+dy*dy
   for(let k=0;k<19;k++){
    const x=(k+(test?.49:.228))*.016
    let ref=0
    for(let a=0;a<18;a++)for(let b=0;b<18;b++){
      const da=x+((a+.5)/18-.5)*dx,db=((b+.5)/18-.5)*dy
      ref+=a2/(a2+da*da+db*db)**2/324
    }
    out.push([a2,v,x,ref])
   }
  }
 }
 return out
}
function gloss(p,a2,v,x){
 const width=a2+min(.04,v*(p[0]+p[1]*sqrt(a2))/(1+p[2]*v))
 return width/(width+x*x)**2
}
const fixed=x=>round(x*1.e6)/1.e6
function solve(name,reference,response,seed,limits,actual){
 const training=reference(false),held=reference(true)
 function error(params,samples){
   let sum=0
   for(const [a,b,c,y] of samples){
     const v=response(params,a,b,c)
     const delta=name==='brillo'?(v-y)/(1+y):v-y
     sum+=delta*delta
   }
   return sqrt(sum/samples.length)
 }
 if(optimize){
  let current=seed,best=error(seed,training)
  for(let step=0;step<100;step++){
    const j=step%seed.length,base=current,[minX,maxX]=limits[j]
    const size=(maxX-minX)*.241*.737**Math.floor(step/seed.length)
    for(const direction of [-1,1]){
       const trial=base.slice()
       trial[j]=min(maxX,max(minX,base[j]+size*direction))
       const result=error(trial,training)
       if(result<best){current=trial;best=result}
    }
  }
  console.log(name,'100 rondas',JSON.stringify(current.map(fixed)))
  assert.deepEqual(current.map(fixed),actual)
 }
 const before=error(seed,held),after=error(actual,held)
 console.log('control',name,held.length,fixed(before),fixed(after))
 assert.ok(after<.8*before)
}
const rgb=range=>channels.map(()=>range)
solve('difusión',curvature,diffuse,[.16,1.9,1.7,1.4,.21,.21,.21,1.1,1,.8],
 [[.09,.25],...rgb([.38,3.81]),...rgb([.11,.39]),...rgb([.084,3.4])],scattering)
solve('trasluz',thin,transmit,[.53,.26,.18,.03,.06,.07,.49],
 [...rgb([-.146,.87]),...rgb([.03,.88]),[.18,.95]],transmission)
solve('brillo',specular,gloss,[0,0,0],[[.001,.22],[-.58,.83],[0,16]],finish)

// A Three upgrade must not silently bypass the direct-light replacement.
const body=new T.MeshStandardMaterial(),legs=new T.MeshStandardMaterial()
rivalSkin(body,legs,{})
for(const mat of [body,legs,forearmSkin(-1).mat]){
 const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}}
 mat.onBeforeCompile(shader,{})
 const source=shader.fragmentShader
 assert.equal(source.split('vec3 directThrough=').length,2,mat.name)
 assert.ok(source.includes('roughnessFactor=sqrt(sqrt(alpha*alpha+width))'))
 assert.equal(source.includes('varying float vEarLight'),mat===body)
}
