import * as T from 'three'
import {floor,smooth} from './surf.mjs'
import {poseMatrix} from './planing.mjs'
import {swell} from './break.mjs'
import {radiance} from './radiance.js'

// Seen from below the waves, the sky is compressed into a bright window.
// Intersect each view ray with the surface and perturb its normal at three
// scales. The same foam and slope fields drive the open ocean above.
const below=`
 varying vec3 ray;
 uniform sampler2D field;
 uniform sampler2D foam;
 uniform sampler2D sky;
 uniform float depth,age;
 uniform mat4 localDeck;
 ${radiance}
 void main(){
   vec3 d=normalize(ray);
   vec2 dir=d.xz;
   float up=clamp(d.y,0.,1.);
   vec2 p=cameraPosition.xz+dir*(.6+depth)/max(.095,up);
   p.y+=.47*age;
   vec2 a=texture2D(field,.113*p+.021*age).xy-.5;
   vec2 b=texture2D(field,.385*p+.18*a-.053*age).yz-.5;
   vec2 c=texture2D(field,1.06*p+.21*b).xz-.5;
   vec2 slope=a*.63+b*.37+c*.21;
   float arch=up+dot(slope,dir);
   float window=smoothstep(.59,.74,arch);
   float froth=texture2D(foam,.165*p+.12*slope).r;
   float glint=texture2D(foam,.43*p-.14*b).r;
   vec3 sun=normalize(vec3(-.38,.69,-.74));
   float angle=max(0.,dot(sun,d));
   float streak=pow(angle,4.);
   float flash=pow(max(0.,dot(sun,normalize(d+vec3(slope.x,.0,slope.y)))),34.);
   // Advect light shafts with the surface, fading into the deep water.
   vec2 beam=vec2(d.x-.56*d.y*sun.x,d.z-.56*d.y*sun.z)/max(.24,d.y+1.37);
   float shafts=.51*texture2D(field,beam*2.+.074*age).r+
      .32*texture2D(field,beam*6.8-.09*age).b+.17*texture2D(field,beam*17.+.15*age).x;
   vec3 water=mix(vec3(.008,.065,.121),vec3(.018,.437,.512),smoothstep(-.86,.56,d.y));
   water+=vec3(.095,.28,.26)*pow(shafts*1.32,3.)*(.19+streak);
   vec2 coords=vec2(.5+.77*(d.x+slope.x),.12+1.63*max(.0,arch-.65));
   vec3 clouds=texture2D(sky,clamp(coords,.003,.997)).rgb;
   vec3 refraction=vec3(.1,.53,.56)+clouds*vec3(.62,.52,.42);
   vec3 film=vec3(.027,.323,.39)+vec3(.15,.4,.38)*clamp(.4+slope.x+slope.y,0.,1.);
   film=mix(film,refraction,window);
   film+=vec3(.57,.57,.45)*flash*(1.16-.72*storm);
   film=mix(film,vec3(.75,.94,.95),clamp((froth+.23*glint)*.88,.0,1.));
   vec3 col=mix(water,film,smoothstep(.055,.55,up));
   // The floating hull breaks up the surface and casts a soft shadow.
   // Intersect the view ray with its tangent plane, even on a steep face.
   vec3 base=(localDeck*vec4(cameraPosition,1.)).xyz;
   vec3 view=(localDeck*vec4(d,0.)).xyz;
   float hit=-base.y/max(.002,view.y);
   vec2 hull=base.xz+hit*view.xz+.064*slope;
   float edge=length((hull+vec2(.0,.084))*vec2(3.47,.923));
   float contact=(1.-smoothstep(.83,1.76,edge))*smoothstep(.0,.16,view.y)*step(.0,hit);
   float fringe=texture2D(foam,hull*.71+.14*slope+.18*age).r;
   col=mix(col,vec3(.028,.19,.21),contact*.69);
   col+=vec3(.64,.95,.92)*fringe*contact*1.32;
   col+=vec3(.14,.23,.2)*streak;
   col*=mix(vec3(1.),vec3(.57,.73,.82),storm);
   gl_FragColor=vec4(hdr?linearLight(col):col,1.);
 }`

// A turbulent layer of entrained air sweeps across the lens as it crosses
// the surface. Apply the colour absorption in Eco and in the HDR pass.
const wash=`
 varying vec2 filmUV;
 uniform float depth,age,aspect;
 uniform sampler2D foam;
 uniform sampler2D field;
 ${radiance}
 void main(){
   vec2 p=(filmUV-.5)*vec2(aspect,1.);
   vec2 drift=p+vec2(-.28,.61)*age;
   vec2 wobble=texture2D(field,drift*.48+age*.16).xy-.5;
   vec2 q=drift+.34*wobble;
   float foamA=texture2D(foam,q*.58).x;
   float foamB=texture2D(foam,q*1.72-.15*age).x;
   float crossing=1.-smoothstep(.035,.34,abs(depth-.18*p.y+.075*wobble.x));
   float below=smoothstep(.0,.38,depth);
   float mask=clamp(foamA+.38*foamB+.36,0.,1.);
   float spray=smoothstep(.15,.44,age)*crossing;
   float fog=below*(.165+.21*dot(p,p));
   vec3 col=mix(vec3(.012,.32,.42),vec3(.65,.91,.95)*(.79+.34*mask),spray);
   col*=1.-storm*.16;
   gl_FragColor=vec4(hdr?linearLight(col):col,clamp(fog+spray*mask,.0,.98));
 }`

