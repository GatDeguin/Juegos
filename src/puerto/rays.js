import * as T from 'three'

// World-space hybrid tracer. The rasterizer supplies the actual skinned and
// normal-mapped first hit. The secondary scene has at most twelve capsules
// per boxer. All distances incl. origin bias are in world units (metres).
const capacity=24
// Dimensionless fits to integrated area visibility. See test-pulso-luz.mjs.
export const lightFit={
  shadow:[.2638,1.1913,.1536,.0763],
  contour:[.2474,1.1754,.1256,.083],
  planar:[1.1856,.7304,.0152],
  specular:[1.1533,1.0186,0],
  bounce:[.5423,2.5798,.2607],
  ambient:[1.0666,.7079]
}
const common=`
uniform int rtCount;
uniform vec4 rtA[${capacity}], rtB[${capacity}];
uniform vec4 rtPanel[6], rtAcross[6], rtUp[6];
uniform vec4 rtRadiance[4];
uniform int rtVenue;
uniform bool rtFull;

// Distance to first entry of a ray into a capped cylinder. The cap test
// also covers axial rays and zero length segments (spheres).
float rtHit(vec3 a,vec3 ba,float h,float r,vec3 rd){
  float m=dot(rd,ba), n=dot(a,ba), z=dot(a,rd);
  float k=h-m*m, b=h*z-n*m;
  float s=dot(a,a)-r*r, c=h*s-n*n;
  float disc=b*b-k*c;
  if(k>1e-7 && disc>=0.){
    float d=(b-sqrt(disc))/k;
    float y=d*m-n;
    if(d>0. && y>=0. && y<=h)return d;
  }
  float first=100.;
  for(int j=0;j<2;j++){
    float dz=dot(a,rd);
    float q=dz*dz-dot(a,a)+r*r;
    if(q>=0. && dz>0.){
      float t=dz-sqrt(q);
      if(t>0.)first=min(t,first);
    }
    a+=ba;
  }
  return first;
}

// Visibility of an extended source. Intersect a cone around its central
// ray with the capsule silhouette, broadening the edge with separation.
float rtBlocked(vec3 a,vec3 axis,float h,float r,vec3 rd,float spread,vec4 shape){
  float z=dot(rd,a),d=dot(rd,axis);
  float u=clamp((z*d-dot(a,axis))/max(h-d*d,1e-7),0.,1.);
  vec3 delta=a+axis*u;
  float depth=dot(rd,delta);
  if(depth<=0.)return 0.;
  vec3 perp=delta-depth*rd;
  float w=depth*spread;
  float dist2=dot(perp,perp);
  if(rtFull){
    // Integrate the cylinder's projected length on either side of the
    // nearest point, not just the disk at that point. This retains a
    // forearm's silhouette when the light is wider than its diameter.
    float small=min(w,r),big=max(w,r);
    float mid=big-shape.z*small*small/big;
    float edge=small*shape.y+shape.w*(w-small);
    if(dist2>=(mid+edge)*(mid+edge))return 0.;
    float s=r/w,len=sqrt(max(0.,h-d*d))/w;
    float span=min(1.,u*len)+min(1.,(1.-u)*len);
    float area=min(1.,s*(s+shape.x*span));
    return area*(1.-smoothstep(mid-edge,mid+edge,sqrt(dist2)));
  }
  float width=.009+w;
  float outer=r+width;
  if(dist2>=outer*outer)return 0.;
  float coverage=1.-smoothstep(r-width,r+width,sqrt(dist2));
  float fill=min(1.,r/width);
  return coverage*fill*fill*smoothstep(.0,r*.82,depth);
}
const vec4 rtShadowFit=vec4(${lightFit.shadow});
const vec4 rtContourFit=vec4(${lightFit.contour});
const vec3 rtBounceFit=vec3(${lightFit.bounce});
const vec2 rtUnionFit=vec2(${lightFit.ambient});

float rtMapWeight(vec4 coord,float blend){
  #if RT_GROUND == 1
    if(rtFull&&rtCount>0){
      // The directional map ends inside the ropes. Fade its contribution
      // before that border, leaving the area-light estimate continuous.
      vec2 uv=coord.xy/coord.w;
      vec2 edge=min(uv,1.-uv);
      return blend*smoothstep(.001,.058,min(edge.x,edge.y));
    }
  #endif
  return 1.;
}

vec3 rtTint(float kind){
  if(kind<.5)return vec3(.58,.255,.148); // arms / head
  if(kind<1.5)return vec3(.022,.075,.42);
  if(kind<2.5)return vec3(.52,.028,.021);
  if(kind<3.5)return vec3(.29,.042,.03);
  return vec3(.035,.022,.018);
}

// Analytic luminous rectangles in the same coordinate frame as the rig.
// Integrate a rough reflection footprint instead of point-sampling the edges.
vec3 rtLamps(vec3 ro,vec3 rd,float spread,float limit){
  vec3 L=vec3(0.);
  #if RT_GROUND == 1
    const vec3 slope=vec3(${lightFit.planar});
  #else
    const vec3 slope=vec3(${lightFit.specular});
  #endif
  for(int i=0;i<6;i++){
    if(rtVenue>0 && i>=2 && i<4)continue;
    vec4 panel=rtPanel[i],u=rtAcross[i],v=rtUp[i];
    vec3 N=cross(u.xyz,v.xyz);
    float facing=dot(rd,N);
    if(facing>-.001)continue;
    float t=dot(panel.xyz-ro,N)/facing;
    if(t<=0. || t>=limit)continue;
    vec3 p=ro+t*rd-panel.xyz;
    vec2 uv=vec2(dot(p,u.xyz),dot(p,v.xyz));
    vec2 size=vec2(u.w,v.w);
    float w=.018+spread*t;
    vec2 hit;
    if(rtFull){
      // Project the reflected cone onto both panel axes. Integrate from
      // the near edge to the far edge, retaining energy when the rectangle
      // is smaller than the footprint (rough canvas and distant lamps).
      vec2 tilt=vec2(dot(rd,u.xyz),dot(rd,v.xyz))/facing;
      vec2 width=(slope.x*spread*t+slope.z)*sqrt(1.+slope.y*tilt*tilt);
      hit=smoothstep(-width,width,size-uv)-smoothstep(-width,width,-size-uv);
    }else hit=smoothstep(-w,w,size-abs(uv))*min(vec2(1.),size/w);
    float cells=1.;
    if(rtVenue==0 && i<4){
      vec2 grid=abs(fract((uv/size*.5+.5)*vec2(8.,3.))-.5);
      cells=1.-.52*smoothstep(.27,.49,max(grid.x,grid.y))*(1.-smoothstep(.03,.18,w));
    }
    vec3 color=vec3(1.,.635,.312);
    if(rtVenue==0&&i<4)color=rtRadiance[i].rgb*rtRadiance[i].a;
    if(i>=4)color=i==4?vec3(1.,.87,.72):vec3(.69,.79,1.);
    if(rtVenue==2 && i<2){
      float sun=length(rd-normalize(vec3(.49,.096,-1.)));
      color+=vec3(2.1,1.17,.5)*(1.-smoothstep(.0,spread+.055,sun));
    }
    L+=color*(hit.x*hit.y*cells*panel.w);
  }
  return L;
}

void rtTrace(vec3 ro,vec3 n,vec3 eye,float rough,out vec4 shade,out vec3 spec,out vec3 bounce){
  shade=vec4(1.);
  spec=vec3(0.);
  bounce=vec3(0.);
  #if NUM_DIR_LIGHTS >= 2
  if(rtCount==0)return;
  vec3 key=directionalLights[0].direction*mat3(viewMatrix);
  vec3 rim=directionalLights[1].direction*mat3(viewMatrix);
  #if RT_GROUND == 1
    // The cloth and the rubber both rest on y=0. Intersect the reflected
    // eye ray with the actual panels, scattering it through a footprint
    // that widens with source distance. Preserve weave and tile relief
    // without letting one noisy texel swing the reflection off the plane.
    n=normalize(mix(vec3(0.,1.,0.),n,rtVenue==0?.4:.55));
    float footprint=rtVenue==0?.188+.31*rough*rough:.114+.172*rough*rough;
  #else
    float footprint=(RT_GLOSS==1?.033:.16)+.49*rough*rough;
  #endif
  vec3 rd=reflect(-eye,n);
  ro+=n*.006;
  bool glossy=RT_GLOSS==1 || (rtFull && rough<.79);
  float first=100.,kind=0.,nearby=0.,weight=0.,total=0.;
  vec4 reflection=vec4(0.);
  vec2 blocked=vec2(0.);
  for(int i=0;i<${capacity};i++){
    if(i>=rtCount)break;
    vec4 start=rtA[i],end=rtB[i];
    vec3 a=start.xyz-ro,axis=end.xyz-start.xyz;
    float h=dot(axis,axis),r=start.w;
    float at=clamp(-dot(a,axis)/max(h,1e-7),0.,1.);
    vec3 nearest=a+at*axis;
    // Suppress self hits on slightly undersized or bent proxy shapes.
    float d2=dot(nearest,nearest);
    float facing=dot(n,nearest);
    if(d2<=r*r || facing<-.52*r)continue;
    float cover=smoothstep(r*r,1.36*r*r,d2)*smoothstep(-.52*r,.05*r,facing);
    if(dot(n,key)>0.){
      vec3 caster=a,span=axis;
      float extent=h;
      #if RT_GROUND == 1
        if(rtFull&&end.w==3.&&r>.29&&h>.01){
          // The heavy bag has a flat end, not the hemispherical tip of a
          // limb. Match the length of its projected cap along the key ray.
          float axisLen=sqrt(h);
          float t=min(1.,abs(dot(axis,key))/axisLen);
          vec3 extra=axis*(r/axisLen)*(1.-sqrt((1.-t)/(1.+t)));
          caster-=extra;span+=2.*extra;extent=dot(span,span);
        }
      #endif
      blocked.x=max(blocked.x,cover*rtBlocked(caster,span,extent,r,key,rtVenue==0?.175:.062,rtShadowFit));
    }
    if(dot(n,rim)>0.)blocked.y=max(blocked.y,cover*rtBlocked(a,axis,h,r,rim,.215,rtShadowFit));
    if(d2<.38 && facing>0.){
      float inv=inversesqrt(d2);
      float radius=r*inv,c=facing*inv;
      float k=radius*radius*c;
      if(rtFull){
        // Approximate the cosine-weighted projected solid angle. The two
        // visible lengths saturate independently as a surface approaches.
        float axial=dot(axis,nearest)*inv;
        vec2 reach=vec2(at,1.-at)*(sqrt(max(0.,h-axial*axial))*inv);
        float span=dot(reach,inversesqrt(1.+rtBounceFit.y*reach*reach));
        float area=radius*radius+rtBounceFit.x*radius*span*(1.-radius*radius);
        k=min(1.,area*(c+rtBounceFit.z*radius*(1.-c)))*(1.-smoothstep(.24,.38,d2));
      }
      k*=cover;
      nearby=max(nearby,k);
      total+=k;
      bounce+=k*rtTint(end.w);
    }
    if((glossy||RT_GROUND==1)&&max(dot(rd,a),dot(rd,a+axis))>0.){
      if(rtFull){
        // Blend partial silhouettes. A reflected glove can pass in front
        // of the bag without switching the whole lobe from one to the other.
        float amount=cover*rtBlocked(a,axis,h,r,rd,footprint,
          RT_GROUND==1?rtShadowFit:rtContourFit);
        if(amount>0.){
          reflection+=amount*vec4(rtTint(end.w),1.);
          weight=max(weight,amount);
        }
      }else if(RT_GROUND==0){
        float t=rtHit(a,axis,h,r,rd);
        if(t<first){first=t;kind=end.w;weight=cover;}
      }
    }
  }
  shade.xy=1.-blocked*vec2(rtVenue==0?.68:.87,.81);
  #if RT_GROUND == 1
    if(rtFull){
      // A weighted sum of map and area visibility, expressed as the
      // intensity of Three's shadow lookup. Multiplying the two masks
      // directly loses the entire penumbra inside the hard shadow.
      float blend=rtVenue==0?.62*smoothstep(.0,.085,blocked.x):
        mix(.52,.9,smoothstep(.1,.7,blocked.x));
      shade.x=1.-blend*blocked.x;
      shade.z=(1.-blend)/shade.x;
    }
  #endif
  if(rtFull){
    // The overlapping elbows and forearms share part of the hemisphere.
    // Use the same covered fraction to bound indirect loss and colour gain.
    float rest=max(0.,total-nearby);
    nearby=min(1.,nearby+rtUnionFit.x*rest*(1.-nearby)/(1.+rtUnionFit.y*rest));
    bounce*=nearby/max(.0001,total);
    shade.w=1.-nearby*.64;
    shade.xy*=1.-nearby*.14;
  }else shade.xy*=1.-nearby*.37;
  bounce*=.12;
  vec3 reflected=reflection.rgb/max(reflection.a,.0001);
  #if RT_GROUND == 1
    float graze=1.-clamp(dot(eye,n),0.,1.);
    float f=.032+.205*graze*graze*graze*graze*graze;
    vec3 panels=rtLamps(ro,rd,footprint,100.);
    vec3 incoming=mix(panels,reflected,weight*.84);
    float sheen=rtVenue==0?.21*(1.-.82*rough):.29*(1.-.72*rough);
    spec=incoming*(f*sheen*(1.-nearby*.57));
  #else
  if(glossy){
    // Skin and woven fabric have a wider specular lobe than sealed leather.
    // Fade the last part of that lobe instead of cutting across a sweat patch.
    vec3 incoming=rtLamps(ro,rd,footprint,mix(100.,first,smoothstep(0.,.65,weight)));
    if(rtFull)incoming=mix(incoming,reflected*.92,weight);
    else if(first<90.)incoming+=rtTint(kind)*(weight*.92/(1.+first*first*3.));
    float f=.045+.37*pow(1.-clamp(dot(eye,n),0.,1.),5.);
    spec=incoming*f*(1.-rough*.84);
    if(RT_GLOSS==0)spec*=.48*(1.-smoothstep(.48,.79,rough));
  }
  #endif
  #endif
}
`

