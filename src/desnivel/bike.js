import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {outfit} from './kit.js'
import {V,paint} from './city.js'
import {center,heading,grade,stairs,ramps,clamp,surface,gap} from './race.mjs'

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
function wheel(g,z){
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
    if(i%2===0)tube(w,chrome,.0017,[i%4?.032:-.032,0,0],[0,.291*Math.cos(a),.291*Math.sin(a)],.0017,4)
    if(i%9===0)tube(w,chrome,.006,[.051,0,0],[.051,.08*Math.cos(a),.08*Math.sin(a)])
  }
  tube(w,carbon,.035,[-.086,0,0],[.086,0,0])
  batch(w);return w
}
function handle(g){
  const h=group(g);h.position.set(0,1.02,-.435)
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
  const composite=new T.MeshStandardMaterial({map:twill,metalness:.39,roughness:.32})

  tube(h,composite,.023,[-.44,0,0],[.44,0,0],.023,24)
  tube(h,carbon,.043,[0,0,.08],[0,0,-.041],.036)
  tube(h,carbon,.037,[0,-.05,.04],[0,.038,.04])
  tube(h,chrome,.015,[0,.038,.04],[0,.042,.04])
  tube(h,black,.009,[0,.042,.04],[0,.043,.04])
  for(const side of [-1,1]){
    const a=side
    for(const x of [.03,.15,.255,.295,.32,.446]){
      const r=x<.05?.032:.026
      tube(h,x===.255||x===.446?gold:carbon,r,[a*(x-.005),0,0],[a*(x+.005),0,0])
    }
    cube(h,carbon,a*.268,-.004,-.032,.05,.046,.098)
    tube(h,chrome,.009,[a*.268,.016,-.055],[a*.268,.022,-.055])
    cable(h,[[a*.268,0,-.058],[a*.3,-.02,-.095],[a*.37,-.024,-.09],[a*.423,-.033,-.103]],.009)
    cable(h,[[a*.257,0,-.063],[a*.14,.024,-.121],[-a*.06,.013,-.103],[-a*.11,-.158,-.09],[a*.06,-.39,-.12]],.0039)
    tube(h,black,.028,[a*.32,0,0],[a*.444,0,0])
    for(let j=0;j<6;j++)tube(h,0x464955,.024,[a*(.089+j*.01),0,0],[a*(.092+j*.01),0,0])
    const bolt=.021*a
    tube(h,chrome,.007,[bolt,.035,.036],[bolt,.046,.036],.007,6)
    tube(h,black,.0035,[bolt,.046,.036],[bolt,.047,.036],.0035,6)
    blob(h,glove,a*.386,.016,.024,.061,.041,.052)
    for(let j=0;j<4;j++){
      const x=a*(.34+j*.029),y=.052-[.003,0,.002,.008][j]
      const reach=[.068,.041,.038,.033][j]
      // El índice se extiende al freno. Los otros dedos cierran sobre la goma.
      const joint=[x,y-.016,-reach],tip=[x,y-.043,-reach+.002]
      tube(h,glove,.015,[x,y,.023],joint,.013)
      blob(h,0x3d4047,x,y+.006,.009,.013,.009,.021).rotation.x=-.19
      blob(h,0x28282d,x,y-.006,-reach*.67,.012,.01,.013)
      tube(h,black,.0125,joint,tip,.011)
      blob(h,0x3e4047,...joint,.012,.013,.013)
      tube(h,glove,.011,tip,[x,-.021,j===0?-.049:-.018],.009)
      const patch=cube(h,0x363941,x,y+.011,.006,.021,.007,.025)
      patch.rotation.x=-.21
      for(const mark of [.003,.011])cube(h,j===0?red:0x949187,x,y+.014+mark*.23,mark,.014,.002,.002)
    }
    blob(h,black,a*.337,-.017,.028,.029,.03,.047)
    tube(h,strap,.058,[a*.391,.02,.05],[a*.408,.031,.12],.061,28)
    for(let i=0;i<3;i++)cube(h,0xd3c4ac,a*(.386+i*.013),.084,.077,.006,.006,.024)
    for(let i=0;i<3;i++)tube(h,0x2b2b2e,.061,[a*.404,.03,.096+i*.008],[a*.404,.03,.099+i*.008],.061,24)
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
    for(let i=0;i<4;i++){
      const x=a*(.415+i*.006)
      cube(h,i===0?red:0xbdb6aa,x,.08-.001*i,.065,.003,.003,.016).rotation.x=.16
    }
  }
  batch(h);return h
}
export function makeBike(scene){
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
  const root=group(scene),frame=group(root),back=wheel(root,.61),front=wheel(root,-.65),bar=handle(frame)
  for(const [a,b,r,c] of [
    [[0,.37,.61],[0,.34,.1],.025,carbon],[[0,.34,.1],[0,.84,-.395],.052,black],
    [[0,.85,-.395],[0,.69,.19],.035,carbon],[[0,.34,.1],[0,.813,.221],.031,black],
    [[0,.64,.19],[0,.44,-.048],.04,gold],[[0,.77,-.42],[0,1,-.39],.049,carbon],
    [[-.103,.945,-.42],[.103,.945,-.42],.032,black],
    [[-.103,.78,-.476],[.103,.78,-.476],.032,black],
    [[-.15,.35,.1],[.15,.35,.1],.025,black]
  ])tube(frame,c,r,a,b)
  for(const a of [-1,1]){
    tube(frame,black,.023,[a*.075,.37,.61],[a*.039,.61,.19])
    tube(frame,carbon,.021,[a*.075,.37,.61],[a*.036,.34,.1])
    const ax=a*.086
    tube(frame,gold,.03,[ax,.59,-.56],[ax,.975,-.407],.03,28)
    tube(frame,carbon,.037,[ax,.37,-.65],[ax,.65,-.54])
    tube(frame,0x126998,.022,[ax,.972,-.407],[ax,.991,-.402],.022,28)
    tube(frame,chrome,.013,[ax,.991,-.402],[ax,.994,-.401],.013,24)
    tube(frame,black,.007,[ax,.994,-.401],[ax,.996,-.40],.007,6)
  }
  blob(frame,black,0,.815,.21,.087,.025,.138)
  cable(frame,[[.086,.37,.61],[.111,.437,.1],[.12,.29,.103],[.086,.37,.61]],.007)
  batch(frame)
  const body=group(root),torso=group(body),helmet=group(torso)
  obj(torso,kit.jersey,kit.bib)
  tube(torso,black,.094,[0,.512,0],[0,.62,0])
  tube(torso,black,.112,[0,.51,0],[0,.54,0],.109)
  helmet.position.set(0,.663,-.067)
  helmet.scale.setScalar(1.06)
  obj(helmet,kit.shell,kit.helmetMat)
  blob(helmet,black,0,.011,-.108,.166,.099,.126)
  blob(helmet,0xfff6df,0,-.061,-.089,.142,.066,.161)
  blob(helmet,black,0,.024,-.188,.133,.058,.064)
  for(const a of [-1,1]){
    cube(helmet,0x231f1a,a*.07,.093,-.164,.15,.016,.206).rotation.z=-.11*a
    cube(helmet,0xffead2,a*.07,.102,-.175,.15,.012,.208).rotation.z=-.11*a
    blob(helmet,carbon,.158*a,.002,-.043,.013,.049,.058)
    tube(helmet,chrome,.011,[a*.158,.018,-.062],[a*.172,.018,-.062])
  }
  batch(helmet)
  const limbs=[]
  for(const a of [-1,1]){
    function limb(parent,c,r,end){return tube(parent,c,r,[0,0,0],[0,1,0],end,18)}
    limbs.push({a,upper:obj(body,kit.sleeve(.092,.074),kit.fabric),lower:obj(root,kit.sleeve(.08,.062),kit.fabric),
      cuff:limb(root,black,.071,.065),band:limb(root,0xffeedb,.072,.071),
      elbow:blob(root,red,0,0,0,.079,.082,.08),thigh:obj(body,kit.shorts,pants),
      shin:limb(body,carbon,.082,.048),knee:blob(body,black,0,0,0,.096,.102,.102),
      shoe:group(body),sole:cube(body,0x635448,0,0,0,.139,.034,.264),
      pedal:cube(body,black,0,0,0,.14,.03,.11),crank:limb(body,carbon,.019,.019)})
  }
  const hips=blob(body,pants,0,0,0,.204,.146,.173)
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
  const blobShadow=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#110e0bcc');g.addColorStop(1,'#110e0b00');c.fillStyle=g;c.fillRect(0,0,128,128)
    for(const offset of [.61,-.65]){
      c.save();c.translate(64,64+offset*128/2.6);c.scale(.49,.29)
      const patch=c.createRadialGradient(0,0,0,0,0,55)
      patch.addColorStop(0,'#070505f5');patch.addColorStop(1,'#09060400')
      c.fillStyle=patch;c.fillRect(-56,-56,112,112);c.restore()
    }
  })
  const shadow=obj(scene,new T.PlaneGeometry(1.18,2.6),new T.MeshBasicMaterial({map:blobShadow,transparent:true,depthWrite:false}))
  shadow.castShadow=false;shadow.receiveShadow=false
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
  return (r,pov)=>{
    body.visible=!pov
    const pitch=grade(r.s),kicker=ramps.find(d=>r.s>d-5&&r.s<d)||r.s>=736&&r.s<744&&r.x>=-1.45
    const bump=!r.air&&stairs(r.s)?.036*Math.sin(r.s*12.566):0
    const clearance=gap(r.s,r.x)?1:clamp((r.y-surface(r.s,r.x))/.55)
    const flight=r.air?clamp(r.vy*.055,-.32,.26)*clearance:0
    root.position.set(center(r.s)+r.x,r.y+bump,-r.s)
    // Counter-rotate the hips as the rear wheel kicks out, then square up
    // before touchdown, including short jumps taken without full speed.
    const whip=r.tram&&!pov?Math.sin(clamp(r.flight/22)*pi)*clearance:0
    root.rotation.set(pitch+(flight+(kicker&&!r.air?.167:0))*(pov?.5:1),
      -heading(r.s)-r.steer*.12-1.11*whip,-r.lean+.27*whip,'YXZ')
    shadow.visible=!r.air
    shadow.position.copy(root.position);shadow.position.y+=.058
    shadow.rotation.set(pitch-pi/2,-heading(r.s),0,'YXZ')
    const landing=r.impact>.038&&r.flight>5&&r.s>=758&&r.s<795
    const skid=clamp((Math.abs(r.lean)+r.brake*.71-.22)*2.7)*clamp((r.v-7)/9)
    flecks.visible=!pov&&!r.air&&(landing||skid>.025)
    if(flecks.visible){
      const age=landing?-Math.log(r.impact)/9:0
      flecks.position.copy(root.position);flecks.rotation.copy(shadow.rotation)
      flecks.rotation.x=pitch
      flecks.material.opacity=landing?clamp(1-age*2.8)*.94:.52*skid
      flecks.material.size=landing?.042:.017
      for(let i=0;i<grains;i++){
        const t=landing?Math.max(0,age-.14*(i%11)/11):.122*((r.t*8.2+i*.618)%1),v=1.6+1.9*Math.sin(i*19.7)**2
        xyz[3*i]=(i%2?1:-1)*(.07+t*(1.2+3.3*Math.cos(i*7.2)**2))
        xyz[3*i+1]=Math.max(0,t*(v-6.4*t))
        xyz[3*i+2]=.59+t*(3+i%9)
      }
      debris.attributes.position.needsUpdate=true
    }
    // In helmet view, compress into the fork on takeoff and let the tyre lead.
    const manual=pov&&r.tram?Math.sin(pi*clamp(r.flight/19)):0
    frame.position.y=-r.shock*.16-r.load*.069+bump*.4-(pov?.081+.089*manual:0)
    frame.position.z=pov?.108+.044*manual:0
    bar.scale.set(1,pov?.84:1,pov?.86:1)
    front.rotation.x=back.rotation.x=-r.s/.37
    bar.rotation.set(0,-r.steer*(pov?.16:.27),-r.steer*.08,'YXZ')
    const tuck=r.tuck,brake=r.brake
    const flex=r.shock*.21+tuck*.12+r.load*.106
    const pose=r.air?clamp(r.flight/5)*clamp((r.vy+12)/5):0
    const hip=V(.14*whip,.953-flex+.084*pose,.159+brake*.19+.117*pose+r.shock*.09)
    torso.position.copy(hip);hips.position.copy(hip)
    torso.rotation.y=.48*whip
    torso.rotation.z=-.31*whip+.16*r.lean
    torso.rotation.x=-.79-tuck*.29+brake*.32+.26*pose
    helmet.rotation.x=-torso.rotation.x-.19
    helmet.rotation.y=.11*whip-.14*r.steer
    for(const {a,elbow,upper,lower,cuff,band,knee,thigh,shin,shoe,sole,pedal,crank,guard,boot} of limbs){
      const shoulder=V(.216*a,.44,0).applyQuaternion(torso.quaternion).add(hip)
      const hand=V(.41*a,.03,.103).multiply(bar.scale).applyQuaternion(bar.quaternion).add(bar.position).add(frame.position)
      elbow.position.copy(shoulder).lerp(hand,.5).add(V((.119+.09*r.shock-.048*pose)*a,-.092+.043*pose,.115-.063*pose))
      if(pov)elbow.position.set((.92+.09*r.shock)*a,.845-.07*r.shock,.29)
      setBone(upper,shoulder,elbow.position);setBone(lower,elbow.position,hand)
      const sleeve=t=>hand.clone().lerp(elbow.position,t)
      setBone(cuff,sleeve(.102),hand);setBone(band,sleeve(.154),sleeve(.137))
      const angle=r.crank
      pedal.position.set(a*.169,.35+.15*a*Math.sin(angle),.1+.15*a*Math.cos(angle))
      setBone(crank,V(a*.123,.35,.1),pedal.position)
      shoe.position.copy(pedal.position).add(V(0,.088,0));sole.position.copy(pedal.position).add(V(0,.03,0))
      const socket=hip.clone().add(V(a*.117,0,0))
      knee.position.lerpVectors(socket,shoe.position,.5).add(V(a*.048+.069*whip,.036,-.256-flex*.41))
      setBone(thigh,socket,knee.position);setBone(shin,knee.position,shoe.position)
      guard.position.copy(knee.position);guard.rotation.x=-.15+tuck*.1
      boot.position.copy(shoe.position);boot.rotation.x=sole.rotation.x=.095*a*Math.cos(angle)
    }
  }
}