export function immersion(scene,water,lighting){
 const group=new T.Group()
 scene.add(group)
 const uniforms={...lighting,foam:{value:water.foam},field:{value:water.field},sky:{value:water.sky},
   localDeck:{value:new T.Matrix4()},depth:{value:0},age:{value:0},aspect:{value:1},scale:{value:1},submerged:{value:false}}
 const dome=new T.Mesh(new T.SphereGeometry(90,32,20),new T.ShaderMaterial({
   side:T.BackSide,uniforms,depthWrite:false,vertexShader:`
   varying vec3 ray;
   void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:below}))
 dome.renderOrder=-2;group.add(dome)
 const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:false,uniforms,
   vertexShader:'varying vec2 filmUV;void main(){filmUV=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:wash}))
 veil.frustumCulled=false;veil.renderOrder=10;group.add(veil)
 // Droplets leave the impact in an expanding asymmetric crown. Below it,
 // smaller bubbles rise slowly while the dense plume stays near the entry.
 const count=3600
 let seed=282743
 const seeds=Float32Array.from({length:count*6},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
 const geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 const specs=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('specs',specs)
 const plume=new T.Points(geo,new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:`
   attribute vec3 specs;
   varying vec3 info;
   uniform float scale;
   void main(){
     vec4 p=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*p;
     gl_PointSize=clamp(specs.x*scale/max(.09,-p.z),1.,180.);
     info=specs;info.y*=smoothstep(.067,.26,-p.z);
   }`,
   fragmentShader:`${radiance}
   varying vec3 info;
   uniform sampler2D foam;
   uniform bool submerged;
   void main(){
     vec2 p=gl_PointCoord*2.-1.;
     p.y*=1.+.22*info.z;
     float r=dot(p,p);
     if(r>1.)discard;
     vec3 col;
     float alpha;
     float glint=1.-smoothstep(.0,.105,dot(p+vec2(.38,.45),p+vec2(.38,.45)));
     if(submerged&&info.x<30.){
       float rim=1.-smoothstep(.02,.38,abs(r-.74));
       float light=max(0.,.4-.65*p.y-.26*p.x);
       col=vec3(.13,.51,.56)+vec3(.72,.7,.64)*(light*rim+1.52*glint+.12);
       alpha=(.06+rim*.71+glint)*smoothstep(0.,.15,1.-r);
     }else{
       float density=texture2D(foam,gl_PointCoord*.42+info.z).r;
       alpha=info.x<24.?pow(1.-r,.61):pow(1.-r,1.54)*(.13+1.64*density);
       col=mix(vec3(.65,.91,.99),vec3(1.,.97,.86),info.z)+.49*glint*step(info.x,24.);
       if(submerged)col*=vec3(.43,.81,.86);
     }
     gl_FragColor=vec4(hdr?linearLight(col):col,clamp(alpha*info.y,0.,1.));
   }`
 }))
 plume.frustumCulled=false;plume.renderOrder=6;group.add(plume)
 return (s,camera,height)=>{
   group.visible=!!s.origin
   if(!group.visible)return false
   const {age,impact,entrySpeed,wash=0}=s
   const {x,y,z}=camera.position
   const depth=floor(x)+swell(x,s.d-z,s.t)-y
   const submerged=depth>0
   dome.visible=uniforms.submerged.value=submerged
   if(submerged)poseMatrix(s,uniforms.localDeck.value).invert()
   dome.position.copy(camera.position)
   uniforms.age.value=age;uniforms.depth.value=depth
   uniforms.aspect.value=camera.aspect
   uniforms.scale.value=height*camera.projectionMatrix.elements[5]/940
   const cx=s.entryX,cz=s.d-s.entryD
   const initial=floor(cx)+swell(cx,s.entryD,s.t-age+impact)
   const wind=s.wind?-2.28:.21
   let n=0
   for(let i=0;i<count;i++){
     const j=i*6,a=seeds[j],b=seeds[j+1],c=seeds[j+2],d=seeds[j+3],e=seeds[j+4],f=seeds[j+5]
     const dir=a*6.2831853+wash*(2.45+.45*age)
     let px,py,pz,size,alpha
     if(!submerged){
       const t=age-impact+.14-.31*b
       if(t<=0)continue
       const launch=entrySpeed*(.23+.82*c)
       const r=.14+.24*e+t*(.53+entrySpeed*.53*d)
       px=cx+r*Math.cos(dir)-.64*t+wind*t*t
       pz=cz+r*Math.sin(dir)-t*(.49+1.13*d)
       py=initial+t*(launch-4.905*t)-.041
       if(py<floor(px)-.082)continue
       size=f<.81?2.2+9.4*e:59+116*e
       alpha=smooth(0,.06,t)*(1-smooth(.17,.81,t))*(f<.81?.94:.65)*(1-.61*c)
     }else{
       const t=age-impact
       const column=i<2100
       const width=column?.46+1.1*b+.21*t:3.48
       px=cx+width*Math.cos(dir)*e-(.16+.41*wash)*t+.09*Math.sin(4*t+11*c)
       pz=cz+width*Math.sin(dir)*e-.51*t
       if(!column)pz-=1.77
       py=-2.64*c+.69*t*(.32+.96*d)+.06*Math.sin(4.9*t+dir)
       if(py>floor(px)+.12)continue
       size=f<.95||!column?1.08+15*e**6:85+167*e
       alpha=(column?.66:.47)*(f<.95||!column?1:.26)*(1-.48*smooth(.51,1.64,t))
     }
     pos.setXYZ(n,px,py,pz);specs.setXYZ(n,size,alpha,e);n++
   }
   geo.setDrawRange(0,n);pos.needsUpdate=specs.needsUpdate=true
   return submerged
 }
}
