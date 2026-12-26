import * as T from 'three'
import {randomSource} from './surfaces.js'

export const sunDir=new T.Vector3(.535,.213,-.824).normalize()
const tau=Math.PI*2
export function pass(fragmentShader,uniforms={}){
  const scene=new T.Scene(),cam=new T.Camera()
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader
  }))
  quad.frustumCulled=false;scene.add(quad)
  const draw=(renderer,out)=>{renderer.setRenderTarget(out);renderer.render(scene,cam)}
  draw.uniforms=uniforms
  return draw
}
export function target(w,h,type,depth=false){
  const rt=new T.WebGLRenderTarget(w,h,{type,depthBuffer:depth})
  return rt
}
export function atmosphere(scene,renderer,time,type,calm){
  const random=randomSource(38971)
  const data=new Uint8Array(64**3)
  for(let i=0;i<data.length;i++)data[i]=random()*256
  const noise=new T.Data3DTexture(data,64,64,64)
  noise.format=T.RedFormat;noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping
  noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true
  // Integración en una cáscara atmosférica. La radiancia de las nubes se
  // reutiliza mientras la cámara baja y sirve también para la luz indirecta.
  const dome=target(1536,768,type),probe=target(256,128,type)
  const bake=pass(`
    varying vec2 st;
    uniform highp sampler3D field;
    uniform vec3 sun;
    float n(vec3 p){return texture(field,p/64.).r;}
    float density(vec3 p){
      vec3 q=p*vec3(1.1,3.5,1.1);
      float f=n(q)*.53+n(q*2.08)*.26+n(q*4.3)*.14+n(q*8.9)*.07;
      return smoothstep(.49,.735,f)*smoothstep(.84,1.17,p.y)*(1.-smoothstep(1.36,1.93,p.y));
    }
    void main(){
      vec2 a=(st-.5)*vec2(6.2831853,3.1415926);
      vec3 d=vec3(cos(a.x)*cos(a.y),sin(a.y),sin(a.x)*cos(a.y));
      float mu=max(0.,dot(d,sun));
      vec3 sky=mix(vec3(1.12,.265,.046),vec3(.038,.248,.46),smoothstep(.04,.46,d.y));
      sky=mix(sky,vec3(.022,.092,.23),smoothstep(.52,1.,d.y));
      sky+=vec3(.45,.14,.015)*pow(mu,9.)+vec3(1.75,.49,.033)*pow(mu,120.);
      vec3 light=vec3(0.);
      float trans=1.;
      if(d.y>.004){
        vec3 ray=vec3(d.x,max(d.y,.065),d.z);
        float stepSize=1.09/16.;
        for(int i=0;i<16;i++){
          vec3 p=ray*((.85+(float(i)+.5)*stepSize)/ray.y);
          float rho=density(p);
          if(rho<.003)continue;
          float lit=exp(-2.7*density(p+sun*.29)-1.24*density(p+sun*.71));
          vec3 scatter=mix(vec3(.12,.058,.105),vec3(1.42,.54,.202),lit);
          scatter+=vec3(1.1,.39,.068)*pow(mu,14.)*lit;
          float alpha=1.-exp(-rho*stepSize*4.8/(.28+ray.y));
          light+=trans*alpha*scatter;
          trans*=1.-alpha;
          if(trans<.01)break;
        }
      }
      float fade=smoothstep(.007,.112,d.y);
      sky=mix(sky,light+sky*trans,fade);
      sky=mix(vec3(.038,.086,.096),sky,smoothstep(-.16,.0,d.y));
      gl_FragColor=vec4(sky,mix(1.,trans,fade));
    }`,{field:{value:noise},sun:{value:sunDir}})
  const down=pass('varying vec2 st;uniform sampler2D chart;void main(){gl_FragColor=vec4(texture2D(chart,st).rgb,1.);}',{chart:{value:dome.texture}})
  function generate(){
    bake(renderer,dome);down(renderer,probe)
    probe.texture.mapping=T.EquirectangularReflectionMapping
    probe.texture.needsPMREMUpdate=true
    scene.environment=probe.texture;scene.environmentIntensity=.48
    renderer.setRenderTarget(null)
  }
  generate()
  const sky=new T.Mesh(new T.SphereGeometry(4500,40,20),new T.ShaderMaterial({
    depthWrite:false,side:T.BackSide,
    uniforms:{chart:{value:dome.texture},sun:{value:sunDir},elapsed:time},
    vertexShader:`varying vec3 ray;
      void main(){ray=position;vec4 clip=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      gl_Position=clip.xyww;}`,
    fragmentShader:`varying vec3 ray;
      uniform sampler2D chart;
      uniform float elapsed;
      uniform vec3 sun;
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5,asin(d.y)/3.1415926+.5);
        uv.x=fract(uv.x+.0014*sin(elapsed*.054)*smoothstep(.0,.27,d.y));
        vec4 air=texture2D(chart,uv);
        vec3 a=mat3(viewMatrix)*d,b=mat3(viewMatrix)*sun;
        float arc=length(a.xy/max(.01,-a.z)-b.xy/max(.01,-b.z));
        float disk=1.-smoothstep(.024,.028,arc);
        float halo=exp(-arc*18.)+1.9*exp(-arc*49.);
        vec3 c=air.rgb+vec3(8.2,5.9,3.16)*disk*(.18+.82*air.a)
          +vec3(2.8,1.41,.39)*halo*(.44+.56*air.a);
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.frustumCulled=false;sky.renderOrder=10;sky.layers.enable(1)
  scene.add(sky)
  // Relámpagos ramificados en el banco de nubes mar adentro, sin destellos
  // de pantalla ni cambios en la luz de pista.
  const bolts=new T.Group()
  const paths=[]
  function branch(a,b,level){
    if(level===0){paths.push(...a.toArray(),...b.toArray());return}
    const mid=a.clone().lerp(b,.5)
    mid.x+=(random()-.5)*a.distanceTo(b)*.52
    branch(a,mid,level-1);branch(mid,b,level-1)
    if(level>=3&&random()<.48){
      const l=a.distanceTo(b)*.47
      branch(mid,mid.clone().add(new T.Vector3((random()-.5)*l*1.6,-l,0)),level-2)
    }
  }
  branch(new T.Vector3(0,226,0),new T.Vector3(44,15,0),6)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(paths,3))
  const filament=new T.LineSegments(geo,new T.LineBasicMaterial({color:new T.Color(4,4,6),transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}))
  bolts.add(filament);scene.add(bolts)
  function advance(camera){
    const k=time.value%31,alpha=Math.max(0,1-Math.abs(k-19.8)/.54)
    bolts.visible=!calm&&alpha>0
    if(!bolts.visible)return
    const a=1.05+.18*Math.sin(Math.floor(time.value/31)*tau*.41)
    bolts.position.copy(camera.position).add(new T.Vector3(Math.sin(a)*940,0,-Math.cos(a)*940))
    bolts.rotation.y=-a;filament.material.opacity=alpha*.7
  }
  return {advance,generate,noise}
}
