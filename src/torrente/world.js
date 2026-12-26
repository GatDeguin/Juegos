import * as T from 'three'
import {cave,rough,river,centre,width,drops,falls,smooth,clamp,rng,rocks,approach} from './course.mjs'
import {landscape} from './land.js'
import {skyDome} from './air.js'
import {shadows,fabric} from './lighting.js'
import {buoyancy} from './waves.mjs'
import {water,turbulence} from './water.js'
import {raft,slalom} from './raft.js'
import {lens} from './lens.js'
import {paddle} from './paddle.js'
import sky from './sky.webp'
import trees from './tree.webp'
import bush from '../desnivel/tree.webp'
import rock from '../rasante/cliff.webp'
import foam from '../brava/espuma.webp'
const {sin,cos,PI}=Math
export async function world(canvas,onLost){
 const gl=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost()})
 gl.info.autoReset=false
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(70,1,.042,660),refCam=cam.clone()
 const mirror=new T.WebGLRenderTarget(512,288)
 const U={time:{value:0},dark:{value:0},grain:{value:turbulence()},mirror:{value:mirror.texture},reflection:{value:new T.Matrix4()},reflections:{value:1}}
 const loader=new T.TextureLoader()
 await Promise.all(Object.entries({sky,trees,bush,rock,foam}).map(async([id,src])=>{
  const tex=await loader.loadAsync(src)
  if(id==='rock'||id==='foam')tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=id==='foam'?4:2
  U[id]={value:tex}
 }))
 U.detailLevel={value:1}
 const shadow=shadows(gl,U),float=buoyancy()
 const dome=skyDome(scene,U),terrain=landscape(U),stretch=water(U)
 const boat=raft(scene,U),gates=slalom(scene,U),stroke=paddle(scene,fabric(U.grain.value))
 const hemi=new T.HemisphereLight(0xf1faff,0x436786,1.8)
 const sun=new T.DirectionalLight(0xfff1dc,2.45)
 sun.position.set(.62,1,-.52);scene.add(hemi,sun)
 hemi.layers.enable(1);sun.layers.enable(1);boat.traverse(node=>node.layers.set(1))
 const stream=new T.Group(),land=new T.Scene()
 scene.add(stream,land)
 const segments=[]
 function* build(k){
  const a=k*64,b=a+64,ground=new T.Group(),waves=new T.Group()
  yield* terrain(ground,a,b)
  yield
  stretch(ground,waves,a,b)
  stream.add(waves);land.add(ground)
  segments.push({ground,waves,a,b})
 }
 let next=-1,building
 function buildStep(){
  building??=build(next)
  if(building.next().done){next++;building=null}
 }
 function prepare(s){
  // A sudden jump (e.g. section practice) needs the visible terrain immediately.
  while(next*64<s+280&&next<43)buildStep()
  if(next*64<s+444&&next<43)buildStep()
 }
 prepare(0)
 const spray=splashes(scene,boat,U),resolve=lens(gl,U,cam)
 let quality=1,lastWidth=0,lastHeight=0,low=false,slow=0,recover=0
 let calm=false,yaw=0,tilt=0,roll=0,previous=-1,previousTime=-1
 const seat=new T.Vector3(),normal=new T.Vector3(),dir=new T.Vector3(),origin=new T.Vector3()
 function render(f,dt,auto=true){
  gl.info.reset()
  const {s,t}=f
  if(auto){
   slow=dt>.034?slow+1:Math.max(0,slow-1)
   recover=dt<.019?recover+1:0
   if(slow>20&&quality>.59){quality-=.14;slow=0;lastWidth=0}
   if(recover>200&&quality<1){quality=Math.min(1,quality+.14);recover=0;lastWidth=0}
  }
  const w=innerWidth,h=innerHeight
  if(lastWidth!==w||lastHeight!==h){
   lastWidth=w;lastHeight=h
   cam.aspect=w/h
   const dpr=Math.min(devicePixelRatio,1.6,Math.sqrt(2410000/(w*h)))*(low?.63:quality)
   gl.setPixelRatio(dpr);gl.setSize(w,h,false)
   const rw=Math.min(768,Math.floor(w*dpr*.49))
   mirror.setSize(rw,Math.round(rw/cam.aspect))
  }
  const dark=cave(s),chop=rough(s)
  U.time.value=t;U.dark.value=dark
  hemi.intensity=1.76-dark*.84;sun.intensity=2.6-2.35*dark
  const airflow=f.air?clamp(f.air.t*1.3):0
  const move=calm?.34:1
  const bob=chop*move*(1-airflow)

  let plunge=0
  for(const [lip,h] of drops){
   if(s<=lip)plunge+=smooth(lip-18,lip,s)*(.17+.007*h)
  }
  if(f.air)plunge=Math.atan2(6+f.air.t*15,f.speed)*.87
  const reset=previous<0||Math.abs(s-previous)>4||t<previousTime
  const floating=float(f,dt,reset)
  const surf=floating.heave*move
  previous=s;previousTime=t
  const inertia=reset?1:dt
  const pitch=-.133-.034*chop-plunge+f.impact*.047*sin(16*f.impact)
  tilt=approach(tilt,pitch,8,inertia)
  yaw=approach(yaw,-Math.atan((centre(s+13)-centre(s))/13+.17*f.turn+f.vel*.009),7,inertia)
  roll=approach(roll,(-f.turn*.119+f.crash*.102*f.force*f.impactSide*sin(f.crash*15))*move,6,inertia)
  const kick=Math.max(0,f.impact-.3)*sin(f.impact*14)*.24*(.5+.5*f.force)
  const shake=.019*bob*cos(s*.77)+f.crash*.021*sin(t*32)*move
  const elevation=f.y+surf+kick*move
  cam.position.set(centre(s)+f.u,elevation+1.25,-s)
  cam.rotation.set(tilt+shake*.52+floating.pitch*move*.38,yaw,roll+shake*.44+floating.roll*move*.38,'YXZ')
  cam.fov=clamp(67+f.speed*.26+airflow*4+f.power*1.6+Math.max(0,1.36-cam.aspect)*15,67,89)
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  boat.position.copy(cam.position)
  boat.rotation.set(tilt*.95+.108+shake*1.2+floating.pitch*move*.88-.046*f.stroke, yaw-.066*f.turn,roll*1.35+shake+floating.roll*move*.9,'YXZ')
  boat.position.add(seat.set(-.105*f.turn,-1.23-.031*cos(t*7.9)*bob,-.15).applyEuler(boat.rotation))
  const flex=f.force*f.crash*Math.sin(f.crash*13)*.04*move
  boat.scale.set(1-flex*.35,1+flex*.46,1+flex*.27)
  boat.position.x-=flex*f.impactSide
  gates(f);prepare(s);stroke(f,cam,calm)
  for(const {ground,waves,a,b} of segments){
   ground.visible=b>s-14&&a<s+259;waves.visible=b>s-6&&a<s+220
  }
  spray(f,cam,gl.getPixelRatio())
  const reflect=!low&&quality>.6
  const detailed=reflect&&quality>.69
  U.detailLevel.value=detailed?1:0
  shadow(land,cam.position,detailed)
  U.reflections.value=reflect?1:0
  if(reflect){
   // Reflect the eye, forward and up vectors around the local mean water plane.
   const grade=(river(s+4)-river(s-4))/8
   normal.set(0,1,Math.abs(grade)>.22?0:grade).normalize()
   origin.set(cam.position.x,river(s),-s)
   refCam.position.copy(cam.position).sub(origin).reflect(normal).add(origin)
   refCam.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal)
   cam.getWorldDirection(dir).reflect(normal).add(refCam.position)
   refCam.lookAt(dir);refCam.updateMatrixWorld()
   refCam.projectionMatrix.copy(cam.projectionMatrix)
   U.reflection.value.multiplyMatrices(refCam.projectionMatrix,refCam.matrixWorldInverse)
   dome.position.copy(refCam.position);boat.visible=stream.visible=false
   gl.setRenderTarget(mirror);gl.render(scene,refCam);gl.setRenderTarget(null)
   boat.visible=stream.visible=true
  }
  resolve.begin(detailed)
  dome.position.copy(cam.position);gl.render(scene,cam)
  // The bow is a separate near field pass. Even the largest crests break around the hull.
  gl.autoClear=false;resolve.near();cam.layers.set(1);gl.render(scene,cam)
  cam.layers.set(0);gl.autoClear=true
  resolve.finish(f,calm||low||quality<.69,detailed)
 }
 return {render,settings(eco,reduce,color=0){
  low=eco;calm=reduce;lastWidth=0
  const paints=[[.97,.304,.034],[.045,.54,.82],[1.,.724,.026],[.87,.073,.039]]
  U.hullColor.value.fromArray(paints[color]||paints[0])
 },get stats(){return [gl.info.render.calls,gl.info.render.triangles,quality]}}
}

