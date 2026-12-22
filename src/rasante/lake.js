import * as T from 'three'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'

// The screen projection is recomputed from the reflected camera, including
// head parallax. Only wave slopes move through the world-space shoreline.
export function glacialLake(noiseMap,sky,time){
 const surface=new Reflector(new T.PlaneGeometry(2400,1850),{
  textureWidth:896,textureHeight:504,multisample:0,clipBias:.001,
  shader:{
   uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},
   vertexShader:`
    uniform mat4 textureMatrix;
    varying vec3 world;
    varying vec4 projected;
    void main(){
     projected=textureMatrix*vec4(position,1.);
     world=(modelMatrix*vec4(position,1.)).xyz;
     gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
   fragmentShader:`
    uniform sampler2D noiseMap,sky,tDiffuse;
    uniform float time;
    uniform bool planar;
    varying vec3 world;
    varying vec4 projected;
    void main(){
     vec3 sight=world-cameraPosition;
     float dist=length(sight);
     vec3 ray=sight/dist;
     vec2 p=world.xz;
     // Short wind lines across two longer trains of capillary waves.
     vec2 w=p*mat2(.954,-.30,.30,.954);
     vec2 wind=vec2(.86,-.37)*time;
     float chop=texture2D(noiseMap,(w-wind)*vec2(.0031,.012)).g;
     float swell=texture2D(noiseMap,(p+wind*.43)*vec2(.0018,.0047)).g;
     float ripples=texture2D(noiseMap,(p+.14*wind)*vec2(.022,.097)+.018*chop).r;
     float rip=texture2D(noiseMap,(p-.23*wind)*vec2(.011,.041)+.04*swell).g;
     vec2 tilt=vec2(.036*(swell-.28)+.053*(rip-.34),.031*(chop-.34)+.089*(ripples-.24)+.037*(rip-.32));
     float incidence=clamp(-ray.y+tilt.y,.0,1.);
     float fresnel=.051+.87*pow(1.-incidence,3.55);
     vec3 reflected;
     if(planar){
      vec2 uv=projected.xy/projected.w;
      vec2 d=tilt*vec2(.49,.93)*(.61+incidence);
      vec2 address=clamp(uv+d,.004,.996);
      vec2 blur=vec2(.0012,.0039)*(.78+chop);
      reflected=.50*texture2D(tDiffuse,address).rgb+.25*(texture2D(tDiffuse,address+blur).rgb+texture2D(tDiffuse,address-blur).rgb);
     }else{
      vec2 uv=vec2(.474+.47*atan(ray.x,-ray.z),.715+.76*asin(incidence));
      reflected=texture2D(sky,clamp(uv+tilt,.003,.99)).rgb;
     }
     float r=-world.z*.014+sign(world.x)*3.;
     float shore=246.+sin(r*.55)*112.+sin(r*1.39)*41.+sin(r*3.1)*18.+sin(r*9.)*6.;
     float coastal=1.-smoothstep(-10.,94.,shore+12.-abs(world.x)+chop*14.);
     // Suspended rock flour near the shore. Avoid tracing a false hard edge
     // through the distant mist as the lake fades into the background.
     vec3 deep=mix(vec3(.004,.036,.067),vec3(.008,.095,.133),smoothstep(.04,.85,.48*swell+.52*chop));
     deep=mix(deep,vec3(.016,.061,.074),coastal*.76);
     deep*=.59+.63*smoothstep(.04,.87,incidence)+.47*rip;
     vec3 color=mix(deep,reflected*vec3(.85,.96,1.06),clamp(fresnel+.24-.16*incidence,.0,.91));
     float shaft=ray.x+.594+.41*tilt.x+.083*(swell-.32);
     float band=exp(-46.*shaft*shaft);
     float sun=exp(-405.*shaft*shaft);
     vec2 across=vec2(p.x+.08*p.y,p.y-.19*p.x)+vec2(3.*chop,1.4*swell+.38*rip);
     float riffle=texture2D(noiseMap,(w+.18*wind)*vec2(.012,.083)+.11*chop).g;
     float windLine=texture2D(noiseMap,across*vec2(.0031,.051)+vec2(.0,.007*time)).g;
     float fleck=smoothstep(.205,.51,ripples+.23*rip+.22*windLine);
     color*=.924+.23*windLine+.17*riffle;
     color+=vec3(.035,.057,.071)*smoothstep(.37,.81,windLine+.34*ripples+.31*riffle);
     color+=vec3(1.,.552,.203)*(.097*band+(.87*band+2.14*sun)*fleck*fleck)*(.42+chop);
     color+=vec3(.08,.108,.155)*smoothstep(235.,790.,dist);
     gl_FragColor=vec4(color,1.-smoothstep(495.,905.,dist));
     #include <colorspace_fragment>
    }`
  }
 })
 const planar={value:false}
 Object.assign(surface.material.uniforms,{noiseMap:{value:noiseMap},sky:{value:sky},time,planar})
 surface.material.transparent=true
 const reflect=surface.onBeforeRender
 surface.onBeforeRender=function(renderer,scene,camera){
  planar.value=surface.userData.planar
  if(planar.value)reflect.call(this,renderer,scene,camera)
 }
 return surface
}
