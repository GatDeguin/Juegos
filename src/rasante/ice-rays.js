import * as T from 'three'

// A stackless BVH over the independently moving ice plates. The topology
// and face colours are fixed. Refit the boxes from the same displaced
// vertices that Three renders, only when the lake and ray tracing are on.
export function iceTree(parts,position,colors){
 const nodes=[]
 function build(items){
  const node={offset:nodes.length*8}
  nodes.push(node)
  if(items.length===1)node.part=items[0]
  else{
   let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
   for(const {rootX:x,rootZ:z} of items){
    x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)
   }
   items.sort(x1-x0>z1-z0?(a,b)=>a.rootX-b.rootX:(a,b)=>a.rootZ-b.rootZ)
   const mid=items.length>>1
   node.left=build(items.slice(0,mid))
   node.right=build(items.slice(mid))
  }
  node.escape=nodes.length*2
  return node.offset
 }
 build([...parts])
 // Two RGBA texels per node, three per triangle. A negative escape is a
 // leaf's vertex count. All addresses are in texels, never byte offsets.
 const first=2*nodes.length,height=Math.ceil((first+position.count)/256)
 const data=new Float32Array(256*height*4)
 const texture=new T.DataTexture(data,256,height,T.RGBAFormat,T.FloatType)
 texture.needsUpdate=true
 for(const {offset:k,part,escape} of nodes){
  data[k+3]=part?part.first-part.end:escape
  if(!part)continue
  data[k+7]=first+part.first
  for(let i=part.first;i<part.end;i+=3){
   const base=4*(first+i)
   for(let c=0;c<3;c++)data[base+4*c+3]=colors[i*3+c]
  }
 }
 function refit(){
  const p=position.array
  for(let j=nodes.length-1;j>=0;j--){
   const {offset:k,part,left,right}=nodes[j]
   if(!part){
    for(let a=0;a<3;a++){
     data[k+a]=Math.min(data[left+a],data[right+a])
     data[k+a+4]=Math.max(data[left+a+4],data[right+a+4])
    }
    continue
   }
   for(let a=0;a<3;a++){
    let lo=Infinity,hi=-Infinity
    for(let i=part.first;i<part.end;i+=3){
     const u=i*3+a,v=(first+i)*4+a
     const x=p[u],y=p[u+3],z=p[u+6]
     data[v]=x;data[v+4]=y-x;data[v+8]=z-x
     lo=Math.min(lo,x,y,z);hi=Math.max(hi,x,y,z)
    }
    data[k+a]=lo-.001;data[k+a+4]=hi+.001
   }
  }
  texture.needsUpdate=true
 }
 return {texture,refit,first}
}

// The reflected ray and the primary camera see the same facet colours.
export const iceLighting=`
 vec3 iceLight(vec3 normal,vec3 albedo,float height,vec3 detail){
  float sun=max(0.,dot(normal,normalize(vec3(-.8,.65,-.43))));
  float wet=smoothstep(-.15,.53,height+.16*detail.g);
  vec3 tint=albedo*(vec3(.18,.33,.51)+sun*vec3(1.,.57,.29))*(.68+.51*detail.b);
  return tint*(.46+.54*wet);
 }
`

export const iceRays=iceLighting+`
 uniform highp sampler2D iceBVH;
 uniform int iceEnd;
 vec4 entry(int addr){return texelFetch(iceBVH,ivec2(addr&255,addr>>8),0);}
 // Return distance and nearest triangle address. A shadow ray can stop
 // inside the fully occluded range. Beyond it the penumbra needs distance.
 float traceIce(vec3 o,vec3 dir,float limit,bool shadow,out int triangle){
  triangle=-1;
  vec3 invDir=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir))/max(abs(dir),vec3(.000001));
  int k=0;
  while(k<iceEnd){
   vec4 lo=entry(k),hi=entry(k+1);
   vec3 u=(lo.xyz-o)*invDir,v=(hi.xyz-o)*invDir;
   vec3 a=min(u,v),b=max(u,v);
   float nearD=max(.012,max(a.x,max(a.y,a.z)));
   float farD=min(limit,min(b.x,min(b.y,b.z)));
   bool leaf=lo.w<0.;
   k=nearD<=farD||leaf?k+2:int(lo.w);
   if(nearD>farD||!leaf)continue;
   int stop=int(hi.w-lo.w);
   for(int i=int(hi.w);i<stop;i+=3){
    // Double-sided Möller–Trumbore, with barycentric rejection before t.
    vec3 e1=entry(i+1).xyz,e2=entry(i+2).xyz;
    vec3 h=cross(dir,e2);
    float det=dot(e1,h);
    if(abs(det)<.000001)continue;
    vec3 s=o-entry(i).xyz;
    float x=dot(s,h)/det;
    if(x<0.||x>1.)continue;
    vec3 q=cross(s,e1);
    float y=dot(dir,q)/det;
    if(y<0.||x+y>1.)continue;
    float t=dot(e2,q)/det;
    if(t<=.012||t>=limit)continue;
    if(shadow&&t<=3.)return t;
    limit=t;
    triangle=i;
   }
  }
  return limit;
 }
 vec3 iceReturn(int i,vec3 p,vec3 dir){
  vec4 a=entry(i),b=entry(i+1),c=entry(i+2);
  vec3 n=normalize(cross(b.xyz,c.xyz));
  if(dot(n,dir)>0.)n=-n;
  vec3 detail=textureLod(ice,p.xz*.11+p.y*.12,2.).rgb;
  return iceLight(n,vec3(a.w,b.w,c.w),p.y,detail);
 }
`
