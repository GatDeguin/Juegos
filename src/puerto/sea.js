import * as T from 'three'

const datum=-.62
// Horizontal direction, wavelength in metres, amplitude and choppiness.
// Share the spectrum between the vertex shader and the mooring.
const swell=[[.38,.92,4.8,.102,.78],[-.65,.76,2.45,.057,.81],[.86,.51,1.21,.038,.84],[-.23,.97,.68,.021,.77]]
  .map(([x,z,l,a,q])=>{
    const k=2*Math.PI/l,r=Math.hypot(x,z)
    return {x:x/r,z:z/r,k,a,q,omega:Math.sqrt(9.81*k)}
  })

export function sampleSea(x,z,time,out){
  let y=datum,dx=0,dz=0,p=x,r=z
  for(const w of swell){
    const f=w.k*(x*w.x+z*w.z)-w.omega*time,c=w.a*Math.cos(f)
    y+=w.a*Math.sin(f);dx+=w.k*w.x*c;dz+=w.k*w.z*c
    p+=w.q*w.x*c;r+=w.q*w.z*c
  }
  out.set(p,y,r);out.dx=dx;out.dz=dz
  return out
}

const vertexShader=`
uniform float seconds;
uniform mat4 mirrorVP;
varying vec4 projected;
varying vec3 pos,slope;
void main(){
  vec3 p=position;
  vec2 tilt=vec2(0.);
  mat2 J=mat2(1.);
  ${swell.map(w=>`{
    vec2 d=vec2(${w.x},${w.z});
    float a=${w.k}*dot(d,position.xz)-seconds*${w.omega};
    float s=sin(a)*${w.a},c=cos(a)*${w.a};
    p.xz+=d*c*${w.q};
    p.y+=s;
    tilt+=d*c*${w.k};
    J-=mat2(d*d.x,d*d.y)*(s*${w.k*w.q});
  }`).join('\n')}
  float det=J[0].x*J[1].y-J[1].x*J[0].y;
  slope=vec3(tilt,det);
  pos=p;
  projected=mirrorVP*vec4(p,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`

const fragmentShader=`
uniform float seconds;
uniform sampler2D turbulence,reflection;
uniform bool planar;
uniform vec3 sun;
varying vec4 projected;
varying vec3 pos,slope;
void main(){
  vec3 V=normalize(cameraPosition-pos);
  vec2 p=pos.xz;
  vec2 small=texture2D(turbulence,p*.123+seconds*vec2(.025,-.045)).rg-.5;
  vec2 wind=texture2D(turbulence,p*vec2(.072,.24)-seconds*.028).gb-.5;
  vec2 tilt=slope.xy+.15*small+.12*wind;
  vec3 N=normalize(vec3(-tilt.x,1.,-tilt.y));
  float fresnel=.028+.972*pow(1.-clamp(dot(V,N),0.,1.),5.);
  vec3 R=reflect(-V,N);
  vec3 reflected=mix(vec3(.36,.5,.67),vec3(.62,.236,.081),pow(max(dot(R,sun),0.),8.));
  if(planar){
    vec2 uv=.5+.5*projected.xy/projected.w+vec2(.056,.094)*tilt;
    reflected=mix(reflected,texture2D(reflection,clamp(uv,.003,.997)).rgb,.81);
  }
  // Beer-Lambert extinction over a shelf which falls away from the quay.
  float depth=max(.12,.52+(-p.y-7.)*.38+pos.y+.62);
  vec3 transmission=exp(-vec3(.79,.35,.22)*depth/max(.27,dot(V,N)));
  vec2 ray=p*vec2(3.,4.)+tilt*4.;
  float caustic=pow(1.-abs(sin(ray.x+seconds)*cos(ray.y-seconds*.6)),12.);
  vec3 water=mix(vec3(.013,.094,.15),vec3(.19,.39,.36)+.56*caustic,transmission);
  vec3 col=mix(water,reflected,.21+.59*fresnel);
  float glitter=pow(max(0.,dot(R,sun)),260.);
  col+=vec3(4.4,1.85,.54)*glitter;
  float foam=(1.-smoothstep(.63,.81,slope.z))*smoothstep(.16,.56,small.x+wind.y+.36);
  col=mix(col,vec3(.94,.86,.74),foam*.83);
  col=mix(col,vec3(.61,.52,.51),smoothstep(12.,56.,length(cameraPosition-pos))*.75);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function sea(w,group,u){
  const mirror=new T.PerspectiveCamera(),dir=new T.Vector3(),target=new T.Vector3()
  mirror.layers.set(4)
  const rt=new T.WebGLRenderTarget(384,216)
  rt.texture.name='Puerto Sur · espejo de agua'
  const uniforms={...u,reflection:{value:rt.texture},mirrorVP:{value:new T.Matrix4()},planar:{value:false}}
  // Spend vertices on crests by the pier, not underneath the far skyline.
  const grid=new T.PlaneGeometry(1,1,102,74)
  const {position,uv}=grid.attributes
  for(let i=0;i<position.count;i++){
    const v=uv.getY(i)
    const z=7+37*v*(.39+.61*v)
    position.setXYZ(i,-3+(5+z*1.13)*uv.getX(i),datum,-z)
  }
  const mesh=new T.Mesh(grid,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide}))
  mesh.name='Dársena · ola de fondo y marejada'
  group.add(mesh)
  let then=-1,quality=0,refresh=true
  const last=new T.Vector3(),rotation=new T.Quaternion()
  w.waterReflection=()=>{
    const c=w.camera,t=u.seconds.value
    if(!quality||!group.visible)return
    if(!refresh&&t-then<(quality>1?.1:.19)&&last.distanceToSquared(c.position)<.004&&rotation.angleTo(c.quaternion)<.028&&mirror.aspect===c.aspect)return
    refresh=false;then=t;last.copy(c.position);rotation.copy(c.quaternion)
    mirror.aspect=c.aspect
    mirror.position.copy(c.position);mirror.position.y=2*datum-c.position.y
    c.getWorldDirection(dir);dir.y*=-1
    mirror.up.set(0,1,0).applyQuaternion(c.quaternion);mirror.up.y*=-1
    mirror.lookAt(target.copy(mirror.position).add(dir))
    mirror.projectionMatrix.copy(c.projectionMatrix)
    mirror.projectionMatrixInverse.copy(c.projectionMatrixInverse)
    mirror.updateMatrixWorld()
    uniforms.mirrorVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    // Only the sky and harbour silhouette use layer 4. No recursion or
    // second pass over the boxer, UI, particles, water or shadow maps.
    const r=w.renderer||w.gl,old=r.getRenderTarget(),shadow=r.shadowMap.autoUpdate
    try{
      r.shadowMap.autoUpdate=false
      r.setRenderTarget(rt);r.render(w.scene,mirror)
    }finally{r.setRenderTarget(old);r.shadowMap.autoUpdate=shadow}
  }
  return level=>{
    if(!level)refresh=true
    quality=level;uniforms.planar.value=level>0
  }
}
