import {moonlight} from './luna.js'
import * as T from 'three'
import {path,blend,clamp,rng,valley} from './flight.mjs'

// Ridged multifractal relief in metres. Each chunk samples the same field,
// including an extra row at both ends for normals and curvature.
const {sin,cos,abs,max,floor}=Math
const random=rng(27044),field=Float32Array.from({length:256*256},()=>random())
export function noise(x,y){
 const i=floor(x),j=floor(y)
 let u=x-i,v=y-j
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 const l=i&255,r=(i+1)&255,b=(j&255)<<8,t=((j+1)&255)<<8
 return (field[b+l]*(1-u)+field[b+r]*u)*(1-v)+(field[t+l]*(1-u)+field[t+r]*u)*v
}
function rangeHeight(x,s){
 const d=abs(x),bank=x<0?-1:1
 const shift=noise(x/365,s/462)*189
 let u=(x+shift)/234,v=(s+shift*.73)/293,h=0,power=1
 for(let n=0;n<6;n++){
  const ridge=1-abs(noise(u,v)*2-1)
  h+=power*ridge*ridge
  const q=u*1.72+v*1.31+17
  v=v*1.72-u*1.31;u=q;power*=.48
 }
 // Both meshes share the same vertices beneath the river. Keep the western
 // shore low so that the lake opens towards the sun under the canopy.
 const bay=blend(s,3100,4130)
 const ridge=416+130*sin(s*.007+bank*1.9)+74*cos(s*.016+bank*.75)+shift*.52
 const crest=max(0,1-abs(d-ridge)/312)
 const inner=blend(d,57,395),outer=blend(d,359,1210)
 const regional=path(clamp(s,0,4000))
 const prom=blend(s,-250,-30)*(1-blend(s,50,630))
 const scar=blend(d,54,155)*(1-blend(d,162,452))
 const relief=(22+131*h)*crest+(45+95*h)*inner+outer*(94+217*h)+scar*(21+46*h)
 let low=1-blend(d,26+227*bay,107+339*bay+prom*(57+83*noise(x/130,s/100)))
 // Keep the foothills behind the near walls during the second plunge.
 // Otherwise they cut across both banks as two straight, untextured ramps.
 if(s>1990&&s<2750){
  const fall=blend(s,1990,2100)*(1-blend(s,2500,2750))
  const shore=abs(valley(s)[bank<0?0:1])
  low=max(low,1.36*fall*(1-blend(d,shore+17,shore+131)))
 }
 const scale=(.69+.23*cos(s*.009+bank))*(1-.38*prom)
 return regional-(203+32*prom)*low-31-36*bay+relief*scale*(1-bay*(bank<0?.89:.73))-.2*max(0,-s-160)
}

