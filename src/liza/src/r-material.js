/* ---------- Paquete de recursos y materiales ---------- */
const Pack = {
  im: {}, bin: {}, tx: {},
  async load(prog) {
    const el = document.querySelectorAll('script[data-r]'); let n = 0; const tot = el.length;
    const todo = [...el].map(async e => {
      const k = e.dataset.r, b = await (await fetch('data:application/octet-stream;base64,' + e.textContent)).arrayBuffer(); e.remove();
      if (k.endsWith('.gz')) { const raw = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), L = new Uint32Array(raw, 0, 1)[0]; this.bin[k.slice(0, -7)] = { h: JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, L))), b: raw, o: 4 + L }; }
      else this.im[k.replace(/\.\w+$/, '')] = await createImageBitmap(new Blob([b], { type: k.endsWith('webp') ? 'image/webp' : 'image/jpeg' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      prog(++n / tot);
    }); await Promise.all(todo);
  },
  arr(p, [o, n, t]) { const C = { int16: Int16Array, int8: Int8Array, uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array }[t]; return new C(p.b, p.o + o, n); },
  tex(k, srgb = true, o = {}) { const id = k + (o.flip ? 'f' : ''); if (this.tx[id]) return this.tx[id]; const t = new THREE.Texture(this.im[k]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.flipY = false; t.needsUpdate = true; return this.tx[id] = t; }
};
const hashGLSL = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
`;
const NOISE = hashGLSL + `float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03)*.27+n3(p*4.1)*.15+n3(p*8.3)*.08;}`;
/* Material físico de LIZA.
   t: textura empaquetada (color + normal/rugosidad), esc: repeticiones por unidad de uv, tono, metal,
   tipo: piel | tela | acolchado | malla | acero | cuero | madera | piedra; g: uniformes de suciedad y heridas del cuerpo */
// Campo de ruido volumétrico periódico. Una muestra trilineal reemplaza ocho
// hashes por octava. Su semilla es privada para no cambiar las decisiones del rival.
const grano3D = (() => {
  const n = 64, values = new Uint8Array(n*n*n)
  let x = 34017
  for (let i = 0; i < values.length; i++) {
    x = (Math.imul(x,1664525) + 1013904223) >>> 0
    values[i] = x >>> 24
  }
  const t = new THREE.Data3DTexture(values, n, n, n)
  t.format = THREE.RedFormat
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping
  t.needsUpdate = true
  return t
})()
const field = hashGLSL + `uniform highp sampler3D tNoise;
float n3(vec3 p){
  vec3 f=fract(p);
  return textureLod(tNoise,(floor(p)+f*f*(3.-2.*f)+.5)/64.,0.).r;
}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03)*.27+n3(p*4.1)*.15+n3(p*8.3)*.08;}`;
function pbr(o) {
  const m = new THREE.MeshStandardMaterial({ color: o.tono === undefined ? 0xffffff : o.tono, metalness: o.metal || 0, roughness: o.rug === undefined ? 1 : o.rug, vertexColors: !!o.vc, side: o.doble ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: o.env === undefined ? 1 : o.env, alphaTest: o.alfa ? .45 : 0 });
  const tipo = o.tipo || '', U = { ...(o.g || {}) }; if (o.t) { U.tC = { value: Pack.tex(o.t + '_c') }; U.tN = { value: Pack.tex(o.t + '_n', false) }; U.esc = { value: new THREE.Vector2(...(Array.isArray(o.esc) ? o.esc : [o.esc || 1, o.esc || 1])) }; U.nk = { value: o.nor === undefined ? 1 : o.nor }; U.gan = { value: o.gan || { lino: 2.15, lana: 2.0, cuero: 1.9, chapa: 2.4, oxido: 2.4, tabla: 1.5, corteza: 1.5, piedra: 1.25, paja: 1.3 }[o.t] || 1 }; }
  U.uOx = { value: o.oxido === undefined ? .28 : o.oxido }; U.uT = Mundo.uT; U.uMoja = Mundo.uMoja; if (o.un) Object.assign(U, o.un);
  const D = []; if(o.forja)D.push('FORJA'); if (o.t) D.push('MAPA'); if (o.g) D.push('CUERPO'); if (tipo) D.push('T_' + tipo.toUpperCase()); if (o.tri) D.push('TRI'); if (o.alfa) D.push('ALFA'); if (o.pliegue) D.push('PLIEGUE'); if (o.uvm) D.push('UVM');
  if(o.key==='ban'||o.key==='raya'||o.key==='dosel')D.push('LONA')
  if(o.manga)D.push('MANGA')
  m.defines = { ...m.defines }; for (const d of D) m.defines[d] = 1; m.customProgramCacheKey = () => 'liza' + D.join() + (o.key || '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.uniforms.tNoise = {value: grano3D};
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;varying vec3 vWp;varying vec3 vRn;varying vec2 vU;\n#ifdef UVM\n#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=position;vRn=normal;vU=uv;`).replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWp=(modelMatrix*q).xyz;}`);
    if(o.manga){
      s.vertexShader='uniform vec3 uMuneL,uMuneR; uniform vec2 uFlexion; varying vec3 costura;\n'+s.vertexShader.replace('vU=uv;',`
        vU=uv;
        vec2 wrist=vec2(distance(position,uMuneL),distance(position,uMuneR));
        float d=min(wrist.x,wrist.y);
        float flex=wrist.x<wrist.y?uFlexion.x:uFlexion.y;
        float edge=smoothstep(.048,.082,d)*(1.-smoothstep(.264,.345,d));
        float phase=d*104.+position.z*24.+sin(position.y*46.+position.z*21.)*1.6;
        float fold=cos(phase+flex*2.6);
        float tension=.42+.58*flex;
        transformed+=normal*edge*tension*(.0045*fold+.0015*cos(phase*2.1));
        costura=vec3(d,phase+flex*2.6,tension);
      `)
      s.fragmentShader='varying vec3 costura;\n'+s.fragmentShader
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR;varying vec3 vWp;varying vec3 vRn;varying vec2 vU;uniform float uT,uMoja;${field}
#ifdef MAPA
uniform sampler2D tC,tN;uniform vec2 esc;uniform float nk,gan;
#endif
#ifdef CUERPO
uniform vec4 uH[14];uniform vec4 uHd[14];uniform float uBarro;uniform vec3 uManoL,uManoR,uEjeL,uEjeR,uMuneL,uMuneR;
#endif
uniform float uOx;
vec3 gNor;float gRug;float gHum;float gSan;float gCorte;
vec3 pert(vec3 N,vec2 uvv,vec3 t){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(uvv),s1=dFdy(uvv);vec3 a=cross(q1,N),b=cross(N,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));float k=d==0.?0.:inversesqrt(d);return normalize(T*(t.x*k)+B*(t.y*k)+N*t.z);}
vec3 bmp(vec3 N,float h){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec3 r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g);}`)
      .replace('#include <map_fragment>', `gRug=1.;gHum=0.;gSan=0.;gCorte=0.;vec3 tn=vec3(0.,0.,1.);float cav=1.;
#ifdef MAPA
  #ifdef TRI
   vec3 bw=pow(abs(vRn),vec3(4.));bw/=bw.x+bw.y+bw.z;vec2 uvt=bw.x>.5?vWp.zy:bw.y>.5?vWp.xz:vWp.xy;uvt*=esc;
  #else
   vec2 uvt=vU*esc;
  #endif
  #ifdef T_ACOLCHADO
    // El patrón del lino se mantiene continuo incluso en las islas UV de las mangas.
    vec2 telar=vec2(vR.x+.36*vR.z,vR.y-.27*vR.z);
    uvt=telar*esc*.69;
  #endif
  vec4 cT=texture2D(tC,uvt);vec3 nT=texture2D(tN,uvt).xyz;tn.xy=(nT.xy*2.-1.)*nk;tn.z=sqrt(max(.05,1.-dot(tn.xy,tn.xy)));gRug=nT.z;
  #ifdef ALFA
   diffuseColor.a*=cT.a;
  #endif
  diffuseColor.rgb*=cT.rgb*gan;
#endif
#ifdef T_TELA
 {float w=fb(vR*9.);float fo=pow(n3(vR*vec3(13.,7.,13.)),1.6);diffuseColor.rgb*=(.52+.74*w)*(.61+.65*fo);cav=.70+.36*fo;gRug=mix(gRug,1.,.4);}
#endif
#ifdef T_ACOLCHADO
 float guata=0.;
 {
   float grano=n3(vR*vec3(35.,19.,32.));
   float pano=fb(vR*11.);
   float az=atan(vR.x,vR.z-.006);
   float x=az*5.093+.31*(pano-.5)+.062*(grano-.5);
   float brazo=smoothstep(.118,.183,abs(vR.x))*smoothstep(.89,1.12,vR.y);
   float puno=dot(vec3(abs(vR.x),vR.y,vR.z),vec3(20.,-11.,6.));
   float d0=abs(fract(x+.5)-.5),d1=abs(fract(puno+pano*.47)-.5);
   float d=mix(d0,d1,brazo);
   float w=clamp(fwidth(d),.003,.22);
   float detalle=1.-smoothstep(.14,.26,w);
   float surco=(1.-smoothstep(.014,.047+w,d))*detalle;
   float hilo=surco*(.45+.55*cos(vR.y*815.+.3*grano))*(1.-smoothstep(.001,.004,fwidth(vR.y)));
   float valle=1.-smoothstep(.0,.28,d);
   float roce=smoothstep(.48,.87,grano*.42+pano*.58);
   guata=.0035*(1.-valle)-.00058*surco+.00056*grano;
   cav=.955-.32*surco-.13*valle;
   diffuseColor.rgb*=cav*(.55+.74*pano+.28*roce);
   diffuseColor.rgb+=hilo*vec3(.086,.056,.032);
   gRug=.79+.12*grano;
 }
#endif
#ifdef MANGA
 {
   float d=costura.x;
   float wrinkle=.5+.5*cos(costura.y+1.65*sin(vR.z*97.+vR.y*38.));
   float arm=1.-smoothstep(.23,.335,d);
   float fold=arm*costura.z*wrinkle*wrinkle;
   float band=abs(d-.086);
   float seam=1.-smoothstep(.0007,.0036+fwidth(d),band);
   float shadow=(1.-smoothstep(.058,.108,d))*.56;
   diffuseColor.rgb*=1.-fold*.32-seam*.235-shadow;
   cav*=1.-fold*.27-shadow*.65;
   gRug=mix(gRug,.82-.17*uMoja,.72*arm);
 }
#endif
#ifdef T_MALLA
 {vec2 p=vU*vec2(184.,224.);
  float fw=max(fwidth(p.x),fwidth(p.y)),fade=smoothstep(.16,.59,fw);
  float row=floor(p.y);p.x+=mod(row,2.)*.5;
  vec2 a=fract(p)-.5; a.x+=.22*a.y*(mod(row,2.)*2.-1.);
  float d=length(a*vec2(1.,.86)),ring=1.-smoothstep(.047,.128+fw*.13,abs(d-.35));
  float patina=fb(vR*16.);
  cav=mix(.09+.81*ring,.51,fade);
  diffuseColor.rgb*=mix(.29+.74*ring,.67,fade)*(.7+.51*patina);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.078,.03),smoothstep(.55,.8,patina)*.55);
  tn=normalize(vec3(a*ring*(d-.35)*40.*(1.-fade),1.));gRug=.34+.21*fade+.21*patina;}
#endif
#ifdef T_ACERO
 vec3 oblicuo=mat3(.8,.48,.36,-.6,.64,.48,0.,-.6,.8)*vR;
 {float a=fb(vR*10.),b=n3(vR*vec3(42.,370.,45.)),c=n3(vR*vec3(320.,46.,310.)),e=fb(vR*57.);
  // El desgaste se calcula en el espacio de reposo del metal.
  float wear=smoothstep(.67,.86,.52*b+.48*c);
  // Cruzar dos direcciones de pulido evita una cuadrícula de marcas en la chapa.
  float marca=smoothstep(.67,.84,.55*n3(oblicuo*vec3(285.,170.,95.)+e)+.45*e);
  float curva=length(fwidth(vRn))/max(.00001,length(fwidth(vR)));
  float arista=smoothstep(70.,275.,curva);
  float roce=arista*(.4+.6*e);
  gRug=.156+.18*a+.12*b*c+.075*smoothstep(.53,.76,e)-.05*wear+.055*marca-.064*roce;
  diffuseColor.rgb*=mix(vec3(.55,.59,.61),vec3(1.08,1.04,.99),a)*(.83+.25*e+.16*wear);
  float ox=smoothstep(.56,.83,a*.54+e*.49)*uOx*(1.-.80*roce);
  diffuseColor.rgb*=1.-.135*marca+.12*roce;
  // Película de agua en el acero y estrías del bruñido, en la pose de reposo.
  vec2 etch=vec2(vR.x+.32*vR.z,vR.y-.18*vR.z);
  float caida=sin(etch.x*384.+.64*sin(etch.y*42.)+3.8*e);
  float polishFade=1.-smoothstep(.0012,.0056,length(fwidth(etch)));
  float runnel=smoothstep(.49,.97,caida)*smoothstep(.42,.68,c*.68+.32*e)*uMoja;
  diffuseColor.rgb*=1.-.19*runnel+.076*caida*polishFade;
  // El acero expuesto al roce se bruñe. El material acumulado queda
  // en zonas protegidas, sin arrastrar el patrón al mover la armadura.
  float deposito=(1.-arista)*smoothstep(.44,.73,.6*e+.4*a)
    *smoothstep(.41,.69,n3(oblicuo*vec3(155.,56.,132.)));
  float rayaFina=polishFade*smoothstep(.71,.85,b*.38+c*.62)*(.21+.79*arista);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.77,.72,.66),deposito)+.135*rayaFina;
  gRug=clamp(gRug-.084*runnel-.048*roce+.13*deposito-.055*rayaFina,.14,.84);
  #ifdef FORJA
    // En los gavilanes se pule sobre todo el extremo y el arranque de la hoja.
    float punta=smoothstep(.055,.091,abs(vR.x));
    float encaje=(1.-smoothstep(.014,.030,abs(vR.x)))*smoothstep(.060,.070,vR.y);
    float uso=max(max(punta,encaje),arista);
    float mellas=smoothstep(.64,.79,.75*fb(oblicuo*440.)+.25*e)*uso;
    gRug=clamp(gRug-.054*uso+.26*mellas,.118,.46);
    float cordon=abs(abs(vR.x)-.0052-.0016*cos(vR.y*153.));
    float grabado=(1.-smoothstep(.00023,.00071,cordon))*polishFade;
    grabado*=smoothstep(.078,.108,vR.y)*(1.-smoothstep(.292,.322,vR.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.325,.094),grabado*.76);
    gRug+=.13*grabado;
    diffuseColor.rgb*=1.+.12*uso-.54*mellas;
  #endif
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.085,.04),ox);gRug=mix(gRug,.82,ox);cav=.9;}
#endif
#ifdef T_CUERO
 {float grain=fb(vR*42.);cav=.62+.36*grain;diffuseColor.rgb*=.58+.65*grain;gRug=.34+.38*grain;}
 #ifndef CUERPO
  #ifdef FORJA
  // La presión sobre la espiral del puño abrillanta las superficies expuestas.
  float uso=1.-smoothstep(.032,.070,abs(vR.y)+.006*(n3(vR*115.)-.5));
  float mano=smoothstep(.23,.74,fb(vR*vec3(181.,118.,97.))+.18*uso);
  float costura=smoothstep(.21,.77,abs(vRn.y));
  float borde=costura*smoothstep(.40,.71,n3(vR*220.));
  float roces=smoothstep(.60,.78,fb(vR*vec3(580.,220.,270.)))*uso;
  diffuseColor.rgb*=vec3(1.,.94,.83)*(1.09-.44*mano+.58*borde+.28*roces);
  gRug=clamp(.62-.28*mano-.10*uso+.13*borde+.12*roces,.22,.73);
  #else
  float rub=1.-smoothstep(.012,.063,abs(vR.y)+.015*(n3(vR*63.)-.5));
  diffuseColor.rgb*=1.-rub*.29;
  gRug=mix(gRug,.31,rub*.60);
  #endif
 #endif
#endif
#ifdef CUERPO
 {float mb=fb(vR*vec3(17.,11.,17.));float al=smoothstep(.62,.02,vR.y-uBarro*1.1+(mb-.5)*.55);float sal=smoothstep(.58,.92,n3(vR*46.)*.6+n3(vR*120.)*.4+uBarro*.05)*smoothstep(1.0,.25,vR.y-uBarro)*.7;float br=clamp(al*1.15+sal,0.,1.);br*=smoothstep(.15,.65,mb+al*.45);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.074,.050)*(.6+.9*mb),br*.93);gRug=mix(gRug,.55+.35*mb,br);gHum=br*.0;gSan=0.;
 }
#endif
 float moj=uMoja*(.55+.45*fb(vR*5.+vWp*.0));
#ifndef T_PIEDRA
 diffuseColor.rgb*=1.-.42*moj*(1.-metalness);gRug=mix(gRug,gRug*.42+.04,moj);
 #if defined(T_ACOLCHADO)||defined(T_TELA)
   gRug=max(gRug,.57);
   float trama=smoothstep(.00065,.0028,length(fwidth(vR)));
   float fibra=n3(vR*vec3(640.,370.,630.));
   diffuseColor.rgb*=1.+(fibra-.5)*.32*(1.-trama);
 #endif
#endif
`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef T_PIEL
 diffuseColor.rgb=diffuse*pow(vColor.rgb,vec3(2.35))*vec3(.80,.72,.66);{float po=n3(vR*900.),mo=fb(vR*60.);diffuseColor.rgb*=.90+.16*mo+.06*po;gRug=.395+.21*mo+.10*po;gRug=mix(gRug,.30,smoothstep(.6,.9,uSudor+mo*.3)*.7);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.02,.70,.66),uRubor*vColor.a*1.4);}

