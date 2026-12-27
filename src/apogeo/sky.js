import * as T from 'three'
import {limb} from './limb.js'

// Analytic intersections avoid a tessellated horizon and keep the stars at infinity.
// Cloud positions use the same planet radius as the surface intersection.
const fragmentShader=`
uniform sampler2D landMap, cloudMap, cityMap, lightsMap, skyMap, moonMap;
uniform highp sampler3D weather;
uniform float time, day, aurora, dawn, course, angle, attitude, totality, nadir;
uniform vec3 sunAxis;
${limb}
varying vec3 direction;
const float tau=6.2831853;
vec2 uvSphere(vec3 p){return vec2(atan(p.x,p.z)/tau+.5,asin(clamp(p.y,-1.,1.))/3.14159265+.5);}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
// Intersect a sightline with a radial sheet at ground angle beta from
// the sub-observer point. Distances are in units of the observer radius.
vec3 emission(float beta,float slope,float energy,float spread){
 beta=.125+.5*(beta-.125+sqrt((beta-.125)*(beta-.125)+.0012));
 float radius=1./(cos(beta)+slope*sin(beta));
 float height=radius-.9229165;
 float lower=.0128+.0029*(1.-energy);
 float base=smoothstep(lower-spread,lower+.004+spread,height);
 float green=base*exp(-max(0.,height-lower-.004)/(.0036+spread+.0055*energy));
 float red=smoothstep(.018,.034,height)*(1.-smoothstep(.034,.063,height));
 float violet=exp(-abs(height-lower-.0015)*610.)*energy;
 float upper=1.-smoothstep(.045,.06,height);
 return mix(vec3(.052,1.,.58),vec3(.21,.88,.29),smoothstep(.018,.032,height))*green*upper
  +vec3(.215,.03,.154)*red+vec3(.223,.026,.39)*violet;
}
vec3 polarLight(vec3 ray,vec3 earth,float mu){
 vec3 right=normalize(cross(earth,vec3(0.,0.,-1.)));
 vec2 bearing=normalize(vec2(dot(ray,right),dot(ray,cross(right,earth))));
 float slope=mu*inversesqrt(max(.0001,1.-mu*mu));
 // Slightly tilted field lines separate the tips from the brighter bases.
 bearing=rot(.135*(mu-.36))*bearing;
 float t=time*.052;
 vec2 p=rot(.086*t)*bearing;
 // Map the folds around the globe using continuous Cartesian
 // coordinates so there is no longitude seam.
 float swell=noise(p*3.3+vec2(t*.29,2.1));
 vec2 flow=p+vec2(.12,.07)*(swell-.5);
 float eddy=noise(flow*10.6+vec2(5.,-t*.6))-.5;
 flow+=vec2(.025,-.047)*eddy;
 float curl=noise(flow*27.+t*.24)-.5;
 float fine=noise(flow*67.-t*.6)-.5;
 float bend=sin(9.*p.x+7.*p.y+eddy*2.4+time*.041);
 float beta=.229-.06*p.x+.19*(swell-.5)+.112*eddy+.031*curl+.009*fine+.032*bend;
 float activity=noise(flow*5.7+vec2(t*.5,12.1));
 float variation=noise(flow*17.6-t*.43);
 float energy=smoothstep(.31,.867,.71*activity+.29*variation+.31*curl);
 float threads=.24+.41*noise(flow*213.+t)+.19*noise(flow*512.-t)+.31*noise(flow*51.-t*.5);
 float fold=beta+.069*eddy-.045*curl+.049-.035*bend;
 float strength=(.085+1.06*energy)*threads*(.47+.82*variation);
 float gap=smoothstep(.18,.592,noise(flow*4.63+vec2(3.99,t*.18)));
 vec3 light=emission(beta,slope,energy,.00094)*strength;
 light+=emission(fold,slope,variation,.0011)*(.052+.37*variation)*(.29+1.18*swell);
 light+=emission(.306+.133*eddy+.016*fine,slope,swell,.006)*(.054+.19*variation);
 // A second curtain, closer to the observer, cuts across the far arc.
 float sweep=.192-.056*bend+.066*curl+.078*(activity-.5);
 light+=emission(sweep,slope,variation,.00135)*(.13+.55*variation)*threads*smoothstep(.23,.81,1.-swell);
 light+=emission(beta-.016-.03*curl,slope,energy,.0034)*(.057+.16*energy);
 // Fade nearby folds into the dark hemisphere, preserving fine streaks.
 return light*(.24+.81*gap)*(1.-.62*smoothstep(.376,.502,mu));
}
vec3 sky(vec3 d,vec3 moon,vec3 auroralLight){
 vec3 axis=d;axis.xz=rot(-1.33-time*.001)*axis.xz;axis.xy=rot(.51)*axis.xy;
 vec2 st=uvSphere(axis);
 vec3 stars=texture2D(skyMap,st).rgb;
 stars=pow(stars,vec3(1.4))*vec3(.7,.84,1.17);
 vec2 grid=st*vec2(880.,440.);
 float s=hash(floor(grid));
 float r=length(fract(grid)-.5);
 stars+=step(.963,s)*exp(-r*r*65.)*pow(s,37.)*vec3(.78,.89,1.);
 if(aurora>.001){
  // Use the local auroral brightness to reduce stellar contrast. Keep
  // the diffuse sky from a coarser mip level and composite the Moon later.
  vec3 haze=pow(texture2D(skyMap,st,2.5).rgb,vec3(1.4))*vec3(.7,.84,1.17);
  float glow=dot(auroralLight,vec3(.2126,.7152,.0722));
  float contrast=1./(1.+55.*glow*glow);
  stars-=max(stars-haze,vec3(0.))*(1.-contrast);
 }
 stars*=1.08-day*.884-.68*dawn;
 stars*=1.-(.82*day+dawn)*exp(-length(sunAxis-d)*4.1);
 if(totality>.5)stars=(stars*.213+stars*stars*.091)*smoothstep(.022,.084,length(d-sunAxis));
 stars+=vec3(.002,.006,.021);
 // Angular diameter on the unit sky. Keep the glow proportional to the disc.
 const float radius=radians(.52)*.5;
 float ds=length(d-moon);
 vec3 dx=dFdx(d),dy=dFdy(d);
 float pixel=max(length(dx),length(dy));
 if(totality<.5)stars+=vec3(.15,.19,.3)*exp(-ds/radius);
 if(totality<.5&&ds<radius+pixel){
  vec3 tangent=normalize(cross(moon,vec3(0,1,0)));
  vec3 up=cross(tangent,moon);
  // Sample only the few pixels around the Moon at subpixel resolution so
  // both the limb and the light/shadow boundary remain stable in motion.
  float lod=max(0.,log2(float(textureSize(moonMap,0).x)*pixel/(4.*tau*radius)));
  vec3 sum=vec3(0.);
  for(int j=0;j<4;j++)for(int i=0;i<4;i++){
   vec2 offset=(vec2(i,j)+.5)*.25-.5;
   vec3 ray=d+offset.x*dx+offset.y*dy;
   vec2 xy=vec2(dot(ray,tangent),dot(ray,up))/radius;
   float z2=1.-dot(xy,xy);
   if(z2<=0.){sum+=stars;continue;}
   vec3 n=vec3(xy,sqrt(z2));
   vec3 albedo=textureLod(moonMap,uvSphere(n),lod).rgb;
   float sun=max(0.,dot(n,normalize(vec3(-.77,.39,.4))));
   sum+=albedo*(.13+1.44*pow(sun,.56))*vec3(.94,.98,1.07);
  }
  stars=sum/16.;
 }
 return stars;
}
float cloud(vec2 uv){
 float a=texture2D(cloudMap,uv).r;
 vec2 bUV=uv*vec2(6.,4.7)+vec2(.075,.24);
 vec2 cUV=uv*vec2(23.,19.)+vec2(.26,.59);
 // Keep the magnified detail layers away from the polar distortion.
 bUV.y=.5+.29*sin(bUV.y*4.8);
 cUV.y=.5+.27*sin(cUV.y*4.4);
 float b=texture2D(cloudMap,bUV).r;
 float c=texture2D(cloudMap,cUV).r;
 return min(1.,(a*(.66+b*.65)+b*.27+c*(.085+a*.27)) *1.36);
}
// Integrate extinction through a curved shell. The ground map determines
// coverage, while density and the sun-facing optical depth vary in 3D.
vec3 atmosphere(vec3 ray,vec3 centre,float mu,float dist,float coverage,float shadow){
 const float r=.9229165;
 const float H=.0022;
 float enter=mu-sqrt(max(0.,mu*mu-1.+(r+H)*(r+H)));
 float stepSize=max(0.,dist-enter)/float(SAMPLES);
 float trans=1.,light=0.,haze=0.;
 vec3 toSun=sunAxis;
 vec3 flow=vec3(course*4.8+time*.00074,0.,time*.00016);
 for(int i=0;i<SAMPLES;i++){
  vec3 point=ray*(enter+(float(i)+.5)*stepSize)-centre;
  float height=clamp((length(point)-r)/H,0.,1.);
  haze+=exp(-height*4.3)*stepSize*65.;
  vec3 p=(point+flow)*153.;
  float low=textureLod(weather,p/64.,0.).r;
  float hi=textureLod(weather,p*.069,0.).r;
  float erosion=textureLod(weather,p*.22,0.).r;
  float density=coverage*1.14+(low-.54)*.72+(hi-.5)*.32+(erosion-.5)*.145;
  density=smoothstep(.07,.84,density-.51*height*height)*smoothstep(.0,.12,height);
  float attenuation=exp(-density*stepSize*1650.);
  float facing=low-textureLod(weather,(p+.38*toSun)/64.,0.).r;
  float shade=clamp(.54+height*.45+facing*.72+(coverage-shadow)*.4,.32,1.25);
  light+=trans*(1.-attenuation)*shade;
  trans*=attenuation;
 }
 return vec3(1.-trans,light/max(.001,1.-trans),1.-exp(-haze));
}
vec3 cityLights(vec2 uv,vec3 map,float clouds){
 // Black Marble C1, 0–48° E and 20–44° N. Blend into the global map at the edges.
 vec2 degreesLL=(vec2(fract(uv.x),uv.y)-.5)*vec2(360.,180.);
 vec2 tile=(degreesLL-vec2(0.,20.))/vec2(48.,24.);
 vec2 edge=min(tile,1.-tile);
 float coverage=smoothstep(0.,.055,min(edge.x,edge.y));
 float global=max(0.,map.r-.25*map.b-.065);
 float detail=texture2D(lightsMap,tile).r;
 float area=texture2D(lightsMap,tile,2.6).r;
 float glow=texture2D(lightsMap,tile,4.5).r;
 // Suppress diffuse background radiance while retaining isolated sources.
 float core=pow(clamp(detail+.26*(detail-area),0.,1.),4.2);
 // The JPEG clips in dense city centres. Break up those plateaus without
 // lighting any new locations, fading the subpixel detail out with distance.
 vec2 blocks=degreesLL*vec2(86.,100.);
 float resolved=1.-smoothstep(.55,1.8,length(fwidth(blocks)));
 float clipped=smoothstep(.77,.98,area)*smoothstep(.86,1.,detail)*resolved;
 float local=noise(blocks*.23)*.4+noise(blocks+noise(blocks*.12)*2.)*.6;
 float variation=mix(1.,.27+1.48*smoothstep(.22,.76,local),clipped);
 float source=mix(global*global,core*(1.-.42*area*area)*variation,coverage);
 float spill=mix(global,area*area*.63+glow*glow*.37,coverage);
 vec3 warm=mix(vec3(1.,.48,.12),vec3(1.,.80,.46),smoothstep(.35,1.,source));
 return warm*source*.98*(1.-clouds*.87)+vec3(.17,.075,.015)*spill*(1.-clouds*.34);
}
// The apparent lunar radius is the same as in the wide shot. A long
// focal length resolves the corona, chromosphere and last bead of light.
vec3 eclipse(vec3 ray,vec3 scene){
 const float radius=.004649;
 vec3 right=normalize(cross(sunAxis,vec3(0.,1.,0.)));
 vec2 q=vec2(dot(ray,right),dot(ray,cross(right,sunAxis)))/radius;
 float r=length(q);
 float aa=clamp(fwidth(r),.012,.38);
 if(dot(ray,sunAxis)<.95||r>32.)return scene;
 vec2 radial=q/max(.001,r);
 float x=max(0.,r-1.);
 vec2 field=radial+.047*sin(3.*radial.yx+.15*time+.54*log(1.+x));
 float streamer=.4+.85*noise(6.*field)+.49*noise(23.*field)+.18*noise(79.*field);
 float lobe=.80+.76*pow(abs(dot(radial,vec2(.96,.28))),4.)+.43*noise(3.07*field);
 float corona=exp(-1.48*x)*.91+exp(-.39*x/lobe)*.22+exp(-.16*x)*.069;
 float spicules=pow(noise(radial*33.),2.)*.53;
 vec3 light=vec3(.74,.86,1.)*streamer*corona*lobe*(.41+.89*noise(5.2*field+.38*log(1.+x)));
 light+=vec3(1.42,.31,.082)*(1.48+spicules)*exp(-x*12.);
 float contact=.4+.36*sin(.15*time);
 vec2 knot=q-vec2(cos(contact),sin(contact));
 float bead=length(knot);
 light+=vec3(1.,.79,.43)*(.48/(bead+.11))*exp(-bead*1.5);
 float disc=smoothstep(1.-.55*aa,1.+.55*aa,r);
 scene=mix(vec3(.003,.006,.012),scene+light,disc);
 scene+=vec3(1.,.76,.46)*(.067/(bead+.08)+.4*exp(-abs(knot.y)*8.)*exp(-bead*.92));
 return scene;
}
void main(){
 #ifdef RADIANCE
  vec2 angles=(direction.xy-.5)*vec2(tau,tau*.5);
  vec3 d=vec3(sin(angles.x)*cos(angles.y),sin(angles.y),cos(angles.x)*cos(angles.y));
 #else
  vec3 d=normalize(direction);
  d.xz=rot(attitude)*d.xz;
 #endif
 vec3 earth=normalize(vec3(-.115,-.905,-.414));
 float mu=dot(earth,d);
 float horizon=.385;
 float h=horizon-mu;
 vec3 moon=normalize(vec3(.49,.175,-1.));moon.xz=rot(angle)*moon.xz;
 vec3 sun=sunAxis;
 float solarDist=length(sun-d);
 float noon=day+.48*dawn;
 float event=dawn*exp(-solarDist*3.4);
 vec3 auroralLight=vec3(0.);
 if(aurora>.001 && mu>.166 && mu<.74){
  float extinction=.047+.953*smoothstep(-.106,.012,h);
  auroralLight=polarLight(d,earth,mu)*aurora*smoothstep(.166,.195,mu)*extinction*(1.-smoothstep(.59,.74,mu));
 }
 vec3 col=sky(d,moon,auroralLight);
 if(h<0.){
  float depth=mu-sqrt(max(mu*mu-horizon*horizon,0.));
  vec3 norm=normalize(depth*d-earth);
  // Place the orbit over the Atlantic and southern Europe.
  vec3 surface=norm;surface.yz=rot(.65)*surface.yz;
  vec2 uv=uvSphere(surface)+vec2(course+time*(.000095+.00009*nadir),.0);
  vec3 base=texture2D(landMap,uv).rgb;
  float water=smoothstep(.025,.145,base.b-base.r);
  vec2 cuv=uv+vec2(.032+time*.00002,-.009);
  float coverage=cloud(cuv);
  float shade=cloud(cuv+mix(vec2(-.00064,-.00045),vec2(-.00032,-.00145),dawn));
  vec3 volume=atmosphere(d,earth,mu,depth,coverage,shade);
  float clouds=volume.x;
  vec3 terrain=mix(base*vec3(.85,.96,1.08),vec3(.018,.165,.365)+base*.32,water);
  vec2 wind=uv*2400.+vec2(time*.11,time*.09);
  vec3 waves=normalize(norm+.018*(vec3(noise(wind),0.,noise(wind.yx+.65))-.5));
  float shine=pow(max(0.,dot(reflect(d,waves),sun)),74.);
  terrain+=water*shine*mix(vec3(1.08,.94,.74),vec3(2.4,.91,.16),dawn);
  terrain*=1.-.66*shade;
  vec3 cloudsRGB=vec3(1.064,1.084,1.103)*pow(volume.y,1.43)+vec3(.025,.055,.086);
  // La altura aparente de los frentes de nubes queda definida por la
  // diferencia de cobertura en la dirección de la sombra proyectada.
  float cloudRelief=clamp((coverage-shade)*2.48,-.63,.72);
  float rimCloud=smoothstep(.045,.54,clouds)*(1.-smoothstep(.73,1.,clouds));
  float forwardScatter=pow(max(.0,dot(d,sun)),6.);
  cloudsRGB*=1.+.32*cloudRelief;
  cloudsRGB+=vec3(1.,.76,.47)*rimCloud*(.093+.45*forwardScatter)*(.47+.53*dawn);
  terrain+=water*vec3(.0,.063,.071)*smoothstep(.09,.27,base.g)*(1.-shade);
  vec3 sunny=mix(terrain,cloudsRGB,clouds);
  sunny=mix(sunny,vec3(.36,.61,.96),volume.z*.63);
  float steep=clamp(dot(-norm,d),0.,1.);
  sunny=mix(sunny,vec3(.27,.58,1.),pow(1.-steep,3.)*.8);
  sunny+=vec3(.075,.19,.29)*pow(1.-steep,8.);
  vec3 map=texture2D(cityMap,uv).rgb;
  vec3 lights=cityLights(uv,map,clouds)*(.42+.58*smoothstep(0.,.38,steep));
  vec3 night=vec3(.011,.025,.069)+map.b*vec3(.09,.18,.27)+clouds*volume.y*vec3(.115,.18,.27)+lights;
  night+=vec3(.034,.14,.32)*pow(1.-steep,5.);
  night+=lights*rimCloud*vec3(.39,.27,.19);
  float airglow=exp(-abs(steep-.071)*41.);
  night+=vec3(.018,.108,.069)*airglow;
  float k=clamp(day+dawn*smoothstep(-.3,.12,h+.12-.34*abs(d.x-.181)),0.,1.);
  sunny*=mix(vec3(1.),vec3(.86,.55,.41)+.19*event,dawn);
  if(nadir>.5){
   float glint=exp(-6.*pow(length(d-normalize(earth+vec3(-.14,.0,-.42))),2.));
   vec3 sea=mix(vec3(.218,.415,.696),vec3(.409,.548,.768),glint)+base*.13;
   vec3 ground=mix(terrain,sea,water);
   vec3 vapor=vec3(.78,.86,1.)*(.74+.56*volume.y);
   float fine=texture2D(cloudMap,cuv*vec2(58.,38.)+vec2(.32,-24.4)).r;
   float wisps=coverage+(fine-.3)*.17;
   float deck=smoothstep(.218,.87,wisps)*(.61+.39*volume.x);
   sunny=mix(ground*(1.-shade*.23),vapor,deck)+vec3(.09,.081,.075)*glint;
  }
  col=mix(night,sunny,k);
  col+=event*(.19+.61*clouds)*vec3(1.04,.47,.134)*exp(7.*h);
 }
 col=atmosphereEdge(col,d,earth,mu,h,solarDist);
 col+=auroralLight;
 if(totality>.5)col=eclipse(d,col);
 else col+=solarDisc(d,solarDist,h);
 col+=vec3(.006)*(hash(gl_FragCoord.xy)-.5);
 col=max(col,vec3(0.));
 vec3 peak=max(vec3(0.),col-.53);
 gl_FragColor=vec4(min(vec3(18.),col*(.113+.68*col)+peak*peak*peak*2.8),1.);
}`
export function weatherField(){
 const data=new Uint8Array(64**3)
 let seed=31415
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  data[i]=seed>>>24
 }
 const t=new T.Data3DTexture(data,64,64,64)
 t.format=T.RedFormat;t.minFilter=t.magFilter=T.LinearFilter
 t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping;t.needsUpdate=true
 return t
}
export function createSky(maps,compact){
 const uniforms={}
 for(const [name,map] of Object.entries(maps)){
   if(name!=='lightsMap')map.wrapS=T.RepeatWrapping
   if(name==='cloudMap')map.wrapT=T.RepeatWrapping
   map.anisotropy=name==='skyMap'?1:4
   uniforms[name]={value:map}
 }
 for(const key of ['day','time','aurora','dawn','course','angle','attitude','totality','nadir'])uniforms[key]={value:0}
 uniforms.weather={value:weatherField()}
 uniforms.sunAxis={value:new T.Vector3()}
 const material=new T.ShaderMaterial({uniforms,defines:{SAMPLES:compact?4:9},fragmentShader,depthWrite:false,depthTest:false,side:T.BackSide,
   vertexShader:`varying vec3 direction;
   void main(){ direction=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }`})
 const mesh=new T.Mesh(new T.SphereGeometry(40,32,24),material)
 mesh.frustumCulled=false;mesh.renderOrder=-10000
 // Same world as the main camera, sampled from all directions for rays
 // that leave the station. Rotation is applied at lookup, never baked in.
 const radiance=new T.ShaderMaterial({uniforms,defines:{SAMPLES:4,RADIANCE:1},fragmentShader,
  depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:`varying vec3 direction;
   void main(){direction=vec3(uv,0.);gl_Position=vec4(position.xy,0.,1.);}`})
 return {mesh,radiance,update(t,values){
  uniforms.time.value=t
  for(const k in values)uniforms[k].value=values[k]
 }}
}

