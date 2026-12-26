import * as T from 'three'
import {rng} from './flight.mjs'
import {buoyancy,fracture} from './swell.mjs'

// Small bergs occupy a few windrows off the islands. One dynamic buffer for
// the whole group. Independent pieces share the waves of the planar reflector.
export function floatingIce(basin,level,ice){
 const rand=rng(1161),parts=[],vertices=[],colors=[]
 const face=(a,b,c,tint)=>{
  vertices.push(...a,...b,...c)
  colors.push(...tint,...tint,...tint)
 }
 for(const [x,s,w,l,n,angle] of [[47,4260,24,7,14,.55],[-84,4387,35,10,23,-.48],
  [18,4416,19,4,10,.16],[76,4380,12,4,7,-.91],[-17,4222,8,3,6,.26],[-57,4162,18,6,11,.14]]){
  const outline=Array.from({length:15},(_,i)=>{
   const a=i*Math.PI*2/15
   return [Math.cos(a)*w,Math.sin(a)*l]
  })
  const seeds=Array.from({length:n},()=>[(2*rand()-1)*w,(2*rand()-1)*l])
  const drift=rng(115+Math.round(s))
  for(const cell of fracture(outline,seeds)){
   if(cell.length<3)continue
   const u=cell.reduce((r,p)=>r+p[0],0)/cell.length
   const v=cell.reduce((r,p)=>r+p[1],0)/cell.length
   const small=drift()<.39
   const k=(.36+.56*rand())*(small?.39:1),c=Math.cos(angle),d=Math.sin(angle)
   const loose=(small?1.74:.59)*l
   const rootX=x+c*u-d*v+loose*(drift()-.5),rootZ=-s+d*u+c*v+loose*(drift()-.5)
   const radius=k*Math.max(...cell.map(([a,b])=>Math.hypot(a-u,b-v)))
   const height=.28+radius*(.08+rand()*.25)
   const first=vertices.length/3
   const edge=cell.map(([a,b])=>[k*(c*(a-u)-d*(b-v)),height*(.39+.62*rand()),k*(d*(a-u)+c*(b-v))])
   const top=[0,height*(.8+rand()*.91),0]
   // Weather the straight cut and chip the high side of the fracture.
   const rim=edge.flatMap((a,i)=>{
    const b=edge[(i+1)%edge.length]
    const r=.39+.19*drift()
    return [a,[r*(a[0]+b[0]),height*(.26+.78*drift()),r*(a[2]+b[2])]]
   })
   const foot=([x,,z])=>[x*1.15,-1.3,z*1.15]
   for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length],r=.64+.33*drift()
    face(top,b,a,[r*.8,r*.96,r])
    face(a,b,foot(a),[.25,.71,.87])
    face(foot(a),b,foot(b),[.14,.49,.67])
   }
   parts.push({first,end:vertices.length/3,move:buoyancy(rootX,rootZ,radius,Math.min(3.2,height*2.2))})
  }
 }
 const g=new T.BufferGeometry()
 const p=new T.Float32BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage)
 g.setAttribute('position',p)
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,vertexColors:true,uniforms:{ice:{value:ice}},
  vertexShader:`
   varying vec3 point,albedo;
   void main(){
    point=position;albedo=color;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 point,albedo;
   uniform mat4 modelMatrix;
   uniform sampler2D ice;
   void main(){
    vec3 n=normalize(cross(dFdx(point),dFdy(point)));
    vec3 detail=texture2D(ice,point.xz*.11+point.y*.12).rgb;
    float sun=max(0.,dot(n,normalize(vec3(-.8,.65,-.43))));
    float wet=smoothstep(-.15,.53,point.y+.16*detail.g);
    vec3 tint=albedo*(vec3(.18,.33,.51)+sun*vec3(1.,.57,.29))*(.68+.51*detail.b);
    tint*=.46+.54*wet;
    float farFog=smoothstep(234.,572.,length(cameraPosition-(modelMatrix*vec4(point,1.)).xyz));
    gl_FragColor=vec4(mix(tint,vec3(.16,.24,.39),farFog*.73),1.);
    #include <colorspace_fragment>
   }`
 })
 const obj=new T.Mesh(g,mat)
 obj.name='RS-Tempano';obj.frustumCulled=false;obj.position.y=level;basin.add(obj)
 const pose={}
 return time=>{
  for(const {move,first,end} of parts){
   const {x,y,z,dx,dz}=move(time,pose)
   for(let i=first;i<end;i++){
    const a=vertices[i*3],b=vertices[i*3+1],c=vertices[i*3+2]
    p.setXYZ(i,x+a-dx*b,y+b+dx*a+dz*c,z+c-dz*b)
   }
  }
  p.needsUpdate=true
 }
}
