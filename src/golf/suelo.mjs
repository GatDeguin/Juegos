// Agrega al terreno roca con relieve por paralaje, arena rastrillada con
// pisadas, cáusticas bajo el agua y una malla fina alrededor de la cámara.
import * as T from 'three'
import {st} from './estado.mjs'

// La grilla lejana tenía celdas de 40 m incluso al lado de la cancha, y a
// veces atravesaba el terreno del juego. Redistribuir los mismos 301 vértices
// por eje deja pasos de 8 m en las primeras laderas y abre el centro.
export function horizon(geo,terrain,height){
 const n=301
 // Cada tramo de 20 m del borde comparte los 19 puntos intermedios de
 // la malla jugable. Sin esta costura aparece cielo entre las dos laderas.
 const pos=new T.BufferAttribute(new Float32Array(3*(n*n+4*32*19)),3)
 geo.setAttribute('position',pos)
 geo.deleteAttribute('normal')
 geo.deleteAttribute('uv')
 let free=n*n
 const rings=[[0,0],[16,320],[64,704],[104,1664],[130,3328],[150,6000]]
 function project(value,axis){
  const u=Math.abs(value)
  for(let i=1;i<rings.length;i++){
   const [a,b]=rings[i-1],[c,d]=rings[i]
   if(!axis&&u<=c)return Math.sign(value)*(b+(u-a)*(d-b)/(c-a))
   if(axis&&u<=d)return Math.sign(value)*(a+(u-b)*(c-a)/(d-b))
  }
  return Math.sign(value)*(axis?150:6000)
 }
 const coords=Array.from({length:n},(_,i)=>project(i-150,false))
 const indices=[]
 function fan(a,b,c){
  const x=pos.getX(a),z=pos.getZ(a),dx=(pos.getX(b)-x)/20,dz=(pos.getZ(b)-z)/20
  let prev=a
  for(let k=1;k<20;k++){
   const u=x+k*dx,v=z+k*dz
   pos.setXYZ(free,u,height(u,v),v)
   indices.push(prev,free,c);prev=free++
  }
  indices.push(prev,b,c)
 }
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=coords[i],z=coords[j],p=j*n+i,r=Math.max(Math.abs(x),Math.abs(z))
  pos.setXYZ(p,x,r<=320?height(x,z):terrain(x,z),z)
 }
 for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){
  const p=j*n+i,insideX=i>=134&&i<166,insideZ=j>=134&&j<166
  if(insideX&&insideZ)continue
  if(insideX&&j===166)fan(p+1,p,p+n)
  else if(insideZ&&i===166)fan(p,p+n,p+1)
  else indices.push(p,p+n,p+1)
  if(insideX&&j===133)fan(p+n,p+n+1,p+1)
  else if(insideZ&&i===133)fan(p+n+1,p+1,p+n)
  else indices.push(p+1,p+n,p+n+1)
 }
 geo.setIndex(indices);geo.computeVertexNormals()
 // El pie de cada árbol se interpola sobre el triángulo que se va a dibujar.
 return (x,z)=>{
  const u=150+project(x,true),v=150+project(z,true)
  const i=Math.min(299,Math.floor(u)),j=Math.min(299,Math.floor(v)),a=u-i,b=v-j,p=j*n+i
  const y=pos.getY(p),r=pos.getY(p+1),s=pos.getY(p+n),q=pos.getY(p+n+1)
  return a+b<=1?y+(r-y)*a+(s-y)*b:q+(r-q)*(1-b)+(s-q)*(1-a)
 }
}

export function courseUniforms(c){
 const p=c.pal,v=k=>new T.Vector3(...p[k])
 return {uPal:{value:['rough','dry','cut','fair','green','sand','dirt','rock','canopy'].map(v)},uGrassy:{value:c.grassy},uSea:{value:c.sea??-999},uStrata:{value:c.strata},uForest:{value:c.forest}}
}

