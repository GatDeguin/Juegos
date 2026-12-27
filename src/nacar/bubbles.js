import * as T from 'three'

// The quad bounds a volume. Reconstruct its surface per camera ray so a passing
// bubble can fill a corner of the view without exposing a polygonal outline.
const volume=`
uniform float time,travel,deep,level;
uniform mat4 eyeWorld;
varying vec3 center;
varying mat3 warp;
varying vec4 motion;
`

const vertexShader=volume+`
attribute vec4 seed;
attribute float wake;
uniform float breath;
void main(){
  float r=seed.w;
  float size=smoothstep(.021,.128,r);
  float phase=dot(seed.xyz,vec3(2.07,3.62,1.74));
  float clock=phase+time*(4.14+1.98*cos(phase));
  vec3 p=seed.xyz;
  p.x+=.22*sin(seed.y+time)+size*.037*sin(clock);
  p.y=mod(seed.y+time*(1.45+.68*(r-.08)),12.)-4.;
  p.z=mod(seed.z+travel+17.,18.)-17.;
  float column=smoothstep(.0,.38,p.y+4.)*smoothstep(.0,.35,min(level,8.)-p.y);
  // A few smaller beads trail a large pocket of air in its wake.
  if(wake>0.){
    float spin=phase+2.41*wake;
    float trail=clock*.56+spin;
    p+=r*vec3(.85*cos(spin)+.42*sin(trail),-1.1-.56*wake+.19*cos(trail),.7*sin(spin));
    r*=.08+.106*(.5+.5*sin(2.2*spin));
    size=0.;
  }
  if(wake<0.){
    // Air from the regulator follows the same respiration phase as the sound.
    float u=fract(breath-.44-seed.y)*5.6;
    p=vec3(seed.x*(.152+.107*u+.014*cos(clock)),.73*u-.244,-.284-.073*u+seed.z);
    column=.75*smoothstep(.01,.19,u)*(1.-smoothstep(.68,1.,u));
    center=p;
  }else center=(viewMatrix*vec4(p,1.)).xyz;

  // Large bubbles flatten and rock as they rise. Maintain an approximately
  // constant volume during the oscillation by expanding the other two axes.
  float height=1.-size*(.31+.065*sin(clock*1.53));
  float roll=.27*size*sin(clock+.53);
  float c=cos(roll),s=sin(roll);
  float bulge=1.+.065*size*cos(clock*.88);
  vec3 axes=vec3(bulge/sqrt(height),height,1./(bulge*sqrt(height)));
  warp=mat3(c/axes.x,-s/axes.y,0.,s/axes.x,c/axes.y,0.,0.,0.,1./axes.z)*mat3(eyeWorld);
  float radius=r*(.68-.125*size);
  float fade=smoothstep(4.1,10.5,-center.z/radius)*(1.-smoothstep(12.,17.,-p.z));
  fade*=column;
  motion=vec4(radius,size,clock,fade);
  if(fade<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec4 clip=projectionMatrix*vec4(center,1.);
  vec2 lensScale=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
  vec2 bounds=1.77*radius*sqrt(1.+center.xy*center.xy/(center.z*center.z));
  clip.xy+=position.xy*bounds*lensScale;
  gl_Position=clip;
}`

