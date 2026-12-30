import * as T from 'three'
import raw from './civil-gnm.js'

// Seis identidades GNM en el marco de perfilGrada. La anatomía y los
// gestos están en metros. Sólo el sombreado usa distancias milimétricas.
function unpack(s,Type){
  const a=Uint8Array.fromBase64?Uint8Array.fromBase64(s):Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  return new Type(a.buffer)
}
function delta([scale,s]){
  return Float32Array.from(unpack(s,Int8Array),(v,j)=>v*scale[j%3])
}
const triangles=unpack(raw.index,Uint16Array),base=unpack(raw.points,Int16Array)
const tags=unpack(raw.tag,Uint8Array),identities=raw.identities.map(delta)
const motion=raw.motions.map(delta)
const {abs,exp}=Math
const bell=(x,y)=>exp(-x*x-y*y)
const smooth=T.MathUtils.smoothstep

function sculpt(geo,id,age){
  const shape=identities[id-1]
  const pos=Float32Array.from(base,(v,j)=>v*.00001+(shape?shape[j]:0))
  const n=pos.length/3,flags=new Uint8Array(n),colors=new Float32Array(pos.length)
  const mask=new Uint8Array(4*n)
  for(let i=0;i<n;i++){
    const j=3*i,x=1000*abs(pos[j]),y=1000*pos[j+1],z=1000*pos[j+2]
    const f=flags[i]=tags[i*2],ao=tags[i*2+1]/255
    const skin=f&128,ear=f&4,eye=f&8,lip=f&3,tooth=f&16
    const face=skin?smooth(z,-39,1):0
    const cheek=face*bell((x-39)/23,(y+31)/22)
    const bag=face*bell((x-32)/18,(y+12)/7)
    const jowl=face*bell((x-42)/23,(y+78)/24)
    // Descenso malar, surco lagrimal y pérdida de volumen lateral.
    pos[j+1]-=age*(.0035*cheek+.0028*jowl+.001*bag)
    pos[j+2]+=age*(.0015*bag-.0025*cheek+.001*jowl)
    pos[j]+=Math.sign(pos[j])*age*(.0026*jowl-.0012*cheek)
    // Replegar el borde abierto del cuello por dentro de la chaqueta.
    if(y< -133){
      const collar=smooth(-y,133,174),r=1-.31*collar
      pos[j]*=r
      pos[j+1]+=(-.186-pos[j+1])*collar
      pos[j+2]=(pos[j+2]+.08)*r-.08
    }
    // El borde libre del párpado superior coincide con el mayor recorrido
    // de cierre. La línea de pestañas baja junto al pliegue al parpadear.
    const lash=smooth(-motion[0][j+1],.005,.0085)
    const shade=(1-.74*ao)*(1-(.1+.23*age)*bag)*(1-.67*lash)
    const albedo=eye?[1,1,1]:tooth?[.46,.392,.31]:!skin?[.22,.034,.029]:
      ear?[1.1,.79,.76]:lip?[.97,lip===1?.47:.64,.74]:
      [1+.073*cheek,1-.094*cheek,1-.061*cheek]
    for(let k=0;k<3;k++)colors[j+k]=albedo[k]*shade
    mask.set([eye?1:0,ear?1:0,lip?1:0,skin?1:0],4*i)
  }
  geo.setIndex(new T.BufferAttribute(triangles,1))
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  geo.computeVertexNormals()
  geo.setAttribute('smile',new T.BufferAttribute(motion[3],3))
  // Dos deltas de normales para las superficies que más giran. Los gestos
  // viajan como atributos para que las instancias compartan la misma malla.
  const neutral=geo.attributes.normal
  for(const [k,name] of ['blink','jaw','frown','strain'].entries()){
    // El cuarto canal evita ocupar otra ubicación de atributo. Reservar
    // cuatro para la matriz y una para el color por instancia en WebGL 2.
    const d=motion[k===3?4:k],attr=new T.BufferAttribute(new Float32Array(4*n),4)
    for(let i=0;i<n;i++){
      const j=i*3
      attr.setXYZW(i,d[j],d[j+1],d[j+2],mask[i*4+k])
    }
    geo.setAttribute(name,attr)
    if(k>1)continue
    geo.setAttribute('position',new T.BufferAttribute(pos.map((v,j)=>v+motion[k][j]),3))
    geo.deleteAttribute('normal')
    geo.computeVertexNormals()
    const a=geo.attributes.normal.array
    for(let j=0;j<a.length;j++)a[j]-=neutral.array[j]
    geo.setAttribute(name+'Normal',geo.attributes.normal)
  }
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',neutral)
  geo.userData.flags=flags
}

