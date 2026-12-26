// Intersections are in metres. Primary visibility comes from the depth
// buffer, but secondary rays can hit objects entirely behind the camera.
export const intersections=`
uniform highp sampler2D bvh,facets;
uniform highp sampler2DArray layers;
uniform vec2 station,structure,astronaut;
uniform mat4 suitWorld,worldSuit;
uniform vec4 segA[38],segB[38];
uniform int segments;
struct Hit {
 float t;
 int face;
 vec2 uv;
 vec3 normal;
 vec3 color;
};
Hit emptyHit(float limit){
 return Hit(limit,-1,vec2(0.),vec3(0.),vec3(0.));
}
vec4 fetch4(sampler2D table,int p){
 return texelFetch(table,ivec2(p&1023,p>>10),0);
}
bool triangle(vec3 o,vec3 d,int i,inout Hit hit){
 vec3 a=fetch4(facets,i).xyz;
 vec3 e=fetch4(facets,i+1).xyz;
 vec3 f=fetch4(facets,i+2).xyz;
 vec3 s=o-a,p=cross(d,f);
 float det=dot(e,p);
 if(abs(det)<1.e-11)return false;
 float u=dot(s,p)/det;
 if(u<0.||u>1.)return false;
 vec3 q=cross(s,e);
 float v=dot(q,d)/det;
 if(v<0.||u+v>1.)return false;
 float t=dot(f,q)/det;
 if(t<.00048||t>=hit.t)return false;
 hit.t=t;hit.face=i;hit.uv=vec2(u,v);
 hit.normal=cross(e,f)*sign(det);
 return true;
}
// Negative escape = contiguous leaf. In shadow mode the very first
// intersection is sufficient. The cap is a cost ceiling in dense trusses.
bool walk(vec3 o,vec3 d,vec2 range,bool anyHit,inout Hit hit){
 int node=int(range.x);
 vec3 inv=mix(1./max(abs(d),vec3(1.e-8)),-1./max(abs(d),vec3(1.e-8)),lessThan(d,vec3(0.)));
 bool changed=false;
 for(int stepId=0;stepId<240;stepId++){
  if(node>=int(range.y))break;
  vec4 low=fetch4(bvh,2*node),high=fetch4(bvh,2*node+1);
  int escape=int(low.w);
  vec3 x=(low.xyz-o)*inv,y=(high.xyz-o)*inv;
  vec3 a=min(x,y),b=max(x,y);
  bool miss=max(max(a.x,a.y),max(a.z,.00048))>min(min(b.x,b.y),min(b.z,hit.t));
  node=miss&&escape>0?escape:node+1;
  if(miss||escape>0)continue;
  int first=3*(-escape-1);
  for(int k=0;k<6;k++){
   if(k>=int(high.w))break;
   if(triangle(o,d,first+k*3,hit)){
    if(anyHit)return true;
    changed=true;
   }
  }
 }
 return changed;
}
vec2 unpackUV(int x){return vec2(x&2047,(x>>11)&2047)/2047.;}
vec3 baseColor(Hit hit){
 if(hit.face<0)return hit.color;
 vec3 w=vec3(fetch4(facets,hit.face).w,fetch4(facets,hit.face+1).w,fetch4(facets,hit.face+2).w);
 ivec3 p=ivec3(w);
 int layer=(p.x>>22)|((p.y>>22)<<2)|((p.z>>22)<<4);
 if(w.x<0.||layer==0)return w;
 vec2 uv=unpackUV(p.x)*(1.-hit.uv.x-hit.uv.y)+unpackUV(p.y)*hit.uv.x+unpackUV(p.z)*hit.uv.y;
 return textureLod(layers,vec3(uv,float(layer-1)),0.).rgb;
}
vec3 finishTint(float code){
 if(code==1.)return vec3(.925,.08,.015);
 if(code==2.)return vec3(.02,.35,.91);
 if(code==3.)return vec3(.94,.56,.06);
 if(code==4.)return vec3(.21,.25,.31);
 return vec3(.74,.78,.8);
}
// Analytic capsules track the IK solution and the flexible service lines.
bool articulated(vec3 o,vec3 d,bool anyHit,inout Hit hit){
 bool changed=false;
 for(int i=0;i<38;i++){
  if(i>=segments)break;
  vec4 a=segA[i],b=segB[i];
  vec3 axis=b.xyz-a.xyz,x=o-a.xyz;
  float l2=dot(axis,axis),r=a.w;
  float ad=dot(axis,d),ax=dot(axis,x),dx=dot(d,x),xx=dot(x,x)-r*r;
  float A=l2-ad*ad,B=l2*dx-ax*ad,C=l2*xx-ax*ax;
  float disc=B*B-A*C;
  if(disc<0.)continue;
  float t=(-B-sqrt(disc))/max(A,1.e-12);
  float s=ax+t*ad;
  if(s<=0.||s>=l2||A<1.e-12){
   s=ax>l2?l2:0.;
   if(A>=1.e-12)s=(ax+t*ad)<=0.?0.:l2;
   vec3 h=x-axis*(s/max(l2,1.e-12));
   float v=dot(d,h);
   disc=v*v-dot(h,h)+r*r;
   if(disc<0.)continue;
   t=-v-sqrt(disc);
  }
  if(t<=.001||t>=hit.t)continue;
  if(anyHit)return true;
  hit.t=t;hit.face=-2;hit.normal=x+d*t-axis*(s/max(l2,1.e-12));
  hit.color=finishTint(b.w);changed=true;
 }
 return changed;
}
`