// La base y las hojas comparten las máscaras visuales. En ambos casos el
// centro de la transición coincide con el límite que usa la simulación.
function surfaceShader(source){
 const edit=(key,value)=>{
  if(!source.includes(key))throw Error('Suelo: falta '+key.slice(0,40))
  source=source.replace(key,()=>value)
 }
 edit('S.fw = 1.-smoothstep(Wl-0.3,Wl+0.3,dmin);',`
  vec4 patchN=texture(uNoise,p/5.);
  float rimWidth=.36+.28*patchN.a;
  S.fw=1.-smoothstep(-rimWidth,rimWidth,S.fwD);`)
 edit('(texture(uNoise, p/5.0).r-0.5)','(patchN.r-0.5)')
 // Los empalmes entre segmentos de una misma calle no cambian el sentido
 // del corte. La variación se genera en coordenadas del campo.
 edit('S.mow = dir*(S.stripe*2.-1.);',`
  float reel=sin(dot(p,vec2(.82,-.5724))*1.07+.3*(patchN.r-.5));
  S.mow=vec2(.5724,.82)*(smoothstep(-.28,.28,reel)*2.-1.);`)
 edit('float aa = 0.25/rr;',`float aa = (.34+.27*patchN.g+.14*patchN.a)/rr;`)
 edit('S.mow = normalize(vec2(0.7071,0.7071)*sign(s1)+vec2(-0.7071,0.7071)*sign(s2)*0.6);',`
      // Los rodillos se solapan. En el cruce se endereza la hoja.
      vec2 lay=smoothstep(vec2(-.31),vec2(.31),vec2(s1,s2)+.32*(patchN.rg-.5))*2.-1.;
      S.mow=mix(S.mow,mat2(.61,.61,-.36,.36)*lay,g);`)
 edit('0.5+0.3*sign(s1)+0.2*sign(s2)','mix(S.stripe,.5+.3*lay.x+.2*lay.y,g)')
 // Reutilizar el búnker más cercano evita repetir una búsqueda por píxel.
 edit('float bunkD; };','float bunkD; vec4 bank; };')
 edit('S.bunkD=9.;','S.bunkD=9.; S.bank=vec4(0.);')
 edit('S.sand=max(S.sand,1.-smoothstep(0.965,0.995,d)); S.bunkD=min(S.bunkD,d);',`
    float lip=(.105+.065*patchN.a+.065*patchN.r)/min(uBunkA[i].z,uBunkA[i].w);
    S.sand=max(S.sand,1.-smoothstep(.985-lip,.985+lip,d));
    if(d<S.bunkD){S.bunkD=d; S.bank=vec4(uBunkA[i].xy,uBunkB[i].y,min(uBunkA[i].z,uBunkA[i].w));}`)
 edit('float rake = 0.5+0.5*sin(dot(p, vec2(0.83,0.55))*26.0 + n2.r*9.0 + sin(p.x*0.9)*2.0);',`
  // Los surcos se resuelven en gpSandH sólo cuando se ven. Desde lejos
  // importan los paños de arena compactada y el grano de distinto tono.
  float rake = smoothstep(.3,.7,n2.g*.65+n3.r*.35);`)
 edit('smoothstep(1.1, 1.0, S.bunkD)','(1.-smoothstep(.985,1.085,S.bunkD))')
 edit('(0.93 + 0.07*sin(dot(p,vec2(-0.55,0.83))*7.0 + n2.g*6.0))','(.93+.21*(n3.g-.5)+.14*(n2.a-.5))')
 return source
}

