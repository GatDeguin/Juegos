import * as T from 'three'
import {LENGTH,track,gates} from './route.js'

// Reflejos de un rebote. Geometría secundaria en metros, independiente de
// la cámara y de la textura de profundidad. Los volúmenes simplificados
// conservan la posición y orientación de la malla visible.
const stride=5,columns=512
export function hierarchy(items){
  const count=items.length*2-1
  const rows=Math.ceil(count*stride/columns)
  const data=new Float32Array(columns*rows*4)
  let next=0
  function visit(list){
    const bounds=new T.Box3()
    for(const item of list)bounds.union(item.bounds)
    const index=next++,offset=index*stride*4
    bounds.min.toArray(data,offset);bounds.max.toArray(data,offset+4)
    if(list.length===1){
      const item=list[0]
      item.center.toArray(data,offset+8);item.half.toArray(data,offset+12)
      data[offset+11]=Math.cos(item.yaw);data[offset+15]=Math.sin(item.yaw)
      item.color.toArray(data,offset+16);data[offset+19]=item.kind
    }else{
      const size=bounds.getSize(new T.Vector3())
      const axis=size.x>size.z&&size.x>size.y?'x':size.y>size.z?'y':'z'
      list.sort((a,b)=>a.center[axis]-b.center[axis])
      const mid=list.length>>1
      visit(list.slice(0,mid));visit(list.slice(mid))
      // Índice de escape. Al fallar una caja se salta toda la rama.
      data[offset+3]=next
    }
  }
  visit(items)
  const texture=new T.DataTexture(data,columns,rows,T.RGBAFormat,T.FloatType)
  texture.needsUpdate=true
  return {texture,count}
}

export function rayScene(sun,galleryAt){
  const boxes=[]
  const box=(s,x,y,w,h,d,color,kind=0)=>{
    const p=track(s,x,y),center=new T.Vector3(p.x,p.y,p.z)
    const half=new T.Vector3(w,h,d).multiplyScalar(.5)
    const c=Math.abs(Math.cos(p.h)),sn=Math.abs(Math.sin(p.h))
    const extent=new T.Vector3(half.x*c+half.z*sn,half.y,half.x*sn+half.z*c)
    const bounds=new T.Box3(center.clone().sub(extent),center.clone().add(extent))
    boxes.push({center,half,bounds,yaw:p.h,color:new T.Color(color),kind})
  }
  for(let s=-16;s<LENGTH+48;s+=4){
    box(s+2,4.64,.56,.14,.43,4.06,0xabb8bb)
    box(s,4.72,.32,.17,.76,.18,0x6a6060)
    if(!galleryAt(s))box(s+2,-9,4.2,5,11,4.4,0xb57047)
  }
  for(let s=0;s<LENGTH;s+=2)if(galleryAt(s)){
    box(s+1,-1.6,5.38,14,.4,2.04,0x4f4342)
    if(s%6===0){
      box(s,-.76,4.99,12.48,.91,.47,0x645355)
      for(const side of [-1,1]){
        box(s,side*5.06,2.44,.84,5.24,.84,0x806555)
        box(s+.18,side*3,4.48,1.1,.065,.4,0xffcb79,3)
      }
    }
  }
  for(const g of gates)for(const side of [-1,1]){
    box(g.s,g.x+side*(g.half+.058),1.25,.104,2.5,.104,0x26ffe3,1)
    box(g.s,g.x+side*(g.half+.33),1.58,.52,1.73,.056,0x082b35,side<0?2:4)
  }
  box(LENGTH,0,3.72,8.75,1.38,.1,0xfcb42f)
  const uniforms={rtNodes:{value:null},rtCount:{value:0},rtMode:{value:0},rtSun:{value:sun},
    rtCones:{value:Array.from({length:6},()=>new T.Vector3())},rtConeCount:{value:0},
    rtLoose:{value:false},rtInverse:{value:new T.Matrix4()}}
  return {
    tree(s,x,h){
      box(s,x,h*.36,h*.049,h*.75,h*.049,0x44372d)
      box(s,x,h*.76,h*.39,h*.29,h*.43,0x263832)
    },
    build(){
      const {texture,count}=hierarchy(boxes)
      uniforms.rtNodes.value=texture;uniforms.rtCount.value=count
      boxes.length=0
    },
    bind(material){
      const compile=material.onBeforeCompile
      material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer)
        Object.assign(shader.uniforms,uniforms)
        shader.vertexShader='varying vec3 rtWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nrtWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
        shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <opaque_fragment>',surface)
      }
    },
    update(mode,markers,loose){
      uniforms.rtMode.value=mode
      if(!mode)return
      let i=0
      for(const m of markers)if(m.visible&&!m.userData.hit&&i<6)uniforms.rtCones.value[i++].copy(m.position)
      uniforms.rtConeCount.value=i
      uniforms.rtLoose.value=loose.visible
      if(loose.visible){
        const mount=loose.children[0]
        mount.updateWorldMatrix(true,false)
        uniforms.rtInverse.value.copy(mount.matrixWorld).invert()
      }
    }
  }
}

