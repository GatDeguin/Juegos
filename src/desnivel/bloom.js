import * as T from 'three'

// Dos escalas de dispersión de la luz en espacio lineal. El primer nivel
// integra 4x4 píxeles reales, sin elegir un solo punto brillante por celda.
export function bloom(engine,vertexShader,geometry){
  const buffer=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const near=buffer(),far=buffer()
  const u={source:{value:null},stepUV:{value:new T.Vector2()},extract:{value:true}}
  const m=new T.ShaderMaterial({vertexShader,uniforms:u,depthWrite:false,depthTest:false,fragmentShader:`
    varying vec2 v;
    uniform sampler2D source;
    uniform vec2 stepUV;
    uniform bool extract;
    vec3 sampleLight(vec2 dir){
      vec3 c=texture2D(source,v+stepUV*dir).rgb;
      if(!extract)return c;
      float y=dot(c,vec3(.2126,.7152,.0722));
      return min(c,vec3(6.))*smoothstep(.47,1.71,y);
    }
    void main(){
      vec3 value=sampleLight(vec2(-1.,1.))+sampleLight(vec2(1.))+sampleLight(vec2(-1.))+sampleLight(vec2(1.,-1.));
      if(!extract){
        value+=2.*sampleLight(vec2(0.));
        value+=.5*(sampleLight(vec2(-2.,0.))+sampleLight(vec2(2.,0.))+sampleLight(vec2(0.,-2.))+sampleLight(vec2(0.,2.)));
        value*=.5;
      }
      gl_FragColor=vec4(value*.25,1.);
    }
  `})
  const quad=new T.Mesh(geometry,m)
  quad.frustumCulled=false
  function draw(target,src,camera,extract){
    u.source.value=src.texture
    u.stepUV.value.set(1/src.width,1/src.height)
    u.extract.value=extract
    engine.setRenderTarget(target)
    engine.render(quad,camera)
  }
  return {
    small:{value:near.texture},large:{value:far.texture},
    resize(w,h){
      near.setSize(Math.ceil(w/4),Math.ceil(h/4))
      far.setSize(Math.ceil(w/12),Math.ceil(h/12))
    },
    render(src,camera){
      draw(near,src,camera,true)
      draw(far,near,camera,false)
    },
    release(){
      u.source.value=null
      near.dispose()
      far.dispose()
    }
  }
}
