import * as T from 'three'
import {rnd,mix,smooth} from './mountain.js'

// The painted skyline has a finite distance, independent of the track and its turns.
// The two photographs share a horizon. Reversing the view in orbit uses the back half.
export const horizonRadius=18000
const skyColor=`
 uniform sampler2D dawn,stars;
 uniform vec4 climate;
 vec3 skyline(vec3 ray){
  vec3 d=normalize(ray);
  float along=dot(cameraPosition,d);
  float t=sqrt(${horizonRadius**2}.+along*along-dot(cameraPosition,cameraPosition))-along;
  vec3 world=normalize(cameraPosition+t*d);
  float az=atan(world.x,-world.z);
  float pitch=asin(clamp(world.y,-1.,1.));
  float x=.55+.412*az;
  if(x>1.)x=1.-(x-1.)/(.412*6.2831853-1.);
  else if(x<0.)x=-x/(.412*6.2831853-1.);
  float y=.607+.935*pitch;
  float edge=max(abs(y-.5)-.41,0.);
  vec2 q=vec2(x,.5+sign(y-.5)*(min(abs(y-.5),.41)+.089*edge/(.089+edge)));
  vec3 day=texture2D(dawn,q).rgb, night=texture2D(stars,q).rgb;
  float alpine=clamp(climate.w+climate.z,0.,1.);
  float sunlit=exp(-14.*length((q-vec2(.911,.681))*vec2(1.58,1.)));
  day=day*(vec3(.93,.97,1.05)-alpine*.09)+vec3(1.,.53,.18)*sunlit*.42;
  vec3 col=mix(day,night*vec3(.63,.46,.63),climate.x);
  col=mix(col,vec3(.55,.62,.73),climate.y*.8);
  return mix(col,vec3(.56,.67,.81),climate.w*.91*(1.-smoothstep(-.25,.07,d.y)));
 }`

