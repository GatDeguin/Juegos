import * as T from 'three'
import {center,half} from './race.mjs'
import {bridges,bridgeStart} from './quay.js'
import {sunDirection} from './lighting.js'
import {grit} from './surfaces.js'

const level=-1.9
// Dirección, longitud de onda, amplitud vertical y horizontal. La red de
// boyas y el shader comparten la dispersión de aguas profundas.
const spectrum=[
  [-.59,.81,6.9,.076,.154],[.31,.95,3.8,.053,.116],
  [-.86,-.51,2.54,.027,.067],[.7,-.71,1.63,.014,.039]
].map(([x,z,length,h,a])=>{
  const k=Math.PI*2/length,n=Math.hypot(x,z)
  return {x:x/n,z:z/n,k,h,a,w:Math.sqrt(9.81*k)}
})
// Respuesta estacionaria de una boya amarrada. La fuerza restauradora
// resulta del volumen sumergido adicional. Resolver cada frecuencia evita
// integrar de nuevo todo el oleaje al saltar a una marca de la repetición.
const heaveFrequency=Math.sqrt(1000*9.81*Math.PI*.48**2/164)
export function sampleRiver(x,z,t){
  let y=level,heave=level,dx=0,dz=0,sx=0,sz=0,xx=1,zz=1,xz=0
  for(const wave of spectrum){
    const phase=wave.k*(wave.x*x+wave.z*z)-wave.w*t
    const s=Math.sin(phase),c=Math.cos(phase)
    y+=wave.h*s
    const ratio=wave.w/heaveFrequency,elastic=1-ratio**2,drag=1.36*ratio
    heave+=wave.h*(elastic*s+drag*c)/(elastic**2+drag**2)
    dx+=wave.x*wave.a*c;dz+=wave.z*wave.a*c
    sx+=wave.x*wave.h*wave.k*c;sz+=wave.z*wave.h*wave.k*c
    const d=wave.a*wave.k*s
    xx-=d*wave.x**2;zz-=d*wave.z**2;xz-=d*wave.x*wave.z
  }
  return {x:x+dx,y,z:z+dz,sx,sz,heave,jacobian:xx*zz-xz*xz}
}

