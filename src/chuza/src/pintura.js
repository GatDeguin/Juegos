// Materiales. Todo comparte luz horneada en Blender, panorama con proyección de caja y sondas de ambiente.
import * as T from 'three';
export const COMUN=/*glsl*/`
#define PI 3.14159265
uniform float uT,uRef,uPlano,uExpo,uCorte;uniform vec3 uOjo;
uniform sampler2D uEnv;uniform vec3 uEnvP,uBox0,uBox1;uniform float uEnvW,uCaja;
uniform vec3 uAC[6];uniform vec3 uLuzP,uLuzC;
uniform vec3 uSede,uOpal;
uniform float uPotencia;
// Fuentes visibles en el entorno de los objetos móviles. Resolver el impacto
// del rayo reflejado con el plano de las lámparas, sin recorrer toda la sala.
vec3 luces(vec3 p,vec3 ray,float rough){
 if(ray.z<.024)return vec3(0.);
 bool tubo=uSede.y>.5, aire=uSede.z>.5;
 float altura=tubo?4.04:aire?1.2:2.42;
 float t=(altura-p.z)/ray.z;
 if(t<=0.||t>24.)return vec3(0.);
 vec2 q=p.xy+t*ray.xy;
 float x=tubo?3.25:aire?1.25:clamp(floor(abs(q.x)/1.8)*1.8+.9,.9,6.3);
 float paso=tubo?2.:aire?3.1:2.75;
 float y=tubo?0.:aire?.6:1.1;
 vec2 delta=vec2(abs(q.x)-x,q.y-(y+paso*clamp(floor((q.y-y)/paso+.5),tubo?-3.:0.,tubo?8.:aire?6.:5.)));
 if(tubo)delta.y=max(0.,abs(delta.y)-.69);
 float d=length(delta),r=tubo?.047:aire?.12:.135;
 float pen=.014+rough*rough*t*.59;
 return uOpal*uPotencia*(1.-smoothstep(max(0.,r-pen),r+pen,d))*r/(r+pen)*13.;
}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+1.),f.x),f.y),f.z);}
float fb2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 amb(vec3 n){vec3 q=n*n;return q.x*(n.x>0.?uAC[0]:uAC[1])+q.y*(n.y>0.?uAC[2]:uAC[3])+q.z*(n.z>0.?uAC[4]:uAC[5]);}
vec2 eq(vec3 d){return vec2(.5+atan(d.x,d.y)/(2.*PI),.5+asin(clamp(d.z,-1.,1.))/PI);}
vec3 envS(vec3 P,vec3 R,float r){if(uCaja>.5){vec3 a=(uBox1-P)/R,b=(uBox0-P)/R,f=max(a,b);float t=min(min(f.x,f.y),f.z);R=normalize(P+R*max(t,0.)-uEnvP);}
 float a=r*r;return textureLod(uEnv,eq(R),max(0.,log2(max(1.,a*uEnvW*.42)))).rgb;}
float fres(float nv,float f0,float r){return f0+(max(1.-r,f0)-f0)*pow(clamp(1.-nv,0.,1.),5.);}
// Alcance y reflejo de los dos tubos detrás de la marquesina.
vec3 tubos(vec3 P,vec3 R,float r){
 if(P.y<14.||uSede.z>.5||R.z<=.01||P.z>.68)return vec3(0.);
 float t=(.682-P.z)/R.z;
 vec2 q=P.xy+t*R.xy;
 float x=q.x-1.8*floor(P.x/1.8+.5);
 float dy=abs(abs(q.y-17.7275)-.0375);
 float a=.022+r*r*t*1.6;
 float d=length(vec2(max(0.,abs(x)-.558),dy));
 return mix(vec3(1.,.77,.48),vec3(.68,.92,1.),uSede.y)*uPotencia
        *(1.-smoothstep(a*.2,a*1.74,d))*.22/a;
}
// destello de la luz puntual cercana (mesa de palos o lámpara de la mano)
float ggx(vec3 n,vec3 v,vec3 l,float r){vec3 h=normalize(v+l);float a=r*r,nh=max(dot(n,h),0.),d=nh*nh*(a*a-1.)+1.;return a*a/(PI*d*d)*.25;}
vec4 sale(vec3 c,vec3 P){return vec4(c,length(P-uOjo));}
`;
const VP=/*glsl*/`varying vec3 vP,vN,vL;`;
export const G={uSede:{value:new T.Vector3(1,0,0)},uOpal:{value:new T.Vector3(1,.61,.32)},uPotencia:{value:1},uT:{value:0},uRef:{value:0},uPlano:{value:0},uExpo:{value:1},uCorte:{value:-9},uOjo:{value:new T.Vector3},uEnv:{value:null},uEnvP:{value:new T.Vector3(0,-1.4,1.2)},uBox0:{value:new T.Vector3(-6.85,-9,0)},uBox1:{value:new T.Vector3(6.85,17.42,3.05)},uEnvW:{value:1024},uCaja:{value:1},uLuzP:{value:new T.Vector3(0,17.75,.74)},uLuzC:{value:new T.Vector3(1,.9,.75)}};
export function mat(v,f,u={},o={}){const m=new T.ShaderMaterial({vertexShader:v,fragmentShader:(o.pre||'')+COMUN+f,uniforms:{...G,uAC:{value:Array.from({length:6},()=>new T.Vector3(.2,.2,.2))},...u},...(o.m||{})});return m}
const vBase=(x='')=>/*glsl*/`${VP}varying vec2 vUv;varying float vC;attribute vec4 nc;attribute vec2 lm;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vL=position;vN=normalize(nc.xyz);vUv=lm;vC=nc.w*127.;gl_Position=projectionMatrix*viewMatrix*w;}`;
// --- sala horneada
export const mSala=(tex,R)=>mat(vBase(),/*glsl*/`${VP}varying vec2 vUv;varying float vC;uniform sampler2D uTex;uniform float uR,uDim;
void main(){if(uRef>.5&&vP.z<uPlano+.0006)discard;int c=int(vC+.5);vec3 V=normalize(uOjo-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec3 q=texture2D(uTex,vUv).rgb;vec3 b=q*q*q*uR;
 if(c==20){gl_FragColor=sale(vec3(.86,1.,.93)*9.,vP);return;}if(c==21){gl_FragColor=sale(vec3(1.,.93,.78)*1.9,vP);return;}
 float r=.7,f0=.03,k=1.;vec3 mt=vec3(0);
 if(c==1){r=.34;}else if(c==2){r=.27;mt=vec3(.62,.38,.14);}else if(c==3){r=.10;mt=vec3(.75);}else if(c==4){r=.13;f0=.05;}else if(c==5){r=.16;}else if(c==6){r=.20;f0=.05;}else if(c==7){r=.13;f0=.05;}else if(c==8){r=.16;f0=.04;}else if(c==9){r=.22;f0=.09;}else if(c==10){r=.9;f0=.01;}else if(c==12){r=.5;f0=.02;}else if(c==13){r=.6;f0=.02;}else if(c==14){r=.24;}else if(c==15){r=.25;b+=q*q*.0;}
 if(c>=4&&c<=7){vec2 t=abs(n.x)>.7?vP.yz:abs(n.y)>.7?vP.xz:vP.yz;vec2 g=c==4?vec2(.075,.2):c==5?vec2(.05):vec2(.2,.1);vec2 id=floor(t/g);vec3 j=vec3(h21(id),h21(id+7.7),h21(id+3.1))-.5;n=normalize(n+j*(c==4?.007:.005)+(vec3(n3(vP*9.),n3(vP*9.+4.),n3(vP*9.+8.))-.5)*.012);}
 else if(c==9){n=normalize(n+vec3(n2(vP.xy*vec2(90.,.9))-.5,0,0)*.10);r+=.12*n2(vP.xy*vec2(26.,.5));}
 float nv=max(dot(n,V),0.02);vec3 R=reflect(-V,n);vec3 e=envS(vP,R,r)*uDim;float oc=(c==10||c==13||c==16||c==12)?clamp(dot(b,vec3(2.))+.2,0.,1.):.9;
 float Fk=fres(nv,f0,r)*(c==8?.5:c==9?.75:1.);vec3 col=b*(1.-Fk)+e*oc*(mt.x>0.?mt*(.75+.25*n3(vP*6.)):vec3(Fk));
 if(c==13||c==8||c==9){
   float dist=length(vP.yz-vec2(17.35,.655));
   float mainLane=1.-smoothstep(.85,1.2,abs(vP.x));
   col+=mix(vec3(.011,.079,.088),vec3(.14,.056,.009),mainLane)*uPotencia/(1.+dist*dist*11.);
   if(c==13)col+=vec3(.009,.044,.051)*max(0.,n.z+.6)*(1.-smoothstep(17.5,20.,vP.y))*uPotencia;
 }
 if(c==4||c==5||c==6||c==7){
   vec2 uv=abs(n.x)>.7?vP.yz:vP.xz;
   vec2 size=c==4?vec2(.075,.2):c==5?vec2(.05):vec2(.2,.1);
   vec2 t=uv/size;
   vec2 seam=abs(fract(t+.5)-.5);
   vec2 cut=(1.-smoothstep(vec2(.006),.021+fwidth(t),seam))*(1.-smoothstep(vec2(.16),vec2(.48),fwidth(t)));
   col*=1.-.39*max(cut.x,cut.y);
 }
 if(uSede.x>.5){
   float halo=exp(-abs(vP.z-1.86)*4.)*smoothstep(6.2,6.8,abs(vP.x));
   col+=vec3(.013,.11,.125)*halo*uPotencia;
   col*=mix(.74,.51,smoothstep(2.5,3.1,vP.z));
 }
 gl_FragColor=sale(col,vP);}`,{uTex:{value:tex},uR:{value:R},uDim:{value:1}},{m:{side:T.DoubleSide}});
