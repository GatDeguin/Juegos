import * as T from 'three'
import {prop,leather} from './props.js'
import {boxingArm,skinMaterial,gloveFrame} from './boxing-arm.js'
import {ringWorld} from './vision/ring.mjs'
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=vec(0,1,0),one=vec(1,1,1),unit=.159
const clamp=T.MathUtils.clamp
const qRot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const material=(color,roughness=.54)=>new T.MeshStandardMaterial({color,roughness})
const plus=(v,x,y,z)=>v.clone().add(vec(x,y,z))
const joint=(from,to,distance,bend)=>{
  const a=to.clone().sub(from),length=a.length()
  a.normalize()
  const normal=bend.addScaledVector(a,-a.dot(bend)).normalize()
  return from.clone().lerp(to,.5).addScaledVector(normal,Math.sqrt(Math.max(.0015,distance**2-length**2*.25)))
}
let pack
function data(){
  if(pack)return pack
  const bytes=Uint8Array.from(atob(RING_MESH),x=>x.charCodeAt(0)),view=new DataView(bytes.buffer)
  const size=view.getUint32(0,true)
  const {parts,joints}=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+size)))
  const g={},map={}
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
    const tex=map[k]=new T.TextureLoader().load(RING_SKIN[k])
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  }
  const rest={}
  for(const [k,p] of Object.entries(joints))rest[k]=vec(...p).multiplyScalar(unit)
  return pack={g,map,rest}
}
function mesh(root,g,m){
  const obj=new T.Mesh(g,m)
  root.add(obj);obj.castShadow=true;obj.receiveShadow=true
  return obj
}
function barrel(root,profile,m,sides=32){
  return mesh(root,new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),sides),m)
}
const kit=[0x751c16,0x115563,0x9b3b1a,0x254b65,0x832329,0x271935,0x11605b,0x59171c]
const skin=[0xffd7bc,0x75443a,0xdca783,0xf7cfb4,0xdca88c,0xbb806e,0xe2b09c,0x8e5541,0xffdbbe,0x905037,0xc98562,0xf6c797,0xc0896c,0xf1b588,0xc37d5b,0xf1cead,0xfad9c7,0xcda584]
let red
// Approximate the solid angle occupied by each padded fist. Use the
// skinned position: the shadows follow the cheeks through an impact.
function guardLight(mat){
  const centers=[vec(),vec(),vec(),vec()]
  mat.onBeforeCompile=shader=>{
    shader.uniforms.mitts={value:centers}
    shader.fragmentShader='uniform vec3 mitts[4];\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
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
      const fist=(i<2?own:opposing)?.arms[i%2]?.fist
      if(fist)centers[i].set(...ringWorld(fist))
      else centers[i].set(0,-20,0)
    }
  }
}
function mitt(opponent){
  if(!opponent)return prop()
  if(red)return red.clone()
  red=prop()
  for(const m of red.children){
    m.geometry=m.geometry.clone()
    const c=m.geometry.attributes.color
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
    for(let i=0;i<c.count;i++){
      const b=c.getZ(i),g=c.getY(i),r=c.getX(i)
      if(b>r*2)c.setXYZ(i,1.86*b,g*.34,r+.007)
    }
  }
  return red.clone()
}
function shorts(root,club,skinTone,feet){
  const black=material(0x07101b),gold=material(0xd3a859),cloth=material(club,.42)
  cloth.bumpMap=leather();cloth.bumpScale=.00041
  const waist=barrel(root,[[-.238,.105],[-.195,.196],[-.13,.238],[0,.236],[.132,.224]],cloth)
  waist.scale.set(1.115,1,1.29);waist.position.z=.041
  // Continuous belt with inset seams and gold piping. No coplanar layers.
  const belt=barrel(root,[[.002,.246],[.011,.246],[.018,.245],[.032,.243],
    [.035,.243],[.118,.236],[.125,.236],[.136,.235],[.146,.207],[.128,.181],[.099,.131]],black)
  belt.scale.set(1.14,1,1.29);belt.position.z=.041
  const indices=belt.geometry.index.array,leatherBand=[],trim=[]
  for(let j=0;j<indices.length;j+=6){
    const row=j/6%10
    const dest=row===1||row===3||row===6?trim:leatherBand
    dest.push(...indices.subarray(j,j+6))
  }
  belt.geometry.setIndex(trim.concat(leatherBand))
  belt.geometry.addGroup(0,trim.length,1)
  belt.geometry.addGroup(trim.length,leatherBand.length,0)
  belt.material=[black,gold]
  gold.side=T.DoubleSide
  const legs=[-1,1].map(side=>{
    const leg=new T.Group();root.add(leg)
    cloth.side=T.DoubleSide
    const trunks=barrel(leg,[[-.457,.17],[-.435,.17],[-.39,.166],[-.235,.17],[-.16,.164],[-.039,.148],[.007,.107]],cloth,64)
    const pos=trunks.geometry.attributes.position
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),z=pos.getZ(j)
      const g=1+.047*Math.sin(11*Math.atan2(x,z)+6*pos.getY(j))
      pos.setXYZ(j,x*g,pos.getY(j),z*g)
    }
    trunks.geometry.computeVertexNormals()
    // The piping shares the pleated edge, including in deep knee bends.
    const geo=trunks.geometry
    const idx=geo.index.array,order=[],edge=[]
    for(let j=0;j<idx.length;j+=6){
      const dest=j%36?order:edge
      dest.push(...idx.subarray(j,j+6))
    }
    order.unshift(...edge)
    geo.setIndex(order);geo.clearGroups()
    geo.addGroup(0,edge.length,1);geo.addGroup(edge.length,order.length-edge.length,0)
    trunks.material=[cloth,gold]
    const shin=boxingArm(root,skinTone)
    const boot=barrel(root,[[-.073,.096],[.044,.101],[.16,.089],[.17,.095],[.188,.095],[.19,.026]],black)
    const foot=mesh(root,new T.SphereGeometry(1,28,16),black)
    foot.scale.set(.105,.083,.202)
    feet.push(foot)
    return {leg,shin,boot,side,foot}
  })
  return (hip,turn,stance,steps,down)=>{
    root.position.copy(hip);root.rotation.y=turn*.37
    for(const {leg,shin,boot,side,foot} of legs){
      const step=steps?.[side<0?0:1]
      const ankle=step?vec(step.x*1.58-hip.x,.121+step.lift-hip.y,1.46-step.z*1.58-hip.z).applyAxisAngle(up,-root.rotation.y):
        vec(side*.247,.121-hip.y,side*stance*.228)
      if(down)ankle.lerp(vec(side*.315,side<0?-.821:-.70,-.092).applyAxisAngle(up,-root.rotation.y),down)
      leg.position.set(side*.143,-.048,0)
      const knee=joint(leg.position,ankle,.424,vec(side*.31,0,1))
      shin(ankle,knee,leg.position)
      const delta=knee.clone().sub(leg.position)
      leg.scale.y=delta.length()/.604;leg.quaternion.setFromUnitVectors(up,delta.normalize().negate())
      delta.subVectors(ankle,knee).normalize()
      foot.position.copy(ankle);foot.position.z+=.081;foot.position.y-=.039
      boot.position.copy(ankle)
      boot.quaternion.setFromUnitVectors(up,delta.negate())
      foot.rotation.y=side*(.14+.27*down)
    }
  }
}
export function boxer(scene,hero){
  const {g,map,rest}=data()
  const root=new T.Group()
  root.name=hero?'Vega · cuadrilátero':'Rival · cuadrilátero'
  scene.add(root)
  root.rotation.order='YXZ'
  root.rotation.y=hero?Math.PI:0
  const bodyMat=new T.MeshStandardMaterial({map:map.body,roughness:.5,bumpMap:map.body,bumpScale:.0021,vertexColors:true})
  const shadeGloves=guardLight(bodyMat)
  const geo=g.body.clone(),pos=geo.attributes.position,resting=pos.array.slice()
  const rgb=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  geo.setAttribute('color',rgb)
  const lid=[],lips=[],cheeks=[],ribcage=[]
  const bell=(x,r)=>Math.exp(-((x/r)**2))
  for(let j=0;j<pos.count;j++){
    const x=Math.abs(pos.getX(j)/unit),y=pos.getY(j)/unit,z=pos.getZ(j)/unit
    if(z>1.315&&Math.abs(x-.304)<.212&&Math.abs(y-8.19)<.162)
      lid.push([j,bell(y-8.19,.109)*bell(x-.304,.25)])
    if(z>.92&&y>7.6&&y<8.15&&x>.17)cheeks.push([j,Math.sign(pos.getX(j)),bell(y-7.936,.19)*bell(x-.46,.19)])
    if(z>.9&&y>3&&y<5.76&&x<1.38)ribcage.push([j,bell(y-4.57,1.12)])
    if(z>1.08&&Math.abs(y-7.41)<.188&&x<.32)lips.push([j,bell(y-7.41,.084)*bell(x,.24)])
  }
  const skinColor=rgb.array.slice()
  function pigment(id){
    const beard=hero?.14:[.56,.19,.34,.61,.27,.48,.47,.83,.21,.37,.58,.13,.67,.33,.15,.14,.53,.65][id]
    for(let j=0;j<pos.count;j++){
      const x=Math.abs(resting[3*j]/unit),y=resting[3*j+1]/unit,z=resting[3*j+2]/unit
      const jaw=hero?.96:1.06+.13*Math.cos(1.78*id)
      const mass=hero?1.04:1+.095*Math.sin(id*1.17)+([5,7,11,17].includes(id)?.13:0)
      const nose=hero?0:.018*Math.sin(2.37*id)
      const face=z>.51&&y>6.83
      const shape=y>6.83?1+(jaw-1)*bell(y-7.32,.39):1+(mass-1)*bell(y-4.89,1.33)
      pos.setX(j,resting[j*3]*shape)
      if(face)pos.setZ(j,resting[j*3+2]+nose*bell(x,.125)*bell(y-7.81,.15))
      const stubble=face?clamp((7.23+x*.9-y)*6,0,1)*clamp((z-.51)*3,0,1):0
      const lip=face?bell(y-7.617,.055)*bell(x,.268):0
      const shade=1-.28*bell(y-6.85,.32)*bell(x,.58)-.18*bell(y-4.36-.045*x,.126)*bell(x-.68,.71)
        -.24*bell(y-2.09,.37)-.19*bell(x-1.52,.34)*bell(y-4.55,.56)
      const fleck=.976+.041*Math.sin(j*245.12)+.017*Math.cos(41*x+7*y)
      const socket=face?bell(y-8.16,.144)*bell(x-.315,.255):0
      const temples=face?bell(x-.68,.17)*bell(y-8.25,.39):0
      const jawline=face?bell(y-7.2,.25)*bell(x-.37,.39):0
      const shadow=fleck*shade*(1-beard*(stubble+lip*.88)*(.89+.12*Math.sin(j*145.23)))*
        (1-.42*socket-.18*temples-.23*jawline)
      const cheek=face?bell(y-7.92,.18)*bell(x-.395,.18):0
      const flush=face?.11*bell(y-7.73,.152)*bell(x,.098)+.092*bell(x-.746,.13)*bell(y-7.933,.24):0
      rgb.setXYZ(j,shadow,shadow*(1-.26*cheek-flush),shadow*(1-.21*cheek-flush*.84))
    }
    skinColor.set(rgb.array);rgb.needsUpdate=true
  }
  const body=new T.SkinnedMesh(geo,bodyMat)
  body.castShadow=true;body.receiveShadow=true;body.frustumCulled=false
  root.add(body)
  const bones=Array.from({length:14},()=>{
    const b=new T.Bone();b.matrixAutoUpdate=false;body.add(b);return b
  })
  body.bind(new T.Skeleton(bones))
  const cap=new T.Group();root.add(cap);cap.matrixAutoUpdate=false
  const strands={}
  for(const key of ['eyes','brow','crop1','crop2','crop4']){
    const eyes=key==='eyes'
    const mat=new T.MeshStandardMaterial({map:map[key],side:T.DoubleSide,roughness:eyes?.27:.69,
      color:eyes?0xe6d6c7:0x413433,alphaTest:eyes?.07:key==="brow"?.14:.35})
    const m=strands[key]=mesh(cap,g[key],mat);m.castShadow=false
    if(key==='brow'){
      // Retain fine coverage at the brow tips instead of a solid silhouette.
      mat.transparent=true;mat.opacity=.75;mat.depthWrite=false
      mat.alphaTest=.035;mat.forceSinglePass=true
    }
    if(eyes){
      m.receiveShadow=false
      mat.emissiveMap=map.eyes;mat.emissive.set(0x554c47)
      m.position.z=.0034;mat.roughness=.19
    }
  }
  const trunks=new T.Group();root.add(trunks)
  const skinTone=skinMaterial().clone()
  const pores=skinTone.map.clone()
  pores.colorSpace=T.NoColorSpace
  pores.wrapS=pores.wrapT=T.RepeatWrapping
  pores.repeat.set(5,5)
  pores.needsUpdate=true
  bodyMat.bumpMap=pores;bodyMat.bumpScale=.00054
  bodyMat.roughnessMap=pores
  const feet=[]
  const hips=shorts(trunks,hero?0x102a50:0x751d20,skinTone,feet)
  const gloves=[mitt(!hero),mitt(!hero)]
  for(const glove of gloves){
    glove.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
    root.add(glove)
  }
  const transform=(i,from,to,q,scale=one)=>{
    const bone=bones[i]
    bone.matrix.compose(to,q,scale)
    bone.matrix.setPosition(to.clone().sub(from.clone().multiply(scale).applyQuaternion(q)))
    bone.matrixWorldNeedsUpdate=true
  }
  const segment=(i,start,end,a,b)=>{
    const u=end.clone().sub(start),d=b.clone().sub(a)
    const k=clamp(d.length()/u.length(),.46,1.84)
    const q=new T.Quaternion().setFromUnitVectors(u.normalize(),d.normalize())
    // Stretch only along the bone axis, so the elbow and wrist retain volume.
    const scale=new T.Matrix4().makeScale(1,1,1),e=scale.elements
    for(let l=0;l<3;l++)for(let j=0;j<3;j++)e[l*4+j]+=(k-1)*u.getComponent(l)*u.getComponent(j)
    bones[i].matrix.makeRotationFromQuaternion(q).multiply(scale)
    bones[i].matrix.setPosition(a.clone().sub(start.clone().applyMatrix4(bones[i].matrix)))
    bones[i].matrixWorldNeedsUpdate=true
  }
  const world=p=>{
    const [x,y,z]=ringWorld(p)
    return hero?vec(-x,y,-z):vec(x,y,z)
  }
  let previous=-99
  function pose(p,f){
    root.visible=!!p
    if(!p)return
    const id=hero?-1:f.opts.rival,who=hero?f.player:f.enemy
    shadeGloves(p,hero?f.ring?.foe:f.ring?.player)
    const newSkin=id!==previous
    if(newSkin){
      previous=id; pigment(id)
      bodyMat.color.set(hero?0xdeb598:skin[id])
      bodyMat.color.multiply(new T.Color(.83,.955,1.03))
      skinTone.color.set(hero?0xdeb598:skin[id]).multiply(new T.Color(.82,1.1,1.21))
      const style=hero?2:[1,4,2,1,2,0,4,0,1,4,2,1,4,1,2,4,1,0][id]
      for(const n of [1,2,4])strands['crop'+n].visible=style===n
      trunks.children[0].material.color.set(hero?0x0e3062:kit[id%kit.length])
    }
    const hit=hero?f.duel.homeHit:f.duel.last
    const age=hit?f.frame-hit.frame:1000
    const close=hit?.high&&!hit.blocked&&age<9
    const h=p.face||[0,0,0]
    const gaze=hero?0:clamp(((f.ring?.player.head[0]||0)-p.head[0])*.014,-.005,.005)
    strands.eyes.position.x=gaze-.003*h[1]
    strands.eyes.position.y=-.0011+.001*Math.sin(f.frame*.089)
    const blink=close?Math.sin(Math.PI*age/9):Math.max(0,1-Math.abs((f.frame+61+id*49)%241-4)/4)
    for(const [i,k] of lid)pos.setY(i,resting[i*3+1]+(8.183*unit-resting[i*3+1])*k*blink*1.56)
    const tired=1-who.stamina/100
    strands.brow.position.y=-.0018*blink-.0012*tired+.00065*Math.sin(f.frame*.073+id)
    const strain=(.00077+.0034*tired)*(1+.55*Math.cos(f.frame*.092))+(close?.0038:0)
    for(const [i,k] of lips)pos.setY(i,resting[i*3+1]-k*strain)
    const pulse=Math.sin(.073*f.frame+id)*(.0034+tired*.0051)
    for(const [j,k] of ribcage)pos.setZ(j,resting[j*3+2]+pulse*k)
    const shock=hit?.high&&!hit.blocked?hit.force*Math.exp(-age*.058):0
    for(const [j,side,k] of cheeks){
      const tint=k*(.23*(1-who.hp/who.maxHp)+.42*shock*(side===hit?.side))
      rgb.setXYZ(j,skinColor[j*3],skinColor[j*3+1]*(1-tint),skinColor[j*3+2]*(1-.84*tint))
    }
    if(newSkin)rgb.clearUpdateRanges()
    else if(cheeks.length){
      rgb.clearUpdateRanges()
      const start=cheeks[0][0],end=cheeks[cheeks.length-1][0]+1
      rgb.addUpdateRange(start*3,(end-start)*3)
    }
    rgb.needsUpdate=true;pos.needsUpdate=true
    bodyMat.roughness=.984-.168*tired-.057*(1-who.hp/who.maxHp)
    const hip=world(p.hip),chest=world(p.chest),face=world(p.head)
    const yaw=hero?(f.ring?Math.asin(clamp(p.yaw,-.85,.85)):p.yaw):-p.yaw
    const lean=clamp((hip.x-chest.x)*1.3,-.48,.48)
    const turn=qRot(.056+(p.fold||0),yaw,lean)
    const orient=qRot(.085+h[0]+(close?.046:0),h[1]+yaw*.22-.45*face.x,h[2]+lean*.32)
    const headScale=vec(hero?1.02:1.045+.023*(id%5),1.034,1.044)
    const pivot=rest.pelvis
    transform(0,pivot,hip,qRot(0,yaw*.37,0))
    transform(1,pivot,hip,qRot(.03,yaw*.48,lean*.6))
    const mid=hip.clone().lerp(chest,.56)
    transform(2,rest['spine-2'],mid,qRot(.08,yaw*.74,lean))
    const restChest=rest['l-shoulder'].clone();restChest.x=0
    transform(3,restChest,chest,turn)
    const neck=rest.neck.clone().sub(restChest).applyQuaternion(turn).add(chest)
    segment(4,rest.neck,rest.face,neck,face)
    transform(5,rest.face,face,orient,headScale)
    cap.matrix.copy(bones[5].matrix);cap.matrixWorldNeedsUpdate=true
    const fall=who.action==='down'?T.MathUtils.smoothstep(who.t,1,37):0
    // Land around the pelvis instead of rotating around the scene origin.
    const rise=f.state==='count'?T.MathUtils.smoothstep(f.rise,.65,1):0
    const down=fall*(1-rise)
    hips(hip,yaw,hero?1:f.duel.lead,hero?null:p.steps,down)
    root.rotation.x=-down*1.492
    root.rotation.z=down*.066*(hit?.side||1)
    const pivotWorld=hip.clone().applyQuaternion(root.quaternion)
    root.position.set(hip.x*(hero?-1:1),T.MathUtils.lerp(hip.y,.275,down),
      (hero?-1:1)*(hip.z-.65*down)).sub(pivotWorld)
    for(let i=0;i<2;i++){
      const side=i?1:-1,k=i?10:6,s=i?'l-':'r-',arm=p.arms[hero?1-i:i]
      const shoulder=rest[s+'shoulder'].clone().sub(restChest).applyQuaternion(turn).add(chest)
      const clav=rest[s+'clavicle'].clone().sub(restChest).applyQuaternion(turn).add(chest)
      const fist=arm?world(arm.fist):plus(shoulder,side*.094,-.48,.31)
      if(down){
        const rest=plus(shoulder,side*.463,-.485,0)
        // Settle the palm on the canvas in world space as the back rolls onto it.
        const q=root.quaternion
        rest.applyQuaternion(q)
        rest.y=T.MathUtils.lerp(rest.y,.144-root.position.y,T.MathUtils.smoothstep(down,.63,1))
        fist.lerp(rest.applyQuaternion(q.clone().invert()),down)
      }
      const length=shoulder.distanceTo(fist)
      shoulder.z+=clamp(length-.81,0,.148)
      const elbow=hero&&f.ring&&arm&&!down?world(arm.elbow):joint(shoulder,fist,.447,vec(side*(.35+(arm?.flare||0)+down*.6),-1,.12-down*.77))
      const d=fist.clone().sub(elbow).normalize()
      const wrist=fist.clone().addScaledVector(d,-.115)
      segment(k,rest[s+'clavicle'],rest[s+'shoulder'],clav,shoulder)
      segment(k+1,rest[s+'shoulder'],rest[s+'elbow'],shoulder,elbow)
      segment(k+2,rest[s+'elbow'],rest[s+'hand'],elbow,wrist)
      bones[k+3].matrix.copy(bones[k+2].matrix);bones[k+3].matrixWorldNeedsUpdate=true
      const m=gloves[i]
      m.position.copy(fist).addScaledVector(d,-.066)
      // In fighter-local space the camera faces the model. Screen left
      // is the anatomical right glove, including when Vega turns around.
      gloveFrame(m.quaternion,d,-side,true)
      const compression=arm?.compression||0
      m.scale.set(-side*(1.53+compression*.12),1.34-compression*.18,1.56)
    }
  }
  return {pose,root,contacts:[...feet,...gloves]}
}
