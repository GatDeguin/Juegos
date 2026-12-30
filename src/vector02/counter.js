import * as T from 'three'
import {moduleOn} from './plates.js'

// Ventana luminosa solidaria a la corredera. Dos dígitos, blindaje
// y verificación del cargador comparten una llamada de dibujo.
export function counter(parent,height,type){
 const group=new T.Group()
 parent.add(group)
 // Cara posterior del instrumento a 0,45 mm del émbolo en máxima
 // extensión. Las cifras quedan por delante del cristal de 9,82 mm.
 const display=moduleOn(parent,['bezel','hawk','ram'][type],0,height-.08,5.945,100)
 group.position.set(0,height-.08,6.807)
 group.scale.set(1.28,1.22,1)
 const bank=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffffff}),32)
 bank.name='Vector / Indicador de servicio'
 bank.frustumCulled=false
 group.add(bank)
 // El vidrio mide 45,4 × 28,8 mm. Los segmentos ocupan hasta 10,205 mm
 // desde el émbolo. La cara exterior queda dentro del cerco de 10,4 mm.
 const lens=new T.Mesh(new T.PlaneGeometry(4.54,2.88),new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`
    varying vec2 film;
    varying vec3 eye;
    void main(){
      film=uv*2.-1.;
      vec4 mv=modelViewMatrix*vec4(position,1.);
      eye=normalize(-mv.xyz*mat3(modelViewMatrix));
      gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    varying vec2 film;
    varying vec3 eye;
    void main(){
      vec2 uv=film;
      float side=1.-clamp(eye.z,0.,1.);
      vec2 gap=(1.-abs(uv))*vec2(1.58,1.);
      float rim=1.-smoothstep(.006,.124,min(gap.x,gap.y));
      float line=uv.y+.42*uv.x+.26*eye.x+.53*eye.y+.069*dot(uv,uv)-.48;
      float pitch=clamp(fwidth(line),.013,.25);
      float strip=1.-smoothstep(.034,.055+.77*pitch,abs(line));
      float reflection=1.-smoothstep(.012,.019+.72*pitch,abs(line-.156));
      float edge=rim*(.36+.44*smoothstep(-1.,1.,uv.y-uv.x));
      float energy=edge+.34*strip+.097*reflection;
      vec3 sky=mix(vec3(.072,.166,.19),vec3(.61,.86,1.),smoothstep(-.12,.55,uv.y+eye.x));
      gl_FragColor=vec4(sky,.024+.048*side+min(.62,energy));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
 }))
 lens.name='Vector / Cristal protector'
 lens.position.set(0,height-.08,6.977)
 parent.add(lens)
 const pose=new T.Object3D(),col=new T.Color()
 const digits=[63,6,91,79,102,109,125,7,127,111]
 let n=0,last=-1
 function put(x,y,z,w,h,d,c){
   pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.updateMatrix()
   bank.setMatrixAt(n,pose.matrix);bank.setColorAt(n++,col.setHex(c))
 }
 const base=n
 return (remaining,hp,total,loading)=>{
  const color=display.material.userData.light.value
  if(loading)color.setRGB(1.35,.56,.1)
  else if(remaining<=3)color.setRGB(2,.18,.035)
  else color.setRGB(.67,1,1.2)
  const key=remaining+64*hp+1024*total+16384*Math.round(loading*10)
  if(key===last)return
  last=key;n=base
  const led=remaining<=3?0xff6334:0xb6faff
  for(let j=0;j<2;j++){
   const mask=digits[j?remaining%10:Math.floor(remaining/10)]
   const x=j?.69:-.69
   const c=k=>mask&(1<<k)?led:0x10212a
   for(let i=0;i<3;i++)put(x,.94-.72*i,.138,.764,.192,.041,c([0,6,3][i]))
   for(let i=0;i<4;i++)put(x+(i<2?.451:-.451),i===0||i===3?.574:-.146,.138,.209,.60,.041,c(i+1+(i>=2?1:0)))
  }
  const count=loading?10:total
  for(let i=0;i<count;i++){
    const light=loading?i<loading*10:i<hp
    put(((i+.5)/count-.5)*3.03,-.884,.14,2.68/count,.168,.035,light?(loading?0xffb937:hp<=1?0xff4421:0x16f4d6):0x263340)
  }
  bank.count=n;bank.instanceMatrix.needsUpdate=bank.instanceColor.needsUpdate=true
 }
}