// --- piso: madera, aceite, reflejo plano
export const mPiso=(o)=>mat(/*glsl*/`${VP}varying vec4 vS;uniform mat4 uVPref;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;vS=gl_Position;}`,/*glsl*/`${VP}varying vec4 vS;
uniform sampler2D uPista,uCarrera,uLuz,uRefl,uAceite;uniform vec4 uZona;uniform float uR,uN,uVerAceite,uAlto,uFocal,uDim,uSal,uGuia,uGX,uGA,uFlecha;uniform vec3 uPal[20];uniform vec4 uBola;uniform vec4 uPies[4];
const float LW=1.0541;
float oc(vec3 P,vec3 C,float r){vec3 d=C-P;float l=max(.00001,dot(d,d));return clamp(1.-max(d.z,0.)/sqrt(l)*r*r/l*1.15,0.,1.);}
float so(vec3 P,vec3 C,float r,vec3 L){vec3 d=normalize(L-P),c=C-P;float t=dot(c,d);if(t<0.)return 1.;float k=length(c-d*t);return mix(.42,1.,smoothstep(r*.35,r*1.5+t*.22,k));}
void main(){vec3 P=vP,V=normalize(uOjo-P);float dist=length(uOjo-P);float carril=P.y>0.?floor(P.x/1.8+.5):99.;float x=P.x-carril*1.8;bool pista=P.y>0.&&abs(x)<=LW*.5&&carril<50.;
 
 vec3 al;float r,ac=0.;
 if(pista){float s=h11(carril+3.7);vec2 uv=vec2(x/LW+.5,P.y/19.25);if(mod(carril,2.)>.5)uv.x=1.-uv.x;uv.y=fract(uv.y+(carril==0.?0.:s));al=texture2D(uPista,uv).rgb;
  float d=abs(x)/(LW*.5);ac=carril==0.?texture2D(uAceite,vec2(x/LW+.5,P.y/18.288)).r:(1.-clamp((d-.52)/.34,0.,1.)*.88)*clamp((12.2-P.y)/2.7,0.,1.);
  float rz=n2(vec2(x*170.,P.y*1.1))*.6+n2(vec2(x*31.,P.y*.35))*.4;r=mix(.205,.105,ac)+(rz-.45)*.035;
  // Vetas en el barniz y canales arrastrados por la bola en el mapa de aceite.
  float hair=n2(vec2(x*412.,P.y*3.4));
  float wear=(1.-smoothstep(.012,.085,fwidth(x)))*smoothstep(.61,.89,hair);
  float pooled=ac*(.6+.4*rz);
  al*=1.+(rz-.5)*.27-wear*.22+pooled*.065;
  r=clamp(r+wear*.12*(1.-pooled)-pooled*.014,.025,.38);
  // El acabado cambia entre listones. Juntas transversales escalonadas y
  // rayas finas bajo el aceite, con distinta huella en cada pista.
  float tab=(x/LW+.5)*39.+.5;
  float seed=h11(floor(tab-.5)+79.*carril);
  float run=P.y+2.7*seed;
  float split=abs(fract(run/(2.18+.86*seed))-.5);
  float joint=(1.-smoothstep(.0006,.0016+fwidth(split),split))*(1.-smoothstep(.005,.022,fwidth(split)));
  float plank=(1.-smoothstep(.013,.041+fwidth(tab),abs(fract(tab)-.5)))*(1.-smoothstep(.2,1.,fwidth(tab)));
  float nick=n2(vec2(x*118.+19.*carril+.52*P.y,P.y*1.87));
  float cut=wear*smoothstep(.34,.71,nick);
  al*=1.+.075*(seed-.5)-.25*joint-.17*plank+.12*cut;
  r=clamp(r+(.076*plank+.082*cut+.11*joint)*(1.-.64*ac),.035,.44);
  // marcas embutidas
  float b=LW/39.;for(int i=-3;i<=3;i++){float fi=float(i),X=fi*5.*b,Y=4.86-abs(fi)*.18;float t=(Y-P.y)/.15;if(t>0.&&t<1.&&abs(x-X)<.016*t){float on=(uFlecha==fi&&carril==0.)?1.:0.;al=mix(vec3(.045,.018,.008),vec3(1.,.42,.05),on);if(on>.5){gl_FragColor=sale(vec3(4.,1.25,.10),P);return;}}}
  float bi=min(floor((LW*.5-abs(x))/b)+1.,20.);if((bi==3.||bi==5.||bi==8.||bi==11.||bi==14.)){vec2 q=vec2(LW*.5-abs(x)-(bi-.5)*b,P.y-2.1);if(dot(q,q)<.00009)al=vec3(.05,.018,.008);}
  if(P.y<.012)al=vec3(.012);
 }else{al=texture2D(uCarrera,vec2(P.x/(LW*4.)+.5,(P.y+4.9)/4.9)).rgb;r=.15+(n2(vec2(P.x*40.,P.y*1.5))-.4)*.07;if(P.y<-4.9){al=vec3(.24,.21,.18)*(.6+.8*step(.55,n2(P.xy*90.)));r=.3;}if(P.y>-.012)al=vec3(.012);}
 al=al*al*(al*.305+.695); // sRGB aprox. a lineal
 vec2 lu=(P.xy-uZona.xz)/(uZona.yw-uZona.xz);vec3 q=texture2D(uLuz,lu).rgb;vec3 irr=q*q*q*uR;
 float o=1.;if(pista&&P.y>17.2){vec3 L=vec3(carril*1.8,17.72,.86);vec3 Q=vec3(x,P.yz);vec3 l0=vec3(0.,17.72,.86);for(int i=0;i<10;i++){vec3 A,B;if(carril==0.){A=uPal[i*2];B=uPal[i*2+1];}else{float fi=float(i);float f=fi<.5?0.:fi<2.5?1.:fi<5.5?2.:3.;float k=fi-f*(f+1.)*.5;A=vec3((k-f*.5)*.3048,18.288+f*.26396,.115);B=A+vec3(0,0,.215);}if(A.z<-.5)continue;o*=oc(Q,A,.058)*oc(Q,B,.034);o*=so(Q,A,.055,l0)*mix(1.,so(Q,B,.03,l0),.7);}}
 // La base sigue al eje real, también al levantar el pino fuera de su marca.
 if(pista&&P.y>17.15&&carril==0.){
   for(int i=0;i<10;i++){
     vec3 a=uPal[2*i],b=uPal[2*i+1];
     if(a.z<-.5)continue;
     vec3 base=a+(a-b)*.48;
     float k=1.-smoothstep(.008,.085,base.z);
     o*=1.-.84*k*(1.-smoothstep(.019,.062,length(P.xy-base.xy)));
   }
 }
 if(uBola.w>0.){
   o*=oc(P,uBola.xyz,uBola.w)*mix(1.,so(P,uBola.xyz,uBola.w,vec3(uBola.x*.6,uBola.y+.4,2.4)),.55);
   vec3 d=(uBola.xyz-P)/uBola.w;
   o*=1.-.46*exp(-.44*dot(d.xy,d.xy)-max(0.,d.z-1.)*2.);
 }
 for(int i=0;i<4;i++)if(uPies[i].w>0.)o*=oc(P,uPies[i].xyz,uPies[i].w);
 vec3 n=normalize(vec3((n2(P.xy*vec2(5.,.8))-.5)*.006+(n2(vec2(x*38.,P.y*.6))-.5)*.004,(n2(P.xy*vec2(3.,.9)+9.)-.5)*.004,1.));
 float nv=max(dot(n,V),.01),F=fres(nv,.044,r*.52)*.86;
 // El aceite rellena las microestrías. La capa de uretano queda sobre la madera.
 float coat=clamp(r*.56,.046,.25);
 al*=.75;
 irr/=1.+.58*max(irr.r-.44,0.);
 vec2 sp=vS.xy/vS.w*.5+.5;sp.x+=n.x*.16*min(1.,3./dist);sp.y+=n.y*.5;
 // La distancia viaja en alfa. Conservar la huella al ras y estirar
 // las luminarias a lo largo de la pendiente proyectada, sin ruido temporal.
 float hd=textureLod(uRefl,sp,1.).a;
 float sep=clamp(1.-dist/max(hd,.01),0.,1.);
 float rad=coat*coat*sep*uFocal*(1.+1.15*smoothstep(.15,.64,sep))+.42;
 float an=min(1./max(nv,.075),6.);
 float lod=log2(max(rad*.87,1.));
 vec3 rf=vec3(0);float ws=0.;
 for(int i=-3;i<=3;i++){
   float t=float(i)/3.,w=exp(-t*t*2.);
   vec2 s=sp+vec2(0,t*rad*an*.76/uAlto);
   rf+=textureLod(uRefl,clamp(s,.001,.999),lod).rgb*w;ws+=w;
 }
 rf/=ws;
 // Comprimir las fuentes intensas sin borrar el contacto de bola y palos.
 float brillo=max(max(rf.r,rf.g),rf.b);
 rf/=1.+.55*max(0.,brillo-.65);
 vec3 col=al*irr*o*(1.-F)+rf*F*mix(1.,o,.59);
 if(pista&&carril==0.&&uVerAceite>0.&&P.y<18.){vec3 a=mix(vec3(.9,.30,.05),vec3(.02,.42,.60),smoothstep(.05,.6,ac));col=mix(col,a*.55,uVerAceite*(.12+.34*ac)*smoothstep(18.,13.,P.y));}
 if(uGuia>0.&&carril==0.&&P.y>.15&&P.y<4.6){float X=uGX+tan(uGA)*P.y;float s=abs(x-X);float d=smoothstep(.009,.004,s)*step(.5,fract(P.y*2.2));col+=vec3(2.2,.72,.06)*d*uGuia;}
 gl_FragColor=sale(col,P);}`,o);
