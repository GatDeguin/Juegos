import * as T from 'three'
import {ringWorld} from './vision/ring.mjs'
import {sweatOrigin,dropletDrag,sprayFit} from './vision/impact-spray.mjs'

// Analytic flight in metres and seconds, sampled from the bout clock.
// Instanced ellipses retain velocity-aligned shutter blur in live play.
const vertex=`
attribute vec4 spawn,launch,traits;
uniform float age,shutter,screenHeight,focusDistance;
varying vec2 local,axis;
varying vec4 optical;
void main(){
  float t=max(0.,age-traits.x);
  float drag=traits.y;
  float k=drag*t;
  float decay=exp(-k);
  // Evitar la cancelación de dos números cercanos al iniciarse el vuelo.
  float travel=k<.02?t*(1.-.5*k+k*k/6.):(1.-decay)/drag;
  float drop=k<.02?t*t*(.5-k/6.+k*k/24.):(t-travel)/drag;
  vec3 gravity=vec3(0.,-9.81,0.);
  vec3 p=spawn.xyz+launch.xyz*travel+gravity*drop;
  vec3 v=launch.xyz*decay+gravity*travel;
  vec4 camera=modelViewMatrix*vec4(p,1.);
  vec3 motion=mat3(modelViewMatrix)*v;
  vec2 speed=motion.xy+camera.xy*(motion.z/max(.04,-camera.z));
  vec2 along=normalize(speed+vec2(.0002,.0001));
  float fog=max(0.,traits.w);
  float radius=spawn.w*(1.+fog*6.*t);
  float px=2.*max(.04,-camera.z)/(screenHeight*projectionMatrix[1][1]);
  float size=radius/px;
  float blur=min(1.8,abs(-camera.z-focusDistance)*3.2);
  float width=sqrt(size*size+.446+blur*blur)*px;
  // Stretched ligaments round off after leaving the compressed seam.
  float neck=.13*radius*min(length(v),6.)*exp(-42.*t);
  float streak=(neck+min(2.7*radius,shutter*length(speed)))*(1.-fog);
  axis=vec2(along.y,-along.x);
  camera.xy+=position.x*axis*width+position.y*along*(width+streak);
  local=position.xy;
  float fade=smoothstep(0.,.004,t)*(1.-smoothstep(.41,1.,t/launch.w));
  float coverage=clamp(1.43*radius/(width+.17*streak),0.,1.);
  optical=vec4(coverage*fade,sin(7.*traits.z+32.*t),traits.w,size);
  gl_Position=projectionMatrix*camera;
}`
const fragment=`
varying vec2 local,axis;
varying vec4 optical;
uniform vec4 waterRect;
uniform sampler2D behind;
uniform vec3 keyHalf,rimHalf;
void main(){
  float r=dot(local,local);
  if(r>=1.||optical.x<.002)discard;
  vec2 radial=mat2(axis,vec2(-axis.y,axis.x))*local;
  vec3 n=vec3(radial,sqrt(max(0.,1.-r)));
  float edge=1.-smoothstep(.59,1.,r);
  vec3 c;
  float alpha;
  if(optical.z>.5){
    c=vec3(.71,.746,.813);
    alpha=.078*exp(-4.7*r);
  }else{
    // The water/air boundary has very little normal reflection. Light
    // from the two arena banks appears on different edges of each bead.
    float F=.02037+.97963*pow(1.-n.z,5.);
    float key=pow(clamp(dot(n,keyHalf),0.,1.),23.);
    float rim=pow(clamp(dot(n,rimHalf),0.,1.),32.);
    // A second, softer caustic sits opposite the key. Sub-pixel
    // droplets return a broad highlight instead of blinking in and out.
    float caustic=pow(clamp(dot(n,vec3(-keyHalf.xy,keyHalf.z)),0.,1.),14.);
    float unresolved=1.-smoothstep(.53,1.62,optical.w);
    float glow=.85+.15*optical.y;
    vec3 spec=glow*(vec3(1.15,.94,.76)*key+vec3(.71,.89,1.23)*rim);
    vec3 clear=vec3(.18,.21,.234)+F*vec3(.62,.74,.84);
    float glass=0.;
    if(waterRect.z>0.&&optical.z>=0.&&optical.w>.54){
      // Refract at the near and far sides of a unit sphere. Approximate
      // the last short path to the glove or skin in screen space.
      vec3 inside=refract(vec3(0.,0.,-1.),n,1./1.333);
      vec3 leave=n-2.*dot(n,inside)*inside;
      vec3 outRay=refract(inside,-leave,1.333);
      // El segundo rayo empieza en la cara de salida. Integrar la
      // huella del píxel en el borde evita saltos de varios texeles
      // al girar la gota, con una sola lectura del recorte.
      vec2 shift=leave.xy-radial+outRay.xy*((3.7+leave.z)/max(${sprayFit.cap},-outRay.z));
      shift/=1.+${sprayFit.edge}*r*r*r/(optical.w*optical.w);
      vec2 uv=(gl_FragCoord.xy-waterRect.xy+shift*optical.w)/waterRect.zw;
      vec2 border=min(uv,1.-uv);
      glass=smoothstep(.0,.062,min(border.x,border.y))*smoothstep(.54,1.27,optical.w);
      vec3 image=sRGBTransferEOTF(texture2D(behind,uv)).rgb;
      float transmitted=(1.-F)*(1.-F);
      clear=mix(clear,mix(vec3(.48,.55,.68),image,transmitted),glass);
    }
    c=clear+1.68*spec+vec3(.57,.64,.74)*(.71*caustic+unresolved*.45);
    alpha=(.224+.47*glass+1.18*F+.83*key+.64*rim+.52*caustic+.19*unresolved)*edge;
    if(optical.z<0.){
      c=vec3(.153,.009,.005)+.18*spec;
      alpha=.79*edge;
    }
  }
  gl_FragColor=vec4(c,min(1.,alpha)*optical.x);
  #include <colorspace_fragment>
}`

