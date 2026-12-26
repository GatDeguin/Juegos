import * as T from 'three'
import {ImprovedNoise} from 'three/addons/math/ImprovedNoise.js'
import {v,add,metal,surface} from './hardware.js'
import {finishSurface} from './finishes.js'
import {clamp} from './game.js'
import {noiseGLSL,ocean,buoyancy} from './ocean.js'
import {recovery} from './recovery.js'

function horizon(scene,uniforms){
 const material=new T.ShaderMaterial({side:T.BackSide,uniforms,depthWrite:false,depthTest:false,
  vertexShader:`
   varying vec3 dir;
   void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}
  `,fragmentShader:noiseGLSL+`
   varying vec3 dir;
   uniform float time;
   uniform vec3 sun;
   void main(){
    vec3 d=normalize(dir);
    float h=max(.0,d.y);
    float s=distance(d,sun);
    float halo=exp(-s*3.3);
    vec3 amber=vec3(1.,.404,.125);
    vec3 mist=mix(vec3(.62,.54,.47),vec3(1.85,.78,.28),halo);
    vec3 col=mix(mist,vec3(.058,.18,.385),1.-exp(-h*5.7));
    // Two turbulent layers of wind-sheared cloud.
    vec2 uv=d.xz/(h+.045);
    float w=fbm(uv*.59+time*.006);
    float cloud=fbm(uv*.82+vec2(w*1.42,-time*.017));
    float cover=smoothstep(.36,.76,cloud)*smoothstep(.0,.17,h);
    vec3 vapor=mix(vec3(1.05,.68,.455),vec3(.165,.2,.315),smoothstep(.39,.67,cloud));
    col=mix(col,vapor*(.61+.94*halo),cover);
    col+=amber*(.57*halo+2.4*exp(-s*16.)+.041/(s+.01));
    col+=vec3(16.,9.,3.5)*(1.-smoothstep(.026,.029,s));
    float az=atan(d.x,-d.z);
    for(int i=0;i<3;i++){
     float k=float(i);
     vec2 x=normalize(d.xz)*4.4+13.6*k;
     float ridge=fbm(x)+.24*fbm(x*7.)+.032*noise2(x*119.);
     float land=(ridge-.22)*(.29-.038*k)*smoothstep(.07+k*.12,1.18,abs(az+.4));
     float fog=exp(-max(0.,h)*8.)*(.81-.22*k);
     float fold=noise2(x*9.+d.y*vec2(36.,126.))*.63+.37*noise2(x*47.+d.y*vec2(206.,310.));
     vec3 mountain=mix(vec3(.042,.063,.087)*(.73+.57*fold)+vec3(.023,.015,.01)*smoothstep(.5,.83,fold),mist*.73,fog*(.95+.08*fold));
     col=mix(col,mountain,(1.-smoothstep(land-.001,land+.001,d.y))*smoothstep(.001,.007,land));
    }
    gl_FragColor=vec4(mix(vec3(.47,.44,.405),col,smoothstep(-.001,.002,d.y)),1.);
   }`})
 const dome=new T.Mesh(new T.SphereGeometry(100,48,26),material)
 dome.frustumCulled=false;dome.renderOrder=-1000;scene.add(dome)
}

