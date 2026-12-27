import * as T from 'three'

// Direction in radians, wavelength, amplitude and horizontal steepness.
// The floating buoys sample the same travelling waves as the GPU.
const waves=[[.51,7.6,.225,.31],[1.86,4.4,.14,.29],[-.58,2.8,.085,.23],
  [2.41,1.55,.046,.16],[.15,.93,.028,.13]].map(([a,length,amp,q])=>{
    const k=2*Math.PI/length
    return {axis:new T.Vector2(Math.cos(a),Math.sin(a)),amp,k,q,rate:Math.sqrt(9.81*k)}
  })
export function swell(x,z,time){
  let y=0
  for(const w of waves)y+=w.amp*Math.sin(w.k*(w.axis.x*x+w.axis.y*z)-w.rate*time)
  return y
}
const vertex=`
struct Wave {vec2 axis;float amp,k,q,rate;};
uniform Wave waves[5];
uniform float time,travel,level;
varying vec3 P,N;
varying float compression;
void main(){
  vec2 p=position.xz-vec2(0.,travel);
  vec3 offset=vec3(0.);
  mat2 jacobian=mat2(1.);
  vec2 slope=vec2(0.);
  for(int i=0;i<5;i++){
    Wave w=waves[i];
    float phase=dot(p,w.axis)*w.k-w.rate*time;
    float s=sin(phase),c=cos(phase);
    offset.xz+=w.axis*(w.q/w.k)*c;
    offset.y+=w.amp*s;
    jacobian-=w.q*s*outerProduct(w.axis,w.axis);
    slope+=w.amp*w.k*c*w.axis;
  }
  compression=1.-determinant(jacobian);
  vec3 dx=vec3(jacobian[0].x,slope.x,jacobian[0].y);
  vec3 dz=vec3(jacobian[1].x,slope.y,jacobian[1].y);
  N=normalize(cross(dz,dx));
  P=position+offset+vec3(0.,level,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const sea=`
varying vec3 P,N;
varying float compression;
uniform mat4 reflectView;
uniform sampler2D reflection;
uniform vec3 toSun;

// Trace through an elevated cloud deck, using offset slices of the periodic noise.
float field(vec3 p){
  float j=floor(p.y);
  vec2 uv=p.xz+vec2(.17,.27)*j;
  return mix(textureLod(wave,uv,1.).g,textureLod(wave,uv+vec2(.17,.27),1.).g,fract(p.y));
}
vec3 atmosphere(vec3 r){
  float light=max(0.,dot(r,toSun));
  vec3 color=mix(vec3(.66,1.21,1.52),vec3(.13,.65,1.23),r.y);
  color+=vec3(4.8,4.6,3.9)*pow(light,42.);
  vec3 origin=(P-vec3(0.,0.,travel))*.0026;
  float trans=1.;
  vec3 cloud=vec3(0.);
  for(int i=0;i<9;i++){
    float y=(float(i)+.5)/9.;
    vec3 q=origin+r*(.31+y*.094)/max(.13,r.y);
    q.y=y*1.58;
    q.x+=time*.003;
    float f=.64*field(q)+.26*field(q*2.07)+.1*field(q*5.1);
    float amount=smoothstep(.47,.65,f-.31*pow(abs(2.*y-1.),2.))*.38;
    cloud+=trans*amount*mix(vec3(.55,.87,1.2),vec3(2.5,2.49,2.35),y);
    trans*=1.-amount;
  }
  return color*trans+cloud;
}
void main(){
  vec3 ray=normalize(P-cameraPosition);
  vec2 p=P.xz-vec2(0.,travel);
  vec2 grain=texture2D(detail,p*.18+vec2(.02,.06)*time).rg-.5;
  vec2 ripple=texture2D(detail,p*.4-time*.053).rg-.5;
  vec3 n=normalize(N+vec3(grain.x,.0,grain.y)*.35+vec3(ripple.x,.0,ripple.y)*.19);
  float cosine=clamp(dot(ray,n),0.,1.);
  // For a ray going from water to air, the transmitted angle approaches
  // grazing incidence at the edge of Snell's window. Reflect entirely beyond it.
  float transmitted=1.-1.333*1.333*(1.-cosine*cosine);
  float cost=sqrt(max(0.,transmitted));
  vec2 n1=vec2(1.333*cosine,cosine),n2=vec2(cost,1.333*cost);
  vec2 r=(n1-n2)/max(n1+n2,vec2(.0001));
  float fresnel=.5*dot(r,r);
  float escape=smoothstep(.0,.028,transmitted);
  vec4 mirror=reflectView*vec4(P,1.);
  vec2 uv=.5+.5*mirror.xy/mirror.w+n.xz*.108;
  vec3 reflectionColor=texture2D(reflection,clamp(uv,.005,.995)).rgb;
  float visibility=1.-smoothstep(.4,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 reflected=reflect(ray,n);
  vec3 distant=waterColor(reflected);
  vec3 color=mix(distant,reflectionColor*.84+vec3(.004,.108,.159),visibility);
  if(escape>.001){
    vec3 refracted=refract(ray,-n,1.333);
    vec3 sky=atmosphere(normalize(refracted+.023*ray));
    color=mix(color,sky,(1.-fresnel)*escape);
  }
  float foam=smoothstep(.47,.74,compression+.17*grain.y);
  color=mix(color,vec3(1.24,1.84,1.93),foam);
  float halo=pow(max(.0,dot(ray,normalize(vec3(.32,.67,-1.)))),10.);
  color+=vec3(.4,1.,.85)*halo*(.24+max(.0,n.z));
  gl_FragColor=vec4(absorb(color,P),1.);
}`
export function surface(uniforms,medium){
  const group=new T.Group()
  const grid=new T.PlaneGeometry(1,1,200,164)
  const pos=grid.attributes.position
  for(let i=0;i<pos.count;i++){
    const v=.5+pos.getY(i)
    pos.setXYZ(i,pos.getX(i)*(25+82*v*v),0,3-18*v-49*v*v)
  }
  const seaMesh=new T.Mesh(grid,new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:medium+sea,uniforms:{...uniforms,waves:{value:waves}},side:T.DoubleSide
  }))
  seaMesh.frustumCulled=false
  seaMesh.renderOrder=7
  const distance=new T.Mesh(new T.SphereGeometry(92,24,14),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:medium+`varying vec3 d;void main(){gl_FragColor=vec4(waterColor(normalize(d)),1.);}`
  }))
  distance.renderOrder=8
  group.add(seaMesh,distance)
  return group
}
