import * as T from 'three'
import {clamp,blend,lerp,rng,path,wall,floor,trackHeight,lakeLevel} from './flight.mjs'
import {cut,cutWall,cutFloor,shelf} from './variants.mjs'
import {gates} from './lines.mjs'
import {noise} from './range.js'
const {sin,cos,PI}=Math
function mesh(root,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m)
 root.add(o);o.position.set(x,y,z)
 return o
}
// Triplanar outcrops for the alternate descent. Use the live shadow map
// here, since the baked sunlight field belongs to the classic valley.
function passRock(maps){
 const stone=new T.MeshStandardMaterial({roughness:.84,side:T.DoubleSide,vertexColors:true})
 stone.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{passStone:{value:maps[4]},passDetail:{value:maps[5]}})
  shader.vertexShader='varying vec3 atPass;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\natPass=position;')
  shader.fragmentShader='varying vec3 atPass;uniform sampler2D passStone,passDetail;\n'+shader.fragmentShader
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 geo=normalize(cross(dFdx(atPass),dFdy(atPass)));
   vec3 w=mix(abs(geo),abs(inverseTransformDirection(normalize(vNormal),viewMatrix)),.6);
   w*=w;w*=w;w/=max(.001,w.x+w.y+w.z);
   vec3 q=vec3(atPass.x+atPass.y*.18,atPass.y-.16*atPass.x+.09*atPass.z,atPass.z-.19*atPass.y);
   vec2 a=q.yz*vec2(.039,.057),b=q.zx*vec2(.058,.063),c=q.yx*vec2(.044,.057);
   vec3 block=texture2D(passStone,a).rgb*w.x+texture2D(passStone,b).rgb*w.y+texture2D(passStone,c).rgb*w.z;
   vec3 grit=texture2D(passStone,a.yx*4.8).rgb*w.x+texture2D(passStone,b.yx*5.7).rgb*w.y+texture2D(passStone,c.yx*6.6).rgb*w.z;
   vec3 dA=texture2D(passDetail,a).rgb,dB=texture2D(passDetail,b).rgb,dC=texture2D(passDetail,c).rgb;
   vec3 lamina=texture2D(passStone,vec2(.019*q.z-.008*q.x,.031*q.y-.005*q.z)+.032*block.gb).rgb;
   float fissure=smoothstep(.25,.82,block.g+.31*(grit.g-.7));
   float stripe=smoothstep(.27,.72,lamina.b+.28*(block.b-.42));
   float glint=smoothstep(.41,.88,lamina.r+.45*grit.b);
   float detail=1.-smoothstep(22.,172.,vFogDepth);
   vec3 shale=mix(vec3(.39,.54,.67),vec3(.78,.63,.44),stripe);
   float energy=(.052+.82*block.r*block.r)*(.34+.81*fissure);
   energy*=mix(.64,1.5,stripe)*exp2(detail*(1.56*(grit.r-.42)+1.38*(grit.b-.47)));
   diffuseColor.rgb=shale*energy+vec3(.018,.033,.049)*glint;
  `).replace('#include <roughnessmap_fragment>',`
   float roughnessFactor=clamp(.17+.71*dot(w,vec3(dA.b,dB.b,dC.b))+.09*(grit.g-.67),.28,.94);
  `).replace('#include <normal_fragment_maps>',`
   vec3 top=inverseTransformDirection(normal,viewMatrix);
   vec3 grad=w.x*vec3(0.,dA.rg-.5)+w.y*vec3(dB.g-.5,0.,dB.r-.5)+w.z*vec3(dC.gr-.5,0.);
   normal=normalize(mat3(viewMatrix)*(top+2.02*(grad-dot(grad,top)*top)));
  `)
 }
 return stone
}
function buildPass(root,maps){
 const stone=passRock(maps)
 const chunks=[]
 // Narrow triangles in the precise flight band. Use a single field for
 // positions along each seam, including the coarse upper ridgelines.
 const band=[-34,-22,-17,-14,-11,-9,-7,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,12,14,16,18,20,23,26,29,32,36,41,48,56,68,81,97,115,140,175]
 function tile(a,side){
  const nx=side<0?56:band.length-1,ny=300
  const geo=new T.PlaneGeometry(1,1,nx,ny)
  const {position:p,uv}=geo.attributes
  const rgb=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++){
   const s=a+100*Math.floor(i/(nx+1))/ny,b=cut(s),d=(i%(nx+1)),u=d/nx
   const h=band[d]||0,up=blend(h,3,50),axis=s+.31*h+side*13
   const split=noise(.064*axis,.03*h+side*28),broad=noise(.015*axis,side+.004*h)
   const lip=blend(split,.42,.57)
   let x,y
   if(side<0){
    x=lerp(b[0]-3,b[1]+3,u);y=cutFloor(x,s,b)
    uv.setXY(i,.37+x/14+.007*s+.083*sin(.14*s+.31*x),s/19-.024*x+.053*cos(.13*s+.44*x))
    const r=.39+.41*noise(.24*s,.21*x)+.17*sin(.31*x+.05*s)
    rgb.setXYZ(i,r*.83,r*.94,r*1.07)
   }else{
    const rib=blend(h,2,12),flake=noise(.19*axis,.096*h+side*73)
    const planar=noise(.033*axis,.106*h+side*47),terrace=blend(planar,.36,.56)
    const crown=noise(.0041*s,3+side*46)
    const high=(side?96:48)+64*crown+23*broad+7*lip+8*split-16*terrace
    const top=1-Math.exp(-Math.max(0,h-4)/high)
    y=h<=4?h:4+top*high+rib*(.59*flake+1.83*lip-.92)+up*(3.5*split+4.3*terrace+6*broad-6)
    x=cutWall(s,y,side,b)+(side?1:-1)*(rib*(.63*flake+2.8*lip+3.3*split+1.9*terrace+.53*sin(.54*h+.08*s))
      +up*(18*broad+13*lip+7.4*terrace+19*crown)+top*top*(side?135:231))
    uv.setXY(i,s/23+side*.42+.061*cos(.16*h+.13*s)+.117*split,y/24+.0084*s+.027*sin(.28*s)+.062*flake)
    const r=(.41+.27*lip+.38*broad+.26*planar+.081*sin(4.3*axis))*(.66+.85*up)*(.86+.21*flake)
    rgb.setXYZ(i,r*(side?.9:1.1),r*(side?.99:.91),r*(side?1.14:.76))
   }
   p.setXYZ(i,x,path(s)+b[3]+y,-s)
  }
  geo.setAttribute('color',rgb);geo.computeVertexNormals()
  const o=mesh(root,geo,stone);o.receiveShadow=true;o.castShadow=side>=0
  chunks.push([a,o])
 }
 for(let s=2000;s<3700;s+=100)for(const k of [-1,0,1])tile(s,k)
 // The natural roof is a closed superellipse, joined to both banks.
 const cap=new T.PlaneGeometry(1,1,224,64)
 const {position:pos,uv}=cap.attributes
 const tint=new T.BufferAttribute(new Float32Array(pos.count*3),3)
 const round=v=>Math.sign(v)*Math.sqrt(Math.abs(v))
 for(let i=0;i<pos.count;i++){
  const x=((i%225)/224-.5)*70,ang=Math.floor(i/225)/64*2*PI,a=shelf(x)
  const s=a.s+round(cos(ang))*a.z
  const y=a.h+round(sin(ang))*a.width
  const h=trackHeight('pass',s)+y
  const v=.58+.6*noise(.14*x+.27*s,.19*y)
  pos.setXYZ(i,x,h,-s);uv.setXY(i,.047*x+.11*sin(.23*s),.16*h-.048*s)
  tint.setXYZ(i,v,.91*v,.81*v)
 }
 cap.setAttribute('color',tint);cap.computeVertexNormals()
 const bridge=mesh(root,cap,stone);bridge.castShadow=true;bridge.receiveShadow=true
 return f=>{for(const [a,o] of chunks)o.visible=a>f.s-330&&a<f.s+470}
}
function flags(root){
 const all=[],stripe=new T.MeshBasicMaterial({color:0xffcd21,side:T.DoubleSide})
 const dark=new T.MeshStandardMaterial({color:0x182134,roughness:.69})
 function pole(x,y,s,kind,side){
  const g=new T.Group();root.add(g);g.position.set(x,y,-s)
  if(kind!=='wall'){
   const mat=new T.MeshBasicMaterial({color:0xffdc48,transparent:true,opacity:.82,depthWrite:false})
   const h=mesh(g,new T.BoxGeometry(.13,1.65,.08),mat,0,-1.51,0)
   const bar=mesh(g,new T.BoxGeometry(.13,.87,.08),mat,side*.24,-.38,0)
   bar.rotation.z=-side*.7
   all.push({g,s,kind,side,mat})
   return
  }
  const pin=mesh(g,new T.CylinderGeometry(.025,.037,2.1,7),dark,0,-.4,0)
  pin.rotation.z=side*.18
  const geo=new T.PlaneGeometry(.69,.46,7,3)
  const w=mesh(g,geo,stripe,side*.235,.46,0)
  const tape=mesh(g,new T.PlaneGeometry(.43,.086),dark,side*.235,.46,.012)
  tape.material.side=T.DoubleSide
  w.rotation.y=side*.28;tape.rotation.y=side*.28
  all.push({g,s,w,kind,side})
 }
 for(const s of gates)pole(wall(s,0,1.7)+.09,path(s)+1.93,s,'wall',1)
 for(const [s,x,y] of [[540,-14.45,2.4],[1680,11,3],[3185,12,2.85],[2310,-12,2.65],[2610,14,2.8],[2865,0,2],[3190,-12,2.65]]){
  for(const side of [-1,1])pole(x+side*(s===540?1.35:2.45),trackHeight(s>2100&&s!==3185?'pass':'ice',s)+y,s,s>2100&&s!==3185?'pass':'gate',-side)
 }
 return (f,options)=>{
  for(const {g,s,w,kind,side,mat} of all){
   g.visible=s>=f.s-12&&s<f.s+175&&(kind==='pass'?f.id==='pass':f.id!=='pass'&&(kind==='wall'?options.focus==='Exterior'||f.arc==='Exterior':options.gates&&options.focus!=='Exterior'))
   if(!g.visible)continue
   if(mat){mat.opacity=blend(s-f.s,5,30)*(1-blend(s-f.s,120,174))*.86;continue}
   const p=w.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    const u=clamp(.5+side*p.getX(i)/.69)
    p.setZ(i,.069*u*sin(12*f.t+7*u+side)-.06*u)
   }
   p.needsUpdate=true
  }
 }
}
function precipitation(root){
 const seed=rng(218),n=760
 const g=new T.BufferGeometry(),b=new T.BufferAttribute(new Float32Array(n*3),3)
 for(let i=0;i<n;i++)b.setXYZ(i,seed(),seed(),seed())
 g.setAttribute('position',b)
 const uniforms={strength:{value:0},wind:{value:0},time:{value:0},rain:{value:false}}
 const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexShader:`
 uniform float strength,wind,time;
 uniform bool rain;
 varying float alpha;
 void main(){
  vec3 drift=vec3(wind*time*.65,-time*(rain?17.:2.4),.85*time);
  vec3 box=vec3(41.,28.,64.);
  vec3 p=cameraPosition+mod(position*box+drift-cameraPosition,box)-vec3(20.5,14.,60.);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float d=-mv.z;
  alpha=strength*smoothstep(1.,5.,d)*(1.-smoothstep(31.,55.,d));
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp((rain?155.:45.)/max(1.,d),1.5,14.);
 }`,fragmentShader:`
 uniform bool rain;
 varying float alpha;
 void main(){
  vec2 q=gl_PointCoord-.5;
  float d=rain?length(vec2((q.x+.38*q.y)*6.,q.y)):length(q);
  gl_FragColor=vec4(.83,.91,1.,alpha*(1.-smoothstep(.05,.52,d))*(rain?.58:.82));
 }`})
 const flakes=new T.Points(g,m);flakes.frustumCulled=false;root.add(flakes)
 const vane=new T.Group();root.add(vane)
 const cloth=new T.MeshBasicMaterial({color:0xff8337,side:T.DoubleSide})
 const geo=new T.PlaneGeometry(2.5,.36,18,1)
 const strip=mesh(vane,geo,cloth)
 return f=>{
  const air=f.air||{}
  flakes.visible=!!air.weather&&f.trial?.key!=='cloud'
  uniforms.strength.value=air.weather||0;uniforms.time.value=f.t;uniforms.wind.value=air.wind||0
  uniforms.rain.value=f.trial?.key==='rain'
  vane.visible=!!air.warning
  if(air.warning){
   const dir=air.warning
   const next=air.station
   vane.position.set(f.id==='pass'?cutWall(next,3,dir>0?0:1)+dir*1.15:wall(next,dir>0?0:1,3)+dir*1.15,trackHeight(f.id,next)+3,-next)
   const p=strip.geometry.attributes.position
   for(let j=0;j<p.count;j++){
    const u=(j%19)/18
    p.setX(j,dir*(u-.5)*2.5)
    p.setY(j,(j<19?1:-1)*(.21-.16*u)+.15*u*sin(f.t*12+u*7))
    p.setZ(j,.33*u*sin(f.t*6+u*9))
   }
   p.needsUpdate=true
  }
 }
}
function splash(root){
 const droplets=23,geo=new T.BufferGeometry(),rand=rng(711)
 const count=droplets*52
 const speed=Array.from({length:count},()=>[rand()*6-3,rand()*4.9+1.4,rand()*30+4,.007+rand()**2*.022])
 const p=new T.BufferAttribute(new Float32Array(count*3),3),size=new T.BufferAttribute(new Float32Array(count*2),2)
 geo.setAttribute('position',p);geo.setAttribute('particle',size)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec2 particle;
   varying float power;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(690.*particle.x/max(.14,-view.z),1.,14.);
    power=particle.y*smoothstep(.4,1.3,-view.z);
   }`,
  fragmentShader:`
   varying float power;
   void main(){
    vec2 d=gl_PointCoord-.5;
    float shape=1.-smoothstep(.21,.5,length(d));
    float glint=1.-smoothstep(.02,.22,length(d+vec2(.08,.14)));
    gl_FragColor=vec4(vec3(.47,.84,.97)+glint*.7,shape*power*(.64+.36*glint));
   }`})
 const spray=new T.Points(geo,mat)
 spray.frustumCulled=false;spray.renderOrder=4;root.add(spray)
 return f=>{
  spray.visible=f.id==='lake'&&!!f.spray?.length
  if(!spray.visible)return
  let i=0
  for(const a of f.spray){
   const t=f.t-a.t
   if(t<0||t>.67)continue
   for(let k=0;k<droplets&&i<count;k++,i++){
    const [vx,vy,vz,r]=speed[(Math.round(a.t*120)*droplets+k)%count]
    p.setXYZ(i,a.x+t*vx,a.y+t*(vy-4.905*t),-a.s-t*vz)
    size.setXY(i,r,.95*(1-blend(t,.11,.63)))
   }
  }
  p.needsUpdate=size.needsUpdate=true
  geo.setDrawRange(0,i)
 }
}
export function extras(scene,maps){
 const pass=new T.Group()
 scene.add(pass)
 let updatePass
 const showFlags=flags(scene),showWeather=precipitation(scene),showSpray=splash(scene)
 return (f,options)=>{
  pass.visible=f.id==='pass'
  if(pass.visible){updatePass??=buildPass(pass,maps);updatePass(f)}
  showFlags(f,options);showWeather(f);showSpray(f)
 }
}
