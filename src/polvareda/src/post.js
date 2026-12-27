// HDR, particulas suaves, desenfoque de movimiento, bloom, tono y grano
import * as T from 'three'
const VS='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}'
export class Post{
  constructor(ren,cal){this.r=ren;this.cal=cal;this.esc=new T.Scene();this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);this.q=new T.Mesh(new T.PlaneGeometry(2,2));this.q.frustumCulled=false;this.esc.add(this.q)
    const M=(f,u)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});const v=x=>({value:x})
    this.copia=M('varying vec2 u;uniform sampler2D t;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(min(c.rgb,vec3(60.)),c.a);}',{t:v(null)})
    this.baja=M(`varying vec2 u;uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0.);c+=texture2D(t,u).rgb*4.;c+=texture2D(t,u+p*vec2(1,1)).rgb+texture2D(t,u+p*vec2(-1,1)).rgb+texture2D(t,u+p*vec2(1,-1)).rgb+texture2D(t,u+p*vec2(-1,-1)).rgb;c/=8.;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(k,k*2.4,l);c=min(c,vec3(9.));}gl_FragColor=vec4(c,1.);}`,{t:v(null),p:v(new T.Vector2()),k:v(0)})
    this.sube=M(`varying vec2 u;uniform sampler2D t,b;uniform vec2 p;uniform float w;void main(){vec3 c=texture2D(t,u+p*vec2(1,0)).rgb+texture2D(t,u-p*vec2(1,0)).rgb+texture2D(t,u+p*vec2(0,1)).rgb+texture2D(t,u-p*vec2(0,1)).rgb;c=c*.17+(texture2D(t,u+p).rgb+texture2D(t,u-p).rgb+texture2D(t,u+p*vec2(1,-1)).rgb+texture2D(t,u+p*vec2(-1,1)).rgb)*.08;gl_FragColor=vec4(texture2D(b,u).rgb+c*w,1.);}`,{t:v(null),b:v(null),p:v(new T.Vector2()),w:v(1)})
    this.fin=M(`varying vec2 u;uniform sampler2D t,tB,tZ;uniform mat4 mI,mP;uniform vec2 cn,px;uniform float mot,exp,vin,gr,T,rj,cr,lente,bl;uniform vec3 fun;
      vec3 agx(vec3 c){const mat3 a=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956);const mat3 b=mat3(.856627153315983,.137318972929847,.11189821299995,.0951212405381588,.761241990602591,.0767994186031903,.0482516061458583,.101439036467562,.811302368396859);const mat3 d=mat3(1.1271005818144368,-.1413297634984383,-.14132976349843826,-.11060664309660323,1.157823702216272,-.11060664309660294,-.016493938717834573,-.016493938717834257,1.2519364065950405);const mat3 e=mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187);
        c=b*(a*max(c,0.));c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x2=c*c,x4=x2*x2;c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
        c=pow(max(c,0.),vec3(1.24));float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.22;c=d*c;c=pow(max(c,0.),vec3(2.2));c=e*c;return pow(clamp(c,0.,1.),vec3(1./2.2));}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=u;vec2 c=u-.5;q+=c*dot(c,c)*lente;vec3 o;
        if(mot>.001){float z=texture2D(tZ,q).r;vec4 w=mI*vec4(q*2.-1.,z*2.-1.,1.);w/=w.w;vec4 p=mP*w;vec2 b=(p.xy/p.w*.5+.5-q)*mot;float zl=cn.x*cn.y/(cn.y-z*(cn.y-cn.x));b*=smoothstep(1.4,2.6,zl)*texture2D(t,q).a;float l=length(b);if(l>.022)b*=.022/l;if(l<.72*px.x){o=texture2D(t,q).rgb;}else{float j=h(gl_FragCoord.xy+T)-.5;o=vec3(0.);float s=0.;for(int i=0;i<8;i++){vec2 r=q+b*((float(i)+j)/7.-.5);float zz=texture2D(tZ,r).r;zz=cn.x*cn.y/(cn.y-zz*(cn.y-cn.x));// El polvo y el talud no arrastran las siluetas de los pilotos.
          vec4 tap=texture2D(t,r);
          float edge=1.-smoothstep(.075,.37,abs(zl-zz)/max(.5,zl));
          float k=max(tap.a*step(1.8,zz)*edge,.0001);o+=min(tap.rgb,vec3(30.))*k;s+=k;}o/=max(s,.0001);if(s<.01)o=texture2D(t,q).rgb;}}
        else{o=texture2D(t,q).rgb;}
        // reconstruccion de bordes
        vec3 n1=texture2D(t,q+vec2(px.x,0.)).rgb,n2=texture2D(t,q-vec2(px.x,0.)).rgb,n3=texture2D(t,q+vec2(0.,px.y)).rgb,n4=texture2D(t,q-vec2(0.,px.y)).rgb;if(rj>0.&&mot<.001){vec3 av=(n1+n2+n3+n4)*.25;o=max(o+(o-av)*rj*.35,0.);}
        // Comprimir el halo en el centro de los focos. Conservar la
        // luminancia del metal y el tono de las camisetas bajo las torres.
        vec3 halo=texture2D(tB,q).rgb;
        float bright=dot(o,vec3(.2126,.7152,.0722));
        float spread=dot(halo,vec3(.2126,.7152,.0722));
        o+=halo*bl/(1.+spread*.068+bright*.36);o*=exp;
        float shoulder=dot(o,vec3(.2126,.7152,.0722));
        o/=1.+max(0.,shoulder-1.5)*.064;float vg=dot(c*vec2(1.05,1.15),c*vec2(1.05,1.15));o*=1.-vin*vg;vec3 e=agx(o);e+=(1.-e)*vec3(-.004,.001,.008)+e*vec3(.008,0.,-.01);e+=(h(gl_FragCoord.xy*.71+fract(T)*91.)-.5)*gr;e=mix(e,fun,cr);gl_FragColor=vec4(e,1.);}`,
      {t:v(null),tB:v(null),tZ:v(null),mI:v(new T.Matrix4()),mP:v(new T.Matrix4()),cn:v(new T.Vector2()),px:v(new T.Vector2()),mot:v(0),exp:v(1),vin:v(.75),gr:v(.022),T:v(0),rj:v(0),cr:v(0),lente:v(0),bl:v(.09),fun:v(new T.Color(.12,.05,.03))})
    this.pv=new T.Matrix4();this.pvA=new T.Matrix4();this.tam(1,1)}
  tam(w,h){if(w===this.w&&h===this.h)return;this.w=w;this.h=h;for(const k of['A','B'])this[k]?.dispose();this.bl?.forEach(b=>b.dispose());const o={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter};this.A=new T.WebGLRenderTarget(w,h,{...o,samples:this.cal.msaa,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)});this.B=new T.WebGLRenderTarget(w,h,{...o,depthBuffer:false});this.bl=[];let a=w,b=h;for(let i=0;i<this.cal.bloom;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.bl.push(new T.WebGLRenderTarget(a,b,{...o,depthBuffer:false}),new T.WebGLRenderTarget(a,b,{...o,depthBuffer:false}))}}
  pase(m,d){this.q.material=m;this.r.setRenderTarget(d);this.r.render(this.esc,this.cam)}
  dibujar(esc,cam,polvo,op,dest=null){const r=this.r;r.setRenderTarget(this.A);r.render(esc,cam);const ac=r.autoClear;r.autoClear=false;this.copia.uniforms.t.value=this.A.texture;this.pase(this.copia,this.B)
    if(polvo){polvo.u.tZ.value=this.A.depthTexture;polvo.u.res.value.set(this.w,this.h);polvo.u.cn.value.set(cam.near,cam.far);r.setRenderTarget(this.B);r.render(polvo.esc,cam)}
    const n=this.cal.bloom;let s=this.B;for(let i=0;i<n;i++){const d=this.bl[i*2];this.baja.uniforms.t.value=s.texture;this.baja.uniforms.p.value.set(1/s.width,1/s.height);this.baja.uniforms.k.value=i?0:1.35/op.exp;this.pase(this.baja,d);s=d}
    for(let i=n-2;i>=0;i--){const d=this.bl[i*2+1],u=this.sube.uniforms;u.t.value=s.texture;u.b.value=this.bl[i*2].texture;u.p.value.set(1/s.width,1/s.height);u.w.value=.9;this.pase(this.sube,d);s=d}
    const u=this.fin.uniforms;u.t.value=this.B.texture;u.tB.value=n?s.texture:this.B.texture;u.bl.value=n?op.bl??.10:0;u.tZ.value=this.A.depthTexture;u.exp.value=op.exp;u.cn.value.set(cam.near,cam.far);u.px.value.set(1/this.w,1/this.h);u.T.value=op.T%10;u.rj.value=op.nit||0;u.cr.value=op.fundido||0;u.lente.value=op.lente||0
    this.pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);u.mI.value.copy(this.pv).invert();u.mP.value.copy(this.pvA);u.mot.value=op.corte?0:op.mot||0;this.pase(this.fin,dest);this.pvA.copy(this.pv);r.setRenderTarget(null);r.autoClear=ac}
}
