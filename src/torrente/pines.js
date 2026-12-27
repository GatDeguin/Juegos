import * as T from 'three'
import {rng} from './course.mjs'
import {atmosphere} from './air.js'
import {sway,vegetation} from './lighting.js'

const {cos,sin,pow,PI}=Math
// Coordinates are in crown radii on X/Z and in tree heights on Y.
// Every limb has a different bearing, pitch, spread and patch of needles.
function pine(seed){
 const random=rng(5217+seed*453)
 const positions=[],uv=[],index=[]
 function vertex(x,y,z,u,v){
  positions.push(x,y,z);uv.push(u,v)
 }
 function quad(a,b,c,d){index.push(a,b,c,c,b,d)}
 const lean=(random()-.5)*.51
 const trunk=h=>lean*h*h+.029*sin(6*h)
 const foot=.155+.22*random(),shape=.52+random()*.46
 const segments=6
 for(let k=0;k<=4;k++){
  const h=k*.25,r=.065*pow(1-h,.82)+.005
  for(let j=0;j<=segments;j++){
   const a=j*2*PI/segments,i=positions.length/3
   vertex(trunk(h)+r*cos(a),h,r*sin(a),-2+j/segments,h)
   if(j&&k)quad(i-segments-2,i-segments-1,i-1,i)
  }
 }
 // Branches grow in irregular whorls. A twig rises more steeply near the tip.
 const count=14+Math.floor(6*random()),gap=random()*2*PI
 let angle=random()*PI
 function limb(h,a,reach,rise,spread,roll,patch){
  const i=positions.length/3,c=cos(a),s=sin(a)
  const flip=random()<.5,bend=reach>.59
  for(const t of bend?[0,.55,1]:[0,1]){
   const m=h+t*rise-(bend?.021:0)*sin(PI*t)*reach
   for(const hand of [-1,1]){
    const w=hand*spread*(1-.27*t+.13*sin(PI*t))
    const u=patch*2+(flip?1-hand:1+hand)*.5
    vertex(trunk(h)+t*reach*c-s*w*cos(roll),m+w*.22*sin(roll),t*reach*s+c*w*cos(roll),u,t)
   }
  }
  quad(i,i+1,i+2,i+3)
  if(bend)quad(i+2,i+3,i+4,i+5)
 }
 for(let j=0;j<count;j++){
  const level=(j+.23*random())/count
  const h=foot+(.956-foot)*level
  const gap=seed>5?.86+.19*sin(seed*2.16+level*25.9):1
  const radius=pow(1-level,shape)*(.88+.27*random())*gap
  const branches=4+Math.floor(random()*3)
  angle+=2.4+random()
  for(let k=0;k<branches;k++){
   const a=angle+2*PI*k/branches+.43*random()
   const exposed=cos(a-gap)
   if(exposed>.65&&random()<.34&&level<.79)continue
   const reach=radius*(.76+.38*random())*(1-.17*exposed)
   const rise=reach*(.129*level-.082+.081*(random()-.5))+.026
   const spread=reach*(.31+.25*random())+.046
   const roll=(random()<.5?-1:1)*(.28+.93*random())
   limb(h+(random()-.5)*.03,a,reach,rise,spread,roll,random()<.62?1:random()<.5?0:2)
  }
 }
 // The leader has a narrow fork, with no flat top or visible pole.
 for(let j=0;j<3;j++)limb(.82,j*2.09,.082,.19,.225,0,j%2)
 const g=new T.BufferGeometry()
 g.setIndex(index)
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return g
}

export function pines(U){
 const shapes=Array.from({length:12},(_,i)=>pine(i))
 const material=new T.ShaderMaterial({
  uniforms:U,side:T.DoubleSide,
  vertexShader:sway+`
   varying vec2 st;
   varying vec3 P,shade;
   void main(){
    st=uv;
    vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
    P=wind(p,position.y,instanceColor.x);
    vec2 radial=p.xz-instanceMatrix[3].xz;
    vec2 facing=radial/max(.04,length(radial));
    float sideLight=dot(facing,vec2(.766,-.643));
    shade=vec3(instanceColor.y,instanceColor.z*(.51+.61*position.y),sideLight);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
  fragmentShader:atmosphere+vegetation+`
   varying vec2 st;
   varying vec3 P,shade;
   void main(){
    vec4 tex=pineTexel(st);
    vec3 V=normalize(cameraPosition-P);
    // Thin out needles grazing the line of sight before they form dark streaks.
    vec3 n=normalize(cross(dFdx(P),dFdy(P)));
    float face=abs(dot(n,V));
    if(st.x>=0.){
     float grazing=.19+.12*st.y+.11*tex.g;
     tex.a*=smoothstep(grazing-.12,grazing+.21,face);
    }
    if(tex.a<.34)discard;
    float lit=sunAt(P,vec3(0.,1.,0.));
    vec3 tint=mix(vec3(.47,.73,.94),vec3(1.18,1.08,.64),shade.x);
    float tip=st.x<0.?.46:st.y;
    vec3 col=tex.rgb*tint*shade.y*(.65+.57*tip);
    col*=mix(vec3(.65,.77,.89),vec3(1.09+.21*shade.z),lit);
    col+=lit*pow(max(dot(-V,sunlight),0.),3.)*tex.g*tip*vec3(.4,.59,.14);
    gl_FragColor=vec4(radiance(mist(col,P,0.)),1.);
   }`
 })
 return {shapes,material}
}
