import * as T from 'three'
import {sunAxis} from './radiance.js'

// Integrate incident sky, wave and lower-hemisphere radiance in a 9-term
// spherical harmonic basis. Project once, then blend as the lip closes.
function project(storm,enclosed){
 const sh=new T.SphericalHarmonics3(),basis=new Float32Array(9)
 const dir=new T.Vector3(),color=new T.Vector3(),samples=192
 const sea=new T.Vector3(.013,.063,.084)
 const foam=new T.Vector3(.14,.22,.211)
 const wall=new T.Vector3(.018,.102,.102)
 const air=storm?new T.Vector3(.056,.093,.133):new T.Vector3(.124,.128,.16)
 const sunset=storm?new T.Vector3(.132,.184,.228):new T.Vector3(.605,.264,.081)
 for(let i=0;i<samples;i++){
   const y=1-2*(i+.5)/samples,r=Math.sqrt(1-y*y),t=i*2.399963
   dir.set(r*Math.cos(t),y,r*Math.sin(t))
   T.SphericalHarmonics3.getBasisAt(dir,basis)
   const facing=Math.max(0,dir.dot(sunAxis))
   if(y>0)color.copy(air).lerp(sunset,facing**6)
   else color.copy(sea).lerp(foam,Math.max(0,dir.z)*.66)
   const roof=enclosed?.96*(1-facing**4):0
   color.lerp(wall,Math.max(roof,.7*Math.max(0,dir.x)))
   for(let j=0;j<9;j++)sh.coefficients[j].addScaledVector(color,basis[j]*4*Math.PI/samples)
 }
 return sh
}

export function coastalProbe(){
 const open=[project(false,false),project(true,false)]
 const tube=[project(false,true),project(true,true)]
 const probe=new T.LightProbe()
 return {probe,update(wind,cover,under){
   const i=+!!wind
   probe.sh.copy(open[i]).lerp(tube[i],cover)
   probe.intensity=under?0:.91-.29*cover
 }}
}