// Capture the opaque contact patch once per high-quality replay frame,
// never in live action. No readback, full-screen pass or second render.
function water(mesh,scene,uniforms){
  const crop=uniforms.waterRect.value,origin=new T.Vector2(),screen=new T.Vector2()
  const focus=new T.Vector3(),projected=new T.Vector3(),back=new T.Vector3(0,0,1)
  const light=scene.children.filter(l=>l.isDirectionalLight).slice(0,2)
  let texture,enabled
  mesh.onBeforeRender=(renderer,stage,camera)=>{
    renderer.getDrawingBufferSize(screen)
    uniforms.screenHeight.value=Math.max(1,screen.y)
    uniforms.focusDistance.value=-projected.copy(focus).applyMatrix4(camera.matrixWorldInverse).z
    for(let i=0;i<light.length;i++){
      const half=i?uniforms.rimHalf.value:uniforms.keyHalf.value
      half.copy(light[i].position).sub(light[i].target.position)
        .transformDirection(camera.matrixWorldInverse).add(back).normalize()
    }
    crop.z=0
    if(!enabled||renderer.getRenderTarget()||screen.x<160||screen.y<120)return
    const width=Math.min(640,screen.x),height=Math.min(480,screen.y)
    if(!texture||texture.image.width!==width||texture.image.height!==height){
      texture?.dispose()
      texture=new T.FramebufferTexture(width,height)
      texture.magFilter=texture.minFilter=T.LinearFilter
      uniforms.behind.value=texture
    }
    projected.copy(focus).project(camera)
    origin.set(Math.max(0,Math.min(screen.x-width,Math.round(.5*(screen.x*(1+projected.x)-width)))),
      Math.max(0,Math.min(screen.y-height,Math.round(.5*(screen.y*(1+projected.y)-height)))))
    renderer.copyFramebufferToTexture(texture,origin)
    crop.set(origin.x,origin.y,width,height)
  }
  return (hit,refract)=>{
    enabled=refract
    if(hit){
      focus.set(...ringWorld(hit.point))
      if(hit.high){
        focus.x-=.74*hit.offset[0]
        focus.y+=.047-.93*hit.offset[1]
      }
    }
    if(!enabled&&texture){
      texture.dispose()
      texture=uniforms.behind.value=null
      crop.z=0
    }
  }
}