function turfBlades({geometry,material}){
 // Three activa FLAT_SHADED si falta este atributo. En ese caso descarta
 // la normal de la hoja calculada abajo y deriva una cara casi vertical.
 // Sólo hay una tira indexada por capa, compartida por todas las instancias.
 geometry.computeVertexNormals()
 const base=material.onBeforeCompile
 material.onBeforeCompile=s=>{
  base(s)
  s.uniforms.uBallP=near.uBallP
  s.vertexShader=surfaceShader(s.vertexShader)
   .replace('uniform vec2 uCenter;', 'uniform vec3 uBallP; uniform vec2 uCenter;')
   .replace('bh *= (1.0 - S.sand);',`
    float tuft=(n3.g-.5)*.95+(n2.g-.5)*.65;
    float stand=1.+tuft*(1.-.64*S.green);
    float wild=1.-clamp(S.green+S.tee+S.fw+S.fringe+S.cut,0.,1.);
    vec3 offset=uBallP-vec3(pxz.x,gh,pxz.y);
    float press=(1.-smoothstep(.022,.086,length(offset.xz)))*(1.-smoothstep(.026,.061,abs(offset.y)));
    bh*=stand*(1.-S.sand)*(1.-press*.85)*mix(1.,uGrassy,wild);`)
   .replace('float y = position.y;',`
    // La mata comparte inclinación en las cuatro escalas. La pelota
    // aparta las puntas al rodar, sin mover la raíz ni el suelo físico.
    lean+=wild*(n3.rb-.5)*1.24-press*offset.xz*14.;
    float y=position.y;`)
   .replace('if (bh <= 0.0) wid = 0.0;',`
    wid*=clamp(stand,.62,1.38)*smoothstep(0.,.004,bh)*(1.+.34*wild);
    if (bh <= 0.0) wid = 0.0;`)
   .replace('vec3(0.0,1.0,0.0), 0.86','vec3(-bend.x*.18*y,1.,-bend.y*.18*y), .89-.14*wild')
   .replace('mix(mix(0.45, 0.62, mown), 1.15*tip, pow(y, 0.8))', 'mix(mix(.48,.69,mown),tip,pow(y,.76))')
  s.fragmentShader=s.fragmentShader.replace('(0.25 + 1.4*fwd)', 'vec3(1.,1.13,.59)*(.17+.68*fwd)')
 }
}