const declarations=`
varying vec3 rtWorld;
uniform highp sampler2D rtNodes;
uniform int rtMode,rtCount,rtConeCount;
uniform vec3 rtSun,rtCones[6];
uniform bool rtLoose;
uniform mat4 rtInverse;
vec4 nodeData(int i){
  return texelFetch(rtNodes,ivec2(i%512,i/512),0);
}
vec3 reciprocal(vec3 d){
  return (step(vec3(0.),d)*2.-1.)/max(abs(d),vec3(.000001));
}
float boxDistance(vec3 p,vec3 inv,vec3 halfSize){
  vec3 q=-p*inv,k=halfSize*abs(inv);
  vec3 a=q-k,b=q+k;
  float nearHit=max(max(a.x,a.y),a.z);
  return nearHit>.002&&nearHit<=min(min(b.x,b.y),b.z)?nearHit:1000.;
}
struct RayHit{float dist; vec3 normal; vec3 albedo; float emit;};
bool traverse(vec3 origin,vec3 dir,bool anyHit,inout RayHit hit){
  vec3 inv=reciprocal(dir);
  int node=0;
  bool found=false;
  for(int visit=0;visit<160;visit++){
    if(node>=rtCount)break;
    int off=node*5;
    vec4 low=nodeData(off);
    vec3 a=(low.xyz-origin)*inv,b=(nodeData(off+1).xyz-origin)*inv;
    vec3 enter=min(a,b),leave=max(a,b);
    float beginAt=max(max(enter.x,enter.y),max(enter.z,0.));
    float endAt=min(min(leave.x,leave.y),min(leave.z,hit.dist));
    int skip=int(low.w);
    if(endAt<beginAt){node=skip>0?skip:node+1;continue;}
    node++;
    if(skip>0)continue;
    vec4 center=nodeData(off+2),dims=nodeData(off+3);
    mat2 axis=mat2(center.w,-dims.w,dims.w,center.w);
    vec3 p=origin-center.xyz,d=dir;
    p.xz=axis*p.xz;d.xz=axis*d.xz;
    float dist=boxDistance(p,reciprocal(d),dims.xyz);
    if(dist>=hit.dist)continue;
    if(anyHit)return true;
    found=true;
    vec3 local=p+d*dist;
    vec3 n=local/dims.xyz;
    vec3 f=abs(n);
    n=sign(n)*step(max(f.yzx,f.zxy),f);
    n.xz=n.xz*axis;
    vec4 paint=nodeData(off+4);
    hit=RayHit(dist,n,paint.rgb,0.);
    if(paint.a==1.)hit.emit=1.6;
    if(paint.a==2.||paint.a==4.){
      float y=abs(fract(local.y*1.81+.5)-.5);
      float x=local.x*(paint.a==2.?-1.:1.);
      if(y<.39&&abs(x-.75*y+.105)<.09){
        hit.albedo=vec3(.06,1.,.77);hit.emit=1.1;
      }
    }
    if(paint.a==3.)hit.emit=5.;
  }
  return found;
}
// Intersección cuadrática contra el tronco de cono, en coordenadas del mundo.
void coneHit(vec3 p,vec3 d,inout RayHit hit){
  float slope=.282,r=.272-slope*p.y;
  float a=dot(d.xz,d.xz)-slope*slope*d.y*d.y;
  float b=dot(p.xz,d.xz)+r*slope*d.y;
  float c=dot(p.xz,p.xz)-r*r,disc=b*b-a*c;
  if(disc<0.||abs(a)<.00001)return;
  float t=(-b-sqrt(disc))/a;
  vec3 q=p+d*t;
  if(t<.01||t>=hit.dist||q.y<0.||q.y>.82)return;
  vec3 N=normalize(vec3(q.x,slope*(.272-slope*q.y),q.z));
  bool white=(q.y>.29&&q.y<.42)||(q.y>.56&&q.y<.67);
  hit=RayHit(t,N,white?vec3(.94,.91,.8):vec3(.94,.078,.01),0.);
}
vec3 reflectRoad(vec3 origin,vec3 ray,vec3 sky){
  RayHit nearest=RayHit(39.,vec3(0.),vec3(0.),0.);
  traverse(origin,ray,false,nearest);
  for(int i=0;i<6;i++){
    if(i>=rtConeCount)break;
    coneHit(origin-rtCones[i],ray,nearest);
  }
  if(rtLoose){
    vec3 local=(rtInverse*vec4(origin,1.)).xyz;
    vec3 d=mat3(rtInverse)*ray;
    float t=boxDistance(local,reciprocal(d),vec3(.12,.016,.48));
    if(t<nearest.dist)nearest=RayHit(t,vec3(0.,-1.,0.),vec3(.51,.24,.067),0.);
  }
  if(nearest.dist>=39.)return sky;
  float diffuse=max(dot(nearest.normal,rtSun),0.);
  if(rtMode==2&&diffuse>.001&&nearest.emit<.1){
    RayHit occ=RayHit(25.,vec3(0.),vec3(0.),0.);
    if(traverse(origin+ray*nearest.dist+nearest.normal*.009,rtSun,true,occ))diffuse=0.;
  }
  vec3 radiance=nearest.albedo*(vec3(.14,.16,.19)+vec3(1.38,.84,.46)*diffuse+nearest.emit);
  return mix(radiance,sky,smoothstep(26.,39.,nearest.dist));
}
`

