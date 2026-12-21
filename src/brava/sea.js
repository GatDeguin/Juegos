import * as T from 'three'
import {swell,lipPoint,boardMotion,wakeAt} from './break.mjs'
import skyUrl from './horizonte.webp'
import foamUrl from './espuma.webp'
import {shape,section,floor,toe,contact,smooth} from './surf.mjs'

const skyFn=`
uniform sampler2D sky;
vec3 skyline(vec3 d){
 float az=atan(d.x,-d.z);
 vec2 uv=vec2(.538+.61*az,.121+1.525*asin(clamp(d.y,-.999,.999)));
 // Turn the far edges of the matte back into cloud detail on a wide lens.
 float over=max(.0,uv.x-1.);
 uv.x-=over*1.58;
 uv.y+=over*(.065+.12*sin(az*4.));
 return texture2D(sky,clamp(uv,.002,.998)).rgb;
}`
const vertexShader=`
varying vec3 wp;
varying vec2 u;
varying float fold;
varying vec3 faceNormal;
varying vec4 trail;
attribute float curvature;
uniform vec4 history[50];
void main(){
 faceNormal=normal;
 trail=history[clamp(int(round((6.-position.z)/.124)),0,49)];
 wp=position;u=uv;fold=curvature;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const fragmentShader=skyFn+`
