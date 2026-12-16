// Luz del estadio. Los HDRI conservan la energía del cielo. El disco de mayor
// intensidad se separa antes de filtrar para no sumar otro sol a la luz directa.
import * as T from 'three'
const {fromHalfFloat:unpack,toHalfFloat:pack}=T.DataUtils
const {cos,sin,PI}=Math
export function meterSky(texture,day){
 const {data,width,height}=texture.image
 const sky=new T.Color(0,0,0),sun=new T.Vector3()
 let total=0,peak=0,xPeak=0,yPeak=0
 for(let y=0;y<height*.5;y+=3){
  const weight=Math.sin(PI*y/height)
  for(let x=0;x<width;x+=3){
   const k=4*(y*width+x),r=unpack(data[k]),g=unpack(data[k+1]),b=unpack(data[k+2])
   const luminance=r*.2126+g*.7152+b*.0722
   if(luminance>peak){peak=luminance;xPeak=x;yPeak=y}
   const w=weight/(1+luminance*.23)
   sky.r+=r*w;sky.g+=g*w;sky.b+=b*w;total+=weight
  }
 }
 sky.multiplyScalar(1/Math.max(total,1))
 const mean=Math.max(.04,sky.r*.2126+sky.g*.7152+sky.b*.0722)
 sky.multiplyScalar(.53/mean)
 const azimuth=PI*2*(xPeak/width-.5),altitude=PI*(.5-yPeak/height)
 sun.set(cos(altitude)*cos(azimuth),sin(altitude),cos(altitude)*sin(azimuth)).normalize()
 // Reconstruir solo los texeles con luminancia extrema.
 const limit=day===0?.76:day===1?6:7.5,threshold=pack(limit)
 for(let k=0;k<data.length;k+=4){
  if(data[k]<threshold&&data[k+1]<threshold&&data[k+2]<threshold)continue
  const r=unpack(data[k]),g=unpack(data[k+1]),b=unpack(data[k+2])
  const max=Math.max(r,g,b)
  const factor=limit*(1+.57*Math.tanh((max/limit-1)/.57))/max
  data[k]=pack(r*factor);data[k+1]=pack(g*factor);data[k+2]=pack(b*factor)
 }
 texture.needsUpdate=true
 return {sky,sun,mean}
}

// Ambas sondas se hornean al cambiar el cielo. La interpolación en coordenadas
// de mundo permite que el balón conserve el reflejo al atravesar el área.
export function stadiumProbes(renderer,scene){
 const local={value:null},weight={value:0}
 let targets=[]
 function capture(exclude,size){
  const was=exclude.map(o=>o.visible),ccTarget=new T.WebGLCubeRenderTarget(size,{type:T.HalfFloatType})
  const camera=new T.CubeCamera(.26,460,ccTarget),pmrem=new T.PMREMGenerator(renderer)
  const before=renderer.shadowMap.autoUpdate,old=scene.environment,oldLocal=local.value,oldWeight=weight.value
  const next=[]
  try{
   exclude.forEach(o=>o.visible=false)
   renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
   local.value=null;weight.value=0
   for(const position of [[0,2.25,21],[0,1.38,1.8]]){
    camera.position.set(...position);camera.update(renderer,scene)
    next.push(pmrem.fromCubemap(ccTarget.texture))
   }
   scene.environment=next[0].texture;local.value=next[1].texture;weight.value=1
   for(const target of targets)target.dispose()
   targets=next
  }catch(error){
   next.forEach(t=>t.dispose())
   scene.environment=targets[0]?.texture||old;local.value=oldLocal;weight.value=oldWeight
   throw error
  }finally{
   ccTarget.dispose();pmrem.dispose()
   renderer.shadowMap.autoUpdate=before;renderer.shadowMap.needsUpdate=true
   exclude.forEach((o,i)=>o.visible=was[i])
  }
 }
 function inject(sh,world){
  sh.uniforms.goalLight=local;sh.uniforms.probeWeight=weight
  const physical=T.ShaderChunk.envmap_physical_pars_fragment
  const chunk=physical.replace(/(vec4 envMapColor = textureCubeUV\( envMap, ([^;]+) \);)/g,
   (_,sample,args)=>sample+'\n float zone=probeWeight*(1.-smoothstep(2.5,15.,length('+world+'.xz*vec2(.63,1.))));\n if(zone>.002)envMapColor=mix(envMapColor,textureCubeUV(goalLight, '+args+'),zone);')
  sh.fragmentShader='uniform sampler2D goalLight;uniform float probeWeight;\n'+sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>',chunk)
 }
 return {capture,inject,weight}
}