const FUN=`
uniform vec3 uBallContact,uClubContact,uClubAxis;
float gpRockM=0.,gpRockRelief=0.,gpSandRelief=0.,gpTurfRelief=0.,gpCaustic=0.,gpDepth=0.; vec3 gpX=vec3(0.),gpY=vec3(0.);
float gpRockH(vec3 p,vec3 w){
 float a=0.;
 if(w.x>.02)a+=w.x*(textureGrad(uNoise,p.zy/vec2(9.,6.),gpX.zy/vec2(9.,6.),gpY.zy/vec2(9.,6.)).r*.64+textureGrad(uNoise,p.zy/vec2(2.6,1.7),gpX.zy/vec2(2.6,1.7),gpY.zy/vec2(2.6,1.7)).g*.29+textureGrad(uNoise,p.zy/.8,gpX.zy/.8,gpY.zy/.8).b*.07);
 if(w.z>.02)a+=w.z*(textureGrad(uNoise,p.xy/vec2(9.,6.),gpX.xy/vec2(9.,6.),gpY.xy/vec2(9.,6.)).r*.64+textureGrad(uNoise,p.xy/vec2(2.6,1.7),gpX.xy/vec2(2.6,1.7),gpY.xy/vec2(2.6,1.7)).g*.29+textureGrad(uNoise,p.xy/.8,gpX.xy/.8,gpY.xy/.8).b*.07);
 if(w.y>.02)a+=w.y*(textureGrad(uNoise,p.xz/7.,gpX.xz/7.,gpY.xz/7.).r*.64+textureGrad(uNoise,p.xz/2.2,gpX.xz/2.2,gpY.xz/2.2).g*.29+textureGrad(uNoise,p.xz/.8,gpX.xz/.8,gpY.xz/.8).b*.07);
 a=smoothstep(.22,.74,a);
 // Grietas horizontales donde la roca es sedimentaria.
 float bed=abs(fract(p.y*.62+textureGrad(uNoise,p.xz/31.,gpX.xz/31.,gpY.xz/31.).r*1.6)-.5)*2.;
 return a*mix(1.,smoothstep(.0,.22,bed)*.5+.5,uStrata);
}
// Restos de suela donde el rastrillo no llegó a borrar la marca.
float gpFoot(vec2 q,float seed){
 float u=q.x+.14*sin(q.x*.65+seed),k=floor(u/.57),s=mod(k,2.)*2.-1.;
 float pressure=sin(k*1.87+seed*3.);
 vec2 e=vec2(u-(k+.5)*.57,q.y-.52*sin(q.x*.38+seed)-s*(.085+.025*pressure));
 e.y+=e.x*(s*.16+pressure*.14);
 float heel=length((e+vec2(.082,0.))/vec2(.05,.044));
 float toe=length((e-vec2(.05,0.))/vec2(.093,.054));
 float r=min(heel,toe);
 float sole=1.-smoothstep(.54,1.15,r)-.18*smoothstep(.9,1.1,r)*(1.-smoothstep(1.1,1.52,r));
 return sole*(.49+.22*pressure)*(1.-smoothstep(.55,1.9,abs(q.x+.4)));
}
float gpSandH(vec2 p,vec2 c,float seed,float resolve){
 vec2 dir=vec2(cos(seed),sin(seed)),q=(p-c)*mat2(dir,vec2(-dir.y,dir.x));
 vec4 n=textureGrad(uNoise,p/4.7,gpX.xz/4.7,gpY.xz/4.7);
 float grain=textureGrad(uNoise,p/.22,gpX.xz/.22,gpY.xz/.22).a-.5;
 float stroke=q.y+.17*sin(.83*q.x+.45*q.y)+.16*(n.r-.5);
 float rake=sin(stroke*86.)*(.045+.137*smoothstep(.3,.65,n.g))*resolve;
 float foot=gpFoot(q,seed)*resolve;
 return .54+.26*(n.r-.5)+rake*(1.-foot)+.36*grain-.34*foot;
}
float gpWaterCaustic(vec2 p,float t){
 p=mod(p*1.55,6.28318)-250.; vec2 i=p; float c=1.;
 for(int n=0;n<4;n++){float q=t*(1.-3.5/float(n+1)); i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x)); c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005)));}
 c=1.17-pow(c/4.,1.4); return pow(abs(c),8.);
}
vec3 gpBump(vec3 n,vec3 vp,float h){
 vec3 sx=dFdx(vp),sy=dFdy(vp),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);
 return normalize(max(abs(d),1e-9)*n-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));
}
`
const GROUND=`
 {
  gpX=dFdx(vWPos); gpY=dFdy(vWPos);
  vec3 nW=normalize(inverseTransformDirection(normalize(vNormal),viewMatrix)); float dC=length(cameraPosition-vWPos);
  float play=clamp(S.fw+S.green+S.tee+S.sand+S.cut+S.fringe,0.,1.);
  // Corte en dos direcciones. La parcela coincide en el parche cercano y en el terreno lejano.
  vec2 yard=mat2(.82,.5724,-.5724,.82)*P;
  vec4 fieldN=texture(uNoise,P*.049)-.5;
  float clump=fieldN.g;
  float reel=sin(yard.x*1.07+.56*clump+.14*sin(yard.y*.32));
  float crosscut=sin(yard.y*1.17+fieldN.r*.58);
  float courseStripe=smoothstep(-.29,.29,reel)*.8+.2*smoothstep(-.38,.38,crosscut)-.5;
  float trim=mix(mix(.21*S.cut,.94,S.fw),.73,S.tee);
  trim=mix(mix(trim,.29,S.fringe),.46,S.green);
  vec4 matN=texture(uNoise,yard*vec2(.67,1.72))-.5;
  float thatch=matN.g;
  float fade=1.-smoothstep(110.,295.,dC);
  float turf=grassAmt*(1.-forestM);
  float nearK=(1.-smoothstep(6.,33.,dC))*turf;
  float density=clump*.52+fieldN.r*.31+matN.r*.17;
  float blade=matN.a*.48+thatch*.46;
  float stripe=trim*courseStripe*(.152+.067*Vw.x+.26*fieldN.r);
  float collar=.059*S.green-.047*S.fringe*(1.-S.green);
  alb*=1.+turf*fade*(.42*density+stripe+collar)+nearK*blade*(.88-.39*S.green);
  vec3 grassHue=mix(vec3(1.04,1.,.93),vec3(.93,1.065,.98),clamp(trim+clump*.31,0.,1.));
  grassHue+=vec3(-.23,.06,.14)*density;
  alb*=mix(vec3(1.),grassHue,turf);
  tRough=clamp(tRough+turf*(-.093*trim-.095*density)+nearK*.12*blade,.24,1.);
  gpTurfRelief=nearK*(matN.r*.005+blade*.0035)*(1.-.62*S.green);
  // Corona de césped que cambia de dirección junto al borde del tee.
  for(int i=0;i<NTEE;i++){
   if(i>=uNTee)break;
   vec2 o=P-uTeeA[i].xy; if(dot(o,o)>165.)continue;
   vec2 cs=uTeeB[i].xy;
   vec2 q=vec2(dot(o,cs*vec2(1.,-1.)),dot(o,cs.yx));
   vec2 uv=abs(q)/uTeeA[i].zw;
   float r5=pow(dot(pow(uv,vec2(5.)),vec2(1.)),.2);
   float frame=smoothstep(.867,.884,r5)*(1.-smoothstep(.965,.994,r5));
   float lane=smoothstep(-.1,.1,sin(q.x*2.86+.13*thatch));
   float line=1.-smoothstep(.002,.011,abs(r5-.878));
   alb*=1.+S.tee*(.16*(lane-.5)+.33*thatch-.092+line*.08);
   alb=mix(alb,alb*vec3(.68,.81,.76),frame*.84);
   float flank=smoothstep(.92,1.1,uv.x)*(1.-smoothstep(1.23,1.6,uv.x));
   alb*=1.-.28*flank*(1.-smoothstep(1.14,1.46,uv.y));
   alb*=1.-.49*(1.-smoothstep(.045,.17,length(vec2(abs(q.x)-3.2,q.y))));
  }
  vec3 rel=uBallContact-vWPos;
  if(dot(rel,rel)<.16){
   float dy=max(0.,rel.y-.0214);
   float disk=length(rel.xz)/(.028+.61*dy);
   float sh=1.-smoothstep(.07,1.22,disk);
   alb*=1.-.65*sh*exp(-dy*16.);
  }
  // Sombra de contacto de la cabeza, orientada con la cara del palo.
  // La sombra direccional proyectada por el sol se calcula por separado.
  vec3 club=uClubContact-vWPos;
  if(dot(club,club)<.12){
   float dy=max(club.y-.013,0.);
   vec2 q=mat2(uClubAxis.x,-uClubAxis.y,uClubAxis.y,uClubAxis.x)*club.xz;
   q.x-=uClubAxis.z;
   float dist=length(q/(vec2(uClubAxis.z+.013,.065)+dy*.48));
   alb*=1.-.75*(1.-smoothstep(.18,1.38,dist))*exp(-dy*16.);
  }
  // El recorte sigue teniendo 108 mm de diámetro. El borde comprimido
  // y la oclusión en la boca deben sobrevivir al escorzo del putt.
  vec2 toCup=P-uCup.xy;
  if(dot(toCup,toCup)<.09 && uCup.z>0.){
   float edge=length(toCup)-uCup.z;
   float soft=min(.045,.25*max(length(gpX.xz),length(gpY.xz)));
   float lip=1.-smoothstep(.002,.014+soft,edge);
   float contact=1.-smoothstep(.0,.079+soft,edge);
   alb*=1.-.56*lip-.31*contact;
   tRough=mix(tRough,.97,lip);
  }
  gpRockM=(1.-smoothstep(.66,.86,nW.y+(texture(uNoise,P/5.3).r-.5)*.3))*(1.-play)*smoothstep(-.2,.6,vWPos.y-uSea+.4);
  if(gpRockM>.01){
   vec3 w=pow(abs(nW),vec3(3.)); w/=w.x+w.y+w.z; vec3 q=vWPos;
   float h=gpRockH(q,w);
   if(uFar<.5&&dC<110.){
    float cosv=max(dot(Vw,nW),.28),deep=.42*(1.-dC/110.);
    for(int i=1;i<9;i++){float d=float(i)/8.*deep; if((1.-h)*deep<=d)break; q=vWPos-Vw*d/cosv; h=gpRockH(q,w);}
   }
   gpRockRelief=h*.22*(1.-.6*smoothstep(20.,90.,dC));
   float band=texture(uNoise,vec2(q.y*.085+texture(uNoise,q.xz/90.).r*.5,.37)).r, fine=texture(uNoise,vec2(q.y*.45+h*.1,.71)).g;
   vec3 rk=uPal[7]*(.42+.95*h)*(.8+.4*texture(uNoise,q.xz/17.+q.y*.03).g);
   rk*=mix(vec3(1.),mix(vec3(1.45,1.22,1.0),vec3(.62,.5,.46),smoothstep(.36,.62,band))*(.75+.5*fine),uStrata);
   // Musgo o polvo en los planos que miran al cielo.
   rk=mix(rk,alb*.8,smoothstep(.45,.75,nW.y+h*.12-.1)*.55);
   float wetR=1.-smoothstep(uSea+.4,uSea+2.2,vWPos.y); rk*=mix(1.,.42,wetR);
   alb=mix(alb,rk,gpRockM); tRough=mix(tRough,mix(.88,.35,wetR),gpRockM);
  }
  if(S.bunkD<1.12&&uFar<.5&&dC<52.){
   vec2 bc=S.bank.xy; float bs=S.bank.z;
   float edge=(S.bunkD-.985)*S.bank.w;
   float lip=(1.-smoothstep(.0,.38,abs(edge)))*(1.-smoothstep(24.,52.,dC));
   float bank=lip*(.74+.36*thatch+.28*fieldN.g);
   alb*=mix(vec3(1.),vec3(.71,.64,.53),bank*S.sand);
   // Altura aparente del césped sobre la arena. Se desvanece en ambos lados.
   gpSandRelief=bank*(.028*(.5-S.sand)+.003*matN.a);
   if(S.sand>.001){
    float px=max(length(gpX.xz),length(gpY.xz));
    float resolve=1.-smoothstep(.012,.043,px);
    vec2 q=P; float h=gpSandH(q,bc,bs,resolve);
    vec2 sl=Vw.xz/max(Vw.y,.2)*.013;
    if(resolve>.01){
     float gap=1.-h;
     for(int i=1;i<=4;i++){
      float d=float(i)*.25;
      q=P-sl*d;
      float nextH=gpSandH(q,bc,bs,resolve),nextGap=1.-nextH-d;
      if(nextGap<=0.){h=mix(h,nextH,gap/max(gap-nextGap,.0001));break;}
      gap=nextGap;h=nextH;
     }
    }
    float k=S.sand*(1.-smoothstep(22.,52.,dC));
    gpSandRelief+=(h-.54)*.012*k;
    alb*=1.+k*(.62*(h-.54)+.34*matN.a+.21*thatch);
    tRough=clamp(tRough-k*(.046+.17*bank-.16*(h-.54)),.32,1.);
   }
  }
  float lev=S.pondLevel>-998.&&S.pondD<1.7?S.pondLevel:uSea; gpDepth=lev-vWPos.y;
  if(gpDepth>0.&&uFar<.5&&dC<150.)gpCaustic=gpWaterCaustic(P*(1.+.05*gpDepth),uTime*.8)*exp(-gpDepth*.7)*smoothstep(0.,.12,gpDepth)*(1.-dC/150.);
 }
`
export function ground(mat,uniforms,opts){
 const base=mat.onBeforeCompile
 if(opts.near){mat.polygonOffset=true;mat.polygonOffsetFactor=mat.polygonOffsetUnits=-1}
 mat.onBeforeCompile=s=>{
  base(s)
  s.uniforms.uBallContact=near.uBallP
  s.uniforms.uClubContact=near.uClubContact
  s.uniforms.uClubAxis=near.uClubAxis
  const r=(a,b)=>{if(!s.fragmentShader.includes(a))throw Error('Suelo: falta '+a.slice(0,40));s.fragmentShader=s.fragmentShader.replace(a,()=>b)}
  r('void main() {',FUN+'void main() {');r('GP_GROUND',GROUND)
  r('normal = normalize(normal + mat3(viewMatrix) * vec3(dn.x, 0.0, dn.y));',`dn*=1.-gpRockM;
   normal=normalize(normal+mat3(viewMatrix)*vec3(dn.x,0.,dn.y));
   float relief=(1.-gpRockM)*gpTurfRelief+gpRockRelief*gpRockM+gpSandRelief${opts.near?'+vDisp':''};
   if(uFar<.5&&length(cameraPosition-vWPos)<160.)normal=gpBump(normal,-vViewPosition,relief);`)
  r('reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);',`reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);
   vec2 border=min(auv,1.-auv);
   float alphaT=smoothstep(.0,.032,min(border.x,border.y))*smoothstep(53.,97.,length(cameraPosition-vWPos));
   float sunlit=texture(uAO,auv).g;
   float shadeT=1.-alphaT*(1.-sunlit)*(.64+.33*fn.g);
   reflectedLight.directDiffuse *= (1.+gpCaustic*3.2)*shadeT;
   reflectedLight.directSpecular *= shadeT;`)
  // La malla de relieve sigue calculándose con el campo original.
  const original=s.fragmentShader
  s.fragmentShader=surfaceShader(original)
  if(!opts.near)return
  Object.assign(s.uniforms,near)
  s.fragmentShader=s.fragmentShader.replace('varying vec3 vWPos;','varying vec3 vWPos; varying float vDisp;')
  const glsl=original,a=glsl.indexOf('#define NSEG'),b=glsl.indexOf('vec4 nz(vec2 p'),field=glsl.slice(a,b).replaceAll('texture(uNoise,','textureLod(uNoise,').replace(/textureLod\(uNoise, p\/5\.0\)/g,'textureLod(uNoise, p/5.0, 0.)')
  s.vertexShader=s.vertexShader.replace('varying vec3 vWPos;',`varying vec3 vWPos; varying float vDisp; uniform vec4 uPatch; uniform vec3 uBallP; uniform sampler2D uHeight;
${field}
float hAt(vec2 p){vec2 g=clamp(p+320.,vec2(0.),vec2(639.999));vec2 i=floor(g),f=g-i;ivec2 n=ivec2(i);float a=texelFetch(uHeight,n,0).r,b=texelFetch(uHeight,n+ivec2(1,0),0).r,c=texelFetch(uHeight,n+ivec2(0,1),0).r,d=texelFetch(uHeight,n+ivec2(1,1),0).r;return f.x+f.y<=1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
`).replace('#include <beginnormal_vertex>',`vec2 pp=position.xz+uPatch.xy; float gh=hAt(pp); Surf S=courseSurf(pp);
   vec3 objectNormal=normalize(vec3(hAt(pp-vec2(.6,0.))-hAt(pp+vec2(.6,0.)),1.2,hAt(pp-vec2(0.,.6))-hAt(pp+vec2(0.,.6))));
   vec3 m1=textureLod(uNoise,pp/1.3,0.).rgb,m2=textureLod(uNoise,pp/.43,0.).rgb;
   float steep=1.-smoothstep(.66,.86,objectNormal.y),soft=1.-clamp(S.fw+S.green+S.tee+S.fringe+S.cut*.7+S.sand,0.,1.);
   vDisp=soft*((m1.r*m1.r*.055+m2.g*.016)*(1.+steep*5.));
   vDisp*=smoothstep(.1,.45,distance(pp,uBallP.xz))*(1.-smoothstep(uPatch.z*.78,uPatch.z*.97,max(abs(position.x),abs(position.z))));`)
   .replace('#include <begin_vertex>','vec3 transformed=vec3(pp.x,gh+.0015,pp.y)+objectNormal*vDisp;')
 }
}
const near={uPatch:{value:new T.Vector4(0,0,15,0)},uBallP:{value:new T.Vector3()},uHeight:{value:null},
 uClubContact:{value:new T.Vector3(0,-1000,0)},uClubAxis:{value:new T.Vector3(1,0,.04)}}
