import * as T from 'three'
import {pass,sunDir,target} from './atmosphere.js'

// Mantener los valores lineales hasta el último paso. El brillo y la niebla
// se integran a resolución reducida. Las siluetas y el HUD quedan nítidos.
export function film(renderer,type,noise,time,sun){
  const main=target(1,1,type,true)
  main.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  const air=target(1,1,type),bright=target(1,1,type),soft=target(1,1,type)
  const uniforms={
    frame:{value:main.texture},depth:{value:main.depthTexture},fogField:{value:noise},
    scattering:{value:air.texture},bloom:{value:soft.texture},sun:{value:sunDir},
    solarMap:{value:null},toShadow:{value:sun.shadow.matrix},elapsed:time,
    eye:{value:new T.Vector3()},worldRay:{value:new T.Matrix4()},pixel:{value:new T.Vector2()},
    nearFar:{value:new T.Vector2()}
  }
  const shared=`
    varying vec2 st;
    uniform sampler2D frame,depth;
    uniform vec2 pixel,nearFar;
    float zview(vec2 p){
      float d=texture2D(depth,p).r;
      return nearFar.x/(1.-d*(1.-nearFar.x/nearFar.y));
    }`
  const integrate=pass(shared+`
    #include <packing>
    uniform highp sampler3D fogField;
    uniform sampler2D solarMap;
    uniform mat4 toShadow,worldRay;
    uniform vec3 eye,sun;
    uniform float elapsed;
    float visibility(vec3 pos){
      vec3 q=(toShadow*vec4(pos,1.)).xyz;
      if(any(lessThan(q,vec3(.0)))||any(greaterThan(q,vec3(1.))))return 1.;
      float sampleZ=unpackRGBAToDepth(texture2D(solarMap,q.xy));
      return step(q.z-.001,sampleZ);
    }
    void main(){
      vec3 dir=(worldRay*vec4(2.*st-1.,0.,1.)).xyz;
      float len=min(92.,zview(st)*length(dir));
      dir=normalize(dir);
      float forward=pow(max(dot(dir,sun),0.),12.);
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      float optical=0.,direct=0.;
      for(int i=0;i<10;i++){
        float f=(float(i)+jitter)*.1;
        vec3 p=eye+dir*len*f;
        float h=p.y-eye.y;
        vec3 v=(p+vec3(elapsed*.61,0.,0.))*vec3(.0024,.004,.0024);
        float mass=texture(fogField,v).r;
        float density=exp(-.045*max(-10.,h))*(.32+.91*mass)*(.0013+.00083*exp(-.012*max(0.,p.y+175.)));
        float tau=density*len*.1;
        direct+=visibility(p)*tau*exp(-optical);
        optical+=tau;
      }
      vec3 haze=vec3(.33,.415,.54)*(1.-exp(-optical));
      vec3 rays=vec3(1.,.49,.13)*direct*(.18+1.27*forward);
      gl_FragColor=vec4(haze+rays,exp(-optical));
    }`,uniforms)
  const threshold=pass(shared+`
    vec3 highlight(vec2 uv){
      vec3 c=texture2D(frame,uv).rgb;
      float hot=max(c.r,max(c.g,c.b));
      return c*smoothstep(.94,2.13,hot);
    }
    void main(){
      vec2 o=pixel*.98;
      gl_FragColor=vec4(.25*(highlight(st+o)+highlight(st-o)+highlight(st+vec2(o.x,-o.y))+highlight(st+vec2(-o.x,o.y))),1.);
    }`,uniforms)
  const spread=pass(`varying vec2 st;uniform sampler2D source;uniform vec2 offset;
    void main(){
      vec2 o=offset;vec2 d=vec2(o.x,-o.y);
      gl_FragColor=.25*(texture2D(source,st+o)+texture2D(source,st-o)+texture2D(source,st+d)+texture2D(source,st-d));
    }`,{source:{value:bright.texture},offset:{value:new T.Vector2()}})
  // Oclusión de contacto y primer rebote difuso a partir de píxeles vecinos.
  const composite=pass(shared+`
    uniform sampler2D scattering,bloom;
    float occ(vec2 uv,float z){
      float dz=z-zview(uv);
      return smoothstep(.014,.15,dz)*(1.-smoothstep(.22,1.24,dz));
    }
    void main(){
      float z=zview(st);
      vec3 col=texture2D(frame,st).rgb;
      if(z<46.){
        float radius=clamp(.132/max(z,.55),pixel.y*2.,.034);
        vec2 d=vec2(radius*pixel.x/pixel.y,0.);
        vec2 e=vec2(0.,radius);
        float ao=0.;
        vec3 bounce=vec3(0.);
        for(int i=0;i<4;i++){
          vec2 o=i==0?d:i==1?e:i==2?(d-e)*.39:(d+e)*.39;
          float a=occ(st+o,z),b=occ(st-o,z);
          ao+=max(0.,(a+b)-.44);
          bounce+=min(texture2D(frame,st+o).rgb,vec3(1.))*a+min(texture2D(frame,st-o).rgb,vec3(1.))*b;
        }
        float closeUp=1.-smoothstep(20.,46.,z);
        col*=1.-min(.38,ao*.117)*closeUp;
        col+=bounce*sqrt(max(col,vec3(.0)))*.041*closeUp;
      }
      vec4 haze=texture2D(scattering,st);
      col=col*haze.a+haze.rgb;
      col+=texture2D(bloom,st).rgb*.15;
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      gl_FragColor.rgb+=(grain-.5)*.012;
    }`,uniforms)
  return {
    resize(w,h,samples){
      main.samples=samples;main.setSize(w,h)
      air.setSize(Math.ceil(w/3),Math.ceil(h/3))
      bright.setSize(Math.ceil(w/4),Math.ceil(h/4))
      soft.setSize(bright.width,bright.height)
      uniforms.pixel.value.set(1/w,1/h)
    },
    draw(scene,camera,offscreen){
      renderer.setRenderTarget(main);renderer.clear();renderer.render(scene,camera)
      if(offscreen){renderer.setRenderTarget(null);return}
      uniforms.eye.value.copy(camera.position)
      uniforms.nearFar.value.set(camera.near,camera.far)
      uniforms.worldRay.value.copy(camera.matrixWorld).setPosition(0,0,0).multiply(camera.projectionMatrixInverse)
      uniforms.solarMap.value=sun.shadow.map.texture
      integrate(renderer,air)
      threshold(renderer,bright)
      for(let i=0;i<3;i++){
        const w=(.75+i*.94)
        spread.uniforms.offset.value.set(w/bright.width,w/bright.height)
        spread.uniforms.source.value=i%2?soft.texture:bright.texture
        spread(renderer,i%2?bright:soft)
      }
      composite(renderer,null)
    }
  }
}