function rangeMaterial(stone){
 return new T.ShaderMaterial({
  uniforms:{moonlight,cliff:{value:stone}},side:T.DoubleSide,transparent:true,forceSinglePass:true,
  vertexShader:`
   varying vec3 world,N;
   varying float bowl;
   attribute float shelter;
   void main(){
    world=position; N=normal; bowl=shelter;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   uniform bool moonlight;
   uniform sampler2D cliff;
   varying vec3 world,N;
   varying float bowl;
   void main(){
    vec3 sight=world-cameraPosition;
    float dist=length(sight);
    if(dist>2880.)discard;
    vec3 v=sight/max(1.,dist);
    vec3 n=normalize(N);
    vec3 light=normalize(vec3(-.83,.37,-.49));
    vec3 grit=texture2D(cliff,world.xz*.00192).rgb;
    vec2 veins=vec2(.63*world.x+.47*world.z,world.y+.18*world.x-.27*world.z);
    vec3 flutes=texture2D(cliff,veins*.0084+grit.gr*.11).rgb;
    vec3 detail=texture2D(cliff,veins*vec2(.067,.018)+.044*flutes.bg).rgb;
    float flecks=flutes.b*.69+detail.r*.81;
    float shelf=smoothstep(.8,1.,n.y);
    float height=world.y+clamp(-world.z*.413,0.,1590.);
    float snow=smoothstep(.39,.73,n.y+.7*(flecks-.34)+grit.b*.48-.0014*(150.-height)-.57*bowl);
    float direct=dot(n,light);
    float sun=smoothstep(-.025,.61,direct+flecks*.17);
    float crest=smoothstep(-57.,329.,height+grit.g*94.);
    float cavity=clamp(.8+.47*bowl+.35*grit.r,.41,1.12);
    vec3 shade=vec3(.028,.051,.103)*(.42+flutes*1.48+detail*.52);
    vec3 warm=vec3(.76,.357,.18)*(.26+flutes*1.94+.56*detail);
    vec3 rock=shade+warm*sun*(.18+.89*crest);
    vec3 powder=mix(vec3(.116,.224,.385),vec3(1.41,.759,.397),sun*(.46+.54*crest));
    vec3 base=mix(rock,powder*(.75+.61*flecks+.23*shelf),snow)*cavity;
    float glow=pow(max(0.,dot(v,normalize(vec3(-.77,.08,-.67)))),7.);
    float valley=exp(-max(0.,height+170.)*.006);
    vec3 air=mix(vec3(.143,.236,.365),vec3(.99,.445,.189),glow);
    float mist=1.-exp(-dist*(.00049+valley*.00124));
    vec3 color=mix(base,air,mist*.83);
    color+=vec3(.31,.126,.035)*glow*(.36+mist);
    if(moonlight)color=mix(color*vec3(.077,.14,.27),vec3(.018,.039,.083),smoothstep(374.,2110.,dist));
    gl_FragColor=vec4(color,1.-smoothstep(1000.,2880.,dist));
    #include <colorspace_fragment>
   }`
 })
}
export function ranges(scene,stone){
 const mat=rangeMaterial(stone),slices=[]
 const pitch=s=>s< -1200||s>=6000?40:10
 function chunk(s0,dir){
  // Keep the original stations around the playable canyon. Widen only the
  // outer skyline, using sparse samples outside the flight corridor.
  const step=pitch(s0),w=105,h=600/step
  const geo=new T.PlaneGeometry(1,1,w,h),p=geo.attributes.position,n=geo.attributes.normal
  const map=new Float32Array((w+3)*(h+3)),stride=w+3
  const x=i=>dir*(3*i+.19*i*i+1.32*max(0,i-82)**2)
  const at=(i,j)=>(j+1)*stride+i+1
  for(let j=-1;j<=h+1;j++)for(let i=-1;i<=w+1;i++){
   // Both tiles sample the same neighbouring elevations at a change of LOD.
   const s=j===-1?s0-pitch(s0-1):j===h+1?s0+600+pitch(s0+600):s0+j*step
   map[at(i,j)]=rangeHeight(x(i),s)
  }
  const curvature=new Float32Array(p.count),norm=new T.Vector3()
  for(let j=0,k=0;j<=h;j++)for(let i=0;i<=w;i++,k++){
   const q=at(i,j),y=map[q],s=s0+j*step
   p.setXYZ(k,x(i),y,-s)
   const width=pitch(s-1)+pitch(s)
   norm.set((map[q-1]-map[q+1])/(x(i+1)-x(i-1)),1,(map[q+stride]-map[q-stride])/width).normalize()
   n.setXYZ(k,norm.x,norm.y,norm.z)
   curvature[k]=clamp((4*y-map[q-1]-map[q+1]-map[q-stride]-map[q+stride])*.018,-1,1)
  }
  geo.setAttribute('shelter',new T.BufferAttribute(curvature,1))
  const obj=new T.Mesh(geo,mat)
  obj.renderOrder=-9
  scene.add(obj);slices.push({s0,obj})
 }
 for(let s=-3000;s<7200;s+=600)for(const dir of [-1,1])chunk(s,dir)
 return (f,cam)=>{
  const z=cam.matrixWorld.elements[10]
  for(const {s0,obj} of slices)obj.visible=s0<f.s+(z<-.7?1330:3000)&&s0+600>f.s-(z>.7?1330:3000)
 }
}
