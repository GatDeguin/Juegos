// Render: PBR con iluminación global horneada, luces en tiempo real para lo dinámico y posproceso cinematográfico
import * as T from 'three';
import{geom}from'./assets.js';
export const U={t:{value:0},spot:{value:1},neon:{value:1}};
const C=T.ShaderChunk,PI=Math.PI;
const a0=C.lights_fragment_begin.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'),a1=C.lights_fragment_begin.indexOf('#if defined( RE_IndirectDiffuse )');
const NOLIGHT=C.lights_fragment_begin.slice(0,a0)+C.lights_fragment_begin.slice(a1);
// el pilar horneado sólo recibe en vivo el foco de la diana
const NOPOINT=C.lights_fragment_begin.replace('NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )','NUM_POINT_LIGHTS > 99 ) && defined( RE_Direct )').replace('getSpotLightInfo( spotLight, geometryPosition, directLight );','getSpotLightInfo( spotLight, geometryPosition, directLight );\n if(UNROLLED_LOOP_INDEX>0)directLight.color*=0.;');
const BOX=`vec3 bpc(vec3 d){vec3 ro=vWP;vec3 a=(vec3(4.2,3.4,4.6)-ro)/d,b=(vec3(-4.2,0.,-7.6)-ro)/d;vec3 f=max(a,b);float k=min(min(f.x,f.y),f.z);return normalize(ro+d*max(k,.05)-vec3(.1,1.45,1.75));}`;
const ENVP=C.envmap_physical_pars_fragment.replace('vec3 getIBLRadiance(',BOX+'\nvec3 getIBLRadiance(').replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );','reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );\n#ifdef BPC\nreflectVec=bpc(reflectVec);\n#endif\n');
const LPARS=C.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`
#ifdef PIEL
 vec3 wr=vec3(.42,.16,.09);float ndl=dot(geometryNormal,directLight.direction);vec3 irradiance=saturate((vec3(ndl)+wr)/(1.+wr))*directLight.color;
#else
 vec3 irradiance = dotNL * directLight.color;
#endif`).replace('reflectedLight.directSpecular += irradiance * specularBRDF','reflectedLight.directSpecular += dotNL * directLight.color * specularBRDF');
/** modo: 'lm' lightmap | 'vl' luz por vértice | 'dyn' tiempo real ; direct: además recibe luces */
export function patch(m,{baked=null,lmx=1,direct=false,skin=false,grasp=null,cloth=false,glass=0,uB=null,trans=0,occl=1}={}){
 m.defines=m.defines||{};if(baked||direct)m.defines.BPC='';if(skin)m.defines.PIEL='';
 m.onBeforeCompile=s=>{
  s.uniforms.uLM={value:lmx*PI};s.uniforms.uB=uB||{value:1};s.uniforms.uT=U.t;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;\n'+(baked==='vl'?'attribute vec4 aL;varying vec3 vL;':'')).replace('#include <project_vertex>','#include <project_vertex>\n vec4 wpq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwpq=instanceMatrix*wpq;\n#endif\nvWP=(modelMatrix*wpq).xyz;'+(baked==='vl'?'vL=aL.rgb;':''));
  let f=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;uniform float uLM,uB,uT;'+(baked==='vl'?'varying vec3 vL;':'')).replace('#include <envmap_physical_pars_fragment>',ENVP).replace('#include <lights_physical_pars_fragment>',LPARS);
  if(baked&&!direct&&!uB)f=f.replace('#include <lights_fragment_begin>',NOLIGHT);else if(baked==='lm')f=f.replace('#include <lights_fragment_begin>',NOPOINT);
  if(baked){
   const src=baked==='lm'?'vec3 bk=texture2D(lightMap,vLightMapUv).rgb;':'vec3 bk=vL;';
   f=f.replace('#include <lights_fragment_maps>',`${src} bk=bk*bk*uLM;
#if defined(USE_ENVMAP)&&defined(ENVMAP_TYPE_PMREM)
 ${uB?'vec3 ibl=getIBLIrradiance(geometryNormal);reflectedLight.directDiffuse*=1.-uB;reflectedLight.directSpecular*=1.-uB;irradiance+=mix(ibl,bk,uB);':'irradiance+=bk;'}
 float oc=${occl?'mix(.10,1.,smoothstep(.0,.55,dot(bk,vec3(.3,.5,.2))))':'1.'};${uB?'oc=mix(1.,oc,uB);':''}
 radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*oc;
 #ifdef USE_CLEARCOAT
 clearcoatRadiance+=getIBLRadiance(geometryViewDir,geometryClearcoatNormal,material.clearcoatRoughness)*mix(.45,1.,oc);
 #endif
#endif`);
   if(trans)f=f.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*bk*${trans.toFixed(2)};`)
  }
  if(cloth||skin){
    const attr='varying vec3 surfaceP;\n'
    s.vertexShader=attr+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n surfaceP=position;')
    f=attr+f
  }
  if(cloth)f=f.replace('#include <color_fragment>',`
    #include <color_fragment>
    float clothPhase=surfaceP.y*170.+sin(surfaceP.z*34.+surfaceP.x*37.)*3.;
    float fabric=sin(clothPhase)+.43*sin(clothPhase*2.61);
    float visibleFold=1.-smoothstep(1.2,3.3,fwidth(clothPhase));
    diffuseColor.rgb*=1.+.077*fabric*visibleFold;
  `).replace('#include <opaque_fragment>',`
    float sheen=pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.);
    outgoingLight+=diffuseColor.rgb*sheen*.36;
    #include <opaque_fragment>`)
  if(skin)f=f.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec3 poreCell=floor(surfaceP*685.);
    float pore=fract(52.982*fract(dot(poreCell,vec3(.06711,.005838,.157))));
    float poreMix=1.-smoothstep(.00093,.0035,length(fwidth(surfaceP)));
    roughnessFactor=clamp(roughnessFactor+.18*(pore-.5)*poreMix,.34,.91);
    diffuseColor.rgb*=1.+.106*(pore-.5)*poreMix;`)
    .replace('#include <opaque_fragment>',`
    float rimSkin=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    float softSkin=smoothstep(-.65,.32,normal.y);
    outgoingLight+=vec3(.48,.18,.095)*rimSkin*diffuseColor.rgb*(.64+softSkin);
    outgoingLight*=mix(vec3(.89,.84,.81),vec3(1.05,1.,.97),softSkin);
    float faceFill=dot(normal,normalize(vec3(.36,.41,1.)));
    outgoingLight+=diffuseColor.rgb*(.021+.046*smoothstep(-.55,.89,faceFill))*vec3(.96,.93,1.15);
    #include <opaque_fragment>
  `)
  if(grasp){
    s.uniforms.gripCentre=grasp.centre
    s.uniforms.gripAxis=grasp.axis
    // La luz del bar apenas alcanza las yemas que cierran la pinza. La
    // sombra ancha recoge los otros dedos y la estrecha sigue el dardo.
    f='uniform vec4 gripCentre;uniform vec3 gripAxis;\n'+f.replace('#include <opaque_fragment>',`
      vec3 radial=vWP-gripCentre.xyz;
      float along=dot(radial,gripAxis);
      radial-=gripAxis*clamp(along,-.035,.033);
      float gap=length(radial);
      float inward=smoothstep(-.55,.84,dot(normal,mat3(viewMatrix)*(-radial/max(.00001,gap))));
      float pocket=1.-smoothstep(.004,.052,gap);
      float shadow=gripCentre.w*(.55*(1.-smoothstep(.003,.012,gap))+.63*inward*pocket);
      vec3 fill=vec3(.51,.58,.70)+vec3(.41,.35,.28)*smoothstep(-.32,.84,normal.y-.28*normal.x);
      outgoingLight*=fill*(1.-vec3(.78,.88,.93)*min(1.,shadow));
      outgoingLight+=vec3(.086,.025,.014)*pocket*(1.-shadow)*gripCentre.w*rimSkin;
      #include <opaque_fragment>`)
  }
  if(glass)f=f.replace('#include <opaque_fragment>',`float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);float al=clamp(mix(diffuseColor.a,min(1.,diffuseColor.a+.55),fr),0.,1.);gl_FragColor=vec4((totalDiffuse+totalEmissiveRadiance)*al+totalSpecular,al);`);
  s.fragmentShader=f};
 m.customProgramCacheKey=()=>[baked,direct,skin,!!grasp,cloth,glass,!!uB,trans,occl].join();return m
}
//
export function makeRenderer(cv){
 const r=new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false,preserveDrawingBuffer:false});
 r.toneMapping=T.NoToneMapping;r.outputColorSpace=T.LinearSRGBColorSpace;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=true;r.info.autoReset=false;return r
}
export function buildScene(P,scene,aniso){
 const{J,tex}=P,M={},G={};const lm={A:tex.lmA,P:tex.lmP};for(const k in lm){lm[k].channel=1;lm[k].wrapS=lm[k].wrapT=T.ClampToEdgeWrapping;lm[k].generateMipmaps=false;lm[k].minFilter=T.LinearFilter}
 const col=n=>{const t=tex[n];if(t){t.colorSpace=T.SRGBColorSpace;t.anisotropy=aniso}return t},lin=n=>{const t=tex[n];if(t)t.anisotropy=aniso;return t};
 const mk=(n,grp)=>{
  const d=J.mats[n]||{},key=grp+n;if(M[key])return M[key];
  if(grp==='E'){const c=d.c||[1,1,1],m=new T.MeshBasicMaterial({color:new T.Color().setRGB(...c.map(v=>v*Math.min(d.emit||1,n==='foco'?26:n==='tira'?7:n==='neonR'?11:9)))});if(d.d){m.map=col(d.d);m.color.setScalar(1.55)}m.userData.base=m.color.clone();return M[key]=m}
  const phys=d.coat||d.glass,m=new(phys?T.MeshPhysicalMaterial:T.MeshStandardMaterial)({roughness:d.rough??.7,metalness:d.metal||0});
  if(d.d)m.map=col(d.d);if(d.c)m.color.setRGB(...d.c);if(d.tint)m.color.setRGB(...d.tint);
  if(d.n){m.normalMap=lin(d.n);m.normalScale.setScalar(n==='damero'?.8:1)}if(d.r)m.roughnessMap=lin(d.r);
  if(d.arm){const a=lin(d.arm);m.roughnessMap=a;m.roughness=1;m.metalnessMap=a;m.metalness=1}
  if(d.coat){m.clearcoat=d.coat;m.clearcoatRoughness=.09}
  if(grp==='C'){m.userData.uB={value:1};if(d.alpha){m.transparent=false;m.alphaTest=.42;m.alphaToCoverage=true;m.side=T.DoubleSide;m.envMapIntensity=.55}if(n.endsWith('_eye')){m.envMapIntensity=1.5;m.userData.uB.value=0;m.userData.fijo=1;m.color.setScalar(1.45);m.emissiveMap=m.map;m.emissive=new T.Color(.045,.04,.035)}if(n.endsWith('_lash'))m.alphaTest=.78;if(n.endsWith('_clo'))m.envMapIntensity=.35;if(n.endsWith('_skin'))m.envMapIntensity=.8;patch(m,{baked:'vl',lmx:J.lm.v,uB:m.userData.uB,skin:!!d.skin,cloth:n.endsWith('_clo')});return M[key]=m}
  if(d.glass){m.transparent=true;m.depthWrite=d.glass===2;m.blending=T.CustomBlending;m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.opacity=d.glass===2?.93:n==='vidrio_c'?.10:.74;m.envMapIntensity=1.5;m.color.multiplyScalar(n==='cerveza'?1:n==='vidrio_z'?.42:n==='vidrio_r'?.55:.8);if(n==='cerveza'){m.emissive=new T.Color().setRGB(.15,.05,.004);patch(m,{glass:1});return M[key]=m}patch(m,{baked:'vl',lmx:J.lm.v,glass:1,trans:.22,occl:0});return M[key]=m}
  if(n==='espuma'){m.emissive=new T.Color().setRGB(.05,.042,.03);patch(m,{});return M[key]=m}
  if(grp==='A'||grp==='P'){m.lightMap=lm[grp];if(n==='damero')m.envMapIntensity=.85;if(n==='espejo')m.envMapIntensity=.55;patch(m,{baked:'lm',lmx:J.lm['lm'+grp],direct:grp==='P'})}else patch(m,{baked:'vl',lmx:J.lm.v});
  return M[key]=m};
 const grp={A:new T.Group,P:new T.Group,V:new T.Group,E:new T.Group};for(const k in grp){scene.add(grp[k])}
 const chars={};for(const e of J.mesh){const g=geom(P,e);G[e.name]=g;if('APVE'.includes(e.grp)){const o=new T.Mesh(g,mk(e.mat,e.grp));o.name=e.name;o.matrixAutoUpdate=false;o.receiveShadow=e.grp==='P';o.castShadow=e.grp==='P'&&/bronce|verde|caoba|cuero/.test(e.mat);if(J.mats[e.mat]?.glass)o.renderOrder=J.mats[e.mat].glass===2?2:3;grp[e.grp].add(o)}else(chars[e.grp]=chars[e.grp]||{})[e.name]=e}
 return{M,G,grp,mk,col,lin}
}
export function lights(scene){
 const L={};
 const s=L.diana=new T.SpotLight(0xffffff,11.5,4.2,.80,.55,2);s.color.setRGB(1,.66,.36);s.position.set(0,2.375,.54);s.target.position.set(0,1.70,-.02);s.castShadow=true;s.shadow.mapSize.set(2048,2048);s.shadow.camera.near=.15;s.shadow.camera.far=2.2;s.shadow.bias=-.0004;s.shadow.normalBias=.0012;s.shadow.radius=2.2;
 const k=L.tiro=new T.SpotLight(0xffffff,11,5,1.12,.7,2);k.color.setRGB(1,.64,.34);k.position.set(.62,2.56,2.75);k.target.position.set(.3,1.1,2.35);k.castShadow=true;k.shadow.mapSize.set(1024,1024);k.shadow.camera.near=.3;k.shadow.camera.far=3.4;k.shadow.bias=-.0008;k.shadow.normalBias=.004;k.shadow.radius=3;
 const n=L.neon=new T.PointLight(0xffffff,2.6,9,2);n.color.setRGB(1,.13,.08);n.position.set(-1.9,2.1,.2);
 const w=L.calle=new T.PointLight(0xffffff,7,9,2);w.color.setRGB(.36,.58,1);w.position.set(-3.6,2.0,1.9);
 const f=L.rel=new T.PointLight(0xffffff,2.2,4.5,2);f.color.setRGB(1,.62,.36);f.position.set(-1.1,2.15,2.1);for(const l of[s,k])scene.add(l,l.target);scene.add(n,w,f);L.base={diana:11.5,tiro:11,neon:2.6,calle:7};return L
}
export function captureEnv(r,scene,pos=[.1,1.45,1.75],hide=[]){
 const rt=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),c=new T.CubeCamera(.05,30,rt);c.position.set(...pos);const v=hide.map(o=>o.visible);hide.forEach(o=>o.visible=false);
 const pm=new T.PMREMGenerator(r);let env=null;for(let i=0;i<2;i++){scene.environment=env;c.update(r,scene);const e=pm.fromCubemap(rt.texture).texture;env=e}
 scene.environment=env;hide.forEach((o,i)=>o.visible=v[i]);rt.dispose();return env
}
// ------------------------------------------------------------------ posproceso
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Segundo punto de vista del mismo impacto. Sólo se ven el tablero, las
// luces y los dardos reales. Se reutilizan las sombras de la vista principal.
export class ContactView{
 constructor(scene,board,post,tip){
  this.tip=tip
  this.cam=new T.PerspectiveCamera(25,1.6,.035,4)
  this.tracking=new T.Vector3()
  this.cam.layers.set(1)
  board.g.traverse(o=>o.layers.enable(1))
  scene.traverse(o=>{if(o.isLight)o.layers.enable(1)})
  this.rt=new T.WebGLRenderTarget(320,200,{type:T.HalfFloatType})
  this.frame=new T.Vector4(0,0,1,1)
  this.opacity={value:0}
  Object.assign(post.mFin.uniforms,{closeup:{value:this.rt.texture},crop:{value:this.frame},showHit:this.opacity})
 }
 render(r,scene,dart,opacity,aspect){
  this.opacity.value=dart?opacity:0
  if(!this.opacity.value)return
  const {x,y,z}=dart.tip||this.tracking.set(0,0,-this.tip).applyQuaternion(dart.m.quaternion).add(dart.m.position)
  const side=(dart.tip?.x??dart.x)<0?-1:1,depth=Math.max(0,z)
  const w=Math.min(.36,.36/aspect),h=w*aspect/1.6
  this.frame.set(1-w-.023,1-h-(aspect<.9?.145:.175),w,h)
  const follow=Math.min(depth*3,1)
  this.cam.position.set(x+side*(.174+.051*follow),y+.068,depth+.192+.105*follow)
  this.cam.lookAt(x,y,depth+.025+.056*follow)
  const shadows=r.shadowMap.autoUpdate
  r.shadowMap.autoUpdate=false
  r.setRenderTarget(this.rt);r.render(scene,this.cam)
  r.shadowMap.autoUpdate=shadows
 }
}
export class Post{
 constructor(r){this.r=r;this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);this.q=new T.Mesh(new T.PlaneGeometry(2,2));this.q.frustumCulled=false;this.sc=new T.Scene();this.sc.add(this.q);this.lv=5;this.msaa=4;this.dof=1;this.focus=2.37;this.ap=1;this.exp=1;this.fade=0;this.sat=1;this.vig=1;this.desat=0;
  const M=(f,u,d={})=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,defines:d,toneMapped:false});
  this.mDown=M(`varying vec2 v;uniform sampler2D a;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(a,v).rgb*.25;vec2 o=px;
   c+=(texture2D(a,v+o*vec2(1,1)).rgb+texture2D(a,v+o*vec2(-1,1)).rgb+texture2D(a,v+o*vec2(1,-1)).rgb+texture2D(a,v+o*vec2(-1,-1)).rgb)*.125;
   c+=(texture2D(a,v+o*vec2(2,0)).rgb+texture2D(a,v-o*vec2(2,0)).rgb+texture2D(a,v+o*vec2(0,2)).rgb+texture2D(a,v-o*vec2(0,2)).rgb)*.0625;
   if(th>0.){c=min(c,vec3(30.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.5,th*2.,l)*.9+.1;}gl_FragColor=vec4(c,1.);}`,{a:{value:null},px:{value:new T.Vector2},th:{value:0}});
  this.mUp=M(`varying vec2 v;uniform sampler2D a,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.)/16.;c+=texture2D(a,v+px*vec2(x,y)).rgb*w;}gl_FragColor=vec4(texture2D(b,v).rgb+c*k,1.);}`,{a:{value:null},b:{value:null},px:{value:new T.Vector2},k:{value:.9}});
  this.mDof=M(`varying vec2 v;uniform sampler2D a,d;uniform vec2 px;uniform float n,f,fo,ap,mx;
   float lz(vec2 u){float z=texture2D(d,u).r;return n*f/(f-z*(f-n));}
   float coc(float z){float c=ap*(1./fo-1./z);return clamp(c,-1.,1.)*mx;}
   void main(){float z=lz(v),c0=coc(z),R=max(abs(c0),2.);vec3 s=texture2D(a,v).rgb;s=min(s,vec3(24.));float w=1.,mc=abs(c0);
   float nr=0.;for(int i=0;i<6;i++){float t=float(i)*1.0472;float cc=coc(lz(v+vec2(cos(t),sin(t))*px*mx*.55));if(cc<0.)nr=max(nr,-cc);}R=max(R,nr);
   float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283;
   for(int i=1;i<TAPS;i++){float r=sqrt(float(i)/float(TAPS)),t=float(i)*2.39996+j;vec2 o=vec2(cos(t),sin(t))*r*R;vec2 u=v+o*px;float zi=lz(u),ci=coc(zi);float sz=zi>z?min(abs(ci),abs(c0)*2.+1.):abs(ci);float k=smoothstep(r*R-1.,r*R+1.,sz);vec3 q=min(texture2D(a,u).rgb,vec3(24.));k*=1.+.25*dot(q,vec3(.33));s+=q*k;w+=k;mc=max(mc,k>0.5&&ci<0.?abs(ci):0.);}
   gl_FragColor=vec4(s/w,clamp(mc/3.,0.,1.));}`,{a:{value:null},d:{value:null},px:{value:new T.Vector2},n:{value:.03},f:{value:30},fo:{value:2.37},ap:{value:.1},mx:{value:12}},{TAPS:28});
  this.mTent=M(`varying vec2 v;uniform sampler2D a;uniform vec2 px;void main(){vec4 c=texture2D(a,v)*4.;for(int i=0;i<4;i++){vec2 o=i<2?vec2(i==0?1.5:-1.5,0.):vec2(0.,i==2?1.5:-1.5);c+=texture2D(a,v+o*px)*2.;}c+=texture2D(a,v+px*1.5)+texture2D(a,v-px*1.5)+texture2D(a,v+px*vec2(1.5,-1.5))+texture2D(a,v+px*vec2(-1.5,1.5));gl_FragColor=c/16.;}`,{a:{value:null},px:{value:new T.Vector2}});
  this.mFin=M(`varying vec2 v;uniform sampler2D a,b,c;uniform float t,ex,fade,useD,vg,ds,asp,sh;uniform vec2 px;uniform vec3 fl;
   vec3 agx(vec3 x){const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
    x=I*x;x=clamp((log2(max(x,1e-6))+12.47393)/16.5,0.,1.);vec3 x2=x*x,x4=x2*x2;x=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;
    float l=dot(x,vec3(.2126,.7152,.0722));x=pow(max(x,0.),vec3(1.22));x=mix(vec3(dot(x,vec3(.2126,.7152,.0722))),x,1.22);x=O*x;return max(x,0.);}
   uniform sampler2D closeup;uniform vec4 crop;uniform float showHit;
   float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t*61.7)*43758.5453);}
   void main(){vec2 q=v-.5;float r2=dot(q*vec2(asp,1.),q*vec2(asp,1.));vec2 ca=q*r2*.0018;
   vec3 s;vec4 df=texture2D(c,v);s=texture2D(a,v).rgb;s.r=mix(s.r,texture2D(a,v+ca).r,.9);s.b=mix(s.b,texture2D(a,v-ca).b,.9);
   vec3 bl=(texture2D(a,v+vec2(px.x,0)).rgb+texture2D(a,v-vec2(px.x,0)).rgb+texture2D(a,v+vec2(0,px.y)).rgb+texture2D(a,v-vec2(0,px.y)).rgb)*.25;s=max(s+clamp((s-bl)*sh,-.25*s,.25*s+.02),0.);
   vec2 dp=px*1.6;vec4 d2=(texture2D(c,v+dp)+texture2D(c,v-dp)+texture2D(c,v+vec2(dp.x,-dp.y))+texture2D(c,v-vec2(dp.x,-dp.y)))*.25;df=mix(df,d2,.5);s=mix(s,df.rgb,df.a*useD);vec3 g=texture2D(b,v).rgb;s=s+g*.055;s*=ex;s*=mix(1.,1.-smoothstep(.12,1.05,r2)*.72,vg);
   if(showHit>0.){
    vec2 uv=(v-crop.xy)/crop.zw;
    vec2 border=min(uv,1.-uv)*crop.zw/px;
    float edge=min(border.x,border.y);
    if(edge>0.){
     vec3 inset=mix(vec3(1.4,.86,.36),texture2D(closeup,uv).rgb*ex,smoothstep(.6,2.,edge));
     s=mix(s,inset,showHit);
    }
   }
   s=agx(s);s=pow(s,vec3(1./1.0));
   float l=dot(s,vec3(.3,.6,.1));s=mix(s,vec3(l)*vec3(1.02,1.,.95),ds);s+=vec3(-.006,.0,.010)*(1.-smoothstep(0.,.35,l))+vec3(.012,.004,-.012)*smoothstep(.4,1.,l);
   s+=(h(gl_FragCoord.xy)-.5)*.022*(1.-l*.6);s=mix(s,fl,clamp(fade,0.,1.));gl_FragColor=vec4(s,1.);}`,{a:{value:null},b:{value:null},c:{value:null},t:U.t,ex:{value:1},fade:{value:0},useD:{value:1},vg:{value:1},ds:{value:0},asp:{value:1.7},sh:{value:.35},px:{value:new T.Vector2},fl:{value:new T.Color(0x040302)}});
 }
 setTaps(n){this.mDof.defines.TAPS=n;this.mDof.needsUpdate=true}
 size(w,h){w|=0;h|=0;if(this.w===w&&this.h===h&&this._m===this.msaa)return;this.w=w;this.h=h;this._m=this.msaa;const o={type:T.HalfFloatType,depthBuffer:false};this.main?.dispose();this.main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:this.msaa,depthTexture:new T.DepthTexture(w,h,T.UnsignedIntType)});
  this.d?.forEach(x=>x.dispose());this.u?.forEach(x=>x.dispose());this.df?.dispose();this.d=[];this.u=[];let a=w,b=h;for(let i=0;i<this.lv+1;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.d.push(new T.WebGLRenderTarget(a,b,o));this.u.push(new T.WebGLRenderTarget(a,b,o))}this.df=new T.WebGLRenderTarget(w>>1,h>>1,o);this.df2?.dispose();this.df2=new T.WebGLRenderTarget(w>>1,h>>1,o)}
 pass(m,rt){this.q.material=m;this.r.setRenderTarget(rt);this.r.render(this.sc,this.cam)}
 render(scene,cam){const r=this.r;r.setRenderTarget(this.main);r.clear();r.render(scene,cam);const D=this.mDown.uniforms,Up=this.mUp.uniforms;let s=this.main;
  for(let i=0;i<=this.lv;i++){D.a.value=s.texture;D.px.value.set(1/s.width,1/s.height);D.th.value=i?0:.9;this.pass(this.mDown,this.d[i]);s=this.d[i]}
  let p=this.d[this.lv];for(let i=this.lv-1;i>=0;i--){Up.a.value=p.texture;Up.b.value=this.d[i].texture;Up.px.value.set(1/p.width,1/p.height);this.pass(this.mUp,this.u[i]);p=this.u[i]}
  const F=this.mFin.uniforms;if(this.dof){const o=this.mDof.uniforms;o.a.value=this.main.texture;o.d.value=this.main.depthTexture;o.px.value.set(1/this.w,1/this.h);o.n.value=cam.near;o.f.value=cam.far;o.fo.value=this.focus;const k=this.h/1080;o.ap.value=.55*this.ap;o.mx.value=17*k;this.pass(this.mDof,this.df);this.mTent.uniforms.a.value=this.df.texture;this.mTent.uniforms.px.value.set(2/this.w,2/this.h);this.pass(this.mTent,this.df2)}
  F.a.value=this.main.texture;F.b.value=this.u[0].texture;F.c.value=this.df2.texture;F.useD.value=this.dof?1:0;F.ex.value=this.exp;F.fade.value=this.fade;F.ds.value=this.desat;F.vg.value=this.vig;F.asp.value=this.w/this.h;F.px.value.set(1/this.w,1/this.h);this.pass(this.mFin,null)}
}