// --- mural y lona
export const mMural=(o)=>mat(/*glsl*/`${VP}varying vec2 vUv;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`,/*glsl*/`${VP}varying vec2 vUv;uniform sampler2D uTex,uLuz;uniform float uR,uEm,uDim;void main(){vec3 a=texture2D(uTex,vUv).rgb;a=a*a*(a*.305+.695);vec3 q=texture2D(uLuz,vUv).rgb;vec3 V=normalize(uOjo-vP),n=normalize(vN);float F=fres(max(dot(n,V),0.),.04,.35);vec3 c=a*(q*q*q*uR+uEm)*uDim+envS(vP,reflect(-V,n),.38)*F*.7;
 float x=abs(fract(vP.x/1.8+.5)-.5);
 float slit=smoothstep(.491,.498,x);
 float spill=exp(-abs(vP.z-.85)*8.);
 float scallop=.5+.5*cos(vP.x*3.49066);
 vec3 shine=vec3(.26,.12,.031)*spill;
 float wash=.25+.36*scallop+.17*max(0.,vP.z-1.);
 if(uSede.z>.5){
   // Urdimbre y dobladillo opacos, con transmisión cálida entre los pliegues.
   vec2 b=min(vUv,1.-vUv);
   float borde=min(b.x,b.y);
   float hem=1.-smoothstep(.013,.017,borde);
   vec3 sol=normalize(vec3(-.78,.45,.25));
   float trama=n2(vUv*570.);
   float solapas=pow(clamp(dot(-n,sol),0.,1.),2.);
   float luz=.73+.44*dot(n,normalize(vec3(.85,-.5,.12)));
   c=c*(luz+.13*(trama-.5))*(1.-.56*hem);
   c+=vec3(1.,.43,.16)*a*(.15+1.6*solapas)*(1.-hem)*uDim;
   float aro=length(vec2(b.x-.017,(fract(vUv.y*4.+.5)-.5)*.25));
   c=mix(c,vec3(.15,.068,.018),1.-smoothstep(.009,.013,aro));
 }else c=c*wash*(1.-.64*slit)+shine*uDim;
 gl_FragColor=sale(c*(uRef>.5?.62:1.),vP);}`,o,{m:{side:T.DoubleSide}});
