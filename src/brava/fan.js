import * as T from 'three'
import {dt,smooth} from './surf.mjs'
import {radiance} from './radiance.js'

// Water piles up at the rail before it atomises. Each successive band is
// emitted one fixed tick earlier. The board can leave the sheet behind.
export function fan(scene,foam,lighting){
 const bands=14,stations=25,geo=new T.BufferGeometry(),indices=[]
 const positions=new T.BufferAttribute(new Float32Array(2*bands*stations*3),3)
 const wash=new T.BufferAttribute(new Float32Array(2*bands*stations*4),4)
 geo.setAttribute('position',positions);geo.setAttribute('wash',wash)
 for(let i=0;i<2;i++)for(let k=1;k<bands;k++)for(let j=1;j<stations;j++){
   const p=(i*bands+k)*stations+j
   indices.push(p,p-1,p-stations,p-stations,p-1,p-stations-1)
 }
 geo.setIndex(indices)
 const material=new T.ShaderMaterial({
   uniforms:{...lighting,foam:{value:foam}},
   side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
   vertexShader:`attribute vec4 wash;varying vec4 flow;varying vec3 point;
    void main(){
      flow=wash;point=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
   fragmentShader:`${radiance}
    varying vec4 flow;
    varying vec3 point;
    uniform sampler2D foam;
    void main(){
      vec2 s=flow.xy;
      float a=texture2D(foam,s*vec2(.51,.57)).r;
      float b=texture2D(foam,s*vec2(1.46,2.2)+a*.135).r;
      float f=texture2D(foam,s*vec2(2.7,4.2)+b*.067).r;
      float mass=.44*a+.46*b+.33*f;
      float edge=smoothstep(.15,.54,mass+.21-.67*flow.z);
      vec3 face=cross(dFdx(point),dFdy(point));
      vec3 farSide=face*inversesqrt(max(1.e-18,dot(face,face)));
      vec3 v=normalize(point-cameraPosition);
      float grazing=1.-abs(dot(farSide,v));
      float facing=max(0.,dot(v,solar));
      vec3 hue=mix(vec3(.19,.57,.67),vec3(1.02,1.05,1.),smoothstep(.11,.81,mass+.23*grazing));
      float alpha=flow.w*edge*(.36+.57*mass+.21*grazing);
      gl_FragColor=vec4(sprayLight(hue,facing),clamp(alpha,0.,.91));
    }`
 })
 const sheet=new T.Mesh(geo,material)
 sheet.name='rail-fan';sheet.renderOrder=1;sheet.frustumCulled=false;scene.add(sheet)
 return (s,history)=>{
   for(let side=0;side<2;side++)for(let k=0;k<bands;k++){
     const row=history[k],sign=2*side-1
     const age=(k+(s.subTick||0))*dt
     for(let j=0;j<stations;j++){
       const p=(side*bands+k)*stations+j
       const ix=7*(side*stations+j)
       const x=row[ix],y=row[ix+1],along=row[ix+2],wet=row[ix+3],load=row[ix+4],crash=row[ix+6]
       const launch=along+s.t-age
       const noise=.52*Math.sin(launch*5.24+j*.22)+.36*Math.cos(launch*12.3)+.12*Math.sin(launch*31.8)
       const v=age/(.074+.109*load+.028*noise)
       const power=(.41+.54*load+.26*crash)*smooth(0,6,j)*smooth(24,19,j)
       const spread=sign*(1.33+2.47*load+.57*noise)+.57*row[ix+5]
       const up=(1.48+1.54*load+1.36*crash+.51*noise)*power
       const alpha=wet*power*(1-smooth(.22,1,v))*smooth(bands-1,8,k)
       positions.setXYZ(p,x+spread*age,y+.006+age*(up-4.905*age),s.d+along-1.52*age)
       wash.setXYZW(p,launch+.037*noise,age*4.6+.13*x,v,alpha)
     }
   }
   positions.needsUpdate=wash.needsUpdate=true
 }
}
