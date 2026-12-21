import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {V,paint} from './city.js'
import {center,heading,grade,stairs,ramps,clamp,surface,gap} from './race.mjs'

const up=V(0,1,0),pi=Math.PI
const black=0x161820,red=0xf63d12,glove=0x20212a,carbon=0x272b31,chrome=0x8b929d,gold=0xe49b31
const palette=new Map()
function material(c){
  if(c.isMaterial)return c
  if(!palette.has(c))palette.set(c,new T.MeshStandardMaterial({color:c,roughness:c===chrome||c===gold?.26:.68,metalness:c===chrome||c===gold?.46:.03}))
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
  tube(h,black,.023,[-.44,0,0],[.44,0,0],.023,24)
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
    cable(h,[[a*.257,0,-.063],[a*.14,.062,-.198],[-a*.06,.046,-.188],[-a*.11,-.158,-.09],[a*.06,-.39,-.12]])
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
    tube(h,0x111319,.058,[a*.391,.02,.05],[a*.408,.031,.12],.061,18)
    for(let i=0;i<3;i++)cube(h,0xd3c4ac,a*(.386+i*.013),.084,.077,.006,.006,.024)
    for(let i=0;i<5;i++)tube(h,0x2b2b2e,.062,[a*.403,.03,.086+i*.008],[a*.403,.03,.09+i*.008],.062,20)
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
  const root=group(scene),frame=group(root),back=wheel(root,.61),front=wheel(root,-.65),bar=handle(frame)
  for(const [a,b,r,c] of [
    [[0,.37,.61],[0,.34,.1],.025,carbon],[[0,.34,.1],[0,.84,-.395],.052,black],
    [[0,.85,-.395],[0,.69,.19],.035,carbon],[[0,.34,.1],[0,.84,.25],.031,black],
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
  blob(frame,black,0,.839,.257,.087,.025,.153)
  cable(frame,[[.086,.37,.61],[.111,.437,.1],[.12,.29,.103],[.086,.37,.61]],.007)
  batch(frame)
  const body=group(root),torso=group(body),helmet=group(torso)
  blob(torso,red,0,.259,0,.231,.357,.147)
  blob(torso,red,0,.456,0,.267,.119,.152)
  tube(torso,black,.094,[0,.512,0],[0,.62,0])
  const bib=paint(256,256,c=>{
    c.fillStyle='#17191c';c.font='italic 900 185px Race,Impact';c.textAlign='center';c.fillText('17',128,190)
  })
  const patch=obj(torso,new T.PlaneGeometry(.365,.36),new T.MeshLambertMaterial({map:bib,alphaTest:.4}),0,.327,.156)
  patch.rotation.x=-.13
  helmet.position.set(0,.663,-.067)
  helmet.scale.setScalar(1.06)
  blob(helmet,0xfff3d9,0,.031,0,.161,.166,.191)
  blob(helmet,black,0,.011,-.108,.166,.099,.126)
  blob(helmet,0xfff6df,0,-.061,-.089,.142,.066,.161)
  cube(helmet,0xf0e9dd,0,.106,-.164,.293,.019,.22).rotation.x=.1
  for(const a of [-1,1]){
    for(let i=0;i<3;i++)blob(helmet,carbon,a*(.027+.032*i),.113-i*.014,.14,.011,.016,.023)
    blob(helmet,carbon,a*.07,-.017,.152,.056,.012,.024)
    blob(helmet,0xe34916,a*.069,-.041,.145,.04,.006,.022)
    blob(helmet,black,.067*a,.143,.081,.022,.025,.072)
    blob(helmet,black,.088*a,.049,.143,.037,.021,.03)
    blob(helmet,0x272929,.151*a,.021,0,.013,.032,.107)
  }
  batch(helmet)
  const limbs=[]
  for(const a of [-1,1]){
    function limb(parent,c,r,end){return tube(parent,c,r,[0,0,0],[0,1,0],end,18)}
    limbs.push({a,upper:limb(body,red,.093,.074),lower:limb(root,red,.079,.062),
      cuff:limb(root,black,.071,.065),band:limb(root,0xffeedb,.072,.071),
      elbow:blob(root,red,0,0,0,.079,.082,.08),thigh:limb(body,black,.122,.086),
      shin:limb(body,carbon,.082,.048),knee:blob(body,black,0,0,0,.096,.102,.102),
      shoe:blob(body,black,0,0,0,.065,.068,.144),sole:cube(body,0x635448,0,0,0,.139,.034,.264),
      pedal:cube(body,black,0,0,0,.14,.03,.11),crank:limb(body,carbon,.019,.019)})
  }
  const hips=blob(body,black,0,0,0,.203,.139,.155)
  const blobShadow=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#110e0bcc');g.addColorStop(1,'#110e0b00');c.fillStyle=g;c.fillRect(0,0,128,128)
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
      -heading(r.s)-r.steer*.12+.47*whip,-r.lean-.29*whip,'YXZ')
    shadow.visible=!r.air
    shadow.position.copy(root.position);shadow.position.y+=.058
    shadow.rotation.set(pitch-pi/2,-heading(r.s),0,'YXZ')
    flecks.visible=!pov&&!r.air&&r.impact>.038&&r.flight>5&&r.s>=758&&r.s<795
    if(flecks.visible){
      const age=-Math.log(r.impact)/9
      flecks.position.copy(root.position);flecks.rotation.copy(shadow.rotation)
      flecks.rotation.x=pitch
      flecks.material.opacity=clamp(1-age*2.8)*.94
      for(let i=0;i<grains;i++){
        const t=Math.max(0,age-.14*(i%11)/11),v=1.6+1.9*Math.sin(i*19.7)**2
        xyz[3*i]=(i%2?1:-1)*(.07+t*(1.2+3.3*Math.cos(i*7.2)**2))
        xyz[3*i+1]=Math.max(0,t*(v-6.4*t))
        xyz[3*i+2]=.59+t*(3+i%9)
      }
      debris.attributes.position.needsUpdate=true
    }
    frame.position.y=-r.shock*.16-r.load*.069+bump*.4-(pov?.075:0)
    frame.position.z=pov?.108:0
    front.rotation.x=back.rotation.x=-r.s/.37
    bar.rotation.set(0,-r.steer*(pov?.16:.27),-r.steer*.08,'YXZ')
    const tuck=r.tuck,brake=r.brake
    const flex=r.shock*.21+tuck*.12+r.load*.106
    const pose=r.air?clamp(r.flight/5)*clamp((r.vy+12)/5):0
    const hip=V(-.18*whip,.953-flex+.084*pose,.159+brake*.19+.05*pose+r.shock*.09)
    torso.position.copy(hip);hips.position.copy(hip)
    torso.rotation.y=-.38*whip
    torso.rotation.z=.34*whip+.16*r.lean
    torso.rotation.x=-.79-tuck*.29+brake*.32+.26*pose
    helmet.rotation.x=-torso.rotation.x-.19
    helmet.rotation.y=-.11*whip-.14*r.steer
    for(const {a,elbow,upper,lower,cuff,band,knee,thigh,shin,shoe,sole,pedal,crank} of limbs){
      const shoulder=V(.216*a,.44,0).applyQuaternion(torso.quaternion).add(hip)
      const hand=V(.41*a,.03,.103).applyQuaternion(bar.quaternion).add(bar.position).add(frame.position)
      elbow.position.copy(shoulder).lerp(hand,.5).add(V((.119+.09*r.shock)*a,-.092,.115))
      if(pov)elbow.position.set((.91+.09*r.shock)*a,1.03-.07*r.shock,.33)
      setBone(upper,shoulder,elbow.position);setBone(lower,elbow.position,hand)
      const sleeve=t=>hand.clone().lerp(elbow.position,t)
      setBone(cuff,sleeve(.102),hand);setBone(band,sleeve(.154),sleeve(.137))
      const angle=r.crank
      pedal.position.set(a*.169,.35+.15*a*Math.sin(angle),.1+.15*a*Math.cos(angle))
      setBone(crank,V(a*.123,.35,.1),pedal.position)
      shoe.position.copy(pedal.position).add(V(0,.088,0));sole.position.copy(pedal.position).add(V(0,.03,0))
      const socket=hip.clone().add(V(a*.117,0,0))
      knee.position.lerpVectors(socket,shoe.position,.5).add(V(a*.048-.069*whip,.036,-.256-flex*.41))
      setBone(thigh,socket,knee.position);setBone(shin,knee.position,shoe.position)
    }
  }
}