function splashes(scene,boat,U){
 const random=rng(3718)
 const geo=new T.BufferGeometry()
 const vertices=[],params=[]
 function source(x,y,z,span,h,rad,count,mode){
  for(let i=0;i<count;i++){
   vertices.push(x+(random()-.5)*span,y,z+(random()-.5)*span)
   params.push(random(),(.24+random()*.9)*h,rad*(.31+random()),mode)
  }
 }
 for(const {s,u,r} of rocks)source(centre(s)+u,river(s),-s+r*.72,2*r,.77,.14,95,0)
 for(const [s,side,,span] of falls)source(centre(s)+side*(width(s)-2),river(s),-s,span*.8,2.9,2.35,141,2)
 for(const [lip] of drops)source(centre(lip+10),river(lip+10),-lip-10,18,2.34,2.8,200,1)
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('params',new T.Float32BufferAttribute(params,4))
 const mat=new T.ShaderMaterial({
  uniforms:{...U,res:{value:0}},transparent:true,depthWrite:false,
  vertexShader:`
  attribute vec4 params;
  uniform float time,res;
  varying vec3 val;
  void main(){
   bool plume=params.w>.5;
   float seed=params.x,life=fract(seed+time*(plume?.49:1.37+fract(seed*237.)));
   vec3 p=position;
   float speed=sin(243.21*seed);
   p.y+=4.*life*(1.-life)*params.y;
   p.z+=speed*life*1.4;
   p.x+=cos(198.*seed)*life;
   vec4 eye=viewMatrix*vec4(p,1.);
   if(-eye.z>107.||eye.z>0.)eye=vec4(0.,0.,8.,1.);
   gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp(params.z*res/max(.3,-eye.z),1.,263.);
   float opacity=params.w>1.5?.049:(plume?.165:.61);
   val=vec3(sin(life*3.14159)*opacity,seed,plume?1.:0.);
  }`,
  fragmentShader:`
   uniform float dark;
   uniform sampler2D grain;
   varying vec3 val;
   void main(){
    vec2 q=gl_PointCoord-.5;
    float a=1.-smoothstep(.02,.5,length(q));
    float d=texture2D(grain,.31*q+val.yy).r;
    vec3 color=mix(vec3(.94,.99,1.),vec3(.29,.62,.74),dark);
    gl_FragColor=vec4(color*color,val.x*a*(.52+.88*d));
   }`
 })
 const points=new T.Points(geo,mat);points.frustumCulled=false
 points.renderOrder=5;scene.add(points)
 const bow=bowSpray(boat,U)
 return (f,cam,dpr)=>{
  mat.uniforms.res.value=innerHeight*dpr
  bow(f,cam,dpr)
 }
}