const surface=`
  if(rtMode!=0){
    float distanceToEye=length(vViewPosition);
    vec2 ground=vMapUv*vec2(4.15,4.);
    float filmNoise=texture2D(map,ground*vec2(.042,.019)).r;
    float wet=smoothstep(.32,.79,.49+.17*sin(ground.y*.67+sin(ground.x*3.))
      +.16*cos(ground.x*4.5+ground.y*.32)+.11*sin(ground.y*2.4-ground.x*1.5)+.84*(filmNoise-.56));
    wet*=1.-smoothstep(13.,27.,distanceToEye);
    if(wet>.025){
      vec3 eyeRay=normalize(vViewPosition);
      vec3 N=normalize(mix(nonPerturbedNormal,normal,.23-.118*wet));
      vec3 ray=inverseTransformDirection(reflect(-eyeRay,N),viewMatrix);
      vec3 start=rtWorld+.008*inverseTransformDirection(N,viewMatrix);
      vec3 sky=getIBLRadiance(eyeRay,N,.15);
      vec3 reflected=reflectRoad(start,ray,sky);
      float F=.042+.958*pow(1.-clamp(dot(N,eyeRay),0.,1.),5.);
      outgoingLight=outgoingLight*(1.-wet*(.16+.56*F))+reflected*wet*F*.74;
    }
  }
  #include <opaque_fragment>
`