function shore(scene,time,compact){
 let state=28298
 const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const ground=surface(512,512,(c,w,h)=>{
  c.fillStyle='#cfb28c';c.fillRect(0,0,w,h)
  for(let i=0;i<96000;i++){
   c.fillStyle=i%2?'#30241644':'#fff2';c.fillRect(rand()*w,rand()*h,rand()*3,rand()*3)
  }
 })
 ground.wrapS=ground.wrapT=T.RepeatWrapping;ground.repeat.set(20,9)
 const sand=finishSurface(metal(0xcab491,.03,.91,{map:ground,vertexColors:true}),'panel')
 const tint=sand.onBeforeCompile
 sand.onBeforeCompile=shader=>{
  tint(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float haze=max(0.,length(vViewPosition)-9.);
   outgoingLight=mix(outgoingLight,vec3(.33,.29,.266),1.-exp(-.022*haze));
   #include <opaque_fragment>`)
 }
 const mineral=surface(256,256,c=>{
  let state=193
  const sample=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  c.fillStyle='#a39a87';c.fillRect(0,0,256,256)
  for(let j=0;j<24000;j++){
   c.fillStyle=sample()>.46?'#352a2430':'#fffee950'
   c.fillRect(256*sample(),256*sample(),1+2*sample(),1+sample())
  }
 })
 const rock=metal(0xc9c6bd,.016,.82,{map:mineral,bumpMap:mineral,bumpScale:.0016,vertexColors:true})
 function beach(x){return 7.62-Math.min(2.95,.356*x*x)+.44*Math.sin(x*1.24)+.22*Math.sin(x*2.77)}
 const field=new ImprovedNoise()
 function height(x,z){
  const d=z-beach(x)
  const dunes=.14+.16*field.noise(x*.11,z*.09,5)+.052*field.noise(x*.38,z*.42,13)
  return Math.min(.44,d*.34)+.14*field.noise(x*1.5,z*1.9,3)+.15*field.noise(x*.62,z*.77,9)+
   .048*field.noise(x*3.1,z*3.,8)+Math.max(0,d-6)*dunes
 }
 const terrain=new T.PlaneGeometry(74,36,380,158).rotateX(-Math.PI/2).translate(0,0,18)
 const vertices=terrain.attributes.position
 const colors=[]
 for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),z=vertices.getZ(i),y=height(x,z)
  vertices.setY(i,y)
  const moss=clamp((z-beach(x)-1)*.26+.7*field.noise(x*.45,z*.58,7))
  const wet=clamp(.62+y*1.1,.35,1)
  colors.push(wet*(1-.86*moss),wet*(1-.68*moss),wet*(1-.82*moss))
 }
 terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 terrain.computeVertexNormals();add(scene,terrain,sand)
 const plants=surface(192,256,(c,w,h)=>{
  for(let i=0;i<19;i++){
   const x=w*(.4+rand()*.2),lean=(rand()-.5)*150,y=10+rand()*128
   const grad=c.createLinearGradient(0,y,0,h)
   grad.addColorStop(0,i%3===0?'#ecd07b':'#b8b567');grad.addColorStop(.7,'#7f8136');grad.addColorStop(1,'#312b13')
   c.fillStyle=grad;c.beginPath();c.moveTo(x,h)
   const bend=Math.sin(8*i)*24
   c.bezierCurveTo(x+bend,161,x+lean*.59,y-13,x+lean,y)
   c.bezierCurveTo(x+lean*.59+3,y-11,x+bend+5,161,x+2+rand()*3,h);c.fill()
   if(i%6===0){
    c.fillStyle='#c29d59'
    for(let j=0;j<8;j++){
     c.beginPath();c.ellipse(x+lean*(1-j*.024),y+1.36*j,1.4,3.8,i+j*.27,0,2*Math.PI);c.fill()
    }
   }
  }
 })
 const leaf=finishSurface(metal(0xd1d698,.02,.91,{map:plants,side:T.DoubleSide,alphaTest:.48,alphaToCoverage:!compact}),'leaf')
 const compile=leaf.onBeforeCompile
 leaf.onBeforeCompile=shader=>{
  compile(shader);shader.uniforms.wind=time
  shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   float phase=dot(instanceMatrix[3].xz,vec2(3.,1.5))-wind*2.;
   transformed.x+=uv.y*uv.y*(.08+.076*sin(phase)+.04*sin(phase*2.4));
   transformed.z+=uv.y*uv.y*(.08*sin(phase*1.7)+.13*instanceMatrix[1].x);
  `)
 }
 const count=compact?600:2100
 const blades=new T.InstancedMesh(new T.PlaneGeometry(.36,.62,1,4).translate(0,.31,0),leaf,count)
 blades.receiveShadow=true;scene.add(blades)
 const stone=new T.IcosahedronGeometry(1,4)
 const coords=stone.attributes.position,grain=[],noise=new ImprovedNoise()
 for(let i=0;i<coords.count;i++){
  const x=coords.getX(i),y=coords.getY(i),z=coords.getZ(i)
  const a=noise.noise(2*x,2*y,2*z),b=noise.noise(7*x,7*y,7*z)
  const f=.97+.16*a+.053*b
  const hue=.75+.24*y+.29*a+.13*b+.07*Math.sin(z*31+y*55+a*14)
  grain.push(hue,hue-.05*a,hue+.17*b)
  coords.setXYZ(i,x*f,y*f,z*f)
 }
 // Preserve radial normals across the UV seam instead of faceting every triangle.
 stone.setAttribute('color',new T.Float32BufferAttribute(grain,3))
 const rocks=new T.InstancedMesh(stone,rock,184)
 rocks.receiveShadow=rocks.castShadow=true;scene.add(rocks)
 const item=new T.Object3D()
 for(const sign of [-1,1]){
  for(let i=0;i<count/2;i++){
   const x=sign*(1.55+rand()**2*11),z=beach(x)+.74+rand()**1.56*4.2
   item.position.set(x,height(x,z)-.064,z)
   const size=(.38+rand()*.75)*(.77+.23*Math.sin(x*4.5+z*3))
   item.scale.set(size*(.81+.28*Math.cos(x)),size*(.9+.25*Math.cos(z*8)),size)
   item.rotation.set(.25*(rand()-.5),rand()*6.28,.31*(rand()-.5))
   const id=i+(sign>0?count/2:0)
   item.updateMatrix();blades.setMatrixAt(id,item.matrix)
   blades.setColorAt(id,new T.Color().setHSL(.115+rand()*.14,.32,.47+rand()*.45))
  }
  for(let i=0;i<92;i++){
   const x=sign*(1.64+rand()**1.6*11),z=beach(x)+rand()*1.81-.32
   const rad=.04+rand()**3*.28
   item.position.set(x,height(x,z)-.035,z)
   item.rotation.set(0,rand()*6,rand())
   item.scale.set(rad*(1.24+.3*Math.sin(i)),rad*.79,rad*.97)
   const id=i+(sign>0?92:0)
   item.updateMatrix();rocks.setMatrixAt(id,item.matrix)
   rocks.setColorAt(id,new T.Color().setHSL(.083+.043*Math.cos(i),.06+.06*Math.sin(i),.72+.19*Math.sin(x*189)))
  }
 }
}
export function createCoast(renderer,compact,environment){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.09,1100)
 const craft=recovery(scene),float=buoyancy(craft.body)
 const sun=v(-.462,.155,-1).normalize()
 const time={value:0},uniforms={time,sun:{value:sun},center:{value:craft.body.position}}
 const key=new T.DirectionalLight(0xffc689,3.78)
 key.position.copy(sun).multiplyScalar(34);key.castShadow=true
 key.shadow.mapSize.setScalar(compact?1024:2048)
 Object.assign(key.shadow.camera,{left:-10,right:10,top:11,bottom:-11,near:14,far:60})
 key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.0004;key.shadow.normalBias=.012;key.shadow.radius=2
 const bounce=new T.DirectionalLight(0xffebcd,1.12)
 bounce.position.set(6,5,7)
 scene.add(key,bounce,new T.HemisphereLight(0xc5d9f4,0x619099,1.04))
 scene.environment=environment;scene.environmentIntensity=.54
 horizon(scene,uniforms);shore(scene,time,compact)
 const reflect=ocean(renderer,scene,camera,uniforms,compact)
 let yaw=0
 return {
  update(t,dt,orbit,aspect){
   time.value=t;float(t,dt);craft.update(t,dt)
   yaw=orbit.yaw
   const r=4.95+orbit.radius*.051
   const elevation=1.86+(orbit.pitch>0?orbit.pitch*3.6:orbit.pitch*.52)
   camera.aspect=aspect
   camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.469,.342/aspect)))
   camera.updateProjectionMatrix()
   camera.position.set(r*Math.sin(yaw),elevation,r*Math.cos(yaw))
   camera.lookAt(0,1.29,0)
   camera.updateMatrixWorld()
  },
  render(finish){
   renderer.shadowMap.needsUpdate=true
   reflect(yaw)
   finish(scene,camera,sun,.89,.94)
  }
 }
}