// Modify only the two relevant direct-light terms before BRDF evaluation.
// Existing shadow maps retain small details such as laces and equipment.
const direction='getDirectionalLightInfo( directionalLight, directLight );'
const lighting=T.ShaderChunk.lights_fragment_begin.replace(direction,`${direction}
  #if UNROLLED_LOOP_INDEX == 0
    directLight.color *= rtShadow.x;
  #elif UNROLLED_LOOP_INDEX == 1
    directLight.color *= rtShadow.y;
  #endif`).replace('directionalLightShadow.shadowIntensity,',
    'directionalLightShadow.shadowIntensity*rtMapWeight(vDirectionalShadowCoord[ i ],rtShadow.z),')

function integrate(shader,uniforms,gloss,ground){
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=shader.fragmentShader
    .replace('void main() {', '#define RT_GLOSS '+Number(gloss)+'\n#define RT_GROUND '+Number(ground)+'\n'+common+'\nvoid main() {')
    .replace('#include <lights_fragment_begin>',`
      vec4 rtShadow;
      vec3 rtSpec,rtBounce;
      vec3 rtView=vViewPosition*mat3(viewMatrix);
      rtTrace(cameraPosition-rtView,normal*mat3(viewMatrix),normalize(rtView),
        clamp(roughnessFactor,.1,1.),rtShadow,rtSpec,rtBounce);
      ${lighting}`)
    .replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse*=rtShadow.w;
      reflectedLight.indirectSpecular*=mix(1.,rtShadow.w,roughnessFactor);`)
    .replace('#include <opaque_fragment>',`
      outgoingLight+=rtSpec+rtBounce*diffuseColor.rgb;
      #include <opaque_fragment>`)
}

