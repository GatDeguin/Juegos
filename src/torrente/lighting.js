import * as T from 'three'

// All world shaders feed the same linear scene buffer as the standard PBR materials.
export const light = `
const vec3 sunlight=normalize(vec3(.62,1.,-.52));
uniform sampler2D sunDepth;
uniform mat4 sunVP;
uniform float outdoor;
vec3 radiance(vec3 c){return pow(max(c,vec3(0.)),vec3(2.2));}
vec3 lightUV(vec3 p){return (sunVP*vec4(p,1.)).xyz*.5+.5;}
float visibility(vec3 q){
 float border=max(abs(q.x-.5),abs(q.y-.5));
 return mix(step(q.z-.00049,textureLod(sunDepth,q.xy,0.).r),1.,smoothstep(.40,.495,border));
}
// 9-tap tent PCF. Bias along the normal covers grazing faces of the cliff.
float sunAt(vec3 p,vec3 n){
 if(outdoor<.5)return 1.;
 vec3 q=lightUV(p+n*.084);
 if(max(abs(q.x-.5),abs(q.y-.5))>.5)return 1.;
 float lit=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  float w=(2.-abs(float(i)))*(2.-abs(float(j)));
  lit+=w*visibility(q+vec3(vec2(i,j)*.00113,0.));
 }
 return lit/16.;
}
`

// One local bounce via a reflective shadow map. Each visible texel records
// the surface normal and a 2-palette diffuse flux. Sample in the vertex
// shader at metre scale for stable, low-frequency irradiance.
export const bounce=light+`
uniform sampler2D sunFlux;
uniform mat4 sunInverse;
vec3 indirectLight(vec3 p,vec3 n){
 if(outdoor<.5)return vec3(0.);
 vec3 q=lightUV(p);
 float fade=1.-smoothstep(.26,.43,max(abs(q.x-.5),abs(q.y-.5)));
 if(fade==0.)return vec3(0.);
 vec3 energy=vec3(0.);
 vec2 dir=vec2(.707,.707);
 for(int i=0;i<9;i++){
  vec2 uv=q.xy+dir*(.018+.013*float(i));
  dir=mat2(-.737,.676,-.676,-.737)*dir;
  vec4 bounceSample=textureLod(sunFlux,uv,0.);
  float depth=textureLod(sunDepth,uv,0.).r;
  vec3 source=(sunInverse*vec4(vec3(uv,depth)*2.-1.,1.)).xyz;
  vec3 delta=source-p;
  float r2=dot(delta,delta);
  vec3 l=delta*inversesqrt(max(.001,r2));
  vec3 albedo=bounceSample.a<.5?vec3(.35,.75,.19):vec3(.69,.59,.49);
  float e=max(0.,dot(bounceSample.rgb*2.-1.,-l))*abs(dot(n,l));
  energy+=albedo*e*fract(bounceSample.a*2.)/(4.+r2);
 }
 return energy*fade*2.6;
}
`

export const vegetation = `
uniform sampler2D trees,bush;
vec4 foliage(vec2 st,float k){
 float u=k<.5?st.x*.301:k<1.5?.302+st.x*.388:.692+st.x*.308;
 return k>2.5?texture2D(bush,st):texture2D(trees,vec2(u,st.y));
}
// Boughs and their shadows sample the same needle clusters from the tree atlas.
vec4 pineTexel(vec2 st){
 vec4 tex=vec4(1.);
 if(st.x<0.){
  vec3 bark=texture2D(trees,vec2(.143+.014*fract(st.x),.04+.033*sin(st.y*83.))).rgb;
  tex.rgb=bark+vec3(.113,.071,.036);
 }else{
  float k=floor(st.x*.5);
  vec2 branch=vec2(st.x-2.*k,st.y);
  float across=branch.x+.03*sin(branch.y*26.+3.*k)+.014*sin(65.*branch.y);
  tex=foliage(vec2(.045+.91*across,.34+.656*branch.y),k);
  float tip=abs(branch.x-.5);
  tex.a*=smoothstep(.0,.08,.5-tip)*smoothstep(.0,.22,branch.y+.15-.45*tip);
  tex.a*=smoothstep(.0,.046,1.-branch.y);
 }
 return tex;
}`