const liquid=volume+`
uniform sampler2D frameTex,scatterTex,glowTex,wave,sunDepth;
uniform vec3 toSun;
uniform mat4 sunView;

vec3 sceneAt(vec2 uv){
  return textureLod(frameTex,uv,0.).rgb+textureLod(scatterTex,uv,0.).rgb+.21*textureLod(glowTex,uv,0.).rgb;
}

// Reproject the outgoing light ray onto the reef. Guard the edges of the
// viewport and reject samples of objects in front of the bubble.
vec3 through(vec3 exitPoint,vec3 outgoing,vec2 uv,float distance){
  float depth=max(0.,viewZ(uv)+exitPoint.z);
  vec3 destination=exitPoint+outgoing*depth/max(.16,-outgoing.z);
  vec2 projected=.5+.5*destination.xy/(max(.05,-destination.z)*lens);
  vec2 offset=projected-uv;
  float radius=motion.x/(2.*lens.y*max(.06,-center.z));
  offset/=1.+length(offset*vec2(lens.x/lens.y,1.))/(radius*1.76);
  vec2 sampleUV=uv+offset;
  vec2 border=min(sampleUV,1.-sampleUV);
  float valid=smoothstep(.0,.033,min(border.x,border.y))*step(distance,viewZ(sampleUV));
  vec2 duv=pixel*min(1.3,radius*.047/pixel.y);
  vec2 side=vec2(duv.x,-duv.y);
  vec3 filtered=.5*textureLod(frameTex,sampleUV,0.).rgb+.125*(
    textureLod(frameTex,sampleUV+duv,0.).rgb+textureLod(frameTex,sampleUV-duv,0.).rgb+
    textureLod(frameTex,sampleUV+side,0.).rgb+textureLod(frameTex,sampleUV-side,0.).rgb);
  filtered+=textureLod(scatterTex,sampleUV,0.).rgb+.21*textureLod(glowTex,sampleUV,0.).rgb;
  return mix(sceneAt(uv),filtered,valid);
}

vec3 reflectedWater(vec3 ray,vec3 hit,vec2 uv){
  vec3 d=mat3(eyeWorld)*ray;
  vec3 p=(eyeWorld*vec4(hit,1.)).xyz;
  vec3 sc=(sunView*vec4(p,1.)).xyz*.5+.5;
  float lit=step(sc.z-.001,textureLod(sunDepth,sc.xy,0.).x);
  vec2 surface=p.xz-vec2(0.,travel)+d.xz*min(11.,level-p.y)/max(.32,d.y);
  vec2 q=surface*.128+time*vec2(.021,.014);
  float ripple=textureLod(wave,q,3.).g;
  float waterline=smoothstep(.59,.77,d.y+.55*(ripple-.5));
  float glint=pow(max(0.,dot(d,toSun)),53.);
  vec3 environment=mix(vec3(.001,.008,.024),vec3(.008,.115,.234),smoothstep(-.9,.72,d.y));
  environment+=waterline*mix(vec3(.028,.39,.67),vec3(1.86,2.45,2.7),smoothstep(.44,.79,ripple));
  environment+=vec3(3.3,3.8,4.2)*glint;
  environment*=mix(.59,1.,lit)*(1.-deep*.56);
  // Parts of the wall facing the camera reflect the local scene back at us.
  vec2 direction=ray.xy/max(.15,-ray.z)-hit.xy/(-hit.z);
  vec2 q2=uv+.5*direction/((1.+2.75*length(direction))*lens);
  vec2 edge=min(q2,1.-q2);
  float visible=smoothstep(.0,.055,min(edge.x,edge.y))*smoothstep(.06,.67,-ray.z);
  return mix(environment,sceneAt(q2),.65*visible*step(-hit.z,viewZ(q2)));
}

void main(){
  vec2 uv=gl_FragCoord.xy*pixel;
  vec3 ray=normalize(vec3((uv*2.-1.)*lens,-1.));
  vec3 axis=warp*ray;
  vec3 origin=warp*(-center)/motion.x;
  float along=-dot(origin,axis)/dot(axis,axis);
  vec3 q=origin+along*axis;
  float size=motion.y,t=motion.z;
  // Low-order traveling ripples vary both the contour and the local normal.
  vec3 k=vec3(3.2,1.1,2.4),j=vec3(-1.4,4.3,2.6);
  float u=dot(k,q)+t,v=dot(j,q)-t*.78;
  // Bound the cap profile outside the bubble. The cubic alone would produce
  // a second surface at the corners of a foreshortened bounding quad.
  float h=clamp(q.y,-1.2,1.2);
  float shape=1.+size*(.038*sin(u)+.023*sin(v)+.1*h*(h*h-.5));
  vec3 slope=size*(k*.038*cos(u)+j*.023*cos(v)+vec3(0.,.1*(3.*h*h-.5),0.));
  slope-=axis*dot(slope,axis)/dot(axis,axis);
  float gap=shape*shape-dot(q,q);
  float soft=clamp(fwidth(gap)*.56,.001,.85);
  if(gap< -soft)discard;
  float first=along-sqrt(max(0.,gap)/dot(axis,axis));
  vec3 hit=ray*first*motion.x;
  if(viewZ(uv)<-hit.z||first<=0.)discard;
  vec3 local=origin+axis*first;
  mat3 normals=transpose(warp);
  vec3 n=normalize(normals*(local-shape*slope));
  float cosine=clamp(-dot(ray,n),0.,1.);

  // Water to air, then air to water on the far wall. At a grazing angle
  // the water/air interface becomes a mirror (total internal reflection).
  const float eta=1.333;
  float kAir=1.-eta*eta*(1.-cosine*cosine);
  float aa=clamp(soft*1.2,.055,.31);
  float mirror=1.-smoothstep(-aa,aa,kAir);
  float airCos=sqrt(max(.001,kAir));
  vec3 interior=normalize(eta*ray+(eta*cosine-airCos)*n);
  vec3 d=warp*interior;
  float chord=max(0.,-2.*dot(local,d)/dot(d,d));
  vec3 exitNormal=normalize(normals*(local+chord*d));
  vec3 transmitted=refract(interior,-exitNormal,1./eta);
  vec3 behind=through(hit+motion.x*interior*chord,transmitted,uv,-hit.z);
  vec3 reflection=reflectedWater(reflect(ray,n),hit,uv);
  vec2 water=vec2(eta*cosine,cosine),air=vec2(airCos,eta*airCos);
  vec2 f=(water-air)/(water+air);
  float fresnel=.5*dot(f,f);
  vec3 col=mix(behind,reflection,mix(fresnel,.94,mirror));
  col*=1.-.24*exp(-abs(kAir)*9.);
  col+=vec3(.58,.9,1.)*pow(1.-cosine,4.)*(.77-.44*deep);
  float alpha=motion.w*smoothstep(-soft,soft,gap);
  alpha*=1.-.65*smoothstep(4.,14.,-hit.z)-.13*deep;
  gl_FragColor=vec4(max(col,vec3(.0)),alpha);
`