${rostroGLSL}
 {float mb=fb(vR*30.);float sp=smoothstep(.77,.9,n3(vR*115.)*.55+n3(vR*320.)*.45)*uSucio*.57;float sm=smoothstep(.42,.85,fb(vR*13.+4.)*.8+fb(vR*60.)*.3)*uSucio;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.085,.06),clamp(sp+sm*.5,0.,.85));gRug=mix(gRug,.8,sp);}
#endif
#if defined(CUERPO) && !defined(SIN_SANGRE)
 if(uH[0].w>0.){
   float tajo=0.,carne=0.,reguero=0.,halo=0.,labio=0.,tejido=0.,fibra=0.;
   vec3 N=normalize(vRn);
   vec3 bajo=vec3(0.,-1.,0.);
   vec3 caida=bajo-N*dot(bajo,N);
   caida*=inversesqrt(max(.0001,dot(caida,caida)));
   vec3 lateral=cross(N,caida);
   // El patrón queda fijo en el espacio de la prenda al aparecer otro impacto.
   float ruido=n3(vR*148.),grano=n3(vR*468.),mancha=n3(vR*56.);
   float irregular=(ruido-.5)*.53+(grano-.5)*.25+(mancha-.5)*.53;
   for(int i=0;i<14;i++){
     float radio=uH[i].w;
     if(radio<=0.)break;
     vec3 d=vR-uH[i].xyz;
     float avance=abs(uHd[i].w);
     if(abs(d.x)>.285||abs(d.z)>.25||d.y>.225||d.y< -avance-.21)continue;
     vec3 eje=uHd[i].xyz;
     float puntada=step(uHd[i].w,0.);
     float altura=dot(d,N);
     vec3 tang=d-N*altura;
     vec3 filo=eje-N*dot(eje,N);
     if(dot(filo,filo)<.002)filo=cross(N,abs(N.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.));
     filo=normalize(filo);
     float u=dot(tang,filo);
     float v=dot(tang,cross(N,filo));
     float grave=smoothstep(.025,.056,radio+puntada*.009);
     float largo=radio*mix(2.88,.82,puntada);
     float axial=abs(u)/largo;
     float desgarro=irregular*.019+(mancha-.5)*.012;
     float ancho=abs(v+desgarro);
     float mascara=1.-smoothstep(.03,.096,abs(altura));
     // Las puntas se cierran y el centro se abre, con un borde de tejido desgarrado.
     float abierto=.72+.28*smoothstep(.012,.088,avance);
     float espesor=radio*(.105+.245*grave+.17*puntada)*abierto;
     float perfil=espesor*sqrt(max(0.,1.-axial*axial))*(.61+.44*ruido+.41*mancha)+.0016;
     float dist=length(vec2(max(0.,abs(u)-largo),ancho))/perfil;
     float borde=1.-smoothstep(.86,1.37,dist);
     float interior=1.-smoothstep(.18,.81,dist+irregular*.49);
     float lab=(1.-smoothstep(.05,.44,abs(dist-.83+irregular*.32)))*mascara;
     float surco=(1.-smoothstep(.64,1.,dist))*mascara;
     // Fibras sesgadas a través del fondo oscuro de la abertura.
     float nervio=n3(vec3(u*142.+v*91.+irregular*1.85,v*69.+mancha,32.));
     float hebra=smoothstep(.64,.92,nervio+.23*irregular);
     tajo=max(tajo,borde*mascara);
     carne=max(carne,interior*mascara);
     labio=max(labio,lab);
     tejido=max(tejido,surco*nervio);
     fibra=max(fibra,surco*hebra*grave);
     float r=length(vec2(max(abs(u)-largo*.72,0.),ancho));
     float tam=radio*(.87+1.03*smoothstep(.01,.34,avance));
     float mojado=1.-smoothstep(.39,1.27,r/tam+irregular);
     float motas=smoothstep(.65,.81,n3(vR*103.)+.19*irregular)*(1.-smoothstep(.06,.24,length(d)));
     halo=max(halo,mascara*max(mojado,motas));
     float h=dot(tang,caida);
     if(h<-.01||h>avance+.025)continue;
     float x=dot(tang,lateral);
     float linea=x+.008*irregular;
     float fase=dot(uH[i].xyz,vec3(17.,9.,13.));
     float adherencia=1.-smoothstep(.042,.15,abs(altura));
     float span=radio*(.26+abs(dot(filo,lateral))*(1.-.76*puntada));
     for(int j=-2;j<=2;j++){
       float k=float(j),azar=fract(sin(fase*2.3+k*42.)*23.72);
       float l=avance*(1.-abs(k)*.31-k*.028)*(.57+.59*azar);
       float dx=abs(linea-(k*.73+.59*(azar-.5))*span+.012*sin(h*(23.+k*13.)+k*3.+fase)+h*.046*(azar-.4));
       float anchoHilo=radio*(.175-.051*abs(k))*(.52+.75*ruido+.53*azar);
       float gota=1.-smoothstep(anchoHilo*.68,anchoHilo*1.54,length(vec2(dx,h-l)));
       float hilo=(1.-smoothstep(anchoHilo*.48,anchoHilo,dx))*(1.-smoothstep(l-.008,l+.01,h));
       reguero=max(reguero,max(gota,hilo)*adherencia);
       halo=max(halo,adherencia*.82*(1.-smoothstep(.6,2.8,dx/anchoHilo+irregular))*(1.-smoothstep(l-.05,l+.023,h)));
     }
   }
   gSan=max(max(tajo,reguero),halo);
   vec3 tinte=mix(vec3(.147,.0017,.0036),vec3(.288,.002,.004),reguero);
   diffuseColor.rgb=mix(diffuseColor.rgb,tinte*(.66+.83*irregular),gSan*.985);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.265,.003,.009),tajo);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.0004,.001),carne);
   diffuseColor.rgb+=vec3(.161,.006,.008)*tejido+vec3(.36,.074,.061)*fibra;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.021,.019)*(.45+.85*grano),labio);
   gRug=mix(gRug,.32,gSan);gRug=mix(gRug,.205,max(reguero,tajo));
   gCorte=reguero*.00155+labio*.0023+tejido*.00085-carne*.006;
 }
