import * as T from 'three'
import {buildRayGeometry} from './ray-geometry.js'
import {riderShader} from './ray-rider.js'

// El mismo relieve en ambos caminos evita que un reflejo se desplace
// cuando pasa del fotograma visible a la geometría fuera de cuadro.
export const wetNormal=`
uniform sampler2D grit;
vec3 wetNormalWS(vec3 nw,vec3 pos,float film){
  vec2 noise=textureLod(grit,pos.xz*.24,0.).gb-.5;
  vec2 ripple=textureLod(grit,pos.zx*.59,0.).gb-.5;
  nw.xz+=(noise+.43*ripple)*mix(.113,.027,film);
  return normalize(nw);
}
`

const rayShader=`
uniform highp sampler2D tree;
uniform sampler2D walls,limestone,roofTiles,street,board,sunMap;
uniform mat4 worldToSun;
uniform int nodeCount;
vec4 readTree(int i){return texelFetch(tree,ivec2(i&1023,i>>10),0);}

// Intersección de Möller-Trumbore por las dos caras. Los materiales y
// las coordenadas UV solo se leen una vez, para el impacto más cercano.
int closest(vec3 o,vec3 d,inout float distance,out vec2 bary){
  vec3 inv=(step(vec3(0.),d)*2.-1.)/max(abs(d),vec3(.000001));
  int node=0,hit=-1;
  for(int i=0;i<144;i++){
    if(node>=nodeCount)break;
    vec4 low=readTree(2*node),high=readTree(2*node+1);
    vec3 a=(low.xyz-o)*inv,b=(high.xyz-o)*inv;
    vec3 enter=min(a,b),leave=max(a,b);
    float near=max(max(enter.x,enter.y),max(enter.z,.015));
    float far=min(min(leave.x,leave.y),min(leave.z,distance));
    int count=int(high.w);
    if(near>far){
      node=count==0?int(low.w):node+1;
      continue;
    }
    node++;
    for(int j=0;j<4;j++){
      if(j>=count)break;
      int k=nodeCount*2+5*(int(low.w)+j);
      vec3 t=o-readTree(k).xyz;
      vec3 e1=readTree(k+1).xyz,e2=readTree(k+2).xyz;
      vec3 p=cross(d,e2);
      float det=dot(e1,p);
      if(abs(det)<1e-7)continue;
      float u=dot(t,p)/det;
      if(u<0.||u>1.)continue;
      vec3 q=cross(t,e1);
      float w=dot(d,q)/det;
      if(w<0.||u+w>1.)continue;
      float f=dot(e2,q)/det;
      if(f>.025&&f<distance){distance=f;hit=k;bary=vec2(u,w);}
    }
  }
  // Un recorrido incompleto no debe dibujar una pared que esté oculta.
  return node>=nodeCount?hit:-1;
}
vec3 illuminate(int k,vec2 bary,vec3 point,vec3 direction,float t){
  int material=int(readTree(k).w);
  vec4 e=readTree(k+1),f=readTree(k+2),uvs=readTree(k+3);
  vec2 uv=vec2(e.w,f.w)*(1.-bary.x-bary.y)+bary.x*uvs.xy+bary.y*uvs.zw;
  vec3 tint=readTree(k+4).rgb;
  if(material==3){
    vec2 edge=uv*2.-1.;
    float glow=exp2(-2.8*dot(edge,edge));
    return tint*vec3(2.9,2.4,1.85)*(.34+glow);
  }
  float mip=clamp(log2(max(1.,t*.6)),.75,5.5);
  if(material==0)tint*=textureLod(walls,uv,mip).rgb;
  if(material==1)tint*=textureLod(limestone,uv,mip).rgb;
  if(material==2)tint*=textureLod(roofTiles,uv,mip).rgb;
  if(material==5)tint*=textureLod(street,uv,mip).rgb;
  if(material==6)tint*=textureLod(board,uv,mip).rgb;
  vec3 n=normalize(cross(e.xyz,f.xyz));
  if(dot(n,direction)>0.)n=-n;
  vec3 light=(worldToSun*vec4(point+n*.025,1.)).xyz;
  vec3 edge=min(light,1.-light);
  float weight=smoothstep(.0,.06,min(edge.x,min(edge.y,edge.z)));
  float lit=step(light.z-.00025,unpackRGBAToDepth(textureLod(sunMap,light.xy,0.)));
  vec3 ambient=mix(vec3(.27,.19,.14),vec3(.31,.4,.53),.5+.5*n.y);
  vec3 sun=vec3(1.65,1.11,.59)*max(0.,dot(n,sunlight))*mix(.72,lit,weight);
  return mix(tint*(ambient+sun),vec3(.33,.45,.58),1.-exp(-.000032*t*t));
}
void main(){
  // Elegir un píxel real de color y profundidad también a escalas no enteras.
  vec2 uv=(floor(v/px)+.5)*px;
  float alpha=texture2D(beauty,uv).a;
  vec3 p=eye(uv);
  gl_FragColor=vec4(0.);
  if(alpha<1.052||p.z< -43.)return;
  vec3 n=mat3(eyeToWorld)*surfaceNormal(uv,p);
  vec3 point=(eyeToWorld*vec4(p,1.)).xyz;
  bool glossy=alpha>1.75;
  if(!glossy){
    if(n.y<.61)return;
    n=wetNormalWS(n,point,clamp((alpha-1.)/.54,0.,1.));
  }
  vec3 o=point+n*.036;
  vec3 d=reflect(mat3(eyeToWorld)*normalize(p),n);
  float distance=82.;
  vec3 rider;
  bool moving=riderHit(o,d,distance,rider);
  vec2 bary=vec2(0.);
  int k=closest(o,d,distance,bary);
  if(k<0&&!moving)return;
  vec3 color=k<0?rider:illuminate(k,bary,o+d*distance,d,distance);
  gl_FragColor=vec4(max(vec3(0.),color),glossy?p.z:-p.z);
}
`

