import * as T from 'three'
import {center,elevation} from './race.mjs'
import {grit} from './surfaces.js'

// Ocho chorros parabólicos. Los centros de las coronas del agua coinciden
// con el final de cada parábola. El mismo reloj gobierna las gotas y la luz.
export function fountain(scene,mats){
  const time={value:0},origin=new T.Vector3(center(527),elevation(527),-527)
  const water=new T.MeshStandardMaterial({roughness:.126,metalness:.22,envMapIntensity:1.67,side:T.DoubleSide})
  water.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{jetTime:time,basin:{value:origin},ripples:{value:grit}})
    s.vertexShader='varying vec3 waterPos;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      waterPos=position;
    `)
    s.fragmentShader='uniform float jetTime; uniform vec3 basin; uniform sampler2D ripples; varying vec3 waterPos;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 q=waterPos.xz-basin.xz;
      bool upper=waterPos.y-basin.y>.9;
      vec2 slope=vec2(0.);
      float foam=0.,focus=1.;
      for(int i=0;i<8;i++){
        float a=float(i)*.78539816;
        vec2 offset=q-vec2(cos(a),sin(a))*(upper?.13:1.06);
        float r=length(offset);
        float phase=54.*r-jetTime*14.+a;
        float weight=exp(-r*3.6);
        slope+=offset/max(.001,r)*cos(phase)*weight*.25;
        focus-=weight*sin(phase)*1.41;
        foam+=weight*weight;
      }
      vec3 flow=texture2D(ripples,q*.52+vec2(.035,.017)*jetTime).rgb;
      slope+=(flow.gb-.5)*.18;
      normal=normalize(mat3(viewMatrix)*vec3(slope.x,1.,slope.y));
      float caustic=1./max(.17,abs(focus));
      float k=clamp(foam*(.53+flow.b),0.,1.);
      diffuseColor.rgb=mix(vec3(.046,.162,.171)*(.61+caustic*.38),vec3(.71,.88,.94),k);
      totalEmissiveRadiance+=vec3(.044,.068,.072)*caustic;
    `)
  }
  mats.basin=water
  const seed=new Float32Array(8*260*3)
  for(let i=0;i<seed.length;i+=3){
    seed[i]=(i/3)%8
    seed[i+1]=(i*.618033989)%1
    seed[i+2]=(i*.73205081)%1
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(seed,3))
  const height={value:720}
  const spray=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{jetTime:time,screenHeight:height},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float jetTime,screenHeight;
      varying float sparkle;
      void main(){
        float a=position.x*.78539816;
        vec2 dir=vec2(cos(a),sin(a));
        float age=fract(.98*position.y+jetTime*1.05);
        float t=min(age*1.52,1.);
        float scatter=position.z-.5;
        vec2 location=dir*(.08+.98*t);
        float h=1.35+1.75*t-2.61*t*t;
        float jitter=sin(631.*position.y+7.*a);
        location+=vec2(-dir.y,dir.x)*scatter*(.016+.032*t*t);
        h+=jitter*(.006+.017*t*t);
        if(age>.658){
          float life=(age-.658)*2.924;
          h=.5+life*(.57+.19*jitter-.76*life);
          location+=life*(dir*scatter*.31+vec2(dir.y,-dir.x)*jitter*.14);
        }
        vec4 p=modelViewMatrix*vec4(location.x,h,location.y,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(screenHeight*(.007+.012*position.z)*projectionMatrix[1][1]/max(.18,-p.z),1.,13.);
        sparkle=.44+pow(max(0.,jitter),6.)*1.86;
      }`,
    fragmentShader:`
      varying float sparkle;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float radial=1.-smoothstep(.11,1.,dot(q,q));
        gl_FragColor=vec4(mix(vec3(.47,.74,.86),vec3(1.,.94,.82),min(1.,sparkle))*sparkle,radial*.65);
        #include <colorspace_fragment>
      }`
  }))
  spray.position.copy(origin)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.95)
  spray.onBeforeRender=r=>{height.value=r.domElement.height}
  scene.add(spray)
  return (r,low)=>{
    time.value=r.t
    spray.visible=r.s>440&&r.s<537
    geometry.setDrawRange(0,low?1040:2080)
  }
}
