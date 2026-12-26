import * as T from 'three'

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
uniform vec4 punch;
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
  vec3 blurred=vec3(0.);
  vec3 bloom=vec3(0.);
  float bokeh=film*smoothstep(.09,.32,dot(from,from));
  #ifdef PULSO
    // Spend the existing bloom taps on pulling the distant stands out
    // of focus. Protect the moving head, glove, and nearby spray.
    vec2 field=(q-punch.xy)*vec2(punch.w,1.);
    float fall=punch.z*smoothstep(.057,.25,dot(field,field));
    bokeh=max(bokeh,fall);
  #endif
  vec2 radiusPx=px*(2.2+3.2*bokeh);
  #ifdef PULSO
    float angle=hash(gl_FragCoord.xy)*6.2831853*fall;
    radiusPx=px*(2.2+3.2*bokeh-3.07*fall);
  #endif
  for(int j=0;j<10;j++){
    float a=float(j)*2.39996;
    #ifdef PULSO
      a+=angle;
    #endif
    vec2 k=vec2(cos(a),sin(a));
    vec3 s=texture2D(frame,uv+k*radiusPx*(1.+float(j)*.245)).rgb;
    // Reserve the halo for hot lamps, signage and reflected sunlight.
    bloom+=s*s*smoothstep(.58+.10*boxing,.96,max(light(s),boxing*.79*max(max(s.r,s.g),s.b)));
    blurred+=s;
  }
  rgb=mix(rgb,blurred*.1,bokeh*.64);
  rgb+=bloom*(.021+.006*boxing)*(1.-.54*rgb);
  float lum=light(rgb);
  rgb*=mix(cool,warm,smoothstep(.02,.88,lum));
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
    if(id==='pu')uniforms.punch={value:this.punch=new T.Vector4(0,0,0,0)}
    const defines=id==='pu'?{PULSO:1}:{}
    this.scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines,depthTest:false,depthWrite:false})))
  }
  render(w,enabled,cut,time,flash,focus){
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
    r.render(w.scene,w.camera)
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
    const auto=r.autoClear
    r.autoClear=false
    r.render(this.scene,this.camera)
    r.autoClear=auto
  }
}
