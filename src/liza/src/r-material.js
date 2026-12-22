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
const NOISE = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return n3(p)*.5+n3(p*2.03)*.27+n3(p*4.1)*.15+n3(p*8.3)*.08;}`;
/* Material físico de LIZA.
   t: textura empaquetada (color + normal/rugosidad), esc: repeticiones por unidad de uv, tono, metal,
   tipo: piel | tela | acolchado | malla | acero | cuero | madera | piedra; g: uniformes de suciedad y heridas del cuerpo */
const matCache = new Map();
function pbr(o) {
  const m = new THREE.MeshStandardMaterial({ color: o.tono === undefined ? 0xffffff : o.tono, metalness: o.metal || 0, roughness: o.rug === undefined ? 1 : o.rug, vertexColors: !!o.vc, side: o.doble ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: o.env === undefined ? 1 : o.env, alphaTest: o.alfa ? .45 : 0 });
  const tipo = o.tipo || '', U = { ...(o.g || {}) }; if (o.t) { U.tC = { value: Pack.tex(o.t + '_c') }; U.tN = { value: Pack.tex(o.t + '_n', false) }; U.esc = { value: new THREE.Vector2(...(Array.isArray(o.esc) ? o.esc : [o.esc || 1, o.esc || 1])) }; U.nk = { value: o.nor === undefined ? 1 : o.nor }; U.gan = { value: o.gan || { lino: 2.15, lana: 2.0, cuero: 1.9, chapa: 2.4, oxido: 2.4, tabla: 1.5, corteza: 1.5, piedra: 1.25, paja: 1.3 }[o.t] || 1 }; }
  U.uOx = { value: o.oxido === undefined ? .28 : o.oxido }; U.uT = Mundo.uT; U.uMoja = Mundo.uMoja; if (o.un) Object.assign(U, o.un);
  const D = []; if (o.t) D.push('MAPA'); if (o.g) D.push('CUERPO'); if (tipo) D.push('T_' + tipo.toUpperCase()); if (o.tri) D.push('TRI'); if (o.alfa) D.push('ALFA'); if (o.pliegue) D.push('PLIEGUE'); if (o.uvm) D.push('UVM');
  m.defines = { ...m.defines }; for (const d of D) m.defines[d] = 1; m.customProgramCacheKey = () => 'liza' + D.join() + (o.key || '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;varying vec3 vWp;varying vec3 vRn;varying vec2 vU;\n#ifdef UVM\n#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=position;vRn=normal;vU=uv;`).replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWp=(modelMatrix*q).xyz;}`);
    if (!s.vertexShader.includes('attribute vec2 uv;')) s.vertexShader = s.vertexShader.replace('varying vec2 vU;', 'varying vec2 vU;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vR;varying vec3 vWp;varying vec3 vRn;varying vec2 vU;uniform float uT,uMoja;${NOISE}
#ifdef MAPA
uniform sampler2D tC,tN;uniform vec2 esc;uniform float nk,gan;
#endif
#ifdef CUERPO
uniform vec4 uH[14];uniform vec4 uHd[14];uniform float uBarro;
#endif
uniform float uOx;
vec3 gNor;float gRug;float gHum;float gSan;
vec3 pert(vec3 N,vec2 uvv,vec3 t){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(uvv),s1=dFdy(uvv);vec3 a=cross(q1,N),b=cross(N,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));float k=d==0.?0.:inversesqrt(d);return normalize(T*(t.x*k)+B*(t.y*k)+N*t.z);}
vec3 bmp(vec3 N,float h){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec3 r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-g);}`)
      .replace('#include <map_fragment>', `gRug=1.;gHum=0.;gSan=0.;vec3 tn=vec3(0.,0.,1.);float cav=1.;
#ifdef MAPA
  #ifdef TRI
   vec3 bw=pow(abs(vRn),vec3(4.));bw/=bw.x+bw.y+bw.z;vec2 uvt=bw.x>.5?vWp.zy:bw.y>.5?vWp.xz:vWp.xy;uvt*=esc;
  #else
   vec2 uvt=vU*esc;
  #endif
  vec4 cT=texture2D(tC,uvt);vec3 nT=texture2D(tN,uvt).xyz;tn.xy=(nT.xy*2.-1.)*nk;tn.z=sqrt(max(.05,1.-dot(tn.xy,tn.xy)));gRug=nT.z;
  #ifdef ALFA
   diffuseColor.a*=cT.a;
  #endif
  diffuseColor.rgb*=cT.rgb*gan;
#endif
#ifdef T_TELA
 {float w=fb(vR*9.);float fo=pow(n3(vR*vec3(13.,7.,13.)),1.6);diffuseColor.rgb*=(.62+.55*w)*(.72+.42*fo);cav=.70+.36*fo;gRug=mix(gRug,1.,.4);}
#endif
#ifdef T_ACOLCHADO
 {float cx=vU.x*26.;float c1=abs(fract(cx)-.5)*2.;cav=smoothstep(1.,.84,c1);cav=mix(1.,cav,smoothstep(.015,.075,abs(vU.y)));float st=smoothstep(.94,.985,c1)*step(.45,fract(vU.y*130.))*step(.07,abs(vU.y));diffuseColor.rgb*=mix(.66,1.,cav)*(.66+.62*fb(vR*8.));diffuseColor.rgb+=st*vec3(.10,.09,.07);gRug=.95;cav=.52+.48*cav;}
#endif
#ifdef T_MALLA
 {vec2 p=vU*vec2(215.,235.);float fw=max(fwidth(vU.x),fwidth(vU.y))*230.;float row=floor(p.y);p.x+=mod(row,2.)*.5;vec2 f=fract(p)-.5;float d=length(f*vec2(1.,.92));float an=smoothstep(.16,.10,abs(d-.40));float ov=smoothstep(.1,.5,f.y+.3);float far=smoothstep(.16,.50,fw);float ch=n3(vR*420.)*.6+n3(vR*190.)*.4;cav=mix(mix(.10,1.,an*mix(.55,1.,ov)),.30+.75*ch,far);diffuseColor.rgb*=mix(cav,.35+.7*ch,far);tn=normalize(vec3(f*an*2.2*(1.-far),1.));float rs=fb(vR*14.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.085,.035),smoothstep(.55,.8,rs)*.6);gRug=mix(.42,.8,smoothstep(.45,.8,rs));}
#endif
#ifdef T_ACERO
 {float a=fb(vR*7.),b=n3(vR*vec3(60.,240.,60.)),c=n3(vR*vec3(420.,30.,420.)),e=fb(vR*31.);gRug=.20+.26*a+.12*b*c+.10*smoothstep(.6,.8,e);diffuseColor.rgb*=.80+.25*a;float ox=smoothstep(.60,.80,a*.6+e*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.12,.075),ox*uOx);gRug=mix(gRug,.8,ox*uOx);cav=.9;}
#endif
#ifdef CUERPO
 {float mb=fb(vR*vec3(17.,11.,17.));float al=smoothstep(.62,.02,vR.y-uBarro*1.1+(mb-.5)*.55);float sal=smoothstep(.58,.92,n3(vR*46.)*.6+n3(vR*120.)*.4+uBarro*.05)*smoothstep(1.0,.25,vR.y-uBarro)*.7;float br=clamp(al*1.15+sal,0.,1.);br*=smoothstep(.15,.65,mb+al*.45);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.074,.050)*(.6+.9*mb),br*.93);gRug=mix(gRug,.55+.35*mb,br);gHum=br*.0;gSan=0.;
 #ifndef SIN_SANGRE
  for(int i=0;i<14;i++){if(uH[i].w<=0.)continue;vec3 d=vR-uH[i].xyz;float al2=dot(d,uHd[i].xyz);vec3 e=d-uHd[i].xyz*al2*.82;float ns=(fb(vR*55.)-.5)*.9;float r=length(e)/uH[i].w+ns*.5;float s=smoothstep(1.,.55,r);float dr=uHd[i].w;vec2 h=d.xz;float ch=smoothstep(.016+.012*n3(vR*vec3(40.,0.,40.)+float(i)),.0,length(h-vec2(n3(vec3(d.y*22.,float(i),1.))-.5)*.03))*step(d.y,0.)*smoothstep(dr,dr*.6,-d.y);gSan=max(gSan,max(s,ch*.9));}
  gSan*=smoothstep(.0,.3,.55+fb(vR*90.)-.3);
 #endif
 }
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.006,.005),gSan*.94);gRug=mix(gRug,.22,gSan*.85);
#endif
 float moj=uMoja*(.55+.45*fb(vR*5.+vWp*.0));
#ifndef T_PIEDRA
 diffuseColor.rgb*=1.-.42*moj*(1.-metalness);gRug=mix(gRug,gRug*.42+.04,moj);
#endif
`)
      .replace('#include <color_fragment>', `#include <color_fragment>
#ifdef T_PIEL
 diffuseColor.rgb=diffuse*pow(vColor.rgb,vec3(2.35))*vec3(.80,.72,.66);{float po=n3(vR*900.),mo=fb(vR*60.);diffuseColor.rgb*=.90+.16*mo+.06*po;gRug=.44+.20*mo+.12*po;gRug=mix(gRug,.30,smoothstep(.6,.9,uSudor+mo*.3)*.7);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.02,.70,.66),uRubor*vColor.a*1.4);}

 for(int e=0;e<2;e++){vec3 d=vR-vec3(e==0?uOjo.x:-uOjo.x,uOjo.yz);float ax=(e==0?d.x:-d.x);float u=(ax+.022)/.052;float yc=.0195+.0085*sin(clamp(u,0.,1.)*2.2)-.006*u*u;float w=.0050*(1.-.55*u)*smoothstep(-.02,.12,u)*smoothstep(1.05,.75,u);w=max(w,.00001);float hb=(1.-smoothstep(w*.35,w,abs(d.y-yc)))*step(-.03,d.z)*step(.0004,w);hb*=smoothstep(.15,.6,n3(vec3((d.x*(e==0?1.:-1.)*.8+d.y*1.4)*1300.,d.y*260.,1.))+.25);diffuseColor.rgb=mix(diffuseColor.rgb,uPelo,hb*.86);
  float li=smoothstep(.0145,.0128,length(vec2(d.x/1.28,d.y)))*smoothstep(-.004,.006,d.z);diffuseColor.rgb*=1.-.35*li;}
 {float mb=fb(vR*30.);float sp=smoothstep(.72,.84,n3(vR*75.)*.7+n3(vR*190.)*.3)*uSucio;float sm=smoothstep(.42,.85,fb(vR*13.+4.)*.8+fb(vR*60.)*.3)*uSucio;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.085,.06),clamp(sp+sm*.5,0.,.85));gRug=mix(gRug,.8,sp);}
 #ifdef CUERPO
 for(int i=0;i<14;i++){if(uH[i].w<=0.)continue;vec3 d=vR-uH[i].xyz;float ns=(fb(vR*70.)-.5)*.9;float al2=dot(d,uHd[i].xyz);vec3 e=d-uHd[i].xyz*al2*.85;float s=smoothstep(1.,.5,length(e)/(uH[i].w*.7)+ns*.5);float ch=smoothstep(.007,.002,length(d.xz-vec2(n3(vec3(d.y*40.,float(i),1.))-.5)*.02))*step(d.y,0.)*smoothstep(uHd[i].w,uHd[i].w*.6,-d.y);gSan=max(gSan,max(s,ch*.85));}
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.008,.006),gSan*.92);gRug=mix(gRug,.2,gSan*.8);
 #endif
#endif`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness*gRug,.045,1.);')
      .replace('#include <normal_fragment_maps>', `
#ifdef MAPA
 #ifdef TRI
 normal=pert(normal,uvt,tn);
 #else
 normal=pert(normal,vU*esc,tn);
 #endif
#endif
#ifdef T_MALLA
 normal=pert(normal,vU*230.,tn);normal=bmp(normal,n3(vR*170.)*.0028);
#endif
#ifdef T_ACOLCHADO
 normal=bmp(normal,cav*.0078+n3(vR*24.)*.0022+n3(vR*61.)*.0006);
#endif
#ifdef PLIEGUE
 normal=bmp(normal,(pow(n3(vR*vec3(13.,7.,13.)),1.6)+n3(vR*vec3(29.,15.,29.))*.42)*.0165);
#endif
#ifdef T_ACERO
 normal=bmp(normal,fb(vR*11.)*.0022);
#endif
#ifdef T_PIEL
 normal=bmp(normal,n3(vR*760.)*.00022+n3(vR*330.)*.00024+fb(vR*70.)*.0006);
#endif
#ifdef CUERPO
 normal=bmp(normal,gSan*.0012);
#endif`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=cav;reflectedLight.indirectSpecular*=cav;reflectedLight.directSpecular*=mix(1.,cav,.7);
#ifdef T_PIEL
 {vec3 vv=normalize(vViewPosition);float fr=pow(1.-clamp(dot(normal,vv),0.,1.),3.);reflectedLight.indirectDiffuse+=diffuseColor.rgb*fr*vec3(.22,.08,.05);}
#endif
#if defined(T_TELA)||defined(T_ACOLCHADO)
 {vec3 vv=normalize(vViewPosition);float fr=pow(1.-clamp(dot(normal,vv),0.,1.),2.5);reflectedLight.indirectDiffuse*=1.+fr*.7;}
#endif`);
    if (tipo === 'piel') s.fragmentShader = s.fragmentShader.replace('varying vec2 vU;uniform', 'varying vec2 vU;uniform float uSudor,uSucio,uRubor;uniform vec3 uOjo,uPelo;uniform').replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'vec3 wr=saturate((vec3(dot(geometryNormal,directLight.direction))+vec3(.42,.16,.10))/(1.+vec3(.42,.16,.10)));reflectedLight.directDiffuse+=mix(irradiance,wr*wr*directLight.color*vec3(1.,.96,.95),.75)*BRDF_Lambert(material.diffuseColor);'));
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if(!(outgoingLight.x+outgoingLight.y+outgoingLight.z<1e6))outgoingLight=vec3(0.);outgoingLight=clamp(outgoingLight,vec3(0.),vec3(60.));\n#include <opaque_fragment>');
    if (o.frag) s.fragmentShader = o.frag(s.fragmentShader); if (o.vert) s.vertexShader = o.vert(s.vertexShader);
  };
  return m;
}
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
const lathe = (p, m, seg = 22) => mesh(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), seg), m);
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 22, 16), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