// Two fixed walls of broken rock across the valley. Irregular spurs leave views of the lake.
// The geometry is reusable even on shorter routes, the grade is applied in the vertex shader.
const rows=832,cols=36,stride=cols+1
export function ridges(){
 const points=new Float32Array(2*(rows+1)*stride*3)
 const faces=new Uint16Array(2*rows*cols*6)
 const seeds=new Float64Array(2*7000)
 for(let i=0;i<seeds.length;i++)seeds[i]=rnd(i-7000)
 let n=0
 function noise(x,seed){
  const a=Math.floor(x),index=a+seed+7000
  return mix(seeds[index],seeds[index+1],smooth(x-a))
 }
 for(const side of [-1,1]){
  const seed=side*4705
  for(let j=0;j<=rows;j++){
   const d=j*8-920
   const spine=154+123*noise(d/251,seed)+29*noise(d/63,seed+777)
   const peak=119*noise(d/173,seed+39)+32*noise(d/44,seed+17)-69
   // A second spur at 75–130 m changes the overlap with the deep ridge.
   // Keep it in world coordinates rather than moving it with the road.
   const shoulder=77+noise(d/63,seed+14)*47
   const arrete=-36+noise(d/135,seed-16)*63+noise(d/31,seed+107)*11
   const gradient=.81+.3*noise(d/83,seed+351)
   for(let i=0;i<=cols;i++,n++){
    const k=i*10+54, r=rnd(seed+j*87+i)
    const rib=d+k*.55
    const groove=noise(rib/52,seed+21)*22+noise(rib/17,seed+33)*11
    const x=k+3.8*r
    const h=peak-Math.abs(spine-x)*gradient+groove+5*r-11
    const near=arrete-Math.abs(shoulder-x)*(.84+.42*r)+.45*groove-9
    const y=mix(-85,Math.max(h,near),smooth((k-54)/39))-1.36*Math.max(0,k-350)
    points[3*n]=side*x;points[3*n+1]=y;points[3*n+2]=-d+4*r
    if(i&&j){
     const at=6*((2*(j-1)+(side===1?1:0))*cols+i-1)
     faces[at]=faces[at+5]=n-stride-1
     faces[at+1]=side<0?n-1:n-stride
     faces[at+2]=faces[at+3]=n
     faces[at+4]=side<0?n-stride:n-1
    }
   }
  }
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.BufferAttribute(points,3))
 mesh.setIndex(new T.BufferAttribute(faces,1))
 mesh.computeVertexNormals()
 return mesh
}
export function valley(scene,data){
 data.grade={value:0}
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:data,depthWrite:false,depthTest:false,
  vertexShader:`varying vec3 sight;
   void main(){
    vec2 scale=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
    sight=(vec4(position.xy/scale,-1.,0.)*viewMatrix).xyz;
    gl_Position=vec4(position.xy,1.,1.);
   }`,
  fragmentShader:skyColor+`
   varying vec3 sight;
   void main(){
    gl_FragColor=vec4(skyline(sight),1.);
    #include <colorspace_fragment>
   }`
 }))
 sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky)
 const hills=new T.Mesh(ridges(),new T.ShaderMaterial({
  uniforms:data,side:T.DoubleSide,
  vertexShader:`uniform float grade;varying vec3 p,slope;
    void main(){
     p=position;p.y+=position.z*grade;
     slope=vec3(normal.xy,normal.z-grade*normal.y);
     gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
  fragmentShader:skyColor+`
   uniform sampler2D atlas;
   varying vec3 p,slope;
   vec2 tile(vec2 uv){return .007+.486*abs(fract(uv*.5)*2.-1.);}
   void main(){
    vec3 eye=p-cameraPosition;
    vec3 n=normalize(slope);
    vec2 uv=vec2(p.z-.31*p.y+.17*p.x,p.y+.39*abs(p.x));
    vec3 crag=texture2D(atlas,tile(uv*.026)).rgb;
    vec3 frost=texture2D(atlas,vec2(0.,.5)+tile(uv*.011+.13*crag.rg)).rgb;
    vec3 fold=texture2D(atlas,tile(uv*vec2(.009,.016)+crag.rg*.055)).rgb;
    vec3 grit=texture2D(atlas,tile(uv*vec2(.106,.071)+fold.rg*.11)).rgb;
    n=normalize(n+vec3(grit.r-.5,crag.r-.5,fold.b-.5)*vec3(.36,.61,.54));
    // A warm broken rim on the exposed ridge, blue light returned by
    // the valley on the lee. Snow piles on ledges instead of coating
    // steep faces uniformly up to the silhouette.
    float aspect=dot(n,normalize(vec3(31.,13.5,-21.)));
    float ravine=smoothstep(.31,.71,.68*fold.r+.34*crag.g+.21*(grit.r-.5));
    float light=smoothstep(-.23,.81,aspect+.41*(crag.r-.5)+.58*(fold.r-.5))*(.54+.46*ravine);
    float snow=smoothstep(.32,.68,n.y+.75*(frost.r-.5)+.81*(fold.r-.5)+.32*(grit.r-.5));
    vec3 rock=crag*crag*mix(vec3(.093,.158,.31),vec3(.96,.49,.27),light);
    vec3 col=mix(rock,frost*mix(vec3(.135,.246,.47),vec3(1.18,.65,.36),light),snow);
    col*=.66+.52*ravine;
    col*=.15+.77*fold+.7*grit;
    float distanceToEye=length(eye);
    float mist=smoothstep(65.,828.,distanceToEye);
    float windward=smoothstep(.16,.67,n.y+.21*(crag.g-.5));
    float seam=smoothstep(.23,.64,fold.r*.75+grit.g*.25);
    col*=.78+.27*seam+.15*windward;
    col+=vec3(.076,.073,.081)*pow(1.-max(0.,dot(n,normalize(-eye))),3.)*windward;
    float altitude=clamp(-normalize(eye).y+.12,0.,1.);
    float airDepth=1.-exp(-distanceToEye*(.00053+.00212*altitude));
    col=mix(col,vec3(.223,.326,.526),.021+.42*mist+.37*airDepth);
    col=mix(col,col*vec3(.09,.14,.28),climate.x);
    float haze=clamp(max(climate.w,climate.z)+.84*climate.y,0.,1.);
    col=mix(col,skyline(eye),max(haze,smoothstep(430.,895.,distanceToEye)));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 }))
 // Only submit the rows that can contribute before the haze reaches full opacity.
 hills.onBeforeRender=(_r,_s,camera)=>{
  const row=(920-camera.position.z)/8
  const lo=Math.max(0,Math.floor(row-114)),hi=Math.min(rows,Math.ceil(row+114))
  hills.geometry.setDrawRange(lo*cols*12,(hi-lo)*cols*12)
 }
 hills.frustumCulled=false;hills.renderOrder=-90;sky.add(hills)
 return sky
}
