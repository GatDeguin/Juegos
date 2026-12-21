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
  q=clamp(q,vec2(.001),vec2(.999));
  vec3 day=texture2D(dawn,q).rgb, night=texture2D(stars,q).rgb;
  vec3 col=mix(day,night,climate.x);
  col=mix(col,vec3(.55,.62,.73),climate.y*.8);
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
    vec2 q=s*.235+vec2(sin(s.y*.45),cos(s.x*.65))*.04;
    vec3 frost=texture2D(atlas,vec2(0.,.5)+m(q)).rgb;
    float large=texture2D(atlas,vec2(0.,.5)+m(s*.069)).r;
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
    vec3 cold=vec3(.127,.201,.345),hot=vec3(.89,.672,.538);
    vec3 col=mix(cold,hot,sun*.88);
    float ripples=sin(slope.x*87.+sin(s.y*.2)*.5)*.08*groom*near;
    col*=vec3(.23,.245,.291)+.65*frost.rgb+.265*large+near*(fleck-.5)*.14+ripples;
    col*=1.-block*.68;
    float spec=pow(max(0.,dot(normalize(cameraPosition-wPos),reflect(normalize(vec3(-.74,-.32,.72)),normalize(cross(dFdx(wPos),dFdy(wPos)))))),6.);
    col+=vec3(1.,.78,.51)*spec*(.055+.215*frost.g);
    col=mix(col,vec3(.43,.49,.6)*(.62+.48*frost.r),climate.y*.89);
    float glow=texture2D(atlas,m(s*.137+clock*.003)+.5).g;
    col=mix(col,vec3(.049,.21,.39)*(.44+.60*frost.r)+vec3(.05,.32,.52)*pow(glow,4.),climate.z);
    float light=exp(-.035*lateral*lateral-.011*(along-6.)*(along-6.));
    float lamp=exp(-.26*pow(abs(abs(slope.x)-7.25),2.)-.21*pow(abs(mod(-s.y+8.,16.)-8.),2.));
    col=mix(col,(vec3(.028,.051,.099)+light*vec3(.26,.38,.58)+vec3(1.,.49,.165)*lamp)*(.43+frost.rgb*.73),climate.x);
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
   p.vertexShader='varying vec3 vFacet; varying vec2 vAt;\n'+p.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=uv;vFacet=normal;')
   p.fragmentShader='uniform sampler2D atlas; varying vec3 vFacet; varying vec2 vAt; uniform float clock;\n'+p.fragmentShader.replace('#include <color_fragment>',`
    vec2 at=vec2(${ix},${iy})+.007+.486*abs(fract(vAt*.5)*2.-1.);
    vec3 surf=texture2D(atlas,at).rgb;
    diffuseColor.rgb*=surf*surf;
    ${ix==='0.'?'float face=normalize(vFacet).y;float cover=smoothstep(.62,.82,face+surf.g*.29);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.72,.81)*(.82+surf.r*.42),cover);':''}
    ${ice?'totalEmissiveRadiance=surf*surf*(.39+.14*sin(vAt.x*6.+vAt.y*8.+clock));':''}`)
  }
  return mat
 }
 return {data,sky,snow,ice:mapped('.5','.5',true),rock:mapped('0.','0.'),bark:mapped('.5','0.')}
}
