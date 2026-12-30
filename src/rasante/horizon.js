import {moonlight} from './luna.js'
import * as T from 'three'
import {glacialLake,lakeDepth} from './lake.js'
import {floatingIce} from './floes.js'
import {nearIslet} from './islet.js'
import {cloudLayer,lightning} from './weather.js'
import {noise} from './range.js'
import {massifSky} from './fitz.js'
import {foothills} from './chalten.js'
import {ranges} from './range.js'
import {path,blend,rng} from './flight.mjs'

// Project the original panorama onto a relief shell. The near ridges are
// separate world geometry. Beyond them, depth from 22 to 39 km separates
// granite, foothills and sky. Compress only the projected depth so that
// the camera retains centimetre precision at the lip of the jump.
export function horizon(scene,[ice,rock,sky,leaf,,,summit],vapour,trace){
 massifSky(scene,summit)
 const ridges=ranges(scene,rock)
 const lake={value:0},time={value:0},coarse={value:false},storm={value:0}
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const shell=new T.SphereGeometry(1,256,128)
 const p=shell.attributes.position
 const distance=new Float32Array(p.count)
 for(let i=0;i<p.count;i++){
  const az=Math.atan2(p.getX(i),-p.getZ(i)),alt=Math.asin(p.getY(i))
  const right=blend(az,-.84,.12)*(1-blend(az,.8,1.4))
  const granite=blend(alt,-.43,-.04)*(1-blend(alt,.12,.39))
  const ridge=Math.sin(az*17-.6*alt)+.38*Math.cos(az*52+alt*9)
  const depth=22800+390*ridge*granite+15400*(1-granite)
  distance[i]=right*(.56+.44*granite)*(1-blend(alt,.16,.58))*blend(alt,-.82,-.43)/depth
 }
 shell.setAttribute('parallax',new T.BufferAttribute(distance,1))
 const dome=new T.Mesh(shell,new T.ShaderMaterial({
  uniforms:{moonlight,sky:{value:sky},lake,time,coarse,storm,vapour,forks:lightning()},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
   attribute float parallax;
   void main(){
    ray=position;
    vec3 fromEye=normalize(position-cameraPosition*parallax);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(2060.*fromEye,1.);
   }`,
  fragmentShader:cloudLayer+`
   uniform sampler2D sky;
   varying vec3 ray;
   uniform float lake;
   uniform bool moonlight;
   float starHash(vec2 p){
    vec3 h=fract(p.xyx*.1031);
    h+=dot(h,h.yxz+33.33);
    return fract((h.x+h.y)*h.z);
   }
   void main(){
    vec3 d=normalize(ray);
    float yaw=atan(d.x,-d.z);
    float e=asin(clamp(d.y,-1.,1.));
    float u=.474+yaw*.47;
    float v=.728+e*.97;
    float rockZone=smoothstep(.34,.56,u)*(1.-smoothstep(.24,.6,e));
    u+=rockZone*.016*(1.-smoothstep(.81,1.,u));
    v+=lake*(.026*rockZone-.056)*(1.-smoothstep(.21,.45,e));
    v-=lake*.185*smoothstep(.035,.32,-e);
    v=max(v,.13)+min(0.,v-.13)/(1.+9.*max(0.,.13-v));
    vec3 peaks=texture2D(sky,clamp(vec2(u,v),.003,.997)).rgb;
    // Keep the sunset and distant valley but clear the painted summit
    // behind the independently projected granite ridge.
    float strip=smoothstep(.387,.462,u)*(1.-smoothstep(.717,.799,u));
    float high=smoothstep(.45,.63,v);
    vec2 cloudUV=vec2(.129+.665*(u-.337)+.028*(v-.5),clamp(.728+.87*(v-.713),.03,.986));
    vec3 distanceSky=texture2D(sky,cloudUV).rgb;
    peaks=mix(peaks,distanceSky,strip*high);
    vec2 behind=vec2(.317+.158*sin(2.*yaw),clamp(.66+e*.81,.004,.99));
    vec3 north=texture2D(sky,behind).rgb*vec3(.8,.89,1.);
    float seam=smoothstep(-.28,-.17,u)*(1.-smoothstep(.88,.997,u));
    vec3 sunset=texture2D(sky,vec2(clamp(.036-.74*u,.036,.35),clamp(v,.005,.995))).rgb;
    peaks=mix(sunset,peaks,smoothstep(-.015,.01,u));
    vec3 col=mix(north,peaks,seam);
    float a=1.-smoothstep(-.77,-.39,e);
    col=mix(col,vec3(.045,.136,.224),a);
    vec3 zenith=mix(vec3(.12,.265,.51),vec3(.019,.066,.177),smoothstep(.27,1.43,e));
    col=mix(col,zenith,smoothstep(.88,1.,v));
    // The sunset sits behind the near ridges. Only light passing through
    // luminous cloud gaps reaches the HDR bloom and the reflected sky.
    vec3 sun=normalize(vec3(-.77,.064,-.67));
    col=atmosphere(col,d,sun,yaw,e);
    float angle=length(d-sun);
    float gap=smoothstep(.33,.76,col.r)*smoothstep(.16,.59,col.g);
    float aureole=.42*exp(-angle*9.)+1.19*exp(-angle*42.);
    float disc=1.-smoothstep(.008,.014,angle);
    col+=vec3(1.,.65,.238)*(aureole+3.7*disc)*gap;
    if(moonlight){
      // Disco en el cielo de la montaña. La cresta y la niebla quedan
      // delante. Las estrellas conservan su dirección al girar en vuelo.
      vec3 axis=normalize(vec3(-.132,.045,-1.));
      vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
      vec2 xy=vec2(dot(d,east),dot(d,cross(east,axis)))/.037;
      float radius=length(xy);
      float discMask=(1.-smoothstep(.96,1.03,radius))*step(.9,dot(d,axis));
      vec2 detail=.057*xy+vec2(.57,.18);
      float basin=texture2D(sky,detail).g;
      float grain=texture2D(sky,vec2(.43,.31)+.18*xy).r;
      vec3 moon=vec3(.89,.94,1.)*(.42+1.08*basin+.49*grain+.31*sqrt(max(0.,1.-radius*radius)));
      vec2 p=vec2(yaw,e)*124.;
      float star=smoothstep(.959,1.,starHash(floor(p)))*(1.-smoothstep(.02,.25,length(fract(p)-.5)));
      float glow=length(d-axis);
      float alt=smoothstep(.012,.28,e);
      float hill=dot(mix(north,peaks,seam),vec3(.22,.65,.13));
      vec3 twilight=mix(vec3(.019,.042,.089),vec3(.003,.009,.028),alt);
      vec3 relief=vec3(.11,.174,.28)*hill;
      col=mix(relief,twilight,.43+.47*alt)+vec3(.63,.8,1.)*(.43*star*alt+.22*exp(-glow*14.));
      col=mix(col,moon,discMask);
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`
 }))
 dome.frustumCulled=false
 dome.renderOrder=-100
 scene.add(dome)
 const basin=new T.Group()
 scene.add(basin)
 const level=path(4000)-139
 foothills(basin,level,rock)
 const depth=lakeDepth(level),floes=floatingIce(basin,level,ice)
 const surface=glacialLake(ice,sky,time,depth.map,floes,trace)
 surface.position.set(0,level,-4440);surface.rotation.x=-Math.PI/2
 surface.renderOrder=-4;basin.add(surface)
 // Low cloud banks have their own depth so their silhouettes move against
 // the distant ridges. Sample the sunlit patches below the summit texture.
 const cloud=new T.ShaderMaterial({
  uniforms:{moonlight,sky:{value:sky},time},transparent:true,depthWrite:false,
  vertexShader:`varying vec2 tc;varying float side;varying float distanceZ;
   void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    distanceZ=-mv.z;
    tc=uv;side=modelMatrix[3].x;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`uniform bool moonlight;uniform sampler2D sky;uniform float time;varying vec2 tc;varying float side;varying float distanceZ;
   void main(){
    vec2 p=tc-.5;
    float u=tc.x+.018*sin(.41*time+side);
    vec2 sampleAt=side<0.?vec2(.024+u*.344,.029+.23*tc.y):vec2(.682+.312*u,.082+.27*tc.y);
    vec3 plume=texture2D(sky,sampleAt).rgb;
    float bloom=smoothstep(.096,.34,plume.r);
    float alpha=(1.-smoothstep(.19,.5,length(p)))*smoothstep(15.,92.,distanceZ);
    if(moonlight)plume=vec3(.095,.169,.28)*dot(plume,vec3(.43,.38,.19));
    gl_FragColor=vec4(plume,alpha*bloom*.93);
    #include <colorspace_fragment>
   }`
 })
 for(const [x,s,y,w,h] of [[-305,4650,99,725,158],[366,4580,100,646,163],[-145,4195,87,291,85],[123,4125,64,184,80]]){
  const m=new T.Mesh(new T.PlaneGeometry(w,h),cloud)
  m.position.set(x,level+y,-s);m.renderOrder=-1;basin.add(m)
 }
 const random=rng(337)
 const land=new T.MeshStandardMaterial({map:rock,bumpMap:rock,bumpScale:.63,vertexColors:true,side:T.DoubleSide,roughness:.96,
  fog:false,transparent:true,forceSinglePass:true})
 land.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 shorePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshorePoint=position;')
  shader.uniforms.moonlight=moonlight
  shader.fragmentShader='uniform bool moonlight; varying vec3 shorePoint;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 strata=texture2D(map,vMapUv).rgb;
   vec3 scree=texture2D(map,vMapUv*3.73).rgb;
   float wooded=1.-smoothstep(31.,94.,shorePoint.y-(${level.toFixed(2)})-scree.r*88.);
   diffuseColor.rgb*=.19+2.65*strata+.86*scree;
   diffuseColor.rgb+=vec3(.23,.038,.004)*wooded*smoothstep(.036,.32,strata.g+.44*scree.b);
  `).replace('#include <opaque_fragment>',`
   float bankY=shorePoint.y-(${level.toFixed(2)});
   float gravel=1.-smoothstep(.45,3.75,bankY+.89*strata.g);
   vec3 screeBed=mix(vec3(.025,.028,.035),vec3(.32,.224,.138),smoothstep(.03,.35,strata.g+.52*scree.r));
   vec3 bankLight=screeBed*(.21+.91*smoothstep(.01,1.48,bankY))+.054*vec3(.49,.71,.91)*(1.-smoothstep(.1,.54,bankY));
   outgoingLight=mix(outgoingLight,bankLight,gravel*.93);
   float dist=length(vViewPosition);
   vec3 alpenglow=mix(vec3(.215,.254,.354),vec3(1.,.435,.158),pow(max(0.,-normalize(shorePoint-cameraPosition).x),2.));
   outgoingLight=mix(outgoingLight,alpenglow,.59*smoothstep(127.,655.,dist));
   if(moonlight)outgoingLight*=vec3(.095,.176,.32);
   diffuseColor.a=1.-smoothstep(525.,1130.,dist);
   #include <opaque_fragment>
  `)
 }
 // Sloping headlands alternate across the fjord. The waterline clips each
 // bank, so there is real parallax during deployment, even on a side approach.
 const trees=[],tree=new T.Object3D()
 function bank(sign,islet=0){
  const first=trees.length
  const w=islet?58:88,h=islet?76:340
  const geo=new T.PlaneGeometry(1,1,w,h),p=geo.attributes.position,uv=geo.attributes.uv,tint=[]
  for(let i=0;i<p.count;i++){
   const u=p.getX(i)+.5,t=.5-p.getY(i)
   const s=islet?islet+t*110:3460+t*1900
   const r=s*.014+sign*3
   const shore=246+Math.sin(r*.55)*112+Math.sin(r*1.39)*41+Math.sin(r*3.1)*18+Math.sin(r*9)*6
   const x=islet?sign*119+(u-.5)*100:sign*(shore+u*730)
   const folded=Math.sin(x*.052+r*2)+.48*Math.sin(x*.13-r*6)+.29*Math.cos(x*.27+r*10)
   const hill=72+45*Math.sin(r*.36)+21*Math.sin(2*r)+13*folded
   const outcrop=noise(x*.036,s*.044)+.46*noise(x*.112,s*.075)
   const y=islet?11-98*((u-.5+.114*Math.sin(t*8))**2+(t-.5)**2)+3.24*folded+15*(outcrop-.71)-6*(1-blend(Math.min(t,u,1-u,1-t),0,.12)):Math.pow(u,.76)*(126+hill*1.07)+6*folded-17
   const snow=blend(y+folded*22,168,274)
   const k=.64+random()*.7
   tint.push(k*(.079+snow*1.42),k*(.082+snow*1.53),k*(.126+snow*1.62))
   p.setXYZ(i,x,level+Math.max(0,y)*(.92+.08*random())+Math.min(0,y),-s)
   if(y>2.85+2.7*outcrop&&y<76&&s>3660&&s<4790&&random()<(islet?.53:.68)){
    trees.push([x,level+y*.9-.48,-s,(islet?1.5:4)+random()*(islet?4.1:12)*(.52+.76*outcrop)])
   }
   uv.setXY(i,(x+.94*y)/36,(s+.38*y)/33)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  const near=islet===4210
  if(!near)geo.computeVertexNormals()
  const obj=near?nearIslet(geo,level,rock,basin,trees,first):new T.Mesh(geo,land)
  depth.record(obj.geometry)
  obj.renderOrder=-3;basin.add(obj)
 }
 bank(1);bank(-1);bank(-1,4210);bank(1,4500)
 const branches=new T.MeshBasicMaterial({map:leaf,alphaTest:.45,transparent:true,side:T.DoubleSide,forceSinglePass:true,fog:false})
 branches.onBeforeCompile=shader=>{
  shader.uniforms.moonlight=moonlight
  shader.vertexShader='varying vec3 branchRay;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   branchRay=mvPosition.xyz*mat3(viewMatrix);`)
  shader.fragmentShader='uniform bool moonlight; varying vec3 branchRay;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Use the same linear haze and sun direction as the escarpment. A
   // separate fog colour makes the distant crowns look suspended in air.
   float dist=length(branchRay);
   vec3 haze=mix(vec3(.215,.254,.354),vec3(1.,.435,.158),pow(max(0.,-normalize(branchRay).x),2.));
   outgoingLight*=.66+.34*smoothstep(.08,.73,vMapUv.y);
   outgoingLight=mix(outgoingLight,haze,.56*smoothstep(127.,655.,dist));
   if(moonlight)outgoingLight*=vec3(.095,.176,.32);
   diffuseColor.a*=1.-smoothstep(435.,831.,dist);
   #include <opaque_fragment>`)
 }
 const foliage=new T.InstancedMesh(new T.PlaneGeometry(),branches,trees.length)
 foliage.renderOrder=-2
 trees.forEach(([x,y,z,h,grove],i)=>{
  tree.position.set(x,y+h*.43,z)
  tree.scale.set(h*(.82+.59*random()),h,1);tree.rotation.y=random()*1.2-.6
  tree.updateMatrix();foliage.setMatrixAt(i,tree.matrix)
  const tint=new T.Color().setHSL(.027+random()*.147,.53,.18+random()*.43)
  if(grove!==undefined)tint.multiply(new T.Color().setRGB(.65+.58*grove,.55+2.9*grove,.43+.52*grove))
  foliage.setColorAt(i,tint)
 })
 basin.add(foliage)
 const island=basin.getObjectByName('RS-Isla')
 const nearby=[]
 trees.forEach(([x,y,z],i)=>{
  if(Math.hypot(x+119,z+4265)<24){const m=new T.Matrix4();foliage.getMatrixAt(i,m);nearby.push([i,m])}
 })
 let wasLanding=false
 return (f,cam,lite)=>{
  const landing=f.id==='landing'
  if(landing!==wasLanding){
   island.userData.prepare(landing)
   for(const [i,m] of nearby)foliage.setMatrixAt(i,landing?new T.Matrix4().makeScale(0,0,0):m)
   foliage.instanceMatrix.needsUpdate=true
   wasLanding=landing
  }
  ridges(f,cam)
  dome.position.copy(cam.position);lake.value=blend(f.s,2750,4000)
  time.value=f.t
  coarse.value=lite
  storm.value=reduce.matches?0:1-blend(Math.abs(f.s-3880),0,18)
  basin.visible=f.s>2300
  if(basin.visible)floes.update(f.t,trace.value)
  surface.setQuality(!lite&&basin.visible,f)
 }
}
