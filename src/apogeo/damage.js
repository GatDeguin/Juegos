import * as T from 'three'
import {sampleSeam,clamp,sequence} from './game.js'

// A pair of irregular arcs between terminals. Subdivide recursively at
// displaced midpoints, splicing shorter branches into each discharge.
export function discharge(parent,x,y,i){
 const spark=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:new T.Color(1.25,3.18,7.46)}))
 const buf=new T.BufferAttribute(new Float32Array(900),3)
 spark.geometry.setAttribute('position',buf)
 spark.position.set(x,y,.05)
 spark.frustumCulled=false
 parent.add(spark)
 const halo=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 p;
   void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;void main(){
   float r=length(p);
   gl_FragColor=vec4(vec3(.36,.67,1.)*(exp(-r*6.)*1.91+exp(-r*34.)*8.),1.);
  }`})
 const pad=new T.PlaneGeometry(.116,.116)
 for(const s of [-1,1]){
  const spot=new T.Mesh(pad,halo)
  spot.position.set(.048*s,.052-.026*s,.002)
  spark.add(spot)
 }
 let prev=-1,head=0
 function bolt(a,b,depth){
  if(depth===0){
   buf.setXYZ(head++,...a);buf.setXYZ(head++,...b);return
  }
  const m=a.map((v,j)=>(v+b[j])*.5+(Math.random()-.5)*.00134*2**depth)
  m[2]=Math.max(.001,m[2])
  bolt(a,m,depth-1);bolt(m,b,depth-1)
  if(depth===3&&Math.random()>.6)bolt(m,[m[0]+.012,m[1]-.021,m[2]+.008],2)
 }
 return q=>{
  const tick=Math.floor(q.elapsed*23)
  spark.visible=q.step===sequence.indexOf(i)&&tick%36<7&&q.phase==='work'&&!q.working
  if(!spark.visible||tick===prev)return
  head=0;prev=tick
  bolt([-.048,.078,0],[.048,.026,0],5)
  spark.geometry.setDrawRange(0,head);buf.needsUpdate=true
 }
}

export function plume(arc){
 const mat=new T.ShaderMaterial({uniforms:{time:{value:0}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:`
   uniform float time;
   varying vec2 st;
   varying float life;
   void main(){
    float k=float(gl_InstanceID)+1.;
    vec3 random=fract(sin(k*vec3(13.69,33.62,66.39))*4375.33);
    life=fract(time*(2.6+random.x*1.8)+random.y);
    float theta=k*2.39996;
    vec3 dir=vec3(cos(theta),sin(theta),.25+.47*random.z);
    vec3 sideways=vec3(-dir.y,dir.x,0.);
    float speed=.08+.21*random.z;
    vec3 p=dir*(speed*life+.042*position.x*(1.-life))+sideways*.004*position.y;
    st=uv*2.-1.;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec2 st;
   varying float life;
   void main(){
    float brightness=(1.-smoothstep(.12,1.,length(st)))*(1.-life);
    gl_FragColor=vec4(mix(vec3(6.,8.,13.),vec3(5.,1.3,.1),smoothstep(.12,.6,life)),brightness);
   }`})
 const sparks=new T.InstancedMesh(new T.PlaneGeometry(),mat,80)
 sparks.frustumCulled=false;arc.add(sparks)
 return t=>mat.uniforms.time.value=t
}

// Clip each Voronoi cell to all perpendicular bisectors. The darkest
// crevices are close to the impact line, where the skin has buckled.
export function fracture(parent,material){
 const seeds=[],pos=[],uv=[],weights=[]
 for(let i=0;i<27;i++){
  const t=i/26,[x,y]=sampleSeam(t)
  for(let j=-2;j<=2;j++){
   seeds.push([x+.012*Math.sin(19*i+j*11),clamp(y+j*.031+.01*Math.sin(i*7+j*23),-.17,.17),t,j])
  }
 }
 function append(x,y,z,t){
  pos.push(x,y,z);uv.push(.5+x/1.18,.5+y/.66);weights.push(t)
 }
 for(const a of seeds){
  const [x,y,t,row]=a
  if(Math.abs(row)>1)continue
  let poly=[[-.48,-.18],[.429,-.18],[.429,.18],[-.48,.18]]
  for(const b of seeds){
   if(a===b)continue
   const nx=b[0]-x,ny=b[1]-y
   const side=p=>(p[0]-x-nx*.5)*nx+(p[1]-y-ny*.5)*ny
   const next=[]
   for(let j=0;j<poly.length;j++){
    const p=poly[j],q=poly[(j+1)%poly.length],u=side(p),v=side(q)
    if(u<=0)next.push(p)
    if((u>0)!==(v>0))next.push([p[0]+(q[0]-p[0])*u/(u-v),p[1]+(q[1]-p[1])*u/(u-v)])
   }
   poly=next
   if(poly.length<3)break
  }
  const peak=(row===0?.012:.0045)*(.7+.29*Math.cos(400*x+30*y))
  const lip=p=>append(x+(p[0]-x)*.91,y+(p[1]-y)*.91,.0005+peak*.57,t)
  const edge=p=>append(p[0],p[1],.00012,t)
  for(let j=0;j<poly.length;j++){
   const p=poly[j],q=poly[(j+1)%poly.length]
   append(x,y,peak,t);lip(p);lip(q)
   lip(p);edge(p);edge(q);lip(p);edge(q);lip(q)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 const plate=new T.Mesh(geo,material)
 plate.receiveShadow=true;parent.add(plate)
 const attr=geo.attributes.position
 let last=-1
 return progress=>{
  if(progress===last)return
  last=progress
  for(let i=0;i<weights.length;i++){
   const sealed=clamp((progress-weights[i]+progress*.021)*50)
   attr.setZ(i,pos[3*i+2]*(1-sealed)-.002*sealed)
  }
  attr.needsUpdate=true;geo.computeVertexNormals()
 }
}
