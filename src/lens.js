import * as T from 'three'
import {pullFocus} from './puerto/optica.js'
import {disk,halo,grade} from './vision/pelicula.mjs'

// Work on the resolved framebuffer so the native game keeps its antialiasing,
// environment and existing shader colour conversions. The HUD stays sharp.
const vertexShader=`
  varying vec2 q;
  void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const fragmentShader=`
uniform sampler2D frame;
uniform vec2 px,focus;
uniform float impact,t,film,habitat,boxing;
uniform vec3 cool,warm;
#ifdef CONTRAVIA
uniform vec3 shutter;
uniform vec3 clipRange;
uniform sampler2D zBuffer;
uniform float aperture,coverFocus;
// The hardware resolves colour and depth from the same camera. Sample
// opposite directions on a common radius to reject sloping flat surfaces.
float eyeZ(vec2 uv){
  return clipRange.x/(clipRange.y-texture2D(zBuffer,uv).r*clipRange.z);
}
float horizon(float z,vec2 d,vec2 p){
  vec2 sides=vec2(eyeZ(p+d),eyeZ(p-d));
  vec2 rel=(z-sides)/max(.35,z);
  // Seams on boxes are close neighbours. Large depth steps (weapon,
  // distant skyline) must never darken the silhouette of a target.
  vec2 h=smoothstep(vec2(.0025),vec2(.021),rel)*(1.-smoothstep(vec2(.025),vec2(.113),abs(rel)));
  float planar=1.-smoothstep(.0008,.006,abs(rel.x+rel.y));
  return max(h.x,h.y)*(1.-planar);
}
vec3 displaySample(vec3 linear){
  // Cheap sRGB fit for gathering the lens footprint in display units.
  vec3 a=sqrt(max(vec3(0.),linear)),b=sqrt(a);
  return max(vec3(0.),.662002687*a+.68412206*b-.3235836*sqrt(b)-.022541147*linear);
}
vec3 exposePort(vec3 linear){
  mat3 toACES=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
  mat3 fromACES=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  vec3 v=toACES*(linear*1.51);
  vec3 a=v*(v+.0245786)-.000090537;
  vec3 b=v*(.983729*v+.432951)+.238081;
  vec3 stock=displaySample(max(vec3(0.),fromACES*(a/b)*1.126));
  vec3 native=displaySample(min(vec3(1.),linear));
  float chroma=max(native.r,max(native.g,native.b))-min(native.r,min(native.g,native.b));
  return mix(native,stock,.57-.24*smoothstep(.32,.67,chroma));
}
#ifndef RAIL_DEPTH
// The resolved input is already SDR. Approximate the sRGB decode, apply
// the fitted ACES display curve and reserve a little room above the paint.
vec3 portStock(vec3 color){
  vec3 linear=color*(color*(color*.305306+.682171)+.012523);
  mat3 toACES=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
  mat3 fromACES=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
  vec3 v=toACES*(linear*1.52);
  vec3 a=v*(v+.0245786)-.000090537;
  vec3 b=v*(.983729*v+.432951)+.238081;
  vec3 printRGB=sqrt(max(vec3(0.),fromACES*(a/b)*1.301));
  // Protect small red visors, amber warnings and the blue rescue cross.
  float chroma=max(color.r,max(color.g,color.b))-min(color.r,min(color.g,color.b));
  return mix(color,printRGB,.48-.18*smoothstep(.31,.76,chroma));
}
#endif
#endif
#ifdef PULSO
uniform vec4 punch,retina,sensation;
uniform bool lensOpen;
uniform sampler2D circle,diffuseFrame;
uniform vec4 taps[10],stock;
#endif
varying vec2 q;
float light(vec3 v){return dot(v,vec3(.2126,.7152,.0722));}
float hash(vec2 p){return fract(sin(dot(p,vec2(53.17,119.49)))*4481.39);}
float cloud(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
  vec2 from=q-focus;
  vec2 screen=q-.5;
  float radius=dot(screen,screen);
  vec2 uv=q-from*impact*.018*exp(-10.*dot(from,from));
  vec3 rgb=texture2D(frame,uv).rgb;
  #ifdef RAIL_DEPTH
    float z=eyeZ(uv);
    vec2 reach=vec2(px.x/px.y,1.)*clamp(.081/max(z,1.),.003,.009);
    float shade=horizon(z,reach*vec2(.74,.36),uv)+horizon(z,reach*vec2(-.36,.74),uv);
    shade+=.64*(horizon(z,reach*vec2(1.54,-.89),uv)+horizon(z,reach*vec2(.89,1.54),uv));
    float contact=1.-.122*shade*(1.-smoothstep(17.,42.,z));
    rgb*=mix(contact,1.,smoothstep(.39,1.,light(rgb)));
  #endif
  #ifdef VECTOR
    // Fallback for a single-sample drone buffer. Estimate the
    // local contour from four half-pixel footprints and filter along it,
    // leaving the reticle, flat paint and axis-aligned trim alone.
    vec2 halfStep=px*.55;
    float nw=light(texture2D(frame,uv+vec2(-halfStep.x,halfStep.y)).rgb);
    float ne=light(texture2D(frame,uv+halfStep).rgb);
    float sw=light(texture2D(frame,uv-halfStep).rgb);
    float se=light(texture2D(frame,uv+vec2(halfStep.x,-halfStep.y)).rgb);
    float hi=max(max(nw,ne),max(sw,se));
    float lo=min(min(nw,ne),min(sw,se));
    float range=hi-lo;
    vec2 tangent=vec2(nw+ne-sw-se,nw+sw-ne-se);
    vec2 span=abs(tangent);
    float angleRatio=min(span.x,span.y)/max(.01,max(span.x,span.y));
    float mask=smoothstep(.056,.245,range)*smoothstep(.02,.36,angleRatio);
    if(mask>.01){
      vec2 axis=tangent*inversesqrt(max(dot(tangent,tangent),.0001))*px*.864;
      vec3 aligned=(texture2D(frame,uv+axis).rgb+texture2D(frame,uv-axis).rgb)*.5;
      rgb=mix(rgb,aligned,.68*mask);
    }
  #endif
  vec3 blurred=vec3(0.);
  vec3 bloom=vec3(0.);
  float bokeh=film*smoothstep(.09,.32,dot(from,from));
  #ifdef PULSO
    // Live hits keep their original timed peripheral response.
    vec2 field=(q-punch.xy)*vec2(punch.w,1.);
    float fall=punch.z*smoothstep(.057,.25,dot(field,field));
    bokeh=lensOpen?0.:max(bokeh,fall);
  #endif
  vec2 radiusPx=px*(2.2+3.2*bokeh);
  #ifdef CONTRAVIA
    vec2 travel=shutter.xy+screen*shutter.z;
    float trail=smoothstep(.0009,.011,length(travel))*smoothstep(.004,.104,radius);
    radiusPx=px*(clamp(.0035/px.y,2.,5.5)+3.2*bokeh);
    #ifdef RAIL_DEPTH
      // A long in-focus band spans all lanes, including the people on
      // the platform. Only the distant city and very near sleeve defocus.
      float farField=smoothstep(12.,39.,z);
      float closeField=1.-smoothstep(.18,.67,z);
      // Keep the near redoubt and flying chips sharp while ducking.
      float coverField=coverFocus*smoothstep(2.4,6.5,z);
      float coc=aperture*max(coverField,max(.92*farField,.31*closeField));
      bokeh=max(bokeh,coc);
      radiusPx=px*clamp(.0033/px.y,1.65,5.8);
      float weightSum=0.;
    #endif
  #endif
  #ifdef PULSO
    float grainAngle=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
    float angle=(grainAngle-.5)*.82;
    mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    float coc=lensOpen?texture2D(circle,uv).r:0.;
    vec4 gather=vec4(0.);
    float maxRadius=clamp(.0126/px.y,5.,17.);
    // The same ten samples serve both defocus and bloom. The radius
    // scales with the viewport so perception is stable across quality tiers.
    // A hit beside the ear softens just that side of the image. A direct
    // blow briefly brings the centre into the same focus sweep as the rim.
    float ear=abs(sensation.x)*smoothstep(-.06,.47,screen.x*sign(sensation.x));
    float haze=min(1.,retina.x*mix(smoothstep(.0,.39,.16+radius),.93,sensation.w)+.66*ear);
    radiusPx=px*(max(2.22,.00435/px.y)+.82*bokeh+haze*(.0055/max(px.y,.00024)));
    bokeh=max(bokeh,min(1.32,haze*1.47));
  #endif
  for(int j=0;j<10;j++){
    #ifdef PULSO
      vec3 s=texture2D(frame,uv+(spin*taps[j].zw)*radiusPx).rgb;
      if(coc>.03){
        vec2 site=uv+(spin*taps[j].xy)*px*(maxRadius*coc);
        vec4 lightSample=texture2D(diffuseFrame,site);
        gather+=vec4(lightSample.rgb*lightSample.rgb,lightSample.a);
      }
    #elif defined(CONTRAVIA)
      // Reuse the ten samples for the exposure during a rail move.
      // No history buffer, so nothing trails a cut or a moving target.
      float jn=float(j)+.5;
      float a=jn*2.39996;
      vec2 offset=vec2(cos(a),sin(a))*radiusPx*(.55+jn*.36);
      vec2 sampleOffset=mix(offset,travel*(.05+.092*jn),trail);
      #ifdef RAIL_DEPTH
        float extent=mix(1.,.21+.17*coc,smoothstep(.02,.25,coc)*(1.-trail));
        vec2 pos=uv+sampleOffset*extent;
        vec3 s=texture2D(frame,pos).rgb;
        float w=1.;
        if(coc>.025&&trail<.01)w=1.-smoothstep(.16,.54,max(0.,1.-eyeZ(pos)/z));
        weightSum+=w;
      #else
        vec3 s=texture2D(frame,uv+sampleOffset).rgb;
      #endif
    #else
      float a=float(j)*2.39996;
      vec2 k=vec2(cos(a),sin(a));
      vec3 s=texture2D(frame,uv+k*radiusPx*(1.+float(j)*.245)).rgb;
    #endif
    // Reserve the halo for hot lamps, signage and reflected sunlight.
    #ifdef RAIL_DEPTH
      float intensity=max(light(s),.72*max(max(s.r,s.g),s.b));
      bloom+=min(s,vec3(2.8))*smoothstep(.28,.82,intensity);
      blurred+=s*w;
    #elif defined(CONTRAVIA)
      bloom+=s*s*smoothstep(.665,.985,max(light(s),.81*max(max(s.r,s.g),s.b)));
    #else
      bloom+=s*s*smoothstep(.58+.10*boxing,.96,max(light(s),boxing*.79*max(max(s.r,s.g),s.b)));
    #endif
    #ifndef RAIL_DEPTH
      blurred+=s;
    #endif
  }
  #ifdef RAIL_DEPTH
    vec3 depthGather=blurred/max(.001,weightSum);
    rgb=mix(rgb,depthGather,max(.72*trail,.79*bokeh)*smoothstep(.6,5.,weightSum));
  #elif defined(CONTRAVIA)
    rgb=mix(rgb,blurred*.1,max(.73*trail,bokeh*.61));
  #else
    rgb=mix(rgb,blurred*.1,bokeh*.64);
  #endif
  #ifdef PULSO
    if(coc>.03){
      vec3 defocus=sqrt(gather.rgb/max(.003,gather.a));
      rgb=mix(rgb,defocus,smoothstep(.045,.76,coc)*smoothstep(.41,3.38,gather.a));
    }
    // Conserve headroom on white cloth, skin highlights and ring lamps.
    float lum=light(rgb);
    rgb+=bloom*.019*(1.-.74*rgb)*(1.-.62*coc);
    vec3 tint=mix(cool,warm,smoothstep(.022,stock.y,lum));
    rgb*=1.+(tint-1.)*(stock.x-stock.z*smoothstep(stock.w,1.,lum));
  #elif defined(CONTRAVIA)
    #ifdef RAIL_DEPTH
    rgb+=bloom*.0083;
    rgb=exposePort(rgb);
    float lum=light(rgb);
    vec3 tint=mix(cool,warm,smoothstep(.11,.74,lum));
    rgb*=mix(vec3(1.),tint,1.-.86*smoothstep(.67,.993,lum));
    #else
    float lum=light(rgb);
    vec3 tint=mix(cool,warm,smoothstep(.11,.74,lum));
    rgb=portStock(rgb);
    rgb*=mix(vec3(1.),tint,1.-.86*smoothstep(.67,.993,lum));
    rgb+=.0145*bloom*(1.-.81*rgb);
    #endif
  #else
    rgb+=bloom*(.021+.006*boxing)*(1.-.54*rgb);
    float lum=light(rgb);
    rgb*=mix(cool,warm,smoothstep(.02,.88,lum));
  #endif
  if(habitat==9.||habitat==1.){
    vec2 p=vec2(q.x*5.-t*.07,q.y*14.);
    float bank=cloud(p)+.4*cloud(p*2.41+vec2(t*.17,0.));
    float fog=bank*exp(-pow(6.*abs(q.y-.39),2.));
    rgb=mix(rgb,vec3(.86,.90,.95),fog*(habitat==9.?.33:.095));
  }else if(habitat==6.){
    float a=.77+.062*sin(6.*q.x+t*.24)+.034*sin(15.*q.x-t*.42);
    float curtain=exp(-abs(q.y-a)*9.)*smoothstep(.52,.93,q.y);
    curtain*=.55+.45*cloud(vec2(q.x*106.+t*.19,t*.37));
    rgb+=mix(vec3(.08,.41,.33),vec3(.28,.16,.39),q.x)*curtain*(1.-lum);
  }else if(habitat==7.){
    vec2 cell=vec2(q.x*16.,q.y*7.+t*.5);
    vec2 center=fract(cell)-.5;
    float r=hash(floor(cell));
    float d=length(center*vec2(.94,1.27));
    float edge=(1.-smoothstep(.012,.04,abs(d-.093)))*step(.77,r);
    rgb=mix(rgb,vec3(.84,.94,1.),edge*(.16+center.y));
  }else if(habitat==5.){
    float snow=smoothstep(.24,.75,lum)*smoothstep(.03,.38,q.y);
    rgb=mix(rgb,vec3(.89,.96,1.),.23*snow);
  }
  #ifdef PULSO
    rgb*=1.-.318*fall;
    if(abs(retina.w)>.00007){
      vec2 split=vec2(retina.w*px.x/px.y,.26*retina.w);
      rgb=mix(rgb,texture2D(frame,uv+split).rgb,min(.18+.11*smoothstep(.02,.18,radius),42.*abs(retina.w)));
    }
    // White fades into a short neutral afterimage. On a body shot the
    // field narrows from below, leaving the opponent's hands readable.
    rgb=mix(rgb,vec3(light(rgb)),sensation.y+.31*ear);
    rgb=mix(rgb,vec3(.98,.985,.995),retina.z*(1.-1.18*radius));
    float wind=sensation.z*smoothstep(.026,.304,radius+.31*max(0.,-screen.y));
    rgb*=1.-.53*wind-.33*ear;
    // Two arced lids, upper one closes first. The UI and the referee's
    // count are composed after the scene and stay legible throughout.
    float shut=retina.y;
    float rim=abs(screen.y+.067*shut)+.24*screen.x*screen.x;
    float lid=smoothstep(.52-.52*shut,.62-.46*shut,rim);
    rgb*=1.-min(.97,lid*smoothstep(0.,.32,shut)*.94+haze*.44*radius);
  #endif
  #ifdef CONTRAVIA
    rgb*=1.-radius*(.365+.26*film);
  #else
    rgb+=.083*(rgb-.5)*(1.-abs(2.*rgb-1.));
    rgb*=1.-radius*(.49+.28*film);
  #endif
  rgb+=impact*vec3(.096,.061,.032)*exp(-26.*dot(from,from));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(t*24.),vec2(.06711,.005838))));
  gl_FragColor=vec4(rgb+(grain-.5)*.012,1.);
}`

export class Lens {
  constructor(id){
    this.id=id
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const cool=id==='pu'?[.92,.975,1.08]:id==='ve'?[.937,.991,1.043]:[.89,.98,1.035]
    const warm=id==='pu'?[1.07,1.016,.95]:id==='ve'?[1.042,1.016,.973]:[1.067,1.02,.96]
    const uniforms=this.u={
      frame:{value:null},px:{value:new T.Vector2()},focus:{value:new T.Vector2(.5,.5)},
      boxing:{value:id==='pu'?1:0},impact:{value:0},film:{value:0},t:{value:0},habitat:{value:-1},cool:{value:new T.Vector3(...cool)},warm:{value:new T.Vector3(...warm)}
    }
    if(id==='pu'){
      uniforms.punch={value:this.punch=new T.Vector4(0,0,0,0)}
      uniforms.lensOpen={value:false}
      uniforms.circle={value:null}
      uniforms.diffuseFrame={value:null}
      uniforms.taps={value:disk.map((v,i)=>new T.Vector4(...v,...halo[i]))}
      uniforms.stock={value:new T.Vector4(...grade)}
      uniforms.retina={value:this.retina=new T.Vector4(0,0,0,0)}
      uniforms.sensation={value:this.sensation=new T.Vector4(0,0,0,0)}
    }
    if(id==='ve')Object.assign(uniforms,{shutter:{value:new T.Vector3()},clipRange:{value:new T.Vector3()},
      zBuffer:{value:null},aperture:{value:0},coverFocus:{value:0}})
    const defines=id==='pu'?{PULSO:1}:id==='ve'?{VECTOR:1,CONTRAVIA:1}:{}
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines,depthTest:false,depthWrite:false})))
  }
  primeFocus(w,link){
    (this.pullFocus??=pullFocus()).prime(w,link)
  }
  depthPass(w,quality){
    const {gl:r,camera}=w,{width,height}=r.domElement
    const gl=r.getContext()
    // Limit memory on integrated GPUs. At high resolutions retain the
    // resolved SDR path instead of allocating another full set of buffers.
    if(!quality||!width||!height||width*height>2560*1440||gl.isContextLost()){
      this.railDepth?.dispose();this.railDepth=null
      this.u.zBuffer.value=null
      return null
    }
    const linear=quality===2&&r.extensions.has('EXT_color_buffer_float')
    const ms=w.multisample&&width<=1920
    const key=width+'x'+height+'-'+linear+'-'+ms
    if(this.railDepth?.key!==key){
      this.railDepth?.dispose()
      const format=linear?gl.RGBA16F:gl.SRGB8_ALPHA8
      const samples=ms?gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES):[]
      const target=new T.WebGLRenderTarget(width,height,{
        samples:[...samples].filter(n=>n<=4).sort((a,b)=>b-a)[0]||0,
        depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType),
        type:linear?T.HalfFloatType:T.UnsignedByteType,
        colorSpace:linear?T.LinearSRGBColorSpace:T.SRGBColorSpace
      })
      target.key=key
      this.railDepth=target
    }
    const n=camera.near,f=camera.far
    this.u.clipRange.value.set(n*f,f,f-n)
    this.u.aperture.value=quality===2?1:.77
    this.u.zBuffer.value=this.railDepth.depthTexture
    return this.railDepth
  }
  // La arquitectura ya tiene su réplica bajo el plano. La segunda vista
  // recoge sólo el convoy, cuerpos y cubiertas que pueden moverse o romperse.
  platform(w,quality){
    const {scene,camera,gl:r,world}=w
    const wet=world?.wetRail
    if(!wet)return
    wet.strength.value=0
    if(!quality||!r.domElement.width||camera.position.y<=0)return
    const {width,height}=r.domElement
    const span=Math.min(quality===2?768:448,Math.ceil(width*.44))
    const target=this.railTarget??=new T.WebGLRenderTarget(span,Math.ceil(span*height/width))
    target.setSize(span,Math.ceil(span*height/width))
    const mirror=this.mirrorCamera??=new T.PerspectiveCamera()
    const direction=this.direction??=new T.Vector3()
    camera.getWorldDirection(direction)
    direction.y=-direction.y
    mirror.position.copy(camera.position);mirror.position.y*=-1
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion)
    mirror.up.set(-mirror.up.x,mirror.up.y,-mirror.up.z)
    mirror.lookAt(direction.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    const hidden=this.excluded??=[]
    const prior=r.getRenderTarget(),background=scene.background,alpha=r.getClearAlpha()
    const color=r.getClearColor(this.mirrorColor??=new T.Color())
    const shadow=r.shadowMap.autoUpdate
    try{
      for(const node of scene.children){
        if(!node.visible||node===world.root||node.isLight||node.userData.platformReflection)continue
        if(node.userData.type!=null&&node.position.y-1.35*node.scale.x+camera.position.y<
          (camera.position.z-node.position.z)*.53)continue
        hidden.push(node);node.visible=false
      }
      for(const node of world.root.children)if(node.visible&&!node.isLight){
        hidden.push(node);node.visible=false
      }
      scene.background=null
      // After a sector change the light has no depth texture yet. Binding
      // a dummy colour texture to a shadow sampler is invalid in WebGL 2.
      r.shadowMap.autoUpdate=shadow&&world.root.children.some(n=>n.isLight&&n.castShadow&&!n.shadow?.map)
      r.setRenderTarget(target);r.setClearColor(0,0)
      r.render(scene,mirror)
      this.mirrorCalls=r.info.render.calls
      this.mirrorTriangles=r.info.render.triangles
      wet.reflection.value=target.texture
      wet.pixel.value.set(1/width,1/height,0)
      wet.strength.value=world.wetness
    }finally{
      r.setRenderTarget(prior);r.setClearColor(color,alpha)
      r.shadowMap.autoUpdate=shadow
      scene.background=background
      for(const node of hidden)node.visible=true
      hidden.length=0
    }
  }
  render(w,enabled,cut,time,flash,focus,quality,spray){
    const r=w.renderer||w.gl
    if(this.id==='vu'){
      const photo=w.photo
      if(enabled){
        if(this.bg?.image!==photo){
          this.bg?.dispose()
          const tex=this.bg=new T.CanvasTexture(photo)
          tex.colorSpace=T.SRGBColorSpace
          tex.center.set(.5,.5)
        }
        const ratio=w.camera.aspect*photo.height/photo.width
        this.bg.repeat.set(Math.min(1,ratio),Math.min(1,1/ratio))
        w.scene.background=this.bg
      }else w.scene.background=null
    }
    if(w.inGym&&w.harbor)w.waterReflection?.()
    if(this.id==='ve'){
      this.mirrorCalls=this.mirrorTriangles=0
      this.platform(w,enabled&&!cut?quality:0)
    }
    if(this.id==='pu'&&r.compile){
      // Link the visible programs as a batch. Reading uniforms on the very
      // first draw of each material otherwise serialises all shader builds.
      // The target scene supplies its lights once. No mesh changes parent.
      const pass=w.inGym?(w.harbor?4:8):w.previewHero?1:2
      if(!(this.prepared&pass)){
        const visible=new T.Group()
        visible.traverse=visit=>w.scene.traverseVisible(node=>{
          if(node.material&&node.layers.test(w.camera.layers))visit(node)
        })
        r.compile(visible,w.camera,w.scene)
        this.prepared=(this.prepared||0)|pass
      }
    }
    // Sweat already has its own depth-dependent circle of confusion.
    // Render it once over the resolved scene, using the undisturbed depth
    // buffer to keep the back of a glove or cheek in front of each bead.
    const depth=this.id==='ve'?this.depthPass(w,enabled?quality:0):null
    const drops=enabled&&quality===2&&spray?.visible&&w.camera.userData.focusDistance>0
    if(drops)spray.visible=false
    if(depth)r.setRenderTarget(depth)
    try{r.render(w.scene,w.camera)}
    finally{if(drops)spray.visible=true;if(depth)r.setRenderTarget(null)}
    this.stats={calls:r.info.render.calls,triangles:r.info.render.triangles}
    if(this.id==='ve'){
      this.stats.calls+=this.mirrorCalls
      this.stats.triangles+=this.mirrorTriangles
    }
    if(!enabled)return
    if(this.id==='ve'&&(this.multisample!==!!(depth?depth.samples:w.multisample)||this.hasDepth!==!!depth)){
      this.multisample=!!(depth?depth.samples:w.multisample)
      this.hasDepth=!!depth
      const pass=this.scene.children[0].material
      if(depth)pass.defines.RAIL_DEPTH=1
      else delete pass.defines.RAIL_DEPTH
      if(this.multisample)delete pass.defines.VECTOR
      else pass.defines.VECTOR=1
      pass.needsUpdate=true
    }
    const {width:x,height:y}=r.domElement,u=this.u
    if(!x||!y)return
    if(depth){
      this.fb?.dispose();this.fb=null
      u.frame.value=depth.texture
      u.px.value.set(1/x,1/y)
    }else if(x!==this.fb?.image.width||y!==this.fb?.image.height){
      this.fb?.dispose()
      this.fb=new T.FramebufferTexture(x,y)
      this.fb.magFilter=this.fb.minFilter=T.LinearFilter
      u.frame.value=this.fb
      u.px.value.set(1/x,1/y)
    }
    u.impact.value=flash
    u.habitat.value=this.id==='vu'?w.biome:-1
    u.focus.value.set(focus.x,1-focus.y)
    u.t.value=time;u.film.value=cut?1:0
    if(this.id==='ve'){
      const {position:p,rotation:r}=w.camera
      u.coverFocus.value=cut||!time?0:w.coverFocus||0
      const flow=u.shutter.value.set(0,0,0)
      // Rail travel has positive Z and hides both hands and targets.
      // Reduced motion freezes the lens clock. A changed sector, a pause,
      // combat or the first frame after a cut resets the shutter instantly.
      const moving=!cut&&time>0&&p.z>.12&&!w.hand.root.visible&&!w.units.some(unit=>unit.root.visible)
      const dt=time-this.lastRailTime
      if(moving&&this.lastRail===w.world&&dt>0&&dt<.12&&this.zRail>p.z){
        const exposure=Math.min(1,.014/dt)
        const limit=v=>Math.max(-.009,Math.min(.009,v*exposure))
        flow.set(limit((this.xRail-p.x)*.082+(r.y-this.yawRail)*.58),
          limit((this.yRail-p.y)*.14+r.x-this.pitchRail),
          Math.min(.031,(this.zRail-p.z)*.205*exposure))
      }
      this.lastRail=moving?w.world:null
      this.lastRailTime=time
      this.xRail=p.x;this.yRail=p.y;this.zRail=p.z
      this.yawRail=r.y;this.pitchRail=r.x
    }
    if(!depth)r.copyFramebufferToTexture(this.fb)
    if(this.id==='pu'){
      u.lensOpen.value=!!(quality===2&&w.camera.userData.focusDistance>0&&
        (this.pullFocus??=pullFocus())(w,u))
    }
    const auto=r.autoClear
    r.autoClear=false
    try{
      r.render(this.scene,this.camera)
      if(drops){
        r.render(spray,w.camera)
        this.stats.calls+=r.info.render.calls
        this.stats.triangles+=r.info.render.triangles
      }
    }finally{r.autoClear=auto}
  }
}