// --- globos
export const mGlobo=()=>mat(/*glsl*/`${VP}varying float vI;attribute float ib;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(normal);vI=ib;gl_Position=projectionMatrix*viewMatrix*w;}`,/*glsl*/`${VP}varying float vI;uniform float uDim;void main(){if(uRef>.5&&vP.z<.0)discard;float k=max(dot(normalize(vN),normalize(uOjo-vP)),0.);vec3 n=normalize(vN);
 float a=atan(n.x,n.y);
 float flute=cos(a*24.)*(1.-smoothstep(.065,.2,fwidth(a)));
 float shade=1.-.58*smoothstep(.66,1.,n.z)-.22*smoothstep(.75,1.,-n.z);
 float hot=pow(k,3.);
 vec3 glass=mix(uOpal*vec3(.93,.71,.48),uOpal,hot);
 float f=(.145+.56*hot+.03*flute)*shade;
 gl_FragColor=sale(glass*vI*uDim*f+envS(vP,reflect(normalize(vP-uOjo),n),.24)*.07,vP);}`,{uDim:{value:1}});
// --- palos
export const mPalo=(chico,inst)=>mat(/*glsl*/`${VP}varying float vS;void main(){mat4 M=modelMatrix${inst?'*instanceMatrix':''};vec4 w=M*vec4(position,1.);vP=w.xyz;vL=position;vN=normalize(mat3(M)*normal);vS=fract(M[3][0]*7.31+M[3][1]*3.17);gl_Position=projectionMatrix*viewMatrix*w;}`,/*glsl*/`${VP}varying float vS;uniform float uSem,uK;uniform vec3 uVecinos[20];uniform vec4 uEsfera;void main(){if((uRef>.5&&vP.z<-.002)||(uCorte>0.&&vP.z>uCorte))discard;vec3 V=normalize(uOjo-vP),n=normalize(vN);float z=vL.z/uK;float an=atan(vL.y,vL.x);float sd=${inst?'floor(vS*97.)':'uSem'};
 vec3 c=vec3(.80,.775,.70);float fw=max(.00025,fwidth(z));
 float st=1.-smoothstep(.003,.004+.62*fw,abs(abs(z-.269)-.0065));
 st*=min(1.,.012/fw);
 float ra=n3(vec3(an*2.2,z*150.,sd*3.)),pz=smoothstep(.07,.10,z)*(1.-smoothstep(.14,.175,z));float sc=pz*smoothstep(.60,.78,ra)*n3(vec3(an*7.,z*30.,sd));c=mix(c,vec3(.25,.23,.22),sc*.65);c=mix(c,vec3(.62,.55,.43),.25*n3(vL*vec3(40.,40.,22.)+sd));c=mix(c,vec3(.62,.022,.016),st);c=mix(c,vec3(.09,.08,.07),step(z,.011));
 // La laca se marca a la altura del eje de la bola. Los arañazos
 // siguen el palo durante el vuelco y también en el reflejo de la pista.
 float desgaste=0.;
 ${inst?'':`
 float cerca=1.-smoothstep(.0016,.0059,length(fwidth(vL)));
 vec2 arco=vec2(vL.x+.48*vL.y,z+.19*vL.x-.06*vL.y);
 float estria=n2(arco*vec2(61.,545.)+sd*8.2);
 float huella=n2(vL.xy*49.+vec2(.8,23.)*z+sd);
 float marca=smoothstep(.49,.79,huella)*smoothstep(.54,.82,estria);
 desgaste=cerca*marca*(.21+.79*pz);
 c*=1.-desgaste*vec3(.56,.52,.47);
 c*=1.-.09*cerca*smoothstep(.85,1.,estria);
 c+=vec3(.16,.073,.04)*st*desgaste;
 `}
 float r=.136+.32*sc+.33*desgaste;vec3 A=mix(amb(n),amb(normalize(n+V*.6)),.35);float ao=smoothstep(-.02,.16,vP.z)*.45+.55;
 vec3 L=uLuzP+vec3(floor(vP.x/1.8+.5)*1.8,0.,0.)-vP;float ld=length(L);L/=ld;float nl=max(dot(n,L),0.);
 float nv=clamp(dot(n,V),.02,1.),F=fres(nv,.05,r);vec3 R=reflect(-V,n);vec3 e=envS(vP,R,r);e+=uLuzC*ggx(n,V,L,.24)*nl*1.4;
 // rebote de la madera
 vec3 mad=vec3(.34,.21,.10)*uAC[4]*1.4;e=mix(e,mad,1.-smoothstep(-.25,.0,R.z));
 // El cuello recibe menos luz lateral que la panza. Conservar las
 // dos bandas bajo los tubos blancos y separar los palos de las filas de atrás.
 float shoulder=1.-.17*exp(-abs(z-.236)*34.);
 float rowLight=1.-.23*smoothstep(18.24,19.08,vP.y);
 float contact=.49+.51*smoothstep(-.006,.059,vP.z);
 // Laca blanca. Franja larga de la boca y relleno frío de la cara opuesta.
 vec2 tube=vec2(17.42,.618)-vP.yz;
 float line=pow(max(0.,dot(normalize(tube),R.yz)),72.);
 e+=tubos(vP,R,r)*1.34;
 // Reflejo de las lámparas del salón, desenfocado según la rugosidad.
 // Respetar la boca del foso para que no atraviese el techo.
 float delante=smoothstep(.0,.44,-R.y-.84*max(R.z,.0));
 e+=luces(vP,R,r)*delante*.81;
 // Luz devuelta por la pintura de las defensas y la boca al fondo del foso.
 vec3 lado=mix(vec3(.06,.157,.19),vec3(.076,.153,.216),uSede.y);
 A+=(1.-uSede.z)*uPotencia*(lado*abs(n.x)*.82+vec3(.135,.105,.067)*max(0.,n.y));
 vec3 edge=mix(vec3(.29,.63,.83),vec3(1.,.44,.14),uSede.z);
 float rim=pow(1.-nv,2.45)*smoothstep(-.38,.55,n.z+.46*abs(n.x));
 float v=1./(1.+.62*ld*ld);
 vec3 wrap=vec3(.092,.048,.021)*max(0.,dot(-n,L))*v;
 A*=vec3(.87,.92,.98)/(1.+.32*max(0.,max(A.r,A.g)-.65));
 vec3 light=c*(A*(.51+.49*nl)*shoulder*rowLight+uPotencia*(wrap+mad*.082*max(-n.z,0.)))*(1.-F)
     +e*F*(.36+.55*ao)+uPotencia*(edge*rim*.118+uLuzC*v*line*(1.-sc)*.39*(1.-uSede.z));
 // Dos defensas laterales proyectan una línea sobre la laca.
 float signoX=sign(R.x);
 float localX=vP.x-1.8*floor(vP.x/1.8+.5);
 float t=(.748-signoX*localX)/max(.001,abs(R.x));
 float d=abs(vP.z+R.z*t-.58);
 float luzLateral=exp(-d/(.006+.94*r*r*t)-1.6*abs(vP.y+R.y*t-18.18));
 light+=uPotencia*(1.-uSede.z)*uLuzC*luzLateral*(.23+.89*F)*(1.-sc)*(1.-desgaste);
 ${inst?'':`
 // Oclusión local entre pinos y resina. Los centros se actualizan antes
 // del espejo y de la toma principal, incluso al recorrer una repetición.
 float sombra=0.;
 for(int i=0;i<10;i++){
   if(abs(float(i)*3.7+1.-uSem)<.1)continue;
   vec3 a=uVecinos[2*i],b=uVecinos[2*i+1];
   if(a.z<-.5)continue;
   vec3 eje=b-a;
   float h=clamp(dot(vP-a,eje)/max(.0001,dot(eje,eje)),0.,1.);
   vec3 D=a+h*eje-vP;
   float separacion=length(D);
   float radio=mix(.059,.029,smoothstep(.15,.72,h));
   sombra+=max(dot(D,n),0.)/max(.002,separacion)*exp(-23.*max(.0,separacion-radio));
 }
 if(uEsfera.w>0.){
   vec3 D=uEsfera.xyz-vP;
   sombra+=1.65*max(dot(n,normalize(D)),0.)*exp(-21.*abs(length(D)-uEsfera.w));
 }
 light*=1.-min(.63,sombra*.49);
 `}
 float peak=max(light.r,max(light.g,light.b));
 light/=1.+.34*max(0.,peak-1.4);
 gl_FragColor=sale(light*ao*contact,vP);}`,{uSem:{value:0},uK:{value:chico?.63:1}});
