// Luz del estadio. Los HDRI conservan la energía del cielo. El disco de mayor
// intensidad se separa antes de filtrar para no sumar otro sol a la luz directa.
import * as T from 'three'
const {fromHalfFloat:unpack,toHalfFloat:pack}=T.DataUtils
const {cos,sin,PI}=Math
export function meterSky(texture,day,rain=0){
 const {data,width,height}=texture.image
 const sky=new T.Color(0,0,0),sun=new T.Vector3()
 // Centro de energía de la región más luminosa. No perder el disco solar
 // al pasar de 2K a 1K ni inclinarlo para iluminar el césped bajo cubierta.
 let peak=0
 const luma=k=>unpack(data[k])*.2126+unpack(data[k+1])*.7152+unpack(data[k+2])*.0722
 for(let k=0;k<data.length/2;k+=4)peak=Math.max(peak,luma(k))
 const direct=new T.Color(0,0,0),moment=new T.Vector3()
 let total=0,solarWeight=0
 for(let y=0;y<height/2;y++){
  const polar=PI*(y+.5)/height,weight=sin(polar),up=cos(polar)
  for(let x=0;x<width;x++){
   const k=4*(y*width+x),r=unpack(data[k]),g=unpack(data[k+1]),b=unpack(data[k+2])
   const lum=.2126*r+.7152*g+.0722*b,w=weight/(1+lum*.23)
   sky.r+=r*w;sky.g+=g*w;sky.b+=b*w;total+=weight
   if(lum<=peak*.32)continue
   const a=PI*2*((x+.5)/width-.5),flux=weight*Math.pow(lum/peak,peak<100?24:3)
   moment.set(weight*cos(a),up,weight*sin(a))
   sun.addScaledVector(moment,flux);solarWeight+=flux
   direct.r+=flux*r/lum;direct.g+=flux*g/lum;direct.b+=flux*b/lum
  }
 }
 if(solarWeight>0){
  sun.normalize();direct.multiplyScalar(1/Math.max(direct.r,direct.g,direct.b))
 }else{
  sun.set(0,1,0);direct.setRGB(1,1,1)
 }
 sky.multiplyScalar(1/Math.max(total,1))
 const mean=Math.max(.04,sky.r*.2126+sky.g*.7152+sky.b*.0722)
 sky.multiplyScalar(.53/mean)
 // Reconstruir solo los texeles con luminancia extrema.
 const limit=day===0?.76:day===1?6:7.5,threshold=pack(limit)
 for(let k=0;k<data.length;k+=4){
  if(data[k]<threshold&&data[k+1]<threshold&&data[k+2]<threshold)continue
  const r=unpack(data[k]),g=unpack(data[k+1]),b=unpack(data[k+2])
  const max=Math.max(r,g,b)
  const factor=limit*(1+.57*Math.tanh((max/limit-1)/.57))/max
  data[k]=pack(r*factor);data[k+1]=pack(g*factor);data[k+2]=pack(b*factor)
 }
 // El estrato de nubes dispersa la luz directa. Redistribuir energía en
 // RGB lineal antes de calcular las armónicas y de filtrar los reflejos.
 // Conservar el azimut medido incluso si se pierde el disco en la bruma.
 if(rain>0){
  const haze=rain*(.48+.24*day),transmission=1-rain*(.13+.26*day)
  const color=[.852,.968,1.084]
  for(let y=0;y<height;y++){
   const polar=PI*(y+.5)/height
   const dome=mean*(.72+.62*Math.max(0,cos(polar)))
   for(let x=0;x<width;x++){
    const k=(y*width+x)*4
    const scattered=(.51*dome+.49*Math.min(luma(k),mean*2.5))*haze
    for(let c=0;c<3;c++)data[k+c]=pack(transmission*(unpack(data[k+c])*(1-haze)+color[c]*scattered))
   }
  }
  sky.lerp(new T.Color(.44,.51,.58),haze)
  direct.lerp(new T.Color(.84,.91,1),haze)
 }
 texture.needsUpdate=true
 return {sky,sun,mean,direct,harmonics:projectSky(texture,mean,day,rain),field:skyField(texture)}
}