// Reconstrucción bilateral en HDR. El signo de la profundidad separa el
// vidrio y el metal del suelo. Un fallo deja pasar el reflejo anterior.
export const resolveRay=`
uniform sampler2D rayMap;
uniform bool traceEnabled;
vec4 tracedLight(vec3 p,bool glossy){
  if(!traceEnabled)return vec4(0.);
  vec2 size=vec2(textureSize(rayMap,0));
  vec2 at=v*size-.5,uv=(floor(at)+.5)/size;
  vec2 sub=fract(at);
  float z=glossy?p.z:-p.z;
  vec4 sum=vec4(0.);
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    vec2 corner=vec2(i,j);
    vec4 sampleRT=texture2D(rayMap,uv+corner/size);
    vec2 w=1.-abs(corner-sub);
    float limit=.025-.04*p.z;
    float weight=w.x*w.y*(1.-smoothstep(limit,limit*2.,abs(sampleRT.a-z)));
    sum+=vec4(sampleRT.rgb,1.)*weight;
  }
  return vec4(sum.rgb/max(sum.a,.0001),sum.a);
}
`

export function makeRayTracer(engine,quad,vertexShader,cameraGLSL,u,raw,shadow,world){
  const {batches,mats,trace}=world
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const rayMap={value:null},tree={value:null},nodeCount={value:0},sunMap={value:null}
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader:'#include <packing>\n'+cameraGLSL+wetNormal+riderShader+rayShader,
    uniforms:{...u,beauty:raw,tree,nodeCount,sunMap,rig:world.rig,worldToSun:{value:shadow.matrix},
      walls:{value:mats.wall.map},limestone:{value:mats.stone.map},roofTiles:{value:mats.tiles.map},
      street:{value:mats.road.map},board:{value:mats.wood.map}},
    depthTest:false,depthWrite:false
  })
  const mesh=new T.Mesh(quad,material)
  mesh.frustumCulled=false
  return {
    rayMap,
    resize(w,h,enabled){
      trace.value=enabled
      if(!enabled){
        target.dispose()
        tree.value?.dispose()
        tree.value=rayMap.value=null
        return
      }
      if(!tree.value){
        const scene=buildRayGeometry(batches,mats)
        tree.value=scene.texture
        nodeCount.value=scene.nodes
      }
      const scale=Math.min(.5,Math.sqrt(260000/(w*h)))
      target.setSize(Math.ceil(w*scale),Math.ceil(h*scale))
      rayMap.value=target.texture
    },
    render(camera){
      if(!trace.value)return
      sunMap.value=shadow.map?.texture??null
      engine.setRenderTarget(target)
      engine.render(mesh,camera)
    }
  }
}