// --- bola con estela de giro
export const mBola=(tex)=>mat(/*glsl*/`${VP}varying float vH;varying vec3 vLocalEye;uniform vec3 uOjo;attribute vec4 pi;attribute vec4 nb;uniform float uEsc;void main(){vec4 w=modelMatrix*vec4(pi.xyz*uEsc,1.);vP=w.xyz;vL=pi.xyz;vN=normalize(mat3(modelMatrix)*nb.xyz);vH=pi.w;vLocalEye=refract(normalize(vP-uOjo),vN,1./1.53)*mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*w;}`,/*glsl*/`${VP}varying float vH;varying vec3 vLocalEye;uniform vec3 uDedos[12];uniform sampler2D uTex;uniform vec3 uGiro;uniform float uMate,uMano,uDim,uLisa;
vec3 tx(vec3 d){vec2 u=vec2(fract(atan(d.y,d.x)/(2.*PI)+1.),asin(clamp(d.z,-1.,1.))/PI+.5);vec3 a=textureLod(uTex,u,.6).rgb;return a*a*(a*.305+.695);}
void main(){if(uRef>.5&&vP.z<.0)discard;vec3 V=normalize(uOjo-vP),n=normalize(vN),d=normalize(vL);float g=length(uGiro);vec3 c=vec3(0);
 if(g>.02){vec3 k=uGiro/g;float j=h21(gl_FragCoord.xy);for(int i=0;i<9;i++){float a=g*((float(i)+j)/9.-.5);c+=tx(d*cos(a)+cross(k,d)*sin(a)+k*dot(k,d)*(1.-cos(a)));}c/=9.;}else c=tx(d);
 // Inclusiones de nácar en el poliéster, fijas al giro local.
 float flake=n2(d.xy*248.+d.z*57.);
 float sparkle=smoothstep(.74,.97,flake)*(1.-smoothstep(.004,.021,length(fwidth(d))))*(1.-uMate);
 float broad=pow(1.-clamp(dot(n,V),0.,1.),2.);
 c+=sparkle*vec3(.26,.19,.11)*(.25+broad)+broad*c.bgr*.16*(1.-uMate);
 // Hairline scuffs break up the clear coat in object space, fading
 // under shutter integration and when the path narrows below a pixel.
 float tracks=dot(d,vec3(.73,-.38,.94))+.027*n3(d*6.1);
 float lines=tracks*28.;
 float scratch=(1.-smoothstep(.0,.057+fwidth(lines)*.62,abs(fract(lines)-.5)))*
   smoothstep(.45,.82,n3(d*18.))*(1.-smoothstep(.08,.43,fwidth(lines)))*(1.-smoothstep(.015,.1,g));
 c+=vec3(.036,.032,.03)*scratch;
 float r=mix(.082,.34,uMate)+.032*(flake-.43)+scratch*.18;float ho=vH*(1.-uLisa);if(ho>.5){c=vec3(.012);r=.6;}
 // La veta y la segunda capa de pigmento giran bajo una costra transparente.
 // Refractar en espacio de objeto mantiene la profundidad al cambiar de mano.
 if(ho<.5&&uMate<.9&&g<.15){
   vec3 inner=normalize(d+vLocalEye*.075);
   vec3 ink=tx(inner);
   c=mix(c,ink,(1.-uMate)*.34*(1.-smoothstep(.02,.15,g)));
 }
 vec3 A=amb(n);float nv=max(dot(n,V),.02),F=fres(nv,mix(.055,.035,uMate),r);vec3 R=reflect(-V,n);vec3 e=envS(vP,R,r)*uDim;
 float ap=1.-smoothstep(.0,.35,vP.z);vec3 mad=vec3(.43,.22,.075)*min(uAC[4],vec3(.75));e=mix(e,mad,(1.-smoothstep(-.3,.05,R.z))*(uMano>.5?.68:1.));
 vec3 L=uLuzP-vP;float ld=length(L);L/=ld;float nl=max(dot(n,L),0.);vec3 lc=uLuzC/(1.+ld*ld*(uMano>.5?1.6:.8));
 float contacto=1.;
 if(uMano>.0){
   float m=1.;
   for(int i=0;i<12;i++){
     vec3 D=vP-uDedos[i];
     m=min(m,dot(D,D));
   }
   contacto=1.-uMano*(.62*exp(-1800.*m)+.33*exp(-438.*m));
 }
 float piso=1.-.76*ap*(1.-smoothstep(-.95,-.1,n.z));
 A/=1.+1.25*max(0.,max(A.r,A.g)-.28);
 vec3 body=pow(max(c,vec3(.001)),vec3(1.13))*(A*1.11+lc*nl*.63+mad*.18*max(0.,-n.z));
 e+=(luces(vP,R,r)+tubos(vP,R,r))*(1.-uMate);
 float brillo=ggx(n,V,L,.14+r*.46)*nl;
 vec3 coat=e*F+lc*(brillo/(1.+brillo*.052))*.29*(ho>.5?.1:1.);
 gl_FragColor=sale((body*(1.-F)+coat)*contacto*piso,vP);}`,{uDedos:{value:Array.from({length:12},()=>new T.Vector3(0,0,-9))},uTex:{value:tex},uGiro:{value:new T.Vector3},uMate:{value:0},uMano:{value:0},uEsc:{value:1},uDim:{value:1},uLisa:{value:0}});
