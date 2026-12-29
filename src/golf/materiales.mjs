// Materiales PBR con detalle calculado en el sombreador: poros, trama, cuero,
// desgaste y reflejos anisotrópicos. No agrega texturas al HTML.
import * as T from 'three'

const NOISE=`
float gh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gf(vec3 p){return gn(p)*.55+gn(p*2.03+7.1)*.28+gn(p*4.1+3.7)*.17;}
`
// height: cuerpo de float dh(vec3 p, float lod) en metros. color: modifica diffuseColor.
export function detail(mat,{height='return 0.;',color='',rough='',wrap=null,strength=1,key='d',uniforms={},vertex='',pars='',vpars=''}={}){
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,uniforms)
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec3 rest;varying vec3 vRest;varying vec3 vVP;varying vec3 vRN;${pars}${vpars}${NOISE}`)
   .replace('#include <skinning_vertex>',`vRest=rest;vRN=normal;${vertex}
#include <skinning_vertex>`).replace('#include <project_vertex>','#include <project_vertex>\nvVP=mvPosition.xyz;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vRest;varying vec3 vVP;varying vec3 vRN;${pars}${NOISE}
float dh(vec3 p,float lod){${height}}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
{vec3 p=vRest;${color}}`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
{vec3 p=vRest;${rough}}`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float px=length(fwidth(vRest));float lod=1.-smoothstep(.00025,.00085,px);
 if(px<.02){float h0=dh(vRest,lod);vec2 dH=vec2(dFdx(h0),dFdy(h0))*${strength.toFixed(2)};
 vec3 sx=dFdx(vVP),sy=dFdy(vVP),R1=cross(sy,normal),R2=cross(normal,sx);float dt=dot(sx,R1);
 vec3 gr=sign(dt)*(dH.x*R1+dH.y*R2);normal=normalize(max(abs(dt),1e-12)*normal-gr);}}`)
  // La trama recoge la luz fría del cielo y el rebote verdoso de la calle.
  if(['shirt','skin','pants','glove','cap'].includes(key)){
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
    float sky=.5+.5*inverseTransformDirection(normal,viewMatrix).y;
    vec3 bounce=mix(vec3(.22,.29,.11),vec3(.19,.29,.46),sky);
    vec3 fibre=mix(sqrt(max(diffuseColor.rgb,0.)),vec3(1.),.24);
    outgoingLight+=diffuseColor.rgb*bounce+fibre*vec3(.16,.20,.24)*rim*(.35+.65*sky);
    if(any(isnan(outgoingLight))||any(isinf(outgoingLight)))outgoingLight=diffuseColor.rgb*1.4;
    #include <opaque_fragment>`)
  }
  if(wrap)s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_pars_fragment>',T.ShaderChunk.lights_physical_pars_fragment.replace(
   'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
   `float ndl=dot(geometryNormal,directLight.direction);float dotNL=saturate(ndl);`).replace(
   'vec3 irradiance = dotNL * directLight.color;',
   `vec3 irradiance=dotNL*directLight.color;
    vec3 wr=vec3(${wrap.map(x=>x.toFixed(3))});
    vec3 soft=max(vec3(0.),(ndl+wr)/(1.+wr))*directLight.color;
    // Aproximación superficial de la difusión bajo la piel. Más transmisión
    // en las orejas y dedos, con el mismo sombreado de la fuente incidente.
    float thin=max(smoothstep(.47,.54,abs(vRest.x)),smoothstep(1.58,1.65,vRest.y)*smoothstep(.057,.09,abs(vRest.x)));
    float back=pow(max(0.,-dot(geometryViewDir,directLight.direction)),3.);
    soft+=vec3(.13,.038,.014)*directLight.color*back*max(0.,-ndl)*(.19+.81*thin);`).replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF','reflectedLight.directDiffuse += soft * diffuseBRDF'))
 }
 mat.customProgramCacheKey=()=>'gp-'+key
 return mat
}