// Irradiancia hemisférica visible bajo la cubierta. Se proyectan los rayos
// del panorama sobre la abertura del techo y se guarda solo una relación
// de energías para modular la luz indirecta ya integrada por las sondas.
// Dominio del campo x [-32,32], z [-6,42], cada 4 m por 3 m.
function skyField({image:{width,height,data}}){
 const rays=[],out=new Uint8Array(17*17*4),total=[0,0,0]
 const step=Math.max(1,Math.floor(width/128))
 for(let y=0;y<height/2;y+=step){
  const theta=PI*(y+.5*step)/height,t=sin(theta),up=cos(theta)
  if(up<=0)continue
  // Borde inferior del techo. Integrar el ancho angular de cada muestra
  // en el plano de la abertura, sobre todo cuando el cielo está bajo.
  const roof=1.15+32*.42+4.6-.9
  const offset=roof*t/up
  const spread=Math.min(3.6,.4+.5*PI*step/height*roof/(up*up))
  for(let x=0;x<width;x+=step){
   const a=2*PI*((x+.5*step)/width-.5)
   const k=4*(Math.min(height-1,y+(step>>1))*width+Math.min(width-1,x+(step>>1)))
   const r=unpack(data[k]),g=unpack(data[k+1]),b=unpack(data[k+2])
   const weight=t*up/(1+.23*(.2126*r+.7152*g+.0722*b))
   rays.push([cos(a)*offset,sin(a)*offset,r*weight,g*weight,b*weight,spread])
   total[0]+=r*weight;total[1]+=g*weight;total[2]+=b*weight
  }
 }
 const inv=total.map(v=>1/Math.max(.000001,v))
 for(let row=0;row<=16;row++)for(let col=0;col<=16;col++){
  const x=4*col-32,z=3*row-6,k=4*(row*17+col)
  let r=0,g=0,b=0
  for(const ray of rays){
   const dx=34.8-Math.abs(x+ray[0]),dz=54.3-Math.abs(z+ray[1]-52.5)
   const edge=Math.min(dx,dz)
   if(edge<=-ray[5])continue
   const weight=T.MathUtils.smoothstep(edge,-ray[5],ray[5])
   r+=ray[2]*weight;g+=ray[3]*weight;b+=ray[4]*weight
  }
  r*=inv[0];g*=inv[1];b*=inv[2]
  out[k]=Math.round(255*r);out[k+1]=Math.round(255*g);out[k+2]=Math.round(255*b)
  out[k+3]=Math.round(255*(r*.2126+g*.7152+b*.0722))
 }
 return out
}

// Radiancia difusa en nueve coeficientes RGB. El hemisferio inferior
// representa el rebote del pasto, sin duplicar el sol ni el HDR especular.
function projectSky({image:{width,height,data}},mean,day,rain){
 const sh=new T.SphericalHarmonics3(),basis=new Float32Array(9)
 const dir=new T.Vector3(),rgb=new T.Vector3()
 const step=Math.max(1,Math.floor(width/128)),factor=(2*PI*PI*step*step)/(width*height)
 for(let y=0;y<height;y+=step){
  const theta=PI*(y+step*.5)/height,t=sin(theta),h=cos(theta)
  const aperture=.36+.64*T.MathUtils.smoothstep(h,0,.54)
  for(let x=0;x<width;x+=step){
   const a=2*PI*((x+step*.5)/width-.5)
   dir.set(t*cos(a),h,t*sin(a))
   if(h>=0){
    const k=4*((y+(step>>1))*width+x+(step>>1))
    rgb.set(unpack(data[k]),unpack(data[k+1]),unpack(data[k+2]))
    const luminance=rgb.x*.2126+rgb.y*.7152+rgb.z*.0722
    rgb.multiplyScalar(aperture*.46/(mean*(1+.23*luminance)))
   }else{
    // El campo mojado devuelve menos luz difusa bajo botines y camisetas.
    // El brillo de la película sigue a cargo de las sondas especulares.
    const ground=(.73+.27*day)*(1.-.21*rain)
    rgb.set(.055,.103,.034).multiplyScalar(ground)
   }
   T.SphericalHarmonics3.getBasisAt(dir,basis)
   for(let i=0;i<9;i++)sh.coefficients[i].addScaledVector(rgb,t*factor*basis[i])
  }
 }
 return sh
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
  // Proyectar el reflejo especular sobre los límites de las gradas y el césped.
  // El cielo abierto y el lóbulo difuso conservan la dirección de la muestra.
  const box=`
   vec3 pitchRay(vec3 origin, vec3 ray, vec3 eye, float blur){
    vec3 bound=mix(vec3(-40.,-.015,-7.7),vec3(40.,19.,111.),step(vec3(0.),ray));
    vec3 span=(bound-origin)*(step(vec3(0.),ray)*2.-1.)/max(abs(ray),vec3(.0001));
    float t=min(span.x,min(span.y,span.z));
    vec3 hit=origin+max(t,0.)*ray;
    float strength=(1.-smoothstep(.25,.86,blur))*(1.-smoothstep(12.,18.,hit.y))*step(0.,t);
    vec3 delta=hit-eye;
    return normalize(mix(ray,delta*inversesqrt(max(.000001,dot(delta,delta))),strength));
   }
  `
  const physical=T.ShaderChunk.envmap_physical_pars_fragment
  const chunk=physical.replace(/(vec4 envMapColor = textureCubeUV\( envMap, ([^;]+) \);)/g,
   (_,sample,args)=>{
    const [ray,blur]=args.split(', ')
    const project=eye=>ray==='reflectVec'?'pitchRay('+world+',reflectVec,vec3('+eye+'),'+blur+')':ray
    return 'float zone=probeWeight*(1.-smoothstep(2.5,15.,length('+world+'.xz*vec2(.63,1.))));\n'+
     'vec4 envMapColor=textureCubeUV(envMap, '+project('0.,2.25,21.')+', '+blur+');\n'+
     'if(zone>.002)envMapColor=mix(envMapColor,textureCubeUV(goalLight, '+project('0.,1.38,1.8')+', '+blur+'),zone);'
   })
  sh.fragmentShader='uniform sampler2D goalLight;uniform float probeWeight;\n'+sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>',box+chunk)
 }
 return {capture,inject,weight}
}
