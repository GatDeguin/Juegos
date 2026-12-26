import {grit} from './surfaces.js'
import {sunDirection} from './lighting.js'

// El panorama conserva el relieve del valle. La capa de nubes, la bóveda
// de color y la corona solar se evalúan en direcciones del mundo.
const volume=`
uniform sampler2D weather;
uniform float weatherTime;
uniform bool simpleSky,quietSky;
uniform vec3 skySun;
varying vec3 lineOfSight;
float cloudField(vec3 p){
  vec2 a=p.xz+vec2(.077,-.091)*p.y;
  vec2 b=p.zy+vec2(-.13,.14)*p.x;
  vec3 broad=textureLod(weather,a,0.).rgb;
  vec3 billow=textureLod(weather,b,0.).rgb;
  return dot(broad,vec3(.46,.17,.055))+dot(billow,vec3(.21,.072,.033));
}
// Descarga lejana ramificada por desplazamiento del punto medio a varias
// escalas. No cambia la exposición de la pista ni destella sobre la cámara.
float forkLight(vec2 p,float seed){
  float amp=.028;
  float y=p.y*12.;
  for(int i=0;i<6;i++){
    p.x+=amp*(textureLod(weather,vec2(seed,y/256.),0.).a-.5);
    y*=2.13;amp*=.58;
  }
  return exp2(-abs(p.x)*760.);
}
vec3 eveningSky(vec3 dir,vec3 panorama){
  float mu=max(dot(dir,skySun),0.);
  float high=smoothstep(-.028,.39,dir.y);
  float glow=pow(mu,8.);
  vec3 air=mix(vec3(.52,.55,.64),vec3(.068,.185,.387),sqrt(high));
  air+=vec3(1.,.44,.108)*(.47*glow+1.28*pow(mu,125.)+7.*pow(mu,3900.));
  if(simpleSky)return mix(panorama,air,.42);
  // Cortar cada rayo con dos planos paralelos y recorrer el estrato en altura.
  vec3 stride=dir/max(.106,dir.y+.114);
  vec3 start=stride*.108+vec3(.0013,0.,-.00067)*weatherTime;
  vec3 radiance=vec3(0.);
  float transmit=1.;
  for(int i=0;i<10;i++){
    float h=(float(i)+.5)*.1;
    vec3 q=start+stride*(h*.049);
    q.y+=h*.097;
    float rho=cloudField(q);
    float density=smoothstep(.492,.68,rho)*smoothstep(.0,.23,h)*(1.-smoothstep(.63,1.,h));
    float atten=exp(-density*.49);
    float scatter=clamp(.54+2.5*(rho-cloudField(q+skySun*.032))+.54*h-.34*density,.09,1.);
    vec3 cloud=mix(vec3(.17,.206,.31),vec3(1.01,.723,.577),scatter);
    cloud+=vec3(1.16,.69,.29)*glow*(.35+scatter);
    radiance+=transmit*(1.-atten)*cloud;
    transmit*=atten;
  }
  vec3 sky=mix(panorama,air*transmit+radiance,.62);
  float storm=1.-smoothstep(.0,.69,abs(mod(weatherTime+5.,29.)-14.5));
  if(!quietSky&&storm>0.&&dir.x<-.08&&dir.z<0.){
    vec2 p=vec2(dir.x+.39,dir.y-.124);
    float fork=forkLight(p+vec2(.14*p.y,0.),.7);
    float twig=forkLight(p+vec2(-.43*p.y,0.),.33)*(1.-smoothstep(-.013,.0,p.y));
    float halo=exp(-39.*dot(p,p));
    sky+=storm*vec3(.54,.62,1.)*halo*(.12+.94*fork+.56*twig);
  }
  return sky;
}
`
export function skyVolume(material){
  const clock={value:0},simple={value:false},quiet={value:false}
  const base=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    base(shader)
    Object.assign(shader.uniforms,{weather:{value:grit},weatherTime:clock,simpleSky:simple,quietSky:quiet,
      skySun:{value:sunDirection.clone().normalize()}})
    shader.vertexShader='varying vec3 lineOfSight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lineOfSight=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
    `)
    shader.fragmentShader=volume+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float horizon=smoothstep(.536,.614,vMapUv.y);
      if(horizon>.001)diffuseColor.rgb=mix(diffuseColor.rgb,eveningSky(normalize(lineOfSight),diffuseColor.rgb),horizon);
    `)
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function update(r,low,stable){
    clock.value=r.t
    simple.value=low
    quiet.value=stable||reduced.matches
  }
  update.simple=simple
  return update
}
