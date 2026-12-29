// terreno, cielo y utileria
import * as T from 'three'
import {prepararArco,equiparBoxes} from './boxes.js'
import {CEL} from './pista.js'
import {protecciones} from './protecciones.js'
import {vestir} from './hinchada.js'
import {animarTribuna} from './tribuna.js'
import {U,brumar} from './luz.js'
import {clamp,mix,rng,sstep,fbm,perlin} from './mate.js'
const hx=c=>new T.Color(c)
export const AMB={canadon:{lej:'#c9a58c',sol:'#ffd9a8',beta:.0020,br:.9,solI:4.8,solC:[1,.86,.68],exp:1.17,env:1},salina:{lej:'#c9b4b6',sol:'#ffd0a0',beta:.0009,br:.85,solI:3.3,solC:[1,.74,.55],exp:1.12,env:1},zonda:{lej:'#7a4a30',sol:'#7a4a30',beta:.0062,br:.13,solI:1.5,solC:[1,.87,.7],exp:1.55,env:1.25}}
const PAL={rojo:{sand:['#a8603c','#c07a4e','#8f4a2e'],track:['#7a3a22','#93492a','#5b2a19'],st:['#8e3b24','#b2532f','#c96c3c','#7f3322','#d08a5c','#a4452a','#e0a878','#93402a','#b85a34','#6f2c1f']},sal:{sand:['#e4ded6','#f4f0ea','#c9bbae'],track:['#b08f7a','#cdb5a2','#80604c'],st:['#8e5a48','#b07a5e','#c99a7c','#8a5648','#d8b498','#a06a52','#e6ccb4','#8c5a4a','#b88468','#74463c']}}
const GLSL=`
uniform sampler2D tN,tM,tSue,tRoc,tSt,tEje;uniform vec4 uRuta;uniform vec3 cS0,cS1,cS2,cT0,cT1,cT2;uniform float uSal,uNiv;varying vec3 vP;
float sr(float a,float b,float x){return smoothstep(a,b,x);}
`
const FRAG_COL=`
vec3 wp=vP;vec4 mk;vec3 nG;
#ifdef LEJOS
 nG=normalize(vNW);mk=vec4(0.,vCl,0.,0.);
#else
 vec2 q0=(wp.xz-uMap.xy)*uMap.zw;vec2 nn=texture2D(tN,q0).rg*2.-1.;nG=normalize(vec3(nn.x,sqrt(max(.02,1.-dot(nn,nn))),nn.y));mk=texture2D(tM,q0);vec2 lz=texture2D(tL,q0).rg;gSol=lz.x;gAo=lz.y;
#endif
float dc=length(vViewPosition);float cer=1.-sr(14.,70.,dc);
vec2 wr=vec2(wp.x*.8-wp.z*.6,wp.x*.6+wp.z*.8);float wk=texture2D(tSue,wp.xz*.043).r;vec3 s1=mix(texture2D(tSue,wp.xz*.57).rgb,texture2D(tSue,wr*.39+.37).rgb,sr(.40,.56,wk)),s2=texture2D(tSue,wp.zx*.117+.3).rgb,s3=texture2D(tSue,wp.xz*.021).rgb;float n1=s3.r,n2=s2.r;
vec3 aw=abs(nG);aw=pow(aw,vec3(4.));aw/=aw.x+aw.y+aw.z;
vec3 r1=texture2D(tRoc,wp.zy*vec2(.11,.075)).rgb*aw.x+texture2D(tRoc,wp.xy*vec2(.11,.075)).rgb*aw.z+texture2D(tRoc,wp.xz*.09).rgb*aw.y;
vec3 rb=texture2D(tRoc,wp.zy*.021,5.).rgb*aw.x+texture2D(tRoc,wp.xy*.021,5.).rgb*aw.z+vec3(.5)*aw.y;vec3 r2=texture2D(tRoc,wp.zy*.021).rgb*aw.x+texture2D(tRoc,wp.xy*.021).rgb*aw.z+vec3(.5)*aw.y;
vec3 sand=mix(cS0,cS1,sr(.35,.65,n1));sand=mix(sand,cS2,.6*sr(.52,.72,n2));
float dk=clamp(mk.b*1.1+sr(.45,.68,n1)*.35,0.,1.);vec3 tr=mix(cT0,cT1,sr(.38,.66,n2));tr=mix(tr,cT2,dk);tr=mix(tr,cT2*.8,mk.a*.75);
// Cañadón. Las fallas continúan de un estrato al siguiente y a través
// de los cambios de teselado. En cada orientación proyectamos la roca
// desde el costado, incluso sobre una pared casi vertical.
vec2 downCut=vec2(wp.x*.71+wp.z*.84,wp.y*.13);
float gullyUV=downCut.x+2.6*(r2.r-.5)+.55*(r1.r-.5);
float splitRock=texture2D(tRoc,vec2(gullyUV,downCut.y)*.043).r;
float rib=gullyUV*.074+splitRock*.51+.09*sin(.35*wp.y+.16*wp.x)+.043*(r1.g-.5);
float joint=fract(rib+.21*sin(.083*gullyUV+.036*wp.y));
float erosionLine=min(joint,1.-joint);
float seamRock=(1.-sr(.018,.145,erosionLine))*(1.-sr(.19,.75,fwidth(rib)));
float fault=sr(.42,.58,splitRock);
float ravine=max(seamRock*(.75+.24*fault),sr(.22,.53,abs(splitRock-.5)*2.+.22*(r2.g-.5)));
float strataMask=mk.g*(1.-sr(.53,.89,nG.y));
float wz=wp.y+(rb.r-.5)*26.+(r1.r-.5)*.77+2.3*(fault-.5)+.41*(n2-.5);
vec3 st=texture2D(tSt,vec2(wz/34.,.5)).rgb;
st=mix(st,mix(vec3(.112,.018,.0085),vec3(.14,.055,.04),uSal),.27*sr(.55,.95,fract(wz/2.3)));
float vz=texture2D(tRoc,vec2(wp.x+wp.z,wp.y*.09)*.034).r;st=mix(st,mix(vec3(.07,.014,.008),vec3(.1,.045,.034),uSal),.5*sr(.56,.74,vz));// Vetas discontinuas, canales verticales de erosión y oquedades.
float erosion=texture2D(tRoc,vec2(wp.x+wp.z*1.27+(r1.r-.5)*1.9,wp.y*.18)*.107).r;
float veta=sr(.43,.55,erosion+.11*(r2.g-.5))*(1.-sr(.55,.885,erosion));
float junta=1.-sr(.008,.095,abs(fract((wz+r2.g*2.)*.46)-.55));
st=mix(st,sand,.15+.24*veta);
st*=mix(.55,1.28,sr(.22,.73,r1.g*.31+erosion*.44+r2.r*.25))*(1.-junta*.37*sr(.22,.77,erosion));
// Corrosión diferencial. Una cornisa sobresale al erosionarse el lecho
// inferior. Su hueco oscurece la luz indirecta y recoge el polvo al pie.
float shelf=fract((wz+1.2*r2.r)*.187);
float ledge=sr(.16,.31,shelf)*(1.-sr(.45,.95,shelf));
float dip=1.-sr(.035,.17,abs(shelf-.15));
float shelfWidth=1.-sr(.18,.75,fwidth(wz)*.187);
float outcrop=sr(.27,.64,.47*r2.r+.30*erosion+.23*r1.r);
float cavity=strataMask*(.52*ravine+.48*dip*shelfWidth*(.46+.54*outcrop));
st*=.65+.43*outcrop+.25*ledge*shelfWidth+.16*fault;
st*=1.-.48*ravine;
st=mix(st,sand,.23*sr(.39,.74,nG.y)*outcrop);
gAo*=1.-.77*cavity;
gSol*=1.-.49*cavity;
float shelfH=strataMask*((ledge*.25-dip*.098)*shelfWidth+.44*outcrop-.91*ravine);
vec3 rockDx=dFdx(wp),rockDy=dFdy(wp);
vec3 sU=cross(rockDy,nG),sV=cross(nG,rockDx);
float sDet=dot(rockDx,sU);
vec3 shelfGradient=(dFdx(shelfH)*sU+dFdy(shelfH)*sV)*sign(sDet)/max(.00001,abs(sDet));
st=mix(st,sand,sr(.57,.90,nG.y));
vec3 col=mix(sand,st,mk.g);float tk=sr(.25,.75,mk.r);col=mix(col,tr,tk);
float al=mix(mix(s1.r,.5,1.-cer),r1.r,mk.g);col*=mix(.74,1.26,al);
float ro=mix(.96,.62,dk*tk*.6);float agua=0.;
#ifndef LEJOS
if(uSal>.5){float cr=1.-sr(.0,.09,abs(fract(s3.g*9.)-.5));col=mix(col,cS2*.9,cr*.25*(1.-tk));agua=1.-sr(-.012,.006,wp.y-uNiv);agua*=1.-sr(60.,240.,dc)*.25;col=mix(col,vec3(.035,.045,.055),agua);ro=mix(ro,.045,agua);}
#endif
// Árido de tres tamaños sobre el talud, con oclusión alrededor de cada piedra.
vec2 gravelUV=wr*vec2(8.7,11.4);
float pebbleSeed=fract(52.982*fract(dot(floor(gravelUV),vec2(.06711,.00584))));
vec2 stone=fract(gravelUV)-.5+.23*vec2(sin(pebbleSeed*61.),cos(pebbleSeed*47.));
float stoneSize=.06+.17*pebbleSeed;
float grit=cer*(1.-agua)*(1.-mk.g)*(1.-smoothstep(.25,.8,length(fwidth(gravelUV))))*(1.-tk*dk*.76);
float gravel=(1.-sr(stoneSize*.57,stoneSize,length(stone)))*grit;
col*=1.-.4*(1.-sr(.0,stoneSize*1.47,length(stone-vec2(.048,-.055))))*grit;
col=mix(col,col*vec3(1.86,1.57,1.28)*(.84+.44*pebbleSeed),gravel);
ro=clamp(ro-.18*dk*tk*cer+.13*gravel,.31,1.);
// U y V ligadas al recorrido para que las huellas sigan curvas y peraltes.
// La fase circular conecta la última vuelta del patrón con la primera.
vec2 treadGrad=vec2(0.);
#ifndef LEJOS
vec4 way=texture2D(tEje,(wp.xz-uMap.xy)*uRuta.xy+uRuta.zw);
vec2 dir=way.rg*2.-1.;
float trazo=atan(dir.y,dir.x+1e-5)*.159154943;
float lado=dot(way.ba,vec2(31.875,.12451171875))-16.;
float valid=smoothstep(.5,.9,dot(dir,dir))*tk*cer;
float curva=lado+.065*sin(trazo*6.28318)+.087*(s2.r-.5);
float banda=curva*.728;float fila=floor(banda+.5);
float centro=(fract(banda+.5)-.5)*1.372;
float rueda=centro+.084*sin(fila*2.52+trazo*12.56637)+.053*sin(trazo*18.84956);
float esc=trazo*118.+fila*4.87-abs(rueda)*4.08;
float taco=abs(fract(esc)-.5);
float borrar=1.-smoothstep(.26,.98,length(fwidth(dir))*18.8);
float filo=1.-sr(.071,.111,abs(rueda));
float pista=valid*(1.-agua)*(.18+.82*sr(.28,.625,s2.r*.55+s1.r*.22+.23*s3.r));
float tap=filo*borrar*(1.-sr(.16,.315,taco));
float reborde=1.-sr(.012,.058,abs(abs(rueda)-.12));
float diente=(1.-sr(.015,.034,abs(abs(rueda)-.049)))*.42+tap;
col*=1.+pista*(.21*reborde-.13*filo-.35*diente);
float presion=clamp(mk.a*2.35+mk.b*.43,0.,1.);
col*=1.-.19*presion*(1.-agua);
ro=clamp(ro-.1*presion-.05*pista*filo+.05*reborde*pista,.21,1.);
float dh=.013*pista*(diente-.38*reborde+.43*filo)+.015*presion;
vec2 h1=dFdx(wp.xz),h2=dFdy(wp.xz);
float detT=h1.x*h2.y-h1.y*h2.x;
treadGrad=vec2(h2.y,-h2.x)*dFdx(dh)+vec2(-h1.y,h1.x)*dFdy(dh);
treadGrad=clamp(treadGrad*sign(detT)/max(abs(detT),.000001),-.49,.49)*cer*(1.-agua);
#endif
diffuseColor.rgb=col;
vec2 dn=(s1.gb*2.-1.)*cer*mix(1.05,.95,tk)+(s2.gb*2.-1.)*.5;dn*=(1.-mk.g)*(1.-agua);
dn+=stone*gravel*6.+treadGrad;
vec3 nF=normalize(nG+vec3(dn.x,0.,dn.y)*.71);
if(mk.g>.02){vec2 a=(r1.gb*2.-1.)*1.1+(r2.gb*2.-1.)*.9;vec3 rn=vec3(a.y*aw.z,-a.x,a.y*aw.x);nF=normalize(mix(nF,normalize(nG+rn*.75),mk.g));}
if(strataMask>.02)nF=normalize(nF-clamp(shelfGradient,-.53,.53)*strataMask);
if(agua>.0)nF=normalize(mix(nF,vec3(0.,1.,0.),agua));
gAo*=mix(1.,mix(.72,1.12,al),.8);
`
export class Mundo{
  constructor(esc,ter,res,cal){this.e=esc;this.t=ter;this.r=res;this.cal=cal;this.g=new T.Group();esc.add(this.g);this.def=ter.p.def;this.a=AMB[this.def.id]}
  armar(ren){const t=this.t,d=this.def,a=this.a,pal=PAL[d.sal?'sal':'rojo'],nx=t.nx,nz=t.nz
    // texturas de altura, normal, mascara y luz
    const N=this.nor=new Uint8Array(nx*nz*2);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)this.norEn(i,j,N)
    const dt=(D,w,h,f,ty,lin,mip)=>{const x=new T.DataTexture(D,w,h,f,ty);x.magFilter=lin?T.LinearFilter:T.NearestFilter;x.minFilter=mip?T.LinearMipmapLinearFilter:lin?T.LinearFilter:T.NearestFilter;x.generateMipmaps=!!mip;x.unpackAlignment=1;x.anisotropy=mip?this.cal.an:1;x.needsUpdate=true;return x}
    this.tH=dt(t.h,nx,nz,T.RedFormat,T.FloatType,false);this.tN=dt(N,nx,nz,T.RGFormat,T.UnsignedByteType,true,true);this.tM=dt(t.mask,nx,nz,T.RGBAFormat,T.UnsignedByteType,true,true);this.tL=dt(t.lm,t.lx,t.lz,T.RGFormat,T.UnsignedByteType,true)
    U.tL.value=this.tL;U.uMap.value.set(t.x0,t.z0,1/((nx-1)*CEL),1/((nz-1)*CEL));U.uBeta.value=a.beta;U.uBr.value=a.br;U.uLej.value=hx(a.lej);U.uSolC.value=hx(a.sol)
    const az=d.sol.az*Math.PI/180,el=d.sol.alt*Math.PI/180;this.sol=new T.Vector3(Math.cos(el)*Math.cos(az),Math.sin(el),-Math.cos(el)*Math.sin(az));U.uSol.value.copy(this.sol)
    const st=new Uint8Array(256*4),C=pal.st.map(hx);for(let i=0;i<256;i++){const f=i/256*C.length,k=f|0,q=sstep(.35,.95,f-k),c=C[k].clone().lerp(C[(k+1)%C.length],q);st.set([c.r*255,c.g*255,c.b*255,255],i*4)}const tS=dt(st,256,1,T.RGBAFormat,T.UnsignedByteType,true);tS.wrapS=T.RepeatWrapping;this.tSt=tS
    const ex=Math.ceil(nx/4),ez=Math.ceil(nz/4),sr=4*CEL
    this.tEje=dt(t.trazo,ex,ez,T.RGBAFormat,T.UnsignedByteType,true)
    const u={tEje:{value:this.tEje},uRuta:{value:new T.Vector4(1/(ex*sr),1/(ez*sr),.5/ex,.5/ez)},tH:{value:this.tH},tN:{value:this.tN},tM:{value:this.tM},tSue:{value:this.r.suelo},tRoc:{value:this.r.roca},tSt:{value:tS},uSal:{value:d.sal?1:0},uNiv:{value:0},cS0:{value:hx(pal.sand[0])},cS1:{value:hx(pal.sand[1])},cS2:{value:hx(pal.sand[2])},cT0:{value:hx(pal.track[0])},cT1:{value:hx(pal.track[1])},cT2:{value:hx(pal.track[2])}}
    const mk=lej=>{const m=new T.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0});m.userData.u=u
      brumar(m,{clave:'ter'+lej,sinSol:true,previo:s=>{
        s.vertexShader=(lej?'attribute float aCl;varying float vCl;varying vec3 vNW;varying vec3 vP;\n':'uniform highp sampler2D tH;attribute vec3 aO;varying vec3 vP;\n')+s.vertexShader.replace('#include <begin_vertex>',lej?'vec3 transformed=position;vP=position;vCl=aCl;vNW=normal;':
         `ivec2 ce=ivec2(aO.xy+position.xz*aO.z);ivec2 mx=textureSize(tH,0)-1;ce=clamp(ce,ivec2(0),mx);float hh=texelFetch(tH,ce,0).r;float ba=0.;if(position.y>.5){int e=int(aO.z)*2;for(int k=0;k<4;k++){ivec2 o=k==0?ivec2(e,0):k==1?ivec2(-e,0):k==2?ivec2(0,e):ivec2(0,-e);ba=max(ba,hh-texelFetch(tH,clamp(ce+o,ivec2(0),mx),0).r);}ba=.25+aO.z*.35+ba*1.1;}vec3 transformed=vec3(uMap.x+float(ce.x)*${CEL},hh-ba,uMap.y+float(ce.y)*${CEL});vP=transformed;`).replace('#include <beginnormal_vertex>',lej?'vec3 objectNormal=normal;':'vec3 objectNormal=vec3(0.,1.,0.);')
        if(!lej)s.vertexShader='uniform vec4 uMap;\n'+s.vertexShader
        s.fragmentShader=(lej?'#define LEJOS\nvarying float vCl;varying vec3 vNW;\n':'')+s.fragmentShader.replace('void main() {',GLSL+'void main() {').replace('#include <map_fragment>',FRAG_COL).replace('#include <roughnessmap_fragment>','float roughnessFactor=ro;').replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(nF,0.)).xyz);').replace('#include <clipping_planes_fragment>','')}});return m}
    // baldosas con niveles de detalle
    const BC=80;this.bal=[];const cx=Math.ceil((nx-1)/BC),cz=Math.ceil((nz-1)/BC);for(let j=0;j<cz;j++)for(let i=0;i<cx;i++){let lo=1e9,hi=-1e9;for(let b=0;b<=BC;b+=8)for(let a=0;a<=BC;a+=8){const h=t.h[Math.min(nz-1,j*BC+b)*nx+Math.min(nx-1,i*BC+a)];lo=Math.min(lo,h);hi=Math.max(hi,h)}const bx=new T.Box3(new T.Vector3(t.x0+i*16,lo-2,t.z0+j*16),new T.Vector3(t.x0+i*16+16,hi+1,t.z0+j*16+16));this.bal.push({i,j,bx,c:bx.getCenter(new T.Vector3())})}
    this.niv=[];const mt=mk(0);[1,2,4,8,16].forEach((p,l)=>{const n=BC/p,V=[],I=[];const id=(a,b)=>b*(n+1)+a;for(let b=0;b<=n;b++)for(let a=0;a<=n;a++)V.push(a,0,b);for(let b=0;b<n;b++)for(let a=0;a<n;a++)I.push(id(a,b),id(a,b+1),id(a+1,b),id(a+1,b),id(a,b+1),id(a+1,b+1))
      let k=V.length/3;const fal=(f,inv)=>{const s=k;for(let q=0;q<=n;q++){const[a,b]=f(q);V.push(a,1,b);k++}for(let q=0;q<n;q++){const A=id(...f(q)),B=id(...f(q+1)),c=s+q,e=s+q+1;inv?I.push(A,B,c,B,e,c):I.push(A,c,B,B,c,e)}}
      fal(q=>[q,0],true);fal(q=>[q,n],false);fal(q=>[0,q],false);fal(q=>[n,q],true)
      const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(V,3));g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(V.length).fill(0).map((_,i)=>i%3===1?1:0),3));g.setIndex(I);const o=new T.InstancedBufferAttribute(new Float32Array(this.bal.length*3),3);o.setUsage(T.DynamicDrawUsage);g.setAttribute('aO',o);g.instanceCount=0;const m=new T.Mesh(g,mt);m.frustumCulled=false;m.receiveShadow=true;this.g.add(m);this.niv.push({g,o,p,m})})
    this.lejano(mk(1));this.cielo();this.utileria(ren);this.cola=[]
  }
  norEn(i,j,N){const t=this.t,nx=t.nx,nz=t.nz,H=t.h,a=H[j*nx+Math.max(0,i-1)]-H[j*nx+Math.min(nx-1,i+1)],b=H[Math.max(0,j-1)*nx+i]-H[Math.min(nz-1,j+1)*nx+i],l=1/Math.sqrt(a*a+b*b+4*CEL*CEL);N[(j*nx+i)*2]=(a*l*.5+.5)*255+.5;N[(j*nx+i)*2+1]=(b*l*.5+.5)*255+.5}
  lejano(m){const t=this.t,R=1500,ej=(a,n)=>{const v=[];const A=a/2;let r=0,p=6;for(let i=-A;i<=A+.01;i+=8)v.push(i);let x=A;while(x<R){x+=p;p*=1.16;v.push(x);v.unshift(-x)}return v},X=ej(t.W),Z=ej(t.D),n=X.length,k=Z.length,V=new Float32Array(n*k*3),C=new Float32Array(n*k),I=[],A=t.W/2-.5,B=t.D/2-.5
    for(let j=0;j<k;j++)for(let i=0;i<n;i++){const x=X[i],z=Z[j],e=t.lejos(x,z),o=j*n+i;const bor=Math.abs(x)<=A+1&&Math.abs(z)<=B+1;V[o*3]=x;V[o*3+1]=e[0]-(bor&&(Math.abs(x)<A-7&&Math.abs(z)<B-7)?30:bor?.25:0);V[o*3+2]=z;C[o]=e[1]}
    for(let j=0;j<k-1;j++)for(let i=0;i<n-1;i++){const x=(X[i]+X[i+1])/2,z=(Z[j]+Z[j+1])/2;if(Math.abs(x)<A&&Math.abs(z)<B)continue;const o=j*n+i;I.push(o,o+n,o+1,o+1,o+n,o+n+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(V,3));g.setAttribute('aCl',new T.BufferAttribute(C,1));g.setIndex(I);g.computeVertexNormals();const q=new T.Mesh(g,m);q.frustumCulled=false;this.g.add(q)
    // cose el borde fino con el lejano: sin esto se ve cielo entre los dos en las paredes altas
    const nx=t.nx,nz=t.nz,cv=[],cn=[],cc=[],ci=[];const far=(x,z)=>t.lejos(x,z);for(const l of[0,1,2,3]){const h=l<2,nn=h?nx:nz;let pr=-1;for(let e=0;e<nn-1+3;e+=3){const u=Math.min(e,nn-1),i=h?u:l===2?0:nx-1,j=h?(l===0?0:nz-1):u,x=t.x0+i*CEL,z=t.z0+j*CEL,al=t.h[j*nx+i],w=h?x:z,k0=Math.floor(w/8)*8,f=(w-k0)/8,L=h?t.W/2:t.D/2,c0=Math.max(-L,Math.min(L,k0)),c1=Math.max(-L,Math.min(L,k0+8)),a0=far(h?c0:x,h?z:c0),a1=far(h?c1:x,h?z:c1),y=a0[0]+(a1[0]-a0[0])*f-.25;const o=(j*nx+i)*2,nxx=this.nor[o]/127.5-1,nzz=this.nor[o+1]/127.5-1,ny=Math.sqrt(Math.max(.02,1-nxx*nxx-nzz*nzz)),k=cv.length/3;cv.push(x,Math.max(al,y)+.02,z,x,Math.min(al,y)-.6,z);cn.push(nxx,ny,nzz,nxx,ny,nzz);cc.push(a0[1],a0[1]);if(pr>=0)ci.push(pr,pr+1,k,k,pr+1,k+1,pr,k,pr+1,k,k+1,pr+1);pr=k;if(u===nn-1)break}}
    const g2=new T.BufferGeometry();g2.setAttribute('position',new T.Float32BufferAttribute(cv,3));g2.setAttribute('normal',new T.Float32BufferAttribute(cn,3));g2.setAttribute('aCl',new T.Float32BufferAttribute(cc,1));g2.setIndex(ci);const q2=new T.Mesh(g2,m);q2.frustumCulled=false;this.g.add(q2)}
  cielo(){const t=this.r['cielo_'+this.def.id],m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,uniforms:{t:{value:t},g:{value:new T.Vector3(...(this.def.sal?[.62,.56,.55]:this.def.noche?[.05,.03,.02]:[.55,.26,.15]))},uSol:U.uSol,gi:{value:((this.def.sol.cielo??this.def.sol.az)-this.def.sol.az)/360},noche:{value:this.def.noche?1:0}},vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader:`varying vec3 d;uniform sampler2D t;uniform vec3 g,uSol;uniform float noche,gi;void main(){vec3 r=normalize(d);float el=asin(clamp(r.y,-1.,1.))*57.2958;vec2 q=vec2(fract(.5+atan(r.z,r.x)/6.2831853-gi),(90.-el)/94.);vec2 dx=dFdx(q),dy=dFdy(q);if(abs(dx.x)>.5)dx.x=0.;if(abs(dy.x)>.5)dy.x=0.;vec3 e=textureGrad(t,vec2(q.x,min(q.y,.995)),dx,dy).rgb;e*=e;e=min(e,.985);vec3 c=e/(1.-e);if(el<-3.)c=mix(c,g,smoothstep(-3.,-12.,el));float s=max(dot(r,uSol),0.);c+=(1.-noche)*vec3(1.,.82,.6)*(smoothstep(.99994,.99998,s)*120.+pow(s,900.)*2.2+pow(s,60.)*.35);gl_FragColor=vec4(c,1.);}`})
    this.dom=new T.Mesh(new T.SphereGeometry(10,32,20),m);this.dom.renderOrder=-10;this.dom.frustumCulled=false;this.g.add(this.dom)}
  entorno(ren){const p=new T.PMREMGenerator(ren),e=new T.Scene();const c=this.dom.clone();e.add(c);const r=p.fromScene(e,0,.1,100);this.e.environment=r.texture;this.e.environmentIntensity=this.a.env;p.dispose();this.env=r}
  // ---- utileria
  mat(op={}){const m=new T.MeshStandardMaterial({vertexColors:false,roughness:1,metalness:0,side:op.dos?T.DoubleSide:T.FrontSide,map:op.map||null});m.userData.u={uDin:{value:new T.Vector4()},uEx:{value:0},uEm:{value:op.em||0}}
    return brumar(m,{clave:'ut'+(op.k||'')+(op.map?'m':''),previo:s=>{s.vertexShader='attribute vec4 aC,aM;varying vec4 vC;varying vec3 vMm;uniform float uT;'+(op.vc||'')+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvC=aC;vMm=aM.rgb;'+(op.v||''))
      s.fragmentShader='varying vec4 vC;varying vec3 vMm;uniform float uEm;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=pow(vC.rgb,vec3(2.2));'+(op.f||'')).replace('#include <roughnessmap_fragment>','float roughnessFactor=vMm.g;').replace('#include <metalnessmap_fragment>',op.sinM?'float metalnessFactor=0.;':'float metalnessFactor=vMm.b;').replace('#include <aomap_fragment>','gAo*=vMm.r;'+`reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=gAo;`)}})}
  inst(g,mat,L,{som=true,col,extra}={}){const m=new T.InstancedMesh(g,mat,L.length),q=new T.Object3D();L.forEach((e,i)=>{q.position.set(e.x,e.y,e.z);q.rotation.set(e.rx||0,e.ry||0,e.rz||0);q.scale.setScalar(e.s||1);if(e.sy)q.scale.y*=e.sy;q.updateMatrix();m.setMatrixAt(i,q.matrix);if(e.c)m.setColorAt(i,e.c)});m.castShadow=som;m.receiveShadow=true;m.frustumCulled=false;this.g.add(m);return m}
  // divide en celdas para descartar por distancia y vista
  sembrar(g,mat,L,op={}){const C=new Map();for(const e of L){const k=(e.x/40|0)+','+(e.z/40|0);(C.get(k)||C.set(k,[]).get(k)).push(e)}for(const l of C.values()){const m=this.inst(g,mat,l,op);m.computeBoundingSphere();m.frustumCulled=true;(this.celdas||(this.celdas=[])).push({m,c:m.boundingSphere.center,r:m.boundingSphere.radius,d:(op.dist||160)*this.cal.dist,sd:op.som===false?0:42})}}
  utileria(){const p=this.t.p,t=this.t,d=this.def,R=this.r.props,r=rng(d.semilla),L=p.L,W=p.w/2,alt=(x,z)=>t.alt(x,z),en=(s,q)=>{const e=p.en(s,q);e.y=alt(e.x,e.z);return e}
    const libre=(x,z,m)=>{let b=1e9;for(let i=0;i<p.N;i+=3){const e=(p.x[i]-x)**2+(p.z[i]-z)**2;if(e<b)b=e}return b>m*m},enTajo=(x,z)=>t.tajo(x,z)>.05,plano=(x,z)=>{const n=t.normal(x,z,{},1);return n.y>.9}
    this.vallas(en,W);const veg=this.mat({k:'veg',dos:true,v:'float vv=position.y*position.y;vec3 ip=vec3(0.);\n#ifdef USE_INSTANCING\nip=instanceMatrix[3].xyz;\n#endif\ntransformed.x+=sin(uT*2.3+ip.x*.7+position.z*3.)*.035*vv*uVto;transformed.z+=sin(uT*3.1+ip.z*.6)*.02*vv*uVto;',vc:'uniform float uVto;'}),fijo=this.mat({k:'fijo'})
    const cer=[],jar=[],pie=[];const nJ=(d.sal?0:260)*this.cal.veg|0,nC=(d.sal?0:90)*this.cal.veg|0
    for(let q=0;q<9000&&(cer.length<nC||jar.length<nJ);q++){const x=(r()-.5)*(t.W-10),z=(r()-.5)*(t.D-10);if(!libre(x,z,W+6.5)||!plano(x,z)||enTajo(x,z))continue;const e={x,z,y:alt(x,z)-.05,ry:r()*6.28,s:.6+r()*.8};if(jar.length<nJ)jar.push(e);else{e.s=.6+r()*.55;cer.push(e)}}
    this.sembrar(R.cardon0,fijo,cer.filter((_,i)=>i%2),{dist:190});this.sembrar(R.cardon1,fijo,cer.filter((_,i)=>!(i%2)),{dist:190});this.sembrar(R.jarilla0,veg,jar.filter((_,i)=>i%2),{dist:75});this.sembrar(R.jarilla1,veg,jar.filter((_,i)=>!(i%2)),{dist:75})
    // piedras
    const ic=new T.IcosahedronGeometry(1,1),pa=ic.attributes.position;for(let i=0;i<pa.count;i++){const k=1+.45*perlin(pa.getX(i)*1.7+pa.getZ(i),pa.getY(i)*1.7,5);pa.setXYZ(i,pa.getX(i)*k*1.15,pa.getY(i)*k*.7,pa.getZ(i)*k)}ic.computeVertexNormals();const nc=pa.count;const cc=d.sal?[214,200,186]:[138,74,48];ic.setAttribute('aC',new T.BufferAttribute(new Uint8Array(nc*4).map((_,i)=>i%4<3?cc[i%4]:255),4,true));ic.setAttribute('aM',new T.BufferAttribute(new Uint8Array(nc*4).map((_,i)=>[230,240,0,0][i%4]),4,true))
    for(let q=0;q<(d.sal?150:900)*this.cal.veg;q++){const x=(r()-.5)*(t.W-6),z=(r()-.5)*(t.D-6);if(!libre(x,z,W+1.6)||enTajo(x,z))continue;const s=.06+.5*r()**3.5;pie.push({x,z,y:alt(x,z)+s*.1,ry:r()*6,rx:r()*.5,s})}this.sembrar(ic,fijo,pie,{dist:80,som:true})
    // fardos y gomas en curvas, banderas en los labios
    const far=[],gom=[],ban=[]
    for(const {tipo,x,y,z,tx,tz} of protecciones(t).curvas){
      if(tipo==='fardo')far.push({x,y,z,ry:-Math.atan2(tz,tx)+(r()-.5)*.2,s:1.05})
      else gom.push({x,y,z,ry:r()*6,s:1})
    }
    this.sembrar(R.fardo,fijo,far,{dist:120});this.sembrar(R.gomas,fijo,gom,{dist:120});const col=['#00a5a8','#ff5a36','#f2b705','#f1eee6'].map(hx)
    for(const a of p.saltos||[])for(const q of[-1,1]){const e=en(a.lip-1,q*(W+1.7));ban.push({x:e.x,z:e.z,y:e.y-.1,ry:-Math.atan2(e.tz,e.tx)+(q>0?0:3.14),s:1,c:col[1]})}
    for(let i=0;i<7;i++)for(const q of[-1,1]){const e=en(16+i*8,q*(W+1.9));ban.push({x:e.x,z:e.z,y:e.y-.1,ry:-Math.atan2(e.tz,e.tx)+(q>0?0:3.14),s:1.05,c:col[i%3]})}
    this.sembrar(R.bandera,this.mat({k:'ban',dos:true,vc:'uniform float uVto;',v:'float fl=step(.1,aC.a);transformed.z+=fl*sin(uT*7.-position.x*6.+position.y*2.)*.09*position.x*(1.+uVto*.4);',f:'\n#ifdef USE_COLOR\nif(vC.a>.1)diffuseColor.rgb=vColor;\n#endif\n'}),ban,{dist:150})
    this.arco(en,36);prepararArco(this,en);this.labios(en);if(d.noche)this.torres(en,W);if(d.id!=='salina')this.carpas(en,r)
    this.publico(en,W,r)}
  vallas(en,W){const p=this.t.p,P=[],Uv=[],I=[],N=[],post=[],tj=p.tj;let n=0
    for(const {a,b,i,d,dx,dz,l} of protecciones(this.t).vallas){
        const q=Math.sign(d),v=(i*5+(q>0?3:0))%8,m=6
        post.push(a)
        for(let e=0;e<=m;e++)for(let h=0;h<=2;h++){const f=e/m,x=a.x+dx*f,z=a.z+dz*f,y=mix(a.y,b.y,f)+.16+h*.5-Math.sin(f*Math.PI)*.05*h/2;P.push(x,y,z);const u=q>0?1-f:f;Uv.push(u,(v+1-h/2*.985-.008)/8);N.push(-dz/l*q*-1,0,dx/l*q*-1);if(e<m&&h<2){const o=n+e*3+h;I.push(o,o+3,o+1,o+1,o+3,o+4)}}n+=(m+1)*3}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(Uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);const c=P.length/3;g.setAttribute('aC',new T.BufferAttribute(new Uint8Array(c*4).fill(255),4,true));g.setAttribute('aM',new T.BufferAttribute(new Uint8Array(c*4).map((_,i)=>[235,165,0,0][i%4]),4,true))
    const m=new T.Mesh(g,this.mat({k:'val',dos:true,map:this.r.ban,vc:'uniform float uVto;',v:'transformed+=normal*sin(uT*5.+position.x*1.7+position.z*1.3)*.03*(1.+uVto);if(dot(cameraPosition-(modelMatrix*vec4(position,1.)).xyz,normal)<0.)vMapUv.x=1.-vMapUv.x;'}));m.castShadow=m.receiveShadow=true;m.frustumCulled=false;this.g.add(m)
    const cy=new T.CylinderGeometry(.03,.03,1.5,6);const k=cy.attributes.position.count;cy.setAttribute('aC',new T.BufferAttribute(new Uint8Array(k*4).map((_,i)=>[222,216,204,255][i%4]),4,true));cy.setAttribute('aM',new T.BufferAttribute(new Uint8Array(k*4).map((_,i)=>[230,150,0,0][i%4]),4,true));this.sembrar(cy,this.mat({k:'fijo'}),post.map(a=>({x:a.x,z:a.z,y:a.y+.6})),{dist:90})
    // cinta del desvio
    if(tj){const Q=[],J=[];let c0=0;for(const D of[-11.4,-17]){let pr=false;for(let s=tj.s-34;s<=tj.s+tj.largo+22;s+=2){const e=en(s,mix(-W-2.9,D,sstep(tj.s-40,tj.s-14,s)*(1-sstep(tj.s+tj.largo+6,tj.s+tj.largo+24,s))));Q.push(e.x,e.y+.62,e.z,e.x,e.y+.7,e.z);if(pr)J.push(c0-2,c0-1,c0,c0-1,c0+1,c0);pr=true;c0+=2}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(Q,3));g.setIndex(J);g.computeVertexNormals();const m=brumar(new T.MeshStandardMaterial({color:0xff5a36,side:T.DoubleSide,roughness:.6}),{clave:'cinta'});const q=new T.Mesh(g,m);q.frustumCulled=false;this.g.add(q)}}
  // cal coral sobre el labio: marca donde estirarse
  labios(en){const p=this.t.p,P=[],I=[],N=[];for(const a of p.saltos){const n=24,k=P.length/3;for(let i=0;i<=n;i++){const d=(i/n-.5)*(p.w-.4);for(const q of[0,1]){const e=en(a.lip-.36+q*.17+.03*Math.sin(i*2.3),d);P.push(e.x,e.y+.022,e.z);const m=this.t.normal(e.x,e.z,{},1);N.push(m.x??0,m.y,m.z??0)}if(i<n){const o=k+i*2;I.push(o,o+1,o+2,o+1,o+3,o+2)}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);const m=new T.Mesh(g,brumar(new T.MeshStandardMaterial({color:0xe85a38,transparent:true,opacity:.82,depthWrite:false,roughness:1,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),{clave:'cal',previo:s=>{
      // Cal mezclada con el suelo en el labio del salto. Los granos dejan
      // asomar la pista y la marca se conserva a distancia.
      s.vertexShader='varying vec2 polvoUV;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n polvoUV=position.xz;')
      s.fragmentShader='varying vec2 polvoUV;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=polvoUV*64.;
        vec3 q=fract(floor(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);
        float arena=fract((q.x+q.y)*q.z);
        float cerca=1.-smoothstep(.6,2.4,length(fwidth(p)));
        float roce=.5+.25*sin(polvoUV.x*17.+polvoUV.y*9.)+.25*cos(polvoUV.y*14.);
        diffuseColor.a*=mix(.78,.15+.81*smoothstep(.06,.66,arena+.21*roce),cerca)*(.52+.48*roce);
        diffuseColor.rgb*=.85+.34*roce+.33*cerca*(arena-.5);
      `)
    }}));m.receiveShadow=true;m.frustumCulled=false;this.g.add(m)}
  arco(en,s){const p=this.t.p,e=en(s,0),W=p.w/2+4.2,H=6.6,q=[[-W,-.6],[-W,H*.72],[-W+1.3,H],[W-1.3,H],[W,H*.72],[W,-.6]].map(([a,b])=>new T.Vector3(e.x-e.tz*a,e.y+b,e.z+e.tx*a)),cu=new T.CatmullRomCurve3(q,false,'catmullrom',.08),g=new T.TubeGeometry(cu,60,.64,18);const k=g.attributes.position.count;g.setAttribute('aC',new T.BufferAttribute(new Uint8Array(k*4).map((_,i)=>[0,165,168,255][i%4]),4,true));g.setAttribute('aM',new T.BufferAttribute(new Uint8Array(k*4).map((_,i)=>[255,110,0,0][i%4]),4,true));const m=new T.Mesh(g,this.mat({k:'fijo'}));m.castShadow=m.receiveShadow=true;this.g.add(m)
    for(const f of[-1,1]){const w=W-1.7,g=new T.PlaneGeometry(w*2,1.05),k=4;const uv=g.attributes.uv;for(let i=0;i<4;i++)uv.setY(i,f<0?(1-uv.getY(i))*.5:.5+(1-uv.getY(i))*.5);g.setAttribute('aC',new T.BufferAttribute(new Uint8Array(16).fill(255),4,true));g.setAttribute('aM',new T.BufferAttribute(new Uint8Array(16).map((_,i)=>[255,130,0,0][i%4]),4,true));const m=new T.Mesh(g,this.mat({k:'arc',map:this.r.arcos}));m.position.set(e.x+e.tx*.67*f,e.y+H,e.z+e.tz*.67*f);m.lookAt(m.position.x+e.tx*f,m.position.y,m.position.z+e.tz*f);this.g.add(m)}this.metaS=s}
  torres(en,W){const p=this.t.p,L=[];this.focos=[];const n=9;for(let i=0;i<n;i++){const s=(i+.35)*p.L/n,q=i%2?1:-1,e=en(s,q*(W+7)),a=en(s+4,0);L.push({x:e.x,z:e.z,y:e.y-.3,ry:-Math.atan2(a.z-e.z,a.x-e.x),s:1.15});this.focos.push({p:new T.Vector3(e.x,e.y+12,e.z),a:new T.Vector3(a.x,a.y,a.z),c:q>0?0xffdcae:0xd2e6ff})}
    this.inst(this.r.props.torre,this.mat({k:'torre',f:'if(vC.a>.1){diffuseColor.rgb=vec3(1.);totalEmissiveRadiance+=vec3(1.,.93,.82)*14.;}'}),L);this.sp=[];for(let i=0;i<4;i++){const l=new T.SpotLight(0xffffff,0,95,.82,.75,1.35);this.g.add(l,l.target);this.sp.push(l)}}
  carpas(en,r){const L=[],c=['#f1eee6','#00a5a8','#ff5a36','#f2b705'].map(hx),P=[],add=(a,b,c)=>P.push(...a,...b,...c),h=2.2,q=[[-2.2,h,-2.2],[2.2,h,-2.2],[2.2,h,2.2],[-2.2,h,2.2]],z=[0,3.4,0],b=q.map(v=>[v[0],1.85,v[2]]);for(let i=0;i<4;i++){const j=(i+1)%4;add(q[j],q[i],z);add(q[i],q[j],b[i]);add(b[i],q[j],b[j]);const v=q[i],w=.06;add([v[0]-w,0,v[2]],[v[0]+w,0,v[2]],[v[0],2,v[2]]);add([v[0],0,v[2]-w],[v[0],0,v[2]+w],[v[0],2,v[2]])}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.computeVertexNormals();const k=P.length/3;g.setAttribute('aC',new T.BufferAttribute(new Uint8Array(k*4).fill(255),4,true));g.setAttribute('aM',new T.BufferAttribute(new Uint8Array(k*4).map((_,i)=>[255,180,0,0][i%4]),4,true))
    for(let i=0;i<22;i++){const e=en(4+(i%11)*7,(i<11?1:1)*(this.t.p.w/2+13+(i/11|0)*8)+(r()-.5));const dd=this.t.p.loc(e.x,e.z,{i:-1});if(Math.abs(dd.d)<this.t.p.w/2+8)continue;L.push({x:e.x,z:e.z,y:e.y,ry:-Math.atan2(e.tz,e.tx)+(r()-.5)*.1,c:c[i%4]})}equiparBoxes(this,L);this.sembrar(g,this.mat({k:'carpa',dos:true,f:'\n#ifdef USE_COLOR\ndiffuseColor.rgb=vColor;\n#endif\n'}),L,{dist:220})}
  publico(en,W,r){const p=this.t.p,R=this.r.props,cs=['#f1eee6','#c93a2b','#2c6e9b','#f2b705','#1b1e24','#5a8f4e','#e07b39','#86b7d6','#7a3f86','#d9cdb8'],cp=['#2f3f5c','#1c1e23','#6b6455','#4d5b74','#8c7a5c'],ck=['#c98f6b','#a86f4f','#7d4c35','#deb08e','#b97f5d'],cg=['#17130f','#3a2618','#c93a2b','#f1eee6','#1c2c4a','#5c4630'];const Z=[];const zona=(a,b,q,n,f)=>{for(let i=0;i<n;i++){const s=a+(b-a)*r(),fi=r()*f|0,e=en(s,q*(W+4.1+fi*.85+r()*.35));const o=p.loc(e.x,e.z,{i:-1});if(Math.abs(o.d)<W+3.4||this.t.tajo(e.x,e.z)>.05||Z.some(b=>(b.x-e.x)**2+(b.z-e.z)**2<.46))continue;Z.push({...e,a:Math.atan2(-(en(s,0).z-e.z),en(s,0).x-e.x)+(r()-.5)*.5})}}
    const m=this.cal.pub;zona(10,80,1,70*m,3);zona(14,70,-1,46*m,2);for(const a of p.saltos||[]){zona(a.lip-6,a.fin+16,1,34*m,3);zona(a.lip-2,a.fin+14,-1,26*m,2)}
    const por=[[],[],[],[],[],[]];for(const z of Z)por[r()*6|0].push(z);this.pub=[];const mt=this.pubM=new T.MeshStandardMaterial({roughness:.85});mt.userData.u={uHe:{value:new T.Vector3()},uEx:{value:0},uSu:{value:0}}
    const dep=animarTribuna(mt)
    por.forEach((l,k)=>{const C=new Map(),hincha=vestir(R['per'+k],k);for(const z of l){const q=(z.x/48|0)+','+(z.z/48|0);(C.get(q)||C.set(q,[]).get(q)).push(z)}for(const z of C.values()){const g=new T.InstancedBufferGeometry().copy(hincha);const me=this.inst(g,mt,z.map(e=>({x:e.x,z:e.z,y:e.y-.03,ry:e.a,s:.89+r()*.22,sy:.94+.12*Math.sin(e.x*19+e.z)})),{});me.customDepthMaterial=dep;const A=n=>new Float32Array(z.length*n),a=[A(3),A(3),A(3),A(3)],f=A(1);z.forEach((_,i)=>{[cs,cp,ck,cg].forEach((c,j)=>hx(c[r()*c.length|0]).toArray(a[j],i*3));f[i]=r()});a.forEach((x,j)=>g.setAttribute('i'+(j+1),new T.InstancedBufferAttribute(x,3)));g.setAttribute('iF',new T.InstancedBufferAttribute(f,1));me.computeBoundingSphere();me.frustumCulled=true;this.celdas.push({m:me,c:me.boundingSphere.center,r:me.boundingSphere.radius,d:200*this.cal.dist,sd:30})}});this.nPub=Z.length}
  // ---- por cuadro
  cuadro(cam,dt,foco){const F=this._f||(this._f=new T.Frustum()),M=this._m||(this._m=new T.Matrix4());M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);F.setFromProjectionMatrix(M);const c=cam.position,D=this.cal.lod,n=[0,0,0,0,0]
    for(const b of this.bal){if(!F.intersectsBox(b.bx))continue;const dx=Math.max(0,Math.abs(c.x-b.c.x)-8),dz=Math.max(0,Math.abs(c.z-b.c.z)-8),d=Math.hypot(dx,dz,Math.max(0,c.y-b.bx.max.y));let l=d<D?0:d<D*2.6?1:d<D*6?2:d<D*12?3:4;l=Math.max(l,this.cal.lod0);const N=this.niv[l];N.o.setXYZ(n[l]++,b.i*80,b.j*80,N.p)}
    this.niv.forEach((N,l)=>{N.g.instanceCount=n[l];N.m.visible=n[l]>0;if(n[l]){N.o.clearUpdateRanges?.();N.o.addUpdateRange?.(0,n[l]*3);N.o.needsUpdate=true}})
    for(const q of this.celdas){const d=Math.hypot(c.x-q.c.x,c.z-q.c.z)-q.r;q.m.visible=d<q.d;q.m.castShadow=q.sd>0&&foco&&Math.hypot(foco.x-q.c.x,foco.z-q.c.z)-q.r<q.sd}
    this.dom.position.copy(c);if(this.sp&&foco){const o=this.focos.map(f=>[f,f.a.distanceToSquared(foco)]).sort((a,b)=>a[1]-b[1]);this.sp.forEach((l,i)=>{const f=o[i][0];l.position.copy(f.p);l.target.position.copy(f.a);l.target.updateMatrixWorld();l.color.set(f.c);l.intensity=i<4?745*(1-sstep(35,75,Math.sqrt(o[i][1]))):0})}}
  // sube a la GPU solo el rectangulo tocado por una rueda
  subir(ren){const gl=ren.getContext(),nx=this.t.nx;let k=0;while(this.cola.length&&k<6){const[i0,j0,n]=this.cola.shift();k++;const h=new Float32Array(n*n),m=new Uint8Array(n*n*4),q=n+2,w=new Uint8Array(q*q*2);for(let j=0;j<n;j++){const o=(j0+j)*nx+i0;h.set(this.t.h.subarray(o,o+n),j*n);m.set(this.t.mask.subarray(o*4,(o+n)*4),j*n*4)}for(let j=0;j<q;j++)for(let i=0;i<q;i++){this.norEn(i0-1+i,j0-1+j,this.nor);const o=((j0-1+j)*nx+i0-1+i)*2;w[(j*q+i)*2]=this.nor[o];w[(j*q+i)*2+1]=this.nor[o+1]}
      const P=(t,x,y,n,f,ty,d)=>{const g=ren.properties.get(t).__webglTexture;if(!g)return;ren.state.bindTexture(gl.TEXTURE_2D,g);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,n,n,f,ty,d)};P(this.tH,i0,j0,n,gl.RED,gl.FLOAT,h);P(this.tM,i0,j0,n,gl.RGBA,gl.UNSIGNED_BYTE,m);P(this.tN,i0-1,j0-1,q,gl.RG,gl.UNSIGNED_BYTE,w)}if(this.cola.length>60)this.cola.splice(0,this.cola.length-60)}
  soltar(){this.e.remove(this.g);const mats=new Set();this.g.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.customDepthMaterial)mats.add(o.customDepthMaterial);if(o.isMesh&&o.material)mats.add(o.material);if(o.isMesh&&!o.geometry.userData.fija){if(!Object.values(this.r.props).includes(o.geometry))o.geometry.dispose()}});for(const m of mats)m.dispose();for(const t of[this.tH,this.tN,this.tM,this.tL,this.tSt,this.tEje])t.dispose();this.env?.dispose()}
}
