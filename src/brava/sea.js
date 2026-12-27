import * as T from 'three'
import {rayScene} from './ray-scene.js'
import {raytrace} from './raytrace.js'
import {lipFringe} from './curtain.js'
import {skerries} from './skerries.js'
import {atmosphere} from './weather.js'
import {forkLight} from './lightning.js'
import {radiance,illumination} from './radiance.js'
import {waterField,cell,columns,rows,left} from './waterfield.mjs'
import {swellShader} from './swell.mjs'
import {bubbles} from './aeration.js'
import {windSlopes} from './wind.js'
import {poseMatrix} from './planing.mjs'
import {crest,reef,facePoint,boardMotion,wakeAt,fingerTrail} from './break.mjs'
import skyUrl from './horizonte.webp'
import foamUrl from './espuma.webp'
import {shape,floor,toe,contact,smooth} from './surf.mjs'

const skyFn=`
uniform sampler2D sky;
${radiance}
${atmosphere}
vec3 skyline(vec3 d){
 float az=atan(d.x,-d.z);
 vec2 uv=vec2(.538+.61*az,.121+1.525*asin(clamp(d.y,-.999,.999)));
 // Turn the far edges of the matte back into cloud detail on a wide lens.
 float over=max(.0,uv.x-1.);
 uv.x-=over*1.58;
 uv.y+=over*(.065+.12*sin(az*4.));
 // Reverse-angle replay looks past the panorama seam. Use a single
 // continuous band of clouds on both sides of the rear meridian.
 vec2 rear=vec2(.827+.126*d.x,.121+1.525*asin(clamp(d.y,-.999,.999)));
 uv=mix(uv,rear,smoothstep(-.14,.31,d.z));
 vec3 c=texture2D(sky,clamp(uv,.002,.998)).rgb;
 float y=dot(c,vec3(.23,.59,.18));
 vec3 cloud=mix(vec3(.026,.084,.17),vec3(.75,.89,.96),pow(y,1.37));
 return skyAir(d,az,mix(c,cloud*(.97-.26*smoothstep(.05,.36,d.y)),storm));
}`
// Store the cross section once. The GPU evaluates the short waves and their
// centred differences. All collision and lip coordinates still come from JS.
const nx=226,nz=207
const hull=`
uniform mat4 boardSpace;
uniform vec4 board;
uniform sampler2D ripples;
uniform vec2 grid;
// The pressure solver stays in world coordinates. Sampling the two fields
// at the same point avoids dragging old foam with the moving observer.
vec2 disturbance(float x,float along){
 vec2 uv=(vec2(x-(${left}),along-grid.x)/${cell}+.5)/vec2(${columns}.,${rows}.);
 vec4 pair=texture2D(ripples,uv);
 float height=(mix(pair.x,pair.y,grid.y)*255.-128.)/345.;
 return vec2(height,mix(pair.z,pair.w,grid.y));
}
vec2 outline(float z){
 float t=clamp((1.-z)/2.18,0.,1.);
 float width=.292*pow(max(0.,sin((.13+.87*t)*3.14159265)),.64);
 float a=t*t,b=(1.-t)*(1.-t);
 return vec2(width,.148*a*a*a+.044*b*b);
}`
const surfaceShader=hull+swellShader+`
varying vec3 wp;
varying vec2 u;
varying float fold;
varying float energy;
varying float deep;
varying vec2 breaking;
varying vec3 strike;
varying vec3 brush;
varying vec3 faceNormal;
varying vec4 trail;
varying float squeeze;
uniform vec4 history[50];
uniform sampler2D profile;
uniform vec4 trace;
uniform float time;
uniform float distanceAlong;
const int nx=${nx},nz=${nz};

vec3 surface(int i,int k,out vec2 st,out float curl){
 vec4 cell=texelFetch(profile,ivec2(i,k),0);
 float z=cell.z;
 float travel=distanceAlong-z;
 curl=cell.w;
 float x=cell.x,y=cell.y;
 if(i<=75){
   y*=texelFetch(profile,ivec2(157,k),0).w;
   x+=texelFetch(profile,ivec2(158,k),0).w*smoothstep(-4.9,.91,x);
 }
 vec3 orbit=orbitAt(x,travel,time);
 float lift=orbit.y;
 if(i>=180){
   st=vec2(travel,1.1-x);
   return vec3(x,lift*(1.+.96*smoothstep(1.,5.,x))-.09,z);
 }
 if(i>155){
   float n=float(i-155);
   float back=smoothstep(8.,25.,n);
   float wet=1.-smoothstep(1.,8.,n);
   st=vec2(travel,mix(6.16-.071*n,-8.7,back));
   float p=travel*3.45+6.16*3.8+time;
   float chop=sin(5.6*travel+38.25-time*3.3);
   float bump=lift*(.16+1.79*back)+wet*(.011*sin(p)+.003*chop);
   return vec3(x+wet*.052*sin(travel*1.52+time*1.9+6.16),y+bump,z);
 }
 float t=(float(i)-75.)/40.;
 float v=t<=0.?x:1.1+t*2.53;
 st=vec2(travel,v);
 float spacing=max(0.,float(k)-145.);
 float detail=1.-smoothstep(.18,.64,.076+.001362*spacing*spacing);
 float rough=clamp((abs(z-trace.z)-.13)*3.+max(0.,abs(t-1.)-.32)*8.,0.,1.);
 float scale=1.+min(3.65,max(0.,-x-1.6)*.8+abs(z)*.18);
 float sheet=clamp((t-1.52)*2.08,0.,1.);
 // Keep the same rest coordinates for the foam across consecutive frames.
 // Fade short lateral displacements before the mesh becomes undersampled.
 if(i<=75){
   float q=(.83+1.86*smoothstep(1.35,5.35,-x))*(1.-smoothstep(.51,1.098,x));
   float shore=q*detail*(1.-smoothstep(7.,19.,-x));
   float foot=max(0.,x+1.75);
   x+=orbit.x*shore;
   z-=orbit.z*shore;
   float next=max(0.,x+1.75);
   y+=.067*(next*next-foot*foot);
   travel=distanceAlong-z;
   v=x;st.x=travel;
 }
 y+=rough*detail*(1.-.71*sheet)*(lift*scale*(1.-clamp(t,0.,1.)*.87)
    +(.011+.012*min(1.,abs(z)*.25))*sin(travel*3.28-v*4.6+time*2.12)
    +.009*sin(5.6*travel+v*6.21-time*3.3)+sheet*.038*sin(travel*3.45+v*3.8+time));
 x+=rough*detail*max(t,0.)*(.014+.012*sheet)*sin(travel*1.52+time*1.9+v);
 // Crossing swell breaks up the parallel ribs. Keep the measured hand
 // contact strip and the free edge pinned to the sampled profile.
 float packet=smoothstep(.0,.56,t)*(1.-sheet)*detail*rough;
 float crossPhase=travel*.81-v*.73-time*1.38+4.3*lift;
 x+=packet*.031*sin(crossPhase)*sin(travel*2.31+v*.46-time*2.04);
 // An independent, longer crossing swell survives the short-wave LOD.
 float ocean=smoothstep(2.,10.,-x-z*.68)*(1.-smoothstep(-.18,.04,t));
 float longBand=1.-smoothstep(.91,2.75,.076+.001362*spacing*spacing);
 y+=ocean*longBand*(.113*sin(.53*travel-.87*x-2.04*time)+.072*sin(.86*travel+.37*x-1.8*time));
 if(i<=81&&x>-7.62&&abs(z)<6.45){
   vec2 flow=disturbance(x,travel);
   float footprint=(1.-smoothstep(.15,.57,abs(x-board.x)))*(1.-smoothstep(.88,1.29,abs(z)));
   float free=1.-board.z*footprint;
   float weight=(1.-smoothstep(0.,.15,t))*free;
   // Pin the exact intersection under the falling jet. The displaced
   // volume travels out of this strip as a free wave on either side.
   float jetX=texelFetch(profile,ivec2(159,k),0).w;
   float power=texelFetch(profile,ivec2(161,k),0).w;
   weight*=1.-power*(1.-smoothstep(.035,.34,abs(x-jetX)));
   y+=flow.x*weight;
 }
 if(i<=81&&abs(x-board.x)<1.39&&abs(z)<1.39&&board.z>.0){
   vec3 q=(boardSpace*vec4(x,y,z,1.)).xyz;
   vec2 hull=outline(q.z);
   float across=abs(q.x)-hull.x;
   float mask=(1.-smoothstep(.012,.24,across))*(1.-smoothstep(.99,1.23,abs(q.z)));
   float bottom=hull.y-.023+.028*smoothstep(-.16,.016,across);
   // Backwash crosses the loaded rail in pulses and runs over the tail.
   float surge=.5+.5*sin(7.*travel-2.8*time+6.*x+sin(13.*x));
   float runup=smoothstep(.23,.94,q.z)*(.013+.046*surge+.019*board.w);
   bottom+=runup*smoothstep(-.112,-.013,across);
   float chopRail=.016*sin(18.*z+4.1*travel)*sin(12.*x-4.*time);
   float cushion=(.028+.047*board.w+chopRail)*exp(-85.*(across-.077)*(across-.077));
   float lift=bottom+cushion-q.y;
   float wet=1.-smoothstep(.015,.081,lift-runup);
   y+=mask*wet*board.z*clamp(lift,-.235,.047+runup)/max(.72,boardSpace[1].y);
 }
 return vec3(x,y,z);
}`
const vertexShader=surfaceShader+`
void main(){
 int i=gl_VertexID%nx,k=gl_VertexID/nx;
 vec2 unused;
 float c;
 wp=surface(i,k,u,fold);
 // The back of the sheet reuses W for metadata, not for the local curl.
 if(i>155)fold=texelFetch(profile,ivec2(155,k),0).w;
 breaking=vec2(texelFetch(profile,ivec2(162,k),0).w,
               smoothstep(146.,155.,float(i))*(1.-smoothstep(158.,165.,float(i))));
 energy=texelFetch(profile,ivec2(156,k),0).w;
 deep=texelFetch(profile,ivec2(157,k),0).w;
 strike=vec3(texelFetch(profile,ivec2(159,k),0).w,
             texelFetch(profile,ivec2(160,k),0).w,texelFetch(profile,ivec2(161,k),0).w);
 brush=vec3(texelFetch(profile,ivec2(163,k),0).w,
            texelFetch(profile,ivec2(164,k),0).w,texelFetch(profile,ivec2(165,k),0).w);
 vec3 l=surface(max(0,i-1),k,unused,c);
 vec3 r=surface(min(nx-1,i+1),k,unused,c);
 vec3 a=surface(i,max(0,k-1),unused,c);
 vec3 b=surface(i,min(nz-1,k+1),unused,c);
 vec3 span=r-l,along=b-a;
 faceNormal=normalize(cross(span,along));
 // Signed area of the displaced grid divided by its resting area.
 // The grid travels toward -Z and widens nonlinearly off the reef.
 squeeze=0.;
 if(i>0&&i<74&&k>0&&k<nz-1){
   float width=texelFetch(profile,ivec2(i+1,k),0).x-texelFetch(profile,ivec2(i-1,k),0).x;
   float lengthZ=texelFetch(profile,ivec2(i,k-1),0).z-texelFetch(profile,ivec2(i,k+1),0).z;
   float J=(span.z*along.x-span.x*along.z)/max(.00001,width*lengthZ);
   squeeze=(1.-smoothstep(.55,.93,J))*(1.-smoothstep(.32,1.,wp.x));
 }
 trail=history[min(k,49)];
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const fragmentShader=skyFn+forkLight+hull+`
#include <packing>
uniform mat4 lightSpace;
uniform sampler2D sunDepth;
float shadeAt(vec2 uv,float depth){
 float blocker=unpackRGBAToDepth(texture2D(sunDepth,uv));
 return smoothstep(.0006,.004,depth-blocker);
}
float shade(vec3 p){
 vec3 uv=(lightSpace*vec4(p,1.)).xyz;
 float border=max(abs(uv.x-.5),abs(uv.y-.5));
 if(border>.498||uv.z>=1.||uv.z<=0.)return 0.;
 vec2 r=vec2(.0037,.0016);
 float dark=shadeAt(uv.xy,uv.z)+shadeAt(uv.xy-r,uv.z)+shadeAt(uv.xy+r,uv.z);
 dark+=shadeAt(uv.xy+vec2(-r.y,r.x),uv.z)+shadeAt(uv.xy+vec2(r.y,-r.x),uv.z);
 return dark*.2*(1.-smoothstep(.43,.498,border));
}
varying vec3 wp;
varying vec2 u;
varying float fold;
varying float energy;
varying float deep;
varying vec2 breaking;
varying vec3 strike;
varying vec3 brush;
varying vec3 faceNormal;
varying vec4 trail;
varying float squeeze;
uniform sampler2D foam;
uniform sampler2D windField;
uniform sampler2D fizz;
uniform sampler2D field;
uniform float time;
uniform vec4 trace;
uniform vec2 rail;
uniform sampler2D riderMap;
uniform vec3 shoals[4];
uniform mat4 reflectionMatrix;
${raytrace}
float sat(float f){return clamp(f,0.,1.);}
void main(){
 vec3 eye=normalize(cameraPosition-wp);
 float dist=length(cameraPosition-wp);
 float rise=smoothstep(.37,4.25,u.y)*smoothstep(.09,.84,deep);
 float arch=fold*(1.-smoothstep(.5,5.,-wp.z));
 float lip=smoothstep(4.93,6.14,u.y)*smoothstep(.12,.88,deep);
 float outside=1.-smoothstep(-12.,-.45,u.y);

 // Drift up the face, then accelerate along the pitching lip.
 float flow=time*1.17;
 float curtain=breaking.y;
 float crumbling=breaking.x*smoothstep(3.5,5.96,u.y);
 // Only the descending side of a folded barrel. The same few UV rows
 // stretch over metres of falling water here. Keep the geometry and
 // contact coordinates in u, and measure the film along its descent.
 float falling=smoothstep(.46,.95,fold)*smoothstep(4.76,5.58,u.y)
              *(1.-smoothstep(-1.35,-.23,wp.x));
 vec2 film=u;
 if(falling>.0){
   float descent=2.82-wp.y-.19*(wp.x+1.1);
   float drop=.5*(descent+sqrt(descent*descent+.0144));
   // Age of a parcel entering the fall at 2.2 m/s under gravity.
   float fallTime=(sqrt(2.2*2.2+19.62*drop)-2.2)/9.81;
   // Advect two scales of crossflow in time. Filter the displacement
   // itself so that the foam texture keeps its finer veins.
   vec2 stream=vec2(u.x-.61*time,(fallTime-time)*3.7);
   vec2 roll=textureLod(field,stream*vec2(.21,.16),3.3).rg-.5;
   vec2 swirl=textureLod(field,stream*vec2(.7,.51)+.085*roll,2.5).gb-.5;
   film+=falling*(vec2(.0,fallTime*3.46)+roll*vec2(.215,.23)+swirl*vec2(.057,.081));
 }
 vec2 st=vec2(film.x*.137+time*.017,film.y*.138-time*.15);
 vec3 a=texture2D(field,st*.64).rgb-.5;
 vec3 b=texture2D(field,st*vec2(2.32,.91)+a.rg*.083+vec2(.031,-.046)*time).rgb-.5;
 vec2 warp=(a.xy*.6+b.yz*.4);
 // Long eddies carry the foam and fine ripples together across the wall.
 vec2 eddyUV=vec2(.12*film.x-.038*time+.047*film.y,.096*(film.y-flow));
 vec2 meander=textureLod(field,eddyUV,3.5).gb-.5;
 film+=rise*(1.-falling)*(1.-smoothstep(9.,28.,dist))*meander*vec2(.46,.61);
 vec2 vein=texture2D(field,vec2(.232*film.x-.064*time,.111*(film.y-flow))+.023*warp).rg-.5;
 vec2 ribbon=vec2(film.x*.50+.12*warp.x+.04*time,(film.y-flow)*.19+.12*warp.y)+.19*rise*vein;
 vec3 fine=texture2D(field,ribbon*vec2(1.75,1.03)).rgb-.5;
 vec3 micro=texture2D(field,ribbon*3.65+fine.xy*.09+vec2(.0,.45)*time).rgb-.5;
 vec3 noise=a*.45+b*.6+fine*.4+micro*.18;
 rise=smoothstep(.37,4.25,u.y+.74*warp.x+.52*noise.y)*smoothstep(.09,.84,deep);
 // Use a continuous surface normal. The small ripples stretch out on the steep face.
 vec3 N=normalize(faceNormal);
 if(dot(N,eye)<0.)N=-N;
 vec3 tangent=normalize(cross(vec3(.001,.0,1.),N));
 // The thin capillary texture moves through the larger ridges.
 float chop=.224+.091*outside+.188*lip+.12*storm;
 vec2 d=vec2(film.x*.82+.022*time,film.y*1.22-.20*time);
 vec3 rill=texture2D(field,d+warp*.052).rgb-.5;
 vec3 swelllets=texture2D(field,d*vec2(2.37,1.66)+noise.xy*.05).rgb-.5;
 vec3 ripple=tangent*(noise.y*.7+fine.z*.16)+vec3(.0,.0,noise.x);
 ripple+=mix(rill*.51+swelllets*.28,vec3(0.,0.,fine.b*.46),rise);
 // Gravity waves, crosswind and fine capillary slopes travel at
 // different speeds. Reduce their high frequencies on the horizon.
 // A position-dependent time offset stretches normal maps without bound.
 // Let the slow ridges stay in the trough and stretch streams over them.
 vec2 plane=film;
 vec2 roughUV=plane*vec2(.088,.114)+vec2(-.114,.043)*time;
 vec2 ridges=texture2D(windField,roughUV+.029*warp).xy-.5;
 vec2 crossing=texture2D(windField,plane.yx*vec2(.21,.31)+vec2(.129,-.049)*time+.024*warp).zw-.5;
 vec2 capillary=texture2D(windField,plane*vec2(1.21,.83)+vec2(-.32,.21)*time+.021*noise.xy).xy-.5;
 vec2 slope=(ridges*.34+crossing.yx*.18+capillary*.088)*(.78+.36*outside+.55*lip);
 N=normalize(N+chop*ripple+micro*.043+tangent*slope.y+vec3(0.,0.,slope.x));

 // Short capillary ridges collect at the top of the moving sheet.
 vec2 jetUV=vec2(film.x*.93-.13*time+.056*noise.g,(film.y-flow)*.205+.037*warp.x)+vein*.23;
 vec3 jets=texture2D(field,jetUV).rgb-.5;
 N=normalize(N+(tangent*jets.g+vec3(.0,.0,jets.x))*.18*rise);
 // Streams converge as the face steepens. Use a slower displacement for
 // their common direction and a faster one for the fine ribbons of air.
 float drag=film.y-.99*time;
 vec2 bands=vec2(.114*film.x-.054*time+.041*film.y,.055*drag);
 vec2 current=texture2D(field,bands+vec2(.033*warp.x,.026*warp.y)).rg-.5;
 vec2 lines=vec2(film.x*1.71-.19*time+.31*current.r+.061*warp.x,.106*drag+.031*current.g);
 vec2 filament=texture2D(windField,lines).rg-.5;
 float clearFace=rise*(1.-.72*lip)*(1.-.66*crumbling);
 vec3 swept=normalize(faceNormal)*sign(dot(faceNormal,eye));
 vec3 shear=swept+tangent*(.104*current.y+.021*rill.y)
           +vec3(.0,.0,.15*current.x+.106*filament.x+.068*vein.y);
 vec2 skinUV=vec2(1.14*film.x-.29*time,.43*(film.y-flow))+.071*current+.017*warp;
 vec2 skin=texture2D(windField,skinUV).zw-.5;
 N=normalize(mix(N,shear,.39*clearFace)+curtain*(.13*jets+.16*noise)+
           (tangent*skin.x+vec3(.0,.0,skin.y))*(.056+.115*rise+.046*outside));
 // The fingertips split the water. The trailing wave remains on the
 // surface when the hand lifts, following its recorded contact points.
 float age=wp.z-trace.z;
 float elevation=wp.y-brush.y+noise.x*(.013+.074*max(.0,age));
 float finger=brush.z*smoothstep(-.04,.041,age)*(1.-smoothstep(.16,.48,abs(wp.x-brush.x)));
 float spread=.019+.115*max(0.,age);
 float off=abs(elevation);
 float fork=1.-smoothstep(.0,.66*spread,abs(off-.94*spread));
 N=normalize(N+vec3(0.,.22*sign(elevation),-.042)*finger*fork);
 vec3 reflected=reflect(-eye,N);
 vec3 sunDir=normalize(vec3(-.28,.022,-1.));
 float sun=sat(dot(reflected,sunDir));
 float scatter=pow(sat(dot(-eye,sunDir)),8.);
 // Concentrate sunlight on facets facing the half-vector. Integrate
 // over a wider cone as projected ripples become smaller than a pixel.
 float filterWidth=smoothstep(5.,33.,dist);
 float roughness=.029+.032*lip+.026*filterWidth+.014*(a.x+.5)+.028*squeeze;
 float nh=sat(dot(N,normalize(sunDir+eye)));
 float alpha=roughness*roughness;
 float specular=alpha/(1.-nh*nh*(1.-alpha));
 // Keep sharp glints but fragment the broad reflection as the small
 // slopes turn away from the sun. Average distant facets to avoid shimmer.
 float facets=smoothstep(-.34,.27,.71*ridges.x+.39*crossing.y+.58*capillary.y);
 float glitter=mix(.38+.69*facets,.74,filterWidth)*(1.-.43*squeeze);
 float spec=(specular*specular*(3.68-1.71*filterWidth)+pow(sun,1410.)*1.07+pow(sun,175.)*.24+pow(sun,19.)*.039)*glitter;
 vec3 env=skyline(reflected);
 // Integrate the flash over the reflection footprint. Narrow channels
 // should break up into small glints without aliasing on distant ripples.
 float arc=0.;
 if(discharge>.001&&reflected.y>0.){
   float blur=clamp(1.2+roughness*17.+1.8*filterWidth,1.5,4.9);
   float az=atan(reflected.x,-reflected.z);
   arc=lightning(az,reflected.y,blur);
   // Unresolved facets reflect the bright patch at sea level. The
   // glints follow the same animated normals as the reflected channel.
   vec2 offset=vec2(az-strokeEnds.y,reflected.y-.036);
   vec2 lobe=offset/vec2(.011+.28*roughness,.055+.49*roughness);
   arc+=.29*discharge*smoothstep(.12,.58,discharge)*exp(-dot(lobe,lobe));
   env+=vec3(.56,.79,1.)*arc*(hdr?2.3:.9);
 }
 // The air-facing side of the curl reflects the opening through a column
 // of mist. Limit the horizon mirror image on steep parts of the wall.
 float steepness=smoothstep(.21,.81,1.-abs(faceNormal.y));
 float fog=smoothstep(4.,13.,dist)*steepness;
 env=mix(env,vec3(.21,.47,.49),.44*fog);
 spec*=(1.-.74*fog)*(1.-.22*clearFace);
 // The trough reflects the inside of the wave instead of the sky behind it.
 float cover=arch*smoothstep(.0,.8,reflected.y+.42*reflected.x);
 float fres=.026+.974*pow(1.-sat(dot(N,eye)),4.);
 float sunlight=(1.-.73*arch)*(1.-.54*rise);
 float shaft=texture2D(field,vec2(film.x*.19+.09*film.y-.044*time,film.y*.022+.023*warp.x)+.061*vein).g;
 float thickness=smoothstep(.52,3.55,wp.y+noise.b*.42);
 float beam=sat(.28+shaft*.95+a.y*.6);
 float glass=sat(.04+.16*rise+.73*thickness+.18*noise.x)*(.32+.68*sunlight);
 vec3 depth=mix(vec3(.008,.083,.137),vec3(.012,.179,.236),sat(.41+noise.y*.51+.48*rise));
 depth*=1.-.34*arch;
 vec3 marine=mix(vec3(.008,.178,.22),vec3(.038,.593,.535),sat(glass*beam*1.34));
 vec3 water=mix(depth,marine,sat(glass*1.2+.37*rise*beam));
 float stripe=texture2D(field,vec2(.34*film.x+warp.x*.076,(film.y-flow)*.044-.004*time)).g;
 float penetration=smoothstep(.27,.84,stripe*.58+shaft*.42+noise.r*.12);
 float rimLight=smoothstep(3.48,5.57,u.y+.28*noise.b)*rise;
 // Additional path through the rolled lip attenuates red first. Eddies
 // below it scatter light from the exit and the sunlit foam on the far side.
 float path=rise*max(.0,.27+.95*arch+.53*jets.x+.38*noise.g+.41*(1.-shaft));
 vec3 trans=exp(-vec3(.69,.275,.147)*path);
 float strand=texture2D(windField,vec2(.251*film.x+.083*a.x+.023*jets.y-.059*time,.056*(film.y-flow)+.028*warp.x)).x;
 float shaftLight=pow(sat(.36+.45*stripe+.38*jets.y+.31*noise.z+.27*strand),3.);
 water*=1.+rise*(.19*ridges.x+.11*crossing.y+.18*(strand-.5));
 water*=trans*(1.-.16*rise+.23*penetration*rise);
 water+=vec3(.051,.284,.195)*shaftLight*rise*(.41+.68*thickness);
 water+=vec3(.22,.34,.24)*pow(glass,2.)*beam*penetration;
 water+=vec3(.019,.163,.125)*rimLight*(1.-lip)*(.37+penetration);
 water+=vec3(.026,.119,.127)*rise*(.7+noise.b)*shaft;
 water+=vec3(.045,.14,.126)*scatter*thickness;
 // A darker band marks the volume of water above the trough. Along the
 // arch sunlight passes through the thinner, wind-stretched filaments.
 // Integrate the transmitted light over a broader stretch than the
 // sparkling surface. A narrow specular streak should not light up the
 // entire body of the wave passing within reach of the camera.
 float nearFace=clearFace*(1.-smoothstep(1.52,4.63,dist));
 float causticLine=smoothstep(.05,.81,.26+.71*current.x+.39*filament.x+.23*strand);
 float sheetDepth=smoothstep(1.31,4.8,u.y+.42*current.y);
 water*=1.-.28*clearFace*(1.-sheetDepth);
 water+=vec3(.012,.139,.103)*clearFace*causticLine*(.37+.82*sheetDepth);
 water*=1.+clearFace*(.26*current.r+.094*filament.g);
 vec3 subsurface=mix(vec3(.019,.177,.212),vec3(.046,.507,.481),
                       sat(.35+.25*sheetDepth+.48*current.r-.13*arch));
 water=mix(water,subsurface,.29*nearFace);
 vec3 under=mix(vec3(.012,.17,.19),vec3(.11,.49,.49),sat(noise.x+.54));
 env=mix(under,env,smoothstep(-.17,.01,reflected.y));
 env=mix(env,under,cover*.77+arch*.13);
 float weight=(.115+fres*.74)*(.99-.29*arch);
 if(traceWater&&dist<15.&&dot(swept,reflected)>.0){
   vec3 origin=wp+.012*swept;
   RayHit hit=rayCast(origin,reflected);
   if(hit.kind>0){
     vec3 point=origin+hit.t*reflected;
     float visibility=(1.-smoothstep(9.,15.,dist))*(1.-smoothstep(9.,15.,hit.t));
     // At grazing angles the second interface returns mostly sky. Use a
     // continuous footprint instead of cutting a dark line across sun glitter.
     visibility*=smoothstep(.0,.115,dot(swept,reflected));
     if(hit.kind==1){
       float incidence=abs(dot(normalize(hit.normal),reflected));
       float face=smoothstep(.03,.66,hit.station);
       float projected=mix(abs(reflected.y),incidence,face);
       visibility*=smoothstep(.018,.43,projected)*mix(.58,.94,face);
       visibility*=smoothstep(.19,.61,hit.t)*(1.-smoothstep(4.,6.,point.z));
       visibility*=smoothstep(-3.38,-1.94,point.x);
     }else{
       visibility*=1.-smoothstep(.04,.37,roughness*hit.t);
       weight+=visibility*.24*(1.-fres);
     }
     env=mix(env,rayLight(hit,point,roughness),visibility);
     spec*=1.-visibility;
   }
 }
 water=mix(water,env,weight);
 water+=mix(vec3(1.,.787,.49),vec3(.57,.69,.78),storm)*spec*sunlight;
 // Thin, aerated walls transmit skylight through two refracting faces.
 // The outer interface carries a different slope from the inner one.
 vec3 wetRay=refract(-eye,N,1./1.333);
 vec3 outer=normalize(N+.16*tangent*jets.y+vec3(.0,.0,.14*vein.y)+.04*crossing.x*eye);
 vec3 exitRay=refract(wetRay,outer,1.333);
 float valid=step(.64,dot(exitRay,exitRay));
 float thin=smoothstep(4.13,6.08,u.y+.37*noise.g)*smoothstep(.1,.83,deep);
 float hanging=smoothstep(.19,.83,fold)*(1.-smoothstep(-.83,.6,wp.x));
 float above=smoothstep(.06,1.44,wp.y);
 float window=thin*above*(.23+.75*hanging)*(.68+.62*strand-.27*jets.x);
 vec3 through=skyline(mix(-eye,exitRay,valid));
 // Use the angle inside the sheet. Scattering saturates as the
 // transmitted fraction approaches zero in a dense roll.
 float density=max(.03,(.98-.57*thin+.32*jets.y+.28*meander.x+.12*noise.g)/max(.6,-dot(N,wetRay)));
 vec3 transmission=exp(-vec3(1.15,.44,.29)*density);
 vec3 pane=mix(vec3(.008,.34,.48)*(.63+.52*sunlight),through,transmission);
 water=mix(water,pane,sat(window*(1.-.59*fres)*valid));
 // Light converges on the inside wall along the path refracted through the rim.
 vec2 source=vec2(film.x*.21+.017*time-.14*film.y,(film.y-flow)*.087);
 vec2 focus=texture2D(windField,source+.031*vein).rg-.5;
 float caustic=1.-smoothstep(.01,.112,abs(focus.x+.62*focus.y));
 float shafts=rise*(1.-thin)*(.20+.67*penetration)*(.36+.48*beam);
 water+=vec3(.032,.115,.093)*shafts*(.42+.86*caustic+jets.g);
 float flash=pow(sat(dot(reflected,normalize(vec3(-.42,.56,-1.)))),8.);
 water+=vec3(.34,.59,.604)*flash*rise*(.26+.53*strand)*(.34+fres)*(.84+.46*filament.x);
 water+=vec3(.29,.49,.78)*arc*(.31+.8*fres);
 // Two differently sized advected foam fields break into islands and fine veins.
 float lace=texture2D(foam,ribbon*vec2(.72,1.32)+a.rg*.043).r;
 float lace2=texture2D(foam,vec2(.66*film.x+.025*time,film.y*.77-time*.93)+noise.xz*.083).r;
 float lather=.58*lace+.42*lace2;
 // The pitching sheet traps bubbles in narrow strands. Adjacent packets
 // can have a clear glass edge or a foaming lip at the same height.
 float jet=texture2D(foam,vec2(film.x*1.63+.032*time+.13*warp.x,
    .32*(film.y-flow)+.053*fine.y+.014*micro.x)).r;
 float aeration=sat(.11+energy*.85+.52*b.x+.21*fine.g);
 float rim=smoothstep(5.48,6.15,u.y+.41*vein.x+.36*noise.x+.25*fine.g+.37*(jet-.48)+.32*(aeration-.5));
 float laceBand=smoothstep(.54,.81,lather+.24*noise.g);
 float fiber=texture2D(foam,ribbon*vec2(2.08,1.69)+warp*.072).r;
 float bubble=texture2D(foam,d*1.17+vec2(.013*time,.018*time)+rill.xy*.041).r;
 // Bolsas de aire entre la cara de la ola y la cortina. El frente
 // proyectado sobre la capa interior se aparta del externo con el ángulo.
 vec2 refractionShift=.058*reflected.xy*(.34+.66*fres);
 float innerVein=texture2D(foam,ribbon*vec2(.72,1.32)+a.rg*.043+refractionShift).r;
 float depthBand=rise*(1.-smoothstep(5.,17.,dist))*(.54+.46*aeration);
 float trappedAir=smoothstep(.36,.86,innerVein+.41*fiber)*depthBand;
 water*=1.-.14*trappedAir;
 water+=vec3(.021,.205,.231)*trappedAir*(.39+scatter+.53*flash);
 float pattern=smoothstep(.39,.77,.43*fiber+.46*lace2+.23*lace+.18*noise.y);
 float froth=(.09+.26*rise)*laceBand+.051*lace2+(.19+.28*rise)*pattern;
 // Patches of entrained air pass the rider at the speed of the board,
 // with slower upward drift on the face. u.x is a reef coordinate in metres.
 float patchFlow=u.x-.39*time+.55*film.y+.38*warp.x;
 float packet=smoothstep(.21,.91,sin(.74*patchFlow+.96*sin(.28*patchFlow)));
 float washBand=arch*(1.-thin)*packet*(1.-smoothstep(3.,10.,dist));
 froth+=washBand*(.39*laceBand+.31*pattern+.21*fiber);
 water*=1.+washBand*(.29*shaft-.19);
 froth+=.27*smoothstep(.49,.86,bubble+.32*rill.z)*smoothstep(.28,.74,a.y+.43);
 water+=vec3(.11,.23,.20)*max(.0,noise.g)*rise;
 water+=vec3(.32,.68,.64)*pow(sat(.58+noise.x*.89+fine.g*.32),6.)*rise*.36;
 // Narrow, broken reflections from the bright opening on the moving wall.
 float arcLight=pow(sat(dot(reflected,normalize(vec3(-.28,.38,-1.)))),36.);
 float polar=pow(sat(arcLight+flash*.23),3.)*depthBand;
 water+=vec3(.47,.53,.49)*polar*(.27+innerVein);
 water+=vec3(.58,.78,.75)*arcLight*rise*(.18+fres)*(.4+fiber);
 froth+=smoothstep(.29,.97,rim+.50*lather-.08+.34*a.x)*(.37+.27*fiber+.40*aeration);
 // Lenguas finas de espuma en la cresta, sin dientes de recorte en la lejanía.
 float sprayBand=smoothstep(5.02,6.11,u.y+.22*micro.z+.38*noise.g+.29*jet);
 froth+=sprayBand*(.17+.62*jet+.32*bubble)*aeration;
 froth+=smoothstep(5.14,6.12,u.y+.37*jet+.23*noise.x)*smoothstep(.37,.85,jet+.3*lace2+.24*fine.g);
 water*=1.-lip*(.37-.24*jet);
 water+=vec3(.27,.24,.12)*sprayBand*scatter*(.25+jet);
 froth+=smoothstep(5.98,6.17,u.y+.13*noise.x)*(.26+.31*aeration);
 if(u.y>5.64&&dist<14.){
   float holes=.38*noise.z+.157*fine.x+.14*micro.y+.216*(.53-lace2)+.18*(.44-jet);
   float tears=smoothstep(6.06,6.28,u.y+holes*(1.-smoothstep(8.,14.,dist)));
   froth=mix(froth,.58+.38*jet,tears);
   water+=vec3(.34,.27,.22)*tears*(.24+scatter);
 }
 froth*=1.-sat(window)*.59*smoothstep(.12,.65,.33+jets.g+vein.x);
 // Dropping lip feeds a strip of aerated white water at the foot of the barrel.
 float wash=wp.x-strike.x;
 float distanceToJet=length(vec2(wash*.69,wp.y-strike.y));
 float beach=strike.z*(1.-smoothstep(.04,.76,distanceToJet+.24*noise.g));
 float impact=beach*(.67+.56*energy);
 float fringe=1.-smoothstep(.035,.61,abs(wash-.83-.19*energy+.35*vein.x));
 vec2 foamUV=vec2(u.x*.256,(wash-1.84*time)*.39);
 float rush=texture2D(foam,foamUV+.047*warp+.094*noise.xy).r;
 froth+=fringe*strike.z*(1.-rise)*(.32+.41*energy)*(.34+1.38*rush);
 froth+=beach*(.26+.26*noise.z+.37*rush);
 // Microbubbles are pulled into narrow fingers by the accelerating sheet.
 float foamJet=texture2D(foam,jetUV*vec2(2.63,1.67)+.059*jets.xy+.042*micro.xz).r;
 float spit=smoothstep(.4,.85,foamJet+.31*jets.x+.32*fine.g);
 float crestEdge=smoothstep(5.22,6.1,u.y+.29*jets.x+.31*noise.b);
 froth+=crestEdge*(.34*spit+.13*foamJet+.12*aeration);
 water+=vec3(.094,.23,.21)*spit*rise*(.21+.55*shaftLight);
 float foamShadows=sat(.41+.42*noise.g+.62*jets.y+.37*foamJet);
 froth+=impact*(.31+1.3*lather+.5*fine.g);
 // Waterline, rail shadows and the diverging V behind the tail.
 float tail=smoothstep(-.36,.78,wp.z)*(1.-smoothstep(2.,6.,wp.z));
 float yaw=mix(sin(rail.x),-board.y*.138,smoothstep(.4,1.4,wp.z));
 float delta=wp.x-board.x-wp.z*yaw;
 float offset=mix(delta,wp.x-trail.x,smoothstep(.4,1.5,wp.z));
 float span=.208+max(.0,wp.z-.48)*(.32+.069*abs(trail.y)+.19*trail.w);
 float edgeDistance=abs(abs(offset)-span+noise.g*.16);
 vec2 wakeField=disturbance(wp.x+.046*noise.x,u.x+.063*noise.z);
 float churn=wakeField.y*(1.-smoothstep(1.06,1.49,u.y));
 float ridge=smoothstep(.012,.097,wakeField.x);
 float wake=(1.-smoothstep(.016,.21+.07*max(.0,wp.z),edgeDistance));
 wake+=.47*(1.-smoothstep(.05,span+.02,abs(offset)));
 wake*=tail*(1.-rise)*trail.z*(1.-.32*sign(offset)*trail.y);
 float shadow=0.;
 if(abs(wp.z)<1.57&&abs(delta)<1.53&&rise<.55){
   vec3 local=(boardSpace*vec4(wp,1.)).xyz;
   vec2 hull=outline(local.z);
   float edge=abs(local.x)-hull.x;
   float gap=hull.y-local.y;
   float wet=board.z*(1.-smoothstep(.028,.107,gap))*(1.-smoothstep(1.18,1.54,abs(wp.z)));
   float load=sat(.37+sign(local.x)*rail.y+.46*board.w);
   float width=.049+.074*load+.104*board.w+.19*abs(noise.b)+.063*max(.0,local.z);
   float railFoam=1.-smoothstep(.01,width,abs(edge+noise.g*.093));
   railFoam*=smoothstep(-1.,-.26,local.z)*(1.-smoothstep(.89,1.28,local.z));
   // The loaded rail leaves a broken crest just beyond the wetted edge.
   float washOut=wet*load*railFoam*smoothstep(.0,.093,edge);
   water*=1.-.13*wet*load*railFoam;
   froth+=washOut*(.21+.53*ridge+.41*lace);
   froth+=wet*railFoam*(.15+1.12*bubble+.48*load+.45*board.w);
   froth+=wet*smoothstep(.49,.94,local.z)*(1.-smoothstep(1.,1.22,local.z))*(1.-smoothstep(.03,.17,abs(edge)))*(.4+.76*bubble+.8*board.w);
   shadow=(1.-smoothstep(-.08,.21,edge))*(1.-smoothstep(.92,1.16,abs(local.z)));
   shadow*=1.-smoothstep(.023,.36,abs(gap));
 }
 // Retain the narrow breaking edges. Entrained air, no longer a fixed
 // V, is transported through the turns and persists after a landing.
 froth+=wake*(.19+.44*lace+.37*b.x+.24*trail.w);
 float aerated=smoothstep(.045,.74,churn*(.79+.73*lace+.41*noise.g+.46*ridge));
 float striae=texture2D(foam,vec2(.39*u.x,.61*wp.x)+.067*warp+.093*noise.xz).r;
 froth+=aerated*(.41+.94*striae+.62*bubble+.26*ridge);
 froth+=churn*(.16+.26*noise.g+.54*pattern)+.18*churn*ridge;
 water+=vec3(.046,.19,.18)*churn*(1.-aerated);
 float line=1.-smoothstep(.0,spread,off);
 // Displaced water banks up on either side of the narrow furrow.
 // Only the edges entrain air. Let the trough close behind the hand.
 float cut=finger*(1.-smoothstep(.075,.52,age));
 water*=1.-cut*line*.35;
 froth+=finger*(.24*line+fork*(.64+.58*cut))*(.63+1.09*lace+.67*bubble);
 float sprayTip=length((wp-trace.xyz)*vec3(1.,1.,.68));
 froth+=trace.w*(1.-smoothstep(.016,.065,sprayTip))*(.96+.88*lace);
 // Lower-cost tangent-plane approximation in Eco.
 if(!traceWater&&abs(wp.z)<5.&&abs(delta)<3.&&rise<.67){
   vec4 p=reflectionMatrix*vec4(wp,1.);
   vec2 uv=.5+.5*p.xy/max(.01,p.w);
   uv+=vec2(noise.x,.46*noise.y)*.072+rill.rb*.014;
   vec4 rider=texture2D(riderMap,clamp(uv,.001,.999));
   float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
   float amount=rider.a*smoothstep(.0,.05,edge)*(.37+.46*fres);
   vec3 reflection=pow(max(rider.rgb,vec3(0.)),vec3(.4545));
   water=mix(water,reflection,amount*(1.-smoothstep(.0,.67,rise)));
 }
 water*=1.-shadow*.61;
 // Dense, rolling foam wraps over the free edge and casts small shadows
 // on the clearer sheet underneath. The back and face share coordinates.
 vec3 eddy=.52*rill+.73*fine+.29*micro;
 float mass=.42*lace+.43*jet+.58*eddy.r+.24*bubble+.23*current.y;
 float curlFoam=smoothstep(.11,.76,mass+.23*energy+.18*micro.y);
 float roller=sat((.04+.6*crumbling+.41*curtain)*(.17+.92*curlFoam))*rise;
 // The last centimetres of the pitching lip perforate on both faces of
 // the sheet. The sampling position follows the water through a seek.
 float frailty=curtain*smoothstep(.07,.44,fold)*smoothstep(.09,.84,wp.y);
 if(frailty>.2){
   vec2 peel=vec2(.64*u.x-.135*time,.32*wp.y+.61*time);
   vec2 pockets=texture2D(field,peel+.048*eddy.xy).rg;
   float air=texture2D(foam,peel*vec2(2.41,1.45)+.096*pockets).r;
   float voids=.58*pockets.x+.34*pockets.y+.31*air+.076*micro.b-.16;
   float membrane=voids+.94*(1.-frailty);
   // Soft coverage keeps sub-pixel holes stable and preserves early Z.
   float gap=1.-smoothstep(.16,.66,membrane);
   water=mix(water,through*vec3(.97,.99,1.),.94*gap);
   froth*=1.-.96*gap;
 }
 froth*=1.-.29*clearFace;
 froth+=roller*(.55+.69*curlFoam);
 water*=1.-.21*roller*(1.-curlFoam);
 vec3 white=mix(vec3(.47,.75,.81),vec3(1.,.984,.886),sat(.09+.72*lather+.68*noise.y+.15*lip+.2*scatter+.28*bubble));
 vec3 backLight=mix(vec3(.28,.52,.55),vec3(1.,.94,.82),sat(.26+.56*lather+.32*jet+.35*scatter+.18*energy+noise.r*.64));
 white=mix(white,backLight,smoothstep(4.89,6.,u.y));
 white*=mix(vec3(.62,.76,.79),vec3(1.12,1.05,.98),foamShadows)*(1.-.084*curtain);
 white+=vec3(.21,.225,.235)*spit*(.17+.64*crestEdge);
 white=mix(white,mix(vec3(.322,.563,.593),vec3(1.1,1.05,.948),
       sat(.28+.57*curlFoam+.47*eddy.y+.31*bubble+.19*scatter)),sat(.37*curtain+.49*roller));
 // The last metres of the fall carry islands of aerated water. Vary the
 // optical depth to leave clear channels between the stretched strands.
 if(falling>0.){
   float air=smoothstep(.17,.68,.48*lace+.52*jet+.24*lace2+.14*eddy.y);
   float bubbles=smoothstep(.28,.72,.47*fiber+.61*bubble+.31*micro.x);
   float opacity=1.-exp(-max(.0,froth)*(.74+.97*air+.63*bubbles));
   froth=mix(sat(froth),opacity,falling);
   white*=1.+falling*(.14*(air-.39)+.23*(bubbles-.21));
 }
 // Short, wind-stretched whitecaps concentrate where orbits converge.
 float fracture=smoothstep(.27,.77,.56*lace+.71*bubble+.92*noise.x+.29*micro.y);
 float foldFoam=squeeze*(.7+.58*storm)*(.1+.84*fracture);
 froth*=mix(.15,1.,smoothstep(.12,.72,deep));
 froth+=foldFoam*(1.-smoothstep(25.,62.,dist));
 water+=vec3(.005,.061,.053)*squeeze*(.58+.42*fracture);
 // Shoaling water brightens around the basalt. Receding foam leaves a
 // broken collar whose coordinates travel with the reef.
 if(wp.x< -6.)for(int i=0;i<4;i++){
   vec3 rock=shoals[i];
   if(rock.z<=0.)continue;
   vec2 q=(wp.xz-rock.xy)/vec2(4.75,2.9)/rock.z;
   float radial=length(q)+.17*noise.y+.056*sin(time*2.18+q.y*4.);
   float shoal=1.-smoothstep(.79,1.74,radial);
   float wash=shoal*smoothstep(.27,.74,lace+.41*bubble+.42*noise.r);
   float shadow=(1.-smoothstep(.12,.98,length(q-vec2(.03,.43))))*.44;
   water=mix(water,vec3(.092,.56,.514),.29*shoal)*(1.-shadow);
   froth+=wash*(.32+.59*fracture);
 }
 // Fine bubbles sit between larger drifting pockets. Thick islands
 // shade their submerged edges without cutting straight across the wake.
 float pocket=smoothstep(.18,.71,.52*lace2+.48*fiber+.36*meander.y+.19*bubble);
 float broken=sat(.37*rise+.31*curtain+.53*churn+.25*impact)*(1.-filterWidth);
 float cells=1.-exp(-max(.0,froth)*(.76+1.58*pocket+.62*bubble));
 white*=1.+broken*(.22*pocket-.14);
 water=mix(water,white,mix(sat(froth),cells,broken));
 // One shadow depth pass serves the board, the rider and the aerated water.
 if(abs(wp.z)<5.4&&abs(delta)<3.4){
   float occlusion=shade(wp)*(.38-.19*arch);
   water*=1.-vec3(1.,.88,.73)*occlusion;
 }
 float spume=beach*smoothstep(.24,.88,.28+lace+.36*noise.g);
 water=mix(water,vec3(.83,.89,.88),spume*(.18+.41*lace+.28*bubble));
 float glow=pow(sat(dot(-eye,sunDir)),35.)*arch;
 water+=vec3(.25,.15,.06)*glow*(.28+lip*.19);
 float haze=smoothstep(1.,39.,dist);
 // The broken lip hangs in the air in front of the distant face.
 float mist=rise*(.083+.179*lip+.12*curtain)*smoothstep(2.,11.,dist);
 water=mix(water,vec3(.71,.80,.79),mist*(.82+vein.y));
 water=mix(water,vec3(.595,.627,.61),haze*.63);
 water=mix(water,mix(water,vec3(.76,.86,1.)*dot(water,vec3(.23,.64,.13)),.38),storm);
 // Soft shoulder before the 8-bit display buffer. Retain colour in the thin
 // backlit sheet instead of clipping all the green and blue detail to white.
 if(hdr){
   // Keep the depth of the base under the translucent band. White spray
   // inherits the cool shadow of the rolling lip, with a warm fringe at the exit.
   float ceiling=arch*(.59+.41*rise)*(1.-.64*scatter);
   float thick=clearFace*(1.-.87*thin);
   float shaftMask=pow(sat(.32+.66*penetration+.29*current.x+.15*filament.x),3.);
   // Only gas-rich pockets light up. The two scales travel with different
   // layers of the sheet, the finer one accelerating over the falling lip.
   vec2 bubbleFlow=vec2(.84*film.x+.13*time,.46*(film.y-flow))+.14*current+.014*warp;
   vec3 gas=texture2D(fizz,bubbleFlow).rgb;
   vec3 fines=texture2D(fizz,bubbleFlow*2.51+vec2(-.06,.23)*time+.09*vein).rgb;
   float oxygen=sat(.29*rise+1.19*froth+.42*curtain+.58*beach)*smoothstep(.03,.64,.38+noise.g+current.x);
   float facing=pow(sat(dot(reflected,normalize(vec3(-.47,.27,-1.)))),11.);
   vec3 salt=vec3(.31,.72,.75)*(.12*gas.g+.086*fines.g)
       +vec3(1.,.92,.74)*(.46*gas.b+.25*fines.b)*(.22+.44*scatter+.48*penetration);
   water*=1.-oxygen*(.59*gas.r+.43*fines.r);
   water+=salt*oxygen;
   float shimmer=pow(sat(.45+skin.y+.53*micro.x),5.)*rise;
   water+=vec3(.52,.72,.77)*shimmer*(.086+.79*facing+.14*thickness);
   vec3 tint=mix(vec3(1.),vec3(.46,.74,.84),ceiling);
   vec3 radiance=linearLight(min(water,vec3(2.85)))*tint;
   radiance*=1.-.38*thick-.18*arch;
   radiance+=vec3(.011,.106,.076)*shaftMask*thick*(.26+sheetDepth);
   radiance+=vec3(.17,.36,.32)*shimmer*pow(sat(fres+.25),2.);
   radiance+=vec3(.15,.25,.27)*facing*clearFace*(.09+.5*strand);
   radiance+=vec3(.5,.234,.052)*pow(scatter,3.)*crestEdge*foamShadows*(1.-storm);
   gl_FragColor=vec4(radiance,1.);
   return;
 }
 vec3 peak=max(water-.72,vec3(0.));
 water=min(water,vec3(.72))+.28*(1.-exp(-peak/.28));
 gl_FragColor=vec4(water,1.);
}`
function makeField(){
  const side=256,bytes=new Uint8Array(side*side*4)
  let seed=833
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let k=0;k<3;k++){
    const map=new Float32Array(side*side)
    for(let size=4;size<=256;size*=2){
      const grid=Float32Array.from({length:size*size},()=>next()-.5)
      const sample=(x,y)=>grid[(x%size)+(y%size)*size]
      for(let j=0;j<side;j++)for(let i=0;i<side;i++){
        let x=i*size/side,y=j*size/side
        let u=x%1,v=y%1;x|=0;y|=0
        u=u*u*(3-2*u);v=v*v*(3-2*v)
        map[j*side+i]+=((1-v)*(sample(x,y)*(1-u)+sample(x+1,y)*u)+v*(sample(x,y+1)*(1-u)+sample(x+1,y+1)*u))*.31
      }
    }
    for(let i=0;i<map.length;i++)bytes[i*4+k]=Math.max(0,Math.min(255,128+map[i]*222))
  }
  const tex=new T.DataTexture(bytes,side,side)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true
  return tex
}
export function ocean(scene,mirror,key,lighting=illumination()){
 const loader=new T.TextureLoader(),sky=loader.load(skyUrl),foam=loader.load(foamUrl)
 foam.wrapS=foam.wrapT=T.RepeatWrapping;foam.anisotropy=2
 const uniforms={...lighting,sky:{value:sky},foam:{value:foam},fizz:{value:bubbles()},windField:{value:windSlopes()},field:{value:makeField()},time:{value:0},trace:{value:new T.Vector4()},board:{value:new T.Vector4()},rail:{value:new T.Vector2()}}
 const coast=skerries(scene,lighting,uniforms.field.value)
 uniforms.shoals={value:coast.centres}
 uniforms.boardSpace={value:new T.Matrix4()}
 uniforms.sunDepth={value:null}
 uniforms.lightSpace={value:key.shadow.matrix}
 uniforms.riderMap={value:mirror.texture}
 uniforms.reflectionMatrix={value:mirror.matrix}
 uniforms.history={value:Array.from({length:50},()=>new T.Vector4())}
 const dome=new T.Mesh(new T.SphereGeometry(260,36,20),new T.ShaderMaterial({
   uniforms,side:T.BackSide,depthWrite:false,
   vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:skyFn+forkLight+`varying vec3 ray;
   uniform sampler2D field;
   uniform float time;
   void main(){
     vec3 dir=normalize(ray);
     vec3 color=skyline(dir);
     // Wind-combed spray at the horizon softens the far water contact.
     float bank=exp(-abs(dir.y)*68.);
     float haze=texture2D(field,dir.xy*vec2(1.39,9.2)-vec2(.011*time,.0)).g;
     color=mix(color,mix(vec3(1.,.64,.38),vec3(.72,.79,.86),storm),bank*(.12+.24*haze));
     if(dir.y<0.){
       float depth=-dir.y;
       vec2 p=dir.xz*(cameraPosition.y+.52)/max(depth,.007);
       float rip=texture2D(field,p*vec2(.12,.34)-time*.082).x;
       float wind=texture2D(field,p*.027+time*.014).g;
       vec3 farWater=mix(vec3(.025,.16,.22),vec3(.23,.47,.50),.45*rip+.34*wind);
       farWater+=vec3(.48,.30,.18)*smoothstep(.58,.88,.72*rip+.28*wind);
       color=mix(color,farWater,smoothstep(.009,.07,depth));
     }
     if(hdr){
       vec3 offset=dir-solar;
       float d2=dot(offset,offset);
       float disk=1.-smoothstep(.000060,.000113,d2);
       float glow=exp(-d2*480.);
       color=linearLight(color);
       color+=mix(vec3(1.,.608,.227),vec3(.22,.26,.28),storm)*(8.6*disk+.42*glow);
     }
     float footprint=strokeFootprint(dir);
     float flash=lightning(atan(dir.x,-dir.z),dir.y,clamp(log2(footprint),0.,3.));
     color+=vec3(.63,.85,1.)*flash*(hdr?4.6:1.2);
     gl_FragColor=vec4(color,1.);
   }`
 }))
 dome.renderOrder=-2;scene.add(dome)
 const geo=new T.BufferGeometry()
 const solver=waterField()
 const pixels=new Uint8Array(columns*rows*4)
 const ripples=new T.DataTexture(pixels,columns,rows,T.RGBAFormat,T.UnsignedByteType)
 ripples.name='BRAVA · Presión y aire'
 ripples.magFilter=ripples.minFilter=T.LinearFilter
 uniforms.ripples={value:ripples}
 uniforms.grid={value:new T.Vector2()}
 const cells=new Float32Array(nx*nz*4)
 const rays=rayScene(cells,nx)
 uniforms.traceWater={value:false}
 uniforms.hierarchy={value:rays.texture}
 uniforms.deckPaint={value:rays.paint}
 const profile=new T.DataTexture(cells,nx,nz,T.RGBAFormat,T.FloatType)
 uniforms.profile={value:profile}
 uniforms.distanceAlong={value:0}
 // Vertex IDs index the data texture. Static areas never need per-frame updates.
 for(let k=0;k<nz;k++){
   const z=6-.124*Math.min(44,k)-.076*Math.max(0,k-44)-.000454*Math.max(k-145,0)**3
   for(let i=0;i<nx;i++){
     const j=(k*nx+i)*4,q=i-180
     cells[j+2]=z
     if(i<=75){
       const x=toe+(i-75)*.0975-.00058*Math.max(0,54-i)**3
       cells[j]=x;cells[j+1]=floor(x)
     }else if(q>=0)cells[j]=9.8+.13*q+.00119*q**3
   }
 }
 const ix=[]
 for(let k=0;k<nz-1;k++)for(let i=0;i<nx-1;i++){
   const j=k*nx+i;ix.push(j,j+1,j+nx,j+nx,j+1,j+nx+1)
 }
 geo.setIndex(ix)
 const sea=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide}))
 sea.frustumCulled=false;scene.add(sea)
 lipFringe(scene,uniforms,surfaceShader,nz)
 // The shadow pass precedes surface shading in both quality modes.
 sea.onBeforeRender=()=>{uniforms.sunDepth.value=key.shadow.map.texture}
 function draw(s,hand=contact(s),pose){
   coast.update(s)
   solver.update(s)
   solver.pack(pixels);ripples.needsUpdate=true
   uniforms.grid.value.set(solver.origin,((s.tick%2)+(s.subTick||0))*.5)
   poseMatrix(s,uniforms.boardSpace.value).invert()
   uniforms.time.value=s.t;uniforms.board.value.set(s.x,s.heading,1-smooth(.012,.165,s.air),s.splash)
   uniforms.rail.value.set(boardMotion(s).yaw,s.lean)
   uniforms.trace.value.set(hand.x,hand.y,hand.z,+s.touch)
   const t=s.t
   for(let k=0;k<nz;k++){
     const z=cells[k*nx*4+2]
     if(k<50)uniforms.history.value[k].fromArray(wakeAt(s,Math.max(0,z)))
     const travel=s.d-z
     // La ondulación de la cresta se filtra antes de la malla lejana.
     const w=reef(t,z,travel,shape(t,z))
     // Filter wavelets when the distance between rows exceeds the wavelength.
     const detail=1-smooth(.18,.64,.076+.001362*Math.max(0,k-145)**2)
     const lip=crest(w,travel,t,detail)
     cells[(k*nx+156)*4+3]=lip.energy
     cells[(k*nx+157)*4+3]=w.reef.height
     cells[(k*nx+158)*4+3]=w.reef.sweep
     cells[(k*nx+159)*4+3]=lip.strike.x
     cells[(k*nx+160)*4+3]=lip.strike.y
     cells[(k*nx+161)*4+3]=lip.strike.power
     cells[(k*nx+162)*4+3]=w.reef.spill
     const mark=fingerTrail(s,hand,z)
     cells[(k*nx+163)*4+3]=mark?.x??hand.x
     cells[(k*nx+164)*4+3]=mark?.y??hand.y
     cells[(k*nx+165)*4+3]=mark?.strength??0
     for(let i=0;i<=155;i++){
       const j=(k*nx+i)*4
       cells[j+3]=w.curl
       if(i<=75)continue
       const [x,y]=facePoint(w,lip,(i-75)/40,i-75)
       cells[j]=x
       cells[j+1]=y
     }
     // Roll a finite sheet over the lip, then taper the back of the wave
     // into open water. The aerial and the barrel see opposite sides of it.
     const j=(k*nx+155)*4,edge=cells[j],height=cells[j+1]
     const thickness=(.043+.195*lip.energy)*(.32+.68*w.reef.height)*(1-.74*w.curl)
     const roll=thickness*(1-.44*w.kick)
     const apexX=Math.max(edge+.52,2.46-1.58*w.curl+.21*lip.roll)
     const apexY=Math.max(height+1.17*thickness,cells[j-48+1]+.13*w.reef.height-.74*w.kick,cells[j-76+1]+.23*w.reef.height-.82*w.kick)+roll*.6
     for(let i=1;i<=24;i++){
       const h=j+4*i
       if(i<=4){
         const a=i*Math.PI/4
         cells[h]=edge-roll*.54*Math.sin(a)
         cells[h+1]=height+thickness*.52*(1-Math.cos(a))
       }else if(i<=14){
         const v=(i-4)/10
         cells[h]=edge+(apexX-edge)*v*(1-.66*w.curl*(1-v))
         const up=1-(1-v)**2.8
         cells[h+1]=height+1.04*thickness+(apexY-height-1.04*thickness)*up
       }else{
         const v=(i-14)/11
         cells[h]=apexX+(9.8-apexX)*v
         cells[h+1]=apexY-(apexY+.09)*smooth(0,1,v)
       }
     }
   }
   uniforms.distanceAlong.value=s.d
   profile.needsUpdate=true
   uniforms.traceWater.value=!!pose
   if(pose)rays.update(s,pose)
 }
 draw.sky=sky
 draw.slopes=uniforms.windField.value
 draw.foam=foam
 draw.field=uniforms.field.value
 return draw
}
