import * as T from 'three'
import {lightGLSL} from './optics.js'
import {patterns} from './patterns.js'
import {surface} from './surface.js'

const vertex=`
varying vec3 P,N,C;
#ifdef BAIT
  varying vec3 flankPoint;
#endif
uniform float time,travel;
uniform sampler2D detail;
#ifdef REEF
  attribute float region;
  varying float type;
  uniform vec4 wreck;
#endif
#ifdef FOLIAGE
  varying vec2 bladeUV;
#endif
#if defined(FISH) || defined(RAY)
  attribute float flank;
  varying vec3 skinUV;
#endif
#ifdef FISH
  attribute float fan;
#endif
#ifdef CLOWN
  uniform vec4 traits;
#endif
#ifdef TURTLE
  attribute float joint;
#endif
void main(){
  vec3 p=position;
  vec3 normalLocal=normal;
  C=color;
  #ifdef BAIT
    flankPoint=position;
    float seed=float(gl_InstanceID)*2.4;
    float beat=time*(10.6+1.7*sin(seed))+seed+p.x*22.;
    float bend=max(0.,.048-p.x);
    p.z+=bend*.24*sin(beat);
    if(bend>0.)normalLocal.x-=.24*(22.*bend*cos(beat)-sin(beat))*normal.z;
    p=(instanceMatrix*vec4(p,1.)).xyz;
    normalLocal=mat3(instanceMatrix)*normalLocal;
    C*=instanceColor;
  #endif
  #ifdef REEF
    type=region;
    vec3 anchor=(modelMatrix*vec4(p,1.)).xyz-vec3(0.,0.,travel);
    if(type<1.5){
      float rough=texture2D(detail,(anchor.xz+anchor.y*.61)*.31).b-.5;
      if(type>.5)p+=normal*(.26*rough);
      else {
        if(wreck.w>0.){
          vec3 offset=(modelMatrix*vec4(p,1.)).xyz-wreck.xyz;
          float edge=length(max(abs(offset.xz)-vec2(1.26,.83),vec2(0.)));
          float drift=.044+.018*sin(16.*offset.z+sin(offset.x*5.));
          p.y+=(drift-offset.y)*(1.-smoothstep(.01,1.21,edge));
        }
        p.y+=.085*rough;
      }
    }
    if(type>2.5&&type<3.5){
      float lift=smoothstep(-4.39,-3.26,p.y);
      p.x+=lift*.086*sin(time*1.53+p.y*1.67+anchor.z*.87+p.x*.49);
    }
    if(type>5.5)p.z+=.071*sin(time*1.4+1.7*p.x+1.12*p.y);
  #endif
  #ifdef FOLIAGE
    bladeUV=uv;
    p=(instanceMatrix*vec4(p,1.)).xyz;
    float bend=sin(time*1.53+(p.z+modelMatrix[3].z-travel)*.87+p.x*.49+uv.y*1.6);
    p.x+=uv.y*uv.y*(.15+.18*bend);
    p.z+=uv.y*.075*sin(time*1.6+p.x);
    normalLocal=normalize(mat3(instanceMatrix)*normal-vec3(0.,bend*.25*uv.y,0.));
    C*=instanceColor;
  #endif
      #ifdef FISH
        skinUV=vec3(position.xy/vec2(1.28,.96)+.5,flank);
        #ifdef CLOWN
        float cycle=time*traits.y+traits.x;
        #else
        // Vary the cadence without splitting each species' shared material.
        float size=length(modelMatrix[0].xyz);
        float cycle=time*(10.6-6.5*size)+size*31.;
        #endif
        if(fan!=0.){
          // Sweep back on the power stroke and feather the membrane on recovery.
          float side=sign(fan),phase=.69*cycle+.48*side;
          float angle=side*(.31+.45*sin(phase));
          mat2 stroke=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
          vec2 joint=vec2(.199,fan);
          p.xz=joint+stroke*(p.xz-joint);
          normalLocal.xz=stroke*normalLocal.xz;
          float tilt=.32*cos(phase);
          mat2 feather=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt));
          p.xy=vec2(.199,.014)+feather*(p.xy-vec2(.199,.014));
          normalLocal.xy=feather*normalLocal.xy;
        }
        // Travel from the shoulder to the tail. The normal follows the local
        // derivative so the caustic highlights stay attached to the flank.
        float beat=cycle+4.55*p.x;
        float reach=max(0.,.3-p.x),gain=.245*sqrt(reach);
        p.z+=reach*gain*sin(beat);
        normalLocal.x-=gain*(4.55*reach*cos(beat)-1.5*sin(beat))*normalLocal.z;
      #endif
      #ifdef RAY
        skinUV=vec3(position.xz/vec2(4.4,2.4)+.5,flank);
        // Integrate the wing tangent from a stable shoulder to a trailing flexible tip.
        float cycle=time*1.96+.22*sin(time*.81);
        float span=max(0.,abs(p.x)-.46);
        if(span>0.){
          vec2 arc=vec2(0.);
          float phase=cycle-.055+p.z*.97;
          float angle=0.;
          for(int i=0;i<6;i++){
            float d=span*(float(i)+.5)/6.;
            angle=(.075+1.12*sin(phase-1.16*d))*smoothstep(0.,1.32,d);
            arc+=vec2(cos(angle),sin(angle))*(span/6.);
          }
          float side=sign(p.x);
          p.xy=vec2(side*(.46+arc.x-p.y*sin(angle)),arc.y+p.y*cos(angle));
          normalLocal.xy=mat2(cos(angle),side*sin(angle),-side*sin(angle),cos(angle))*normalLocal.xy;
        }
        // Flex the back behind the head. The whip continues the same delayed wave.
        float back=max(0.,.65-p.z),tail=max(0.,-1.-p.z);
        float wave=cycle-back*1.34;
        float amp=.11*back*back/(1.+back);
        p.y+=amp*sin(wave);
        normalLocal.z+=(.11*back*(2.+back)/((1.+back)*(1.+back))*sin(wave)
                        -1.34*amp*cos(wave))*normalLocal.y;
        p.x+=tail*tail*.063*sin(1.65*time-1.43*tail);
      #endif
      #ifdef TURTLE
        if(joint>.5){
          bool hind=joint>1.5;
          float side=sign(p.x);
          vec2 pivot=vec2(side*(hind?.365:.451),-.076);
          float span=abs(p.x-pivot.x);
          float cycle=2.11*time-.85*span+.14*side;
          float angle=hind?.19*sin(cycle+1.7):.14+.65*sin(cycle)+.076*sin(cycle*2.);
          mat2 swing=mat2(cos(angle),side*sin(angle),-side*sin(angle),cos(angle));
          p.xy=pivot+swing*(p.xy-pivot);
          p.z+=span*.155*cos(cycle);
          normalLocal.xy=swing*normalLocal.xy;
        }
      #endif

  #ifdef TIBURON
    float back=max(0.,.65-p.x);
    float cycle=4.17*time-2.94*back+.16*sin(time);
    float swing=sin(cycle);
    p.z+=.067*back*back*swing;
    normalLocal.x+=.067*back*(2.*swing-2.94*back*cos(cycle))*normalLocal.z;
    p.y+=.055*max(0.,abs(p.z)-.215)*sin(cycle+1.83);
  #endif
  #ifdef PULPO
    float r=length(p.xz);
    float tip=smoothstep(.39,.94,r);
    float cycle=1.9*time+5.*r+sin(3.*atan(p.z,p.x+.00001));
    p.xz+=vec2(-p.z,p.x)*.089*tip*sin(cycle);
    p.y+=.046*tip*cos(cycle);
    float mantle=smoothstep(.32,.79,p.y)*(1.-smoothstep(.01,.24,p.z));
    p.xz*=1.+.095*mantle*sin(time*2.28);
    p.y+=.038*mantle*cos(time*2.28);
    C*=1.+.105*sin(2.*time+position.y*8.+position.x*3.);
  #endif
  P=(modelMatrix*vec4(p,1.)).xyz;
  N=mat3(modelMatrix)*normalLocal;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

// Single scattering with wavelength-dependent transmission and denser water near the bottom.
export const medium=`
uniform float time,travel,deep,level;
uniform sampler2D wave,detail;
vec3 waterColor(vec3 d){
  float up=smoothstep(-.61,.68,d.y);
  vec3 cold=mix(vec3(.002,.037,.07),vec3(.002,.009,.043),deep);
  vec3 sunlit=mix(vec3(.014,.394,.58),vec3(.013,.098,.223),deep);
  return mix(cold,sunlit,up*up);
}
vec3 absorb(vec3 light,vec3 p){
  vec3 dir=p-cameraPosition;
  float distance=length(dir);
  float depth=max(0.,level-.5*(p.y+cameraPosition.y));
  float path=distance*(1.+.019*depth+.28*exp(-.42*max(0.,p.y+4.6)));
  vec3 trans=exp(-vec3(.092,.047,.038)*path*min(1.,.22+path*.029));
  vec3 fog=waterColor(normalize(dir));
  return mix(fog,light,trans);
}`

const pigment=`
varying vec3 C,N,P;
#ifdef BAIT
  varying vec3 flankPoint;