export function impactSpray(scene){
  const capacity=240
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
  g.setIndex([0,1,2,2,1,3])
  const attr=name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    g.setAttribute(name,a.setUsage(T.DynamicDrawUsage))
    return a
  }
  const spawn=attr('spawn'),launch=attr('launch'),traits=attr('traits')
  const clock={value:0},shutter={value:.00122}
  const uniforms={age:clock,shutter,screenHeight:{value:720},focusDistance:{value:1},
    keyHalf:{value:new T.Vector3(-.35,.44,.826)},rimHalf:{value:new T.Vector3(.63,.66,.396)},
    waterRect:{value:new T.Vector4()},behind:{value:null}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false})
  const mesh=new T.Mesh(g,material)
  mesh.name='Pulso · Rocío'
  mesh.frustumCulled=false
  mesh.renderOrder=4
  const optics=water(mesh,scene,uniforms)
  g.instanceCount=0
  scene.add(mesh)
  let last=null,profile=-1
  function emit(hit,quality){
    const origin=ringWorld(hit.point)
    const [ox,oy,oz]=hit.offset
    const face=!!hit.high,side=hit.side||Math.sign(ox)||1
    const incoming=new T.Vector3(...hit.direction)
    incoming.z*=-1
    incoming.normalize()
    // Measured skin normal, or the outward slope of the authored contact.
    // The simulation's forward axis is -Z in the rendered ring.
    const n=hit.normal?new T.Vector3(hit.normal[0],hit.normal[1],-hit.normal[2]):
      new T.Vector3(ox,oy*(face?.51:.16),-oz)
    if(n.lengthSq()<1e-8)n.copy(incoming).negate()
    n.normalize()
    const across=new T.Vector3(n.z,0,-n.x)
    if(across.lengthSq()<1e-8)across.set(1,0,0)
    across.normalize()
    const up=new T.Vector3().crossVectors(n,across)
    const shear=incoming.clone().addScaledVector(n,-n.dot(incoming))
    const oblique=hit.contact==='glance'
    const normal=Math.min(9,hit.normalSpeed??hit.force*4.4)
    const slide=Math.min(7,hit.tangentSpeed??shear.length()*normal)
    const square=hit.square??1
    const drive=Math.min(1.59,.44*hit.force+.32*(hit.impulse??hit.force*14)/14+.24*normal/4.9)
    const speed=(.29+1.16*Math.sqrt(drive))*(.45+.55*square)
    const wet=(face?1:.55)*(oblique?.31:1)
    const load=Math.min(1,.61*drive+.19*(hit.cinema||0)+.045)
    const count=Math.round([42,136,capacity][quality]*wet*load)
    let seed=34721+hit.frame*1129+side
    const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
    const axis=new T.Vector3(),v=new T.Vector3(),p=new T.Vector3()
    for(let i=0;i<count;i++){
      // Interleave the squeezed film, its fine fringe and delayed sweat
      // right from the first particles. The strongest blows used to
      // exhaust the pool before the contact jets could be submitted.
      const jet=i%7<3,brow=face&&!oblique&&i%7>=5
      const mist=i%11===6&&quality>0
      const tinted=!brow&&!mist&&hit.blood>0&&((i*31)%97)<32*hit.blood
      const size=rand(),radius=mist?.009+.013*size:.00049+.00193*size*Math.sqrt(size)
      let release
      if(brow){
        // The head initially accelerates away from the droplets on
        // the brow. Seed their positions on an ellipsoid, not in air.
        const wing=i%3? -side:side
        const theta=.31+1.09*rand(),h=.13+.58*rand()
        const flank=Math.sqrt(1-h*h)
        axis.set(wing*flank*Math.sin(theta),h,flank*Math.cos(theta))
        sweatOrigin(p,origin,hit,n,axis,0,true)
        v.copy(axis).multiplyScalar((.74+rand()*1.97)*speed)
        v.addScaledVector(incoming,-.34*normal*rand())
        v.y+=.21+.45*rand()
        release=.007+.016*rand()
      }else{
        // Flow follows the tangent of the pressure ring. A hook drags it
        // across the cheek and a glancing pass produces little mist.
        const wing=(i%5<3?-1:1)*side
        const theta=jet?((i%3===0?-.72:.78)+.87*(rand()-.5)):(rand()-.51)*2.8
        axis.copy(across).multiplyScalar(wing*Math.cos(theta)).addScaledVector(up,Math.sin(theta))
        const d=(face?.078:.098)+(jet?.021:.036)*rand()
        sweatOrigin(p,origin,hit,n,axis,d,false)
        const phase=rand()
        const launchSpeed=(jet?1.49+2.51*rand():.56+1.91*rand())*speed
        v.copy(axis).multiplyScalar(launchSpeed)
        v.addScaledVector(n,(.14+.41*rand())*launchSpeed)
        v.addScaledVector(shear,(.2+.64*rand())*slide)
        // El cuero sigue avanzando durante el contacto. La película
        // presurizada escapa por el borde del guante. Al rozar no se
        // comprime y conserva la velocidad de arrastre de la mejilla.
        if(!oblique){
          const energy=v.lengthSq()+.835*normal*normal
          v.addScaledVector(n,-1.2*Math.max(0,v.dot(n))).setLength(Math.sqrt(energy))
        }
        const delay=.16*phase+.84*rand()
        release=jet?.0004+.0031*delay:.003+.013*delay
      }
      // Effective linear drag depends on surface-to-mass ratio and speed
      // at detachment. Larger beads retain momentum; the fine mist lags.
      const mm=radius*1000
      const life=mist?.083+.081*rand():.17+.126*size+.141*rand()
      const drag=mist?14+4*size:dropletDrag(mm,v,life)
      spawn.setXYZW(i,p.x,p.y,p.z,radius)
      launch.setXYZW(i,v.x,v.y,v.z,life)
      traits.setXYZW(i,release,drag,rand(),tinted?-1:Number(mist))
    }
    g.instanceCount=count
    spawn.needsUpdate=launch.needsUpdate=traits.needsUpdate=true
  }
  const draw=(hit,age,quality,slow=false)=>{
    shutter.value=slow?.00009:.00122
    mesh.visible=!!hit&&!hit.blocked&&hit.force>0&&age>=0&&age<28
    optics(mesh.visible&&last!==hit?hit:null,mesh.visible&&slow&&quality===2)
    if(!mesh.visible){last=null;return}
    if(last!==hit||profile!==quality){last=hit;profile=quality;emit(hit,quality)}
    clock.value=age/60
  }
  draw.sprayMesh=mesh
  return draw
}