const iris=()=>{
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d')
 return (color)=>{
  x.fillStyle='#e9e2da';x.fillRect(0,0,256,256)
  const v=x.createRadialGradient(128,128,60,128,128,150);v.addColorStop(0,'#eee8e200');v.addColorStop(1,'#b5766c');x.fillStyle=v;x.fillRect(0,0,256,256)
  const g=x.createRadialGradient(128,128,0,128,128,50),k=new T.Color(color),css=f=>'#'+k.clone().multiplyScalar(f).getHexString()
  for(const [s,q] of [[0,'#050404'],[.36,'#070505'],[.42,css(1.15)],[.75,css(.8)],[.93,css(.25)],[1,'#00000000']])g.addColorStop(s,q)
  x.fillStyle=g;x.fillRect(0,0,256,256)
  for(let i=0;i<110;i++){const a=i*.0571;x.strokeStyle=i%2?css(1.6)+'66':css(.3)+'66';x.beginPath();x.moveTo(128+21*Math.cos(a),128+21*Math.sin(a));x.lineTo(128+44*Math.cos(a+.05),128+44*Math.sin(a+.05));x.stroke()}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
 }
}

// Adaptación del ojo: con luz muy cálida la piel no debe verse roja.
export const adapt={value:new T.Color(1,1,1)}
export function makeMaterials(look){
 const C=(c,d)=>new T.Color(c||d).multiplyScalar(.8) // ninguna tela refleja toda la luz
 const fabric=(scale,fold,base='0.')=>`float w=${base};if(lod>0.){vec3 q=p*${scale.toFixed(1)};w+=(sin(q.x+q.z)*sin(q.y*1.02)*.5+.5)*.00016*lod;}
  return w+${fold}*(gf(p*vec3(26.,15.,26.))-.5)*.004;`
 const uTw={value:0},uCol2={value:C(look.color2,'#ffffff')},uPat={value:['liso','rayas','rombos','bicolor','finas'].indexOf(look.estampa||'liso')}
 const m={},uHide={value:0},uBlink={value:0},uSmile={value:0},uDrape={value:new T.Vector2()}
 const FACE={vpars:'attribute vec2 face;uniform float uBlink;uniform float uSmile;',uniforms:{uBlink,uSmile,uHide},vertex:`transformed.y+=face.x*uBlink+face.y*uSmile*(.0055*smoothstep(.008,.03,abs(rest.x))-.0012);transformed.x+=sign(rest.x)*face.y*uSmile*.0042;transformed.z-=face.y*uSmile*.0025*smoothstep(.01,.03,abs(rest.x));`}
 m.skin=detail(new T.MeshPhysicalMaterial({vertexColors:true,roughness:.52,specularIntensity:.75,sheen:.25,sheenColor:new T.Color(.55,.3,.22),sheenRoughness:.5,envMapIntensity:.9}),{
  key:'skin',...FACE,uniforms:{...FACE.uniforms,uAdapt:adapt},pars:'uniform float uHide;uniform vec3 uAdapt;',wrap:[.2,.1,.06],
  height:`float h=-smoothstep(.62,.8,gn(p*900.))*.00012*lod;h+=(gf(p*170.)-.5)*.00022*lod;h+=gf(p*38.)*.0005;return h;`,
  color:`if(uHide>.5&&p.y>1.56&&abs(p.x)<.14)discard;float mot=gf(p*55.)-.5;diffuseColor.rgb*=vec3(1.+mot*.1,1.-mot*.07,1.-mot*.09);float pk=smoothstep(.7,.78,gn(p*310.))*smoothstep(1.6,1.72,p.y);diffuseColor.rgb*=(1.-pk*.07)*uAdapt;`,
  rough:`float oil=(1.-smoothstep(.0,.07,abs(p.x)))*smoothstep(1.64,1.76,p.y);
   float hands=smoothstep(.434,.516,abs(p.x));
   float knuckle=hands*smoothstep(.22,.29,p.z);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.046,.952,.932),knuckle);
   float crease=(1.-smoothstep(.002,.004,abs(length(vec2(p.z-.22,p.y-1.13))-.024)))*hands;
   diffuseColor.rgb*=1.-.064*crease;
   roughnessFactor=clamp(roughnessFactor-.078*oil+.06*hands+(gn(p*240.)-.5)*.11,.41,.89);`})
 const shirtColor=`
 float band=0.;float y=p.y;
 if(uPat>.5&&uPat<1.5)band=step(.5,fract(y*15.));
 else if(uPat>1.5&&uPat<2.5){vec2 q=vec2(atan(p.x,p.z-.01)*2.2,y*8.);vec2 r=abs(fract(vec2(q.x+q.y,q.x-q.y))-.5);band=step(.25,r.x)*step(.25,r.y);float ln=min(abs(fract(q.x+q.y+.25)-.5),abs(fract(q.x-q.y+.25)-.5));band=max(band,step(ln,.018)*.6);band*=step(1.08,y)*smoothstep(.24,.2,abs(p.x));}
 else if(uPat>2.5&&uPat<3.5)band=smoothstep(1.342,1.345,y+abs(p.x)*.18);
 else if(uPat>3.5)band=step(.84,fract(y*44.));
 diffuseColor.rgb=mix(diffuseColor.rgb,uCol2,band);
 float wear=gf(p*21.);diffuseColor.rgb*=.93+.13*wear;`
 // Torsión del torso: al cargar el swing aparecen pliegues diagonales en la cintura.
 const twist=`float tz=smoothstep(.98,1.1,rest.y)*(1.-smoothstep(1.2,1.36,rest.y));float ang=atan(rest.x,rest.z+.00001);
 float sidePull=rest.x*uTw;
 float slip=sin(ang*5.+rest.y*48.+uTw*5.+sidePull*18.+uDrape.x*2.);
 float gathers=tz*(.001+.005*abs(uTw))*slip*(.75+.28*sin(rest.y*31.+ang*2.));
 float sleeve=smoothstep(.19,.255,abs(rest.x))*(1.-smoothstep(.38,.46,abs(rest.x)));
 float crease=sin((rest.y+abs(rest.x)*.43)*111.+uTw*rest.x*19.);
 float lag=sin(ang*3.+rest.y*23.)*uDrape.x+sin(ang*2.+rest.y*36.)*uDrape.y;
 vFold=gathers+.0036*tz*lag+.0028*sleeve*crease*(.42+abs(uTw));
 // El desplazamiento ocurre antes del skinning, con la normal en reposo.
 transformed+=normal*vFold;
 transformed.y+=tz*sidePull*.021;`
 m.shirt=detail(new T.MeshPhysicalMaterial({vertexColors:true,color:C(look.color1,'#2c6aa8'),roughness:.82,sheen:.5,sheenRoughness:.55,sheenColor:C(look.color1,'#2c6aa8').lerp(new T.Color(1,1,1),.35),side:T.DoubleSide,envMapIntensity:.9}),{
  key:'shirt',height:fabric(2600,.55,'vFold*.82'),
  color:shirtColor,vertex:twist,pars:'uniform float uTw;uniform float uPat;uniform vec3 uCol2;uniform vec2 uDrape;varying float vFold;',uniforms:{uTw,uCol2,uPat,uDrape}})
 m.trim=detail(new T.MeshStandardMaterial({vertexColors:true,color:C(look.color2,'#f4f2ea'),roughness:.8,side:T.DoubleSide}),{key:'trim',height:fabric(3100,.2)})
 m.pants=detail(new T.MeshPhysicalMaterial({vertexColors:true,color:C(look.colorPantalon,'#3a3f4a'),roughness:.86,sheen:.25,sheenRoughness:.7,side:T.DoubleSide,envMapIntensity:.85}),{
  key:'pants',height:`float tw=0.;if(lod>0.){tw=sin((p.x+p.z+p.y)*2700.)*.00012*lod;}
   float folds=exp(-abs(p.y-.47)*16.)+exp(-abs(p.y-.14)*23.)+.55*exp(-abs(p.y-.86)*18.);
   float line=p.y*94.+p.z*24.+abs(p.x)*29.+sin(p.x*31.+p.y*36.);
   return tw+(gf(p*vec3(22.,12.,22.))-.5)*.0035+folds*(sin(line)+.37*sin(1.8*line))*.0028;`,
  color:`float seam=smoothstep(.0016,.0006,abs(abs(atan(p.z-.012,abs(p.x)-.14))-.02)*.09);diffuseColor.rgb*=(.92+.15*gf(p*24.))*(1.-.22*seam*step(p.y,.95));
  float dust=smoothstep(.2,.08,p.y)*gf(p*40.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.15,.08),dust*.22);`})
 m.leather=detail(new T.MeshPhysicalMaterial({vertexColors:true,color:0x2a1b12,roughness:.46,side:T.DoubleSide,clearcoat:.25,clearcoatRoughness:.45}),{
  key:'leather',height:`return -smoothstep(.45,.8,gn(p*620.))*.00025*lod+(gf(p*60.)-.5)*.0008;`,rough:`roughnessFactor=clamp(roughnessFactor+(gf(p*70.)-.5)*.35,.2,.9);`})
 m.shoe=detail(new T.MeshPhysicalMaterial({vertexColors:true,color:C(look.colorZapato,'#f1efe9'),roughness:.42,side:T.DoubleSide,clearcoat:.35,clearcoatRoughness:.35}),{
  key:'shoe',height:`float st=smoothstep(.0012,.0004,abs(p.z-.185+.5*p.x*p.x))*.0005;return st-smoothstep(.5,.8,gn(p*520.))*.00018*lod+(gf(p*48.)-.5)*.0009;`,
  color:`float dirt=smoothstep(.062,.02,p.y)*gf(p*55.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.11,.04),dirt*.45);diffuseColor.rgb*=.94+.1*gf(p*32.);`,
  rough:`roughnessFactor=clamp(roughnessFactor+(gf(p*90.)-.5)*.3+.25*smoothstep(.06,.02,p.y),.2,.95);`})
 m.sole=new T.MeshStandardMaterial({color:0x2b2d2c,roughness:.75,side:T.DoubleSide})
 m.glove=detail(new T.MeshPhysicalMaterial({color:C(look.colorGuante,'#f3f1ec'),roughness:.55,sheen:.2}),{
  key:'glove',height:`float per=smoothstep(.3,.42,length(fract(p*210.)-.5));return per*.0002*lod+(gf(p*95.)-.5)*.0013;`,
  color:`float cuff=dot(p-vec3(.53582,1.13279,.21932),vec3(.29,-.79,.54));
  float hem=1.-smoothstep(.001,.003,abs(cuff+.008));
  float holes=(1.-smoothstep(.13,.22,length(fract(p.xz*169.)-.5)))*(1.-smoothstep(.001,.003,length(fwidth(p))));
  diffuseColor.rgb*=(.9+.16*gf(p*60.))*(1.-.23*hem-.21*holes);`,rough:`roughnessFactor+=.17*gf(p*93.);`})
 m.cap=detail(new T.MeshPhysicalMaterial({vertexColors:true,color:C(look.colorGorra,'#f5f3ee'),roughness:.84,sheen:.3,side:T.DoubleSide}),{key:'cap',height:fabric(2300,.25)})
 const eyeTex=iris()(look.ojos||'#5b3b22')
 m.eyes=new T.MeshPhysicalMaterial({map:eyeTex,roughness:.12,clearcoat:1,clearcoatRoughness:.04,envMapIntensity:1.3})
 m.lash=detail(new T.MeshStandardMaterial({color:0x2a1c14,roughness:.8,side:T.DoubleSide}),{key:'lash',...FACE})
 const hc=C(look.colorPelo,'#2b1b12')
 // En contraluz el casquete y los mechones comparten un reflejo tenue teñido.
 const reflected=hc.clone().lerp(new T.Color(1,.82,.6),.18)
 m.hair=new T.MeshPhysicalMaterial({color:hc,vertexColors:true,roughness:.72,side:T.DoubleSide,anisotropy:.44,anisotropyRotation:Math.PI/2,specularIntensity:.045,specularColor:reflected,envMapIntensity:.33})
 m.scalp=new T.MeshPhysicalMaterial({color:hc.clone(),vertexColors:true,roughness:.92,specularIntensity:.08,specularColor:reflected,envMapIntensity:.4})
 // Las láminas muy finas se ven de canto durante un putt. Comprimir
 // sólo su término especular, conservando color, luces y sombras difusas.
 for(const mat of [m.hair,m.scalp]){
  mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float peak=max(max(totalSpecular.r,totalSpecular.g),totalSpecular.b);
    vec3 tint=mix(vec3(.42),sqrt(max(vec3(0.),diffuseColor.rgb)),.58);
    outgoingLight=totalDiffuse+totalSpecular*tint/(1.+peak*6.)+totalEmissiveRadiance;
    if(any(isnan(outgoingLight))||any(isinf(outgoingLight)))outgoingLight=diffuseColor.rgb;
    #include <opaque_fragment>`)
  }
  mat.customProgramCacheKey=()=>'gp-hair-soft'
 }
 m.lens=new T.MeshPhysicalMaterial({color:0x0b1216,roughness:.03,metalness:.5,clearcoat:1,iridescence:.8,iridescenceIOR:1.7,envMapIntensity:1.6,side:T.DoubleSide})
 m.frame=new T.MeshPhysicalMaterial({color:0x15171a,roughness:.3,clearcoat:.6})
 m.metal=new T.MeshPhysicalMaterial({color:0xd9d2c2,metalness:1,roughness:.24,anisotropy:.7})
 m.towel=new T.MeshPhysicalMaterial({color:C(look.color2,'#f4f2ea'),roughness:1,sheen:.8,sheenRoughness:.9,side:T.DoubleSide})
 Object.assign(m,{uTw,uDrape,uBlink,uSmile,uHide})
 return m
}