#endif
#ifdef REEF
  varying float type;
#endif
#ifdef FOLIAGE
  varying vec2 bladeUV;
  uniform sampler2D frond;
#endif
#if defined(FISH) || defined(RAY)
  uniform sampler2D skin;
  varying vec3 skinUV;
#endif
#ifdef CLOWN
  uniform vec4 traits;
#endif
vec3 albedo(){
  vec3 c=C;
  #ifdef FOLIAGE
    vec4 leaf=texture2D(frond,bladeUV);
    if(leaf.a<.47)discard;
    c*=leaf.rgb;
  #endif
  #ifdef CLOWN
    // Vary the three bars in rest coordinates. The eye, mouth and gill stay put.
    vec2 uv=skinUV.xy;
    vec2 q=(uv-.5)*vec2(1.28,.96);
    float bar=q.x<-.28?-.45:q.x<.126?-.055:.252;
    float d=q.x-bar;
    float width=traits.z*.28*cos(13.*bar+traits.x);
    float arc=.017*sin(traits.x+q.y*12.+bar*17.)+.003*sin(q.y*28.+traits.x);
    uv.x+=(d*width+arc)*(1.-smoothstep(.058,.121,abs(d)))/1.28;
    c=mix(c,texture2D(skin,uv).rgb,skinUV.z);
    float orange=smoothstep(.18,.56,c.r-c.b);
    c*=mix(vec3(.97,.99,1.),vec3(.955+.045*traits.w,.96+.25*traits.w,1.),orange);
  #elif defined(FISH)
    c=mix(c,texture2D(skin,skinUV.xy).rgb,skinUV.z);
  #endif
  #ifdef RAY
    c*=mix(vec3(1.),texture2D(skin,skinUV.xy).rgb,skinUV.z);
  #endif
  return pow(max(vec3(.003),c),vec3(2.12));
}`
const depthPass=pigment+`
uniform vec3 toSun;
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  gl_FragColor=vec4(albedo()*max(.0,dot(n,toSun)),1.);
}`
const shading=lightGLSL+medium+pigment+`
uniform bool mirrorPass;
uniform sampler2D stone;
uniform vec4 lamps[3];
#ifdef REEF
  uniform vec4 wreck;
