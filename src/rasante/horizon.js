import * as T from 'three'
import {ranges} from './range.js'
import {path,blend,rng} from './flight.mjs'

// Project the original panorama onto a relief shell. The near ridges are
// separate world geometry. Beyond them, depth from 22 to 39 km separates
// granite, foothills and sky. Compress only the projected depth so that
// the camera retains centimetre precision at the lip of the jump.
export function horizon(scene,[ice,rock,sky,leaf]){
 const ridges=ranges(scene,rock)
 const lake={value:0},time={value:0}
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
  uniforms:{sky:{value:sky},lake},side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
   attribute float parallax;
   void main(){
    ray=position;
    vec3 fromEye=normalize(position-cameraPosition*parallax);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(2060.*fromEye,1.);
   }`,
  fragmentShader:`
   uniform sampler2D sky;
   varying vec3 ray;
   uniform float lake;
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
 const surface=new T.Mesh(new T.PlaneGeometry(2400,1850),new T.ShaderMaterial({
  uniforms:{noiseMap:{value:ice},time},
  vertexShader:`varying vec3 world;
  void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
  fragmentShader:`
   uniform sampler2D noiseMap;
   uniform float time;
   varying vec3 world;
   void main(){
    vec3 v=normalize(world-cameraPosition);
    vec2 uv=world.xz;
    float n=texture2D(noiseMap,uv*.003+vec2(.023*time,0.)).g;
    float ripples=texture2D(noiseMap,uv*vec2(.024,.115)-vec2(.006,.065)*time).r;
    float chop=texture2D(noiseMap,uv*vec2(.013,.042)+vec2(.016,.029)*time).g;
    float broad=smoothstep(.058,.55,n+.25*chop);
    float glint=exp(-42.*pow(abs(v.x+.58+.13*chop),2.));
    float dusk=smoothstep(.04,.85,-v.y);
    float r=-world.z*.014+sign(world.x)*3.;
    float shore=246.+sin(r*.55)*112.+sin(r*1.39)*41.+sin(r*3.1)*18.+sin(r*9.)*6.;
    float coastal=smoothstep(-30.,80.,shore+12.-abs(world.x)+n*13.);
    vec3 color=mix(vec3(.027,.149,.219),vec3(.006,.085,.14),dusk);
    color+=vec3(.008,.06,.04)*broad+vec3(.25,.27,.25)*ripples;
    color+=vec3(1.,.59,.24)*glint*(.12+chop*.62+3.1*smoothstep(.15,.42,ripples));
    float dist=length(cameraPosition-world);
    color*=mix(vec3(.31,.45,.58),vec3(1.),coastal);
    color+=vec3(.024,.051,.112)*(1.-coastal);
    gl_FragColor=vec4(color,1.-smoothstep(385.,854.,dist));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:true
 }))
 surface.position.set(0,level,-4440);surface.rotation.x=-Math.PI/2
 surface.renderOrder=-4;basin.add(surface)
 // Low cloud banks have their own depth so their silhouettes move against
 // the distant ridges. Sample the sunlit patches below the summit texture.
 const cloud=new T.ShaderMaterial({
  uniforms:{sky:{value:sky},time},transparent:true,depthWrite:false,
  vertexShader:`varying vec2 tc;varying float side;varying float distanceZ;
   void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    distanceZ=-mv.z;
    tc=uv;side=modelMatrix[3].x;
    gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader:`uniform sampler2D sky;uniform float time;varying vec2 tc;varying float side;varying float distanceZ;
   void main(){
    vec2 p=tc-.5;
    float u=tc.x+.018*sin(.41*time+side);
    vec2 sampleAt=side<0.?vec2(.024+u*.344,.029+.23*tc.y):vec2(.682+.312*u,.082+.27*tc.y);
    vec3 plume=texture2D(sky,sampleAt).rgb;
    float bloom=smoothstep(.096,.34,plume.r);
    float alpha=(1.-smoothstep(.19,.5,length(p)))*smoothstep(15.,92.,distanceZ);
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
  shader.fragmentShader='varying vec3 shorePoint;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 strata=texture2D(map,vMapUv).rgb;
   vec3 scree=texture2D(map,vMapUv*3.73).rgb;
   float wooded=1.-smoothstep(31.,94.,shorePoint.y-(${level.toFixed(2)})-scree.r*88.);
   diffuseColor.rgb*=.19+2.65*strata+.86*scree;
   diffuseColor.rgb+=vec3(.23,.038,.004)*wooded*smoothstep(.036,.32,strata.g+.44*scree.b);
  `).replace('#include <opaque_fragment>',`
   float dist=length(vViewPosition);
   vec3 alpenglow=mix(vec3(.215,.254,.354),vec3(1.,.435,.158),pow(max(0.,-normalize(shorePoint-cameraPosition).x),2.));
   outgoingLight=mix(outgoingLight,alpenglow,.59*smoothstep(127.,655.,dist));
   diffuseColor.a=1.-smoothstep(370.,755.,dist);
   #include <opaque_fragment>
  `)
 }
 // Sloping headlands alternate across the fjord. The waterline clips each
 // bank, so there is real parallax during deployment, even on a side approach.
 const trees=[],tree=new T.Object3D()
 function bank(sign,islet=0){
  const w=islet?32:88,h=islet?54:340
  const geo=new T.PlaneGeometry(1,1,w,h),p=geo.attributes.position,uv=geo.attributes.uv,tint=[]
  for(let i=0;i<p.count;i++){
   const u=p.getX(i)+.5,t=.5-p.getY(i)
   const s=islet?islet+t*110:3460+t*1900
   const r=s*.014+sign*3
   const shore=246+Math.sin(r*.55)*112+Math.sin(r*1.39)*41+Math.sin(r*3.1)*18+Math.sin(r*9)*6
   const x=islet?sign*119+(u-.5)*100:sign*(shore+u*730)
   const folded=Math.sin(x*.052+r*2)+.48*Math.sin(x*.13-r*6)+.29*Math.cos(x*.27+r*10)
   const hill=72+45*Math.sin(r*.36)+21*Math.sin(2*r)+13*folded
   const y=islet?10-105*((u-.5)**2+(t-.5)**2)+2*folded:Math.pow(u,.76)*(126+hill*1.07)+6*folded-17
   const snow=blend(y+folded*22,168,274)
   const k=.64+random()*.7
   tint.push(k*(.079+snow*1.42),k*(.082+snow*1.53),k*(.126+snow*1.62))
   p.setXYZ(i,x,level+Math.max(0,y)*(.92+.08*random())+Math.min(0,y),-s)
   if(y>.2&&y<76&&s>3660&&s<4790&&random()<.68){
    trees.push([x,level+y*.9-.48,-s,(islet?2:6)+random()*(islet?4:10)])
   }
   uv.setXY(i,(x+.94*y)/36,(s+.38*y)/33)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  geo.computeVertexNormals()
  const obj=new T.Mesh(geo,land)
  obj.renderOrder=-3;basin.add(obj)
 }
 bank(1);bank(-1);bank(-1,4210);bank(1,4500)
 const branches=new T.MeshBasicMaterial({map:leaf,alphaTest:.45,transparent:true,side:T.DoubleSide,forceSinglePass:true})
 branches.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
   float dist=vFogDepth;
   gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.453,.507,.59),.89*smoothstep(80.,720.,dist));
   gl_FragColor.a*=1.-smoothstep(310.,590.,dist);`)
 }
 const foliage=new T.InstancedMesh(new T.PlaneGeometry(),branches,trees.length)
 foliage.renderOrder=-2
 trees.forEach(([x,y,z,h],i)=>{
  tree.position.set(x,y+h*.43,z)
  tree.scale.set(h*1.39,h,1);tree.rotation.y=random()*1.2-.6
  tree.updateMatrix();foliage.setMatrixAt(i,tree.matrix)
  foliage.setColorAt(i,new T.Color().setHSL(.056+random()*.08,.63,.24+random()*.36))
 })
 basin.add(foliage)
 return (f,cam)=>{
  ridges(f,cam)
  dome.position.copy(cam.position);lake.value=blend(f.s,2750,4000)
  time.value=f.t
  basin.visible=f.s>3000
 }
}