function bowSpray(boat,U){
 const random=rng(482),origins=[],jets=[]
 // Emit from the waterline along the outside of the two forward tubes.
 // Neighbouring drops break off the same sheet of water in small fans.
 for(const side of [-1,1])for(let i=0;i<54;i++){
  const phi=.42+random()*.75,when=random()*.89,lift=random()*.82
  for(let j=0;j<10;j++){
   const a=phi+.072*random()
   origins.push(side*1.11*sin(a),.135+.075*random(),-.68-.99*cos(a))
   jets.push(when+random()*.11,random(),lift+.18*random(),i<27?0:1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(origins,3))
 geo.setAttribute('jet',new T.Float32BufferAttribute(jets,4))
 const uniforms={time:U.time,dark:U.dark,flow:{value:0},impactAge:{value:0},strike:{value:0},force:{value:1},pull:{value:0},focal:{value:0}}
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms,
  vertexShader:`
   attribute vec4 jet;
   uniform float time,flow,impactAge,focal,strike,force,pull;
   varying vec2 axis;
   varying vec3 shape;
   void main(){
    float side=sign(position.x);
    bool impact=jet.w>.5;
    // Independent streams of short wavelets, plus a single burst on landing.
    float age=impact?impactAge-.09*jet.x:mod(time+jet.x,.58);
    float pulse=.72+.28*sin((time-age)*14.+side*1.7);
    float lift=1.+max(0.,side*pull)*.67;
    float strength=impact?force*(1.+.44*side*strike):flow*pulse*lift;
    float life=.23+.18*jet.z;
    float opacity=smoothstep(0.,.055,age)*(1.-smoothstep(life*.56,life,age));
    opacity*=smoothstep(.025,.42,strength)*(.69+.31*jet.y);
    vec3 v=vec3(side*(.65+1.43*jet.y),1.74+4.87*jet.z,1.12+1.66*jet.x);
    v.y*=.42+.58*strength;
    vec3 p=position+age*v;
    p.y-=4.905*age*age;
    v.y-=9.81*age;
    vec3 eye=(modelViewMatrix*vec4(p,1.)).xyz;
    vec3 velocity=mat3(modelViewMatrix)*v;
    gl_Position=projectionMatrix*vec4(eye,1.);
    if(opacity<=0.||eye.z>-.32)gl_Position=vec4(2.,2.,2.,1.);
    // Stretch highlights by projected travel during a short exposure.
    float ppm=focal/max(.32,-eye.z);
    vec2 screenSpeed=(velocity.xy+eye.xy*velocity.z/max(.32,-eye.z))*ppm;
    axis=normalize(vec2(screenSpeed.x,-screenSpeed.y)+.0001);
    float width=max(1.,ppm*(.0025+.006*jet.y*jet.y));
    float extent=width+min(4.*width,length(screenSpeed)*.004);
    gl_PointSize=extent+2.;
    shape=vec3(width,extent,opacity);
   }`,
  fragmentShader:`
   uniform float dark;
   varying vec2 axis;
   varying vec3 shape;
   void main(){
    vec2 q=(gl_PointCoord-.5)*(shape.y+2.);
    vec2 p=vec2(dot(q,axis),dot(q,vec2(-axis.y,axis.x)));
    float along=p.x/shape.y;
    float radius=.5*shape.x*(1.+along*.6);
    float d=length(vec2(max(0.,abs(p.x)-.5*(shape.y-shape.x)),p.y));
    float alpha=(1.-smoothstep(radius-.66,radius+.66,d))*shape.z;
    float glint=smoothstep(-.34,.2,along);
    vec3 water=mix(vec3(.29,.62,.69),vec3(1.),glint);
    water*=mix(vec3(1.),vec3(.32,.66,.79),dark);
    gl_FragColor=vec4(water*water,alpha*(.36+.64*glint));
   }`
 })
 const spray=new T.Points(geo,mat)
 spray.layers.set(1);spray.renderOrder=10;spray.frustumCulled=false;boat.add(spray)
 let previous=0,at=-1
 return (f,cam,dpr)=>{
  if(f.t<at)at=-1
  if(f.impact>previous+.04)at=f.t
  if(!f.impact)at=-1
  previous=f.impact
  uniforms.strike.value=f.impactSide;uniforms.force.value=f.force
  uniforms.pull.value=f.side*f.effort*sin(PI*f.stroke/.63)
  uniforms.impactAge.value=at<0?1:f.t-at
  uniforms.flow.value=clamp(rough(f.s)*f.speed/24+.12*Math.abs(f.turn))
  uniforms.focal.value=.5*innerHeight*dpr*cam.projectionMatrix.elements[5]
  spray.visible=!f.air&&(uniforms.flow.value>.025||uniforms.impactAge.value<.52)
 }
}
