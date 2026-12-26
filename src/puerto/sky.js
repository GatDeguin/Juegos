import * as T from 'three'

function field(random){
  const n=256,data=new Uint8Array(n*n*4)
  for(let i=0;i<data.length;i+=4){
    data[i]=random()*256;data[i+1]=random()*256;data[i+2]=random()*256;data[i+3]=255
  }
  // Pack adjacent Z slices together so that one bilinear read replaces two.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)
    data[4*(y*n+x)+1]=data[4*(((y+17)%n)*n+(x+39)%n)]
  const texture=new T.DataTexture(data,n,n)
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true;texture.needsUpdate=true
  return texture
}

const vertexShader=`
varying vec3 world;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const air=`
varying vec3 world;
uniform sampler2D turbulence;
uniform float seconds;
uniform vec3 sun;
uniform int detail;
float valueNoise(vec2 uv){return textureLod(turbulence,uv/256.,0.).r;}
float octave(vec3 p){
  float y=floor(p.y);
  vec2 q=p.xz+vec2(39.,17.)*y;
  vec2 layers=textureLod(turbulence,q/256.,0.).rg;
  return mix(layers.r,layers.g,smoothstep(0.,1.,fract(p.y)));
}
float vapor(vec3 p){
  return .55*octave(p)+.29*octave(p*2.31)+.16*octave(p*5.12);
}
`

const skyShader=air+`
void main(){
  vec3 d=normalize(world-cameraPosition);
  float h=max(.0,d.y);
  float r=length(d-sun);
  vec3 col=mix(vec3(.94,.28,.085),vec3(.058,.162,.33),smoothstep(.025,.236,h));
  col=mix(col,vec3(.037,.112,.227),smoothstep(.22,.8,h));
  float flare=exp(-13.7*r);
  col+=vec3(1.56,.58,.119)*flare;
  float sunbeam=pow(max(0.,dot(d,sun)),28.);
  if(h>.005){
    // March from the bottom of a thin bank of clouds to its upper edge.
    float trans=1.;
    vec3 scatter=vec3(0.);
    int steps=detail==2?9:(detail==1?5:3);
    for(int i=0;i<9;i++){
      if(i>=steps||trans<.04)break;
      float k=(float(i)+.5)/float(steps);
      vec3 p=d*((1.95+.92*k)/(h+.047));
      p.x+=.024*seconds;
      float density=vapor(p*vec3(.88,2.1,.93))-.44-.53*(k-.5)*(k-.5);
      float opacity=1.-exp(-max(0.,density)*11./float(steps));
      vec3 light=mix(vec3(.14,.11,.18),vec3(1.69,.56,.21),clamp(k+.3-1.7*density,0.,1.));
      scatter+=trans*opacity*(light+sunbeam*vec3(.6,.215,.08));
      trans*=1.-opacity;
    }
    col=mix(col,col*trans+scatter,smoothstep(.005,.064,h));
  }
  col+=vec3(4.7,1.67,.46)*exp(-54.*r)+vec3(12.,10.,7.)*(1.-smoothstep(.018,.021,r));
  col+=sunbeam*vec3(.32,.13,.03)*valueNoise(vec2(atan(d.y-sun.y,d.x-sun.x)*35.,seconds*.085));
  gl_FragColor=vec4(col*.72,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// Integrate lit haze inside the doorway. The steel lintel and the gaps
// between the upper slats break the light cone up into narrow shafts.
const volumeShader=air+`
void main(){
  vec3 d=normalize(world-cameraPosition);
  float lum=0.;
  for(int i=0;i<7;i++){
    vec3 p=world+d*(.5*float(i));
    float z=p.z+5.;
    vec2 q=p.xy+sun.xy*z/(-sun.z);
    float hole=smoothstep(.92,1.32,q.x)*(1.-smoothstep(5.53,5.91,q.x))*
      smoothstep(.08,.39,q.y)*(1.-smoothstep(3.68,4.,q.y));
    float shaft=mix(.22,1.,smoothstep(.04,.14,abs(fract(q.x*1.27)-.5)));
    float haze=.43+octave(p*1.66-vec3(seconds*.14,0.,0.));
    lum+=hole*shaft*haze*exp(-max(.0,p.y)*.24)*smoothstep(0.,1.,z);
  }
  float axial=pow(max(dot(d,sun),0.),9.);
  gl_FragColor=vec4(1.,.62,.27,lum*(.009+.041*axial)*smoothstep(.03,.41,world.y));
}`

function storm(group,random){
  // One distant discharge behind the breakwater. Subdivide recursively
  // rather than drawing a repeated zigzag or flashing the whole screen.
  const points=[]
  function split(a,b,n){
    if(!n){points.push(a,b);return}
    const mid=a.clone().lerp(b,.5)
    mid.x+=(random()-.5)*a.distanceTo(b)*.54
    split(a,mid,n-1);split(mid,b,n-1)
    if(n===4)split(mid,mid.clone().add(new T.Vector3(1.3,-1.23,0)),3)
  }
  split(new T.Vector3(11.5,9,-41),new T.Vector3(10,1,-41),6)
  const bolt=new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({color:0xffedce,transparent:true,depthWrite:false}))
  group.add(bolt)
  return (t,enabled)=>{
    const v=t%47-27
    bolt.visible=enabled&&Math.abs(v)<.55
    if(bolt.visible)bolt.material.opacity=.46*Math.exp(-v*v*22)
  }
}

export function sky(group,random){
  const u={seconds:{value:0},detail:{value:1},sun:{value:new T.Vector3(.49,.096,-1).normalize()},turbulence:{value:field(random)}}
  const dome=new T.Mesh(new T.SphereGeometry(54,32,16),new T.ShaderMaterial({
    uniforms:u,vertexShader,fragmentShader:skyShader,side:T.BackSide,depthWrite:false
  }))
  // Draw last among opaques, retaining early depth rejection inside the gym.
  dome.renderOrder=99;dome.layers.enable(4);group.add(dome)
  const shafts=new T.Mesh(new T.PlaneGeometry(6.9,4.2),new T.ShaderMaterial({
    uniforms:u,vertexShader,fragmentShader:volumeShader,transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }))
  shafts.position.set(2.65,2.22,-1.82);group.add(shafts)
  const lightning=storm(group,random)
  return {u,update:(level,still,dt,flash)=>{
    if(!still)u.seconds.value+=dt
    u.detail.value=level
    shafts.visible=level>0
    lightning(u.seconds.value,level>0&&flash&&!still)
  }}
}