export const sway=`
uniform float time;
vec3 wind(vec3 p,float h,float kind){
 float a=sin(time*2.3+p.x*.35+p.z*.51)+.35*cos(time*4.8+p.z);
 p.x+=h*h*(kind>3.5?.095:.18)*a;
 if(kind>3.5&&kind<4.5)p.z+=h*h*.074*sin(p.x*2.5+time*1.87-p.z);
 return p;
}`

export function shadows(gl,U){
 const n=1536,span=52
 const map=new T.WebGLRenderTarget(n,n,{depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType)})
 const cam=new T.OrthographicCamera(-span,span,span,-span,.25,196)
 const target=new T.Vector3(),dir=new T.Vector3(.62,1,-.52).normalize()
 const vp=new T.Matrix4(),inverse=new T.Matrix4()
 U.sunFlux={value:map.texture};U.sunInverse={value:inverse}
 U.sunDepth={value:map.depthTexture};U.sunVP={value:vp};U.outdoor={value:0}
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{time:U.time,trees:U.trees,bush:U.bush},
  vertexShader:sway+`
   varying vec3 leaf,worldPoint;
   void main(){
    vec3 p=position;
    leaf=vec3(0.,0.,-1.);
    #ifdef USE_INSTANCING
     p=wind((instanceMatrix*vec4(p,1.)).xyz,instanceColor.x>4.5?p.y:uv.y,instanceColor.x);
     leaf=vec3(uv,instanceColor.x);
    #endif
    worldPoint=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
  fragmentShader:vegetation+`
   varying vec3 leaf,worldPoint;
   void main(){
    vec3 n=normalize(cross(dFdx(worldPoint),dFdy(worldPoint)));
    float cosine=max(0.,dot(n,normalize(vec3(.62,1.,-.52))));
    float flux=.51+.47*cosine;
    if(leaf.z>=0.){
     vec4 albedo=leaf.z>4.5?pineTexel(leaf.xy):leaf.z<3.5?foliage(leaf.xy,leaf.z):vec4(.15,.41,.05,1.);
     if(albedo.a<(leaf.z>4.5?.34:.38))discard;
     flux=.48*cosine*albedo.g;
    }
    gl_FragColor=vec4(n*.5+.5,flux);
   }`
 })
 cam.layers.set(2)
 return (land,eye,enabled)=>{
  U.outdoor.value=enabled?1:0
  if(!enabled)return
  target.copy(eye);target.z-=30
  cam.position.copy(target).addScaledVector(dir,96)
  cam.lookAt(target);cam.updateMatrixWorld()
  // Lock texels to world space instead of moving them with every camera shake.
  const e=cam.matrixWorldInverse.elements,pixel=span*2/n
  cam.projectionMatrix.elements[12]=(Math.round(e[12]/pixel)*pixel-e[12])/span
  cam.projectionMatrix.elements[13]=(Math.round(e[13]/pixel)*pixel-e[13])/span
  vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  inverse.copy(vp).invert()
  land.overrideMaterial=material
  gl.setRenderTarget(map);gl.render(land,cam);gl.setRenderTarget(null)
  land.overrideMaterial=null
 }
}

// Tileable bump and packed ambient occlusion/roughness maps for woven neoprene.
export function fabric(grain){
 const {width:n,data}=grain.image
 const normal=new Uint8Array(n*n*4),orm=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
  const b=i*4,x=i%n,y=Math.floor(i/n)
  const fiber=Math.sin((x+y)*Math.PI/4),cross=Math.cos((x-y)*Math.PI/6.4)
  const groove=.5+.5*fiber*cross
  const dx=(data[b+1]-128)*.37+fiber*33,dy=(data[b+2]-128)*.37+cross*34
  normal.set([128+dx,128+dy,128+Math.sqrt(127**2-dx*dx-dy*dy),255],b)
  orm.set([176+groove*79,116+.41*data[b]+34*groove,0,255],b)
 }
 function tile(src){
  const t=new T.DataTexture(src,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
 }
 const surface=tile(orm)
 return {normalMap:tile(normal),normalScale:new T.Vector2(.58,.58),roughnessMap:surface,aoMap:surface}
}