varying vec3 wp;
varying vec2 u;
varying float fold;
varying vec3 faceNormal;
varying vec4 trail;
uniform sampler2D foam;
uniform sampler2D field;
uniform float time;
uniform vec4 board;
uniform vec4 trace;
uniform vec2 rail;
float sat(float f){return clamp(f,0.,1.);}
void main(){
 vec3 eye=normalize(cameraPosition-wp);
 float dist=length(cameraPosition-wp);
 float rise=smoothstep(.82,4.1,u.y);
 float arch=fold*(1.-smoothstep(.5,5.,-wp.z));
 float lip=smoothstep(4.93,6.14,u.y);
 float outside=1.-smoothstep(-12.,-.45,u.y);

 // Drift up the face, then accelerate along the pitching lip.
 float flow=time*1.17;
 vec2 st=vec2(u.x*.137+time*.017,u.y*.138-time*.15);
 vec3 a=texture2D(field,st*.64).rgb-.5;
 vec3 b=texture2D(field,st*vec2(2.32,.91)+a.rg*.083+vec2(.031,-.046)*time).rgb-.5;
 vec2 warp=(a.xy*.6+b.yz*.4);
 vec2 ribbon=vec2(u.x*.50+.12*warp.x+.04*time,(u.y-flow)*.19+.12*warp.y);
 vec3 fine=texture2D(field,ribbon*vec2(1.75,1.03)).rgb-.5;
 vec3 micro=texture2D(field,ribbon*3.65+fine.xy*.09+vec2(.0,.45)*time).rgb-.5;
 vec3 noise=a*.45+b*.6+fine*.4+micro*.18;
 // Use a continuous surface normal. The small ripples stretch out on the steep face.
 vec3 N=normalize(faceNormal);
 if(dot(N,eye)<0.)N=-N;
 vec3 tangent=normalize(cross(vec3(.001,.0,1.),N));
 float chop=.39+.065*outside+.29*lip;
 vec2 d=vec2(u.x*.82+.022*time,u.y*1.22-.20*time);
 vec3 rill=texture2D(field,d+warp*.052).rgb-.5;
 vec3 swelllets=texture2D(field,d*vec2(2.37,1.66)+noise.xy*.05).rgb-.5;
 vec3 ripple=tangent*(noise.y*.7+fine.z*.16)+vec3(.0,.0,noise.x);
 ripple+=mix(rill*.51+swelllets*.28,vec3(0.,0.,fine.b*.46),rise);
 N=normalize(N+chop*ripple+micro*.067);
 vec3 reflected=reflect(-eye,N);
 vec3 sunDir=normalize(vec3(-.28,.022,-1.));
 float sun=sat(dot(reflected,sunDir));
 float scatter=pow(sat(dot(-eye,sunDir)),8.);
 float spec=pow(sun,1550.)*2.35+pow(sun,182.)*.46+pow(sun,16.)*.078;
 vec3 env=skyline(reflected);
 float fres=.026+.974*pow(1.-sat(dot(N,eye)),4.);
 float sunlight=(1.-.78*arch);
 float shaft=texture2D(field,vec2(u.x*.19+.09*u.y-.044*time,u.y*.022+.023*warp.x)).g;
 float thickness=smoothstep(.52,3.55,wp.y+noise.b*.42);
 float beam=sat(.28+shaft*.95+a.y*.6);
 float glass=sat(.04+.16*rise+.73*thickness+.18*noise.x)*(.32+.68*sunlight);
 vec3 depth=mix(vec3(.008,.083,.137),vec3(.009,.245,.28),sat(.41+noise.y*.51+.48*rise));
 depth*=1.-.34*arch;
 vec3 marine=mix(vec3(.002,.40,.427),vec3(.09,.93,.78),sat(glass*beam*1.34));
 vec3 water=mix(depth,marine,sat(glass*1.2+.37*rise*beam));
 water+=vec3(.38,.62,.38)*pow(glass,2.)*beam;
 water+=vec3(.014,.12,.154)*rise*(.7+noise.b)*shaft;
 water+=vec3(.035,.20,.18)*scatter*thickness;
 vec3 under=mix(vec3(.012,.17,.19),vec3(.11,.49,.49),sat(noise.x+.54));
 env=mix(under,env,smoothstep(-.17,.01,reflected.y));
 env=mix(env,under,arch*.54);
 water=mix(water,env,(.115+fres*.74)*(.99-.29*arch));
 water+=vec3(1.,.74,.38)*spec*sunlight;
 // Two differently sized advected foam fields break into islands and fine veins.
 float lace=texture2D(foam,ribbon*vec2(.72,1.32)+a.rg*.043).r;
 float lace2=texture2D(foam,vec2(.66*u.x+.025*time,u.y*.77-time*.93)+noise.xz*.083).r;
 float lather=.58*lace+.42*lace2;
 float rim=smoothstep(4.88,5.92,u.y+.48*b.x+.25*fine.g);
 float laceBand=smoothstep(.54,.81,lather+.24*noise.g);
 float fiber=texture2D(foam,ribbon*vec2(2.08,1.69)+warp*.072).r;
 float bubble=texture2D(foam,d*1.17+vec2(.013*time,.018*time)+rill.xy*.041).r;
 float pattern=smoothstep(.39,.77,.43*fiber+.46*lace2+.23*lace+.18*noise.y);
 float froth=(.09+.26*rise)*laceBand+.051*lace2+(.19+.28*rise)*pattern;
 froth+=.27*smoothstep(.49,.86,bubble+.32*rill.z)*smoothstep(.28,.74,a.y+.43);
 water+=vec3(.11,.23,.20)*max(.0,noise.g)*rise;
 water+=vec3(.38,.71,.68)*pow(sat(.56+noise.x*.8+fine.g*.32),6.)*rise*.5;
 // Narrow, broken reflections from the bright opening on the moving wall.
 float arcLight=pow(sat(dot(reflected,normalize(vec3(-.28,.38,-1.)))),36.);
 water+=vec3(.58,.78,.75)*arcLight*rise*(.18+fres)*(.4+fiber);
 froth+=smoothstep(.30,.93,rim+.58*lather-.1+.3*a.x)*(.75+.25*fiber);
 // Lenguas finas de espuma en la cresta, sin dientes de recorte en la lejanía.
 float sprayBand=smoothstep(5.27,6.14,u.y+.18*micro.z+.26*noise.g);
 froth+=sprayBand*(.28+.44*lace2+.22*bubble);
 if(u.y>6.03&&dist<12.&&u.y+.11*micro.x+.09*noise.z+.13*lace2>6.286)discard;
 // Dropping lip feeds a strip of aerated white water at the foot of the barrel.
 float impact=fold*(1.-rise)*smoothstep(.85,2.25,-wp.x+.79*noise.b);
 froth+=impact*(.31+1.3*lather+.5*fine.g);
 // Waterline, rail shadows and the diverging V behind the tail.
 float tail=smoothstep(-.33,1.05,wp.z)*(1.-smoothstep(2.,6.,wp.z));
 float yaw=mix(sin(rail.x),-board.y*.138,smoothstep(.4,1.4,wp.z));
 float delta=wp.x-board.x-wp.z*yaw;
 float offset=mix(delta,wp.x-trail.x,smoothstep(.4,1.5,wp.z));
 float span=.22+max(.0,wp.z)*(.26+.054*abs(trail.y)+.19*trail.w);
 float edgeDistance=abs(abs(offset)-span+noise.g*.16);
 float wake=(1.-smoothstep(.016,.21+.07*max(.0,wp.z),edgeDistance));
 wake+=.47*(1.-smoothstep(.05,span+.02,abs(offset)));
 wake*=tail*(1.-rise)*trail.z*(1.-.32*sign(offset)*trail.y);
 float shadow=(1.-smoothstep(.09,.55,abs(delta)))*(1.-smoothstep(.48,1.36,abs(wp.z)))*(1.-rise);
 float railFoam=(1.-smoothstep(.03,.20,abs(abs(delta)-.246+noise.g*.08)))
   *smoothstep(-.92,-.1,wp.z)*(1.-smoothstep(.53,1.65,wp.z))*board.z;
 froth+=railFoam*(.18+.66*bubble+.42*abs(rail.y));
 froth+=wake*(.52+lace+.62*b.x+.33*trail.w);
 float age=wp.z-trace.z;
 float off=abs(wp.y-trace.y-.055*age+noise.x*.066);
 float trail=trace.w*smoothstep(-.01,.055,age)*(1.-smoothstep(.12,1.17,age));
 trail*=1.-smoothstep(.006,.022+.075*max(0.,age),off);
 froth+=trail*(.39+lace*.8)*(1.-smoothstep(.15,.46,abs(wp.x-trace.x)));
 // Diffuse red light from the deck breaks across the adjacent ripples.
 float resin=1.-smoothstep(.05,.33,abs(abs(delta+noise.b*.14)-.237));
 water+=vec3(.27,.044,.014)*resin*shadow*board.z;
 water*=1.-shadow*.63*board.z;
 vec3 white=mix(vec3(.47,.75,.81),vec3(1.,.984,.886),sat(.09+.72*lather+.68*noise.y+.15*lip+.2*scatter+.28*bubble));
 water=mix(water,white,sat(froth));
 float glow=pow(sat(dot(-eye,sunDir)),35.)*arch;
 water+=vec3(.32,.21,.086)*glow*(.54+lip*.56);
 float haze=smoothstep(4.,50.,dist);
 water=mix(water,vec3(.53,.60,.66),haze*.49);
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
 foam.wrapS=foam.wrapT=T.RepeatWrapping;foam.anisotropy=2
 const uniforms={sky:{value:sky},foam:{value:foam},field:{value:makeField()},time:{value:0},trace:{value:new T.Vector4()},board:{value:new T.Vector4()},rail:{value:new T.Vector2()}}
 uniforms.history={value:Array.from({length:50},()=>new T.Vector4())}
 const dome=new T.Mesh(new T.SphereGeometry(260,36,20),new T.ShaderMaterial({
   uniforms,side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:skyFn+`varying vec3 ray;
   uniform sampler2D field;
   uniform float time;
   void main(){
     vec3 dir=normalize(ray);
     vec3 color=skyline(dir);
     if(dir.y<0.){
       float depth=-dir.y;
       vec2 p=dir.xz*(cameraPosition.y+.52)/max(depth,.007);
       float rip=texture2D(field,p*vec2(.12,.34)-time*.082).x;
       float wind=texture2D(field,p*.027+time*.014).g;
       vec3 farWater=mix(vec3(.025,.16,.22),vec3(.23,.47,.50),.45*rip+.34*wind);
       farWater+=vec3(.48,.30,.18)*smoothstep(.58,.88,.72*rip+.28*wind);
       color=mix(color,farWater,smoothstep(.009,.07,depth));
     }
     gl_FragColor=vec4(color,1.);
   }`
 }))
 dome.renderOrder=-2;scene.add(dome)
 const geo=new T.BufferGeometry(),nx=202,nz=167,len=nx*nz
 const pos=new T.BufferAttribute(new Float32Array(len*3),3),uv=new T.BufferAttribute(new Float32Array(len*2),2),curve=new T.BufferAttribute(new Float32Array(len),1)
 geo.setAttribute('position',pos);geo.setAttribute('uv',uv);geo.setAttribute('curvature',curve)
 const normal=new T.BufferAttribute(new Float32Array(len*3),3)
 geo.setAttribute('normal',normal)
 for(const attr of [normal,pos,uv,curve])attr.setUsage(T.DynamicDrawUsage)
 const ix=[]
 for(let k=0;k<nz-1;k++)for(let i=0;i<nx-1;i++){
   if(i===155)continue // Keep the returning face separate from the open sea behind it.
   const j=k*nx+i;ix.push(j,j+1,j+nx,j+nx,j+1,j+nx+1)
 }
 geo.setIndex(ix)
 const sea=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide}))
 sea.frustumCulled=false;scene.add(sea)
 function draw(s){
   uniforms.time.value=s.t;uniforms.board.value.set(s.x,s.heading,Math.max(0,1-s.air*4),s.splash)
   uniforms.rail.value.set(boardMotion(s).yaw,s.lean)
   const hand=contact(s)
   uniforms.trace.value.set(hand.x,hand.y,hand.z,+s.touch)
   const t=s.t
   for(let k=0;k<nz;k++){
     const z=6-.124*k-.000454*Math.max(k-105,0)**3
     if(k<50)uniforms.history.value[k].fromArray(wakeAt(s,Math.max(0,z)))
     const travel=s.d-z
     // La ondulación de la cresta se filtra antes de la malla lejana.
     const w=shape(t,z)
     const far=smooth(-6,-23,z)
     w.rise+=(1+.083*Math.sin(.41*t+.37*z)-w.rise)*far
     w.base+=(1.23-w.base)*far
     // Filter wavelets when the distance between rows exceeds the wavelength.
     const detail=1-smooth(.18,.64,.124+.001362*Math.max(0,k-105)**2)
     const lip=lipPoint(w,travel,t,detail),[cx,cy]=section(w,2)
     for(let i=0;i<nx;i++){
       const j=k*nx+i,u=(i-75)/40
       if(i>155){
         // The far ocean continues past the ramp without a seam at the end of the kicker.
         const q=i-156,x=toe+.13*q+.00119*q**3
         pos.setXYZ(j,x,swell(x,travel,t)-.09,z)
         uv.setXY(j,travel,toe-x);curve.setX(j,0);continue
       }
       let x,y,v
       if(u<=0){
         x=toe+u*3.9-.00058*Math.max(0,54-i)**3;y=floor(x);v=x
       }else{
         ;[x,y]=section(w,Math.min(u,2));v=toe+u*2.53
       }
       const rough=Math.min(1,Math.max(0,(Math.abs(z-hand.z)-.13)*3+Math.max(0,Math.abs(u-1)-.32)*8))
       const swellSize=1+Math.min(3.65,Math.max(0,-x-1.6)*.41+Math.abs(z)*.088)
       const sheet=Math.max(0,Math.min(1,(u-1.52)*2.08))
       if(u<=2){
         const lift=swell(x,travel,t)*swellSize
         y+=rough*detail*(1-.71*sheet)*(lift*(1-Math.min(1,Math.max(0,u))*.87)
           +(.011+.012*Math.min(1,Math.abs(z)*.25))*Math.sin(travel*3.28-v*4.6+t*2.12)+.009*Math.sin(5.6*travel+v*6.21-t*3.3)+sheet*.038*Math.sin(travel*3.45+v*3.8+t))
         x+=rough*detail*Math.max(u,0)*(.014+.012*sheet)*Math.sin(travel*1.52+t*1.9+v)
         if(u>1.82){
           const k=smooth(1.82,2,u)
           x+=k*(lip[0]-cx);y+=k*(lip[1]-cy)
         }
       }
       pos.setXYZ(j,x,y,z);uv.setXY(j,travel,v);curve.setX(j,w.curl)
     }
   }
   // One centred difference per vertex instead of accumulating two triangles at every edge.
   const points=pos.array,stride=nx*3
   for(let row=0;row<nz;row++){
     const offset=row*stride
     for(let i=0;i<nx;i++){
       const id=offset+i*3
       const l=i&&i!==156?id-3:id,r=i===nx-1||i===155?id:id+3
       const above=row?id-stride:id,below=row===nz-1?id:id+stride
       const tx=points[r]-points[l],ty=points[r+1]-points[l+1]
       const dx=points[below]-points[above],dy=points[below+1]-points[above+1],dz=points[below+2]-points[above+2]
       const x=ty*dz,y=-tx*dz,z=tx*dy-ty*dx
       const inv=1/Math.sqrt(x*x+y*y+z*z+1e-14)
       normal.setXYZ(id/3,x*inv,y*inv,z*inv)
     }
   }
   normal.needsUpdate=true
   pos.needsUpdate=uv.needsUpdate=curve.needsUpdate=true
 }
 draw.foam=foam
 return draw
}
