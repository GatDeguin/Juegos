import * as T from 'three'
import {acceleration} from './bvh.js'
import {trace,combine,diffuse} from './raylight.js'
import {explorer} from './explorer.js'

// Store the actual perturbed PBR normal and finish class alongside the
// camera image. Particles, sky and paint have no specular ray of their own.
const prepared=new WeakSet()
function writeSurface(m){
 if(prepared.has(m))return
 prepared.add(m)
 const key=m.customProgramCacheKey(),compile=m.onBeforeCompile
 const kind=m.userData.visor?5:key==='panel'?4:key==='photovoltaic'?3:
  key==='metal'&&m.metalness>=.4?2:key==='station'&&m.metalness>.16&&m.roughness<.8?1:0
 m.customProgramCacheKey=()=>key+'-surface'+kind
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer)
  shader.fragmentShader='layout(location=1) out highp vec4 rtSurface;\n'+shader.fragmentShader
   .replace(/void\s+main\s*\(\s*\)\s*\{/,a=>a+'\nrtSurface=vec4(0.);\n')
  // Brushing belongs to the rough substrate. The continuous coat has
  // much less slope variance, but preserves the large photovoltaic folds.
  const n=kind===4?'normalize(mix(nonPerturbedNormal,normal,.055))':
   kind===2?'normalize(mix(nonPerturbedNormal,normal,.12))':'normal'
  if(kind)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
   'rtSurface=vec4('+n+','+kind+'.+clamp(roughnessFactor,.02,.96));\n#include <opaque_fragment>')
 }
 m.needsUpdate=true
}
const zero=new T.Vector2()
function vectorList(){return Array.from({length:38},()=>new T.Vector4())}
function limbs(cam,a,b){
 const p=new T.Vector3(),q=p.clone()
 let count=0
 function segment(x,y,radius,finish=0){
  a[count].set(x.x,x.y,x.z,radius);b[count].set(y.x,y.y,y.z,finish);count++
 }
 return bay=>{
  count=0
  for(const arm of cam.children){
   if(!arm.visible||!arm.userData.joints)continue
   const {shoulder,elbow,wrist,index,middle,pinky,thumb,tool}=arm.userData.joints
   segment(p.copy(shoulder).applyMatrix4(cam.matrixWorld),q.copy(elbow).applyMatrix4(cam.matrixWorld),.092)
   segment(q,p.setFromMatrixPosition(arm.matrixWorld),.069)
   segment(p,q.set(0,6,0).applyMatrix4(wrist.matrixWorld),.047)
   segment(q,p.setFromMatrixPosition(index.matrixWorld),.017)
   segment(q,p.setFromMatrixPosition(middle.matrixWorld),.016)
   segment(q,p.setFromMatrixPosition(pinky.matrixWorld),.015)
   segment(q,p.setFromMatrixPosition(thumb.matrixWorld),.014)
   if(tool.body.visible)segment(p.setFromMatrixPosition(tool.body.matrixWorld),q.setFromMatrixPosition(tool.tip.matrixWorld),.016,4)
  }
  if(bay){
   for(const [i,k] of bay.knobs.entries()){
    if(bay.links.length)segment(p.set(0,0,.054).applyMatrix4(k.matrixWorld),q.set(0,0,.082).applyMatrix4(k.matrixWorld),.042,i+1)
    else if(bay.knobs.length===2)segment(p.set(0,0,.032).applyMatrix4(k.matrixWorld),q.set(0,0,.05).applyMatrix4(k.matrixWorld),.056,1)
    else segment(p.set(-.04,0,.019).applyMatrix4(k.matrixWorld),q.set(.04,0,.019).applyMatrix4(k.matrixWorld),.037,1)
   }
   for(const [i,{line}] of bay.links.entries())for(let j=1;j<line.length;j++){
    segment(p.copy(line[j-1]).applyMatrix4(bay.g.matrixWorld),q.copy(line[j]).applyMatrix4(bay.g.matrixWorld),.015,i+1)
   }
  }
  return count
 }
}