#endif
const float pi=3.14159265;
vec3 fresnel(float cosine,vec3 f0){
  return f0+(1.-f0)*pow(max(0.,1.-cosine),5.);
}
// Cook-Torrance microfacets, GGX distribution and Schlick-Smith masking.
vec3 brdf(vec3 c,vec3 n,vec3 v,float rough,float metal){
  vec3 h=normalize(toSun+v);
  float nv=max(.025,dot(n,v)),nl=max(0.,dot(n,toSun));
  float nh=max(.001,dot(n,h));
  float a=rough*rough;
  float f=1.+nh*nh*(a*a-1.);
  float distribution=a*a/(pi*f*f);
  float k=(rough+1.)*(rough+1.)*.125;
  float geometry=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));
  vec3 spec=fresnel(max(0.,dot(h,v)),mix(vec3(.025),c,metal));
  return nl*((1.-spec)*(1.-metal)*c/pi+spec*distribution*geometry);
}
void main(){
  if(mirrorPass&&P.y>level+.07)discard;
  vec3 c=albedo(),v=normalize(cameraPosition-P);
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  vec3 world=P-vec3(0.,0.,travel);
  float rough=.4,metal=.0,sss=.09;
  vec3 emission=vec3(0.);
  #ifdef REEF
    vec3 blend=pow(abs(n),vec3(4.));
    blend/=max(.001,blend.x+blend.y+blend.z);
    vec3 uvw=world*(type<.5?.42:type<1.5?.289:type<3.5?1.8:2.48);
    uvw.y*=type<1.5?1.38:1.;
    vec4 a=texture2D(stone,uvw.zy),b=texture2D(stone,uvw.xz),d=texture2D(stone,uvw.xy);
    vec4 map=a*blend.x+b*blend.y+d*blend.z;
    vec3 perturb=vec3(0.,a.g-.5,a.r-.5)*blend.x+vec3(b.r-.5,0.,b.g-.5)*blend.y+
      vec3(d.r-.5,d.g-.5,0.)*blend.z;
    n=normalize(n+perturb*(type<.5?.24:type<1.5?1.79:type<3.5?.56:1.26));
    rough=clamp(.96-.55*map.b,.42,.97);
    if(type<.5){
      float sand=texture2D(wave,uvw.xz*2.61).b;
      c*=(.77+sand*.39)*(.72+.55*map.b);
      float trail=abs(P.x+.72*sin(world.z*.29)+.65*sin(world.z*.12));
      c*=mix(vec3(1.,.93,.88),vec3(.39,.58,.49),smoothstep(1.,4.7,trail+1.7*(map.a-.5)));
      sss=.0;
    }else if(type<1.5){
      vec2 flow=vec2(world.x+world.z*.68,world.y+world.z*.44);
      vec4 grain=texture2D(stone,flow*1.28);
      float mixfield=texture2D(detail,.11*flow+map.a*.063).b;
      float life=smoothstep(.33,.74,mixfield+.15*n.y+.55*(grain.a-.5));
      vec3 lime=mix(c*vec3(.71,.85,.89),vec3(.49,.395,.236),smoothstep(.33,.79,map.a));
      vec3 moss=mix(vec3(.275,.065,.10),vec3(.096,.238,.126),smoothstep(-.5,.78,n.y+.38*map.b));
      c=mix(lime,moss,life);
      c*=clamp(.62+1.7*(map.b-.38)+.87*(grain.b-.52),.13,1.84);
      n=normalize(n+vec3(grain.r-.5,grain.g-.5,.0)*.59);
      sss=.0;
    }else{
      sss=type>2.5&&type<3.5?.42:.29;
      c*=clamp(.94+1.52*(map.b-.55),.27,1.56);
      if(type>3.5){
        vec4 pores=texture2D(stone,(world.xy+world.z*vec2(.438,.75))*4.3);
        float holes=smoothstep(.19,.44,pores.b);
        c*=.38+.67*holes;
        c+=.108*smoothstep(.68,.9,pores.a)*vec3(.82,.84,.72);
      }
      float coral=step(3.5,type)+1.-step(2.5,type);
      c*=1.+.31*coral;
      emission=c*(deep*max(.0,C.b-.58)*1.6+coral*(.11+.14*deep)+.18*step(5.5,type));
    }
  #endif
  #ifdef FOLIAGE
    rough=.49;
    sss=.65;
  #endif
  #ifdef FISH
    rough=.29;
    metal=.06;
    sss=mix(.31,.095,skinUV.z);
    c=mix(c,vec3(.037,.126,.145),.065);
  #endif
  #ifdef TIBURON
    rough=.34;
    sss=.105;
  #endif
  #if defined(CALIZA) || defined(PULPO)
    vec4 mottle=texture2D(stone,(world.xy+world.z*vec2(.53,.71))*.52);
    #ifdef PULPO
      rough=.49;
      sss=.24;
      n=normalize(n+(mottle.rga-.5)*.25);
    #else
      rough=.84;
      c*=.32+1.15*mottle.b;
      n=normalize(n+(mottle.rga-.5)*.98);
    #endif
  #endif
  #ifdef TURTLE
    rough=.48;
    sss=.19;
  #endif
  #ifdef BAIT
  {
    // Hilera lateral de escamas en reposo, antes del batido de cola.
    vec2 p=flankPoint.xy;
    float side=abs(flankPoint.z);
    float edge=smoothstep(.005,.019,side)*(1.-smoothstep(.039,.059,p.x));
    float lateral=abs(p.y-.056*p.x+.002);
    float line=1.-smoothstep(.0007,.003+fwidth(lateral),lateral);
    float gill=abs(p.x-.046+7.*p.y*p.y);
    float plate=1.-smoothstep(.0006,.0026+fwidth(gill),gill);
    float row=p.y*171.;
    vec2 cell=vec2(p.x*116.+.5*floor(row),row);
    float flake=length(fract(cell)-.5);
    float fade=1.-smoothstep(.001,.006,length(fwidth(p)));
    float scale=(smoothstep(.23,.49,flake)-.5)*fade;
    c*=1.+edge*(.28*scale-.37*line-.48*plate);
    c+=vec3(.062,.135,.16)*edge*pow(1.-min(1.,abs(dot(n,v))),2.);
    rough=.242+.09*scale;
    metal=.265;
    sss=.19;
    emission=c*.037;
  }
  #endif
  float direct=1.;
  vec3 bounce=vec3(0.);
  if(!mirrorPass)bounce=sunlight(P,n,direct);
  vec2 uv=(world.xz-world.y*toSun.xz/toSun.y)*.092;
  float shift=texture2D(wave,uv*.78+time*.014).g;
  float c1=texture2D(wave,uv+.105*shift+vec2(.024,.018)*time).r;
  float c2=texture2D(wave,uv*1.18-.142*shift-time*.018).r;
  float net=pow(max(0.,c1+.78*c2),1.55)*(.55+.8*shift);
  float depth=max(.0,level-P.y);
  vec3 radiance=vec3(5.6,4.75,4.3)*exp(-depth*vec3(.056,.036,.024));
  float ripple=net*1.72*exp(-.049*max(.0,depth-5.))*(1.-.21*deep);
  float mottled=.53+.55*shift;
  vec3 diffuse=mix(vec3(.051,.058,.081),vec3(.28,.4,.49),.5+.5*n.y)*(.98-.39*deep);
  vec3 rgb=c*(diffuse+bounce+vec3(.052,.054,.068));
  rgb+=radiance*direct*(mottled+ripple*.98)*brdf(c,n,v,rough,metal);
  // Wrapped diffuse and a forward transmission lobe for thin, backlit tissue.
  float back=pow(max(0.,dot(-v,toSun)),4.);
  float transmission=(.16+.75*back)*max(.0,.38-dot(n,toSun));
  rgb+=direct*sss*radiance*(transmission+.085)*sqrt(c);
  float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
  rgb+=edge*vec3(.019,.086,.124)*(1.-rough*.75);
  rgb+=ripple*(.014+.073*direct)*max(.0,n.y)*vec3(.56,.85,1.);
  // Separación cromática en el contorno de las cáusticas y luz
  // transmitida por los tejidos finos a contraluz.
  float waveEdge=clamp((c1-c2)*2.3,-1.,1.);
  float slit=smoothstep(.24,1.34,net)*direct*(1.-deep*.72);
  rgb+=c*waveEdge*slit*vec3(.24,.029,-.128);
  rgb+=vec3(.047,.109,.121)*edge*sss*(.28+.72*shift);
  rgb=max(rgb,vec3(0.));
  #ifdef REEF
  if(!mirrorPass){
    for(int i=0;i<3;i++){
      vec3 delta=lamps[i].xyz-P;
      float d2=dot(delta,delta);
      vec3 tint=i==0?vec3(1.,.715,.285):vec3(1.,.075,.365);
      rgb+=c*tint*lamps[i].w*(.28+.72*max(0.,dot(n,delta)*inversesqrt(.001+d2)))*max(.0,1.-d2*.05)/(.58+d2);
    }
    if(wreck.w>0.&&type<.5){
      vec2 floorGap=max(abs(P.xz-wreck.xz)-vec2(1.175,.725),vec2(0.));
      rgb*=.17+.83*smoothstep(.0,.54,length(floorGap));
    }
  }
  #endif
  gl_FragColor=vec4(absorb(rgb+emission,P),1.);
}`

export function lighting(maps){
  const {wave,detail,stone}=patterns(maps)
  const uniforms={breath:{value:0},wave:{value:wave},detail:{value:detail},time:{value:0},travel:{value:0},deep:{value:0},
    sunDepth:{value:null},flux:{value:null},sunView:{value:new T.Matrix4()},fromSun:{value:new T.Matrix4()},
    penumbra:{value:0},toSun:{value:new T.Vector3()},mirrorPass:{value:false},stone:{value:stone},
    lamps:{value:[new T.Vector4(),new T.Vector4(),new T.Vector4()]},wreck:{value:new T.Vector4(0,0,0,0)},
    reflection:{value:null},reflectView:{value:new T.Matrix4()},level:{value:6}}
  const sky=surface(uniforms,medium)
  function make(kind='',extra={}){
    const common={uniforms:{...uniforms},defines:kind?{[kind]:1}:{},vertexColors:true,
      side:T.DoubleSide,vertexShader:vertex}
    const mat=new T.ShaderMaterial({...common,fragmentShader:shading,...extra})
    if(!extra.transparent)mat.sunMaterial=new T.ShaderMaterial({...common,fragmentShader:depthPass})
    return mat
  }
  return {uniforms,sky,make}
}
