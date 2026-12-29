import * as T from 'three'
import {ringWorld} from './vision/ring.mjs'
import {damageMap} from './puerto/fisuras.js'
import {exposure,radiograph,insertMs,ribContact} from './vision/impact-replay.mjs'

// Only the boxing page needs the four meshed layers or their decoder.
const anatomy=typeof __OTHER_SPORT__!=='undefined'&&__OTHER_SPORT__?null:
  require('./puerto/anatomia.js')
const layersFor=anatomy?.layersFor
export const canScan=()=>!!anatomy?.available()
const v=(...p)=>new T.Vector3(...p)
const {smoothstep:smooth,clamp}=T.MathUtils

function anatomyShader(damage){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{
      ...damage.uniforms,
      strike:{value:v()},impulse:{value:v()},clock:{value:new T.Vector4()},
      lighting:{value:new T.Vector4()},scope:{value:new T.Vector2()}
    },
    vertexShader:`
      attribute vec4 layer; // material, part, ambient access, jaw weight
      uniform vec3 strike,impulse;
      uniform vec4 clock,lighting;
      uniform vec2 scope;
      varying vec3 axial,eye,bindPos;
      varying vec2 path;
      varying vec4 tissue,pulse;
      void main(){
        float age=clock.x, progress=clock.y, power=clock.z;
        float high=scope.x, soft=scope.y;
        vec3 p=position;
        vec3 offset3=p-strike;
        float radial=length(offset3*vec3(.86,1.08,1.06));
        float mass=exp(-radial*radial*(high>.5?89.:51.));
        float t=max(0.,age-.21);
        float delay=t-radial*5.6;
        float squeeze=mass*power*smoothstep(-.19,.7,delay)*exp(-.72*max(0.,delay-1.04));
        float wave=exp(-pow(abs((delay-1.19)*3.13),2.))*exp(-3.6*radial);
        float release=sin(max(0.,delay-1.2)*3.48)*exp(-2.9*max(0.,delay-1.2))*mass;
        vec3 n=normal;
        if(high>.5){
          // Both condyles rotate about the measured hinge. The tendons move
          // with the mandibular insertion; teeth never move independently.
          vec3 pivot=vec3(0.,1.281,.092);
          float lever=1.-smoothstep(1.162,1.318,strike.y);
          float load=power*(.41+.59*lever)*layer.w/255.;
          float a=sin(clamp(t*.82,0.,3.14))*.159*load;
          float b=impulse.x*.128*load*sin(t*1.09)*exp(-.27*t);
          float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
          mat2 hinge=mat2(ca,sa,-sa,ca);
          mat2 torque=mat2(cb,-sb,sb,cb);
          p-=pivot;
          p.yz=hinge*p.yz;
          p.xz=torque*p.xz;
          n.yz=hinge*n.yz;
          n.xz=torque*n.xz;
          p+=pivot;
        }else{
          // The spine anchors each rib. The costal cartilage yields most.
          float flex=smoothstep(-.062,.198,p.z);
          p+=flex*(squeeze+.23*wave-.44*release)*vec3(.008*impulse.x,.004*impulse.y,-.013);
          p.x+=sign(p.x)*flex*squeeze*.004;
        }
        float give=soft*(.012*squeeze+.0045*wave-.005*release);
        p+=give*impulse+soft*wave*n*.0024;
        float trace=(.012+.245*progress)-radial;
        float glow=exp(-pow(abs(trace)*62.,2.))*power;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        eye=-mv.xyz;
        axial=normalMatrix*n;
        bindPos=position;
        path=uv;
        tissue=vec4(layer.xy,layer.z/255.,soft);
        pulse=vec4(squeeze,wave,glow,mass);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec4 clock,lighting;
      uniform vec3 strike;
      uniform vec4 fracture,along,across;
      uniform highp sampler2D stressMap;
      uniform vec2 scope;
      varying vec3 axial,eye,bindPos;
      varying vec2 path;
      varying vec4 tissue,pulse;
      float hashV(vec3 x){
        x=fract(x*vec3(.1031,.1030,.0973));
        x+=dot(x,x.yzx+33.33);
        return fract((x.x+x.y)*x.z);
      }
      float cell(vec3 p){
        vec3 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec2 o=vec2(0.,1.);
        return mix(mix(mix(hashV(a),hashV(a+o.yxx),f.x),mix(hashV(a+o.xyx),hashV(a+o.yyx),f.x),f.y),
                   mix(mix(hashV(a+o.xxy),hashV(a+o.yxy),f.x),mix(hashV(a+o.xyy),hashV(a+o.yyy),f.x),f.y),f.z);
      }
      float gloss(vec3 n,vec3 v,vec3 l,float rough){
        float a2=pow(rough,4.);
        float nv=max(.02,dot(n,v)),nl=max(.001,dot(n,l));
        float nh=max(.0,dot(n,normalize(v+l)));
        float d=nh*nh*(a2-1.)+1.;
        float k=(rough+1.)*(rough+1.)*.125;
        return min(.31,.00265*a2*nl/(d*d*(nv*(1.-k)+k)*(nl*(1.-k)+k)));
      }
      void main(){
        vec3 n=normalize(axial),v=normalize(eye);
        if(dot(n,v)<0.)n=-n;
        float type=tissue.x,ao=tissue.z,part=tissue.y;
        float tooth=1.-step(.47,abs(type-1.));
        float cartilage=1.-step(.47,abs(type-2.));
        float soft=tissue.w*(1.-cartilage);
        float tendon=1.-step(.86,abs(type-4.5));
        float ribs=step(5.5,type);
        float line=smoothstep(.69,.955,path.x);
        float fascia=soft*max(tendon,(1.-ribs)*(.34*line+.29*(1.-smoothstep(.0,.23,path.x))));
        vec3 p=bindPos+part*vec3(.017,.013,.003);
        float broad=cell(p*38.);
        float fleck=cell(p*204.+broad*.55);
        float fine=cell(p*449.+fleck*.51);
        float dotting=smoothstep(.52,.89,fine)*(1.-smoothstep(.0022,.007,length(fwidth(p))));
        // One continuous coordinate per muscle from the tendon to the
        // insertion. Break the bands into fascicles of different widths.
        float t=path.y*(scope.x>.5?115.:333.)+sin(path.x*8.+part)*.87+3.4*broad;
        float antialias=1.-smoothstep(1.2,4.3,fwidth(t));
        float fiber=(.60*sin(t)+.26*sin(2.22*t+1.4)+.14*sin(.524*t))*antialias;
        float sheath=smoothstep(.66,.96,fiber)*soft;
        float height=mix(.00045*(.55*fleck-.38*dotting),.00033*fiber+.00018*fleck,soft);
        height*=1.-.86*tooth;
        // Separate the flash of load at the travelling tip from the
        // permanent, much darker line that remains while the slice closes.
        vec3 offset=bindPos-fracture.xyz;
        float ageRX=along.w;
        // The two halves of the maxilla meet at the midline. Do not
        // stamp the pattern on the inside of the arch or on the teeth.
        float arch=1.-step(.65,max(abs(part-19.5),abs(fracture.w-19.5)));
        float cortex=max(arch,1.-step(.45,abs(part-fracture.w)))*(1.-tooth)*(1.-cartilage)*(1.-tissue.w);
        float progress=smoothstep(.0,.072,ageRX);
        float fissure=0.,ridge=0.,tip=0.;
        if(cortex>.5&&ageRX>0.){
          vec2 st=vec2(dot(offset,along.xyz),dot(offset,across.xyz))+.5;
          st+=vec2(fine-.5,fleck-.5)*.0041;
          vec4 cut=texture2D(stressMap,st);
          float arrival=cut.b/max(.001,cut.a);
          float thickness=abs(dot(normalize(cross(along.xyz,across.xyz)),offset));
          float weight=(1.-smoothstep(.028,.057,thickness))*progress;
          float advance=smoothstep(-.038,.036,ageRX-arrival)*weight;
          fissure=smoothstep(.021,.678,cut.r)*advance;
          ridge=cut.g*(1.-fissure)*advance;
          tip=exp(-abs(ageRX-arrival)*12.)*cut.a*weight*(1.-smoothstep(.84,1.,ageRX));
        }
        // Soft fibres respond to the same impulse. Shape a moving stress
        // front along the insertion, with a softer bruise left behind it.
        vec3 source=across.w>0.?mix(strike,fracture.xyz,.69):strike;
        vec3 softGap=(bindPos-source)*vec3(.83,.96,.72);
        float radius=length(softGap);
        float bruise=across.w<0.?1.:.65;
        float span=(scope.x>.5?.142:.169)*(.624+.376*abs(across.w));
        float front=radius/span+.12*(broad-.5)+.055*fleck+.051*fiber;
        float arrival=smoothstep(-.196,.132,ageRX-front)*progress;
        float densityLoss=arrival*smoothstep(.0,.34,ageRX)*soft*bruise;
        float pulseRX=exp(-15.*abs(front-ageRX))*progress*(1.-smoothstep(.83,1.,ageRX));
        // A separate, narrow wave of compression crosses cartilage.
        // It cannot leave a fracture outside the affected part.
        float loaded=pulseRX*soft*bruise;
        float transfer=pulseRX*(1.-tissue.w)*(1.-tooth)*(.18+.31*cartilage)*step(.0,across.w);
        height+=.00094*transfer;
        height-=.00132*fissure-.00028*ridge;
        height+=.00064*(.21+fiber)*densityLoss+.00091*loaded;
        vec3 dx=dFdx(-eye),dy=dFdy(-eye);
        vec3 l=cross(dy,n),r=cross(n,dx);
        float det=dot(dx,l);
        n=normalize(n-(l*dFdx(height)+r*dFdy(height))*sign(det)/max(abs(det),.00000001));
        float edge=pow(1.-clamp(dot(n,v),0.,1.),2.2);
        float k=lighting.x, tone=lighting.y;
        vec3 key=normalize(vec3(-.49*k,.67,.61)),side=normalize(vec3(.92*k,.17,-.29));
        float nl=dot(n,key),rim=max(0.,dot(n,side));
        vec3 clay=mix(vec3(.53,.392,.218),vec3(.82,.727,.581),.22+.48*fleck+.22*broad);
        clay*=1.-.237*dotting;
        clay=mix(clay,vec3(.61,.672,.627),cartilage*.87);
        clay=mix(clay,vec3(.817,.783,.631),tooth);
        vec3 fibers=mix(vec3(.116,.011,.008),vec3(.428,.056,.034),.30+.51*broad+.18*fleck+.16*fiber);
        fibers=mix(fibers,vec3(.68,.39,.239),fascia*.64+sheath*.21);
        vec3 surf=mix(clay,fibers,soft);
        float pass=(.14+.79*max(0.,(nl+.23)/1.23));
        vec3 diff=surf*mix(vec3(.54,.69,.91),vec3(1.,.96,.89),pass)*pass;
        float subsurface=(1.-smoothstep(0.,.85,abs(nl)))*(.07+.64*soft+.25*cartilage);
        vec3 trans=vec3(.095,.021,.009)*subsurface*mix(.63,1.31,fleck);
        float sheen=gloss(n,v,key,mix(.57,.36,soft*.7+.29*tooth+.19*cartilage)-.073*sheath);
        vec3 white=mix(vec3(.86,.905,1.),vec3(.98,.92,.84),tone);
        vec3 lit=(diff+trans)*(.08+.92*ao*ao)+white*sheen*ao;
        // A density view, a warm surface study and the ultrasound-like
        // sweep share the exact same geometry and registration.
        float density=.065+.86*edge+.22*max(nl,.0);
        vec3 xray=vec3(.265,.54,.729)*density*(.31+.69*ao)*(.75+.36*fine);
        lit=mix(lit,xray,lighting.z*(1.-.74*soft));
        lit+=vec3(.16,.33,.46)*(.126*edge+.47*rim*rim)*(.32+.68*ao);
        float warmth=pulse.x*.093+pulse.y*.086+pulse.z*(.115+.16*soft);
        lit+=vec3(1.,.351,.088)*warmth*(.27+.73*ao);
        // A short-range light source in tissue, not an emissive skull.
        // Keep enamel detail and recesses through the film shoulder.
        lit*=mix(.61,.875,soft);
        if(ageRX>0.){
          float fibres=.55+.45*smoothstep(-.46,.42,fiber+fleck-.6);
          lit=mix(lit,lit*vec3(.41,.24,.36),densityLoss*(.55+.41*fibres));
          lit+=vec3(.23,.04,.014)*densityLoss*max(0.,.87*fiber+.22*broad)*ao;
          lit+=vec3(.91,.21,.033)*loaded*(.52+.48*fibres);
          lit=mix(lit,lit*.045+vec3(.006,.002,.003),.964*fissure);
          vec3 flare=mix(vec3(.53,.82,1.),vec3(1.,.39,.093),lighting.y);
          lit+=flare*(.152*ridge+1.89*tip+.42*transfer)*(.42+.58*ao);
        }
        // Share linear eye depth through the free channel of each layer.
        // Zero denotes an empty ray. One quantum is 1.9 mm on the head.
        float nearSide=.5+(clock.w-eye.z)*(scope.x>.5?2.06:1.09);
        gl_FragColor=vec4(lit/(1.+.48*lit),clamp(nearSide,.024,1.));
      }`
  })
}

