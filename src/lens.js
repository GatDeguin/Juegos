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
  #ifdef VECTOR
    // The drone renderer resolves to a single-sample buffer. Estimate the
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
    #else
      float a=float(j)*2.39996;
      vec2 k=vec2(cos(a),sin(a));
      vec3 s=texture2D(frame,uv+k*radiusPx*(1.+float(j)*.245)).rgb;
    #endif
    // Reserve the halo for hot lamps, signage and reflected sunlight.
    bloom+=s*s*smoothstep(.58+.10*boxing,.96,max(light(s),boxing*.79*max(max(s.r,s.g),s.b)));
    blurred+=s;
  }
  rgb=mix(rgb,blurred*.1,bokeh*.64);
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
  rgb+=.083*(rgb-.5)*(1.-abs(2.*rgb-1.));
  rgb*=1.-radius*(.49+.28*film);
  rgb+=impact*vec3(.096,.061,.032)*exp(-26.*dot(from,from));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(t*24.),vec2(.06711,.005838))));
  gl_FragColor=vec4(rgb+(grain-.5)*.012,1.);
}`

export class Lens {
  constructor(id){
    this.id=id
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const cool=id==='pu'?[.92,.975,1.08]:id==='ve'?[.86,.98,1.06]:[.89,.98,1.035]
    const warm=id==='pu'?[1.07,1.016,.95]:id==='ve'?[1.04,1.035,1]:[1.067,1.02,.96]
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
    const defines=id==='pu'?{PULSO:1}:id==='ve'?{VECTOR:1}:{}
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines,depthTest:false,depthWrite:false})))
  }
  primeFocus(w,link){
    (this.pullFocus??=pullFocus()).prime(w,link)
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
    const drops=enabled&&quality===2&&spray?.visible&&w.camera.userData.focusDistance>0
    if(drops)spray.visible=false
    try{r.render(w.scene,w.camera)}
    finally{if(drops)spray.visible=true}
    this.stats={calls:r.info.render.calls,triangles:r.info.render.triangles}
    if(!enabled)return
    const {width:x,height:y}=r.domElement,u=this.u
    if(!x||!y)return
    if(x!==this.fb?.image.width||y!==this.fb?.image.height){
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
    r.copyFramebufferToTexture(this.fb)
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
