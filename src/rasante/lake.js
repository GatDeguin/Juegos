import {moonlight} from './luna.js'
import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {waves} from './swell.mjs'
import {rasterize} from './skylight.mjs'
import {rng} from './flight.mjs'
import {iceRays} from './ice-rays.js'

// Periodic capillary spectrum in lake coordinates. Integer wave numbers
// match at the tile edges. RG store signed slopes, B the crest curvature
// and A the broad wind envelope. Mip filtering averages unresolved slopes.
function rippleMap(){
 const n=256,rand=rng(5423),data=new Uint8Array(n*n*4)
 const field=new Float32Array(data.length)
 const sine=Float32Array.from({length:n},(_,i)=>Math.sin(i*2*Math.PI/n))
 for(let j=0;j<64;j++){
  const gust=j<9
  const angle=gust?rand()*Math.PI:(rand()+rand()+rand()-1.5)*1.07
  const cycles=gust?2+rand()*4:5+rand()**1.45*35
  const x=Math.round(cycles*Math.sin(angle)),z=Math.round(cycles*Math.cos(angle))
  const k=Math.hypot(x,z),dx=x/k,dz=z/k,phase=Math.floor(n*rand())
  for(let v=0,i=0;v<n;v++)for(let u=0,a=phase+v*z;u<n;u++,i+=4,a+=x){
   const s=sine[a&255]
   if(gust)field[i+3]+=s
   else{
    field[i]+=s*dx
    field[i+1]+=s*dz
    field[i+2]-=sine[(a+64)&255]*k/24
   }
  }
 }
 for(let i=0;i<data.length;i++)data[i]=T.MathUtils.clamp(128+field[i]*((i&3)===3?19:8),0,255)
 const map=new T.DataTexture(data,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
 return map
}

// Project the same shore and island triangles that the camera sees. Store
// signed depth in half floats so that tides can uncover the shallow shelves.
export function lakeDepth(level){
 const w=512,h=896
 const bed=new Float32Array(w*h).fill(-34)
 const map=new T.DataTexture(new Uint16Array(w*h),w,h,T.RedFormat,T.HalfFloatType)
 map.minFilter=map.magFilter=T.LinearFilter
 return {map,record(geometry){
  const {position:p}=geometry.attributes,q=new Float32Array(p.array.length)
  for(let i=0;i<p.count;i++){
   q[i*3]=256+.5*p.getX(i)
   q[i*3+1]=(-p.getZ(i)-3530)*.5
   q[i*3+2]=p.getY(i)-level
  }
  rasterize(q,geometry.index.array,bed,w,h)
  for(let i=0;i<bed.length;i++)map.image.data[i]=T.DataUtils.toHalfFloat(-bed[i])
  map.needsUpdate=true
 }}
}

// Cluster vertices under the approach and lake reveal. At the horizon
// capillary highlights survive, but displacement dies before it aliases.
function waterGrid(cols,rows){
 const geo=new T.PlaneGeometry(1,1,cols,rows),p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const a=p.getX(i)*2,b=p.getY(i)*2
  p.setXY(i,240*a+960*a**5,190+235*b+(b>0?500:880)*b**5)
 }
 return geo
}

