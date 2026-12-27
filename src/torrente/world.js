import * as T from 'three'
import {cave,rough,river,centre,width,drops,falls,smooth,clamp,rng,rocks,approach} from './course.mjs'
import {landscape} from './land.js'
import {skyDome} from './air.js'
import {shadows,fabric} from './lighting.js'
import {water,turbulence} from './water.js'
import {raft,slalom} from './raft.js'
import {rayScene} from './rays.js'
import {lens} from './lens.js'
import {paddle} from './paddle.js'
import {recovery} from './recovery.js'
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
 U.frente={value:new T.Vector3()};U.haz={value:new T.Vector3()}
 const traceWater=rayScene(U,mirror)
 U.wash={value:new T.Vector4()};U.launchRing={value:new T.Vector4()}
 U.saturation={value:0};U.rush={value:0}
 const loader=new T.TextureLoader()
 await Promise.all(Object.entries({sky,trees,bush,rock,foam}).map(async([id,src])=>{
  const tex=await loader.loadAsync(src)
  if(id==='rock'||id==='foam')tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=id==='foam'?4:2
  U[id]={value:tex}
 }))
 U.detailLevel={value:1}
 const shadow=shadows(gl,U)
 const dome=skyDome(scene,U),terrain=landscape(U),stretch=water(U)
 const neoprene=fabric(U.grain.value)
 const boat=raft(scene,U),gates=slalom(scene,U),stroke=paddle(scene,neoprene,U)
 const recoverRider=recovery(scene,neoprene)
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
 let calm=false,trace=true,yaw=0,tilt=0,roll=0,previous=-1,previousTime=-1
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
  const move=calm?.29:1
  const airflow=f.air?smooth(.01,.78,f.air.t):0
  const vertigo=f.air?smooth(.12,1.9,f.air.t):0
  const bob=chop*move*(1-airflow)
  let plunge=0,lipLift=0
  for(const [lip,h] of drops){
   if(s<=lip){
    const near=smooth(lip-24,lip,s)
    plunge+=near*(.19+.008*h)
    lipLift+=near
   }
  }
  if(f.air){
   const weight=smooth(0,.72,f.air.t)
   const aim=Math.atan2(Math.max(0,-f.airSpeed)+5,f.speed)
   plunge=(1-weight)*(.19+.008*f.air.height)+weight*(aim+.165*vertigo)
  }
  const reset=previous<0||Math.abs(s-previous)>4||t<previousTime-.22
  previous=s;previousTime=t
  const inertia=reset?1:dt
  const pitch=-.13-.034*chop-plunge*(calm?.68:1)+move*(.58*f.pitch-.099*f.landing)
  tilt=approach(tilt,pitch,f.air?8.2:9.7,inertia)
  yaw=approach(yaw,-Math.atan((centre(s+13)-centre(s))/13+.17*f.turn+f.vel*.009),7,inertia)
  roll=approach(roll,(-f.turn*.143+f.roll*.6+f.crash*.109*f.force*f.impactSide*sin(f.crash*15))*move,9,inertia)
  const shake=.013*bob*cos(s*.77)+f.crash*.021*sin(t*32)*move
  const rebote=f.landing*Math.sin(Math.min(.47,Math.max(0,t-f.sprayAt))*19.3)
  const jolt=move*(f.landing*.204+.108*rebote+f.pressure*.055)
  const elevation=f.y+f.heave*(.33+.67*move)
  cam.position.set(centre(s)+f.u,elevation+1.25-jolt,-s)
  cam.rotation.set(tilt+shake*.52-(.20*f.lean+.068*f.blade)*(calm?.52:1),yaw,roll+shake*.44,'YXZ')
  // Abrir la vista en el chorro y dejarla descansar en el lago. El modo
  // de movimiento reducido conserva la velocidad sin el cambio extra de lente.
  const pace=calm?0:3.8*smooth(7,18,f.speed)
  const rush=pace+move*(lipLift*2.6+airflow*6.7+vertigo*3.7+f.landing*7.4+f.pressure*1.8)
  cam.fov=clamp(72+f.speed*.265+rush+f.power*1.6+Math.max(0,1.36-cam.aspect)*15,67,96)
  boat.position.copy(cam.position)
  const trim=move*(f.pitch*.69-.085*f.landing+.044*vertigo)
  boat.rotation.set(tilt+.114+trim+shake*1.2-.027*f.blade, yaw-.066*f.turn,roll*1.24+shake+f.roll*.63*move,'YXZ')
  boat.position.add(seat.set(-.105*f.turn,-1.23-.031*cos(t*7.9)*bob+jolt*.63,-.15).applyEuler(boat.rotation))
  const flex=(f.force*f.crash*Math.sin(f.crash*13)*.04+.035*f.landing)*move
  boat.scale.set(1+flex*.35,1-flex*.92,1+flex*.24)
  boat.position.x-=flex*f.impactSide
  // Lean over the bow during the reach, keeping the point of entry in view.
  const seated=1-smooth(.01,.35,f.spill)+smooth(1.77,2.24,f.spill)
  const reach=f.air?0:(.55+.45*f.lean)*seated*(1-lipLift)*(1-smooth(.04,.34,f.landing))
  cam.position.add(seat.set(0,.055,-(.37+.096*f.lean)).applyEuler(boat.rotation).multiplyScalar(reach))
  U.wash.value.set(f.u,f.s,f.leftWash,f.rightWash)
  U.launchRing.value.set(f.sprayX,f.sprayS,f.t-f.sprayAt,f.sprayForce)
  U.saturation.value=f.wet;U.rush.value=f.film
  const braced=recoverRider(f,cam,boat,calm)
  cam.updateProjectionMatrix();cam.updateMatrixWorld()
  // El foco viaja con la cabeza y se orienta unos grados por encima del centro
  // de la imagen para que la entrada y la roca reciban la luz antes que la proa.
  U.frente.value.set(0,.084,-.062).applyQuaternion(cam.quaternion).add(cam.position)
  U.haz.value.set(.076*f.turn+.038*f.roll,.198+(calm?.044:.015)*f.lean,-1).normalize().applyQuaternion(cam.quaternion)
  gates(f);prepare(s);stroke(f,cam,calm,braced)
  for(const {ground,waves,a,b} of segments){
   ground.visible=b>s-14&&a<s+259;waves.visible=b>s-6&&a<s+220
  }
  spray(f,cam,gl.getPixelRatio())
  const reflect=!low&&quality>.6
  const detailed=reflect&&quality>.69
  U.detailLevel.value=detailed?1:0
  shadow(land,cam.position,detailed)
  U.reflections.value=reflect?1:0
  traceWater(f,trace&&detailed)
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
  resolve.finish(f,calm||low||quality<.69,detailed,calm)
 }
 return {render,settings(eco,reduce,color=0,rays=true){
  trace=rays
  low=eco;calm=reduce;lastWidth=0
  const paints=[[.97,.304,.034],[.045,.54,.82],[1.,.724,.026],[.87,.073,.039]]
  U.hullColor.value.fromArray(paints[color]||paints[0])
 },get rays(){return U.rayMode.value===1},get stats(){return [gl.info.render.calls,gl.info.render.triangles,quality]}}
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
 // A fan breaks off the upstream shoulder of a rock. Quiet lakes have
 // a narrow splash line, and fast reaches throw higher, denser spray.
 for(const {s,u,r} of rocks){
  const energy=.17+.83*rough(s)
  for(let i=0;i<50+160*energy;i++){
   const a=(random()-.5)*3.45
   vertices.push(centre(s)+u+sin(a)*r*1.01,river(s),-s+cos(a)*r*1.03)
   params.push(random(),(.11+random()**2*.81)*energy,.004+random()**2*.018,0)
  }
 }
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
  varying vec2 dir;
  void main(){
   bool plume=params.w>.5;
   float seed=params.x;
   vec3 p=position;
   float speed=sin(243.21*seed);
   float vy=sqrt(19.62*params.y);
   float duration=plume?2.04:2.*vy/9.81;
   float life=fract(seed+time/duration);
   float age=life*duration;
   vec3 v=vec3(cos(198.*seed)*1.43,vy,.92*speed-.49);
   if(plume)p+=vec3(v.x*.7,4.*(1.-life)*params.y,speed*1.4)*life;
   else p+=age*(v-vec3(0.,4.905*age,0.));
   v.y-=9.81*age;
   vec3 eyeV=mat3(viewMatrix)*v;
   dir=normalize(vec2(eyeV.x,-eyeV.y)+.0001);
   vec4 eye=viewMatrix*vec4(p,1.);
   if(-eye.z>107.||eye.z>0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;val=vec3(0.);return;}
   gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp(params.z*res/max(.3,-eye.z),1.,plume?263.:17.);
   float opacity=params.w>1.5?.049:(plume?.165:.61);
   val=vec3(sin(life*3.14159)*opacity,seed,plume?1.:0.);
  }`,
  fragmentShader:`
   uniform float dark;
   uniform sampler2D grain;
   varying vec3 val;
   varying vec2 dir;
   void main(){
    vec2 q=gl_PointCoord-.5;
    if(val.z<.5){
     vec2 pos=vec2(dot(q,dir),dot(q,vec2(-dir.y,dir.x)));
     float shine=smoothstep(-.32,.19,pos.x);
     float mask=1.-smoothstep(.21,.5,length(pos*vec2(1.,2.6)));
     vec3 col=mix(vec3(.33,.61,.73),vec3(1.6),shine);
     gl_FragColor=vec4(col*(1.-.58*dark),val.x*mask);
     return;
    }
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
 for(const side of [-1,1])for(let i=0;i<203;i++){
  const phi=.25+random()*.92,when=random()*.89,lift=random()*.82
  for(let j=0;j<10;j++){
   const a=phi+.072*random()
   origins.push(side*1.11*sin(a),.135+.075*random(),-.68-.99*cos(a))
   jets.push(when+random()*.11,random(),lift+.18*random(),i<47?0:1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(origins,3))
 geo.setAttribute('jet',new T.Float32BufferAttribute(jets,4))
 const uniforms={wash:U.wash,grain:U.grain,foam:U.foam,time:U.time,dark:U.dark,flow:{value:0},impactAge:{value:0},strike:{value:0},force:{value:1},pull:{value:0},focal:{value:0}}
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms,
  vertexShader:`
   attribute vec4 jet;
   uniform float time,flow,impactAge,focal,strike,force,pull;
   uniform vec4 wash;
   varying vec2 axis;
   varying vec3 shape;
   void main(){
    float side=sign(position.x);
    bool impact=jet.w>.5;
    // Independent streams of short wavelets, plus a single burst on landing.
    float age=impact?impactAge-.242*jet.x:mod(time+jet.x,.63);
    float pulse=.72+.28*sin((time-age)*14.+side*1.7);
    float lift=1.+max(0.,side*pull)*.67;
    float local=side<0.?wash.z:wash.w;
    float strength=impact?force*(1.+.44*side*strike):(.5*flow+.89*local)*pulse*lift;
    float life=impact?.52+.31*jet.z:.27+.18*jet.z;
    float opacity=smoothstep(0.,.055,age)*(1.-smoothstep(life*.56,life,age));
    opacity*=smoothstep(.025,.42,strength)*(.69+.31*jet.y);
    float fan=impact&&jet.x<.39?-1.:1.;
    vec3 v=vec3(side*fan*(.49+1.56*jet.y),1.93+4.57*jet.z,.65+1.87*jet.x);
    v.y*=.33+.67*min(1.25,strength);
    if(impact){
     v.y+=1.54*strength+1.42*jet.z;
     v.x+=.38*side*(jet.z-.4);
     v.z*=.76+.47*jet.y;
    }
    vec3 p=position+age*v;
    p.y-=4.905*age*age;
    v.y-=9.81*age;
    opacity*=smoothstep(.04,.21,p.y);
    vec3 eye=(modelViewMatrix*vec4(p,1.)).xyz;
    vec3 velocity=mat3(modelViewMatrix)*v;
    gl_Position=projectionMatrix*vec4(eye,1.);
    if(opacity<=0.||eye.z>-.32)gl_Position=vec4(2.,2.,2.,1.);
    // Stretch highlights by projected travel during a short exposure.
    float ppm=focal/max(.32,-eye.z);
    vec2 screenSpeed=(velocity.xy+eye.xy*velocity.z/max(.32,-eye.z))*ppm;
    axis=normalize(vec2(screenSpeed.x,-screenSpeed.y)+.0001);
    float width=max(1.,ppm*(.0025+.006*jet.y*jet.y)*(impact?1.28+.42*strength:1.));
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
 // A strip is a history of ejected water. Each successive row represents
 // older fluid, travelling outboard, then stretching and breaking into spray.
 const skin=new T.PlaneGeometry(1,1,126,21)
 const sheets=[-1,1].map(side=>{
  const sheet=new T.Mesh(skin,new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
   uniforms:{...uniforms,side:{value:side}},
   vertexShader:`
   uniform float side,time,flow,impactAge,strike,force;
   uniform vec4 wash;
   varying vec3 band;
   void main(){
    float u=uv.x,t=uv.y;
    float phi=.14+u*1.26;
    float age=t*(.244+.034*cos(18.*u+side));
    float born=impactAge-age;
    float surge=force*smoothstep(-.034,.023,born)*(1.-smoothstep(.118,.435,born));
    float lift=side<0.?wash.z:wash.w;
    float noise=.107*sin(38.*u-16.*(time-age)+side)+.066*cos(83.*u+side*3.8+26.*time);
    float power=(flow*.31+lift*.58+surge*(1.79+.51*side*strike))*(1.+noise);
    float envelope=smoothstep(0.,.27,u)*(1.-smoothstep(.8,1.,u));
    float r=1.08+age*(.67+power*.84);
    vec3 p=vec3(side*r*sin(phi),.16,-.68-r*.95*cos(phi));
    p.y+=age*((1.29+power*4.2+surge*2.55)*envelope-4.905*age);
    p.z+=age*(1.24+power*.49-1.01*surge);
    band=vec3(u,t,power*envelope);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`
   uniform sampler2D grain,foam;
   uniform float time,side,dark;
   varying vec3 band;
   void main(){
    vec2 uv=vec2(band.x*.86+side*.3,band.y*.24-time*1.28);
    float n=texture2D(grain,uv*vec2(2.45,1.32)).r;
    float froth=texture2D(foam,uv+vec2(n*.043)).r;
    float t=band.y;
    float rim=smoothstep(.03,.19,t)*(1.-smoothstep(.49,1.,t));
    float breakup=texture2D(grain,vec2(uv.x+side*.08,uv.y)*5.2).g;
    float wet=smoothstep(.05,.49,band.z)*smoothstep(.11,.54,n+froth*.46+(breakup-.5)*.66-t*.81);
    vec3 rgb=mix(vec3(.18,.48,.52),vec3(1.45,1.52,1.55),clamp(froth*.92+n*.62+t*.21,0.,1.));
    gl_FragColor=vec4(rgb*mix(vec3(1.),vec3(.14,.42,.5),dark),rim*wet*(.35+.5*froth));
   }`
  }))
  sheet.layers.set(1);sheet.renderOrder=9;sheet.frustumCulled=false;boat.add(sheet)
  return sheet
 })
 return (f,cam,dpr)=>{
  uniforms.strike.value=f.spraySide;uniforms.force.value=f.sprayForce
  uniforms.pull.value=f.side*f.effort*f.blade
  uniforms.impactAge.value=f.t-f.sprayAt
  uniforms.flow.value=clamp(rough(f.s)*f.speed/8+.12*Math.abs(f.turn))
  uniforms.focal.value=.5*innerHeight*dpr*cam.projectionMatrix.elements[5]
  spray.visible=!f.air&&(uniforms.flow.value+f.leftWash+f.rightWash>.025||uniforms.impactAge.value<.85)
  for(const sheet of sheets)sheet.visible=spray.visible
 }
}
