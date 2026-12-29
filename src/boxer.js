import * as T from 'three'
import {ringArt} from './ring-art.js'
import {gnmRetarget} from './gnm/gestos.js'
import {facialResponse} from './face-impact.js'
import {damageSkin} from './face-damage.js'
import {rivalSkin,earPath} from './rival-skin.js'
import {groom,fadeCrop,anchoredHair} from './boxing-hair.js'
import {wardrobe,tailorShorts} from './boxing-wardrobe.js'
import {uniform,dressLeg} from './ring-kit.js'
import {cloneUnlitHook} from './puerto/rays.js'
import {prop,dressGlove} from './props.js'
import {locker,paintInk} from './puerto/vestuario.js'
import {openHand} from './puerto/vendas.js'
import {boxingArm,skinMaterial,gloveFrame} from './boxing-arm.js'
import {ringWorld} from './vision/ring.mjs'
import {cartel} from './vision/cartel.mjs'
import {fallPose} from './vision/caida.mjs'
import {sculptBody,shoulderMotion} from './boxing-muscles.js'
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=vec(0,1,0),one=vec(1,1,1),unit=.159
const clamp=T.MathUtils.clamp
const qRot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const plus=(v,x,y,z)=>v.clone().add(vec(x,y,z))
const localPoint=([x,y,z],hero)=>hero?vec(-x,y,-z):vec(x,y,z)
const joint=(from,to,distance,bend)=>{
  const a=to.clone().sub(from),length=a.length()
  a.normalize()
  const normal=bend.addScaledVector(a,-a.dot(bend)).normalize()
  return from.clone().lerp(to,.5).addScaledVector(normal,Math.sqrt(Math.max(.0015,distance**2-length**2*.25)))
}
let pack
// Blend across a wider band on the inside of the bend. A hard transition
// there pinches the skin when the gloves come up to the face. Work in
// bind space once, with identical weights at duplicated UV seams.
function softenElbow(geo,rest,side,upper){
  const {position,skinIndex,skinWeight}=geo.attributes
  const center=rest[side+'elbow']
  const arm=center.clone().sub(rest[side+'shoulder']).normalize()
  const fore=rest[side+'hand'].clone().sub(center).normalize()
  const axis=arm.clone().add(fore).normalize()
  const inside=fore.sub(arm).normalize()
  const p=vec()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).sub(center)
    const distance=p.length()
    if(distance>=.17)continue
    const first=skinIndex.getX(i),second=skinIndex.getY(i)
    if((first!==upper&&first!==upper+1)||skinWeight.getZ(i)>0)continue
    if(skinWeight.getY(i)>0&&second!==upper&&second!==upper+1)continue
    const original=first===upper?skinWeight.getY(i):skinWeight.getX(i)
    const width=.14+.65*p.dot(inside)
    const bend=T.MathUtils.smoothstep(p.dot(axis),-width,width)
    const mix=T.MathUtils.lerp(bend,original,T.MathUtils.smoothstep(distance,.105,.17))
    skinIndex.setXYZW(i,upper,upper+1,0,0)
    skinWeight.setXYZW(i,1-mix,mix,0,0)
  }
}
// Upper and lower lips almost coincide at rest. Following the lower
// surface from the vermilion to the corners avoids stretching both lips
// as one sheet when the jaw drops. Weld the duplicated UV cuts by site.
function lowerLip(geo){
  const p=geo.attributes.position,indices=geo.index.array
  const links=new Map(),sites=new Map(),band=new Set()
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)/unit),y=p.getY(i)/unit,z=p.getZ(i)/unit
    if(x>=.217||y<7.3||y>7.54||z<1.34)continue
    const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
    if(!sites.has(key))sites.set(key,new Set())
    const edge=sites.get(key)
    edge.add(i)
    links.set(i,edge)
    if(x<.03&&y>7.418&&y<7.477&&z>1.57)band.add(i)
  }
  for(let i=0;i<indices.length;i+=3){
    for(let k=i;k<i+3;k++){
      const a=indices[k],b=indices[i+(k+1-i)%3]
      if(links.has(a)&&links.has(b)){
        links.get(a).add(b)
        links.get(b).add(a)
      }
    }
  }
  for(const a of band)for(const b of links.get(a))band.add(b)
  return band
}
// A curved bite guard with a recessed, dark lining behind the incisors.
// Sit it under the upper lip. A fixed white strip on the skin would also
// brighten the inside of the lower lip as the jaw pivots.
function mouthGuard(cap,rest,body){
  const rows=[ // height, depth and pre-occluded polymer colour
    [-.023,-.012,0x260e12],[-.012,-.009,0x351218],
    [-.008,-.005,0x250f14],[-.007,-.002,0x3c3036],
    [-.0055,.0001,0x998d85],[-.003,.0005,0xa59b95],
    [0,0,0x736464],[.006,-.003,0x3c2c31],[.013,-.008,0x201016]
  ]
  const vertices=[],colors=[],indices=[]
  for(let i=0;i<=36;i++){
    const arc=1.53*(i/18-1),c=Math.cos(arc),s=Math.sin(arc)
    const tone=.19+.81*c*c*c
    const notch=Math.exp(-Math.pow(s*12,2))
    const seam=Math.cos(9*Math.PI*s)
    for(let j=0;j<rows.length;j++){
      const [y,z,color]=rows[j],r=.0315+z+.00017*seam
      vertices.push(r*s,y+.0011*notch-.0021*s*s,r*c-.0315-.007*s*s)
      new T.Color(color).multiplyScalar(tone*(.9+.1*seam)).toArray(colors,colors.length)
      if(i&&j){
        const d=i*rows.length+j,a=d-rows.length
        indices.push(a-1,d-1,d,a-1,d,a)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const guard=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.57}))
  guard.name='Protector bucal'
  cap.add(guard)
  function mark(x,y,z){
    let found=0,best=Infinity
    for(let i=0;i<rest.length;i+=3){
      const d=(rest[i]-x)**2+(rest[i+1]-y)**2+(rest[i+2]-z)**2
      if(d<best){best=d;found=i/3}
    }
    return found
  }
  const upper=mark(0,7.513*unit,1.568*unit)
  const left=mark(-.022,1.196,.247),right=mark(.022,1.196,.247)
  const a=vec(),b=vec(),side=vec(),front=vec(),vertical=vec(),frame=new T.Matrix4()
  // Follow the maxilla, never the opening lower lip. Include facial morphs
  // but stop before skinning, as the cap already inherits the head matrix.
  const sample=(i,v)=>T.Mesh.prototype.getVertexPosition.call(body,i,v)
  return ()=>{
    sample(upper,guard.position)
    sample(left,a);sample(right,b)
    side.subVectors(b,a).normalize()
    front.crossVectors(side,up).normalize()
    vertical.crossVectors(front,side)
    guard.quaternion.setFromRotationMatrix(frame.makeBasis(side,vertical,front))
    guard.position.lerp(a.add(b).multiplyScalar(.5),.28).addScaledVector(front,-.012)
      .addScaledVector(vertical,-.0051)
    // The lip slides farther than the dental arch on a side impact.
    guard.position.x*=.72
  }
}
function data(){
  if(pack)return pack
  const bytes=Uint8Array.from(atob(RING_MESH),x=>x.charCodeAt(0)),view=new DataView(bytes.buffer)
  const size=view.getUint32(0,true)
  const {parts,joints}=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+size)))
  const g={},map=ringArt().skins
  for(const [k,[start,count,n]] of Object.entries(parts)){
    const pos=[],norm=[],uv=[],bones=[],weights=[]
    let at=4+size+start
    for(let i=0;i<count;i++){
      for(let j=0;j<3;j++){
        pos.push(unit*view.getInt16(at+j*2,true)/3000)
        norm.push(view.getInt8(at+6+j)/127)
      }
      uv.push(view.getUint16(at+10,true)/65535,view.getUint16(at+12,true)/65535)
      at+=14
      if(k==='body'){
        for(let j=0;j<4;j++){bones.push(bytes[at+j]);weights.push(bytes[at+4+j]/255)}
        at+=8
      }
    }
    const geo=g[k]=new T.BufferGeometry()
    geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,at,n),1))
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(bones.length){
      geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4))
      geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
    }
  }
  const rest={}
  for(const [k,p] of Object.entries(joints))rest[k]=vec(...p).multiplyScalar(unit)
  earPath(g.body)
  softenElbow(g.body,rest,'r-',7)
  softenElbow(g.body,rest,'l-',11)
  return pack={g,map,rest,muscles:sculptBody(g.body,rest),lower:lowerLip(g.body)}
}
function mesh(root,g,m){
  const obj=new T.Mesh(g,m)
  root.add(obj);obj.castShadow=true;obj.receiveShadow=true
  return obj
}
// Character shapes in the rest pose, shared by portraits and the ring.
// Width of jaw, cheekbones, chin length and projection, nose width and
// projection, mouth width. Keep the eyelid, scalp and neck seams fixed.
const features=[
  [ .74, .28,-.36, .41, .19, .13,-.08], // Rocco
  [-.23, .71, .37,-.27, .52, .33, .72], // Nael
  [-.33,-.36, .68, .36,-.26,-.57,-.32], // Silvo
  [ .42,-.54, .34, .59,-.76, .52, .08], // Dante
  [-.73, .12,-.76,-.49,-.65,-.17, .03], // Teo
  [ .94, .64, .32, .77, .62,-.47, .71], // Atlas
  [-.39, .05,-.11, .36,-.22, .48,-.59], // Ivo
  [ .82, .02, .15, .29, .41, .17, .09], // Bruno
  [ .01,-.57, .56, .08,-.19,-.42, .38], // Kael
  [-.35, .45,-.57, .01, .04, .55,-.52], // Nilo
  [ .62, .48,-.84, .48, .83,-.62, .46], // Tito
  [ .91,-.41,-.28,-.47, .09, .71, .17], // Volta
  [-.43,-.05, .69, .75, .07, .24,-.65], // Omar
  [ .17,-.31,-.45, .26,-.63,-.42, .47], // Arno
  [ .37, .29, .45,-.33, .32, .48,-.19], // Damian
  [-.64, .78,-.48, .22, .23,-.32, .26], // Kenzo
  [ .21,-.17, .66,-.12,-.31, .78, .04], // Dario
  [ .98, .86, .74, .97, .77,-.31, .72]  // Titan
]
const kit=[0x751c16,0x115563,0x9b3b1a,0x254b65,0x20678b,0x271935,0x11605b,0x59171c]
const skin=[0xffd7bc,0x75443a,0xdca783,0xf7cfb4,0xdca88c,0xbb806e,0xe2b09c,0x8e5541,0xffdbbe,0x905037,0xc98562,0xf6c797,0xc0896c,0xf1b588,0xc37d5b,0xf1cead,0xfad9c7,0xcda584]
// Approximate the solid angle occupied by each padded fist. Use the
// skinned position: the shadows follow the cheeks through an impact.
function guardLight(mat){
  const centers=[vec(),vec(),vec(),vec()]
  mat.onBeforeCompile=shader=>{
    shader.uniforms.mitts={value:centers}
    // Bind-space grain follows the skin through head rotations and the blink.
    shader.vertexShader='attribute vec3 atlasPoint; varying vec3 vBody;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBody=atlasPoint;')
    shader.fragmentShader='uniform vec3 mitts[4]; varying vec3 vBody;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
      float lightAccess=1.0;
      for(int i=0;i<4;i++){
        vec3 gap=(viewMatrix*vec4(mitts[i],1.)).xyz+vViewPosition;
        float dist2=max(.018,dot(gap,gap));
        float facing=clamp(dot(normal,gap)*inversesqrt(dist2),0.,1.);
        lightAccess*=1.-facing*min(.54,.011/dist2);
      }
      outgoingLight*=mix(vec3(.11,.055,.039),vec3(1.),lightAccess);
      #include <opaque_fragment>`)
  }
  return (own,opposing)=>{
    for(let i=0;i<4;i++){
      const fist=(i<2?own:opposing)?.arms?.[i%2]?.fist
      if(fist)centers[i].set(...ringWorld(fist))
      else centers[i].set(0,-20,0)
    }
  }
}
function mitt(opponent){
  if(!opponent)return prop()
  const glove=prop()
  for(const m of glove.children){
    m.geometry=m.geometry.clone()
    // Glove artwork is shared with Vega. Isolate only the rival's
    // material hook, retaining the leather and its custom tangent frame.
    m.material=cloneUnlitHook(m.material)
    // Fit the laced end to the narrower skinned wrist without shrinking
    // the striking surface or moving the origin of contact.
    if(m.name==='Puno'){
      const p=m.geometry.attributes.position
      for(let j=0;j<p.count;j++){
        const y=p.getY(j)
        const tension=T.MathUtils.smoothstep(-y,.041,.12)
        p.setXYZ(j,p.getX(j)*(1-.109*tension),y,p.getZ(j)*(1-.074*tension))
      }
    }
  }
  return glove
}
// The satin hem rides up against the canvas under a loaded knee. Only
// touch mobile rows that dressLeg restores from the bind pose every frame.
function clothContact(leg,pelvis,h){
  const normal=up.clone().applyQuaternion(pelvis.clone().multiply(leg.quaternion).invert())
  normal.x*=leg.scale.x
  const {position:p,normal:n}=leg.geometry.attributes
  const v=vec()
  for(let j=0;j<p.count;j++){
    if(!leg.userData.activeCloth[j]||p.getY(j)>-.12)continue
    const y=v.fromBufferAttribute(p,j).dot(normal)+h
    if(y>=.019)continue
    const lift=y<-.015?.002-y:(.019-y)**2/.068
    v.addScaledVector(normal,lift)
    p.setXYZ(j,v.x,v.y,v.z)
    v.fromBufferAttribute(n,j).lerp(normal,-Math.min(.8,lift*21)).normalize()
    n.setXYZ(j,v.x,v.y,v.z)
  }
}
function shorts(root,club,skinTone,feet,hero){
  const outfit=uniform(club)
  const waist=outfit.attach(root,'Cintura')
  const legs=[-1,1].map(side=>{
    const leg=outfit.attach(root,'Satin',side)
    const shin=boxingArm(root,skinTone)
    const boot=outfit.attach(root,'Bota',side)
    const foot=new T.Object3D()
    boot.add(foot);foot.position.set(0,-.04,.081)
    feet.push(foot)
    const kneeContact=new T.Object3D();root.add(kneeContact)
    return {leg,shin,boot,side,kneeContact}
  })
  const garment=tailorShorts(waist,legs)
  const update=(hip,turn,stance,steps,fall,frame,context={})=>{
    garment(context)
    root.position.copy(hip)
    if(fall)root.quaternion.copy(fall.pelvis)
    else root.rotation.set(0,turn*.37,0)
    const inverse=fall?root.quaternion.clone().invert():null
    for(const {leg,shin,boot,side,kneeContact} of legs){
      const step=steps?.[side<0?0:1]
      const sign=hero?-1:1
      const link=fall?.legs[sign*side<0?0:1]
      const ankle=link?localPoint(link.ankle,hero).sub(hip).applyQuaternion(inverse):
        step?vec(sign*step.x*1.58-hip.x,.121+step.lift-hip.y,sign*(1.46-step.z*1.58)-hip.z).applyAxisAngle(up,-root.rotation.y):
        vec(side*.247,.121-hip.y,side*stance*.228)
      leg.position.set(side*.143,-.048,0)
      const length=.426*(hero?1:clamp(context.stature??1,.96,context.cima?1.21:1.04))
      const knee=link?localPoint(link.knee,hero).sub(hip).applyQuaternion(inverse):
        joint(leg.position,ankle,length,vec(side*.45,0,1))
      leg.userData.knee=knee
      kneeContact.position.copy(knee)
      const delta=knee.clone().sub(leg.position)
      const lower=ankle.clone().sub(knee).normalize()
      boot.position.copy(ankle)
      if(link)boot.quaternion.copy(inverse).multiply(qRot(link.pitch,link.yaw,0))
      else boot.rotation.set(step?.pitch||0,side*.14-(step?.yaw||0),0,'YXZ')
      // Rotate the hem with the thigh. In a kneel the knee can be above
      // the pelvis, outside the standing cloth deformation's valid range.
      leg.quaternion.identity()
      if(fall?.blend){
        const axis=up.clone().negate()
        leg.quaternion.slerp(new T.Quaternion().setFromUnitVectors(axis,delta.clone().normalize()),fall.blend)
        delta.applyQuaternion(leg.quaternion.clone().invert())
      }
      dressLeg(leg,boot,delta,lower,side,frame,step?.lift||0)
      leg.userData.drape(context,turn,step,fall)
      if(link&&link.knee[1]<.27)clothContact(leg,fall.pelvis,link.hip[1])
      const cuff=leg.userData.cuff
      cuff.bend=fall?.blend||0
      cuff.bulk=context.cima?(context.cima.build-1)*(link?T.MathUtils.smoothstep(link.knee[1],.11,.205):1):0
      cuff.boot=boot.quaternion
      shin(ankle,knee,leg.position,cuff)
    }
  }
  update.legs=legs
  update.recolor=outfit.recolor
  return update
}
// The two eyeballs share an atlas and a draw call. Rotate about each
// socket independently. Translating the entire mesh to mimic a glance
// left daylight in the far eye and sent the iris through a closing lid.
function eyeFocus(mat){
  const aim=new T.Vector3()
  mat.onBeforeCompile=shader=>{
    shader.uniforms.fixation={value:aim}
    shader.vertexShader='uniform vec3 fixation; varying vec3 socket,cornea;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float side=sign(position.x);
        float yaw=fixation.x-side*fixation.z;
        float cy=cos(yaw),sy=sin(yaw),cx=cos(fixation.y),sx=sin(fixation.y);
        mat3 turn=mat3(cy,0.,-sy, -sy*sx,cx,-cy*sx, sy*cx,sx,cy*cx);
        objectNormal=turn*objectNormal;
      `)
      .replace('#include <begin_vertex>',`
        vec3 center=vec3(side*.0468,1.30745,.2074);
        socket=turn*(position-center);
        vec3 transformed=center+socket;
        // The atlas puts the pupil below and outside the globe centre.
        // Reconstruct the corneal dome over the iris in view space.
        // The painted iris sits behind the clear shell. Reconstruct the
        // shorter radius at that surface so the reflection crosses the
        // exposed part of the iris instead of disappearing under the lid.
        vec3 dome=position-center-vec3(side*.00265,-.003,.006);
        cornea=mat3(modelViewMatrix)*(turn*vec3(dome.xy,dome.z*.79));
      `)
    shader.fragmentShader='varying vec3 socket,cornea;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float lidShade=smoothstep(-.004,.01,socket.y);
        float limbus=smoothstep(.008,.019,socket.z);
        float radius=min(distance(vMapUv,vec2(.287,.291)),distance(vMapUv,vec2(.706,.702)));
        float iris=(1.-smoothstep(.104,.119,radius))*limbus;
        float pigment=smoothstep(.037,.058,radius)*(1.-smoothstep(.093,.114,radius));
        float sky=1.-smoothstep(-.006,.005,socket.y);
        outgoingLight=mix(outgoingLight,outgoingLight*vec3(.77,1.36,1.31),iris);
        outgoingLight+=vec3(.047,.023,.011)*iris*pigment*(.32+.68*sky);
        outgoingLight*=mix(.48,1.,limbus)*(1.-.53*lidShade)*(.38+.62*smoothstep(-.011,-.005,socket.y));
        outgoingLight+=vec3(.014,.022,.027)*limbus*(1.-sky)*.78;
        #if NUM_DIR_LIGHTS > 0
          vec3 wet=normalize(cornea);
          vec3 v=normalize(vViewPosition);
          float size=min(.38,.39*length(fwidth(wet)));
          vec3 reflection=vec3(0.);
          for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
            vec3 delta=wet-normalize(v+directionalLights[i].direction);
            float area=.011+size*size;
            float border=dot(delta,delta*vec3(.61,1.56,1.));
            vec3 lamp=directionalLights[i].color;
            reflection+=min(vec3(1.5),lamp*.54)*exp(-border/area)*(.011/area);
          }
          outgoingLight+=vec3(.87,.94,1.)*reflection*limbus*1.72;
        #endif
        #include <opaque_fragment>
      `)
  }
  return aim
}
import {scanWindow} from './impact-scan.js'
export function boxer(scene,hero,rays){
  const {g,map,rest,muscles,lower}=data()
  const root=new T.Group()
  root.userData.portrait=true
  root.name=hero?'Vega · cuadrilátero':'Rival · cuadrilátero'
  scene.add(root)
  root.rotation.order='YXZ'
  root.rotation.y=hero?Math.PI:0
  const bodyMat=new T.MeshStandardMaterial({map:map.body,roughness:.5,bumpMap:map.body,bumpScale:.0021,vertexColors:true})
  const shadeGloves=guardLight(bodyMat)
  const geo=g.body.clone(),pos=geo.attributes.position,resting=pos.array.slice()
  const rgb=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  geo.setAttribute('color',rgb)
  geo.setAttribute('atlasPoint',new T.BufferAttribute(resting,3))
  const contract=shoulderMotion(geo,muscles,bodyMat)
  const lid=[],ribcage=[],jawMotion=[],lipMotion=[]
  let articulating=false
  const bell=(x,r)=>Math.exp(-((x/r)**2))
  for(let j=0;j<pos.count;j++){
    const x=Math.abs(pos.getX(j)/unit),y=pos.getY(j)/unit,z=pos.getZ(j)/unit
    if(z>1.28&&Math.abs(x-.304)<.212&&Math.abs(y-8.19)<.175)
      lid.push([j,bell(y-8.19,.14)*bell(x-.304,.25)])
    if(hero&&y>7.29&&y<7.68&&x<.43&&z>1.32){
      const weight=bell(y-7.485,.104)*bell(x,.267)*T.MathUtils.smoothstep(z,1.32,1.48)
      lipMotion.push([j,weight])
    }
    if(y>6.81&&y<7.54&&z>.71){
      const chin=bell(y-7.22,.305)*bell(x,.52)*(1-T.MathUtils.smoothstep(y,7.34,7.49))
      const lip=lower.has(j)?(1-T.MathUtils.smoothstep(x,.052,.217))*
        T.MathUtils.smoothstep(y,7.30,7.414)*T.MathUtils.smoothstep(z,1.34,1.49):0
      const load=chin+(1-chin)*lip
      if(load)jawMotion.push([j,load])
    }
    if(z>.43&&y>2.75&&y<6.18&&x<1.57){
      const mask=T.MathUtils.smoothstep(z,.43,.96)*T.MathUtils.smoothstep(y,2.75,3.32)*
        (1-T.MathUtils.smoothstep(y,5.62,6.18))*(1-T.MathUtils.smoothstep(x,1.22,1.57))
      const n=geo.attributes.normal
      ribcage.push([j,mask*bell(y-4.57,1.12),mask,n.getX(j),n.getY(j),n.getZ(j)])
    }
  }
  function pigment(id,look){
    const [width,arch,length,chin,bridge,nose,mouth]=features[hero?look.face[2]:id]
    const jaw=hero?look.face[3]:.038+width*.144
    const beard=hero?look.face[4]:[.56,.19,.34,.61,.27,.48,.47,.83,.21,.37,.58,.13,.67,.33,.15,.14,.53,.65][id]
    for(let j=0;j<pos.count;j++){
      const x=Math.abs(resting[3*j]/unit),y=resting[3*j+1]/unit,z=resting[3*j+2]/unit
      const face=z>.51&&y>6.83
      const shape=y>6.83?1+jaw*bell(y-7.32,.39):1
      const spine=z<0?bell(x,.137)*bell(y-4.82,1.56):0
      const blade=z<0?bell(x-.89,.49)*bell(y-5.16,.64):0
      const collar=z>.47?bell(y-5.69+.08*x,.084)*bell(x-.77,.62):0
      const neckShade=bell(y-6.55,.29)*bell(x,.71)
      const temple=face?bell(y-8.27,.125)*bell(x-.31,.22):0
      const smile=face?bell(x-.184-.55*(7.72-y),.045)*bell(y-7.58,.142):0
      let scale=shape,lift=0,depth=.011*spine-.011*blade+.006*collar
      if((!hero||look.face[2])&&face&&y<8.165){
        const front=T.MathUtils.smoothstep(z,.51,1.24)*(1-T.MathUtils.smoothstep(y,7.94,8.165))
        const cheek=front*bell(x-.49,.31)*bell(y-7.878,.286)
        const tip=front*bell(x,.182)*bell(y-7.84,.184)
        const oral=front*bell(x,.295)*bell(y-7.502,.126)
        const chinPad=front*bell(x,.398)*bell(y-7.174,.213)
        scale+=.103*arch*cheek+.29*bridge*tip+.147*mouth*oral
        lift=-.014*length*chinPad+.0037*arch*cheek
        depth+=.016*chin*chinPad+.013*nose*tip+.009*arch*cheek
      }
      pos.setXYZ(j,resting[j*3]*scale,resting[j*3+1]+lift,resting[j*3+2]+depth)
      const stubble=face?clamp((7.23+x*.9-y)*6,0,1)*clamp((z-.51)*3,0,1):0
      const lip=face?bell(y-7.617,.055)*bell(x,.268):0
      const shade=1-.28*bell(y-6.85,.32)*bell(x,.58)-.18*bell(y-4.36-.045*x,.126)*bell(x-.68,.71)
        -.24*bell(y-2.09,.37)-.19*bell(x-1.52,.34)*bell(y-4.55,.56)
      const fleck=.976+.041*Math.sin(j*245.12)+.017*Math.cos(41*x+7*y)
      const socket=face?bell(y-8.16,.144)*bell(x-.315,.255):0
      const temples=face?bell(x-.68,.17)*bell(y-8.25,.39):0
      const jawline=face?bell(y-7.2,.25)*bell(x-.37,.39):0
      const shadow=fleck*shade*(1-beard*(stubble+lip*.88)*(.89+.12*Math.sin(j*145.23)))*
        (1-.27*socket-.22*temples-.24*jawline-.15*temple-.17*smile)*
        (1-.31*spine-.28*neckShade+.12*blade+.19*collar)
      const cheek=face?bell(y-7.92,.18)*bell(x-.395,.18):0
      const flush=face?.11*bell(y-7.73,.152)*bell(x,.098)+.092*bell(x-.746,.13)*bell(y-7.933,.24):0
      rgb.setXYZ(j,shadow,shadow*(1-.26*cheek-flush),shadow*(1-.21*cheek-flush*.84))
    }
    for(const entry of jawMotion)entry[2]=pos.getY(entry[0])
    for(const a of lipMotion){a[2]=pos.getX(a[0]);a[3]=pos.getZ(a[0])}
    if(!hero)tissue.rebase(g.body.attributes.normal.array)
    rgb.needsUpdate=true
  }
  gnmRetarget(geo,[0,8.19*unit,1.28*unit],[1.55,1.72],[
    ['focus',.78],['strain',.7],['breath',.43],['blink',.15],...(hero?[["smile",1.39]]:[])
  ])
  const body=new T.SkinnedMesh(geo,bodyMat)
  const tissue=facialResponse(geo,resting)
  body.userData.impact=tissue.state
  body.castShadow=true;body.receiveShadow=true;body.frustumCulled=false
  root.add(body)
  const bones=Array.from({length:14},()=>{
    const b=new T.Bone();b.matrixAutoUpdate=false;body.add(b);return b
  })
  body.bind(new T.Skeleton(bones))
  const cap=new T.Group();root.add(cap);cap.matrixAutoUpdate=false
  const seatGuard=mouthGuard(cap,resting,body)
  const strands={}
  let fixation
  for(const key of ['eyes','brow','crop1','crop2','crop4']){
    const eyes=key==='eyes'
    const mat=new T.MeshStandardMaterial({map:map[key],side:T.DoubleSide,roughness:eyes?.27:.69,
      color:eyes?0xe6d6c7:0x413433,alphaTest:eyes?.07:key==="brow"?.14:.35})
    const m=strands[key]=key.startsWith('crop')?anchoredHair(g[key],mat,body.skeleton,+key.at(-1)):mesh(cap,g[key],mat)
    if(!m.parent)cap.add(m)
    m.castShadow=false;m.receiveShadow=!eyes
    if(key.startsWith('crop')){
      mat.bumpMap=map[key];mat.bumpScale=.00047
      mat.color.set(0x302523);mat.roughness=.84
      if(hero)fadeCrop(mat,+key.at(-1))
      m.add(groom(g[key],+key.at(-1),map[key],body.skeleton))
    }
    if(key==='brow'){
      // Retain fine coverage at the brow tips instead of a solid silhouette.
      mat.transparent=true;mat.opacity=.75;mat.depthWrite=false
      mat.alphaTest=.035;mat.forceSinglePass=true
    }
    if(eyes){
      m.receiveShadow=false
      mat.emissiveMap=map.eyes;mat.emissive.set(0x625853)
      mat.roughness=.19
      fixation=eyeFocus(mat)
    }
  }
  const trunks=new T.Group(),backContact=new T.Object3D();root.add(trunks,backContact)
  const skinTone=skinMaterial().clone()
  const complexion=rivalSkin(bodyMat,skinTone,tissue.state,hero)
  const paintDamage=damageSkin(bodyMat)
  const ink=hero&&paintInk(bodyMat)
  const feet=[]
  const hips=shorts(trunks,hero?0x102a50:0x751d20,skinTone,feet,hero)
  const left=mitt(!hero),gloves=[left,left.clone()],wrists=[vec(),vec()],hands=[]
  const dress=hero?null:wardrobe(root,cap,strands,left)
  for(const glove of gloves){
    glove.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
    root.add(glove)
  }
  root.traverse(o=>rays.receive(o.material,['Cuero','Puno','Pulgar'].includes(o.name)))
  const scan=hero?null:scanWindow(body,left,{...strands,guard:cap.getObjectByName('Protector bucal')})
  const chin=vec(),crown=vec(),waist=vec(),sternum=vec(),focusPoint=vec(),padPoint=vec()
  const transform=(i,from,to,q,scale=one)=>{
    const bone=bones[i]
    bone.matrix.compose(to,q,scale)
    bone.matrix.setPosition(to.clone().sub(from.clone().multiply(scale).applyQuaternion(q)))
    bone.matrixWorldNeedsUpdate=true
  }
  const segment=(i,start,end,a,b,parent=null,girth=1)=>{
    const u=end.clone().sub(start),d=b.clone().sub(a)
    const k=clamp(d.length()/u.length(),.46,1.84)
    u.normalize();d.normalize()
    // Carry the humerus frame into the forearm before bending. Solving the
    // forearm from rest in isolation can turn the elbow almost inside out.
    const q=new T.Quaternion()
    if(parent)q.setFromUnitVectors(u.clone().applyQuaternion(parent),d).multiply(parent)
    else q.setFromUnitVectors(u,d)
    // Stretch only along the bone axis, so the elbow and wrist retain volume.
    const scale=new T.Matrix4().makeScale(girth,girth,girth),e=scale.elements
    for(let l=0;l<3;l++)for(let j=0;j<3;j++)e[l*4+j]+=(k-girth)*u.getComponent(l)*u.getComponent(j)
    bones[i].matrix.makeRotationFromQuaternion(q).multiply(scale)
    bones[i].matrix.setPosition(a.clone().sub(start.clone().applyMatrix4(bones[i].matrix)))
    bones[i].matrixWorldNeedsUpdate=true
    return q
  }
  const world=p=>{
    const [x,y,z]=ringWorld(p)
    return hero?vec(-x,y,-z):vec(x,y,z)
  }
  let previous=-99,dented=false
  // Gaussian pad with a displaced rim. Differentiate its profile for
  // the light response without recomputing the entire skinned mesh.
  function compress(hit,age,pulse,preload,macro){
    const n=geo.attributes.normal
    const amount=hit&&age>=0&&age<15?hit.weight*preload*T.MathUtils.smoothstep(age,-.3,1.9)*
      Math.exp(-.158*Math.max(0,age-2))*Math.cos(.223*Math.max(0,age-3))*
      (1-T.MathUtils.smoothstep(age,10,15)):0
    // A padded fist displaces tissue outwards. Widen the raised rim as
    // the chest accepts the load, then carry it out into the release.
    const wave=amount?T.MathUtils.smoothstep(age,.2,5):0
    const radius=.102+.038*wave
    const rim=.88+.26*wave
    const yaw=hit?.bodyYaw||0
    const touch=macro?.touch
    const cx=touch?clamp(touch.x,-.212,.212):amount?clamp(1.58*(hit.offset[0]*Math.cos(yaw)-hit.offset[2]*Math.sin(yaw)),-.176,.176):0
    const cy=touch?clamp(touch.y,.51,.853):amount?clamp(rest['l-shoulder'].y+1.48*hit.offset[1],.533,.853):0
    for(const [i,k,mask,nx,ny,nz] of ribcage){
      let z=resting[3*i+2]+pulse*k
      if(amount){
        const x=resting[3*i]-cx,y=resting[3*i+1]-cy
        const u=(x*x+y*y)/(radius*radius)
        const pad=mask*(macro?.061:.048)*amount*Math.exp(-u)
        z-=pad*(1-rim*u)
        let slope=2*pad*(1+rim-rim*u)/(radius*radius)
        if(macro){
          // A separate ridge travels outwards as pressure on the ribs falls.
          const d=Math.sqrt(u),v=(d-.54-.26*age)/.34
          const ridge=mask*.017*amount*Math.exp(-v*v)
          z+=ridge
          slope-=2*v*ridge/(.34*radius*radius*Math.max(.02,d))
        }
        const a=nx-slope*x*nz,b=ny-slope*y*nz
        const inv=1/Math.max(.001,Math.hypot(a,b,nz))
        n.setXYZ(i,a*inv,b*inv,nz*inv)
      }else if(dented)n.setXYZ(i,nx,ny,nz)
      pos.setZ(i,z)
    }
    if(dented||amount)n.needsUpdate=true
    dented=!!amount
  }
  // Use the identical projection for the final draw and for the leather
  // support planes in an insert. Screen left is anatomical right.
  function poseMitt(m,fist,d,side,pad){
    m.position.copy(fist).addScaledVector(d,-.066+.015*pad)
    gloveFrame(m.quaternion,d,side,true)
    m.scale.set(side*(1.53+pad*.15),1.34-pad*.254,1.56+.114*pad)
  }
  function advanceShoulder(shoulder,side,length){
    const reach=clamp((length-.53)/.39,0,1)
    // The scapula glides around the ribcage as the fist crosses midline.
    shoulder.x-=side*(.011+.041*reach)
    shoulder.y+=.037*reach-.023
    shoulder.z+=.042*reach+clamp(length-.81,0,.117)
    return reach
  }
  function padSurface(side,arm,classic){
    const m=gloves[side<0?1:0],fist=world(arm.fist)
    let elbow
    if(classic){
      // A button drives the knuckles. Match the rendered elbow, which
      // bends from the advanced shoulder rather than the input pole.
      const chest=world(classic.chest),hip=world(classic.hip)
      const turn=qRot(.056+(classic.fold||0),classic.yaw,clamp((hip.x-chest.x)*1.3,-.48,.48))
      const shoulder=vec(rest[side<0?'l-shoulder':'r-shoulder'].x,0,0).applyQuaternion(turn).add(chest)
      advanceShoulder(shoulder,-side,shoulder.distanceTo(fist))
      elbow=joint(shoulder,fist,.447,vec(-side*(.35+(arm.flare||0)),-1,.12))
    }else elbow=world(arm.elbow)
    const d=fist.clone().sub(elbow).normalize()
    poseMitt(m,fist,d,side,arm.pad||0)
    m.updateWorldMatrix(true,true)
    return [m.getObjectByName('Cuero'),m.getObjectByName('Pulgar')]
  }
  function pose(p,f,phase=0,reduced=false,target=null){
    tissue.restore()
    root.visible=!!p
    if(!p)return
    const id=hero?-1:f.opts.rival,who=hero?f.player:f.enemy
    shadeGloves(p,hero?f.ring?.foe:target||f.ring?.player)
    const look=hero?locker.read(f.opts.equipo):null
    const cima=!hero&&f.duel?.title
    // Scale each limb around its own axis. A single horizontal scale
    // applied to splayed arms also shifts the elbow and the glove cuff.
    const extra=cima?cima.stature-1:0,bulk=(hero?look.build:(cima||cartel[id]).build)-1
    const fitted=bulk||extra
    const key=hero?look.value:cima?100+id:id
    const newSkin=key!==previous
    if(newSkin){
      previous=key; pigment(id,look)
      bodyMat.color.set(hero?look.skin:skin[id])
      bodyMat.color.multiply(new T.Color(.83,.955,1.03))
      skinTone.color.set(hero?look.skin:skin[id]).multiply(new T.Color(.82,1.1,1.21))
      if(hero){
        for(const cut of [1,2,4]){
          const hair=strands['crop'+cut]
          hair.visible=look.hair[2]===cut
          if(!hair.visible)continue
          hair.material.color.set(look.hair[3])
          hair.getObjectByName('Mechones').material.color.copy(hair.material.color).multiplyScalar(44)
        }
        strands.brow.material.color.set(0x36221d).lerp(new T.Color(look.hair[3]),.29)
        dressGlove(left,look.glove)
        ink.value=look.ink
        root.userData.equipo=look.value
      }
      else dress(id)
      hips.recolor(hero?look.trunk:kit[id%kit.length])
    }
    const swelling=paintDamage(hero?f.duel?.homeDamage:f.duel.awayDamage,f.frame+phase)
    const hit=hero?f.duel?.homeHit:f.duel.last
    const age=hit?f.frame-hit.frame+phase:1000
    const staggered=!hero&&!reduced&&who.action==='down'&&hit?.high&&!hit.blocked
    const close=hit?.high&&!hit.blocked&&age>=0&&age<(staggered?23:9)
    const h=p.face||[0,0,0]
    // Sample the current visible pose for either input. Looking at the
    // clavicles as well as the head keeps the chin tucked during a slip.
    // The eyes pick up small excursions first. Share wider turns with
    // the neck without changing hit volumes or reading upcoming punches.
    const opponent=!hero&&f.state==='fight'&&who.action!=='down'?target:null
    const offset=opponent?.head?.[0]??0
    const watch=.68*offset+.32*(opponent?.chest?.[0]??offset)
    const range=opponent?clamp(Math.abs(opponent.head[2]-p.head[2]),.61,1.55):1
    const gain=reduced?.56:1
    const focusTurn=clamp(Math.atan2(watch,range)*.48,-.155,.155)*gain
    const aim=hero?0:Math.atan2(watch-p.head[0],range)-focusTurn
    const gaze=clamp(aim*.0084,-.0018,.0018)*gain
    const rising=p.arms.some(a=>a&&a.fist[1]>p.head[1]-.08)
    const focus=clamp(((opponent?.head[1]??1.68)-p.head[1])/range,-.35,.35)*gain
    const grip=opponent&&f.duel.clinch?.view(phase)?.amount||0
    // Hold the same eye focus throughout the short insert, including
    // frames before its first impact. A switch here also moves the brow.
    const fixating=!!f.replayShot||rising||age<24||f.open>0||who.action==='wind'||Math.abs(watch)>.09||focus<-.12||grip>.18
    const dart=(fixating?.00015:.00064)*Math.tanh(5*Math.sin(.052*f.frame+id))
    const eyeLevel=.0008+.006*focus+.00027*Math.sin(f.frame*.089)
    const glance=clamp((gaze+dart)*61-.16*h[1]+.18*aim*grip,-.21,.21)
    // Re-centre the visual axes in the apertures before converging.
    // A chin tucked over the collarbone still looks toward Vega.
    fixation.set(glance,clamp(-.078+27*eyeLevel+.018*grip*gain,-.15,.08),opponent?.132+.036*grip:.122)
    if(p.glance)fixation.set(p.glance[0],p.glance[1],.125)
    // The protective blink outlasts the initial head snap on a knockdown.
    // Decouple lid closure from pressure so this never adds a second impulse.
    const onset=close&&!hero&&!reduced?T.MathUtils.smoothstep(age,0,1.1):0
    const squint=onset*(1-T.MathUtils.smoothstep(age,4.9,9))
    const eyelids=staggered?onset*(1-T.MathUtils.smoothstep(age,11.8,23)):squint
    const idleBlink=p.blink??(!hero&&f.replayShot?.hit.high?0:Math.max(0,1-Math.abs((f.frame+61+id*49)%241-4)/4))
    const blink=close?Math.max(eyelids,Math.sin(Math.PI*Math.min(1,age/9))):idleBlink
    const gasp=hit?.weight&&age<23?Math.min(1,hit.weight)*Math.sin(Math.PI*age/23):0
    const flinch=Math.max(blink,.58*gasp,hit?.blocked&&age<14?.54*Math.sin(Math.PI*age/14):0)
    for(const [i,k] of lid){
      const side=resting[i*3]>0?1:0
      const narrow=swelling?Math.min(.57,.48*swelling[side]+.32*swelling[2+side]):0
      const closeLid=flinch*1.29+Math.min(.76,(rising?.23:.12)+narrow)*(1-flinch)
      pos.setY(i,resting[i*3+1]+k*((8.183*unit-resting[i*3+1])*closeLid+eyeLevel*.58))
    }
    const tired=1-who.stamina/100
    strands.eyes.position.z=.0019-.013*T.MathUtils.smoothstep(flinch,.04,.61)
    strands.brow.position.y=-.0018*blink-.0012*tired+.00065*Math.sin(f.frame*.073+id)-.0037*squint
    const sideLoad=squint*clamp((hit?.offset?.[0]||0)/.077,-1,1)
    // Rotate about the bridge, not the origin at the base of the rig.
    const tilt=strands.brow.rotation.z=-.045*sideLoad
    strands.brow.position.x=1.325*Math.sin(tilt)
    strands.brow.position.y+=1.325*(1-Math.cos(tilt))-.0024*squint
    strands.brow.position.z=.0049*squint
    const strain=.006*(p.speech||0)+.0042*gasp+(.00077+.0034*tired)*(1+.55*Math.cos(f.frame*.092))+(close?.0038*(hero||reduced?1:blink):0)
    const pulse=Math.sin(.073*f.frame+id)*(.0046+tired*.0061)
    const release=!hero&&!reduced&&close?.0045*T.MathUtils.smoothstep(age,.85,3.9)*(1-T.MathUtils.smoothstep(age,6,staggered?12:9)):0
    const drop=Math.min(.012,.82*strain+.28*Math.max(0,pulse)+release)
    for(const [i,k,y] of jawMotion)pos.setY(i,y-k*drop)
    if(hero&&(p.round||articulating)){
      const round=p.round||0
      for(const [i,k,x,z] of lipMotion){
        pos.setX(i,x*(1-.19*k*round))
        pos.setZ(i,z+.005*k*round)
      }
      articulating=!!round
    }
    // In real time the first tick includes a loaded pad. The slow insert
    // resolves the start of that tick, so the tissue starts at rest.
    const preload=f.replayShot?T.MathUtils.smoothstep(age,0,.39):1
    compress(!hero&&!reduced&&hit?.weight?hit:null,age,pulse,preload,f.replayShot)
    tissue.apply(reduced||hero?null:hit,age,swelling,preload,!!f.replayShot)
    const faceWeights=body.morphTargetInfluences
    faceWeights[0]=(fixating?.84:.31)*(1-.55*flinch)
    faceWeights[1]=clamp((reduced?0:squint+.7*gasp)+.32*tired,0,1)
    faceWeights[2]=clamp(strain*103,0,1)
    faceWeights[3]=flinch
    if(hero)faceWeights[4]=p.smile||0
    seatGuard()
    pos.needsUpdate=true
    complexion(id,tired,1-who.hp/who.maxHp,f.frame)
    const hip=world(p.hip),chest=world(p.chest),face=world(p.head)
    // The ring projection exaggerates vertical offsets around the eyes.
    // Restore the femur's share of standing height without shifting contact.
    hip.y+=clamp((chest.y-hip.y-.5)*.54,.035,.109)
    // The insert has no live Ring. Keep the recorded hinge and torso yaw
    // until the measured guard has blended back into the standing pose.
    const measured=hero&&(f.ring&&f.state!=='count'&&f.state!=='end'?1:
      f.state==='count'&&f.duel?.knockStance?1-T.MathUtils.smoothstep(f[f.down].t+phase,0,18):0)
    // Ring depth grows away from the player. A left-screen jab advances
    // the rival's right shoulder (negative local X toward positive world Z).
    // The opposite sign pulled it behind the ribs and stretched the armpit.
    const yaw=hero?p.yaw+measured*(Math.asin(clamp(p.yaw,-.85,.85))-p.yaw):p.yaw
    const lean=clamp((hip.x-chest.x)*1.3,-.48,.48)
    const turn=qRot(.056+(p.fold||0),yaw,lean)
    const orient=qRot(.132+h[0]+(close&&!p.received&&!reduced?.061*(staggered?squint:blink):0)-.26*focus+.014*Math.sin(.081*f.frame),h[1]+yaw*.22-.45*face.x+focusTurn,h[2]+lean*.32+.023*Math.sin(.061*f.frame+id))
    if(squint&&hit.direction){
      const [dx,dy,dz]=hit.direction
      const k=squint*Math.min(1.35,hit.force)*(.48+.52*hit.square)
      const turn=T.MathUtils.smoothstep(age,.6,3.83)
      orient.multiply(qRot(-(.059*dz+.18*dy)*k,(.071+.319*turn)*dx*k,-.06*dx*k))
    }
    const fall=fallPose(f,hero,phase,reduced,p,pos),down=fall?.blend||0
    const pelvis=qRot(0,yaw*.37,0)
    if(fall){
      hip.copy(localPoint(fall.hip,hero))
      chest.copy(localPoint(fall.chest,hero))
      face.copy(localPoint(fall.head,hero))
      pelvis.copy(fall.pelvis)
      turn.slerp(fall.thorax,down)
      orient.slerp(fall.orient,down)
    }
    const headScale=vec(hero?1.02:1.045+.023*(id%5),1.034,1.044)
    if(cima)headScale.multiplyScalar(1+.235*extra)
    const pivot=rest.pelvis
    transform(0,pivot,hip,pelvis)
    const lumbar=qRot(.03,yaw*.48,lean*.6)
    if(down)lumbar.slerp(pelvis.clone().slerp(turn,.2),down)
    transform(1,pivot,hip,lumbar,fitted?vec(1+.31*bulk,1+.53*extra,1+.25*bulk):one)
    const mid=hip.clone().lerp(chest,.49)
    mid.add(vec(0,0,-.051).applyQuaternion(turn))
    const spine=qRot(.08+.46*(p.fold||0),yaw*.74,lean)
    if(down)spine.slerp(pelvis.clone().slerp(turn,.63),down)
    transform(2,rest['spine-2'],mid,spine,fitted?vec(1+.76*bulk,1+extra,1+.53*bulk):one)
    const restChest=rest['l-shoulder'].clone();restChest.x=0
    const shoulderScale=fitted?vec(1+bulk,1+.72*extra,1+.63*bulk):one
    transform(3,restChest,chest,turn,shoulderScale)
    backContact.position.copy(chest)
    const neck=rest.neck.clone().sub(restChest).multiply(shoulderScale).applyQuaternion(turn).add(chest)
    segment(4,rest.neck,rest.face,neck,face,null,1+.63*bulk)
    transform(5,rest.face,face,orient,headScale)
    cap.matrix.copy(bones[5].matrix);cap.matrixWorldNeedsUpdate=true
    dress?.band(hit,age,reduced,rays.quality)
    hips(hip,yaw,hero?p.stance||1:f.duel.lead,hero?f.bag?.circuit?.boot||f.duel?.travel?.steps:p.steps,fall,f.frame,
      {stature:p.stature??1,cima,quality:rays.quality,reduced,hit,age,
       stride:hero?f.duel?.travel?.stride:f.duel?.swingFoot})
    // The fall is articulated in the bones. Keep the ring transform fixed,
    // so the boots, the camera and both fighters share a common floor.
    const pivotWorld=hip.clone().applyQuaternion(root.quaternion)
    root.position.set(hip.x*(hero?-1:1),hip.y,(hero?-1:1)*hip.z).sub(pivotWorld)
    if(!hero){
      focusPoint.set(0,-.033,.063).applyQuaternion(orient).add(face)
        .applyQuaternion(root.quaternion).add(root.position)
      if(tissue.state.peak)padPoint.copy(tissue.state.point).applyMatrix4(bones[5].matrix)
        .applyQuaternion(root.quaternion).add(root.position)
    }
    if(rays.enabled){
      root.updateWorldMatrix(true,false)
      chin.set(0,-.056,0).applyQuaternion(orient).add(face)
      crown.set(0,.076,-.018).applyQuaternion(orient).add(face)
      waist.copy(hip).lerp(chest,.12)
      rays.local(root,chin,crown,.142)
      rays.local(root,waist,sternum.lerpVectors(mid,chest,.76),.182)
      trunks.updateWorldMatrix(false,false)
    }
    for(let i=0;i<2;i++){
      const side=i?1:-1,k=i?10:6,s=i?'l-':'r-',arm=p.arms[hero?1-i:i]
      const shoulder=rest[s+'shoulder'].clone().sub(restChest).multiply(shoulderScale).applyQuaternion(turn).add(chest)
      const clav=rest[s+'clavicle'].clone().sub(restChest).multiply(shoulderScale).applyQuaternion(turn).add(chest)
      const fist=arm?world(arm.fist):plus(shoulder,side*.094,-.48,.31)
      const support=fall?.arms[hero?1-i:i]
      if(support)fist.copy(localPoint(support.fist,hero))
      const length=shoulder.distanceTo(fist)
      const advance=T.MathUtils.smoothstep(fist.z-shoulder.z,.312,.796)
      const elevation=T.MathUtils.smoothstep(fist.y-shoulder.y,-.255,.253)
      const reach=advanceShoulder(shoulder,side,length)
      clav.x-=.012*side*reach
      clav.z+=.021*reach
      if(arm?.glide){
        const shift=vec(...arm.glide).applyQuaternion(turn)
        shoulder.add(shift)
        clav.addScaledVector(shift,.21)
      }
      if(support)shoulder.lerp(localPoint(support.shoulder,hero),down)
      const bare=hero&&arm?.hand
      const hand=bare?(hands[i]??=openHand(root,side)):hands[i]
      const mark=hand&&(bare?.wrist||bare?.atWrist)
      const elbow=measured===1&&arm?world(arm.elbow):joint(shoulder,fist,mark?.39:.447*(1+.8*extra),arm?.pole?vec(...arm.pole):vec(side*(.35+(arm?.flare||0)),-1,.12))
      if(measured&&measured<1&&arm)elbow.lerp(world(arm.elbow),measured)
      if(support)elbow.lerp(localPoint(support.elbow,hero),down)
      if(!hero&&arm?.brace&&!down){
        // Bend toward the protecting forearm, preserving both limb lengths.
        const axis=fist.clone().sub(shoulder).normalize()
        const mid=shoulder.clone().lerp(fist,.5)
        const radius=elbow.distanceTo(mid)
        const bend=world(arm.elbow).sub(mid)
        bend.addScaledVector(axis,-bend.dot(axis)).setLength(radius)
        elbow.sub(mid).lerp(bend,.74*arm.brace).setLength(radius).add(mid)
      }
      const d=fist.clone().sub(elbow).normalize()
      const wrist=wrists[i].copy(fist).addScaledVector(d,mark?0:-.115)
      segment(k,rest[s+'clavicle'],rest[s+'shoulder'],clav,shoulder,null,1+.71*bulk)
      const upper=segment(k+1,rest[s+'shoulder'],rest[s+'elbow'],shoulder,elbow,null,1+.78*bulk)
      segment(k+2,rest[s+'elbow'],rest[s+'hand'],elbow,wrist,upper,1+.58*bulk)
      contract(i,(1-down)*(.76*advance+.24*elevation),newSkin,upper,d,undefined,bones[k+1].matrix,bones[k+2].matrix)
      bones[k+3].matrix.copy(bones[k+2].matrix);bones[k+3].matrixWorldNeedsUpdate=true
      const m=gloves[i]
      const impact=hero?(f.bag?.impact||f.duel?.last):f.duel.homeHit
      const age=impact?f.frame-impact.frame+phase:999
      const compression=clamp(Math.max(arm?.compression||0,
        impact?.side===side*(hero?-1:1)?(impact.force??impact.power/1.55)*Math.exp(-age*.24):0),0,1)
      const pad=hero&&f.bag?.squeeze?f.bag.squeeze(-side):arm?.pad??compression
      poseMitt(m,fist,d,-side,pad)
      m.visible=!(hand&&bare)
      if(hand){
        hand.actor.visible=!!bare
        if(bare)hand.pose(wrist,d,bare,look.skin,bulk)
      }
      if(cima)m.scale.multiplyScalar(1+.21*bulk)
      if(rays.enabled){
        rays.mitt(m,hero?1:2)
        rays.local(root,elbow,wrist,.074)
        rays.local(root,shoulder,elbow,.092)
        const {leg,boot}=hips.legs[i]
        rays.local(trunks,leg.position,leg.userData.knee,.117)
        rays.local(trunks,leg.userData.knee,boot.position,.087,4)
      }
    }
  }
  const contacts=[...feet,...gloves,...hips.legs.map(l=>l.kneeContact),trunks,backContact]
  return {pose,root,body,padSurface,focusPoint,padPoint,contacts,wrists,hands,scan}
}
