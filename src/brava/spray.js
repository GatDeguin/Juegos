import {radiance,illumination} from './radiance.js'
import {fan} from './fan.js'
import {spindrift} from './spindrift.js'
import {curtain} from './curtain.js'
import * as T from 'three'
import {shape,contact,clamp,smooth,dt} from './surf.mjs'
import {railSpray,poseMatrix,railStrip} from './planing.mjs'
import {crest,reef,rideHeight} from './break.mjs'

// Analytic trajectories indexed by time and distance keep the spray intact when seeking a replay.
export function spray(scene,foam,field,lighting=illumination()){
 const n=18200,burst=2600
 const geo=new T.BufferGeometry(),p=new T.BufferAttribute(new Float32Array((n+burst)*3),3),info=new T.BufferAttribute(new Float32Array((n+burst)*4),4)
 geo.setAttribute('position',p);geo.setAttribute('info',info)
 let seed=18371
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const rnd=Float32Array.from({length:(n+burst)*5},random)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{...lighting,resolution:{value:1},foam:{value:foam}},
   vertexShader:`attribute vec4 info; varying vec4 drop; varying float facing;
   uniform float resolution;
   void main(){
    drop=info;
    facing=max(0.,dot(normalize(position-cameraPosition),vec3(-.268,.01657,-.96327)));
    vec4 v=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=info.y<.008?1.:clamp(resolution*info.x/max(.25,-v.z),1.,100.);
    drop.y*=smoothstep(.15,.47,-v.z);
   }`,
   fragmentShader:`${radiance}
   varying vec4 drop; varying float facing; uniform sampler2D foam;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;
    q.x+=q.y*(drop.w-.5)*.37;
    q.y*=1.+.35*drop.w;
    float d=dot(q,q);
    if(d>1.)discard;
    float bead=1.-smoothstep(4.,13.,drop.x);
    float sparkle=1.-smoothstep(.0,.23,dot(q+vec2(.23,.28),q+vec2(.23,.28)));
    float shine=mix(pow(1.-d,2.),(1.-smoothstep(.4,1.,d))*(.46+.33*d+.65*sparkle),bead);
    if(drop.x>9.){
     vec2 drift=vec2(drop.w,drop.z)*3.6;
     float textureValue=texture2D(foam,q*.27+drift).r;
     shine=pow(1.-d,1.9)*(.033+textureValue*1.48);
    }
    vec3 col=mix(vec3(.72,.93,1.),vec3(1.,.88,.68),drop.z);
    col+=bead*.22+sparkle*.22*drop.w;
    gl_FragColor=vec4(sprayLight(col,facing),clamp(drop.y*shine,0.,1.));
   }`
 })
 const cloud=new T.Points(geo,mat);cloud.frustumCulled=false;cloud.renderOrder=2;scene.add(cloud)
 const railFan=fan(scene,foam,lighting)
 const sheet=curtain(scene,foam,lighting),drift=spindrift(scene,foam,field,lighting)
 // A circular buffer of launch profiles. Key both tick and distance so that a
 // different ride (or an out-of-order seek) cannot borrow another plume.
 const rows=Array.from({length:29},()=>({points:[]}))
 const dropOrigin=new T.Vector3(),tail=new T.Matrix4()
 const launch=[],rails=railSpray(),particle={},interpolated=[],landed=new Float64Array(350)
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
   railFan(s,rails.prepare(s))
   emissions(s)
   drift(s,launch,canvas.height*(pov?.59:1.07))
   if(s.subTick){
     for(let i=0;i<210;i++){
       const z=4-i*.108
       interpolated[i]=crest(reef(s.t,z,s.d-z,shape(s.t,z)),s.d-z,s.t)
     }
   }
   sheet(s,s.subTick?interpolated:launch[0].points,launch)
   let count=0
   // A fast wet tail carries a sheet of water off the ramp. Droplets inherit
   // board speed, slow under drag and fall back through the outgoing lip.
   const base=s.launch,age=s.t-s.released
   if(base&&age>=0&&age<1.02){
     // Drainage is emitted by each historical tail transform, not by the
     // camera. The heaviest beads keep more horizontal momentum than mist.
     for(const rail of s.rails){
       const release=rail.t-s.released
       if(release<0||release>.57)continue
       let idx=(n+43*(Math.round(rail.t*60)%22))*5
       poseMatrix(rail,tail)
       const t=s.t-rail.t
       for(let j=0;j<43;j++){
         const a=rnd[idx++],b=rnd[idx++],c=rnd[idx++],h=rnd[idx++],e=rnd[idx++]
         dropOrigin.set((a-.5)*.36,-.01,.58+.397*b).applyMatrix4(tail)
         const z=dropOrigin.z+s.d-rail.d-t*base.speed*(.45+.46*c)
         const x=dropOrigin.x+t*(rail.dx+.79*(a-.81))
         const y=dropOrigin.y+t*(rail.up*.74-.34-2.21*h-4.905*t)
         const k=(1-smooth(.04,.33,t))*(1-smooth(.02,.57,release))*smooth(.01,.047,t)
         p.setXYZ(count,x,y,z)
         info.setXYZW(count,1.35+4.3*e,k*1.17,.38+.34*h,e);count++
       }
     }
     const y0=rideHeight({...s,x:base.x,t:s.released,d:base.d})
     for(let j=(n+960)*5;j<rnd.length;j+=5){
       const a=rnd[j],b=rnd[j+1],c=rnd[j+2],h=rnd[j+3],e=rnd[j+4]
       const speed=.34+.64*a,retained=speed*age/(1+.42*age)
       const spread=(b-.52)*(1.2+.81*c)
       const x=base.x+.33*(b-.5)+age*(spread+.74*base.dx+(s.wind?-.92:.12))
       const z=s.d-base.d+.31+.68*c-base.speed*retained
       const y=y0+.046+.075*h+age*(1.69+3.29*a+.81*(e-.5)-4.905*age)
       const k=smooth(0,.074,age)*(1-smooth(.23,.93,age))*smooth(.01,.31,y)
       if(k<.005||z>4.4)continue
       const foam=h>.78
       p.setXYZ(count,x,y,z);info.setXYZW(count,foam?25+74*c:1.14+3.85*h,k*(foam?.46:.94),.14+.51*b,e);count++
     }
   }
   const entry=s.slam
   if(entry&&s.t-entry.t<.71){
     // A landing expels water at each immersed rail, not at the current
     // position of the board. Near the tail a sheet turns into fine drops.
     railStrip({...entry,splash:1},landed)
     const elapsed=s.t-entry.t
     for(let j=n*5;j<rnd.length&&count<burst;j+=5){
       const a=rnd[j],b=rnd[j+1],c=rnd[j+2],d=rnd[j+3],e=rnd[j+4]
       const side=a<.5?0:1,sign=2*side-1
       const u=2+21*b,i=7*(side*25+Math.floor(u)),f=u%1
       const wet=landed[i+3]+f*(landed[i+10]-landed[i+3])
       if(wet<.03)continue
       const wait=(1.-b)*.046+.052*c
       const t=elapsed-wait
       if(t<=0)continue
       const normal=entry.descent*(.85+.15*wet)
       const speed=normal*(.22+.7*d)
       const vx=sign*speed+.7*entry.dx,vy=normal*(.24+.56*e)*(.7+.3*b)
       const x=landed[i]+f*(landed[i+7]-landed[i])+t*vx-(s.wind?2.8:.17)*t*t
       const y=landed[i+1]+f*(landed[i+8]-landed[i+1])+.014+t*(vy-4.905*t)
       const z=landed[i+2]+f*(landed[i+9]-landed[i+2])+s.d-entry.speed*(wait+t*(.22+.39*c))
       const strength=wet*smooth(0,.031,t)*(1-smooth(.12,.57,t))*smooth(-.02,.06,y)
       if(z>4.8||strength<.009)continue
       const fine=d>.29
       p.setXYZ(count,x,y,z)
       info.setXYZW(count,fine?1.4+5*c:51+87*e,strength*(fine?.99:.35),.22+.29*c,a)
       count++
     }
   }
   for(let j=0;j<n;j++){
     const k=j*5,a=rnd[k],b=rnd[k+1],c=rnd[k+2],d=rnd[k+3],e=rnd[k+4]
     let x,y,z,r,opacity,warm
     if(j<5800){
       if(!rails.sample(s,j%2,a,b,c,d,particle))continue
       x=particle.x;y=particle.y;z=particle.z
       r=e<.86?1.2+3.44*d:47+110*d
       opacity=(e<.86?.83:.18)*particle.strength
       warm=j%2?.15:.58
     }else if(j<6500){
       const life=8+Math.floor(8*d)
       const ticks=(s.tick+Math.floor(a*life))%life
       const source=ticks?s.rails[ticks-1]:s.railAnchor||s
       const mark=ticks?source?.brush:s.touch?hit:null
       if(!mark)continue
       const age=(ticks+(s.subTick||0))*dt
       z=mark.z+s.d-source.d-age*(1.18+2.9*d)
       x=mark.x-.012-age*(.42+1.77*c)
       y=mark.y-.008+age*(1.91*b-.14-4.905*age)+.032*(c-.5)
       r=e<.68?1.14+d*2.63:10+d*23
       opacity=(1-smooth(.016,life*dt,age))*(e<.68?.82:.38);warm=.46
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
       const wind=(1.19+2.61*q.wind)*(1-.79*fall)-(s.wind?4.8:0)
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
   geo.setDrawRange(0,count)
   // Avoid uploading unused storage on frames without airborne spray.
   p.clearUpdateRanges();info.clearUpdateRanges()
   p.addUpdateRange(0,count*3);info.addUpdateRange(0,count*4)
   p.needsUpdate=info.needsUpdate=true
 }
}