// The optical window is a local, directional cut through two registered
// render targets, not an overlay on the camera. A fist still covers it.
// The fade is relative to the actual contact. No full-frame white strobe.
const aperture=`
varying vec4 xClip;
uniform vec4 xFrame,xShot,xEdit,xFlow;
uniform highp sampler2D xBone,xSoft;
float feather(vec2 q, float radius, float distanceToWave){
  float index=xShot.y,phase=xShot.z;
  float onset=smoothstep(0.,.38,phase);
  float rad=length(q);
  float slant=abs(dot(q,normalize(vec2(.82,.31))));
  float v=radius;
  if(index<.5){
    // Tangential hook. Follow the arc of the glove along the cheekbone.
    v+=.132*q.x+.112*q.x*q.y-.063;
    v=max(v,.74+smoothstep(-.13,.4,q.x+.77-2.0*onset)*.36);
  }else if(index<1.5){
    // Rising column along the ramus, from the chin to the orbit.
    v=length(q*vec2(1.23,.97))-.08*q.y;
    v=max(v,.68+.41*smoothstep(-.13,.45,q.y+.87-2.1*onset));
  }else if(index<2.5){
    // Sloping slice. The rim pivots away on the return.
    v+=.077*sin(q.y*3.8+q.x*.82)-.066;
    v=max(v,.65+.38*smoothstep(-.05,.31,slant-.93*onset));
  }else if(index<3.5){
    // Follow the pressure front out along the ribs.
    v=mix(distanceToWave,rad,clamp(onset,0.,1.));
    v*=mix(1.69,1.,onset);
    v-=.083*abs(q.x);
  }else{
    // Straight punch. Two lobes around the point of contact.
    v=.79*rad+.21*abs(q.y)+.046*cos(5.7*q.x+phase*2.);
  }
  return max(v,.81*rad);
}
`
const view=`
if(xShot.x>0.0&&abs(vBody.x)<.34&&(vBody.y-1.08)*xFlow.z>0.){
  vec2 xy=(xClip.xy/xClip.w-xFrame.xy)*xFrame.zw;
  vec2 q=vec2(dot(xy,xFlow.xy),dot(xy,vec2(-xFlow.y,xFlow.x)));
  float rad=length(q);
  float dist=length(xy-xEdit.xy);
  float field=feather(q,rad,dist);
  // Keep a continuous falloff even where a diagonal sweep approaches
  // a corner of the render target. An axis-aligned fade looks like a decal.
  vec2 square=xy*xy;
  float cap=1.-smoothstep(.39,.99,dot(square*square,square*square));
  float seam=smoothstep(.0,.053,abs(vBody.y-1.08))*(1.-smoothstep(.26,.34,abs(vBody.x)));
  float cut=xShot.x*cap*seam*(1.-smoothstep(.59,1.015,field));
  if(cut>.001){
    vec2 uvX=clamp(.5+.5*xy,0.,1.);
    vec4 bone=texture2D(xBone,uvX);
    vec4 flesh=texture2D(xSoft,uvX);
    float speed=xShot.z, warm=xEdit.z;
    vec3 bed=mix(vec3(.003,.005,.012),vec3(.026,.008,.006),warm);
    // Suppress the far cheek behind the mandible, even when the near
    // cheek has already peeled away. The light still crosses a thin layer.
    float invDepth=xFlow.z>0.?2.06:1.09;
    float surface=.5+(xFlow.w-1./gl_FragCoord.w)*invDepth;
    // A clear texel contains zero radiance and zero depth. At the
    // silhouette the bilinear sample interpolates both toward zero.
    // Recover the actual depth before comparing two adjacent layers.
    vec2 du=.91/vec2(textureSize(xBone,0));
    vec2 dv=vec2(du.x,-du.y);
    vec4 a=vec4(texture2D(xBone,uvX+du).a,texture2D(xBone,uvX-du).a,
                texture2D(xBone,uvX+dv).a,texture2D(xBone,uvX-dv).a);
    vec4 h=vec4(texture2D(xSoft,uvX+du).a,texture2D(xSoft,uvX-du).a,
                texture2D(xSoft,uvX+dv).a,texture2D(xSoft,uvX-dv).a);
    float frontBone=max(bone.a,max(max(a.x,a.y),max(a.z,a.w)));
    float frontSoft=max(flesh.a,max(max(h.x,h.y),max(h.z,h.w)));
    float b=smoothstep(.04,.90,bone.a/max(.024,frontBone));
    float f=smoothstep(.04,.90,flesh.a/max(.024,frontSoft));
    float occlusion=dot(smoothstep(vec4(bone.a+.008),vec4(bone.a+.074),a),vec4(.25));
    float facing=smoothstep(.008,.036,bone.a-frontBone+.036);
    bone.a=mix(frontBone,bone.a,facing);
    flesh.a=mix(frontSoft,flesh.a,smoothstep(.008,.036,flesh.a-frontSoft+.036));
    float behind=(bone.a-flesh.a)/invDepth;
    float thickness=(surface-flesh.a)/invDepth;
    f*=1.-smoothstep(.002,.017,behind)*b;
    f*=1.-smoothstep(.068,.134,thickness)*(xFlow.z>0.?1.:.32);
    float through=max(.0,(surface-bone.a)/invDepth);
    // The shield of tissue gets thicker toward a grazing view. Occlude
    // recessed ribs and orbital surfaces, leave detail on the near side.
    vec3 deep=mix(vec3(.48,.57,.65),vec3(.69,.43,.32),warm);
    vec3 marrow=bone.rgb*mix(vec3(1.),deep,smoothstep(.036,.159,through)*.69);
    vec3 os=marrow*(1.-.42*occlusion)+bed*(1.-b);
    float layer=xShot.w;
    if(xShot.y<.5)layer+=.35*q.x-.07*q.y;
    else if(xShot.y<1.5)layer+=.39*q.y+.04*sin(6.*q.x);
    else if(xShot.y<2.5)layer+=.29*abs(q.x+q.y*.54);
    else if(xShot.y<3.5)layer+=.46*dist-.18;
    else layer+=.31*rad;
    float mask=clamp(layer,.0,.96);
    float opacity=mix(mask,.72,1.-b)*f;
    // Light passes back through the soft layer at its perimeter. Join
    // discontinuous fascicles with a deeper, diffuse tissue response.
    vec3 scatter=mix(vec3(.115,.027,.021),vec3(.156,.036,.017),warm);
    vec3 tissueColor=mix(os,flesh.rgb,opacity);
    tissueColor+=scatter*(1.-b)*(.19+.15*f);
    float gleam=exp(-abs(dist-(.061+1.331*speed))*24.);
    vec3 edgeTint=mix(vec3(.124,.309,.41),vec3(.456,.204,.057),warm);
    float edge=exp(-70.*abs(field-.802));
    float glow=exp(-9.*abs(field-.788));
    float transient=(1.-smoothstep(.0,.62,speed));
    tissueColor*=1.11+.125*(1.-rad)-.14*field;
    float cover=clamp(b+.87*f,.0,1.);
    float veil=smoothstep(.49,.99,rad);
    float blend=cut*mix(.977,.72,veil)*mix(.61,1.,cover);
    vec3 film=outgoingLight;
    outgoingLight=mix(film,tissueColor,blend);
    // A small part of the specular reflection is still on the skin.
    // It follows the surface and never the scan or the injury clock.
    outgoingLight+=.052*max(film-.28,vec3(.0))*blend;
    outgoingLight+=edgeTint*(cut*gleam*.195+xShot.x*cap*seam*(.087*edge+.072*glow)*(.39+.82*transient));
  }
}
`
function install(mat,uniforms,feature=false){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'|impact-layers'+Number(feature)
  mat.onBeforeCompile=function(shader,r){
    compile.call(this,shader,r)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec4 xClip;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nxClip=gl_Position;')
    // The mouthguard spans the opening between the lips. The brow, eye
    // and guard must pass through the same optical slice or they appear
    // as strips floating in front of the teeth and the orbital cavity.
    const fragment=feature?view
      .replace('abs(vBody.x)<.34&&(vBody.y-1.08)*xFlow.z>0.','xFlow.z>0.')
      .replace(/float seam=.*?;/,'float seam=1.;'):view
    shader.fragmentShader=aperture+shader.fragmentShader.replace('#include <opaque_fragment>',fragment+'\n#include <opaque_fragment>')
  }
}

