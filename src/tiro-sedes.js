import * as T from 'three'
import {grounds,teams} from './tiro-partido.js'
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const palette={
 sur:['#25609a','#e7f4ff','#163453','POPULAR SUR','DE PIE HASTA EL FINAL'],
 puerto:['#aa3b19','#ffc35a','#3b2422','LA DÁRSENA','LA BANDA DEL PUERTO'],
 sierra:['#125347','#daff98','#0d302a','ALTA CUMBRE','DE LA SIERRA AL MUNDO']
}
const roll=i=>.5+.5*Math.sin(87.921*i+Math.sin(i*.89)*318.1)
function supports(group){
 const batch=[]
 function girder(a,b,w,color,h=w){
  const dir=b.clone().sub(a)
  batch.push([new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(vec(0,1,0),dir.clone().normalize()),vec(w,dir.length(),h)),new T.Color(color)])
 }
 function flush(){
  const beam=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.52,metalness:.24}),batch.length)
  batch.forEach(([m,c],i)=>{beam.setMatrixAt(i,m);beam.setColorAt(i,c)})
  group.add(beam);delete group.userData.batch
 }
 group.userData.batch=batch;return {girder,flush}
}
function dock(group){
 const {girder,flush}=supports(group)
 const steel='#ad4525',white='#d3ad81'
 for(let j=0;j<19;j++){
  const x=j*16-144,z=-92-44*roll(j),h=17+roll(j+23)*18
  girder(vec(x,0,z),vec(x,h,z),15,roll(j*3)>.45?'#625857':'#47505a',13)
  for(let i=0;i<6;i++)girder(vec(x-6+i*2.4,h-4,z+6.6),vec(x-6+i*2.4,h-2,z+6.6),1.6,i===j%6?'#efbb71':'#2c3845',.18)
  if(j%4===1)girder(vec(x,0,z),vec(x,h+9,z),1.8,'#774331')
 }
 for(const x of [-68,-33,18,62]){
  const h=31+roll(x)*17,z=-61-roll(x)*32
  const start=group.userData.batch?.length||0
  for(const s of [-1,1]){
   girder(vec(x+s*7,0,z),vec(x+s*2,h,z),1.38,steel)
   girder(vec(x+s*2,h,z),vec(x+5,h+12,z),.6,white)
   girder(vec(x+5,h+12,z),vec(x+s*21,h+4*s,z),.14,'#25283a')
  }
  girder(vec(x-23,h-4.6,z),vec(x+23,h+4.6,z),1.18,steel)
  girder(vec(x-3,h-2,z),vec(x+4,h-2,z),4,white,5)
  for(let j=0;j<14;j++){
   const a=x-21+j*3,b=h+(a-x)*.2
   girder(vec(a,b,z),vec(a+1.5,b+2,z),.2,white)
   girder(vec(a+1.5,b+2,z),vec(a+3,b+.6,z),.2,white)
  }
  girder(vec(x-21,h-2.5,z),vec(x+21,h+5.9,z),.32,steel)
  girder(vec(x+16,h+3,z),vec(x+16,h-12,z),.13,'#282e38')
  const swivel=new T.Matrix4().makeTranslation(x,0,z).multiply(new T.Matrix4().makeRotationY((roll(x+7)-.5)*2.58)).multiply(new T.Matrix4().makeTranslation(-x,0,-z))
  for(const [matrix] of group.userData.batch.slice(start))matrix.premultiply(swivel)
 }
 // Pórtico de acero remachado sobre la cabecera.
 for(let x=-42;x<42;x+=4){
  girder(vec(x,16.2,-18),vec(x+4,16.2,-18),.51,steel)
  girder(vec(x,16.2,-18),vec(x+1.9,18.7,-18),.24,steel)
  girder(vec(x+1.9,18.7,-18),vec(x+4,16.2,-18),.24,steel)
 }
 flush()
}
function ridge(group){
 for(let k=0;k<2;k++){
  const geo=new T.PlaneGeometry(540,80,440,66),p=geo.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),t=.5+p.getY(i)/80
   const n=.58*Math.sin(x*.054+k*7)+.21*Math.sin(x*.114+8*k)+.056*Math.sin(x*.29)+.014*Math.sin(x*.74)
   const ridge=.72*Math.sin(x*.46+6*t)+.39*Math.cos(.92*x-8*t)+.18*roll(i)
   const y=t*(34+20*k+17*n+ridge)-.7
   p.setXYZ(i,x,y,-118-59*k+79*(1-t)+5*Math.sin(x*.071+t*3)+ridge*.58)
   const rock=new T.Color(k?'#667887':'#3c544d').lerp(new T.Color('#928678'),Math.max(0,t-.41)*roll(i))
   rock.lerp(new T.Color('#ebece8'),T.MathUtils.smoothstep(y+roll(i)*9,48+k*6,58+k*6))
   colors.push(...rock.toArray())
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  group.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:false,roughness:.99})))
 }
 // Ramas por nivel y claros entre copas. Una sola textura recortada para
 // las dos caras cruzadas de cada árbol, fuera del área de juego.
 const foliage=document.createElement('canvas');foliage.width=192;foliage.height=384
 const ctx=foliage.getContext('2d')
 ctx.fillStyle='#534333';ctx.fillRect(93,9,6,375)
 for(let j=0;j<166;j++){
  const side=j%2?1:-1,y=3+j*1.98,b=side*(4+(.11+.18*roll(j*.61))*y),h=11+roll(j)*21
  ctx.strokeStyle=['#214736','#355e45','#173b2f','#3c6046'][j%4];ctx.lineCap='round'
  ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(96,y);ctx.lineTo(96+b,y+h);ctx.stroke()
  for(let f=0;f<23;f++){
   const start=96+b*f/23,v=y+h*f/23
   ctx.lineWidth=2+roll(f)*3;ctx.beginPath();ctx.moveTo(start,v)
   ctx.lineTo(start+side*(4+roll(f+j)*8),v+17*roll(j*.37+f)-10);ctx.stroke()
  }
 }
 const needles=new T.CanvasTexture(foliage);needles.colorSpace=T.SRGBColorSpace
 const pines=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({map:needles,alphaTest:.41,side:T.DoubleSide,roughness:.93}),440)
 for(let i=0;i<220;i++){
  const h=4+6*roll(i),x=i*.8-88,z=-45-roll(i*3)*13
  for(let j=0;j<2;j++){
   pines.setMatrixAt(i*2+j,new T.Matrix4().makeRotationY(.4+j*Math.PI*.5).scale(vec(h*.55,h,1)).setPosition(x,9.6+3*Math.sin(x*.167)+h*.5,z))
   pines.setColorAt(i*2+j,new T.Color('#e7f6eb').multiplyScalar(.58+roll(i*4)))
  }
 }
 group.add(pines)
 const {girder,flush}=supports(group)
 for(let i=-39;i<40;i+=3){
  girder(vec(i,15,-18),vec(i+3,17,-18),.16,'#879184')
  girder(vec(i+3,17,-18),vec(i+3,15,-18),.17,'#989e91')
  girder(vec(i,17,-18),vec(i+3,17,-18),.21,'#d6d6c8')
 }
 flush()
}
// Haces apilados en profundidad. Cada lámina se corta contra el estadio y los
// jugadores en el búfer Z. En baja quedan sólo las luminarias y la niebla.
function shafts(scene,surface){
 const count=14,lights=[[-26,-1.6],[-13,-1.6],[12,-1.6],[27,-1.6],[-34,14],[34,14],[-34,32],[34,32]]
 const mat=new T.ShaderMaterial({
  uniforms:{sun:surface.sun,rain:surface.rain},side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 vUv;varying float path;
  void main(){
   vUv=uv;
   vec4 w=instanceMatrix*vec4(position,1.);
   path=clamp(length(cameraPosition-w.xyz)/max(.4,abs(cameraPosition.y-w.y)),1.,5.);
   gl_Position=projectionMatrix*viewMatrix*w;
  }`,
  fragmentShader:`uniform float sun,rain;varying vec2 vUv;varying float path;
  void main(){
   float falloff=1.-smoothstep(.01,.48,length(vUv-.5));
   float energy=(.0018+.0037*rain)*(1.-.91*sun);
   gl_FragColor=vec4(vec3(.65,.82,1.),falloff*falloff*energy*path);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 })
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,lights.length*count)
 const o=new T.Object3D();o.rotation.x=-Math.PI/2
 lights.forEach(([x,z],i)=>{
  for(let j=0;j<count;j++){
   const t=(j+.5)/count
   o.position.set(x*(1-.38*t),18.34-t*13,z+(16-z)*t*.5)
   o.scale.set(2.7+12*t,2+10*t,1);o.updateMatrix();mesh.setMatrixAt(i*count+j,o.matrix)
  }
 })
 mesh.userData.noAO=true;scene.add(mesh);return mesh
}
function signs(scene){
 const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=128
 const tx=new T.CanvasTexture(canvas);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4
 const material=new T.MeshBasicMaterial({map:tx})
 const screen=new T.InstancedMesh(new T.BoxGeometry(22,.76,.095),material,16)
 let i=0
 for(const side of [-1,1])for(const s of [-33,-11,11,33]){
  screen.setMatrixAt(i++,new T.Matrix4().makeRotationY(side===1?Math.PI:0).setPosition(s,6.85,side===1?120.4:-15.4))
  screen.setMatrixAt(i++,new T.Matrix4().makeRotationY(-side*Math.PI/2).setPosition(side*48.4,6.85,45+s))
 }
 scene.add(screen)
 let last=''
 return (id,p,points,goals,idx,count)=>{
  const key=[id,p.team].join('|')
  if(key===last)return
  last=key
  const [color,ink,bg,title,motto]=palette[id]
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=bg;ctx.fillRect(0,0,2048,128)
  ctx.textAlign='center';ctx.textBaseline='middle'
  const text=(label,x,width)=>ctx.fillText(label.toUpperCase(),x,59,width)
  ctx.font='800 76px "Barlow Condensed"';ctx.fillStyle=ink
  text(title,348,602)
  ctx.fillStyle=color;ctx.fillRect(706,0,700,128);ctx.fillStyle='white'
  text(motto,1056,615)
  ctx.fillStyle=ink;text(teams[p.team].name,1720,520)
  ctx.fillStyle='rgba(0,0,0,.2)';for(let y=0;y<128;y+=4)ctx.fillRect(0,y,2048,1.5)
  tx.needsUpdate=true
 }
}
function hinchada(scene,flagU,crowd,rain){
 const geo=new T.PlaneGeometry(2.38,1.42,38,14)
 geo.translate(1.19,.71,0)
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.78})
 const uniforms={tone:{value:new T.Color()},edge:{value:new T.Color()},ink:{value:new T.Color()},flow:flagU.air,phase:flagU.uT,response:crowd.uE,water:rain}
 // Rotación del asta desde la mano, común a las dos mallas. La punta
 // libre tarda en seguir el cambio de dirección y el agua da peso al paño.
 const pole=`
   float id=float(gl_InstanceID);
   float group=instanceMatrix[3].x*.31+instanceMatrix[3].z*.19;
   float swing=sin(phase*(1.41+.25*cos(31.*id))+group+1.43*id);
   float cheer=smoothstep(.08,.94,response+.14*sin(group));
   float angle=.21*sin(97.*id)+(.13+.32*cheer)*swing;
   mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
   vec3 transformed=position;
   transformed.xy=turn*(position.xy+vec2(0.,1.76))-vec2(0.,1.76);
   transformed.y+=cheer*(.46+.29*cos(phase*4.+group));
 `
 const vertex='uniform vec2 flow;uniform float phase,response,water;\n'
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  sh.vertexShader=vertex+'varying vec2 flagUv;varying float foldLight,motif;\n'+sh.vertexShader.replace('#include <begin_vertex>',pole+`
   flagUv=uv;
   motif=mod(id*3.+floor(id/6.),5.);
   float windSpeed=min(1.,length(flow)*.19);
   float t=phase*(3.3+2.*windSpeed+.23*cos(id))-.83*id;
   float ripple=sin(3.4*position.x+.69*position.y-t+.7*swing);
   float fold=sin(position.x*7.8-t*1.34+1.46*ripple+position.y*.88);
   float pleat=sin(position.x*15.1-t*1.92+position.y*2.17+1.9*fold+id);
   float pull=sin(angle-uv.x*(.74+.53*cheer));
   transformed.z+=uv.x*(.078*dot(flow,instanceMatrix[2].xz)+.116*fold+.33*ripple+.42*pull+.044*pleat);
   float sag=.49+.23*water-.31*windSpeed-.19*cheer;
   vec2 drape=vec2(-.15*fold*fold-.116*ripple*ripple-.18*pull*pull,
     .071*fold+.098*ripple-.045*pleat-uv.x*sag+.12*pull*(1.-uv.y));
   transformed.xy+=turn*drape*uv.x;
   foldLight=.87+.15*fold+.081*pleat-.09*water;
  `)
  sh.fragmentShader='uniform vec3 tone,edge,ink;uniform float water;varying vec2 flagUv;varying float foldLight,motif;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
   vec2 cloth=flagUv-.5;
   float band=abs(cloth.y),aa=min(.092,.5*fwidth(cloth.y)+.004);
   vec3 dye=mix(tone,edge,1.-smoothstep(.16-aa,.16+aa,band));
   if(motif>3.5){
    float diag=abs(cloth.y-.86*cloth.x);
    dye=mix(ink,tone,smoothstep(.2-aa,.2+aa,diag));
    dye=mix(dye,edge,1.-smoothstep(.138-aa,.138+aa,diag));
   }else if(motif>2.5){
    float stripe=cos(flagUv.x*21.991);
    dye=mix(mix(tone,ink,.72),edge,smoothstep(-aa*14.,aa*14.,stripe));
   }else if(motif>1.5){
    dye=mix(ink,tone,smoothstep(.16-aa,.16+aa,band));
    float diamond=1.68*abs(cloth.x)+band;
    dye=mix(dye,edge,1.-smoothstep(.29-aa,.29+aa,diamond));
   }
   float hem=min(.5-abs(cloth.x),.5-band);
   diffuseColor.rgb*=dye*foldLight*(.65+.35*smoothstep(.002,.019,hem));
  `).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
   roughnessFactor-=.18*water;`)
   .replace('#include <opaque_fragment>',`
    float backlit=max(0.,-dot(normal,directionalLights[0].direction));
    outgoingLight+=diffuseColor.rgb*(.12+.58*backlit)*(1.-.39*water);
    #include <opaque_fragment>`)
 }
 const flags=new T.InstancedMesh(geo,mat,46)
 const rod=new T.MeshStandardMaterial({color:0xb6b5ad,metalness:.5,roughness:.46})
 rod.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,uniforms)
  sh.vertexShader=vertex+sh.vertexShader.replace('#include <begin_vertex>',pole)
 }
 const stick=new T.InstancedMesh(new T.CylinderGeometry(.016,.021,3.65,5).translate(0,-.39,0),rod,46)
 stick.userData.noAO=flags.userData.noAO=true
 for(let i=0;i<46;i++){
  const lateral=i>=24,s=i%2?1:-1,depth=2+roll(i*8)*19,y=BASEHEIGHT+depth*.525
  const x=lateral?s*(41+depth):-39+Math.floor(i/2)*6.7+roll(i)*3,z=lateral?Math.floor((i-24)/2)*8.5+1:s===1?-8-depth:113+depth
  const turn=(lateral?-s*Math.PI/2:s===1?0:Math.PI)+.5*roll(i)-.22
  const width=.67+.77*roll(i+29),height=.76+.53*roll(i+83)
  const placement=new T.Matrix4().makeRotationY(turn).scale(vec(width,height,1)).setPosition(x,y,z)
  flags.setMatrixAt(i,placement);stick.setMatrixAt(i,placement)
 }
 scene.add(flags,stick)
 return team=>{uniforms.tone.value.set(team.base);uniforms.edge.value.set(team.stripe||team.ink);uniforms.ink.value.set(team.ink)}
}
const BASEHEIGHT=3.15
export function venues(scene,surface,flags,crowd,roof,truss){
 const harbour=new T.Group(),mountain=new T.Group()
 dock(harbour);ridge(mountain);scene.add(harbour,mountain)
 const volume=shafts(scene,surface),score=signs(scene),support=hinchada(scene,flags,crowd,surface.rain)
 return {
  style(id){
   harbour.visible=id==='puerto';mountain.visible=id==='sierra'
   roof.color.setHex({sur:0x788494,puerto:0x865a47,sierra:0x436759}[id])
   truss.color.setHex({sur:0x96a3b5,puerto:0xbc6435,sierra:0xc5c5ac}[id])
  },
  update(id,profile,pts,goals,index,count,quality){
   score(id,profile,pts,goals,index,count);support(teams[profile.team])
   // Alta integra los haces en profundidad a partir del búfer de normales.
   volume.visible=quality==='media'&&surface.sun.value<.9
  }
 }
}
