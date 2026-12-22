import {spindrift} from './spindrift.js'
import {curtain} from './curtain.js'
import * as T from 'three'
import {shape,contact,clamp,smooth,dt} from './surf.mjs'
import {railSpray} from './planing.mjs'
import {crest,reef} from './break.mjs'

// Analytic trajectories indexed by time and distance keep the spray intact when seeking a replay.
export function spray(scene,foam,field){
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
 const cloud=new T.Points(geo,mat);cloud.frustumCulled=false;cloud.renderOrder=2;scene.add(cloud)
 const sheet=curtain(scene,foam),drift=spindrift(scene,foam,field)
 // A circular buffer of launch profiles. Key both tick and distance so that a
 // different ride (or an out-of-order seek) cannot borrow another plume.
 const rows=Array.from({length:29},()=>({points:[]}))
 const launch=[],rails=railSpray(),particle={},interpolated=[]
 function emissions(s){
   for(let age=0;age<rows.length;age++){
     const tick=s.tick-age,t=tick*dt
     const distance=age===0?(s.railAnchor?.d??s.d):(s.distances[age-1]??tick*8.4*dt)
     const row=rows[(tick+rows.length)%rows.length]
     launch[age]=row
     if(row.tick===tick&&row.distance===distance)continue
     row.tick=tick;row.distance=distance
     for(let i=0;i<290;i++){
       const z=4-i*.108
       row.points[i]=crest(reef(t,z,distance-z,shape(t,z)),distance-z,t)
     }
   }
 }
 return (s,pov,canvas,hit=contact(s))=>{
   mat.uniforms.resolution.value=canvas.height/(pov?1030:730)
   rails.prepare(s)
   emissions(s)
   drift(s,launch,canvas.height*(pov?.59:1.07))
   if(s.subTick){
     for(let i=0;i<210;i++){
       const z=4-i*.108
       interpolated[i]=crest(reef(s.t,z,s.d-z,shape(s.t,z)),s.d-z,s.t)
     }
   }
   sheet(s,s.subTick?interpolated:launch[0].points)
   let count=0
   for(let j=0;j<n;j++){
     const k=j*5,a=rnd[k],b=rnd[k+1],c=rnd[k+2],d=rnd[k+3],e=rnd[k+4]
     let x,y,z,r,opacity,warm
     if(j<5800){
       if(!rails.sample(s,j%2,a,b,c,d,particle))continue
       x=particle.x;y=particle.y;z=particle.z
       r=e<.77?1.1+3.45*d:27+69*d
       opacity=(e<.77?.98:.67)*particle.strength
       warm=j%2?.15:.58
     }else if(j<6500){
       if(!s.touch)continue
       const age=(s.t*(5.4+d)+a)%1
       z=hit.z+age*1.17
       x=hit.x-.011-age*(.058+.45*c)
       y=hit.y-.01+age*(.53*b-.35*age)
       r=e<.81?.91+d*3:6+d*12
       opacity=(1-age)*(e<.81?.94:.45);warm=.46
     }else{
       // Concentrate the finest spray in the nearest six metres of the breaking lip.
       const length=j<13700?7.5:25
       const travel=(b+s.d/length)%1
       z=(length>8?4:2.1)+length*(travel-1)
       // Move back along the rider's path to the actual emission point.
       // Water leaves the lip once. Gravity acts even if the wave rises again.
       const life=16+Math.floor(13*d)
       const ticks=(s.tick+Math.floor(a*life))%life,age=(ticks+(s.subTick||0))*dt
       const row=launch[ticks],coord=(4-z+(s.d-row.distance))/.108
       const i=Math.floor(coord),f=coord-i
       const q=row.points[i],next=row.points[i+1]
       const start=q.strike,end=next.strike
       const x0=start.x+(end.x-start.x)*f,y0=start.y+(end.y-start.y)*f
       const fall=smooth(.06,.72,q.curl)
       const impact=start.power+(end.power-start.power)*f
       const vx=(c-.72)*(2.25+1.21*q.energy)+.16*fall+impact*(1.58+2.74*c)
       const vy=(.36+3.35*e)*(.59+.67*q.energy)-fall*(2.83+q.wind)+impact*(4.67+1.59*e)
       const wind=(1.19+2.61*q.wind)*(1-.79*fall)
       x=x0+(.095+.23*impact)*(c-.5)+vx*age+wind*age*age
       // Spray in the folding section carries some of the lip’s forward speed.
       z-=age*fall*(4.3+1.34*d)*(1-.78*impact)
       y=y0+.05*(e-.45)+vy*age-4.905*age*age
       const phase=age/(dt*life)
       opacity=smooth(0,.13,phase)*(1-smooth(.38,1,phase))*smooth(-.03,.078,y)
       opacity*=smooth(0,.09,travel)*smooth(1,.81,travel)*(.34+.96*q.energy+.34*impact)
       opacity*=smooth(0,.085,q.energy)
       r=d<.64?1.1+3.7*c:31+e*78+phase*52+fall*(29+36*impact)
       if(d>=.64)opacity*=.87+.26*impact
       warm=.16+.36*e+.16*fall+.17*q.wind
     }
     if(j<6500&&opacity<.006)continue
     p.setXYZ(count,x,y,z);info.setXYZW(count,r,opacity,warm,d);count++
   }
   geo.setDrawRange(0,count);p.needsUpdate=info.needsUpdate=true
 }
}