const uniforms=params=>Object.fromEntries(Object.entries(params).map(([k,value])=>[k,{value}]))
const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
function material(fragmentShader,u){
 return new T.ShaderMaterial({fragmentShader,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`})
}
export function raytracing(renderer,scene,cam,sky,iss,bays,lights,compact){
 const available=renderer.extensions.has('EXT_color_buffer_float')
 const probe=new T.WebGLRenderTarget(1024,512,{type:T.HalfFloatType,depthBuffer:false,
  generateMipmaps:true,wrapS:T.RepeatWrapping,minFilter:T.LinearMipmapLinearFilter})
 const incoming=target(),temp=target(),combined=target()
 const primary=uniforms({surfaces:null,distances:null,lens:null,clip:null,eyeWorld:cam.matrixWorld})
 const u={...primary,...uniforms({sky:probe.texture,heading:new T.Vector2(),sunDir:new T.Vector3(),sunColor:new T.Color(),
  ambient:new T.Color(),source:new T.Vector3(),arcPos:new T.Vector3(),arcPower:0,hasSuit:false,nearBay:false,
  suitWorld:new T.Matrix4(),worldSuit:new T.Matrix4(),segA:vectorList(),segB:vectorList(),segments:0,structure:zero,
  visorSamples:1,closeFocus:0})}
 const shade=material(combine,{...primary,...uniforms({incoming:incoming.texture,frame:null,rayStep:new T.Vector2()})})
 const smooth=material(diffuse,{...primary,...uniforms({radiance:null,axis:new T.Vector2()})})
 const animate=limbs(cam,u.segA.value,u.segB.value)
 let cast,bvh,active=false,maxRays=0,load=1,last=-Infinity,prevLight=-1,prevColor=-1
 function init(){
  scene.traverse(o=>{if(o.material)writeSurface(o.material)})
  cast=material(trace,u)
 }
 function assign(tree){
  bvh=tree
  Object.assign(u,uniforms({facets:bvh.faces,bvh:bvh.bounds,layers:bvh.albedo,station:bvh.ranges[0],astronaut:bvh.ranges.at(-1)}))
 }
 function build(background=false){
  if(bvh||!active)return
  const geometry=[[iss],...bays.map(b=>b.structure),[explorer()]]
  if(background)return acceleration(geometry,null,true).then(assign)
  assign(acceleration(geometry))
 }
 function configure(mode,quality){
  active=available&&(mode==='on'||(mode!=='off'&&(!compact||quality==='high')&&quality!=='eco'))
  maxRays=quality==='high'?1170000:quality==='eco'||compact?196000:524288
  if(active&&!cast)init()
  return active
 }
 function register(model){if(cast)model.traverse(o=>{if(o.material)writeSurface(o.material)})}
 function update(env,attitude,idx,free,portrait,loadStep){
  if(!active)return
  if(!bvh)build()
  load=[1,.63,.45,.29][loadStep]
  const site=free?null:bays[idx]
  u.station.value=iss.visible?bvh.ranges[0]:zero
  u.structure.value=free?zero:bvh.ranges[1+idx]
  u.hasSuit.value=!free||!!portrait
  if(portrait){
   u.suitWorld.value.copy(portrait.matrixWorld)
   u.worldSuit.value.copy(portrait.matrixWorld).invert()
  }
  if(site){
   u.suitWorld.value.copy(cam.matrixWorld);u.worldSuit.value.copy(cam.matrixWorldInverse)
   u.source.value.setFromMatrixPosition(site.light.matrixWorld)
   u.nearBay.value=u.source.value.distanceToSquared(cam.position)<10
   u.arcPower.value=0
   if(idx===3){
    const arc=site.g.children.find(o=>o.isPointLight&&o!==site.light)
    u.arcPower.value=arc.intensity*.23
    u.arcPos.value.setFromMatrixPosition(arc.matrixWorld)
   }
   u.segments.value=animate(site)
  }else{
   u.nearBay.value=false;u.segments.value=0
  }
  u.heading.value.set(Math.cos(attitude),Math.sin(attitude))
  u.sunDir.value.copy(lights.sun.position).sub(lights.sun.target.position).normalize()
  u.sunColor.value.copy(lights.sun.color).multiplyScalar(lights.sun.intensity)
  u.ambient.value.setRGB(.165+.21*env.day,.208+.19*env.day+.11*env.aurora,.317+.18*env.day)
 }
 function apply(image,draw,lens,clip){
  const weather=sky.radiance.uniforms,t=weather.time.value
  const light=weather.day.value+2*weather.dawn.value+4*weather.totality.value,aurora=weather.aurora.value
  if(t-last>.24||Math.abs(prevLight-light)>.025||Math.abs(prevColor-aurora)>.025){
   draw(sky.radiance,probe)
   last=t;prevLight=light;prevColor=aurora
  }
  const {width,height}=image
  const focus=weather.totality.value>0
  u.visorSamples.value=!focus||compact||load<.5?1:load<.85?2:4
  const scale=Math.min(focus?1:.75,Math.sqrt(maxRays*load*(focus?4:1)/(width*height)))
  incoming.setSize(Math.ceil(width*scale),Math.ceil(height*scale))
  u.closeFocus.value=focus&&maxRays<1000000?incoming.height/(3850*lens.y):0
  temp.setSize(incoming.width,incoming.height)
  combined.setSize(width,height)
  primary.surfaces.value=image.textures[1];primary.distances.value=image.depthTexture
  primary.lens.value=lens;primary.clip.value=clip
  shade.uniforms.frame.value=image.texture
  shade.uniforms.rayStep.value.set(1/incoming.width,1/incoming.height)
  draw(cast,incoming)
  smooth.uniforms.radiance.value=incoming.texture
  smooth.uniforms.axis.value.set(1/incoming.width,0)
  draw(smooth,temp)
  smooth.uniforms.radiance.value=temp.texture
  smooth.uniforms.axis.value.set(0,1/incoming.height)
  draw(smooth,incoming)
  draw(shade,combined)
  return combined.texture
 }
 return {configure,register,update,apply,available,build,get passes(){return [cast,sky.radiance,smooth,shade]},
  get active(){return active},get stats(){return bvh?.stats}}
}