// --- piel y ropa con esqueleto
const vSkin=(pelo)=>/*glsl*/`${VP}varying vec4 vA;attribute vec4 aux;attribute vec4 nq;uniform float uCapa;
#include <skinning_pars_vertex>
void main(){vec3 transformed=position,objectNormal=normalize(nq.xyz);
#include <skinbase_vertex>
vec4 sv=bindMatrix*vec4(transformed,1.);vec4 sk=boneMatX*sv*skinWeight.x+boneMatY*sv*skinWeight.y+boneMatZ*sv*skinWeight.z+boneMatW*sv*skinWeight.w;sk/=sk.w;mat4 sm=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;vec3 N=normalize((sm*vec4(objectNormal,0.)).xyz);
// Arrugas en reposo y pliegues de compresión dependientes de la pose.
if(abs(aux.x*255.-1.)<.45){
  float tension=clamp(1.-dot(objectNormal,N),0.,1.);
  vec3 celda=position*17.,i=floor(celda),f=fract(celda);
  f=f*f*(3.-2.*f);
  vec4 sem=dot(i,vec3(1.,19.,63.))+vec4(0.,1.,19.,20.);
  vec4 ruido=mix(fract(sin(sem)*318.4),fract(sin(sem+63.)*318.4),f.z);
  vec2 par=mix(ruido.xy,ruido.zw,f.y);
  float onda=sin(dot(position,vec3(28.,-34.,86.))+mix(par.x,par.y,f.x)*4.5);
  float trama=sin(dot(position,vec3(70.,130.,-14.))+onda*1.8);
  sk.xyz+=N*((.0028+.0015*tension)*onda+.0016*trama);
}
${pelo?'sk.xyz+=(N*.8+vec3(0,-.25,-.35)*uCapa)*uCapa*uLargo;':''}
vec4 w=modelMatrix*vec4(sk.xyz,1.);vP=w.xyz;vL=position;vN=normalize(mat3(modelMatrix)*N);vA=vec4(aux.x*255.,aux.yzw);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const mBrazo=()=>mat('attribute float flexAxis;varying float crease;\n'+vSkin(false).replace('vL=position;','vL=position;crease=flexAxis;'),/*glsl*/`${VP}varying vec4 vA;varying float crease;uniform vec4 uAgarre;uniform vec3 uPiel,uManga,uRaya1,uRaya2;
void main(){if(uRef>.5&&vP.z<.0)discard;int m=int(vA.x+.5);vec3 V=normalize(uOjo-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec3 L=uLuzP-vP;float ld=length(L);L/=ld;vec3 lc=uLuzC/(1.+ld*ld*1.6);
 if(m==0){float p=n3(vL*420.),q=n3(vL*1300.),b=n3(vL*26.);vec3 c=uPiel*(.86+.24*b);c=mix(c,vec3(uPiel.r*1.02,uPiel.g*.60,uPiel.b*.55),clamp(vA.z*.55+smoothstep(.55,.8,n3(vL*70.))*.10,0.,1.));c=mix(c,uPiel*vec3(1.12,1.0,1.02)+.02,vA.y*.55);
  vec3 g=vec3(n3(vL*520.+3.)-.5,n3(vL*520.+9.)-.5,q-.5);vec3 nn=normalize(n+g*.10*(1.-vA.y));
  float pliegue=vA.w*(1.-vA.y), linea=smoothstep(.36,.62,pliegue);
  float distPliegue=crease+.0018*(p-.5)+.002*(b-.5);
  float arruga=cos(2200.*distPliegue)*linea*exp(-abs(distPliegue)*219.);
  float surco=pow(max(0.,arruga),3.);
  vec3 tn=normalize(cross(nn,vec3(.31,.12,1.))+vec3(.0001));
  nn=normalize(nn+tn*arruga*.112+cross(nn,tn)*(p-.5)*.047);
  c*=mix(vec3(1.),vec3(1.08,.78,.705),min(1.,pliegue*1.5))*(1.-.27*surco);
  c*=1.+.062*(q-.5);
  float nl=dot(nn,L);vec3 sss=vec3(smoothstep(-.45,1.,nl),smoothstep(-.22,1.,nl),smoothstep(-.12,1.,nl));vec3 A=amb(normalize(n+V*.15))*vec3(1.04,.98,.95);float r=mix(.44,.22,vA.y)+.10*(p-.5);
  float nv=max(dot(nn,V),.02),F=fres(nv,.032,r);
  float borde=pow(1.-nv,2.2),thin=clamp(vA.z+.36,0.,1.);
  vec3 back=normalize(vec3(.25,1.,.62));
  float luzTrasera=max(dot(n,back),0.);
  vec3 scatter=vec3(1.,.28,.125)*thin*luzTrasera*(.14+borde*.46);
  vec3 col=c*(A*.81+lc*sss*.90+scatter)*(1.-F)+envS(vP,reflect(-V,nn),r)*F*.52+lc*ggx(nn,V,L,r)*max(nl,0.)*.05;
  float gap=length(vP-uAgarre.xyz)-uAgarre.w;
  float occlusion=(1.-smoothstep(-.002,.032,gap))*step(.01,uAgarre.w);
  float faceBall=max(0.,dot(nn,normalize(uAgarre.xyz-vP)));
  col*=1.-(.57+.19*faceBall)*occlusion;
  col+=c*occlusion*vec3(.082,.029,.014);
  col+=vec3(.018,.007,.003)*pow(1.-nv,2.)*max(0.,1.-occlusion);
  col+=uOpal*borde*luzTrasera*.10;
  gl_FragColor=sale(col,vP);return;}
 vec3 c=m==1?uManga:m==3?uRaya1:m==4?uRaya2:uManga*.8;float r=m==1?.36:.95;
 if(m==1){float w=n3(vL*vec3(22.,22.,9.));n=normalize(n+(vec3(n3(vL*17.+1.),n3(vL*17.+5.),n3(vL*17.+8.))-.5)*.22);c*=.8+.35*w;}else{float t=n3(vL*vec3(900.));c*=.72+.45*t;}
 float nl=max(dot(n,L),0.),nv=max(dot(n,V),.02);float F=m==1?fres(nv,.06,r):.0;vec3 sh=m==1?vec3(0):c*pow(1.-nv,3.)*.6;vec3 col=c*(amb(n)+lc*nl)+sh*amb(n)+envS(vP,reflect(-V,n),r)*F*1.5+(m==1?lc*ggx(n,V,L,.42)*nl*c*2.2:vec3(0));gl_FragColor=sale(col,vP);}`,{uPiel:{value:new T.Vector3(.47,.245,.155)},uAgarre:{value:new T.Vector4(0,0,-10,0)},uManga:{value:new T.Vector3(.012,.13,.135)},uRaya1:{value:new T.Vector3(.70,.045,.03)},uRaya2:{value:new T.Vector3(.93,.87,.74)}},{m:{side:T.DoubleSide}});
export const mGente=()=>mat(vSkin(false),/*glsl*/`${VP}varying vec4 vA;uniform vec3 uPiel,uCam,uBanda,uPan,uZap,uPelo;
uniform vec4 uRostro;
// Rasgos sobre las coordenadas de reposo de La Zurda, en milímetros.
// Acompañan al esqueleto sin depender de la cámara ni de la iluminación.
float ovalo(vec2 p,vec2 r){
  float d=length(p/r);
  return 1.-smoothstep(.68,1.08,d);
}
vec3 rostro(vec3 base){
  vec3 p=vL*1000.;
  float x=abs(p.x),lado=sign(p.x);
  vec2 ojo=vec2(x-31.,p.z-1577.-(x-31.)*.1);
  float parpado=1.-uRostro.z;
  vec3 piel=uPiel*(.94+.11*n3(vL*145.));
  vec3 c=base;
  c*=1.-.21*ovalo(ojo,vec2(25.,13.));
  c=mix(c,piel*vec3(1.27,.83,.82),.41*ovalo(vec2(x-41.,p.z-1544.),vec2(21.,17.)));
  float ceja=1592.+5.*sin((x-13.)*.079)+lado*1.1*uRostro.w;
  c=mix(c,vec3(.039,.018,.011),ovalo(vec2(x-32.,p.z-ceja),vec2(22.,3.4)));
  if(abs(ojo.x)<18.&&abs(ojo.y)<14.){
    vec2 pupila=ojo-uRostro.xy*vec2(1000.*lado,1000.);
    vec3 iris=mix(vec3(.72,.65,.55),vec3(.08,.031,.017),ovalo(pupila,vec2(6.7)));
    iris=mix(iris,vec3(.005),ovalo(pupila,vec2(3.8)));
    iris+=vec3(1.8)*ovalo(pupila-vec2(1.7*lado,1.6),vec2(1.3));
    float linea=5.7*parpado*(1.-pow(min(1.,abs(ojo.x)/15.),2.));
    c=mix(piel*.83,iris,ovalo(ojo,vec2(15.,.1+6.8*parpado))*parpado);
    c=mix(c,vec3(.02,.008,.005),ovalo(vec2(ojo.x,ojo.y-linea),vec2(16.,1.7)));
  }
  c*=1.-.59*ovalo(vec2(x-8.,p.z-1538.),vec2(4.8,2.6));
  float boca=p.z-1516.-.005*x*x*(.6+uRostro.w);
  c=mix(c,piel*vec3(1.16,.39,.47),.85*ovalo(vec2(x,boca),vec2(25.,6.8)));
  c=mix(c,vec3(.061,.01,.008),ovalo(vec2(x,boca),vec2(25.,1.75)));
  return c;
}
void main(){if(uRef>.5&&vP.z<.0)discard;int m=int(vA.x+.5);if(m==5)discard;vec3 V=normalize(uOjo-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec3 c;float r=.8,f0=.02;
 if(m==0){c=uPiel*(.88+.2*n3(vL*40.));c=mix(c,vec3(uPiel.r,uPiel.g*.62,uPiel.b*.55),vA.z*.5);r=.46;f0=.03;}
 else if(m==1){float x=abs((vA.w*255.-128.)/400.);c=(x<.055||(x>.0595&&x<.0665))?uBanda:uCam;c*=.75+.4*n3(vL*13.);n=normalize(n+(vec3(n3(vL*11.),n3(vL*11.+4.),n3(vL*11.+8.))-.5)*.25);}
 else if(m==2){c=uPan*(.7+.5*n3(vL*15.));n=normalize(n+(vec3(n3(vL*13.),n3(vL*13.+4.),n3(vL*13.+8.))-.5)*.25);}
 else if(m==3){c=vP.z<.018?vec3(.35,.28,.20):uZap;r=.3;f0=.05;}else{float k=vA.y;c=k>.95?vec3(.008):k>.80?vec3(.085,.042,.020):vec3(.46,.41,.37);r=.1;f0=.05;}
 if(uRostro.w>=0.&&(m==0||m==4)&&vL.y>.108&&vL.z>1.47&&vL.z<1.62&&abs(vL.x)<.065){
   c=rostro(c);r=m==4?.24:.49;
 }
 vec3 A=amb(n)*(m==0?vec3(1.05,.98,.95):vec3(1));float nv=max(dot(n,V),.02),F=fres(nv,f0,r);A*=.55+.45*smoothstep(.0,.9,vP.z);vec3 L=normalize(vec3(.4,-.7,2.2));vec3 kl=uAC[4]*.55*max(dot(n,L),0.);
 vec3 col=c*(A+kl)*(1.-F)+envS(vP,reflect(-V,n),r)*F+(m==1||m==2?c*pow(1.-nv,3.)*A*.7:vec3(0));gl_FragColor=sale(col,vP);}`,{uPiel:{value:new T.Vector3(.47,.245,.155)},uCam:{value:new T.Vector3(.012,.13,.135)},uBanda:{value:new T.Vector3(.93,.87,.74)},uPan:{value:new T.Vector3(.02,.022,.03)},uRostro:{value:new T.Vector4(0,0,0,-1)},uZap:{value:new T.Vector3(.30,.02,.015)}},{m:{side:T.DoubleSide}});
export const mPelo=()=>mat('uniform float uLargo;'+vSkin(true),/*glsl*/`${VP}varying vec4 vA;uniform vec3 uPelo;uniform float uCapa;void main(){vec3 V=normalize(uOjo-vP),n=normalize(vN);float e=smoothstep(.15,.9,vA.y);vec3 q=vL*vec3(620.,620.,620.);float k=n3(q),k2=n3(vL*90.);if(vA.y<.12||k*.8+k2*.35<uCapa*.86+(1.-e)*.55)discard;vec3 A=amb(n);float s=pow(max(0.,1.-abs(dot(normalize(cross(n,vec3(1,0,0))),V))),8.);vec3 c=uPelo*(.35+.9*uCapa)*(.7+.7*k2);gl_FragColor=sale(c*A*1.6+envS(vP,reflect(-V,n),.5)*(.02+.10*s)*(.3+uPelo*2.),vP);}`,{uPelo:{value:new T.Vector3(.02,.011,.006)},uLargo:{value:.03},uCapa:{value:0}},{m:{side:T.DoubleSide}});
// --- salina
export const mSal=(o)=>mat(/*glsl*/`${VP}varying vec4 vS;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;vS=gl_Position;}`,/*glsl*/`${VP}varying vec4 vS;uniform sampler2D uRefl;uniform float uDim,uBrisa;
vec2 hv(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float borde(vec2 x){vec2 n=floor(x),f=fract(x),mr,mg;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+hv(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+hv(n+g)-f;if(dot(mr-r,mr-r)>.00001)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return md;}
void main(){vec3 P=vP,V=normalize(uOjo-P);float D=length(uOjo-P);vec2 q=P.xy+vec2(n2(P.xy*.9),n2(P.xy*.9+5.))*.55;float lejos=smoothstep(25.,90.,D);float b=borde(q*.55);float rid=(1.-smoothstep(.0,.075+D*.0009,b))*(1.-lejos*.8);
 // Debajo de la salmuera, la costra se ve desplazada por la refracción.
 // Unión del poste con la sal. Reducir la distorsión donde el reflejo
 // se encuentra con la madera. La humedad dibuja una orilla irregular.
 vec2 base=vec2(abs(P.x)-1.25,P.y-.6-3.1*clamp(floor((P.y-.6)/3.1+.5),0.,6.));
 float pie=length(base);
 float aguaLibre=smoothstep(.025,.23,pie);
 float big=fb2(P.xy*.075+3.)+.18*(1.-aguaLibre);
 float wet=smoothstep(.36,.43,big-rid*.20+lejos*.18);
 vec2 oleaje=P.xy-vec2(uBrisa,.013)*uT;
 float ondulacion=(n2(oleaje*vec2(7.,1.83))-.5)*wet*(1.-lejos);
 vec3 agua=normalize(vec3(.033*ondulacion,.009*ondulacion,1.));
 vec3 rayo=refract(-V,agua,1./1.36);
 vec2 fondo=P.xy+rayo.xy*(.023+.018*n2(P.xy*1.6))/max(.25,-rayo.z);
 float gr=fb2(fondo*14.);
 vec3 al=mix(vec3(.56,.53,.50),vec3(.88,.86,.82),rid)*(.86+.22*gr);al=mix(al,al*.42,wet*.75);vec3 irr=uAC[4];
 vec3 n=normalize(agua+vec3((n2(oleaje*2.2)-.5)*.010*wet+(gr-.5)*.10*(1.-wet)*(1.-lejos),(n2(oleaje*1.3)-.5)*.012*wet,0.));float nv=max(dot(n,V),.004);float r=mix(.5,.03,wet);float F=fres(nv,.03,r*.5)*mix(.35,1.,wet);
 vec2 sp=vS.xy/vS.w*.5+.5;sp+=n.xy*vec2(.9,1.4)*mix(1.,.15,lejos)*aguaLibre;vec4 t=textureLod(uRefl,clamp(sp,.002,.998),mix(5.,.4,wet));vec3 R=reflect(-V,n);R.z=abs(R.z)+.002;
 vec3 e=t.rgb;
 vec3 salmuera=mix(vec3(1.),vec3(.75,.89,.94),wet);
 vec3 col=al*irr*.9*salmuera*(1.-F)+e*F;
 col*=1.-.79*exp(-pie*19.)-.34*exp(-abs(abs(P.x)-.8)*8.)*step(-4.7,P.y)*step(P.y,20.);
 float bru=1.-exp(-D*.0016);col=mix(col,textureLod(uEnv,eq(normalize(vec3(-V.xy,.16))),5.5).rgb*vec3(.95,.80,.74),bru);gl_FragColor=sale(col*uDim,P);}`,o);
export const mCielo=(o)=>mat(/*glsl*/`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,/*glsl*/`varying vec3 vD;uniform sampler2D uTex;uniform float uDim,uTarde;void main(){vec3 d=normalize(vD);vec2 u=eq(d);float v=1.-(1.-u.y)*2048./1064.;vec3 c=texture2D(uTex,vec2(u.x,clamp(v,.004,1.))).rgb;c=c*c*2.;vec3 no=mix(vec3(.010,.014,.035),vec3(.10,.035,.03),pow(max(0.,1.-d.z),7.));float es=step(.9972,h21(floor(u*vec2(1400.,700.))))*smoothstep(.1,.5,d.z)*.35;c=mix(c,c*vec3(.35,.22,.30)+no+es,uTarde);gl_FragColor=vec4(c*uDim,900.);}`,o,{m:{side:T.DoubleSide,depthWrite:false}});
