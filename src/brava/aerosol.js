import * as T from 'three'
import {radiance} from './radiance.js'

// The larger beads and whitewater sprites use the same 29 launch
// profiles as the fine aerosol. Keep their original random seeds and
// lifetime distribution, so the replay has no integration state to save.
function breakers(parent,uniforms,points,seeds){
 const geo=new T.BufferGeometry()
 const data=new T.InterleavedBuffer(seeds,5)
 geo.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0))
 geo.setAttribute('style',new T.InterleavedBufferAttribute(data,2,3))
 const mat=new T.ShaderMaterial({
   uniforms:{...uniforms,foam:points.uniforms.foam,resolution:points.uniforms.resolution},
   transparent:true,depthWrite:false,fragmentShader:points.fragmentShader,
   vertexShader:`
   attribute vec2 style;
   varying vec4 drop;
   varying float facing;
   uniform sampler2D launchStrip;
   uniform float frame,travel,storm,resolution;
   uniform float distanceAtBirth[29];
   void main(){
     float span=gl_VertexID<7200?7.5:25.;
     float progress=fract(position.y+travel/span);
     float z=(span>8.?4.:2.1)+span*(progress-1.);
     float c=position.z,d=style.x,e=style.y;
     float life=16.+floor(13.*d);
     float ticks=mod(floor(frame)+floor(position.x*life),life);
     float age=(ticks+fract(frame))/60.;
     int slot=int(mod(floor(frame)-ticks,29.));
     float u=clamp((4.-z+travel-distanceAtBirth[slot])/.108,0.,288.999);
     int i=int(u);
     vec2 q=texelFetch(launchStrip,ivec2(i,slot),0).zw;
     vec4 a=texelFetch(launchStrip,ivec2(i,slot+29),0);
     vec4 b=texelFetch(launchStrip,ivec2(i+1,slot+29),0);
     vec3 hit=mix(a.xyz,b.xyz,fract(u));
     float fall=smoothstep(.06,.72,a.w),impact=hit.z;
     float vx=(c-.72)*(2.25+1.21*q.x)+.16*fall+impact*(1.58+2.74*c);
     float vy=(.36+3.35*e)*(.59+.67*q.x)-fall*(2.83+q.y)+impact*(4.67+1.59*e);
     float wind=(1.19+2.61*q.y)*(1.-.79*fall)-4.8*storm;
     float x=hit.x+(.095+.23*impact)*(c-.5)+vx*age+wind*age*age;
     z-=age*fall*(4.3+1.34*d)*(1.-.78*impact);
     float y=hit.y+.05*(e-.45)+vy*age-4.905*age*age;
     float f=age*60./life;
     float alpha=smoothstep(0.,.13,f)*(1.-smoothstep(.38,1.,f))*smoothstep(-.03,.078,y);
     alpha*=smoothstep(0.,.09,progress)*(1.-smoothstep(.81,1.,progress))*(.34+.96*q.x+.34*impact);
     alpha*=smoothstep(0.,.085,q.x);
     float size=d<.64?1.1+3.7*c:31.+e*78.+f*52.+fall*(29.+36.*impact);
     if(d>=.64)alpha*=.87+.26*impact;
     vec3 p=vec3(x,y,z);
     vec4 v=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*v;
     gl_PointSize=alpha<.008?1.:clamp(resolution*size/max(.25,-v.z),1.,100.);
     facing=max(0.,dot(normalize(p-cameraPosition),vec3(-.268,.01657,-.96327)));
     drop=vec4(size,alpha*smoothstep(.15,.47,-v.z),.16+.36*e+.16*fall+.17*q.y,d);
   }`
 })
 const plume=new T.Points(geo,mat)
 plume.name='BRAVA · Espuma de impacto'
 plume.frustumCulled=false;plume.renderOrder=2.5
 parent.add(plume)
}

