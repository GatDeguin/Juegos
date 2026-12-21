import * as T from 'three'
import skyUrl from './horizonte.webp'
import foamUrl from './espuma.webp'
import {shape,section,floor,toe,contact} from './surf.mjs'

const skyFn=`
uniform sampler2D sky;
vec3 skyline(vec3 d){
 float az=atan(d.x,-d.z);
 vec2 uv=vec2(.538+.61*az,.121+1.525*asin(clamp(d.y,-.999,.999)));
 return texture2D(sky,clamp(uv,.002,.998)).rgb;
}`
const vertexShader=`
varying vec3 wp;
varying vec2 u;
varying float fold;
attribute float curvature;
void main(){
 wp=position;u=uv;fold=curvature;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const fragmentShader=skyFn+`
varying vec3 wp;
varying vec2 u;
varying float fold;
uniform sampler2D foam;
uniform sampler2D field;
uniform float time;


uniform vec2 board;
uniform vec4 trace;
float sat(float f){return clamp(f,0.,1.);}
void main(){
 vec3 eye=normalize(cameraPosition-wp);
 float dist=length(cameraPosition-wp);
 vec3 N=normalize(cross(dFdx(wp),dFdy(wp)));
 if(dot(N,eye)<0.) N=-N;
 if(u.y>5.84 && u.y+texture2D(field,u*vec2(1.82,4.35)).r*.47>6.46)discard;
 float rise=smoothstep(1.1,4.6,u.y);
 float lip=smoothstep(5.0,6.15,u.y);
 float outside=1.-smoothstep(-9.,-1.,u.y);
 vec2 st=vec2(u.x*.29,(u.y-time*.95)*.17);
 vec3 a=texture2D(field,st*.28).rgb-.5;
 vec3 b=texture2D(field,st+a.rg*.085+time*.023).rgb-.5;
 vec3 e=texture2D(field,st*3.6+b.rg*.23).rgb-.5;
 vec3 noise=(a*.76+b*.66+e*.34);
 N=normalize(N+noise*(.22+lip*.55+outside*.23));
 vec3 reflected=reflect(-eye,N);
 vec3 sunDir=normalize(vec3(-.28,.022,-1.));
 float sun=sat(dot(reflected,sunDir));
 float spec=pow(sun,620.)*1.68+pow(sun,54.)*.21;
 vec3 env=skyline(reflected);
 float fres=pow(1.-sat(dot(N,eye)),3.);
 vec3 dark=vec3(.008,.139,.183);
 vec3 jade=vec3(.025,.66,.59);
 float caustic=texture2D(foam,st*vec2(.25,.7)+noise.xy*.05).r;
 float inside=fold*(1.-smoothstep(.3,4.3,-wp.z));
 float transmission=sat((.05+rise*.85+noise.g*.51+caustic*.28)*(1.-.57*inside));
 vec3 water=mix(dark,jade,transmission);
 water+=vec3(.10,.24,.21)*smoothstep(.5,1.,transmission);
 water=mix(water,vec3(.045,.17,.23),outside*.83);
 water=mix(water,env,(.09+.49*fres)*(1.-.72*inside));
 water+=vec3(1.,.72,.40)*spec*(1.-.73*inside);
 float lace=texture2D(foam,st*vec2(.72,1.1)+a.rg*.071).r;
 float lace2=texture2D(foam,st*vec2(1.2,2.8)+noise.xz*.10).r;
 float rampLip=smoothstep(5.10,6.08,u.y+b.x*.73);
 float tail=smoothstep(.13,1.,wp.z)*(1.-smoothstep(2.,6.,wp.z));
 float delta=wp.x-board.x+wp.z*board.y*.14;
 float wake=tail*(1.-smoothstep(.1,.28+wp.z*.27,abs(delta)))*(1.-rise);
 float shadow=(1.-smoothstep(.03,.67,abs(delta)))*(1.-smoothstep(.4,1.3,abs(wp.z)))*(1.-rise);
 float froth=sat((lace*.76+lace2*.44)*(.18+rise*.32+.25*a.x)+rampLip*(.68+lace2)+wake*(.42+lace+.3*b.x));
 // A thin foamy scratch fanning out behind the plane of the fingertips.
 float age=wp.z-trace.z;
 float off=abs(wp.y-trace.y-.04*age+noise.x*.065);
 float trail=trace.w*smoothstep(-.015,.055,age)*(1.-smoothstep(.05,1.32,age));
 trail*=1.-smoothstep(.008,.022+.074*max(0.,age),off);
 froth=sat(froth+trail*(.33+lace*.58)*(1.-smoothstep(.18,.5,abs(wp.x-trace.x))));
 water*=1.-shadow*.49;
 vec3 white=mix(vec3(.72,.88,.92),vec3(1.,.92,.79),sat(.5+a.x+lip*.4));
 water=mix(water,white,froth);
 float mist=smoothstep(8.,90.,dist);
 water=mix(water,vec3(.48,.60,.63),mist*.52);
 gl_FragColor=vec4(water,1.);
}`
function makeField(){
  const side=256,bytes=new Uint8Array(side*side*4)
  let seed=833
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let k=0;k<3;k++){
    const map=new Float32Array(side*side)
    for(let size=4;size<=256;size*=2){
      const grid=Float32Array.from({length:size*size},()=>next()-.5)
      const sample=(x,y)=>grid[(x%size)+(y%size)*size]
      for(let j=0;j<side;j++)for(let i=0;i<side;i++){
        let x=i*size/side,y=j*size/side
        let u=x%1,v=y%1;x|=0;y|=0
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        map[j*side+i]+=((1-v)*(sample(x,y)*(1-u)+sample(x+1,y)*u)+v*(sample(x,y+1)*(1-u)+sample(x+1,y+1)*u))*.31
      }
    }
    for(let i=0;i<map.length;i++)bytes[i*4+k]=Math.max(0,Math.min(255,128+map[i]*222))
  }
  const tex=new T.DataTexture(bytes,side,side)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
  return tex
}
export function ocean(scene){
 const loader=new T.TextureLoader(),sky=loader.load(skyUrl),foam=loader.load(foamUrl)
 foam.wrapS=foam.wrapT=T.RepeatWrapping;foam.anisotropy=4
 const uniforms={sky:{value:sky},foam:{value:foam},field:{value:makeField()},time:{value:0},trace:{value:new T.Vector4()},board:{value:new T.Vector2()}}
 const dome=new T.Mesh(new T.SphereGeometry(260,36,20),new T.ShaderMaterial({
   uniforms,side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:skyFn+'varying vec3 ray;void main(){gl_FragColor=vec4(skyline(normalize(ray)),1.);}'
 }))
 dome.renderOrder=-2;scene.add(dome)
 const geo=new T.BufferGeometry(),nx=202,nz=167,len=nx*nz
 const pos=new T.BufferAttribute(new Float32Array(len*3),3),uv=new T.BufferAttribute(new Float32Array(len*2),2),curve=new T.BufferAttribute(new Float32Array(len),1)
 geo.setAttribute('position',pos);geo.setAttribute('uv',uv);geo.setAttribute('curvature',curve)
 const ix=[]
 for(let k=0;k<nz-1;k++)for(let i=0;i<nx-1;i++){
   const j=k*nx+i;ix.push(j,j+1,j+nx,j+nx,j+1,j+nx+1)
 }
 geo.setIndex(ix)
 const sea=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide}))
 sea.frustumCulled=false;scene.add(sea)
 return s=>{
   uniforms.time.value=s.t;uniforms.board.value.set(s.x,s.dx)
   const hand=contact(s)
   uniforms.trace.value.set(hand.x,hand.y,hand.z,+s.touch)
   const t=s.t
   for(let k=0;k<nz;k++){
     const z=6-.124*k-.000189*Math.max(k-85,0)**3
     const w=shape(t,z),travel=s.d-z
     for(let i=0;i<nx;i++){
       const j=k*nx+i,u=(i-75)/40
       let x,y,v
       if(u<=0){
         x=toe+u*3.9-.00058*Math.max(0,54-i)**3;y=floor(x);v=x
       }else{
         ;[x,y]=section(w,Math.min(u,2));v=toe+u*2.53
         if(u>2){
           const f=(i-155)*Math.min(1,w.kick*4)
           x+=.118*f+.00118*f**3
           y*=Math.exp(-.13*f)
           v=6.16-.38*f-.00118*f**3
         }
       }
       if(u>2&&w.kick===0){
         pos.copyAt(j,pos,k*nx+155);uv.copyAt(j,uv,k*nx+155);curve.setX(j,w.curl);continue
       }
       const sw=Math.min(1,Math.abs(z)*.24+Math.max(0,-x-2)*.5)
       const amp=.012+.073*sw+Math.max(0,Math.min(u,4-u)-1.38)*.13
       const rough=Math.min(1,Math.max(0,(Math.abs(z-hand.z)-.13)*3+Math.max(0,Math.abs(u-1)-.32)*8))
       y+=rough*(amp*(Math.sin(.86*travel+v*3.27+t*1.4)*.7+.28*Math.sin(2.3*travel-v*4+t))+.009*Math.cos(5*travel+v*10))
       x+=rough*Math.max(u,0)*.021*Math.sin(travel*1.19+t+v)
       if(u>1.75&&u<=2){const r=(u-1.75)*4;x+=r*.12*Math.cos(travel*4.75+v*2);y+=r*.11*Math.sin(travel*6.34+v)}
       pos.setXYZ(j,x,y,z);uv.setXY(j,travel,v);curve.setX(j,w.curl)
     }
   }
   pos.needsUpdate=uv.needsUpdate=curve.needsUpdate=true
 }
}