// Mayor teselado al lado de la baranda. Coinciden los límites de los tramos.
export function riverStrip(material,start){
  const first=Math.max(start,885)
  const cols=68,rows=(start+48-first)*2
  const g=new T.BufferGeometry(),positions=[],uv=[],index=[]
  for(let j=0;j<=rows;j++){
    const d=first+j*.5,bank=center(d)+half(d)
    for(let i=0;i<=cols;i++){
      const f=i/cols,width=.21*f+.79*f*f
      positions.push(bank+(105-bank)*width,level,-d)
      uv.push(f,j/rows)
      if(i&&j){
        const k=j*(cols+1)+i
        index.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  const mesh=new T.Mesh(g,material)
  // Primero se resuelve la profundidad de la calle y la baranda.
  mesh.renderOrder=5
  return mesh
}

const vertexShader=`
  uniform float raceTime;
  varying vec3 pointWS;
  varying vec3 tangentX,tangentZ;
  varying float offshore;
  void wave(vec2 axis,float k,float h,float a,float w,inout vec3 p){
    float phase=k*dot(axis,position.xz)-w*raceTime;
    float s=sin(phase),c=cos(phase);
    p.xz+=axis*a*c;p.y+=h*s;
    vec3 deriv=k*vec3(-axis.x*a*s,h*c,-axis.y*a*s);
    tangentX+=axis.x*deriv;
    tangentZ+=axis.y*deriv;
  }
  void main(){
    vec3 p=position;
    tangentX=vec3(1.,0.,0.);
    tangentZ=vec3(0.,0.,1.);
    ${spectrum.map(({x,z,k,h,a,w})=>'wave(vec2('+x+','+z+'),'+k+','+h+','+a+','+w+',p);').join('\n')}
    offshore=uv.x;
    pointWS=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const fragmentShader=`
  uniform float raceTime;
  uniform bool mirrorReady;
  uniform mat4 mirrorMatrix;
  uniform sampler2D mirrorMap,noiseMap,ripples;
  uniform vec3 sunDir;
  varying vec3 pointWS,tangentX,tangentZ;
  varying float offshore;
  float pierDistance(vec2 q){
    float d=100.;
    for(int i=0;i<3;i++){
      float dz=q.y+vec3(${bridges.map(x=>x.toFixed(1))})[i];
      float dx=q.x-vec3(${bridges.map(s=>bridgeStart(s).toFixed(3))})[i];
      float pillar=abs(mod(dx+6.5,13.)-6.5);
      d=min(d,length(max(vec2(pillar,abs(dz))-vec2(1.62,3.6),0.)));
    }
    return d;
  }
  void main(){
    vec3 eye=cameraPosition-pointWS;
    float dist=length(eye);
    vec3 V=eye/dist;
    vec2 q=pointWS.xz;
    float t=raceTime;
    vec3 crest=cross(tangentZ,tangentX);
    float jacobian=crest.y;
    vec3 N=normalize(crest);
    vec3 a=texture2D(noiseMap,q*vec2(.112,.174)+t*vec2(.013,-.031)).rgb;
    vec3 b=texture2D(noiseMap,q.yx*vec2(.25,.147)+t*vec2(-.039,.021)).rgb;
    vec2 micro=(a.gb+b.bg-1.)*.135;
    N.xz+=micro;
    N=normalize(N);
    vec3 R=reflect(-V,N);
    float NV=clamp(dot(V,N),0.,1.);
    float fresnel=.022+.978*pow(1.-NV,5.);
    float pier=pierDistance(q);
    float edge=min(offshore*22.,pier);
    float deep=.29+2.65*smoothstep(.0,3.6,edge)+.54*a.r;
    // Absorción selectiva. Las cáusticas solo llegan al lecho poco profundo.
    vec3 through=exp(-vec3(1.12,.53,.44)*deep/max(.45,NV));
    float caustic=pow(1.-abs(a.g-b.g),18.)+pow(1.-abs(a.r-b.b),24.);
    vec3 bed=vec3(.29,.24,.138)*(.58+1.97*caustic);
    vec3 body=mix(vec3(.019,.108,.137)*(.8+.32*b.r),bed,through);
    vec3 reflected=mix(vec3(.72,.59,.45),vec3(.19,.38,.61),clamp(R.y*1.7,0.,1.));
    if(mirrorReady){
      vec4 clip=mirrorMatrix*vec4(q.x,-1.9,q.y,1.);
      vec2 at=clip.xy/clip.w*.5+.5+vec2(N.x,-N.z)*vec2(.054,.121);
      vec2 box=min(at,1.-at);
      float margin=smoothstep(.0,.034,min(box.x,box.y));
      reflected=mix(reflected,texture2D(mirrorMap,at).rgb,margin);
    }else{
      reflected*=.39+texture2D(ripples,q*.046+vec2(.0,-.012*t)).rgb;
      reflected*=.42+.58*smoothstep(0.,3.6,pier);
    }
    vec3 color=mix(body,reflected,.16+.79*fresnel);
    float glint=max(dot(R,sunDir),0.);
    color+=vec3(1.,.68,.32)*(5.7*pow(glint,436.)+.73*pow(glint,42.));
    float wash=(1.-smoothstep(.03,.77,edge))*(.26+.77*a.g);
    float breaking=1.-smoothstep(.61,.758,jacobian+.06*b.g);
    float foam=clamp(wash+breaking*smoothstep(.31,.75,.4*a.b+.6*b.g),0.,1.);
    color=mix(color,vec3(.84,.92,.91),.78*foam);
    color=mix(color,vec3(.335,.461,.597),1.-exp(-.000032*dist*dist));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }
`

// Los flotadores se inclinan según las tangentes del mismo parche de agua.
// Con una pequeña diferencia entre la línea de flotación y el centro de
// empuje se conserva el calado y se amortigua el cabeceo de las olas cortas.
function moorings(scene){
  const pieces=[]
  const shape=new T.LatheGeometry([[0,-.36],[.29,-.32],[.48,-.13],[.48,.16],[.41,.21],[.38,.24],[.20,.67],[.15,.7],[.14,.87],[0,.87]].map(p=>new T.Vector2(...p)),20)
  const buoy=new T.MeshStandardMaterial({color:0xdd4619,roughness:.36,metalness:.14})
  const white=new T.MeshStandardMaterial({color:0xfff4ca,roughness:.28})
  const ring=new T.CylinderGeometry(.28,.328,.126,20)
  const top=new T.TorusGeometry(.097,.023,6,14)
  const steel=new T.MeshStandardMaterial({color:0x333332,roughness:.36,metalness:.71})
  for(let s=970;s<1320;s+=18){
    if(bridges.some(d=>Math.abs(s-d)<6))continue
    const x=center(s)+half(s)+5.2+Math.sin(s)*1.39
    const obj=new T.Mesh(shape,buoy)
    const belt=new T.Mesh(ring,white),hook=new T.Mesh(top,steel)
    hook.position.y=.94;belt.position.y=.428
    obj.add(belt,hook)
    obj.traverse(m=>m.layers.enable(1))
    scene.add(obj);pieces.push({obj,x,s})
  }
  const up=new T.Vector3(0,1,0),normal=new T.Vector3()
  return r=>{
    for(const {obj,x,s} of pieces){
      obj.visible=s>r.s-10&&s<r.s+102
      if(!obj.visible)continue
      const a=sampleRiver(x,-s,r.t)
      obj.position.set(a.x,a.heave,a.z)
      obj.quaternion.setFromUnitVectors(up,normal.set(-a.sx*.77,1,-a.sz*.77).normalize())
    }
  }
}

export function moldau(scene,engine,mats){
  const move=moorings(scene)
  const mirror=new T.PerspectiveCamera(),look=new T.Vector3(),size=new T.Vector2()
  mirror.layers.set(1)
  const target=new T.WebGLRenderTarget(1,1,{type:engine.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType})
  const u={raceTime:{value:0},noiseMap:{value:grit},ripples:{value:mats.water.map},mirrorMap:{value:null},
    sunDir:{value:sunDirection.clone().normalize()},mirrorReady:{value:false},mirrorMatrix:{value:new T.Matrix4()}}
  mats.water=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,side:T.DoubleSide})
  return (r,camera,low,simpleSky)=>{
    u.raceTime.value=r.t
    move(r)
    u.mirrorReady.value=false
    if(low||r.s<818){u.mirrorMap.value=null;return}
    // La segunda capa solo contiene la orilla, las boyas, las luces y el cielo.
    // No se repiten el ciclista, los efectos de pantalla ni el mapa de sombras.
    engine.getDrawingBufferSize(size)
    const k=Math.min(.4,576/Math.max(size.x,size.y))
    target.setSize(Math.ceil(size.x*k),Math.ceil(size.y*k))
    mirror.position.copy(camera.position)
    mirror.position.y=2*level-camera.position.y
    mirror.up.set(0,1,0).applyQuaternion(camera.quaternion);mirror.up.y*=-1
    camera.getWorldDirection(look);look.y*=-1
    mirror.lookAt(look.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirror.updateMatrixWorld()
    u.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    const saved=engine.getRenderTarget(),auto=engine.shadowMap.autoUpdate
    engine.shadowMap.autoUpdate=false
    simpleSky.value=true
    try{
      engine.setRenderTarget(target)
      engine.render(scene,mirror)
    }finally{
      engine.setRenderTarget(saved)
      engine.shadowMap.autoUpdate=auto
      simpleSky.value=low
    }
    u.mirrorReady.value=true
    u.mirrorMap.value=target.texture
  }
}
