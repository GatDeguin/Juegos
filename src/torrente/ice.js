import * as T from 'three'
import {centre,river,rng,width,mix} from './course.mjs'
import {atmosphere} from './air.js'

// Slice a polygon at the bisector of two seeds, retaining the near half.
function clip(poly,x,y,u,v){
 const a=u-x,b=v-y,c=(a*(x+u)+b*(y+v))*.5
 const result=[]
 let prev=poly.at(-1),d=a*prev[0]+b*prev[1]-c
 for(const point of poly){
  const e=a*point[0]+b*point[1]-c
  if((d>0)!==(e>0)){
   const t=d/(d-e)
   result.push([mix(prev[0],point[0],t),mix(prev[1],point[1],t)])
  }
  if(e<=0)result.push(point)
  prev=point;d=e
 }
 return result
}

function fracture(){
 // Unwrap the vault into (river distance, arc length) before fracturing.
 const sites=[],random=rng(644)
 for(let i=0;i<710;i++)sites.push([1341+random()*147,random()*26-13,random()])
 return sites.map(([x,y,seed])=>{
  let poly=[[1341,-13],[1488,-13],[1488,13],[1341,13]]
  for(const [u,v] of sites){
   if(Math.abs(x-u)>11||Math.abs(y-v)>11)continue
   if(u!==x||v!==y)poly=clip(poly,x,y,u,v)
  }
  return {x,y,seed,poly}
 })
}

export function glacier(U){
 const cells=fracture()
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:U,
  vertexShader:`
   attribute vec3 facets;
   varying vec3 P,F,N;
   void main(){
    F=facets;N=normal;P=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:atmosphere+`
   uniform sampler2D grain,rock;
   varying vec3 P,F,N;
   void main(){
    vec3 V=normalize(cameraPosition-P);
    vec2 q=vec2(P.z+.29*P.x,P.y-.7*P.x);
    vec4 detail=texture2D(grain,q*.29);
    vec3 n=normalize(N);
    if(dot(V,n)<0.)n=-n;
    n=normalize(n+.18*(detail.gba-.5));
    float fres=pow(1.-max(0.,dot(n,V)),3.);
    // Ridged fractal veins carry diffuse blue light beneath the surface.
    vec2 st=q*.058+.06*detail.r;
    float vein=0.,amp=.53;
    for(int i=0;i<4;i++){
     float d=abs(texture2D(grain,st).r-.5);
     vein+=amp*pow(max(0.,1.-d*4.),9.);
     st=mat2(1.67,1.24,-1.24,1.67)*st;
     amp*=.58;
    }
    float grit=texture2D(rock,q*.16).r;
    float shaft=smoothstep(.22,.88,texture2D(grain,q*.031).r);
    float rim=pow(1.-clamp(F.x,0.,1.),15.);
    float thickness=F.z+.33*detail.r+.34*grit;
    vec3 sss=exp(-vec3(2.83,.98,.63)*thickness);
    vec3 blue=mix(vec3(.027,.074,.138),vec3(.112,.41,.51),F.y);
    blue+=sss*(.13+.54*vein+.12*rim)+vec3(.18,.33,.36)*fres;
    blue*=(.36+shaft*.89)*(.61+grit*.65);
    float dist=distance(P,cameraPosition);
    vec3 lightThrough=vec3(.1,.77,1.28)*shaft*shaft*pow(vein+rim*.26,3.);
    vec3 c=mix(blue,vec3(.069,.225,.295),1.-exp(-.017*dist));
    gl_FragColor=vec4(radiance(c)+lightThrough*exp(-.062*dist),1.);
   }`
 })
 return (group,from,to)=>{
  if(from>=1488||to<=1341)return
  const pos=[],facets=[]
  function tri(a,b,c){
   for(const [x,y,z,i,j,k] of [a,b,c]){
    pos.push(x,y,z);facets.push(i,j,k)
   }
  }
  for(const {x,y,seed,poly} of cells){
   if(x<from||x>=to)continue
   // Project onto the irregular cave roof. Each block has independent
   // inward displacement, bevels and a dark extruded exterior in the seam.
   const bulge=.41*Math.sin(x*.48+y*.67)+.52*Math.cos(x*.19-y*.7)
   function point([u,v],scale,h,edge,thickness){
    const s=mix(x,u,scale),a=mix(y,v,scale)/7.46
    const relief=bulge+seed*.81+h+.26*Math.sin(s*1.92+a*6.12)
    const w=width(s)-.63-relief*.67
    const roof=7.97+1.34*Math.sin(.14*s)+.43*Math.cos(.32*s)-relief
    return [centre(s)+Math.sin(a)*w,river(s)+Math.cos(a)*roof-.66,-s,edge,seed,thickness]
   }
   const peak=point([x,y],0,.22+.57*seed,1,1.13)
   const face=poly.map(p=>point(p,.965,0,0,.49))
   const base=poly.map(p=>point(p,.999,-1.28,.63,2.38))
   for(let i=0;i<poly.length;i++){
    const j=(i+1)%poly.length
    tri(face[i],face[j],peak)
    tri(base[i],base[j],face[i]);tri(face[i],base[j],face[j])
   }
  }
  if(!pos.length)return
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('facets',new T.Float32BufferAttribute(facets,3))
  geo.computeVertexNormals()
  group.add(new T.Mesh(geo,material))
 }
}