const common=`
uniform vec4 expression;
uniform vec4 person;
varying vec3 rest;
varying vec4 tissue;
varying float gaze;
`
const muscles=`
 #include <beginnormal_vertex>
 rest=position*1000.;
 tissue=vec4(blink.w,jaw.w,frown.w,strain.w);
 float closeEye=1.-expression.y;
 float call=clamp(expression.z,0.,1.);
 float phase=person.x;
 gaze=expression.x;
 #ifdef USE_INSTANCING
   phase+=float(gl_InstanceID)*.618;
   closeEye=1.-smoothstep(.005,.028,abs(fract(.269*expression.w+phase)-.49));
   call=.24+.19*sin(4.75*expression.w+phase*19.);
   gaze=2.*sin(phase*27.+expression.w);
 #endif
 float breathing=.044+.037*sin(4.1*expression.w+phase*17.);
 float openJaw=breathing+.78*call;
 float tense=.22+.33*closeEye+.28*call;
 tissue.x*=1.-smoothstep(.75,.95,closeEye);
 objectNormal+=blinkNormal*closeEye+jawNormal*openJaw;
`
const pigment=`
 #include <color_fragment>
 float age=person.y;
 float aa=max(.1,length(fwidth(rest.xy))*.39);
 float detail=1.-smoothstep(.52,2.5,aa);
 float x=abs(rest.x),y=rest.y;
 float front=smoothstep(-18.,5.,rest.z)*tissue.w;
 float cornea=tissue.x;
 float lip=tissue.z;
 float ear=tissue.y;
 float socket=front*exp(-dot(vec2((x-32.)/20.,y/11.),vec2((x-32.)/20.,y/11.)));
 float arch=clamp((x-10.)/43.,0.,1.);
 float trace=12.8+5.8*sin(arch*3.)-1.7*arch+1.5*sin(person.x*17.)+.59*sign(rest.x);
 float width=(4.5-.93*age+.56*sin(person.x*8.))*(1.-.53*arch);
 float fiber=sin(4.7*rest.x-2.*sign(rest.x)*y+sin(y*1.2))*
   (.38+.62*skinNoise(floor(vec2(x,y)*1.6)))*detail;
 float brow=front*smoothstep(9.,16.,x)*(1.-smoothstep(43.,56.,x))*
   (1.-smoothstep(.25*width,width+min(3.,aa),abs(y-trace)+fiber*.44));
 float cheek=front*exp(-.0017*(x-31.)*(x-31.)-.0026*(y+36.)*(y+36.));
 float fold=x-20.+.38*(y+44.)+.004*(y+44.)*(y+44.);
 float crease=exp(-.4*fold*fold-.003*(y+58.)*(y+58.));
 float browLine=sin((y+.002*rest.x*rest.x)*.97+.3*sin(x*.24));
 float lines=smoothstep(.67,1.,browLine)*exp(-.006*(y-34.)*(y-34.)-.0005*x*x);
 float beard=person.w*front*(1.-lip);
 float jawline=smoothstep(66.,87.,-y+.62*x)*(1.-smoothstep(111.,131.,-y));
 float moustache=smoothstep(45.,56.,-y)*(1.-smoothstep(58.,67.,-y))*(1.-smoothstep(15.,28.,x));
 beard*=max(jawline,moustache);
 float pores=0.,drops=0.;
 vec2 slope=vec2(0.);
 #ifdef CIVIL_DETAIL
 if(detail>0.&&front>.05){
   vec2 skinUV=rest.xy+rest.zz*vec2(.32,-.15)+person.x*49.;
   beard*=1.+.59*detail*(skinNoise(floor(skinUV*vec2(2.2,1.37)))-.5);
   pores=(skinNoise(floor(skinUV*2.))-.5)*(1.-smoothstep(.22,.85,aa));
   vec2 tile=skinUV*.86;
   float freckles=step(.945,skinNoise(floor(tile)))*
     (1.-smoothstep(.12,.43,length(fract(tile)-.5)));
   diffuseColor.rgb*=1.+.14*pores-.42*freckles*cheek*detail;
   if(precipitation>.01){
     vec2 rainUV=skinUV/vec2(10.,19.);
     float seed=skinNoise(vec2(floor(rainUV.x),person.x));
     rainUV.y+=seed*4.+expression.w*(.15+.72*seed);
     float s=skinNoise(floor(rainUV));
     vec2 q=(fract(rainUV)-.5+vec2(.51*(s-.5),0.))*vec2(7.,10.);
     drops=precipitation*front*detail*smoothstep(.44,.64,s)*(1.-smoothstep(.16,1.,dot(q,q)));
     slope=q*drops;
   }
 }
 #endif
 diffuseColor.rgb*=vec3(1.)-vec3(.47,.39,.32)*beard;
 diffuseColor.rgb*=1.-.19*socket-detail*front*(.21*lines*age+.23*crease*(.25+age));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.021,.012,.008)+.049*age,brow*(.92+.08*fiber));
 float glint=0.;
 if(cornea>.5){
   vec2 eye=rest.xy-vec2(sign(rest.x)*person.z+gaze,.6);
   float radius=length(eye);
   vec3 iris=mix(vec3(.086,.038,.015),vec3(.05,.118,.119),smoothstep(.61,.94,fract(person.x*7.)));
   iris*=1.+detail*.24*sin(atan(eye.y,eye.x+.0001)*43.+radius*.83);
   iris*=.12+.88*smoothstep(1.8-aa,2.4+aa,radius);
   iris*=1.-.76*smoothstep(4.2,5.4,radius);
   float sclera=smoothstep(5.59-aa,5.95+aa,radius);
   diffuseColor.rgb=mix(iris,vec3(.52,.44,.395),sclera)*(.43+.57*smoothstep(-3.,3.,-eye.y));
   glint=(1.-smoothstep(.25,1.+aa,length(eye-vec2(-1.68,1.95))))/max(1.,aa);
 }
`
const lighting=`
 vec3 observer=normalize(vViewPosition);
 float rim=1.-clamp(dot(normal,observer),0.,1.);
 vec3 flux=vec3(0.);
 #if NUM_DIR_LIGHTS > 0
   for(int i=0;i<NUM_DIR_LIGHTS;i++){
     vec3 l=directionalLights[i].direction;
     float back=max(0.,-dot(normal,l));
     flux+=directionalLights[i].color*back*(.09*rim*rim+.35*ear);
   }
 #endif
 outgoingLight+=diffuseColor.rgb*vec3(1.,.26,.15)*flux;
 outgoingLight+=sqrt(max(vec3(0.),diffuseColor.rgb))*vec3(.052,.038,.032)*tissue.w;
 outgoingLight+=vec3(.76,.84,.95)*(glint*.67+drops*.23*max(0.,slope.y+.19));
 #include <opaque_fragment>
`

