import * as T from 'three'

// Cámara virtual bajo el plano Y=0. En los milímetros de agua sobre la
// cancha sólo se resuelven las siluetas grandes y las fuentes luminosas.
// Conservar el entorno filtrado para el resto del estadio.
export function wetMirror(renderer,scene,pitch,lights,boards,post,ball,rigs){
 const set=new T.Scene(),eye=new T.PerspectiveCamera()
 const flipY=new T.Matrix4().makeScale(1,-1,1),flipX=new T.Matrix4().makeScale(-1,1,1)
 const target=new T.WebGLRenderTarget(512,288,{type:T.HalfFloatType})
 const vp=new T.Matrix4(),clear=new T.Color(),active={value:0}
 const frame=new T.MeshBasicMaterial({color:0xdce2eb})
 const orb=new T.Mesh(new T.SphereGeometry(.11,18,12),new T.MeshBasicMaterial({map:ball.material.map}))
 orb.matrixAutoUpdate=false
 set.add(orb)
 const linked=[]
 // Se comparten los mapas animados y los colores HDR. No se toca la
 // visibilidad de la escena principal ni se vuelven a generar sombras.
 scene.traverse(o=>{
  if(!o.isMesh)return
  if(o.material!==lights&&o.material!==post&&!boards.includes(o.material))return
  const copy=o.isInstancedMesh?o.clone():new T.Mesh(o.geometry,o.material===post?frame:o.material)
  copy.matrixAutoUpdate=false
  set.add(copy)
  linked.push([o,copy])
 })
 const silhouettes=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshBasicMaterial(),rigs.length*11)
 silhouettes.frustumCulled=false
 set.add(silhouettes)
 const item=new T.Object3D(),up=new T.Vector3(0,1,0),dir=new T.Vector3(),ink=new T.Color()
 let count=0
 function part(a,b,r,color){
  dir.subVectors(b,a)
  const len=dir.length()
  item.position.lerpVectors(a,b,.5)
  item.scale.set(r,len*.5+r*.48,r)
  if(len>.0001)item.quaternion.setFromUnitVectors(up,dir.multiplyScalar(1/len))
  item.updateMatrix()
  silhouettes.setMatrixAt(count,item.matrix)
  silhouettes.setColorAt(count++,ink.copy(color).multiplyScalar(.59))
 }
 function pose(){
  count=0
  for(const {g,J:j,kit} of rigs){
   if(!g.visible)continue
   part(j.pel,j.chest,.194,kit.sleeve.color)
   part(j.head,j.head,.182,kit.skin.color)
   part(j.lh,j.rh,.145,kit.shorts.color)
   for(const s of ['l','r']){
    part(j[s+'h'],j[s+'k'],.093,kit.shorts.color)
    part(j[s+'k'],j[s+'a'],.067,kit.sock.color)
    part(j[s+'a'],j[s+'t'],.064,kit.boot.color)
    part(j[s+'s'],j[s+'w'],.061,kit.skin.color)
   }
  }
  silhouettes.count=count
  silhouettes.instanceMatrix.needsUpdate=true
  if(silhouettes.instanceColor)silhouettes.instanceColor.needsUpdate=true
 }
 const material=pitch.material,base=material.onBeforeCompile
 material.onBeforeCompile=(sh,r)=>{
  base.call(material,sh,r)
  Object.assign(sh.uniforms,{mirrorImage:{value:target.texture},mirrorVP:{value:vp},mirrorOn:active})
  sh.fragmentShader='uniform sampler2D mirrorImage;uniform mat4 mirrorVP;uniform float mirrorOn;\n'+sh.fragmentShader
   .replace('#include <opaque_fragment>',`
    if(mirrorOn>.5 && film>.018){
     // Fresnel de agua, normal perturbada por el tren de gotas. La luz
     // que cruza la película alcanza la fibra unos mm más abajo.
     vec3 N=normalize(mix(vec3(0.,1.,0.),inverseTransformDirection(normal,viewMatrix),.35+.48*amplitude));
     float fresnel=.0204+.9796*pow(1.-clamp(dot(turfEye,N),0.,1.),5.);
     vec3 through=refract(-turfEye,N,1./1.333);
     vec2 shift=through.xz*(.003+.009*film)/max(.24,-through.y);
     vec3 bed=textureGrad(fiberMap,fieldUV+mat2(.394,.057,-.057,.394)*shift,ddxUV,ddyUV).rgb;
     outgoingLight*=mix(vec3(1.),clamp((bed+.045)/(fScan+.045),.57,1.52),film*.48);
     vec4 projected=mirrorVP*vec4(vWp,1.);
     vec2 uvMirror=.5+.5*projected.xy/max(.01,projected.w);
     uvMirror+=N.xz*vec2(.091,.183)*(.36+.64*film);
     vec2 border=min(uvMirror,1.-uvMirror);
     float inside=smoothstep(0.,.019,min(border.x,border.y));
     vec4 mirrored=texture2D(mirrorImage,uvMirror);
     float strength=inside*film*(.042+.87*fresnel)*contactShade;
     // RGB ya está premultiplicado por el filtrado sobre negro transparente.
     outgoingLight=outgoingLight*(1.-strength*mirrored.a)+strength*min(mirrored.rgb,vec3(3.7));
    }
    #include <opaque_fragment>`)
 }
 material.needsUpdate=true
 return function reflect(source,rain,quality){
  active.value=0
  if(!rain||quality==='baja'||source.position.y<.035)return
  const width=quality==='alta'?512:288
  const height=Math.max(96,Math.min(640,Math.round(width/source.aspect)))
  if(target.width!==width||target.height!==height)target.setSize(width,height)
  source.updateMatrixWorld()
  eye.matrixAutoUpdate=false
  eye.matrix.multiplyMatrices(flipY,source.matrixWorld).multiply(flipX)
  eye.updateMatrixWorld(true)
  eye.projectionMatrix.copy(source.projectionMatrix)
  eye.projectionMatrix.elements[8]*=-1
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert()
  vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  for(const [o,copy] of linked){
   o.updateWorldMatrix(true,false)
   copy.matrix.copy(o.matrixWorld)
   copy.matrixWorldNeedsUpdate=true
   copy.visible=o.visible
  }
  ball.updateWorldMatrix(true,false)
  orb.matrix.copy(ball.matrixWorld)
  orb.matrixWorldNeedsUpdate=true
  pose()
  const old=renderer.getRenderTarget(),alpha=renderer.getClearAlpha(),auto=renderer.autoClear
  renderer.getClearColor(clear)
  try{
   renderer.setRenderTarget(target)
   renderer.setClearColor(0,0)
   renderer.autoClear=true
   renderer.render(set,eye)
   active.value=1
  }finally{
   renderer.setRenderTarget(old)
   renderer.setClearColor(clear,alpha)
   renderer.autoClear=auto
  }
 }
}
