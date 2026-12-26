// Secondary transport in world space. No screen colour, camera depth, history
// or reprojection is used. One specular bounce, then direct illumination.
export const raytrace=`
uniform highp sampler2D hierarchy;
uniform vec3 deckPaint;
uniform bool traceWater;
uniform float distanceAlong;

struct RayHit {
 float t;
 int kind;
 vec3 normal;
 float station;
};

// Two-sided Möller–Trumbore. The quad uses the same diagonal as the main sea.
void rayTriangle(vec3 origin,vec3 dir,vec4 a,vec4 b,vec4 c,int kind,inout RayHit h){
 vec3 e=b.xyz-a.xyz,f=c.xyz-a.xyz,p=cross(dir,f);
 float det=dot(e,p);
 if(abs(det)<1e-8)return;
 vec3 v=origin-a.xyz,q=cross(v,e);
 vec3 uvT=vec3(dot(v,p),dot(dir,q),dot(f,q))/det;
 if(min(uvT.x,uvT.y)<0.||uvT.x+uvT.y>1.)return;
 if(uvT.z>=h.t||uvT.z<(kind==1?.19:.006))return;
 h.t=uvT.z;
 h.kind=kind;
 h.normal=cross(e,f)*sign(det);
 h.station=a.w+dot(uvT.xy,vec2(b.w,c.w)-a.w);
}

// Solve the finite cylinder and its two spherical caps. Endpoints come
// from the same IK solve as the visible arms and legs, including falls.
void rayCapsule(vec3 origin,vec3 dir,vec4 a,vec3 b,int kind,inout RayHit h){
 vec3 axis=b-a.xyz,o=origin-a.xyz;
 float len=max(1e-7,dot(axis,axis));
 float k=dot(axis,dir),l=dot(axis,o),m=dot(dir,o);
 float r=dot(o,o)-a.w*a.w;
 float A=len-k*k,B=len*m-l*k,C=len*r-l*l;
 float D=B*B-A*C;
 if(D<0.)return;
 float t=(-B-sqrt(D))/max(1e-9,A);
 float y=l+t*k;
 if(y<=0.||y>=len||A<1e-9){
   o-=axis*step(.5*len,y);
   float along=dot(dir,o);
   float cap=along*along-dot(o,o)+a.w*a.w;
   if(cap<0.)return;
   t=-along-sqrt(cap);
 }else o-=axis*(y/len);
 if(t<.006||t>=h.t)return;
 h.t=t;h.normal=o+dir*t;h.kind=kind;
}

RayHit rayCast(vec3 origin,vec3 dir){
 RayHit hit=RayHit(16.,0,vec3(0.),0.);
 vec3 inverseDir=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir))/max(abs(dir),vec3(1e-7));
 int index=0,end=int(texelFetch(hierarchy,ivec2(0),0).w);
 while(index<end){
   ivec2 address=ivec2((index&31)*8,index>>5);
   vec4 lo=texelFetch(hierarchy,address,0),hi=texelFetch(hierarchy,address+ivec2(1,0),0);
   vec3 a=(lo.xyz-origin)*inverseDir,b=(hi.xyz-origin)*inverseDir;
   vec3 nearT=min(a,b),farT=max(a,b);
   float enter=max(0.,max(nearT.x,max(nearT.y,nearT.z)));
   float leave=min(hit.t,min(farT.x,min(farT.y,farT.z)));
   if(leave<enter){index=max(index+1,int(lo.w));continue;}
   index++;
   int kind=int(hi.w);
   if(kind==0)continue;
   vec4 x=texelFetch(hierarchy,address+ivec2(2,0),0),y=texelFetch(hierarchy,address+ivec2(3,0),0);
   if(kind>=4)rayCapsule(origin,dir,x,y.xyz,kind,hit);
   else{
     vec4 z=texelFetch(hierarchy,address+ivec2(4,0),0),w=texelFetch(hierarchy,address+ivec2(5,0),0);
     rayTriangle(origin,dir,x,y,z,kind,hit);
     rayTriangle(origin,dir,z,y,w,kind,hit);
   }
 }
 return hit;
}

// Shade at the secondary hit, using the advancing wave's material coordinates.
// Mip level grows with the reflected cone. Thin spray and distant water are
// blended into the environment so there is no hard horizon at the BVH edge.
vec3 rayLight(RayHit h,vec3 p,float roughness){
 vec3 n=normalize(h.normal);
 float light=clamp(dot(n,normalize(vec3(-2.4,1.43,-7.4))),0.,1.);
 float open=1.-.49*enclosure;
 if(h.kind==1){
   float band=h.station;
   vec2 uv=vec2(distanceAlong-p.z,band*2.53+1.1-time*1.17);
   float lod=clamp(log2(1.+roughness*h.t*5.),0.,3.);
   vec3 drift=textureLod(field,uv*vec2(.19,.087),lod).rgb-.5;
   vec3 crest=textureLod(field,uv*vec2(.49,.22)+.12*drift.xy,lod).rgb;
   float sheet=smoothstep(.42,1.89,band+.28*drift.x);
   float foam=smoothstep(1.64,2.09,band+.28*drift.y+.23*(crest.y-.5));
   vec3 water=mix(vec3(.015,.123,.188),vec3(.016,.578,.517),sheet);
   water*=.82+.52*drift.z+.36*crest.x;
   water+=vec3(.018,.101,.076)*light;
   water=mix(water,vec3(.69,.87,.87),foam);
   return water*(.64+.36*open+.34*discharge);
 }
 vec3 base=h.kind==2?deckPaint:h.kind==3?vec3(1.,.92,.76):
           h.kind==5?vec3(.69,.125,.053):h.kind==6?vec3(.59,.327,.219):vec3(.036,.071,.087);
 vec3 sky=vec3(.39,.54,.62)*(.8+.42*n.y);
 return base*(sky+vec3(.93,.71,.49)*light*open+.32*discharge)+vec3(.005,.033,.041);
}
`