export function bubblePass(renderer,camera,uniforms,seeds,depth,finish){
  const geometry=new T.InstancedBufferGeometry()
  geometry.copy(new T.PlaneGeometry(2,2))
  const centers=[],wake=[]
  for(let i=0;i<seeds.length;i+=4){
    const count=seeds[i+3]>.075?2+(i/4)%3:0
    for(let j=0;j<=count;j++){
      centers.push(seeds[i],seeds[i+1],seeds[i+2],seeds[i+3])
      wake.push(j)
    }
  }
  for(let i=0;i<32;i++){
    centers.push(i%2?1:-1,.024*(i%12),.039*Math.sin(7*i),.002+.009*Math.abs(Math.cos(17*i))**3)
    wake.push(-1)
  }
  geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(centers),4))
  geometry.setAttribute('wake',new T.InstancedBufferAttribute(new Float32Array(wake),1))
  geometry.instanceCount=wake.length
  const material=new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader:depth+liquid+finish+'\n}',
    transparent:true,depthWrite:false,depthTest:false
  })
  const swarm=new T.Mesh(geometry,material)
  swarm.frustumCulled=false
  return ()=>{
    // The resolved scene and its depth are ready to sample at this point.
    const clear=renderer.autoClear
    renderer.autoClear=false
    try{renderer.render(swarm,camera)}
    finally{renderer.autoClear=clear}
  }
}