export function civilFace(geometry,variant,quality){
  const id=variant%6,seed=(variant*.61803+.151)%1
  const age=(variant+Math.floor(variant/7))%8===5?.96:.08+.64*seed
  const beard=variant%4===2?0:smooth((seed*4.71)%1,.58,.8)
  const geo=geometry||new T.BufferGeometry()
  sculpt(geo,id,age)
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.545})
  if(quality)mat.defines.CIVIL_DETAIL=1
  const pose=mat.userData.pose=new T.Vector4(0,1,0,0)
  const rain=mat.userData.rain={value:0}
  mat.customProgramCacheKey=()=> 'vz-civil-gnm'
  mat.onBeforeCompile=s=>{
    s.uniforms.expression={value:pose}
    s.uniforms.person={value:new T.Vector4(seed,age,raw.eyes[id],beard)}
    s.uniforms.precipitation=rain
    s.vertexShader=common+`
     attribute vec4 blink,jaw,frown,strain;
     attribute vec3 smile,blinkNormal,jawNormal;
    `+s.vertexShader.replace('#include <beginnormal_vertex>',muscles)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        transformed+=closeEye*blink.xyz+openJaw*jaw.xyz+tense*frown.xyz+(.17+.66*call)*strain.xyz+
          .105*(1.-call)*(1.-closeEye)*smile;
        transformed.z-=.002*blink.w*smoothstep(.72,.94,closeEye);
      `)
    s.fragmentShader=common+`
     uniform float precipitation;
     float skinNoise(vec2 p){
       vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
       q+=dot(q,q.yzx+31.32);
       return fract((q.x+q.y)*q.z);
     }
    `+s.fragmentShader.replace('#include <color_fragment>',pigment)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.105*pores+.15*brow-.13*lip-.27*cornea
          -.08*front*exp(-x*.05)-.11*precipitation*front-.23*drops,.2,.8);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(slope*.54,0.));
      `).replace('#include <opaque_fragment>',lighting)
  }
  return new T.Mesh(geo,mat)
}