let patch
export function nearPatch(mat,height){
 near.uHeight.value=height
 for(const layer of st.api?.grass||[])turfBlades(layer.mesh)
 const n={high:230,med:150,low:0}[st.quality]??230;if(!n){patch=null;return null}
 const g=new T.PlaneGeometry(30,30,n,n);g.rotateX(-Math.PI/2)
 patch=new T.Mesh(g,mat);patch.frustumCulled=false;patch.receiveShadow=true;patch.name='relieveCercano';patch.userData.cell=30/n;return patch
}
export function movePatch(cam,dir,ball){
 near.uBallP.value.copy(ball)
 const d=st.api?.golfer,club=d?.clubs[d.kind]
 if(club?.group.visible&&d.group.visible&&d.T){
  club.face.getWorldPosition(near.uClubContact.value)
  near.uClubAxis.value.set(d.T.x,d.T.z,d.kind==='wood'?.043:d.kind==='hybrid'?.029:.012)
 }else near.uClubContact.value.y=-1000
 if(!patch)return
 const c=patch.userData.cell,x=cam.x+dir.x*9,z=cam.z+dir.z*9
 near.uPatch.value.set(Math.round(x/c)*c,Math.round(z/c)*c,15,0)
 patch.visible=cam.y-st.api.height(cam.x,cam.z)<14&&Math.max(Math.abs(x),Math.abs(z))<300
}
