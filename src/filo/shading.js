import * as T from 'three'
export function surfaces(scene,tex){
 const atlas=tex.material
 atlas.colorSpace=T.NoColorSpace;atlas.anisotropy=4
 const data={atlas:{value:atlas},dawn:{value:tex.alba},stars:{value:tex.noche},climate:{value:new T.Vector4()},focus:{value:new T.Vector4()},clock:{value:0},view:{value:new T.Vector4()}}
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:data,depthWrite:false,depthTest:false,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',
 fragmentShader:`varying vec2 v;
 uniform sampler2D dawn,stars;
 uniform vec4 climate,view;
 void main(){
  vec2 dir=v-.5;
  dir.x*=view.x;
  dir=mat2(cos(view.z),-sin(view.z),sin(view.z),cos(view.z))*dir;
  vec2 q=vec2(.489+view.y*.7,.5+view.w)+dir*vec2(.401,.862);
  // Soft projection near the photographic boundary retains a nonzero derivative.
  vec2 extent=abs(q-.5),margin=max(extent-.38,vec2(0.));
  q=.5+sign(q-.5)*(min(extent,vec2(.38))+.119*margin/(.119+margin));
  vec3 day=texture2D(dawn,q).rgb, night=texture2D(stars,q).rgb;
  vec3 col=mix(day,night,climate.x);
  col=mix(col,vec3(.55,.62,.73),climate.y*.8);
  col=mix(col,vec3(.56,.67,.81),climate.w*.91*(1.-smoothstep(.39,.69,v.y)));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`}))
 sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky)
 const snow=new T.MeshLambertMaterial({side:T.DoubleSide})
 snow.onBeforeCompile=p=>{
  Object.assign(p.uniforms,data)
  p.vertexShader='varying vec3 wPos; varying vec2 slope;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wPos=position;slope=uv;')
  p.fragmentShader=`uniform sampler2D atlas;
  uniform vec4 climate,focus;
  uniform float clock;
  varying vec3 wPos;
  varying vec2 slope;
  float h(vec2 p){vec3 k=fract(vec3(p.xyx)*.1031);k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);}
  vec2 m(vec2 p){return .005+.49*abs(fract(p*.5)*2.-1.);}
  `+p.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 s=wPos.xz;
    vec2 warp=vec2(sin(s.y*.63+s.x*.41),cos(s.x*.67-s.y*.38));
    vec2 q=mat2(.93,.37,-.37,.93)*s*vec2(.172,.223)+warp*.13;
    vec3 frost=texture2D(atlas,vec2(0.,.5)+m(q)).rgb;
    float large=texture2D(atlas,vec2(0.,.5)+m(s*.056+warp*.052)).r;
    vec3 detail=texture2D(atlas,vec2(0.,.5)+m(mat2(.64,.77,-.77,.64)*s*.458+warp*.06)).rgb;
    frost=mix(frost,detail,.42);
    float fleck=h(floor(s*145.));
    float near=1.-smoothstep(1.,20.,length(vViewPosition));
    float along=-wPos.z-focus.y;
    float lateral=wPos.x-focus.x;
    float sun=smoothstep(.037,.62,reflectedLight.directDiffuse.r);
    float block=clamp(abs(slope.x)*.028+(.5-frost.g)*.45,0.,.62);
    float tree=climate.w;
    float band=smoothstep(-.12,.83,sin(s.x*.5+s.y*.84)+cos(s.y*1.5)*.33+sin(s.x*.5+s.y*2.65)*.13);
    sun*=1.-tree*band*.77;
    float groom=focus.z;
    vec3 cold=vec3(.084,.144,.281),hot=vec3(.95,.681,.47);
    float facet=dot(normalize(cross(dFdx(wPos),dFdy(wPos))),normalize(vec3(.81,.44,-.55)));
    float exposure=smoothstep(.205,.95,facet+.13*(large-.49));
    vec3 col=mix(cold,hot,sun*(.53+.45*exposure));
    col+=vec3(.028,.041,.074)*large;
    float ripples=sin(slope.x*87.+sin(s.y*.2)*.5)*.08*groom*near;
    col*=vec3(.23,.245,.291)+.78*frost.rgb+.18*large+near*(fleck-.5)*.197+ripples;
    col*=1.-block*.68;
    float spec=pow(max(0.,dot(normalize(cameraPosition-wPos),reflect(normalize(vec3(-.74,-.32,.72)),normalize(cross(dFdx(wPos),dFdy(wPos)))))),6.);
    col+=vec3(1.,.78,.51)*spec*(.055+.215*frost.g);
    col=mix(col,vec3(.43,.49,.6)*(.62+.48*frost.r),climate.y*.89);
    float glow=texture2D(atlas,m(s*.137+clock*.003)+.5).g;
    float fresnel=pow(1.-min(1.,abs(dot(normalize(cameraPosition-wPos),normalize(cross(dFdx(wPos),dFdy(wPos)))))),3.);
    vec3 blue=vec3(.021,.104,.211)*(.38+.82*frost.r)+vec3(.04,.42,.59)*pow(glow,3.);
    blue+=vec3(.14,.39,.52)*fresnel*(.43+glow)+vec3(1.,.8,.57)*spec*.17;
    col=mix(col,blue,climate.z);
    float light=exp(-.077*lateral*lateral-.016*(along-6.)*(along-6.));
    float lamp=exp(-.26*pow(abs(abs(slope.x)-7.25),2.)-.21*pow(abs(mod(-s.y+8.,16.)-8.),2.));
    col=mix(col,(vec3(.028,.051,.099)+light*vec3(.26,.38,.58)+vec3(1.,.49,.165)*lamp)*(.17+frost.rgb*.97),climate.x);
    col+=step(.991,fleck)*near*frost.r*vec3(.51,.54,.57);
    float shade=exp(-7.*lateral*lateral-2.4*along*along)*focus.w;
    outgoingLight=col*(1.-shade*.76);
    #include <opaque_fragment>`)
 }
 function mapped(ix,iy,ice=false){
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:ice?.18:.92,metalness:ice?.09:0})
  mat.customProgramCacheKey=()=>''+ix+iy
  mat.onBeforeCompile=p=>{
   Object.assign(p.uniforms,data)
   p.vertexShader='varying vec3 vFacet; varying vec2 vAt;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=uv;vFacet=normal;\n#ifdef USE_INSTANCING\n vFacet=mat3(instanceMatrix)*normal;\n#endif\n')
   p.fragmentShader='uniform sampler2D atlas; varying vec3 vFacet; varying vec2 vAt; uniform float clock;\n'+p.fragmentShader.replace('#include <color_fragment>',`
    vec2 at=vec2(${ix},${iy})+.007+.486*abs(fract(vAt*.5)*2.-1.);
    vec3 surf=texture2D(atlas,at).rgb;
    diffuseColor.rgb*=surf*surf;
    ${ix==='0.'?'float face=normalize(vFacet).y;float cover=smoothstep(.62,.82,face+surf.g*.29);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.72,.81)*(.82+surf.r*.42),cover);':''}
    ${ice?'float facet=pow(1.-abs(dot(normalize(vViewPosition),normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))))),3.);totalEmissiveRadiance=surf*surf*(.255+.07*sin(vAt.x*6.+vAt.y*8.+clock))+.17*facet*surf;':''}`)
  }
  return mat
 }
 return {data,sky,snow,ice:mapped('.5','.5',true),rock:mapped('0.','0.'),bark:mapped('.5','0.')}
}
