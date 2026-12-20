// Agrega al terreno roca con relieve por paralaje, arena rastrillada con
// pisadas, cáusticas bajo el agua y una malla fina alrededor de la cámara.
import * as T from 'three'
import {st} from './estado.mjs'

export function courseUniforms(c){
 const p=c.pal,v=k=>new T.Vector3(...p[k])
 return {uPal:{value:['rough','dry','cut','fair','green','sand','dirt','rock','canopy'].map(v)},uGrassy:{value:c.grassy},uSea:{value:c.sea??-999},uStrata:{value:c.strata},uForest:{value:c.forest}}
}

const FUN=`
float gpRockM=0.,gpRockRelief=0.,gpSandRelief=0.,gpCaustic=0.,gpDepth=0.; vec3 gpX=vec3(0.),gpY=vec3(0.);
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
// Hilera de pisadas que cruza cada búnker.
float gpFoot(vec2 p,vec2 c,float seed){
 float an=seed*2.4; vec2 d=vec2(cos(an),sin(an)),q=p-c; float u=dot(q,d),v=dot(q,vec2(-d.y,d.x))-.9*sin(u*.3+seed);
 float k=floor(u/.36),s=mod(k,2.)*2.-1.; vec2 e=vec2(u-(k+.5)*.36,v-s*.1); e.x+=e.y*s*.18;
 float w=.045+.012*smoothstep(-.1,.12,e.x); float r=length(e/vec2(.145,w));
 return 1.-smoothstep(.72,1.06,r)-.4*(smoothstep(1.,1.12,r)-smoothstep(1.16,1.42,r));
}
float gpSandH(vec2 p,vec2 c,float seed){
 vec4 n=textureGrad(uNoise,p/9.3,gpX.xz/9.3,gpY.xz/9.3);
 float rake=.5+.5*sin(dot(p,vec2(.83,.55))*26.+n.r*9.+sin(p.x*.9)*2.);
 float foot=gpFoot(p,c,seed);
 return (rake*.3+textureGrad(uNoise,p/.5,gpX.xz/.5,gpY.xz/.5).g*.28)*(1.-clamp(foot,0.,1.))+.5-foot*.5;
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
  if(S.sand>.02&&uFar<.5&&dC<45.){
   float bd=1e9; vec2 bc=vec2(0.); float bs=0.;
   for(int i=0;i<NBUNK;i++){if(i>=uNBunk)break; float d=distance(P,uBunkA[i].xy); if(d<bd){bd=d;bc=uBunkA[i].xy;bs=uBunkB[i].y;}}
   vec2 q=P; float h=gpSandH(q,bc,bs),deep=.028;
   vec2 sl=Vw.xz/max(Vw.y,.16)*deep;
   for(int i=1;i<6;i++){float d=float(i)/5.; if(1.-h<=d)break; q=P-sl*d; h=gpSandH(q,bc,bs);}
   float k=S.sand*(1.-smoothstep(22.,45.,dC)); gpSandRelief=h*.03*k;
   alb*=mix(1.,.66+.5*h,k);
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
  const r=(a,b)=>{if(!s.fragmentShader.includes(a))throw Error('Suelo: falta '+a.slice(0,40));s.fragmentShader=s.fragmentShader.replace(a,()=>b)}
  r('void main() {',FUN+'void main() {');r('GP_GROUND',GROUND)
  r('normal = normalize(normal + mat3(viewMatrix) * vec3(dn.x, 0.0, dn.y));',`dn*=1.-gpRockM;
   normal=normalize(normal+mat3(viewMatrix)*vec3(dn.x,0.,dn.y));
   float relief=gpRockRelief*gpRockM+gpSandRelief${opts.near?'+vDisp':''};
   if(uFar<.5&&length(cameraPosition-vWPos)<160.)normal=gpBump(normal,-vViewPosition,relief);`)
  r('reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);',`reflectedLight.directDiffuse *= mix(1.0, ao, 0.35);
   reflectedLight.directDiffuse *= 1.+gpCaustic*3.2;`)
  if(!opts.near)return
  Object.assign(s.uniforms,near)
  s.fragmentShader=s.fragmentShader.replace('varying vec3 vWPos;','varying vec3 vWPos; varying float vDisp;')
  const glsl=s.fragmentShader,a=glsl.indexOf('#define NSEG'),b=glsl.indexOf('vec4 nz(vec2 p'),field=glsl.slice(a,b).replaceAll('texture(uNoise,','textureLod(uNoise,').replace(/textureLod\(uNoise, p\/5\.0\)/g,'textureLod(uNoise, p/5.0, 0.)')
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
const near={uPatch:{value:new T.Vector4(0,0,15,0)},uBallP:{value:new T.Vector3()},uHeight:{value:null}}
let patch
export function nearPatch(mat,height){
 near.uHeight.value=height
 const n={high:230,med:150,low:0}[st.quality]??230;if(!n){patch=null;return null}
 const g=new T.PlaneGeometry(30,30,n,n);g.rotateX(-Math.PI/2)
 patch=new T.Mesh(g,mat);patch.frustumCulled=false;patch.receiveShadow=true;patch.name='relieveCercano';patch.userData.cell=30/n;return patch
}
export function movePatch(cam,dir,ball){
 if(!patch)return
 const c=patch.userData.cell,x=cam.x+dir.x*9,z=cam.z+dir.z*9
 near.uPatch.value.set(Math.round(x/c)*c,Math.round(z/c)*c,15,0);near.uBallP.value.copy(ball)
 patch.visible=cam.y-st.api.height(cam.x,cam.z)<14&&Math.max(Math.abs(x),Math.abs(z))<300
}
