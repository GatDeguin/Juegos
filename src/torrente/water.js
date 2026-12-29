import * as T from 'three'
import {rays} from './rays.js'
import {waves} from './waves.mjs'
import {waterfalls} from './falls.js'
import {grid,object} from './land.js'
import {atmosphere} from './air.js'
import {rng,centre,river,width,rocks,rough,cave,froth,smooth,lake,mix,falls} from './course.mjs'
export function turbulence(){
 const n=512,data=new Uint8Array(n*n*4),random=rng(29040)
 const noise=new Float32Array(n*n)
 for(let f=4;f<=256;f*=2){
  const row=new Float32Array(f*f).map(()=>random()-.5)
  const weight=.78*Math.pow(4/f,.68)
  for(let j=0;j<n;j++){
   const y=j*f/n,y0=Math.floor(y),a=y0*f,b=((y0+1)%f)*f
   const dy=smooth(0,1,y-y0)
   for(let i=0;i<n;i++){
    const x=i*f/n,x0=Math.floor(x),x1=(x0+1)%f,dx=smooth(0,1,x-x0)
    noise[i+j*n]+=weight*mix(mix(row[a+x0],row[a+x1],dx),mix(row[b+x0],row[b+x1],dx),dy)
   }
  }
 }
 const pack=v=>Math.max(0,Math.min(255,128+v*255))
 for(let i=0;i<n*n;i++){
  const j=i*4,x=i%n
  data[j]=pack(noise[i])
  data[j+1]=pack((noise[i-x+(x+1)%n]-noise[i])*14)
  data[j+2]=pack((noise[(i+n)%(n*n)]-noise[i])*14)
  data[j+3]=255*random()
 }
 const tex=new T.DataTexture(data,n,n,T.RGBAFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 return tex
}

export function water(U){
 U.nearestGate={value:new T.Vector4()}
 U.paddleWake={value:new T.Vector4(0,0,0,0)}
 const surface=new T.ShaderMaterial({
  uniforms:U,side:T.DoubleSide,
  vertexShader:waves+`
  attribute vec4 info;
  attribute vec3 swash;
  varying vec3 aroundRock;
  varying vec3 P;
  uniform vec4 wash,launchRing;
  varying float washFoam;
  varying vec2 hydraulics;
  varying vec2 waveTilt;
  varying vec4 crest;
  varying vec2 st;
  varying vec4 reflected;
  uniform sampler2D grain;
  uniform float time;
  uniform mat4 reflection;
  void main(){
   P=position;st=uv;aroundRock=swash;
   float t=time;
   vec2 q=st+vec2(0.,-t*3.5);
   float m=texture2D(grain,q*vec2(.119,.095)).r;
   float stationary=sin(st.y*1.27+sin(st.x*1.3+st.y*.35)*1.18+sin(st.y*2.37+st.x*.83)*.38+t*1.33);
   float ridge=sin(st.y*.72+st.x*.52+sin(st.x*1.84-st.y*.42)+t*1.62);
   float h=.186*stationary+.087*ridge+.36*(m-.5)+.047*sin(q.y*4.7+sin(st.x*3.5)*2.);
   float turbulence=info.x+.31*info.y;
   float jacobian;
   vec3 shift=swell(st,t,.16+1.04*info.x,jacobian);
   float phase=st.y*1.27+sin(st.x*1.3+st.y*.35)*1.18+sin(st.y*2.37+st.x*.83)*.38+t*1.33;
   vec2 standing=cos(phase)*(vec2(0.,1.27)+vec2(1.3,.35)*1.18*cos(st.x*1.3+st.y*.35)+vec2(.83,2.37)*.38*cos(st.y*2.37+st.x*.83));
   waveTilt=gradientWave+.186*turbulence*(1.+.64*h)*standing;
   float leeCalm=swash.z*smoothstep(.32,1.55,swash.y)*exp(-swash.x*swash.x*1.76);
   float bowLip=swash.z*exp(-pow(abs(length(swash.xy)-1.12)*3.5,2.))*(1.-smoothstep(-.31,.69,swash.y));
   float height=((h+.32*h*h)*turbulence+shift.y)*(1.-.41*leeCalm)+bowLip*.175;
   // Divergent bow wave on each tube. A detached pulse travels downstream
   // from the actual last impact and decays even after the raft has passed.
   vec2 local=st-wash.xy;
   float flank=abs(local.x);
   float strength=mix(wash.z,wash.w,step(0.,local.x));
   float bowWave=local.y-1.55+.55*flank*flank;
   float press=exp(-3.7*bowWave*bowWave-.23*flank*flank);
   vec2 pos=st-launchRing.xy;
   float age=launchRing.z;
   pos.y-=age*4.1;
   float arc=length(pos*vec2(1.,.83))-.82-5.4*age;
   float impulse=launchRing.w*exp(-age*2.1-arc*arc*.88);
   washFoam=press*strength+impulse;
   height+=press*strength*.23+impulse*.44*cos(3.7*arc);
   P.xz+=shift.xz;
   P.y+=height+info.y*.17;
   hydraulics=vec2(jacobian,max(.09,info.w+height));
   crest=vec4(height,info.y,info.x,info.z);
   reflected=reflection*vec4(P,1.);
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`,
  fragmentShader:atmosphere+`
  varying vec2 hydraulics;
  varying vec2 waveTilt;
  varying vec4 crest,reflected;
  varying vec3 aroundRock;
  varying vec3 P;
  varying vec2 st;
  uniform sampler2D grain,foam,mirror;
  uniform float time,reflections;
  varying float washFoam;
  uniform vec4 nearestGate,paddleWake;
  ${rays}
  void main(){
   float r=crest.z,eddy=crest.y;
   vec2 q=st*vec2(1.,.84)-vec2(0.,time*2.83);
   vec4 chop=texture2D(grain,q*.113);
   vec2 drift=.31*chop.gb+.42*chop.rr;
   vec4 rip=texture2D(grain,q*.427+.09*drift+vec2(time*.061,0.));
   vec4 micro=texture2D(grain,vec2(st.x+.08*time,st.y-time*1.7)*1.82+.31*rip.r);
   vec3 V=normalize(cameraPosition-P);
   vec3 n=normalize(cross(dFdx(P),dFdy(P)));
   if(n.y<0.)n=-n;
   // Analytic slope interpolated across triangles except on a steep
   // fall or around a displaced contact with a rock, paddle or hull.
   float planar=smoothstep(.72,.965,n.y)*(1.-clamp(aroundRock.z+washFoam,0.,1.));
   n=normalize(mix(n,normalize(vec3(-waveTilt.x,1.,waveTilt.y)),planar*.85));
   float dist=distance(P,cameraPosition);
   vec2 slope=(chop.gb-.5)*.61+(rip.gb-.5)*.52+(micro.gb-.5)*.29;
   n=normalize(n+vec3(slope.x,0.,slope.y)*(.37+r*.88));
   vec3 R=reflect(-V,n);
   vec3 sun=sunlight;
   float lit=sunAt(P,vec3(0.,1.,0.));
   float fres=pow(1.-max(0.,dot(V,n)),3.);
   float broad=texture2D(grain,st*.047).r;
   vec3 deep=mix(vec3(.008,.205,.239),vec3(.032,.544,.526),broad*.92+crest.x*.7);
   vec3 body=deep+vec3(.064,.19,.16)*(chop.r+crest.x);
   // Beer–Lambert extinction along the refracted path to the gravel bed.
   vec3 under=refract(-V,n,.751);
   float depth=hydraulics.y,travel=depth/max(.55,-under.y);
   vec2 bed=P.xz+under.xz*travel;
   vec3 trans=exp(-travel*vec3(.78,.31,.255));
   vec4 gravel=texture2D(grain,bed*.67);
   vec2 focus=bed*.48+slope*.08;
   float a=texture2D(grain,focus*.32+time*vec2(.06,.038)).r;
   float b=texture2D(grain,focus.yx*.42-vec2(.04,.027)*time).r;
   float caustic=pow(max(0.,1.-abs(a+b-.97)),24.);
   vec3 floorCol=vec3(.46,.61,.47)*(.45+gravel.r)+caustic*vec3(.54,.85,.66)*lit;
   float occlusion=1.;
   vec3 localReflection=vec3(-1.);
   bool tracing=rayMode>.5&&dist<65.;
   if(tracing){
    localRays(P,R,under,localReflection,floorCol,travel,occlusion);
    trans=exp(-travel*vec3(.78,.31,.255));
    lit*=occlusion;
   }
   body=mix(body,floorCol,trans);
   // Light transmitted through thin, forward-facing glacial crests.
   float thin=smoothstep(.03,.37,crest.x);
   float forward=pow(max(0.,dot(-V,normalize(sun-.38*n))),3.);
   body+=lit*thin*(.32+forward)*vec3(.035,.41,.32);
   float sparkle=max(0.,dot(R,sun));
   vec2 ref=reflected.xy/reflected.w*.5+.5;
   ref+=vec2(n.x*.092,n.z*.096)+slope*.036;
   vec3 env=pow(texture2D(mirror,clamp(ref,.002,.998)).rgb,vec3(.4545));
   vec3 atmosphere=texture2D(sky,vec2(.52+.35*R.x,.22+.63*max(0.,R.y))).rgb;
   float valid=reflections*smoothstep(0.,.1,min(min(ref.x,1.-ref.x),min(ref.y,1.-ref.y)));
   vec3 skyLight=mix(atmosphere,env,valid);
   float facet=clamp(length(fwidth(n))*.73,0.,.36);
   skyLight=mix(skyLight,mix(atmosphere,body,.38),facet);
   if(tracing&&R.y>-.18){
    vec3 reflectedColor=localReflection.r>=0.?localReflection:traceScene(P+.022*n,R,skyLight);
    skyLight=mix(skyLight,reflectedColor,.89*(1.-smoothstep(43.,65.,dist)));
   }
   vec3 col=mix(body,skyLight,(.19+.62*fres)*(.75+.25*n.y));
   col+=lit*vec3(1.,.95,.83)*(pow(sparkle,94.)*.73+pow(sparkle,460.)*2.6*(1.-2.*facet));
   col+=vec3(.36,.5,.52)*smoothstep(.78,1.,fres)*(.23+.74*r);
   // Wind scours the sheet below the falls. Rotate patches of current over
   // the deep pools to avoid downstream streaks continuing across still water.
   float pool=1.-smoothstep(.08,.54,r);
   vec2 curl=texture2D(grain,st*.021+vec2(.011,-.016)*time).rg-.5;
   vec2 spume=q+pool*vec2(curl.x*2.1,broad*1.14);
   vec2 fuv=(spume+drift*.86+rip.rr*.32)*vec2(.105,.137);
   float lace=texture2D(foam,fuv.yx).r;
   float bubbles=texture2D(foam,spume.yx*.23+drift*.16+vec2(.0,.044*time)).r;
   // Independent samples at the falls. Blending their values avoids
   // the large texture derivative caused by interpolating two UV frames.
   vec2 swirl=mat2(.63,.78,-.78,.63)*spume;
   float high=smoothstep(6.,18.,cameraPosition.y-P.y);
   float broken=texture2D(foam,swirl*vec2(.044,.063)+curl.x*.105).r;
   float boils=texture2D(grain,st*.024+time*vec2(.004,-.016)).r;
   lace=mix(lace,broken,high*.85);
   bubbles=mix(bubbles,broken*boils,high*.76);
   float breaking=1.-smoothstep(.67,.94,hydraulics.x);
   float mass=.51*eddy+.4*breaking+max(0.,crest.x*1.14)+r*(.34+1.28*(chop.r-.45)+.53*(rip.r-.5));
   float white=smoothstep(.63,1.32,mass+lace*.97+bubbles*.54+micro.a*.19);
   white=max(white,min(1.,(lace*.86+bubbles*.66)*(r+eddy)));
   vec3 froth=mix(vec3(.51,.76,.795),vec3(1.04,1.09,1.11),clamp(.44*mass+lace*.34+rip.r*.55,0.,1.));
   froth*=.77+.21*max(0.,dot(sun,n))+.1*micro.r;
   // Even a saturated breaker has transparent pockets between its filaments.
   // Advect the two scales with the current. Use smooth displacements so
   // the finest strands survive texture filtering close to the camera.
   float dense=smoothstep(.65,1.19,mass)*smoothstep(.68,.99,white);
   dense*=1.-smoothstep(12.,35.,dist);
   vec2 flow=q+.23*vec2(chop.r,rip.r)+.032*micro.rr;
   vec4 roll=texture2D(grain,flow*.57);
   float threads=texture2D(foam,flow.yx*vec2(.082,.112)).r;
   float beads=texture2D(foam,flow*vec2(.145,.117)+vec2(time*.029,roll.r*.042)).r;
   float filaments=.7*threads+.56*beads;
   float clump=.48*roll.r+.31*micro.r+.21*rip.r;
   float thickness=clump+.048*(mass-1.4)+.65*filaments+.14*bubbles;
   float gaps=1.-smoothstep(.557,.715,thickness);
   // Light scattered under a gap and the rough, glistening rims around it.
   float rim=dot(roll.gb-.5,vec2(.79,.61));
   // Microburbujas arrastradas por la corriente. Luz sobre el borde
   // superior y sombra por debajo de la lámina espumosa.
   vec2 filmCoord=flow*vec2(15.3,23.9)+.32*roll.gb;
   float definition=1.-smoothstep(.22,.93,length(fwidth(filmCoord)));
   vec2 disc=fract(filmCoord)-.5;
   float radiusFilm=.165+.21*micro.g;
   float ringFilm=abs(length(disc)-radiusFilm);
   float beadRim=(1.-smoothstep(.02,.084,ringFilm))*definition;
   float packet=beadRim*clamp(.85*white+.45*mass,0.,1.);
   froth*=1.+packet*(.17+.85*dot(disc,vec2(-.73,.68)));
   float underLight=smoothstep(.24,.76,threads+.41*roll.r)*(1.-white);
   col+=vec3(.012,.119,.132)*underLight*(.33+.67*lit)*smoothstep(.12,.73,r);
   col=mix(col,body*.82+vec3(.055,.115,.13),dense*.47);
   float channels=1.-smoothstep(.35,.77,broad*.65+roll.r*.18+clump*.26);
   white*=1.-dense*.78*gaps;
   white*=1.-.21*channels*(1.-.69*breaking)*(1.-smoothstep(.74,1.22,eddy));
   col*=mix(vec3(.68,.87,.96),vec3(1.08,1.01,.88),smoothstep(.16,.88,broad));
   froth*=1.+dense*(.55*filaments+.26*(clump-.5)+.38*rim-.128);
   float wake=smoothstep(.04,.94,eddy);
   float pack=smoothstep(.18,.81,broad*.41+chop.r*.28+rip.r*.27);
   float poolFoam=clamp(.016+.19*pack*pack+1.24*wake,0.,1.);
   white*=mix(1.,poolFoam,1.-smoothstep(.06,.61,r));
   // White collars at the waterline, with darker pools in the lee of rocks.
   float collar=wake*smoothstep(.61,.93,eddy)*(.43+.42*chop.r);
   white=max(white,pool*collar*smoothstep(.16,.74,threads+beads+.39*roll.r));
   col*=1.-.21*pool*wake*(1.-white);
   white*=1.-high*(.75-.54*smoothstep(.35,.74,boils))*(1.-.56*broken);
   white=max(white,smoothstep(.08,.81,washFoam)*clamp(.38+filaments+.43*roll.r,0.,1.));
   col=mix(col,froth,white)*(.59+.41*occlusion);
   // Pareja de remolinos de signo opuesto en la estela de cada piedra.
   if(aroundRock.z>.001){
    vec2 rockP=aroundRock.xy;
    float wakeRock=aroundRock.z*smoothstep(.33,1.38,rockP.y);
    float radiusRock=length(rockP);
    float lip=1.-smoothstep(.04,.34,abs(radiusRock-1.12+.18*rim));
    float inShadow=exp(-abs(rockP.x)*1.62)*wakeRock;
    vec2 vortex=vec2(abs(rockP.x)-.87,(rockP.y-1.95)*.59);
    float len=length(vortex);
    float spin=3.1*time-4.76*len;
    vec2 flowV=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*vortex;
    float driftV=texture2D(foam,flowV*.24+roll.gb*.055).r;
    float trace=wakeRock*(1.-smoothstep(.35,1.49,len))*smoothstep(.35,.78,driftV+rim*.53);
    col=mix(col,body*.56,clamp(inShadow*1.04+aroundRock.z*(1.-smoothstep(.82,1.16,radiusRock)),0.,.83));
    float veil=lip*aroundRock.z*(1.-smoothstep(-.31,1.16,rockP.y))*(.13+.83*filaments);
    col=mix(col,froth,clamp(veil+trace*.71,0.,.96));
   }
   // White eddy on entry and a pair of broken filaments behind the blade.
   vec2 bow=vec2(P.x,-P.z)-paddleWake.xy;
   if(paddleWake.w>0.&&abs(bow.x)<1.1&&abs(bow.y)<1.8){
    float aft=-bow.y;
    float across=bow.x*paddleWake.z-.16*aft;
    float wakeLine=abs(abs(across)-.09-.21*aft+.063*(rim-.42));
    float streak=(1.-smoothstep(.018,.135,wakeLine))*smoothstep(-.17,.16,aft)*(1.-smoothstep(.14,1.42,aft));
    float ring=1.-smoothstep(.018,.146,abs(length(bow)-.168+.09*(roll.r-.5)));
    float churn=clamp((ring+streak)*paddleWake.w*(.37+filaments),0.,1.);
    col=mix(col,vec3(1.41,1.63,1.61),churn);
   }
   // Contact shadows on the upstream edge and two narrow trailing eddies.
   vec2 delta=vec2(abs(P.x-nearestGate.x)-nearestGate.y,-P.z-nearestGate.z)/nearestGate.w;
   if(abs(delta.x)<1.3&&delta.y>-.81&&delta.y<2.7){
    float radius=length(delta);
    float aft=max(0.,delta.y);
    float meet=abs(radius-.35+.079*(roll.r-.5));
    float trail=abs(abs(delta.x)-.24-.244*aft-.15*(chop.r-.5));
    float ripple=1.-smoothstep(.017,.102,meet);
    float streak=(1.-smoothstep(.0,.2,trail))*smoothstep(0.,.46,delta.y)*(1.-smoothstep(.4,2.7,aft));
    col*=.68+.32*smoothstep(.21,.53,radius);
    col=mix(col,froth,clamp((ripple+streak)*(.19+.83*filaments+.38*roll.r),0.,.95));
   }
   float shade=smoothstep(.27,.82,broad+.28*chop.r);
   col*=(.82+.21*shade)*mix(vec3(.65,.79,.89),vec3(1.),max(crest.w,lit));
   col+=crest.w*vec3(.025,.26,.32)*(.46+.54*rip.r)+vec3(.024,.045,.052)*exp(-dist*.33);
   // A moving wash of cool light keeps the runout visible underground.
   float reach=frontal(P);
   vec3 headlight=vec3(.83,.88,.84)*(.08+.71*white)*reach;
   vec3 submerged=col*vec3(.45,.56,.62)*(.89+.19*reach);
   vec3 filtered=mist(mix(col,submerged,crest.w),P,crest.w)+headlight*crest.w;
   gl_FragColor=vec4(radiance(filtered),1.);
  }`
 })
 const cascade=waterfalls(U)
 return function stretch(land,waterGroup,a,b){
  const local=rocks.filter(k=>k.s>a-12&&k.s<b+10)
  const splash=falls.filter(k=>k[0]>a-17&&k[0]<b+17)
  let s,w,flat,centreX,level,eddyBase,depthBase,rapid,underground
  const swash=[]
  const geo=grid(92,204,(u,t)=>{
   if(u===0){
    s=mix(a,b,t);w=width(s)+2;flat=lake(s);centreX=centre(s);level=river(s)
    eddyBase=froth(s)*1.52;depthBase=3.7+flat*10;rapid=rough(s);underground=cave(s)
   }
   const v=2*u-1,inner=Math.min(w,14)
   const x=v*(flat>.001?mix(w,inner+(w-inner)*v*v,flat):w)
   let eddy=eddyBase+smooth(w-5.2,w-2.4,Math.abs(x))
   let rx=0,rz=0,weight=0
   for(const r of local){
    const dz=s-r.s,dx=x-r.u
    const scale=1/Math.max(.5,r.r)
    const edge=1-smooth(2.05,3.39,Math.hypot(dx*scale,dz*scale*(dz>0?.62:1)))
    if(edge>weight){rx=dx*scale;rz=dz*scale;weight=edge}
    eddy+=1.16*Math.exp(-dx*dx/(r.r+1)**2-dz*dz/(dz>0?21:7))
   }
   for(const [d,side,,span] of splash)eddy+=1.9*Math.exp(-((s-d)**2)/(span*.4)**2-(w-3-side*x)**2/16)
   swash.push(rx,rz,weight)
   const shelf=smooth(0,9,w-1.8-Math.abs(x))
   const depth=.34+shelf*(depthBase+.46*Math.sin(s*.73+x*.52))/(1+1.8*eddy)
   return [centreX+x,level,-s,rapid,Math.min(1.76,eddy),underground,depth]
  })
  geo.setAttribute('swash',new T.Float32BufferAttribute(swash,3))
  const {uv,position}=geo.attributes
  for(let i=0;i<position.count;i++){
   const s=-position.getZ(i)
   uv.setXY(i,position.getX(i)-centre(s),s)
  }
  object(waterGroup,geo,surface)
  for(const [d,side,h,span] of falls){
   if(d<a||d>=b)continue
   cascade(land,d,side,h,span)
  }
 }
}