#endif
#if defined(CUERPO) && (defined(T_PIEL) || defined(T_CUERO))
 // Ejes del puño en la malla sin deformar. La oclusión de los dedos
 // se conserva al cambiar de mano, de cámara o de orientación.
 {
 vec3 manoL=vR-uManoL,manoR=vR-uManoR;
 bool esL=dot(manoL,manoL)<dot(manoR,manoR);
 vec3 desde=esL?manoL:manoR;
 if(dot(desde,desde)<.017){
    vec3 eje=esL?uEjeL:uEjeR;
    float axial=dot(eje,desde);
    vec3 radial=desde-axial*eje;
    float r=length(radial);
    float presion=1.-smoothstep(.013,.035,r);
    float palma=1.-smoothstep(.036,.097,r);
    float sombra=1.-smoothstep(.028,.054,length(vR-(esL?uMuneL:uMuneR)));
    float entre=pow(abs(dot(vRn,eje)),2.)*palma;
    float curv=clamp(dot(radial,vRn)/max(.001,r),-1.,1.);
    float hueco=palma*(1.-smoothstep(-.65,.45,curv));
    float oclusion=clamp(presion*.61+entre*.37+sombra*.69+hueco*.36,0.,.85);
    cav*=1.-oclusion;
    diffuseColor.rgb*=1.-oclusion*.60;
    #ifdef T_PIEL
      float suciedad=fb(vR*vec3(64.,112.,65.));
      vec3 matiz=mix(vec3(.64,.42,.31),vec3(.98,.87,.79),smoothstep(.19,.75,suciedad));
      diffuseColor.rgb*=mix(vec3(1.),matiz,1.-smoothstep(.090,.129,length(desde)));
      gRug=mix(gRug,.43+.21*suciedad,palma);
    #endif
 }
 }
#endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*gRug,.045,1.);')
      .replace('#include <normal_fragment_maps>', `
#ifdef MAPA
 #ifdef TRI
 normal=pert(normal,uvt,tn);
 #else
 #ifdef T_ACOLCHADO
 normal=pert(normal,uvt,tn);
 #else
 normal=pert(normal,vU*esc,tn);
 #endif
 #endif
#endif
#ifdef T_MALLA
 normal=pert(normal,vU*vec2(184.,224.),tn);normal=bmp(normal,n3(vR*77.)*.00082);
#endif
#ifdef T_ACOLCHADO
 normal=bmp(normal,guata+n3(vR*61.)*.00054);
#endif
#ifdef PLIEGUE
 {
  float compresion=.4+.6*smoothstep(.24,.8,n3(vR*7.));
  float apoyo=fb(vR*vec3(10.,9.,13.));
  float diagonal=sin(vR.y*97.+abs(vR.x)*31.+vR.z*17.+apoyo*14.);
  float tension=n3(vR*vec3(17.,56.,19.));
  float pliegue=pow(.5+.5*diagonal,2.)*.0021*compresion;
  float tejido=pow(n3(vR*vec3(13.,7.,13.)),1.6)*.0055+.00174*tension;
  float texel=length(fwidth(vR));
  float hiloVisible=1.-smoothstep(.00038,.00165,texel);
  float urdimbre=sin(vR.y*2681.)*sin((vR.x+vR.z)*2290.);
  normal=bmp(normal,tejido+pliegue+urdimbre*.000091*hiloVisible);
  roughnessFactor=clamp(roughnessFactor+.054*apoyo-.071*uMoja,.29,1.);
 }
#endif
#ifdef MANGA
 float sleeveFold=.5+.5*cos(costura.y+1.65*sin(vR.z*97.+vR.y*38.));
 float cuff=1.-smoothstep(.23,.335,costura.x);
 normal=bmp(normal,-.0025*cuff*costura.z*sleeveFold*sleeveFold-.0011*exp(-abs(costura.x-.086)*422.));
#endif
#ifdef T_ACERO
 float brushed=n3(vR*vec3(70.,570.,62.));
 float abolladura=fb(oblicuo*vec3(32.,47.,28.));
 float golpe=smoothstep(.66,.82,abolladura);
 normal=bmp(normal,-.00074*golpe+.00082*abolladura);
 float scratch=n3(vR*vec3(530.,48.,480.));
 float scar=n3(oblicuo*vec3(37.,406.,365.));
 float nick=smoothstep(.71,.88,scar)*(1.-smoothstep(.001,.004,length(fwidth(vR))));
 roughnessFactor=clamp(roughnessFactor+.12*golpe+.24*nick,.12,.97);
 diffuseColor.rgb*=1.-.41*nick-.13*golpe;
 normal=bmp(normal,-.00016*nick);
 float band=1.-smoothstep(.0006,.0027,length(fwidth(vR)));
 normal=bmp(normal,fb(vR*16.)*.0016+n3(oblicuo*76.)*.00018+(brushed*.000058+scratch*.000047)*band);
 // Varianza de la normal dentro del píxel. Atenuar los destellos que
 // saltan de un remache al siguiente al rotar la muñeca.
 vec3 dxAcero=dFdx(normal),dyAcero=dFdy(normal);
 float varAcero=dot(dxAcero,dxAcero)+dot(dyAcero,dyAcero);
 roughnessFactor=sqrt(min(1.,roughnessFactor*roughnessFactor+min(.062,.29*varAcero)));
#endif
#ifdef T_CUERO
 float desgaste=fb(vR*85.);
 // Craquelado entre los pliegues del cuero. El interior de la
 // grieta permanece mate y el borde de la piel pulida recibe el sol.
 float poroCuero=n3(vR*vec3(64.,173.,58.)+desgaste*.57);
 float hendidura=abs(poroCuero-.52);
 float ancho=fwidth(hendidura);
 float craquelado=(1.-smoothstep(.007,.035+ancho,hendidura))
   *(1.-smoothstep(.07,.29,ancho))*smoothstep(.29,.69,desgaste);
 diffuseColor.rgb*=1.-.49*craquelado;
 roughnessFactor=clamp(roughnessFactor+.23*craquelado-.085*desgaste,.18,1.);
 normal=bmp(normal,desgaste*.0011+n3(vR*530.)*.00011-.00027*craquelado);
#endif
#ifdef T_PIEL
 // Limitar por el tamaño visible de los poros. La humedad conserva
 // zonas mates en el contorno de los ojos y bajo la barbilla.
 normalDermis=nonPerturbedNormal;
 float detallePiel=1.-smoothstep(.00056,.0026,length(fwidth(vR)));
 float poros=n3(vR*760.)*.000082+n3(vR*330.)*.000119;
 float pelicula=smoothstep(.42,.81,fb(vR*vec3(52.,17.,52.))+.04);
 float humedad=smoothstep(.32,.87,uMoja+.28*uSudor)*pelicula;
 roughnessFactor=mix(roughnessFactor,.284,.79*humedad);
 normal=bmp(normal,relieve+poros*detallePiel+fb(vR*70.)*.00029);
#endif
#ifdef CUERPO
 normal=bmp(normal,gCorte+gSan*.00045);
#endif`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=cav;reflectedLight.indirectSpecular*=cav;reflectedLight.directSpecular*=mix(1.,cav,.7);
#ifdef T_PIEL
 // Difusión aproximada por curvatura, con radios mayores en rojo. Usar
 // la normal de la malla evita que cada poro se comporte como una oreja.
 #if NUM_DIR_LIGHTS > 0
 {
   vec3 L=directionalLights[0].direction;
   float curva=length(fwidth(nonPerturbedNormal))/max(.0001,length(fwidth(vWp)));
   float terminador=1.-smoothstep(.04,.64,abs(dot(nonPerturbedNormal,L)));
   float delgado=smoothstep(9.,54.,curva)*terminador;
   float bordePiel=pow(1.-max(0.,dot(nonPerturbedNormal,normalize(vViewPosition))),3.);
   vec3 difusion=vec3(.091,.034,.019)*delgado*directionalLights[0].color;
   difusion+=vec3(.103,.044,.020)*bordePiel*max(.0,dot(L,nonPerturbedNormal)+.27)*directionalLights[0].color;
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*difusion*cav*(1.-gSan);
 }
 #endif
#endif
#if defined(T_TELA)||defined(T_ACOLCHADO)||defined(LONA)
 {vec3 vv=normalize(vViewPosition);float fr=pow(1.-clamp(dot(normal,vv),0.,1.),2.5);reflectedLight.indirectDiffuse*=1.+fr*.44;
  float luzCielo=clamp((normal*mat3(viewMatrix)).y*.55+.54,.0,1.);
  reflectedLight.indirectSpecular+=diffuseColor.rgb*fr*luzCielo*vec3(.40,.43,.5);
  #if NUM_DIR_LIGHTS > 0
   vec3 L=directionalLights[0].direction;
   float contra=max(0.,-dot(L,vv));
   float fibra=fr*(.18+.82*contra)*smoothstep(-.34,.31,dot(normal,L));
   vec3 luz=directionalLights[0].color;
   reflectedLight.indirectSpecular+=sqrt(diffuseColor.rgb)*luz*fibra*.156*cav;
   #ifdef LONA
    float paso=max(0.,-dot(normal,L))*(.11+.24*contra);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*luz*paso*(1.-.51*uMoja);
   #endif
  #endif
 }
#endif`);
    if (tipo === 'piel') s.fragmentShader = s.fragmentShader.replace('varying vec2 vU;uniform', 'varying vec2 vU;vec3 normalDermis;uniform float uSudor,uSucio,uRubor;uniform vec4 uRasgos,uRetrato;uniform vec3 uOjo,uPelo;uniform').replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `// Luz difusa envuelta por canal y transmisión aproximada en zonas finas.
          float nl=dot(geometryNormal,directLight.direction);
          // El lóbulo rojo de la difusión es más ancho. Usar más de
          // la normal geométrica en ese canal conserva el brillo de la piel.
          float envolvente=dot(normalDermis,directLight.direction);
          vec3 baseDifusa=mix(vec3(nl),vec3(envolvente),vec3(.68,.32,.16));
          vec3 wr=saturate((baseDifusa+vec3(.44,.19,.12))/(1.+vec3(.44,.19,.12)));
          vec3 piel=mix(irradiance,wr*(.31+.69*wr)*directLight.color*vec3(1.,.96,.95),.62);
          vec3 mm=(vR-vec3(0.,uOjo.yz))*1000.;
          vec3 oreja=(vec3(abs(mm.x),mm.yz)-vec3(78.,-14.,-67.))/vec3(18.,38.,37.);
          float fino=exp(-dot(oreja,oreja)*.92);
          #ifdef CUERPO
            float mano=min(length(vR-uManoL),length(vR-uManoR));
            fino+=.26*(1.-smoothstep(.025,.071,mano));
          #endif
          float paso=pow(max(0.,dot(geometryViewDir,-directLight.direction)),3.);
          vec3 trans=vec3(1.,.205,.097)*directLight.color*fino*(.17+.98*paso)*smoothstep(-.18,.75,-nl);
          reflectedLight.directDiffuse+=(piel+trans)*BRDF_Lambert(material.diffuseColor);`));
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if(!(outgoingLight.x+outgoingLight.y+outgoingLight.z<1e6))outgoingLight=vec3(0.);outgoingLight=clamp(outgoingLight,vec3(0.),vec3(60.));\n#include <opaque_fragment>');
    if(tipo==='acero'||o.key==='suelo'){
      Object.assign(s.uniforms,RayosLiza.un)
      s.fragmentShader=s.fragmentShader.replace('void main() {',trazadoGLSL+'\nvoid main() {')
      if(tipo==='acero')s.fragmentShader=s.fragmentShader.replace('reflectedLight.indirectDiffuse*=cav;',aceroRT+'\nreflectedLight.indirectDiffuse*=cav;')
    }
    if (o.frag) s.fragmentShader = o.frag(s.fragmentShader); if (o.vert) s.vertexShader = o.vert(s.vertexShader);
    if(['ban','dosel','v','tri','gente'].includes(o.key))reflejarFaroles(s)
  };
  return m;
}
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
const lathe = (p, m, seg = 22) => mesh(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), seg), m);
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 22, 16), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
