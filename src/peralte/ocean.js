import * as T from 'three'
import {track,LENGTH} from './route.js'
import {randomSource,fbm,relief} from './surfaces.js'
import {sunDir,target} from './atmosphere.js'

export const seaLevel=track(LENGTH).y-5.4
const tau=Math.PI*2
// Dirección, longitud y amplitud de cada tren de ondas. La GPU y las boyas
// comparten el espectro, la dispersión de aguas profundas y la fase.
const waves=[[1,.31,12,.38],[-.5,.9,6.7,.23],[.19,-1,4.2,.144],[.86,.52,2.04,.063],[-.82,-.55,1.21,.045]]
  .map(([x,z,length,a])=>new T.Vector4(x/Math.hypot(x,z),z/Math.hypot(x,z),tau/length,a))

function floating(x,z,t){
  const p=new T.Vector3(x,seaLevel,z),dx=new T.Vector3(1,0,0),dz=new T.Vector3(0,0,1)
  for(const w of waves){
    const phase=w.z*(w.x*x+w.y*z)-Math.sqrt(9.81*w.z)*t,s=w.w*Math.sin(phase),c=w.w*Math.cos(phase)
    p.x+=w.x*c;p.y+=s;p.z+=w.y*c
    const slope=new T.Vector3(-s*w.x,c,-s*w.y)
    dx.addScaledVector(slope,w.x*w.z);dz.addScaledVector(slope,w.y*w.z)
  }
  return {p,n:dz.cross(dx).normalize()}
}
function buoyLine(scene){
  const shapes=[[.34,.38,.55,0xff4914,-.08],[.248,.34,.28,0xffefca,.33],[.15,.23,.32,0xe43115,.63],[.04,.045,.73,0x38373b,1.14],[.093,.08,.18,0xffae24,1.6]]
  const station=Array.from({length:25},(_,i)=>{
    const a=track(1512+i*16,26+9*Math.sin(i*.35)+i%2*3)
    return [a.x,a.z]
  })
  const pieces=shapes.map(([r,R,h,c,y])=>{
    const geo=new T.CylinderGeometry(r,R,h,12).translate(0,y,0)
    const mesh=new T.InstancedMesh(geo,new T.MeshStandardMaterial({color:c,roughness:.32}),station.length)
    mesh.layers.enable(1);mesh.frustumCulled=false;scene.add(mesh)
    return mesh
  })
  const d=new T.Object3D(),up=new T.Vector3(0,1,0)
  d.scale.setScalar(1.48)
  return (s,t)=>{
    for(const mesh of pieces)mesh.visible=s>1230
    if(s<=1230)return
    station.forEach(([x,z],i)=>{
      const {p,n}=floating(x,z,t)
      d.position.copy(p);d.quaternion.setFromUnitVectors(up,n);d.updateMatrix()
      for(const mesh of pieces)mesh.setMatrixAt(i,d.matrix)
    })
    for(const mesh of pieces)mesh.instanceMatrix.needsUpdate=true
  }
}
function ripples(){
  const n=256,h=new Float32Array(n*n),rng=randomSource(7465)
  for(let i=0;i<h.length;i++){
    const u=(i%n)/n,v=Math.floor(i/n)/n
    h[i]=.74*fbm(u*16,v*32)+.035*rng()
    // El borde del mapa es periódico.
    if(i%n<4||Math.floor(i/n)<4)h[i]=.36+(h[i]-.36)*Math.min(i%n,Math.floor(i/n))/4
  }
  return relief(h,n,2.1)
}
function coast(){
  // Perfil del borde del acantilado para la profundidad de la plataforma.
  const pixels=new Uint8Array(2048)
  let s=0
  for(let i=0;i<2048;i++){
    while(s<1999&&-track(s).z<i)s++
    pixels[i]=Math.round(track(s,5.8).x+64)
  }
  const line=new T.DataTexture(pixels,2048,1,T.RedFormat)
  line.magFilter=line.minFilter=T.LinearFilter;line.needsUpdate=true
  return line
}
function grid(){
  const rings=120,div=172
  const geometry=new T.PlaneGeometry(1,1,div,rings),pos=geometry.attributes.position
  for(let i=0;i<=rings;i++)for(let j=0;j<=div;j++){
    const r=i===0?0:4*Math.expm1(i/rings*7.3),a=j/div*tau
    pos.setXYZ(i*(div+1)+j,r*Math.sin(a),0,r*Math.cos(a))
  }
  return geometry
}
export function ocean(scene,time,type){
  const mirrorCamera=new T.PerspectiveCamera(),vp=new T.Matrix4()
  const reflection=target(512,288,type,true)
  const aboveWater=[new T.Plane(new T.Vector3(0,1,0),-seaLevel)]
  mirrorCamera.layers.set(1)
  const buoys=buoyLine(scene)
  const water=new T.Mesh(grid(),new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{elapsed:time,waves:{value:waves},sea:{value:seaLevel},sun:{value:sunDir},
      coast:{value:coast()},ripples:{value:ripples()},reflected:{value:reflection.texture},mirrorVP:{value:vp}},
    vertexShader:`
      varying vec3 at,geometric;
      varying vec4 reflectedCoord;
      varying float jacobian;
      uniform vec4 waves[5];uniform float elapsed,sea;
      uniform mat4 mirrorVP;
      void main(){
        vec3 p=position+vec3(cameraPosition.x,sea,cameraPosition.z);
        vec2 base=p.xz;
        float fade=1.-smoothstep(54.,380.,length(position));
        vec3 dx=vec3(1.,0.,0.),dz=vec3(0.,0.,1.);
        for(int i=0;i<5;i++){
          vec4 w=waves[i];
          float phase=w.z*dot(w.xy,base)-sqrt(9.81*w.z)*elapsed;
          float c=cos(phase)*w.w*fade,s=sin(phase)*w.w*fade;
          p+=vec3(w.x*c,s,w.y*c);
          vec3 slope=vec3(-w.x*s,c,-w.y*s)*w.z;
          dx+=slope*w.x;dz+=slope*w.y;
        }
        jacobian=dx.x*dz.z-dx.z*dz.x;
        geometric=normalize(cross(dz,dx));
        reflectedCoord=mirrorVP*vec4(p.x,sea,p.z,1.);
        at=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 at,geometric;
      varying vec4 reflectedCoord;
      varying float jacobian;
      uniform float elapsed;uniform vec3 sun;
      uniform sampler2D reflected,ripples,coast;
      void main(){
        vec3 toEye=cameraPosition-at;
        float dist=length(toEye);
        vec3 v=toEye/dist;
        float level=max(1.,dist*.006);
        vec2 u=at.xz;
        vec2 a=texture2D(ripples,u/13.+vec2(.014,-.021)*elapsed).rg-.5;
        vec2 b=texture2D(ripples,u.yx/39.+vec2(-.017,.008)*elapsed).gr-.5;
        vec2 c=texture2D(ripples,(u-cameraPosition.xz)/480.+vec2(0.,.004)*elapsed+cameraPosition.xz/480.).rg-.5;
        vec2 slope=(a+b)*(.74/level)+c*.53;
        vec3 n=normalize(geometric+vec3(slope.x,0.,slope.y));
        vec2 uv=reflectedCoord.xy/reflectedCoord.w*.5+.5;
        vec3 env=texture2D(reflected,clamp(uv+(n.xz*.052)/level,.001,.999)).rgb;
        float fresnel=.035+.89*pow(1.-max(dot(n,v),.0),4.);
        float beach=texture2D(coast,vec2(-at.z/2048.,.5)).r*255.-64.;
        float shore=max(0.,u.x-beach)+max(-u.y-1770.,0.);
        float bathymetry=.62+shore*.155+.22*sin(u.x*.41+u.y*.24);
        float depth=bathymetry/max(.27,v.y);
        vec3 attenuation=exp(-depth*vec3(.44,.171,.13));
        vec2 f=vec2(sin(u.x*1.56+elapsed+sin(1.2*u.y)),cos(u.y*1.78+sin(u.x*.8+elapsed)));
        float caustic=pow(max(0.,1.-abs(f.x+f.y+slope.x)),10.);
        vec3 bed=vec3(.66,.92,.58)*(.62+caustic*.78);
        vec3 seaColor=mix(vec3(.004,.177,.184),bed,attenuation);
        float glint=max(0.,dot(normalize(v+sun),n));
        vec3 shine=vec3(1.,.65,.25)*(pow(glint,95.)*1.38+pow(glint,640.)*7.);
        float foam=1.-smoothstep(.35,.64,jacobian+.32*a.x);
        foam+=1.-smoothstep(.18,2.74,shore+1.4*b.x+.76*sin(u.y*.68+elapsed));
        float streak=sin(1.7*u.y+.14*u.x+elapsed*1.2+16.*c.y);
        float riffle=(.045*streak+.25*c.x)*(1.-smoothstep(310.,930.,dist));
        // Compress only the hottest sun glints. Keep the wave and foam contrast.
        vec3 water=mix(seaColor,env,fresnel*.40)+shine*.61/(1.+.19*shine);
        water*=1.+riffle;
        water=mix(water,vec3(1.13,1.18,1.07),clamp(foam*.75,0.,.92));
        float mist=smoothstep(650.,4300.,dist);
        water=mix(water,vec3(.077,.218,.243)+vec3(.34,.106,.012)*pow(glint,80.),mist*.91);
        gl_FragColor=vec4(water,1.);
      }`
  }))
  water.frustumCulled=false;water.renderOrder=3
  scene.add(water)
  let last=-10
  function reflect(renderer,camera,r,fast){
    buoys(r.s,time.value)
    if(r.t>=last&&r.t-last<(fast?.084:.033)&&last>=0)return
    last=r.t
    mirrorCamera.position.copy(camera.position)
    mirrorCamera.position.y=2*seaLevel-camera.position.y
    const e=camera.rotation
    mirrorCamera.rotation.set(-e.x,e.y,-e.z,e.order)
    mirrorCamera.projectionMatrix.copy(camera.projectionMatrix)
    mirrorCamera.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    mirrorCamera.updateMatrixWorld()
    vp.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse)
    renderer.setRenderTarget(reflection);renderer.clear()
    const previous=renderer.clippingPlanes
    renderer.clippingPlanes=aboveWater
    try{renderer.render(scene,mirrorCamera)}finally{renderer.clippingPlanes=previous}
  }
  function resize(w,h){
    reflection.setSize(Math.ceil(w*.38),Math.ceil(h*.38));last=-10
  }
  return {reflect,resize}
}