// Deep and superficial surfaces keep separate depth buffers. The identical
// off-axis camera and bone matrix ensure soft tissue can peel away without
// a second projection, and the glove still owns depth in the main scene.
// The guard is part of the same skinned mesh as the target. Fade only
// fragments between the lens and the contact, preserving the player's
// knuckles, the silhouette outside the contact and the far arm. Use
// stable coverage instead of sorting the entire fighter as transparent.
function clearContact(mat,focus,arm){
  const hook=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'|guard-window'+Number(arm)
  mat.onBeforeCompile=function(shader,r){
    hook.call(this,shader,r)
    shader.uniforms.guardWindow=focus
    const varying=arm?'varying float guardArm;\n':''
    if(arm)shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      guardArm=step(6.5,skinIndex.x)*step(skinIndex.x,13.5)*(1.-step(9.5,skinIndex.x)*step(skinIndex.x,10.5));`)
    shader.fragmentShader=varying+'uniform vec4 guardWindow;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(guardWindow.w>0.${arm?'&&guardArm>.1':''}){
        vec3 ray=normalize(vViewPosition);
        float alongRay=dot(guardWindow.xyz,ray);
        float miss=length(guardWindow.xyz-ray*alongRay);
        float front=smoothstep(.012,.078,alongRay-length(vViewPosition));
        float cut=(1.-smoothstep(.091,.19,miss))*front*guardWindow.w${arm?'*smoothstep(.09,.84,guardArm)':''};
        if(cut>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838)))))discard;
      }`)
  }
}
export function scanWindow(body,mitt,strands){
  const boneImage={value:null},muscleImage={value:null},frame={value:new T.Vector4()}
  const shotU={value:new T.Vector4()},edit={value:new T.Vector4()},flow={value:new T.Vector4()}
  const shared={xFrame:frame,xBone:boneImage,xSoft:muscleImage,xShot:shotU,xEdit:edit,xFlow:flow}
  const focus={value:new T.Vector4(0,0,0,0)}
  clearContact(body.material,focus,true)
  const unique=new Set()
  mitt.traverse(o=>{if(o.material?.isMeshStandardMaterial)unique.add(o.material)})
  for(const m of unique)clearContact(m,focus,false)
  install(body.material,shared)
  for(const m of [strands?.eyes,strands?.brow,strands?.guard])if(m)install(m.material,shared,true)
  let targets,material,rig,camera,model,damage
  let waiting,prepared=0
  const spot=v(),point=v(),projected=v(),bg=new T.Color()
  const seat=v(),tip=v(),axisU=v(),axisV=v()
  const formats=[
    [.28,.31,.28,.60,.87,.13],
    [.09,.2,.45,.53,.43,.17],
    [.28,.48,.24,.58,.6,.36],
    [.12,.33,.32,.62,.73,.13],
    [.14,.27,.18,.46,.055,.81]
  ]
  function allocate(size){
    targets=[boneImage,muscleImage].map((uniform,i)=>{
      const target=new T.WebGLRenderTarget(size,size,{depthBuffer:true})
      target.texture.name=i?'Pulso · fascículos':'Pulso · anatomía'
      uniform.value=target.texture
      return target
    })
    camera=new T.PerspectiveCamera()
    rig=new T.Scene()
    damage=damageMap()
    material=anatomyShader(damage)
    model=new T.Mesh(undefined,material)
    model.frustumCulled=model.matrixAutoUpdate=false
    rig.add(model)
  }
  function update(shot,w,quality){
    shotU.value.x=0
    if(!shot||shot.scan===false||!layersFor){waiting=null;return}
    const {u,age,hit}=shot
    // In the approach, unpack only the requested region, off the first
    // visible scan frame. A skipped or replaced take drops its idle job.
    const layer=hit.high?1:2
    if(!(prepared&layer)&&waiting!==shot&&globalThis.requestIdleCallback){
      waiting=shot
      requestIdleCallback(()=>{
        if(waiting===shot&&!(prepared&layer)&&!document.hidden&&layersFor(!!hit.high))
          prepared|=layer
      },{timeout:590})
    }
    const study=shot.study??radiograph(hit)
    const ms=shot.ms??u*insertMs
    const alpha=exposure(study,ms)
    if(!alpha)return
    const high=!!hit.high,layers=layersFor(high)
    if(!layers)return
    prepared|=layer
    const g=w.renderer,c=w.camera
    const size=quality===0?224:quality===1?352:Math.min(560,Math.max(432,Math.ceil(g.domElement.height*.47/16)*16))
    if(!targets)allocate(size)
    const {index,thrust}=study
    // Register both targets once the aperture opens. Only the expanding
    // injury advances during the hold, never the cutaway's position.
    const t=ms<study.peak?.445*smooth(ms,study.start,study.peak):
      .445+.555*smooth(ms,study.release,study.end)
    const [follow,depth,base,skin,warm,mono]=formats[index]
    const bone=body.skeleton.bones[high?5:3]
    bone.updateWorldMatrix(true,false)
    model.matrix.copy(bone.matrixWorld)
    model.matrixWorldNeedsUpdate=true
    const {pressure,shear}=body.userData.impact
    if(high){
      point.set(clamp(pressure.x,-.094,.094),clamp(1.277+pressure.y,1.152,1.337),.21)
      const chin=hit.technique===1024
      spot.set(follow*point.x,1.222+depth*(point.y-1.225)+(chin?-.022:0),.171)
    }else{
      const a=hit.offset
      if(shot.touch)point.set(clamp(shot.touch.x,-.212,.212),clamp(shot.touch.y,.51,.853),clamp(shot.touch.z,.142,.245))
      else point.set(clamp(ribContact(hit),-.176,.176),
        clamp(.922+1.48*a[1],.533,.853),.209)
      spot.set((follow+.46)*point.x,(depth+.18)*(point.y-.745)+.742,.169)
    }
    spot.y+=thrust*(t-.42)*(high?.047:.068)
    spot.x+=study.drift*(t-.55)*hit.side*.37
    const un=material.uniforms
    const depthOrigin=-projected.set(0,high?1.225:.736,high?.106:.04)
      .applyMatrix4(model.matrix).applyMatrix4(c.matrixWorldInverse).z
    un.clock.value.set(age,t,clamp(.62+hit.force*.24,.69,1.19),depthOrigin)
    un.strike.value.copy(point)
    un.impulse.value.set(high?shear.x:-.55*hit.side,high?shear.y*.59-.28:-.17,-.8).normalize()
    const fracture=damage.prepare(layers[0],point,un.impulse.value,shot,study)
    shot.fracture=fracture
    un.lighting.value.set(hit.side,warm,mono,index)
    spot.applyMatrix4(model.matrix).project(c)
    projected.copy(point).applyMatrix4(model.matrix).project(c)
    if(!fracture&&shot.touch)spot.lerp(projected,.52)
    shot.soundX=clamp(.5+.5*projected.x,0,1)
    shot.soundDepth=depthOrigin
    if(fracture&&shot.bends?.length){
      // A cut across the opposite cheek can put the end of a branch on
      // the other side of the screen. Project the actual bends in the
      // bind plane before the hold, without a readback or extra render.
      const origin=un.fracture.value
      seat.copy(origin).applyMatrix4(model.matrix).project(c)
      shot.soundX=clamp(.5+.5*seat.x,0,1)
      // Follow the near rib instead of diluting the impact at the edge
      // of a cut centred on the sternum. Stay on the same camera ray.
      if(!high)spot.lerp(seat,.47)
      if(ms<=study.peak||shot.bends[0].stereo==null){
        axisU.copy(un.along.value);axisV.copy(un.across.value)
        axisU.divideScalar(axisU.lengthSq());axisV.divideScalar(axisV.lengthSq())
        for(const event of shot.bends){
          tip.copy(origin).addScaledVector(axisU,event.x).addScaledVector(axisV,event.y)
            .applyMatrix4(model.matrix).project(c)
          event.stereo=clamp((tip.x-seat.x)*1.55,-.19,.19)
        }
      }
    }
    const aspect=c.aspect
    const r=(high?.229:fracture?.268:.246)*Math.min(1,aspect/1.22)*study.scale*(.94+.06*smooth(t,0,.36))
    camera.copy(c,false)
    camera.setViewOffset(aspect,1,(.5+.5*spot.x)*aspect-r,.5-.5*spot.y-r,2*r,2*r)
    frame.value.set(spot.x,spot.y,aspect/(2*r),1/(2*r))
    const surface=clamp(base+skin*(1-smooth(t,.06,.54))+.33*smooth(t,.65,1),.08,.95)
    const reveal=smooth(shot.injury||0,0,.23)*(1-smooth(t,.55,1))
    shotU.value.set(alpha,index,t,clamp(surface+(fracture?-.18:.29)*reveal,.067,.95))
    edit.value.set(clamp((projected.x-spot.x)*aspect/(2*r),-.54,.54),clamp((projected.y-spot.y)/(2*r),-.4,.4),warm,mono)
    const direction=hit.side*(index===2?-.45:index===0?.136:0)
    flow.value.set(Math.cos(direction)*hit.side,Math.sin(direction),high?1:-1,depthOrigin)
    const saved=g.getRenderTarget(),clear=g.autoClear,alpha0=g.getClearAlpha(),shadow=g.shadowMap.autoUpdate
    g.getClearColor(bg)
    try{
      g.shadowMap.autoUpdate=false
      g.autoClear=false
      g.setClearColor(0x000000,0)
      for(let i=0;i<2;i++){
        const target=targets[i]
        if(target.width!==size)target.setSize(size,size)
        un.scope.value.set(high?1:0,i)
        model.geometry=layers[i]
        g.setRenderTarget(target)
        g.clear()
        g.render(rig,camera)
      }
    }finally{
      g.setRenderTarget(saved)
      g.setClearColor(bg,alpha0)
      g.shadowMap.autoUpdate=shadow
      g.autoClear=clear
    }
  }
  update.guard=(shot,c)=>{
    const f=focus.value
    f.w=0
    if(!shot?.hit?.point)return
    point.set(...ringWorld(shot.hit.point))
    if(!shot.hit.high&&shot.touch){
      const chest=body.skeleton.bones[3]
      point.copy(shot.touch).applyMatrix4(chest.matrixWorld)
    }
    point.applyMatrix4(c.matrixWorldInverse)
    const fade=smooth(shot.ms,76,456)*(1-smooth(shot.age,2.35,4.35))
    f.set(-point.x,-point.y,-point.z,.974*fade)
  }
  update.warm=r=>{
    if(!targets||targets[0].width!==1)return
    // Compile alone may defer the native input layout. Submit one
    // triangle with the packed layer formats to the one-pixel target.
    // No scan data or opponent is needed while the menu is showing.
    const buffer=model.geometry,prior=r.getRenderTarget()
    const shadow=r.shadowMap.autoUpdate
    try{
      buffer.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,-1,1,-1,-1,0,1,-1]),3))
      buffer.setAttribute('normal',new T.BufferAttribute(new Int8Array([0,0,127,0,0,127,0,0,127]),3,true))
      buffer.setAttribute('layer',new T.BufferAttribute(new Uint8Array(12),4))
      buffer.setAttribute('uv',new T.BufferAttribute(new Uint8Array(6),2,true))
      buffer.setIndex([0,1,2])
      r.shadowMap.autoUpdate=false
      r.setRenderTarget(targets[0])
      r.render(rig,camera)
    }finally{
      r.setRenderTarget(prior)
      r.shadowMap.autoUpdate=shadow
      buffer.dispose()
    }
  }
  update.prime=link=>{
    if(!layersFor)return
    // Link the linear, unlit anatomy shader before the first insert.
    // Leave the compressed anatomical layers untouched until needed.
    if(!targets)allocate(1)
    link(rig,camera,rig,targets[0])
  }
  return update
}