// Spray droplets share one ribbon of recent emitter positions. A vertex
// shader evaluates age, launch velocity, gravity and drag per GPU instance.
// No random state or feedback buffer survives a replay seek.
export function aerosol(parent,lighting,points,seeds){
 const rows=29,cols=290
 const origins=new Float32Array(rows*cols*8)
 const distanceAtBirth=new Float32Array(rows)
 const ticks=new Int32Array(rows).fill(-999),distances=new Float64Array(rows)
 const track=new T.DataTexture(origins,cols,rows*2,T.RGBAFormat,T.FloatType)
 track.name='BRAVA · Orígenes del rocío'
 const uniforms={...lighting,launchStrip:{value:track},frame:{value:0},travel:{value:0},distanceAtBirth:{value:distanceAtBirth}}
 breakers(parent,uniforms,points,seeds)
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
 geo.setIndex([0,1,2,1,3,2])
 // The instance attribute also provides the renderer's instance limit.
 const count=8192
 geo.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i+.5),1))
 geo.instanceCount=count
 const vertexShader=`
 uniform sampler2D launchStrip;
 uniform float frame,travel,storm;
 uniform float distanceAtBirth[29];
 attribute float seed;
 varying vec2 st;
 varying vec3 spray;
 vec3 random3(float s){
   vec3 h=fract(s*vec3(.1031,.11369,.13787));
   h+=dot(h,h.yxz+19.19);
   return fract((h.xxy+h.yzz)*h.zyx);
 }
 void main(){
   float phase=mod(floor(seed),26.);
   float age=mod(frame+phase,26.);
   float born=floor(frame-age+.25);
   vec3 r=random3(seed+born*.73),q=random3(seed*.3187);
   float u=1.+156.*mix(r.x,r.x*r.x,.54);
   int j=int(u),k=int(mod(born,29.));
   vec4 a=texelFetch(launchStrip,ivec2(j,k),0);
   vec4 b=texelFetch(launchStrip,ivec2(j+1,k),0);
   vec4 launch=mix(a,b,fract(u));
   float curl=texelFetch(launchStrip,ivec2(j,k+29),0).w;
   vec4 root=vec4(launch.xy,4.-.108*u-distanceAtBirth[k],launch.z*(1.-.56*curl));
   float t=age/60.;
   vec3 velocity=vec3(-1.59+2.36*r.y,(1.16+2.36*r.z)*(.45+.62*root.w),1.82*(q.y-.74));
   vec3 gravity=vec3(2.39-6.6*storm,-9.81,.0);
   float drift=t/(1.+t*(.53+1.42*q.z));
   vec3 p=root.xyz+velocity*drift+.5*gravity*t*t;
   p.z+=travel;
   vec4 v=viewMatrix*vec4(p,1.);
   vec2 axis=(mat3(viewMatrix)*(velocity+gravity*t)).xy;
   axis=normalize(axis+vec2(.0001));
   float strength=smoothstep(.085,.61,root.w)*smoothstep(.0,.039,t)*(1.-smoothstep(.148,.425,t));
   strength*=smoothstep(.04,.57,p.y)*smoothstep(.65,1.69,-v.z)*(1.-smoothstep(9.,16.,-v.z));
   float radius=mix(.0018,.008,r.z*r.z)+.00042*max(.0,-v.z);
   v.xy+=radius*(vec2(axis.y,-axis.x)*position.x+axis*position.y*(1.24+.75*q.x));
   gl_Position=projectionMatrix*v;
   st=position.xy;
   float backlit=pow(max(0.,dot(normalize(p-cameraPosition),vec3(-.268,.017,-.963))),8.);
   spray=vec3(strength,backlit,q.z);
 }`
 const fragmentShader=radiance+`
 varying vec2 st;
 varying vec3 spray;
 void main(){
   float alpha=(1.-smoothstep(.03,1.,dot(st,st)))*spray.x;
   vec3 tint=mix(vec3(.52,.83,.92),vec3(1.,.973,.855),spray.z);
   vec3 luminous=sprayLight(tint,spray.y);
   luminous+=vec3(1.3,.65,.19)*spray.y*(1.-storm)*smoothstep(.69,.93,spray.z);
   gl_FragColor=vec4(luminous,alpha*.78);
 }`
 const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false})
 const drops=new T.Mesh(geo,mat)
 drops.name='BRAVA · Gotas de cresta'
 drops.renderOrder=4;drops.frustumCulled=false
 parent.add(drops)
 return (s,history,height)=>{
   geo.instanceCount=height<620?3072:count
   uniforms.frame.value=s.tick+(s.subTick||0)
   uniforms.travel.value=s.d
   for(let k=0;k<rows;k++){
     const {points,distance,tick}=history[k]
     // Only repack rows entering the window. A seek or a different ride
     // invalidates the affected slots by tick and physical distance.
     const slot=(tick+rows)%rows
     if(ticks[slot]===tick&&distances[slot]===distance)continue
     ticks[slot]=tick;distances[slot]=distance;distanceAtBirth[slot]=distance
     for(let j=0;j<cols;j++){
       const i=(slot*cols+j)*4,lip=points[j]
       origins[i]=lip.x;origins[i+1]=lip.y
       origins[i+2]=lip.energy;origins[i+3]=lip.wind
       const h=i+rows*cols*4
       origins[h]=lip.strike.x;origins[h+1]=lip.strike.y
       origins[h+2]=lip.strike.power;origins[h+3]=lip.curl
     }
   }
   track.needsUpdate=true
 }
}