// Palos: aristas cepilladas en la cara, cromo con huellas y grip texturado.
export function polishClubs(mats){
 const swap=(name,opts)=>{const o=mats[name];if(!o)return;const p=new T.MeshPhysicalMaterial({color:o.color,metalness:o.metalness,roughness:o.roughness,...opts});p.onBeforeCompile=s=>{
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOP=position;')
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOP;'+NOISE).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
{float sm=gf(vOP*140.),sc=smoothstep(.9,.97,gn(vec3(vOP.x*40.,vOP.y*900.,vOP.z*60.)));roughnessFactor=clamp(roughnessFactor+(sm-.45)*.28+sc*.2,.06,.95);}`)}
  if(name==='grip'){
   p.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     vec2 groove=vec2(vGrip.y*127.+vGrip.x*7.,vGrip.y*127.-vGrip.x*7.);
     vec2 ridges=(1.-smoothstep(vec2(.06),vec2(.19),abs(fract(groove)-.5)))*(1.-smoothstep(vec2(.25),vec2(.75),fwidth(groove)));
     float pattern=max(ridges.x,ridges.y);
     diffuseColor.rgb*=1.-pattern*.38;
     roughnessFactor=clamp(roughnessFactor+.18*pattern,.63,.99);`)
    s.vertexShader='varying vec2 vGrip;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGrip=vec2(uv.x,position.y);')
    s.fragmentShader='varying vec2 vGrip;\n'+s.fragmentShader
   }
  }
  p.customProgramCacheKey=()=>'club-'+name;return p}
 return {grip:swap('grip',{roughness:.76}),carbon:swap('carbon',{clearcoat:.44,clearcoatRoughness:.26}),chrome:swap('chrome',{anisotropy:.75,anisotropyRotation:.4}),faceMetal:swap('faceMetal',{anisotropy:.9}),steel:swap('steel',{anisotropy:.85,anisotropyRotation:Math.PI/2}),graphite:swap('graphite',{clearcoat:1,clearcoatRoughness:.12}),putter:swap('putter',{anisotropy:.6})}
}
