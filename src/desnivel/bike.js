import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {outfit} from './kit.js'
import {V,paint} from './city.js'
import {center,heading,grade,stairs,clamp,surface,gap} from './race.mjs'
import {fitBike} from './contact.mjs'
import {brace,ease,graze} from './fall.mjs'
import {riderPose,wheelAngle} from './rider.mjs'
import posture from './postura.json'
import {sleeve as jerseyArm} from './sleeve.js'
import {makeHelmet} from './helmet.js'
import {sunDirection} from './lighting.js'
import {tyreSpray} from './spray.js'
import shutter from './obturador.json'

const up=V(0,1,0),pi=Math.PI
const black=0x161820,red=0xf63d12,glove=0x20212a,carbon=0x272b31,chrome=0x8b929d,gold=0xe49b31
const palette=new Map()
function material(c){
  if(c.isMaterial)return c
  if(!palette.has(c)){
    const alloy=c===chrome||c===gold
    const m=new T.MeshStandardMaterial({color:c,roughness:alloy?.27:c===carbon?.44:.84,metalness:alloy?.77:c===carbon?.23:.015})
    if(alloy)m.envMapIntensity=2.3
    palette.set(c,m)
  }
  return palette.get(c)
}
function group(parent){const g=new T.Group();parent.add(g);return g}
function obj(parent,geometry,color,x=0,y=0,z=0){
  const o=new T.Mesh(geometry,material(color));o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o
}
function blob(g,c,x,y,z,w,h,d){
  const o=obj(g,new T.SphereGeometry(1,20,14),c,x,y,z)
  o.scale.set(w,h,d)
  return o
}
function cube(g,c,x,y,z,w,h,d){return obj(g,new T.BoxGeometry(w,h,d),c,x,y,z)}
function setBone(o,a,b){
  const v=b.clone().sub(a)
  o.position.lerpVectors(a,b,.5);o.scale.y=v.length();o.quaternion.setFromUnitVectors(up,v.normalize())
}
function tube(g,c,r,a,b,end=r,n=12){
  const o=obj(g,new T.CylinderGeometry(end,r,1,n),c)
  setBone(o,V(...a),V(...b))
  return o
}
function cable(g,points,r=.005){
  obj(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),24,r,6,false),black)
}
function batch(g){
  const byColor=new Map()
  for(const o of [...g.children]){
    if(!o.isMesh)continue
    o.updateMatrix()
    const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry
    geo.applyMatrix4(o.matrix)
    if(!byColor.has(o.material))byColor.set(o.material,[])
    byColor.get(o.material).push(geo);g.remove(o)
  }
  for(const [m,geos] of byColor)obj(g,mergeGeometries(geos),m)
}
function wheel(g,z,spin){
  const w=group(g);w.position.set(0,.37,z)
  for(const [r,t,c] of [[.329,.038,0x121419],[.291,.015,carbon],[.307,.003,0x886d59],[.084,.006,chrome]])
    obj(w,new T.TorusGeometry(r,t,12,64),c,r<.1?.051:0).rotation.y=pi/2
  for(const a of [-1,1])for(let i=0;i<5;i++){
    const theta=i*pi*.4
    for(let j=-1;j<=1;j++){
      const t=theta+j*.04
      cube(w,j===0?gold:0xdad9cc,a*.023,.303*Math.cos(t),.303*Math.sin(t),.004,.012,.008).rotation.x=t
    }
  }
  for(let i=0;i<54;i++){
    const a=i*pi/27
    for(let j=-1;j<=1;j++){
      const r=j===0?.368:.355,b=a+(j?.035:0)
      cube(w,0x1e2024,j*.024,r*Math.cos(b),r*Math.sin(b),.018,.011,.024).rotation.x=b
    }
    if(i%9===0)tube(w,chrome,.006,[.051,0,0],[.051,.08*Math.cos(a),.08*Math.sin(a)])
  }
  tube(w,carbon,.035,[-.086,0,0],[.086,0,0])
  batch(w)
  // La exposición angular cubre casi un radio completo entre dos rayos a
  // máxima velocidad. Integrar cada alambre evita el giro aparente inverso.
  const spokes=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,uniforms:{spin},
    vertexShader:`varying vec2 disk;
    void main(){
      disk=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 disk;
    uniform float spin;
    float integral(float x,float width){return floor(x)*width+min(fract(x),width);}
    void main(){
      float rad=max(length(disk),.025);
      float phase=atan(disk.y,disk.x)*4.29718346;
      float wire=.0034*4.29718346/rad;
      float footprint=max(length(dFdx(disk)),length(dFdy(disk)))*4.29718346/rad;
      float extent=max(.001,sqrt(spin*spin+footprint*footprint));
      float a=integral(phase+extent*.5,wire)-integral(phase-extent*.5,wire);
      float spec=smoothstep(.79,1.,abs(dot(normalize(disk),vec2(.6,.8))));
      gl_FragColor=vec4(mix(vec3(.039,.043,.048),vec3(.31,.27,.21),spec),min(1.,a/extent));
      #include <colorspace_fragment>
    }`
  })
  const fan=obj(w,new T.RingGeometry(.028,.291,64),spokes)
  fan.castShadow=fan.receiveShadow=false
  fan.rotation.y=pi/2
  return w
}
function handle(g,person){
  const h=group(g);h.position.set(0,1.02,-.435)
  const brakes=[]
  h.userData.gloves=[]
  const twill=paint(512,128,(c,w,h)=>{
    c.fillStyle='#363638';c.fillRect(0,0,w,h)
    for(let i=-h;i<w;i+=5){
      c.strokeStyle='#191b1f';c.lineWidth=2
      c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.stroke()
    }
    c.font='italic 900 46px Race,Impact';c.fillStyle='#b0afa4';c.textAlign='center';c.fillText('DN  /  17',256,80,223)
    for(const y of [5,121]){c.fillStyle='#d1c3a1';c.fillRect(0,y,w,2)}
  })
  const strap=new T.MeshStandardMaterial({map:twill,roughness:.71,metalness:.05})
  const carbonMap=paint(512,128,(c,w,h)=>{
    c.fillStyle='#25252b';c.fillRect(0,0,w,h)
    for(let i=0;i<w;i+=4)for(let j=0;j<h;j+=4){
      c.fillStyle=((i+j)%16)<8?'#48494b':'#2f3034'
      c.fillRect(i,j,3,4)
    }
    for(const x of [98,410]){
      c.fillStyle='#c2b79e';c.fillRect(x,0,2,h)
      for(let j=0;j<h;j+=8)c.fillRect(x+3,j,j%32?4:9,1)
    }
  })
  const composite=new T.MeshStandardMaterial({map:carbonMap,bumpMap:carbonMap,bumpScale:.0003,metalness:.26,roughness:.38})

  tube(h,composite,.023,[-.44,0,0],[.44,0,0],.023,24)
  tube(h,carbon,.043,[0,0,.08],[0,0,-.041],.036,32)
  tube(h,black,.036,[0,0,.08],[0,0,.083],.035,32)
  for(const side of [-1,1]){
    tube(h,chrome,.004,[.021*side,0,.082],[.021*side,0,.085],.004,6)
    tube(h,black,.002,[.021*side,0,.085],[.021*side,0,.086],.002,6)
    tube(h,0xc3b6a0,.0016,[0,-.006,.084],[.01*side,.006,.084])
  }
  tube(h,carbon,.037,[0,-.05,.04],[0,.038,.04])
  tube(h,chrome,.015,[0,.038,.04],[0,.042,.04])
  tube(h,black,.009,[0,.042,.04],[0,.043,.04])
  for(const [r,y,c] of [[.036,.038,0x525150],[.031,.04,0x1d2125],[.018,.041,0xa5a299]]){
    obj(h,new T.TorusGeometry(r,.0017,6,48),c,0,y,.04).rotation.x=pi/2
  }
  tube(h,chrome,.007,[0,.043,.04],[0,.047,.04],.007,6)
  tube(h,black,.004,[0,.047,.04],[0,.048,.04],.004,6)
  for(const side of [-1,1]){
    const a=side
    for(const x of [.03,.15,.255,.295,.32,.446]){
      const r=x<.05?.032:.026
      tube(h,x===.255||x===.446?gold:carbon,r,[a*(x-.005),0,0],[a*(x+.005),0,0])
    }
    cube(h,carbon,a*.268,-.004,-.032,.05,.046,.098)
    tube(h,chrome,.009,[a*.268,.016,-.055],[a*.268,.022,-.055])
    const palm=group(person),skin=group(palm)
    skin.position.set(-a*.41,-.03,-.103)
    h.userData.gloves.push(palm)
    const blade=group(h),finger=group(skin)
    blade.position.set(a*.268,.004,-.055)
    finger.position.set(a*.34,.043,-.013)
    brakes.push({a,blade,finger})
    tube(blade,chrome,.008,[0,0,0],[a*.036,-.018,-.03],.006)
    tube(blade,0x505155,.008,[a*.036,-.018,-.03],[a*.115,-.026,-.029],.006)
    tube(blade,black,.007,[a*.115,-.026,-.029],[a*.13,-.027,-.04])
    blob(blade,chrome,a*.13,-.027,-.04,.008,.007,.007)
    batch(blade)
    cable(h,[[a*.257,0,-.063],[a*.14,.024,-.121],[-a*.06,.013,-.103],[-a*.11,-.158,-.09],[a*.06,-.39,-.12]],.0039)
    tube(h,black,.028,[a*.32,0,0],[a*.444,0,0])
    for(let j=0;j<6;j++)tube(h,0x464955,.024,[a*(.089+j*.01),0,0],[a*(.092+j*.01),0,0])
    const bolt=.021*a
    tube(h,chrome,.007,[bolt,.035,.036],[bolt,.046,.036],.007,6)
    tube(h,black,.0035,[bolt,.046,.036],[bolt,.047,.036],.0035,6)
    blob(skin,glove,a*.386,.016,.024,.061,.041,.052)
    tube(finger,glove,.015,[0,.007,.037],[0,-.007,-.06],.013)
    blob(finger,0x44444b,0,-.006,-.058,.014,.015,.016)
    tube(finger,black,.013,[0,-.007,-.06],[0,-.053,-.08],.012)
    tube(finger,glove,.012,[0,-.053,-.08],[0,-.078,-.064],.011)
    blob(finger,0x424448,0,.013,.008,.014,.008,.028)
    for(const z of [.003,.011])cube(finger,red,0,.021,z,.018,.002,.003)
    batch(finger)
    for(let j=1;j<4;j++){
      const x=a*(.34+j*.029),y=.052-[.003,0,.002,.008][j]
      const reach=[.068,.041,.038,.033][j]
      // El índice se extiende al freno. Los otros dedos cierran sobre la goma.
      const joint=[x,y-.016,-reach],tip=[x,y-.043,-reach+.002]
      tube(skin,glove,.015,[x,y,.023],joint,.013)
      blob(skin,0x3d4047,x,y+.006,.009,.013,.009,.021).rotation.x=-.19
      blob(skin,0x28282d,x,y-.006,-reach*.67,.012,.01,.013)
      tube(skin,black,.0125,joint,tip,.011)
      blob(skin,0x3e4047,...joint,.012,.013,.013)
      tube(skin,glove,.011,tip,[x,-.021,j===0?-.049:-.018],.009)
      const patch=cube(skin,0x363941,x,y+.011,.006,.021,.007,.025)
      patch.rotation.x=-.21
      for(const mark of [.003,.011])cube(skin,j===0?red:0x949187,x,y+.014+mark*.23,mark,.014,.002,.002)
    }
    blob(skin,black,a*.337,-.017,.028,.029,.03,.047)
    tube(skin,strap,.058,[a*.391,.02,.05],[a*.408,.031,.12],.061,28)
    for(let i=0;i<3;i++)cube(skin,0xd3c4ac,a*(.386+i*.013),.084,.077,.006,.006,.024)
    for(let i=0;i<3;i++)tube(skin,0x2b2b2e,.061,[a*.404,.03,.096+i*.008],[a*.404,.03,.099+i*.008],.061,24)
    for(let i=0;i<4;i++){
      const x=a*(.415+i*.006)
      cube(skin,i===0?red:0xbdb6aa,x,.08-.001*i,.065,.003,.003,.016).rotation.x=.16
    }
    batch(skin)
  }
  // Estriado antideslizante, tornillería y la serigrafía de la potencia.
  for(const a of [-1,1]){
    for(let i=0;i<7;i++){
      const x=(.179+.009*i)*a
      tube(h,0x41434a,.0236,[x,0,0],[x+a*.001,0,0],.0236,20)
    }
    for(const z of [-.015,.014]){
      tube(h,chrome,.0051,[a*.026,.027,z],[a*.026,.035,z],.0051,12)
      tube(h,black,.0028,[a*.026,.035,z],[a*.026,.036,z],.0028,6)
    }
    tube(h,chrome,.0018,[a*.057,0,-.023],[a*.057,.023,0])
    tube(h,0x888888,.0028,[a*.009,.045,.033],[0,.045,.046])
  }
  h.userData.pull=pressure=>{
    for(const {a,blade,finger} of brakes){
      blade.rotation.y=-a*.245*pressure
      finger.rotation.x=-.237*pressure
    }
  }
  batch(h);return h
}
export function makeBike(scene,footprint){
  const weave=paint(256,256,(c,w)=>{
    c.fillStyle='#dadada';c.fillRect(0,0,w,w)
    for(let j=0;j<256;j++){
      c.fillStyle='rgba(10,6,6,'+(.06+.05*Math.sin(j*2.4))+')'
      c.fillRect(0,j,w,1)
      for(let i=0;i<256;i+=4)c.fillRect(i+j%4,j,2,1)
    }
    for(let i=0;i<6;i++){
      c.save();c.translate(127,18+i*43);c.rotate(.08*Math.sin(i*4))
      const g=c.createLinearGradient(0,-14,0,12)
      for(const [s,col] of [[0,'#ffffff00'],[.34,'#ffffff54'],[.51,'#35141954'],[1,'#35141900']])g.addColorStop(s,col)
      c.fillStyle=g;c.fillRect(-150,-14,300,26);c.restore()
    }
  })
  for(const color of [red,glove]){
    const m=material(color)
    m.map=weave;m.bumpMap=weave;m.bumpScale=.009
    if(color===red)m.color.set(0xff481a).multiplyScalar(1.57)
  }
  const kit=outfit(paint)
  const pants=new T.MeshStandardMaterial({color:0x252428,map:weave,roughness:.94,bumpMap:weave,bumpScale:.004,envMapIntensity:.35})
  const trim=new T.MeshStandardMaterial({color:0x3d3834,map:weave,roughness:.86})
  material(glove).envMapIntensity=.55
  material(red).color.set(0xf53c0f)
  const root=group(scene),frame=group(root),wheels=group(scene),person=group(scene)
  const spin={value:0}
  const back=wheel(wheels,.61,spin),front=wheel(wheels,-.65,spin),bar=handle(frame,person)
  for(const [a,b,r,c] of [
    [[0,.34,.1],[0,.84,-.395],.052,black],
    [[0,.85,-.395],[0,.69,.19],.035,carbon],[[0,.34,.1],[0,.813,.221],.031,black],
    [[0,.64,.19],[0,.44,-.048],.04,gold],[[0,.77,-.42],[0,1,-.39],.049,carbon],
    [[-.103,.945,-.42],[.103,.945,-.42],.032,black],
    [[-.103,.78,-.476],[.103,.78,-.476],.032,black],
    [[-.15,.35,.1],[.15,.35,.1],.025,black]
  ])tube(frame,c,r,a,b)
  const links=[]
  const link=(color,r)=>tube(root,color,r,[0,0,0],[0,1,0],r,12)
  for(const a of [-1,1]){
    links.push({a,seat:link(black,.023),stay:link(carbon,.021),stanchion:link(gold,.028),
      slider:link(carbon,.036),seal:link(black,.041),chain:link(0x817569,.0045)})
    const ax=a*.086
    tube(frame,0x126998,.022,[ax,.972,-.407],[ax,.991,-.402],.022,28)
    tube(frame,chrome,.013,[ax,.991,-.402],[ax,.994,-.401],.013,24)
    tube(frame,black,.007,[ax,.994,-.401],[ax,.996,-.40],.007,6)
  }
  blob(frame,black,0,.815,.21,.087,.025,.138)
  for(const [x,y,z,r,t] of [[.09,.35,.1,.079,.006],[.09,.35,.1,.057,.006],[.09,.35,.1,.081,.003]]){
    obj(frame,new T.TorusGeometry(r,t,6,32),t===.003?chrome:carbon,x,y,z).rotation.y=pi/2
  }
  for(let i=0;i<5;i++){
    const a=2*pi*i/5
    tube(frame,carbon,.01,[.089,.35,.1],[.089,.35+.078*Math.cos(a),.1+.078*Math.sin(a)])
  }
  batch(frame)
  const body=group(person),torso=group(body),helmet=group(torso)
  obj(torso,kit.jersey,kit.bib)
  tube(torso,black,.094,[0,.512,0],[0,.62,0])
  tube(torso,black,.112,[0,.51,0],[0,.54,0],.109)
  helmet.position.set(0,.663,-.067)
  helmet.scale.setScalar(1.07)
  helmet.add(makeHelmet())
  const cuffMap=paint(512,128,(c,w,h)=>{
    c.fillStyle='#3a3738';c.fillRect(0,0,w,h)
    for(let j=0;j<w;j+=4){
      c.fillStyle='#100f12b3';c.fillRect(j,0,2,h)
      c.fillStyle='#88878b66';c.fillRect(j+2,0,1,h)
    }
    for(const y of [11,19,101,109]){
      c.fillStyle='#151419';c.fillRect(0,y,w,5)
      c.fillStyle='#b8aa98';for(let x=0;x<w;x+=11)c.fillRect(x,y,7,2)
    }
    for(let x=0;x<w;x+=128){
      c.fillStyle='#17161b';c.fillRect(x+13,34,89,52)
      c.fillStyle='#e0dace';c.font='italic 900 36px Race,Impact'
      c.fillText('DN',x+29,74,48);c.fillStyle='#f5481a';c.fillRect(x+79,47,7,26)
    }
  })
  const knit=new T.MeshStandardMaterial({map:cuffMap,bumpMap:cuffMap,bumpScale:.002,roughness:.87})
  const limbs=[]
  for(const a of [-1,1]){
    function limb(parent,c,r,end){return tube(parent,c,r,[0,0,0],[0,1,0],end,18)}
    limbs.push({a,upper:obj(person,jerseyArm(),kit.fabric),lower:obj(person,kit.sleeve(.08,.062),kit.fabric),
      cuff:obj(person,kit.sleeve(.069,.064),knit),band:limb(person,0xffeedb,.072,.071),
      thigh:obj(body,kit.shorts,pants),
      shin:obj(body,kit.calf,kit.guards),knee:blob(body,black,0,0,0,.096,.102,.102),
      shoe:group(body),sole:cube(body,0x635448,0,0,0,.139,.034,.264),
      pedal:cube(root,black,0,0,0,.14,.03,.11),crank:limb(root,carbon,.019,.019)})
  }
  const hips=blob(body,pants,0,0,0,.196,.129,.15)
  for(const limb of limbs){
    const a=limb.a
    // Placas ancladas al hueso, sin escalar el calzado con la longitud de la pierna.
    const guard=group(body),boot=group(body)
    limb.guard=guard;limb.boot=boot
    blob(guard,black,0,0,-.026,.104,.137,.099)
    blob(guard,trim,.042*a,.016,-.058,.072,.095,.075)
    for(const k of [-1,1]){
      cube(guard,carbon,.048*a,k*.054,-.11,.095,.019,.032).rotation.z=-.18*a
      cube(guard,0xb3a697,.092*a,k*.038,-.057,.015,.013,.069)
    }
    blob(boot,pants,0,0,-.01,.072,.069,.15)
    blob(boot,carbon,0,-.015,-.1,.071,.047,.068)
    for(let j=0;j<4;j++)tube(boot,trim,.005,[-.04,.054,-.02-j*.016],[.04,.054,-.02-j*.016])
    for(let j=0;j<7;j++)cube(boot,0x231e17,0,-.077,.113-j*.038,.13,.019,.021)
    for(let j=0;j<3;j++)cube(boot,0xc2ab8b,a*.067,.002,-.052+j*.02,.004,.032,.009).rotation.x=-.29
    cube(boot,red,0,.015,.133,.065,.017,.006)
    batch(boot);batch(guard)
  }
  // El alfa de la pasada HDR separa al ciclista del fondo durante la exposición.
  // Son materiales opacos y propios del ciclista. MSAA conserva bordes parciales.
  const riderMaterials=new Set()
  root.traverse(o=>{if(o.isMesh)riderMaterials.add(o.material)})
  person.traverse(o=>{if(o.isMesh)riderMaterials.add(o.material)})
  wheels.traverse(o=>{if(o.isMesh)riderMaterials.add(o.material)})
  const sun={value:sunDirection.clone().normalize()}
  for(const m of riderMaterials){
    if(m.transparent)continue
    const prepare=m.onBeforeCompile.bind(m)
    m.onBeforeCompile=(shader,renderer)=>{
      prepare(shader,renderer)
      if(m.isMeshStandardMaterial){
        // Luz rasante de las fibras y el barniz del casco. El metal recibe
        // el reflejo del entorno de forma independiente.
        shader.uniforms.riderSun=sun
        shader.fragmentShader='uniform vec3 riderSun;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 nw=inverseTransformDirection(normal,viewMatrix);
          float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          float backlight=smoothstep(-.16,.89,dot(nw,riderSun));
          vec3 edgeLight=vec3(.036,.068,.124)*(.27+.73*max(nw.y,0.))
             +vec3(.54,.295,.107)*backlight*backlight;
          outgoingLight+=edgeLight*rim*(1.-.8*metalnessFactor);
          #include <opaque_fragment>
        `)
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a=0.;')
    }
  }
  // Analytic dust trajectories from the tyre. Rewinding derives the same
  // positions from the impact envelope without storing particles in the log.
  const grains=72,xyz=new Float32Array(grains*3)
  const debris=new T.BufferGeometry()
  debris.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage))
  const flecks=new T.Points(debris,new T.PointsMaterial({color:0xffda97,size:.042,
    transparent:true,depthWrite:false,alphaTest:.01}))
  flecks.material.map=paint(32,32,c=>{
    const g=c.createRadialGradient(16,16,0,16,16,16)
    g.addColorStop(0,'#fff');g.addColorStop(.6,'#ffefc9e0');g.addColorStop(1,'#ffdc9000')
    c.fillStyle=g;c.fillRect(0,0,32,32)
  })
  flecks.frustumCulled=false
  scene.add(flecks)
  const spray=tyreSpray(scene)
  return (r,pov,fall,low)=>{
    body.visible=!pov
    if(!pov)kit.ripple(r)
    const pitch=grade(r.s)
    const bump=!r.air&&stairs(r.s)?.036*Math.sin(r.s*12.566):0
    const clearance=gap(r.s,r.x)?1:clamp((r.y-surface(r.s,r.x))/.55)
    const flight=r.air?clamp(r.vy*.055,-.32,.26)*clearance:0
    const fit=r.air||fall?.gap?null:fitBike(r)
    spray(r,fit,!low&&!pov&&!fall)
    root.position.set(center(r.s)+r.x,fit?.y??r.y,-r.s)
    // Counter-rotate the hips as the rear wheel kicks out, then square up
    // before touchdown, including short jumps taken without full speed.
    const whip=r.tram&&!pov?Math.sin(clamp(r.flight/22)*pi)*clearance:0
    root.rotation.set(fit?.pitch??pitch+flight*(pov?.5:1),
      -heading(r.s)-r.steer*.12-1.11*whip,-r.lean+.27*whip+.19*graze(r),'YXZ')
    if(fall){
      const f=ease(0,.15,fall.t)
      root.position.copy(fall.bike)
      root.quaternion.slerp(fall.tire,f)
    }
    wheels.position.copy(root.position)
    wheels.rotation.copy(root.rotation)
    footprint.strength.value=fit&&!fall?1:0
    footprint.slide.value=0
    if(fall){
      const {tire,bike,pilot,rider,land,floorHeight}=fall
      footprint.back.value.set(0,0,.61).applyQuaternion(tire).add(bike)
      footprint.front.value.set(0,0,-.65).applyQuaternion(tire).add(bike)
      footprint.strength.value=.76*land
      footprint.pelvis.value.copy(pilot)
      footprint.pelvis.value.y=floorHeight
      footprint.chest.value.set(0,0,-.51).applyQuaternion(rider).add(footprint.pelvis.value)
      footprint.slide.value=land*(1-clamp((pilot.y-floorHeight)*1.38))
    }else if(fit){
      footprint.back.value.copy(fit.rear)
      footprint.front.value.copy(fit.front)
    }
    const landing=r.impact>.038&&r.flight>5
    const skid=clamp((Math.abs(r.lean)+r.brake*.71-.22)*2.7)*clamp((r.v-7)/9)
    flecks.visible=fall?fall.t>=fall.grain:!pov&&!r.air&&(landing||skid>.025)
    if(flecks.visible){
      const age=fall?fall.t-fall.grain:landing?-Math.log(r.impact)/9:0
      flecks.position.copy(root.position);flecks.rotation.set(root.rotation.x,root.rotation.y,0,'YXZ')
      flecks.material.opacity=landing?clamp(1-age*2.8)*.94:.52*skid
      flecks.material.size=landing?.028+.018*r.shock:.016+.012*skid
      if(fall){
        flecks.rotation.set(grade(r.s),-heading(r.s),0,'YXZ')
        flecks.position.y-=.035
        flecks.material.opacity=fall.force*(1-ease(.1,.66,age))
        flecks.material.size=.066
      }
      for(let i=0;i<grains;i++){
        const t=fall||landing?Math.max(0,age-.14*(i%11)/11):.122*((r.t*8.2+i*.618)%1),v=1.6+1.9*Math.sin(i*19.7)**2
        xyz[3*i]=(i%2?1:-1)*(.04+t*(1.2+3.3*Math.cos(i*7.2)**2))-r.vx*t*.48
        xyz[3*i+1]=Math.max(0,t*(v-6.4*t))
        xyz[3*i+2]=fall?-.22+t*(.4+4*Math.sin(i*5)):.59+t*(r.v*(.18+(i%9)*.055))
      }
      debris.attributes.position.needsUpdate=true
    }
    // In helmet view, compress into the fork on takeoff and let the tyre lead.
    const manual=pov&&r.tram?Math.sin(pi*clamp(r.flight/19)):0
    // La precarga asienta ambas suspensiones. El frenado efectivo comprime
    // la horquilla, la rueda libre en el aire la deja extenderse.
    const dive=r.air?0:r.brake*clamp(r.v/11)
    const release=clamp(r.shock-1.75*r.impact)*.052
    frame.position.y=-r.shock*.16-r.load*.069+bump*.4-.034*dive+release-(pov?.081+.089*manual:0)
    // La horquilla filtra el golpe de los escalones antes de llegar a los puños.
    if(fit&&!fall&&stairs(r.s)){
      root.position.y+=(r.y+.074-fit.y)*.78
      root.rotation.x+=(pitch-fit.pitch)*.81
    }
    frame.position.z=pov?.108+.044*manual:0
    bar.scale.set(1,pov?.84:1,pov?.86:1)
    front.rotation.x=back.rotation.x=wheelAngle(r.s)-(fall?.spin||0)
    spin.value=r.v*.001*shutter.ms/.37*27/(2*pi)*(fall?1-fall.land:1)
    person.position.copy(root.position)
    person.quaternion.copy(root.quaternion)
    if(fall){
      person.position.copy(fall.pilot)
      person.quaternion.slerp(fall.rider,ease(0,.17,fall.t))
    }
    const inverse=root.quaternion.clone().invert()
    const relative=inverse.clone().multiply(wheels.quaternion)
    const delta=wheels.position.clone().sub(root.position).applyQuaternion(inverse)
    const hub=(x,w)=>V(x,.37,w.position.z).applyQuaternion(relative).add(delta)
    const node=(x,y,z)=>V(x,y,z).add(frame.position)
    for(const {a,seat,stay,stanchion,slider,seal,chain} of links){
      const rear=hub(a*.075,back),lower=hub(a*.086,front),top=node(a*.086,.975,-.407)
      setBone(seat,rear,node(a*.039,.61,.19))
      setBone(stay,rear,node(a*.036,.34,.1))
      setBone(stanchion,lower,top)
      const cap=lower.clone().lerp(top,Math.min(.84,.294/lower.distanceTo(top)))
      setBone(slider,lower,cap)
      setBone(seal,cap,cap.clone().lerp(top,.055))
      const cog=hub(.084,back)
      cog.y+=a*.075
      setBone(chain,cog,node(.09,.35+a*.08,.1))
    }
    bar.rotation.set(0,-r.steer*(pov?.16:.27)+graze(r)*.31+(fall?fall.side*.47*fall.release:0),-r.steer*.08,'YXZ')
    bar.userData.pull(r.brake*(fall?1-fall.release:1))
    const pose=riderPose(r,whip,frame.position,posture)
    if(fall)brace(pose,fall)
    const {hip,spine,limbs:joints}=pose
    torso.position.copy(hip);hips.position.copy(hip)
    torso.rotation.copy(spine)
    hips.rotation.set(spine.x*.38,spine.y,spine.z)
    helmet.rotation.x=(-torso.rotation.x-.19)*(fall?1-.52*fall.release:1)
    helmet.rotation.y=.11*whip-.14*r.steer
    for(const {a,upper,lower,cuff,band,knee,thigh,shin,shoe,sole,pedal,crank,guard,boot} of limbs){
      const joint=joints[a<0?0:1]
      const palm=bar.userData.gloves[a<0?0:1]
      const hand=V(.41*a,.03,.103).multiply(bar.scale).applyQuaternion(bar.quaternion).add(bar.position).add(frame.position)
      palm.quaternion.copy(bar.quaternion);palm.scale.copy(bar.scale)
      const elbow=pov?V((.92+.09*r.shock)*a,.845-.07*r.shock,.29):joint.elbow
      if(fall){
        if(pov)elbow.lerp(joint.elbow,fall.release)
        hand.lerp(joint.hand,ease(0,.094,fall.t))
        palm.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(.38-.53*fall.land,-a*.29,-a*.33)),joint.free)
      }
      palm.position.copy(hand)
      // En los primeros centímetros de separación la cámara aún está
      // entre los hombros. Mostrar la manga completa al liberar el brazo.
      lower.visible=pov&&(!fall||fall.t<.17)
      upper.visible=!lower.visible
      if(lower.visible)setBone(lower,elbow,hand)
      if(upper.visible||!upper.geometry.attributes.normal)upper.geometry.bend(joint.shoulder,elbow,hand,a)
      const sleeve=t=>hand.clone().lerp(elbow,t)
      setBone(cuff,sleeve(.116),hand);setBone(band,sleeve(.154),sleeve(.137))
      const angle=r.crank
      pedal.position.copy(joint.pedal)
      pedal.visible=crank.visible=!pov||!!fall
      setBone(crank,node(a*.123,.35,.1),pedal.position)
      shoe.position.copy(joint.ankle);sole.position.copy(shoe.position).add(V(0,-.058,0))
      knee.position.copy(joint.knee)
      setBone(thigh,joint.socket,knee.position);setBone(shin,knee.position,shoe.position)
      guard.position.copy(knee.position);guard.rotation.x=-.15+r.tuck*.1
      boot.position.copy(shoe.position);boot.rotation.x=sole.rotation.x=.095*a*Math.cos(angle)-(fall?.release||0)*.66
    }
    if(fall)fall.eye=V(0,.665,-.067).applyQuaternion(torso.quaternion).add(hip)
      .applyQuaternion(person.quaternion).add(person.position)
  }
}