const slots=n=>({value:Array.from({length:n},()=>new T.Vector4())})
const hooked=new WeakMap()
// Cloning a shared prop must not duplicate a lighting pass that was
// already installed on its source by an earlier fighter.
export function cloneUnlitHook(source){
  const copy=source.clone()
  copy.onBeforeCompile=hooked.get(source)?.compile??source.onBeforeCompile
  return copy
}
export class BoxingRays {
  constructor(renderer){
    this.supported=renderer.capabilities.isWebGL2 && renderer.capabilities.maxFragmentUniforms>=192
    this.u={rtCount:{value:0},rtA:slots(capacity),rtB:slots(capacity),
      rtPanel:slots(6),rtAcross:slots(6),rtUp:slots(6),rtRadiance:slots(4),rtFull:{value:false},rtVenue:{value:0}}
    this.a=new T.Vector3()
    this.b=new T.Vector3()
    this.axis=new T.Vector3()
    // Forward softboxes of the HDR studio probe, outside the POV frustum.
    // The normals point down and toward the centre of the canvas.
    for(const i of [4,5]){
      const s=i===4?-1:1
      this.u.rtPanel.value[i].set(2.4*s,3.9,3.55,i===4?6:4.2)
      this.u.rtAcross.value[i].set(-.8,0,.6*s,1.13)
      this.u.rtUp.value[i].set(-.36*s,.8,-.48,.4)
    }
  }
  receive(mat,gloss=false,ground=false){
    if(!this.supported||!mat?.isMeshStandardMaterial)return
    const existing=hooked.get(mat)
    if(existing){existing.uniforms=this.u;return}
    const bind={uniforms:this.u,compile:mat.onBeforeCompile}
    hooked.set(mat,bind)
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'|pulso-rt-'+Number(gloss)+'-'+Number(ground)
    mat.onBeforeCompile=function(shader,r){
      compile.call(this,shader,r)
      integrate(shader,bind.uniforms,gloss,ground)
    }
    mat.needsUpdate=true
  }
  begin(w,quality,playing){
    const u=this.u,mode=w.rayMode??1
    u.rtCount.value=0
    this.enabled=this.supported && playing && mode!==0 && (quality>0||mode===2)
    u.rtFull.value=quality===2||mode===2
    u.rtVenue.value=w.inGym?(w.harbor?2:1):0
    if(!this.enabled)return
    if(this.arena!==w.arena){
      this.arena=w.arena
      this.receive(w.arena.canvasMat,false,true)
    }
    if(w.inGym){
      for(let i=0;i<2;i++){
        const port=w.harbor
        u.rtPanel.value[i].set(port?2.16+i*2.39:1.79+i*2.62,port?1.965:2.694,-4.922,port?4:3)
        u.rtAcross.value[i].set(1,0,0,port?1.195:1.12)
        u.rtUp.value[i].set(0,1,0,port?1.87:1.24)
      }
    }else for(const [i,lamp] of w.arena.emitters.entries()){
      lamp.updateWorldMatrix(true,false)
      const m=lamp.matrixWorld,e=m.elements
      // Surface emission and reflected light share one value. Ringside
      // updates this vector after staging, before the draw on this frame.
      u.rtRadiance.value[i]=lamp.userData.radiance??=new T.Vector4(.6,.86,1,1)
      u.rtPanel.value[i].set(e[12],e[13],e[14],i%2?4:7)
      const x=this.axis.setFromMatrixColumn(m,0).normalize()
      u.rtAcross.value[i].set(x.x,x.y,x.z,.908*lamp.scale.x)
      const y=this.axis.setFromMatrixColumn(m,1).normalize()
      u.rtUp.value[i].set(y.x,y.y,y.z,.3535*lamp.scale.y)
    }
  }
  add(a,b,r,kind=0){
    const u=this.u,i=u.rtCount.value
    if(!this.enabled || i>=capacity)return
    u.rtA.value[i].set(a.x,a.y,a.z,r)
    u.rtB.value[i].set(b.x,b.y,b.z,kind)
    u.rtCount.value++
  }
  local(root,a,b,r,kind=0){
    this.add(this.a.copy(a).applyMatrix4(root.matrixWorld),this.b.copy(b).applyMatrix4(root.matrixWorld),r,kind)
  }
  mitt(group,kind){
    group.updateWorldMatrix(true,false)
    const m=group.matrixWorld
    const scale=this.axis.setFromMatrixColumn(m,0).length()
    this.add(this.a.set(0,.024,0).applyMatrix4(m),this.b.set(0,.088,0).applyMatrix4(m),.076*scale,kind)
  }
  cameraHands(gloves){
    if(!this.enabled||!gloves)return
    for(const {root,hand,joint} of gloves){
      if(!root.visible)continue
      this.mitt(hand,1)
      if(joint)this.add(this.a.setFromMatrixPosition(root.matrixWorld),this.b.copy(joint).applyMatrix4(root.matrixWorld),.065)
    }
  }
}