// The screen projection is recomputed from the reflected camera, including
// head parallax. Only wave slopes move through the world-space shoreline.
function contactGrid(){
 const geo=new T.PlaneGeometry(1,1,172,1456)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)*2,y=p.getY(i)*2
  // 20 cm cells through the glove corridor, expanding to the open lake.
  p.setXY(i,13+14*x+1210*x**29,210+216*y+850*y**51)
 }
 return geo
}
export function glacialLake(ice,sky,time,bed,floes,trace){
 const spectrum=waves.map(w=>new T.Vector4(w.x,w.z,w.k,w.omega))
 const amplitudes=waves.map(w=>new T.Vector2(w.height,w.travel))
 const high=waterGrid(284,256),low=waterGrid(84,78)
 const surface=new Reflector(high,{
  textureWidth:896,textureHeight:504,multisample:0,clipBias:.001,
  shader:{
   uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},
   vertexShader:`
    uniform mat4 textureMatrix;
    uniform float time;
    uniform vec4 spectrum[${waves.length}];
    uniform vec2 amplitudes[${waves.length}];
    varying vec3 world,swellField;
    varying float elevation;
    varying vec4 projected;
    void main(){
     vec3 base=(modelMatrix*vec4(position,1.)).xyz;
     float fade=1.-smoothstep(190.,436.,length(vec2(base.x,base.z+4250.)));
     vec3 delta=vec3(0.);
     mat2 jac=mat2(1.);
     vec2 gradient=vec2(0.);
     for(int i=0;i<${waves.length};i++){
      vec4 w=spectrum[i];
      float phase=w.z*dot(base.xz,w.xy)-w.w*time;
      vec2 a=amplitudes[i]*fade;
      float sn=sin(phase),cs=cos(phase);
      delta.xz+=w.xy*(a.y*cs);
      delta.y+=a.x*sn;
      gradient+=w.xy*(w.z*a.x*cs);
      jac-=outerProduct(w.xy,w.xy)*(w.z*a.y*sn);
     }
     elevation=delta.y;
     swellField=vec3(inverse(jac)*gradient,determinant(jac));
     projected=textureMatrix*vec4(position+vec3(delta.x,-delta.z,delta.y),1.);
     world=base+delta;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
   fragmentShader:`
    uniform sampler2D ripples,sky,tDiffuse,bed,ice;
    uniform bool traceEnabled;
    ${iceRays}
    uniform mat4 textureMatrix;
    uniform bool moonlight;
    uniform float time;
    uniform bool planar;
    uniform vec3 glove;
    varying vec3 world,swellField;
    varying float elevation;
    varying vec4 projected;
    vec2 bedUV(vec2 xz){
     return (vec2(256.5,.5)+vec2(xz.x,-xz.y-3530.)*.5)/vec2(512.,896.);
    }
    // Intersect the bent transmission ray with the rasterised lake floor.
    // Both the caustics and wavelength-dependent absorption use this hit.
    float traceBed(vec3 origin,vec3 ray){
     float a=.0,b=0.;
     for(int i=0;i<10;i++){
      b+=.46+.37*float(i);
      vec3 q=origin+b*ray;
      if(q.y+textureLod(bed,bedUV(q.xz),0.).r<=.0){
       for(int j=0;j<4;j++){
        float m=(a+b)*.5;
        vec3 s=origin+m*ray;
        if(s.y+textureLod(bed,bedUV(s.xz),0.).r>0.)a=m;
        else b=m;
       }
       return .5*(a+b);
      }
      a=b;
     }
     return 36.;
    }
    float shoreLight(vec3 origin,vec3 sun){
     float light=1.;
     for(int i=0;i<14;i++){
      float d=1.+float(i)*(.56+.43*float(i));
      vec3 q=origin+d*sun;
      float h=q.y+textureLod(bed,bedUV(q.xz),0.).r;
      light=min(light,smoothstep(-.029,.053,(h+.17)/d));
      if(light<.001)break;
     }
     return light;
    }
    void main(){
     vec3 sight=world-cameraPosition;
     float dist=length(sight);
     vec3 ray=sight/dist;
     vec2 p=world.xz;
     vec2 address=bedUV(p);
     float column=texture2D(bed,address).r+elevation;
     float offshore=smoothstep(.1,13.,column);
     // Crosswind ripples advect at different speeds. Wind patches break up
     // the surface and the shallows shelter the reflection at the waterline.
     vec2 lake=p+vec2(0.,4250.);
     vec4 gust=texture2D(ripples,(lake-time*vec2(.83,-.37))*.0018);
     float wind=smoothstep(.24,.79,gust.a);
     mat2 crosswind=mat2(.808,.589,-.589,.808);
     vec2 warp=3.8*(gust.rg-.5);
     vec3 chop=texture2D(ripples,(lake+warp+time*vec2(.06,2.08))/63.).rgb-.5;
     vec3 fine=texture2D(ripples,(crosswind*(lake-.61*warp)+time*vec2(.19,1.28))/23.7).rgb-.5;
     vec3 cap=texture2D(ripples,(lake+time*vec2(-.27,.84))/10.83).rgb-.5;
     vec2 detail=.135*chop.rg+.095*(fine.rg*crosswind)+.077*cap.rg;
     float exposure=(.36+wind*.87)*(.56+.44*offshore);
     vec2 slope=(detail+.38*swellField.xy)*exposure;
     if(glove.z>=0.&&glove.z<1.8){
      vec2 radial=p-glove.xy;
      float r=length(radial);
      float front=r-2.4*glove.z;
      slope+=radial/max(.08,r)*.28*sin(26.*front)*exp(-8.*front*front)*(1.-smoothstep(.18,1.8,glove.z));
     }
     vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
     float incidence=clamp(dot(normal,-ray),.0,1.);
     float fresnel=.0204+.9796*pow(1.-incidence,5.);
     vec3 bounce=reflect(ray,normal);
     vec3 reflected;
     if(planar){
      // Transport the change of reflected direction through the actual
      // mirror camera. Its coordinate axes follow the lake's local plane.
      vec3 turn=bounce-vec3(ray.x,-ray.y,ray.z);
      float reach=mix(.11,.54,offshore)*mix(.42,1.,smoothstep(.13,.59,-ray.y));
      vec4 hit=projected+textureMatrix*vec4(turn.x,-turn.z,turn.y,0.)*(dist*reach);
      vec2 uv=hit.xy/hit.w;
      vec2 edge=smoothstep(vec2(0.),vec2(.044),min(uv,1.-uv));
      uv=mix(projected.xy/projected.w,uv,edge.x*edge.y);
      // Integrate a narrow roughness cone on steeply varying wavelets.
      // Limit the footprint to avoid smearing the reflected shoreline.
      vec2 footprint=min(.24*fwidth(uv),vec2(.005,.010));
      uv=clamp(uv,.002,.998);
      reflected=.5*texture2D(tDiffuse,uv).rgb+.25*(texture2D(tDiffuse,uv+footprint).rgb+
                                               texture2D(tDiffuse,uv-footprint).rgb);
     }else{
      vec3 dir=normalize(mix(vec3(ray.x,-ray.y,ray.z),bounce,.43));
      vec2 uv=vec2(.474+.47*atan(dir.x,-dir.z),.68+.82*asin(clamp(dir.y,.0,1.)));
      reflected=textureLod(sky,clamp(uv,.003,.985),2.1).rgb;
      reflected=mix(reflected,vec3(.081,.194,.422),smoothstep(.90,1.12,uv.y));
     }
     // Mineral scattering and bottom visibility both decay with water depth.
     vec3 deep=mix(vec3(.013,.108,.119),vec3(.003,.056,.089),offshore);
     deep*=.72+.38*incidence+.27*gust.b+.19*wind+.1*chop.b;
     // Beer-Lambert attenuation along the refracted path. In the shallows
     // the intersecting capillary trains focus light onto the lake bed.
     vec3 sun=normalize(moonlight?vec3(-.132,.045,-1.):vec3(-.77,.064,-.67));
     float sunVisibility=1.;
     float travel=max(.0,column)/sqrt(.435+.565*incidence*incidence);
     vec2 lens=p*.84-normal.xz*clamp(column,0.,6.);
     vec3 submerged=vec3(0.);
     float iceHit=0.;
     if(traceEnabled){
      // Local sea level is zero in both the moving BVH and the bed atlas.
      vec3 origin=vec3(p.x,elevation,p.y);
      vec3 bent=refract(ray,normal,.7502);
      if(abs(p.x)<405.&&abs(lake.y)<490.){
       sunVisibility=shoreLight(origin,sun);
       if(column<24.){
        travel=traceBed(origin,bent);
        lens=(p+bent.xz*travel)*.84;
       }
      }
      if(abs(p.x)<244.&&abs(lake.y)<340.){
       int face;
       float t=traceIce(origin,bounce,132.,false,face);
       if(face>=0){
        vec3 hit=origin+t*bounce;
        reflected=iceReturn(face,hit,bounce);
       }
       t=traceIce(origin,bent,min(10.,travel),false,face);
       if(face>=0){
        travel=t;
        submerged=iceReturn(face,origin+t*bent,bent);
        iceHit=1.;
       }
       // Spread the low sun over a small disc. A fixed quadrature avoids
       // temporal noise and the penumbra grows with blocker distance.
       vec3 tangent=normalize(vec3(-sun.z,0.,sun.x));
       vec3 vertical=cross(sun,tangent);
       float blocked=0.;
       for(int i=0;i<4;i++){
        float phi=1.570796*float(i)+.37;
        vec3 lightDir=normalize(sun+.012*(cos(phi)*tangent+sin(phi)*vertical));
        float d=traceIce(origin,lightDir,88.,true,face);
        blocked+=1.-smoothstep(3.,56.,d);
       }
       sunVisibility*=1.-.25*blocked;
      }
     }
     vec3 transmission=exp(-vec3(.49,.185,.139)*travel);
     float folds=sin(lens.x+1.51*sin(lens.y+.87*time)+.49*time)+sin(lens.y-.8*time+1.43*sin(lens.x*.61));
     float caustic=1.-smoothstep(.01,.23+fwidth(folds),abs(folds+.29));
     vec3 bedrock=texture2D(ice,lens*.037).rgb;
     vec3 bottom=vec3(.063,.168,.164)*(.68+.56*bedrock+.37*caustic);
     bottom=mix(bottom,vec3(.032,.20,.24)+submerged*vec3(.13,.39,.52),iceHit);
     deep=mix(deep,bottom,transmission*(1.-.61*smoothstep(260.,580.,dist)));
     deep*=mix(vec3(.54,.67,.83),vec3(1.),sunVisibility);
     float reflection=clamp(.087+.90*fresnel+.27*(1.-smoothstep(.18,.66,incidence)),.04,.91);
     vec3 color=mix(deep,reflected*vec3(.93,.977,1.),reflection);
     float align=max(0.,dot(sun,bounce));
     float shine=.17*pow(align,16.)+3.6*pow(align,146.);
     float sparkle=smoothstep(.20,.64,chop.b+fine.b+.55*cap.b);
     color+=vec3(1.,.59,.28)*shine*(.36+.64*wind+10.*sparkle)*sunVisibility;
     float crest=1.-smoothstep(.48,.70,swellField.z-.15*chop.b);
     float wash=1.-smoothstep(.09,1.24,abs(column-.25*chop.g));
     float bubbles=smoothstep(.093,.44,chop.b+fine.b+.66*cap.b);
     color=mix(color,vec3(.59,.74,.8),(.17*crest+.52*wash)*bubbles);
     float haze=smoothstep(270.,885.,dist);
     color=mix(color,vec3(.19,.264,.374),.49*haze);
     // Let the existing lake meet the surveyed shore. The old fade ends
     // before the cirques, exposing the lower edge of the mountain photo.
     float inlet=smoothstep(4220.,4810.,-world.z)*(1.-smoothstep(5160.,5355.,-world.z));
     inlet*=1.-smoothstep(255.,680.,abs(world.x-125.));
     float shore=inlet*(1.-smoothstep(1590.,2020.,dist));
     if(moonlight){
      color*=vec3(.089,.165,.32);
      color+=vec3(.36,.65,1.)*shine*sunVisibility*(.21+sparkle*.64);
     }
     gl_FragColor=vec4(color,max(1.-smoothstep(780.,1230.,dist),shore));
     #include <colorspace_fragment>
    }`
  }
 })
 const planar={value:false},glove={value:new T.Vector3(0,0,-1)}
 let detail
 Object.assign(surface.material.uniforms,{moonlight,glove,ripples:{value:rippleMap()},ice:{value:ice},sky:{value:sky},time,planar,
  traceEnabled:trace,iceBVH:{value:floes.tree.texture},iceEnd:{value:floes.tree.first},
  spectrum:{value:spectrum},amplitudes:{value:amplitudes},bed:{value:bed}})
 surface.name='RS-Lago'
 surface.setQuality=(full,f)=>{
  const contact=f?.spray?.at(-1)||f?.splash
  if(f?.id==='lake'&&contact)glove.value.set(contact.x,-contact.s,f.t-contact.t)
  else glove.value.z=-1
  surface.geometry=f?.id==='lake'?(detail??=contactGrid()):full?high:low
  surface.userData.planar=full
 }
 surface.material.transparent=true
 const reflect=surface.onBeforeRender
 // The raised wave can project beyond the original mirror frustum when the
 // glove is centimetres from the water. Allow a wider offscreen view so
 // a high crest does not drag edge texels across the reflected pilot.
 const expanded={projectionMatrix:new T.Matrix4()}
 surface.onBeforeRender=function(renderer,scene,camera){
  planar.value=surface.userData.planar
  if(!planar.value)return
  let source=camera
  if(surface.geometry===detail){
   expanded.matrixWorld=camera.matrixWorld
   expanded.far=camera.far;expanded.viewport=camera.viewport
   const p=expanded.projectionMatrix.copy(camera.projectionMatrix).elements
   // Bias the extra field toward the near shore, where the wave
   // occupies the largest angle. Keep the distant shore in frame.
   p[0]*=.66;p[5]*=.59;p[9]-=.39
   source=expanded
  }
  // Don't leave a second, flat reflection behind a ray-traced floe.
  const visible=floes.obj.visible
  if(trace.value)floes.obj.visible=false
  try{reflect.call(this,renderer,scene,source)}
  finally{floes.obj.visible=visible}
 }
 return surface
}
