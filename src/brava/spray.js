import * as T from 'three'
import {shape,contact,clamp,smooth} from './surf.mjs'
import {lipPoint,boardMotion} from './break.mjs'

// Analytic trajectories indexed by time and distance keep the spray intact when seeking a replay.
export function spray(scene,foam){
 const n=18200
 const geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array(n*3),3),info=new T.BufferAttribute(new Float32Array(n*4),4)
 geo.setAttribute('position',p);geo.setAttribute('info',info)
 let seed=18371
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const rnd=Float32Array.from({length:n*5},random)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{resolution:{value:1},foam:{value:foam}},
   vertexShader:`attribute vec4 info; varying vec4 drop;
   uniform float resolution;
   void main(){
    drop=info;
    vec4 v=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=info.y<.008?1.:clamp(resolution*info.x/max(.25,-v.z),1.,100.);
    drop.y*=smoothstep(.15,.47,-v.z);
   }`,
   fragmentShader:`varying vec4 drop; uniform sampler2D foam;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float d=dot(q,q);
    if(d>1.)discard;
    float bead=1.-smoothstep(4.,13.,drop.x);
    float sparkle=1.-smoothstep(.0,.23,dot(q+vec2(.23,.28),q+vec2(.23,.28)));
    float shine=mix(pow(1.-d,2.),(1.-smoothstep(.4,1.,d))*(.46+.33*d+.65*sparkle),bead);
    if(drop.x>9.){
     vec2 drift=vec2(drop.w,drop.z)*3.6;
     float textureValue=texture2D(foam,q*.16+drift).r;
     shine=pow(1.-d,1.9)*(.09+textureValue*1.54);
    }
    vec3 col=mix(vec3(.72,.93,1.),vec3(1.,.88,.68),drop.z);
    col+=bead*.22+sparkle*.22*drop.w;
    gl_FragColor=vec4(col,drop.y*shine);
   }`
 })
 const cloud=new T.Points(geo,mat);cloud.frustumCulled=false;scene.add(cloud)
 const strip=Array.from({length:260},()=>[0,0,0])
 return (s,pov,canvas)=>{
   mat.uniforms.resolution.value=canvas.height/(pov?1030:730)
   const hit=contact(s),m=boardMotion(s)
   for(let i=0;i<strip.length;i++){
     const z=4-i*.106,w=shape(s.t,z)
     const [x,y]=lipPoint(w,s.d-z,s.t)
     strip[i][0]=x;strip[i][1]=y;strip[i][2]=w.curl
   }
   let count=0
   for(let j=0;j<n;j++){
     const k=j*5,a=rnd[k],b=rnd[k+1],c=rnd[k+2],d=rnd[k+3],e=rnd[k+4]
     let x,y,z,r,opacity,warm
     if(j<5800){
       // Rail spray. The outside rail throws a fan in a turn, both rails fire on landing.
       const sign=j%2?1:-1
       const age=(a+s.t*(2.68+.68*b))%1
       const strength=clamp(.14-sign*s.lean*.94+.21*s.low+.90*s.splash)
       const flow=(.36+1.06*strength)*(.52+b)
       const offset=-.74+1.44*d
       x=s.x+sign*(.215+age*flow)+offset*m.yaw-s.heading*age*.28
       z=offset+age*2.59-.22*s.splash
       y=m.water+.061+sign*m.bank*.18+age*((.71+strength*1.56+.46*s.splash)*(.18+.82*c)-age*1.78)
       r=e<.8?1.3+4.35*d:24+72*d
       const wet=(1-clamp(s.air*3.3))*clamp(4*d+.55)
       opacity=(e<.8?.99:.64)*(1-age)*(.58+strength)*wet
       warm=sign<0?.65:.13
     }else if(j<6500){
       if(!s.touch)continue
       const age=(s.t*(5.4+d)+a)%1
       z=hit.z+age*1.17
       x=hit.x-.036-age*(.072+.52*c)
       y=hit.y-.01+age*(.53*b-.35*age)
       r=e<.81?1.08+d*3.7:8+d*15
       opacity=(1-age)*(e<.81?.94:.45);warm=.46
     }else{
       // Concentrate the finest spray in the nearest six metres of the breaking lip.
       const length=j<13700?7.5:25
       const travel=(b+s.d/length)%1
       z=(length>8?4:2.1)+length*(travel-1)
       const coord=(4-z)/.106,i=Math.floor(coord),f=coord-i
       const q=strip[i],next=strip[i+1]
       const curl=q[2],age=(a+s.t*(1.6+d))%1
       const foot=clamp(1.22-q[1]) * curl
       const falling=smooth(.02,.63,curl)
       const tumble=.48+1.04*foot
       x=q[0]+(next[0]-q[0])*f+(.05+age*tumble)*(c*2-1.48+1.3*falling)+age*age*(1-falling)*.8
       y=q[1]+(next[1]-q[1])*f+(age+.025)*((e+.05)*(2.17+foot*2.2)-age*(2.33+.79*foot)-1.09*falling)
       opacity=(1-age)*(.95+.23*foot)*smooth(0,.09,travel)*smooth(1,.81,travel)
       opacity*=1-.905*(1-curl)*smooth(1.83,.72,q[1])
       r=d<.61?1.13+4.1*c:36+90*e
       if(d>=.61)opacity*=.7+.25*foot
       warm=.27+.49*e+.22*falling
     }
     if(j<6500&&opacity<.006)continue
     p.setXYZ(count,x,y,z);info.setXYZW(count,r,opacity,warm,d);count++
   }
   geo.setDrawRange(0,count);p.needsUpdate=info.needsUpdate=true
 }
}
