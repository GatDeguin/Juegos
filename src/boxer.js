import * as T from 'three'
import {gnmRetarget} from './gnm/gestos.js'
import {facialResponse} from './face-impact.js'
import {damageSkin} from './face-damage.js'
import {rivalSkin} from './rival-skin.js'
import {groom} from './boxing-hair.js'
import {wardrobe} from './boxing-wardrobe.js'
import {uniform,dressLeg} from './ring-kit.js'
import {prop} from './props.js'
import {boxingArm,skinMaterial,gloveFrame} from './boxing-arm.js'
import {ringWorld} from './vision/ring.mjs'
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const up=vec(0,1,0),one=vec(1,1,1),unit=.159
const clamp=T.MathUtils.clamp
const qRot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'))
const plus=(v,x,y,z)=>v.clone().add(vec(x,y,z))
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
  softenElbow(g.body,rest,'r-',7)
  softenElbow(g.body,rest,'l-',11)
  return pack={g,map,rest}
}
function mesh(root,g,m){
  const obj=new T.Mesh(g,m)
  root.add(obj);obj.castShadow=true;obj.receiveShadow=true
  return obj
}
const kit=[0x751c16,0x115563,0x9b3b1a,0x254b65,0x20678b,0x271935,0x11605b,0x59171c]
const skin=[0xffd7bc,0x75443a,0xdca783,0xf7cfb4,0xdca88c,0xbb806e,0xe2b09c,0x8e5541,0xffdbbe,0x905037,0xc98562,0xf6c797,0xc0896c,0xf1b588,0xc37d5b,0xf1cead,0xfad9c7,0xcda584]
// Approximate the solid angle occupied by each padded fist. Use the
// skinned position: the shadows follow the cheeks through an impact.
function guardLight(mat,rival){
  const centers=[vec(),vec(),vec(),vec()]
  mat.onBeforeCompile=shader=>{
    shader.uniforms.mitts={value:centers}
    // Bind-space grain follows the skin through head rotations and the blink.
    shader.vertexShader='attribute vec3 atlasPoint; varying vec3 vBody;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBody=atlasPoint;')
    shader.fragmentShader='uniform vec3 mitts[4]; varying vec3 vBody;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',rival?'#include <roughnessmap_fragment>':`#include <roughnessmap_fragment>
        vec3 h=vBody/.159;
        vec2 l=vec2(abs(h.x),h.y);
        vec2 seed=(h.xy+h.z*vec2(.617,.764))*vec2(.29,.26);
        vec2 grain=texture2D(roughnessMap,seed).rg;
        float cheek=1.-smoothstep(.09,.39,length(l-vec2(.42,7.99)));
        float jaw=(1.-smoothstep(7.12,7.57,h.y-.39*l.x))*smoothstep(6.78,7.08,h.y)*smoothstep(.44,1.14,h.z);
        float litFace=smoothstep(.58,1.09,h.z);
        float brow=(1.-smoothstep(.1,.49,length(l-vec2(.26,8.57))))*litFace;
        float sweat=clamp(.27*cheek*litFace+.38*brow+.15*smoothstep(4.4,5.55,h.y)*(1.-smoothstep(6.,6.9,h.y)),0.,1.);
        roughnessFactor=clamp(roughnessFactor+.115-sweat+.23*(grain.r-.50),.31,.96);
        vec2 mottling=texture2D(roughnessMap,seed*.27+vec2(.24,.27)).rg;
        float flecks=smoothstep(.63,.79,grain.g)*litFace;
        diffuseColor.rgb*=.76+.26*grain.r+.195*mottling.g;
        diffuseColor.rgb*=vec3(1.,1.-.10*flecks,1.-.16*flecks);
        roughnessFactor=clamp(roughnessFactor-.17*flecks-.058*brow,.28,.96);
        diffuseColor.rgb*=1.-jaw*vec3(.36,.26,.19)*smoothstep(.43,.62,grain.g);
        diffuseColor.rgb*=vec3(1.,1.-.067*cheek,1.-.04*cheek);
      `).replace(
      '#include <opaque_fragment>',`
      float lightAccess=1.0;
      for(int i=0;i<4;i++){
        vec3 gap=(viewMatrix*vec4(mitts[i],1.)).xyz+vViewPosition;
        float dist2=max(.018,dot(gap,gap));
        float facing=clamp(dot(normal,gap)*inversesqrt(dist2),0.,1.);
        lightAccess*=1.-facing*min(.54,.011/dist2);
      }
      outgoingLight*=mix(vec3(.11,.055,.039),vec3(1.),lightAccess);
      ${rival?'':`
      float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
      // Approximate shallow skin scattering. More long wavelengths reach
      // the terminator, especially at grazing angles on thin tissue.
      #if NUM_DIR_LIGHTS > 0
        vec3 key=directionalLights[0].direction;
        float nl=dot(normal,key);
        float wrap=max((nl+.37)/1.37,0.)-max(nl,0.);
        float transmit=pow(max(0.,dot(-key,normalize(vViewPosition))),3.)*rim;
        outgoingLight+=directionalLights[0].color*diffuseColor.rgb*
          vec3(.21,.059,.029)*(wrap+.38*transmit)*lightAccess;
      #endif
      outgoingLight+=diffuseColor.rgb*vec3(.32,.107,.061)*rim*lightAccess;`}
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
function shorts(root,club,skinTone,feet,hero){
  const outfit=uniform(club)
  outfit.attach(root,'Cintura')
  const legs=[-1,1].map(side=>{
    const leg=outfit.attach(root,'Satin',side)
    const shin=boxingArm(root,skinTone)
    const boot=outfit.attach(root,'Bota',side)
    const foot=new T.Object3D()
    boot.add(foot);foot.position.set(0,-.04,.081)
    feet.push(foot)
    return {leg,shin,boot,side}
  })
  const update=(hip,turn,stance,steps,down,frame)=>{
    root.position.copy(hip);root.rotation.y=turn*.37
    for(const {leg,shin,boot,side} of legs){
      const step=steps?.[side<0?0:1]
      const sign=hero?-1:1
      const ankle=step?vec(sign*step.x*1.58-hip.x,.121+step.lift-hip.y,sign*(1.46-step.z*1.58)-hip.z).applyAxisAngle(up,-root.rotation.y):
        vec(side*.247,.121-hip.y,side*stance*.228)
      if(down)ankle.lerp(vec(side*.315,side<0?-.821:-.70,-.092).applyAxisAngle(up,-root.rotation.y),down)
      leg.position.set(side*.143,-.048,0)
      const knee=joint(leg.position,ankle,.426,vec(side*.45,0,1))
      leg.userData.knee=knee
      const delta=knee.clone().sub(leg.position)
      const lower=ankle.clone().sub(knee).normalize()
      boot.position.copy(ankle)
      boot.rotation.y=side*(.14+.27*down)
      dressLeg(leg,boot,delta,lower,side,frame,step?.lift||0)
      shin(ankle,knee,leg.position,leg.userData.cuff)
    }
  }
  update.legs=legs
  update.recolor=outfit.recolor
  return update
}
export function boxer(scene,hero,rays){
  const {g,map,rest}=data()
  const root=new T.Group()
  root.name=hero?'Vega · cuadrilátero':'Rival · cuadrilátero'
  scene.add(root)
  root.rotation.order='YXZ'
  root.rotation.y=hero?Math.PI:0
  const bodyMat=new T.MeshStandardMaterial({map:map.body,roughness:.5,bumpMap:map.body,bumpScale:.0021,vertexColors:true})
  const shadeGloves=guardLight(bodyMat,!hero)
  const geo=g.body.clone(),pos=geo.attributes.position,resting=pos.array.slice()
  const rgb=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  geo.setAttribute('color',rgb)
  geo.setAttribute('atlasPoint',new T.BufferAttribute(resting,3))
  const lid=[],lips=[],ribcage=[],jawMotion=[]
  const bell=(x,r)=>Math.exp(-((x/r)**2))
  for(let j=0;j<pos.count;j++){
    const x=Math.abs(pos.getX(j)/unit),y=pos.getY(j)/unit,z=pos.getZ(j)/unit
    if(z>1.28&&Math.abs(x-.304)<.212&&Math.abs(y-8.19)<.175)
      lid.push([j,bell(y-8.19,.14)*bell(x-.304,.25)])
    if(y>6.81&&y<7.44&&z>.71)jawMotion.push([j,bell(y-7.22,.24)*bell(x,.52)])
    if(z>.43&&y>2.75&&y<6.18&&x<1.57){
      const mask=T.MathUtils.smoothstep(z,.43,.96)*T.MathUtils.smoothstep(y,2.75,3.32)*
        (1-T.MathUtils.smoothstep(y,5.62,6.18))*(1-T.MathUtils.smoothstep(x,1.22,1.57))
      const n=geo.attributes.normal
      ribcage.push([j,mask*bell(y-4.57,1.12),mask,n.getX(j),n.getY(j),n.getZ(j)])
    }
    if(z>1.08&&Math.abs(y-7.41)<.188&&x<.32)lips.push([j,bell(y-7.41,.084)*bell(x,.24)])
  }
  function pigment(id){
    const beard=hero?.14:[.56,.19,.34,.61,.27,.48,.47,.83,.21,.37,.58,.13,.67,.33,.15,.14,.53,.65][id]
    for(let j=0;j<pos.count;j++){
      const x=Math.abs(resting[3*j]/unit),y=resting[3*j+1]/unit,z=resting[3*j+2]/unit
      const jaw=hero?.96:1.06+.13*Math.cos(1.78*id)
      const mass=hero?1.04:1+.095*Math.sin(id*1.17)+([5,7,11,17].includes(id)?.13:0)
      const nose=hero?0:.018*Math.sin(2.37*id)
      const face=z>.51&&y>6.83
      const shape=y>6.83?1+.56*(jaw-1)*bell(y-7.32,.39):1+(mass-1)*bell(y-4.89,1.33)
      const spine=z<0?bell(x,.137)*bell(y-4.82,1.56):0
      const blade=z<0?bell(x-.89,.49)*bell(y-5.16,.64):0
      const collar=z>.47?bell(y-5.69+.08*x,.084)*bell(x-.77,.62):0
      const neckShade=bell(y-6.55,.29)*bell(x,.71)
      const temple=face?bell(y-8.27,.125)*bell(x-.31,.22):0
      const smile=face?bell(x-.184-.55*(7.72-y),.045)*bell(y-7.58,.142):0
      pos.setX(j,resting[j*3]*shape)
      pos.setZ(j,resting[j*3+2]+.011*spine-.011*blade+.006*collar+(face?nose*bell(x,.125)*bell(y-7.81,.15):0))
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
    rgb.needsUpdate=true
  }
  gnmRetarget(geo,[0,8.19*unit,1.28*unit],[1.55,1.72],[
    ['focus',.78],['strain',.7],['breath',.43],['blink',.15]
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
  const strands={}
  for(const key of ['eyes','brow','crop1','crop2','crop4']){
    const eyes=key==='eyes'
    const mat=new T.MeshStandardMaterial({map:map[key],side:T.DoubleSide,roughness:eyes?.27:.69,
      color:eyes?0xe6d6c7:0x413433,alphaTest:eyes?.07:key==="brow"?.14:.35})
    const m=strands[key]=mesh(cap,g[key],mat);m.castShadow=false
    if(key.startsWith('crop')){
      mat.bumpMap=map[key];mat.bumpScale=.00047
      mat.color.set(0x302523);mat.roughness=.84
      m.add(groom(g[key],+key.at(-1)))
    }
    if(key==='brow'){
      // Retain fine coverage at the brow tips instead of a solid silhouette.
      mat.transparent=true;mat.opacity=.75;mat.depthWrite=false
      mat.alphaTest=.035;mat.forceSinglePass=true
    }
    if(eyes){
      m.receiveShadow=false
      mat.emissiveMap=map.eyes;mat.emissive.set(0x625853)
      m.position.z=.0034;mat.roughness=.19
    }
  }
  const trunks=new T.Group();root.add(trunks)
  const skinTone=skinMaterial().clone()
  const complexion=hero?null:rivalSkin(bodyMat,skinTone,tissue.state)
  if(hero){
    const pores=skinTone.map.clone()
    pores.colorSpace=T.NoColorSpace
    pores.wrapS=pores.wrapT=T.RepeatWrapping
    pores.repeat.set(5,5)
    pores.needsUpdate=true
    bodyMat.bumpMap=pores;bodyMat.bumpScale=.00054
    bodyMat.roughnessMap=pores
  }
  const paintDamage=damageSkin(bodyMat)
  const feet=[]
  const hips=shorts(trunks,hero?0x102a50:0x751d20,skinTone,feet,hero)
  const left=mitt(!hero),gloves=[left,left.clone()]
  const dress=hero?null:wardrobe(root,cap,strands,left)
  for(const glove of gloves){
    glove.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
    root.add(glove)
  }
  root.traverse(o=>rays.receive(o.material,['Cuero','Puno','Pulgar'].includes(o.name)))
  const chin=vec(),crown=vec(),waist=vec(),sternum=vec(),focusPoint=vec(),padPoint=vec()
  const transform=(i,from,to,q,scale=one)=>{
    const bone=bones[i]
    bone.matrix.compose(to,q,scale)
    bone.matrix.setPosition(to.clone().sub(from.clone().multiply(scale).applyQuaternion(q)))
    bone.matrixWorldNeedsUpdate=true
  }
  const segment=(i,start,end,a,b,parent=null)=>{
    const u=end.clone().sub(start),d=b.clone().sub(a)
    const k=clamp(d.length()/u.length(),.46,1.84)
    u.normalize();d.normalize()
    // Carry the humerus frame into the forearm before bending. Solving the
    // forearm from rest in isolation can turn the elbow almost inside out.
    const q=new T.Quaternion()
    if(parent)q.setFromUnitVectors(u.clone().applyQuaternion(parent),d).multiply(parent)
    else q.setFromUnitVectors(u,d)
    // Stretch only along the bone axis, so the elbow and wrist retain volume.
    const scale=new T.Matrix4().makeScale(1,1,1),e=scale.elements
    for(let l=0;l<3;l++)for(let j=0;j<3;j++)e[l*4+j]+=(k-1)*u.getComponent(l)*u.getComponent(j)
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
  function compress(hit,age,pulse){
    const n=geo.attributes.normal
    const amount=hit&&age>=0&&age<15?hit.weight*T.MathUtils.smoothstep(age,-.3,1.9)*
      Math.exp(-.158*Math.max(0,age-2))*Math.cos(.223*Math.max(0,age-3))*
      (1-T.MathUtils.smoothstep(age,10,15)):0
    const radius=.096+.0035*Math.min(age,10)
    const yaw=hit?.bodyYaw||0
    const cx=amount?clamp(1.58*(hit.offset[0]*Math.cos(yaw)-hit.offset[2]*Math.sin(yaw)),-.176,.176):0
    const cy=amount?clamp(rest['l-shoulder'].y+1.48*hit.offset[1],.533,.853):0
    for(const [i,k,mask,nx,ny,nz] of ribcage){
      let z=resting[3*i+2]+pulse*k
      if(amount){
        const x=resting[3*i]-cx,y=resting[3*i+1]-cy
        const u=(x*x+y*y)/(radius*radius)
        const pad=mask*.042*amount*Math.exp(-u)
        z-=pad*(1-.73*u)
        const slope=2*pad*(1.73-.73*u)/(radius*radius)
        const a=nx-slope*x*nz,b=ny-slope*y*nz
        const inv=1/Math.max(.001,Math.hypot(a,b,nz))
        n.setXYZ(i,a*inv,b*inv,nz*inv)
      }else if(dented)n.setXYZ(i,nx,ny,nz)
      pos.setZ(i,z)
    }
    if(dented||amount)n.needsUpdate=true
    dented=!!amount
  }
  function pose(p,f,phase=0,reduced=false){
    tissue.restore()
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
      if(hero)strands.crop1.visible=strands.crop4.visible=false
      else dress(id)
      hips.recolor(hero?0x0e3062:kit[id%kit.length])
    }
    const swelling=paintDamage(hero?f.duel?.homeDamage:f.duel.awayDamage,f.frame+phase)
    const hit=hero?f.duel?.homeHit:f.duel.last
    const age=hit?f.frame-hit.frame+phase:1000
    const close=hit?.high&&!hit.blocked&&age<9
    const h=p.face||[0,0,0]
    // Track the other fighter's upper body. The head has already turned
    // towards that point, so a second full turn of the iris looks cross-eyed.
    const opponent=f.ring?.player
    const offset=opponent?.head?.[0]??0
    const aim=hero?0:.68*offset+.32*(opponent?.chest?.[0]??offset)-p.head[0]
    const gaze=clamp(aim*.0055,-.0017,.0017)
    const rising=p.arms.some(a=>a&&a.fist[1]>p.head[1]-.08)
    const focus=clamp((f.ring?.player.head[1]??1.68)-p.head[1],-.35,.35)
    const fixating=rising||age<24||f.open>0||who.action==='wind'
    const dart=(fixating?.00015:.00064)*Math.tanh(5*Math.sin(.052*f.frame+id))
    strands.eyes.position.x=clamp(gaze-.0015*h[1]+dart,-.002,.002)
    strands.eyes.position.y=.0008+.006*focus+.00027*Math.sin(f.frame*.089)
    const squint=close&&!hero&&!reduced?
      T.MathUtils.smoothstep(age,0,1.1)*(1-T.MathUtils.smoothstep(age,4.9,9)):0
    const blink=close?Math.max(squint,Math.sin(Math.PI*age/9)):Math.max(0,1-Math.abs((f.frame+61+id*49)%241-4)/4)
    const gasp=hit?.weight&&age<23?Math.min(1,hit.weight)*Math.sin(Math.PI*age/23):0
    const flinch=Math.max(blink,.58*gasp,hit?.blocked&&age<14?.54*Math.sin(Math.PI*age/14):0)
    for(const [i,k] of lid){
      const side=resting[i*3]>0?1:0
      const narrow=swelling?Math.min(.57,.48*swelling[side]+.32*swelling[2+side]):0
      const closeLid=flinch*1.29+(rising?.31:.16)+narrow*(1-flinch)
      pos.setY(i,resting[i*3+1]+k*((8.183*unit-resting[i*3+1])*closeLid+strands.eyes.position.y*.58))
    }
    const tired=1-who.stamina/100
    strands.eyes.position.z=.0034-.013*squint
    strands.brow.position.y=-.0018*blink-.0012*tired+.00065*Math.sin(f.frame*.073+id)-.0037*squint
    const sideLoad=squint*clamp((hit?.offset?.[0]||0)/.077,-1,1)
    // Rotate about the bridge, not the origin at the base of the rig.
    const tilt=strands.brow.rotation.z=-.045*sideLoad
    strands.brow.position.x=1.325*Math.sin(tilt)
    strands.brow.position.y+=1.325*(1-Math.cos(tilt))-.0024*squint
    strands.brow.position.z=.0049*squint
    const strain=.006*(p.speech||0)+.0042*gasp+(.00077+.0034*tired)*(1+.55*Math.cos(f.frame*.092))+(close?.0038*(hero||reduced?1:blink):0)
    for(const [i,k] of lips)pos.setY(i,resting[i*3+1]-k*strain)
    const pulse=Math.sin(.073*f.frame+id)*(.0046+tired*.0061)
    for(const [i,k] of jawMotion)pos.setY(i,resting[i*3+1]-k*(strain*.83+Math.max(0,pulse)*.34))
    compress(!hero&&!reduced&&hit?.weight?hit:null,age,pulse)
    tissue.apply(reduced||hero?null:hit,age,swelling)
    const faceWeights=body.morphTargetInfluences
    faceWeights[0]=(fixating?.84:.31)*(1-.55*flinch)
    faceWeights[1]=clamp((reduced?0:squint+.7*gasp)+.32*tired,0,1)
    faceWeights[2]=clamp(strain*103,0,1)
    faceWeights[3]=flinch
    pos.needsUpdate=true
    if(complexion)complexion(id,tired,1-who.hp/who.maxHp,f.frame)
    else bodyMat.roughness=.941-.146*tired-.064*(1-who.hp/who.maxHp)
    const hip=world(p.hip),chest=world(p.chest),face=world(p.head)
    // The ring projection exaggerates vertical offsets around the eyes.
    // Restore the femur's share of standing height without shifting contact.
    hip.y+=clamp((chest.y-hip.y-.5)*.54,.035,.109)
    const yaw=hero?(f.ring?Math.asin(clamp(p.yaw,-.85,.85)):p.yaw):-p.yaw
    const lean=clamp((hip.x-chest.x)*1.3,-.48,.48)
    const turn=qRot(.056+(p.fold||0),yaw,lean)
    const focusTurn=hero?0:clamp(offset*.37,-.096,.096)
    const orient=qRot(.132+h[0]+(close?.061*(hero||reduced?1:blink):0)-.092*focus+.014*Math.sin(.081*f.frame),h[1]+yaw*.22-.45*face.x+focusTurn,h[2]+lean*.32+.023*Math.sin(.061*f.frame+id))
    if(squint&&hit.direction){
      const [dx,dy,dz]=hit.direction
      const k=squint*Math.min(1.35,hit.force)*(.48+.52*hit.square)
      const turn=T.MathUtils.smoothstep(age,.6,3.83)
      orient.multiply(qRot(-(.059*dz+.18*dy)*k,(.071+.319*turn)*dx*k,-.06*dx*k))
    }
    const headScale=vec(hero?1.02:1.045+.023*(id%5),1.034,1.044)
    const pivot=rest.pelvis
    transform(0,pivot,hip,qRot(0,yaw*.37,0))
    transform(1,pivot,hip,qRot(.03,yaw*.48,lean*.6))
    const mid=hip.clone().lerp(chest,.49)
    mid.add(vec(0,0,-.051).applyQuaternion(turn))
    transform(2,rest['spine-2'],mid,qRot(.08+.46*(p.fold||0),yaw*.74,lean))
    const restChest=rest['l-shoulder'].clone();restChest.x=0
    transform(3,restChest,chest,turn)
    const neck=rest.neck.clone().sub(restChest).applyQuaternion(turn).add(chest)
    segment(4,rest.neck,rest.face,neck,face)
    transform(5,rest.face,face,orient,headScale)
    cap.matrix.copy(bones[5].matrix);cap.matrixWorldNeedsUpdate=true
    const fall=who.action==='down'?T.MathUtils.smoothstep(who.t+phase,1,37):0
    // Land around the pelvis instead of rotating around the scene origin.
    const rise=f.state==='count'?T.MathUtils.smoothstep(f.rise,.65,1):0
    const down=fall*(1-rise)
    hips(hip,yaw,hero?1:f.duel.lead,hero?f.duel?.travel?.steps:p.steps,down,f.frame)
    root.rotation.x=-down*1.492
    root.rotation.z=down*.066*(hit?.side||1)
    const pivotWorld=hip.clone().applyQuaternion(root.quaternion)
    root.position.set(hip.x*(hero?-1:1),T.MathUtils.lerp(hip.y,.275,down),
      (hero?-1:1)*(hip.z-.65*down)).sub(pivotWorld)
    // The hip rotates through a knockdown. Follow the lowest point of
    // the deformed shoes so the support leg cannot go through the canvas.
    if(down){
      root.updateMatrixWorld(true)
      let lowest=0
      for(const foot of feet){
        const boot=foot.parent,e=boot.matrixWorld.elements,p=boot.geometry.attributes.position
        for(let j=0;j<p.count;j++)
          lowest=Math.min(lowest,e[1]*p.getX(j)+e[5]*p.getY(j)+e[9]*p.getZ(j)+e[13])
      }
      root.position.y-=lowest
      root.updateMatrixWorld(true)
    }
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
      const reach=clamp((length-.53)/.39,0,1)
      // The scapula glides around the ribcage as the fist crosses midline.
      shoulder.x-=side*(.011+.041*reach)
      shoulder.y+=.037*reach-.023
      shoulder.z+=.042*reach+clamp(length-.81,0,.117)
      clav.x-=.012*side*reach
      clav.z+=.021*reach
      const elbow=hero&&f.ring&&arm&&!down?world(arm.elbow):joint(shoulder,fist,.447,vec(side*(.35+(arm?.flare||0)+down*.6),-1,.12-down*.77))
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
      const wrist=fist.clone().addScaledVector(d,-.115)
      segment(k,rest[s+'clavicle'],rest[s+'shoulder'],clav,shoulder)
      const upper=segment(k+1,rest[s+'shoulder'],rest[s+'elbow'],shoulder,elbow)
      segment(k+2,rest[s+'elbow'],rest[s+'hand'],elbow,wrist,upper)
      bones[k+3].matrix.copy(bones[k+2].matrix);bones[k+3].matrixWorldNeedsUpdate=true
      const m=gloves[i]
      m.position.copy(fist).addScaledVector(d,-.066)
      // In fighter-local space the camera faces the model. Screen left
      // is the anatomical right glove, including when Vega turns around.
      gloveFrame(m.quaternion,d,-side,true)
      const impact=hero?(f.bag?.impact||f.duel?.last):f.duel.homeHit
      const age=impact?f.frame-impact.frame+phase:999
      const compression=clamp(Math.max(arm?.compression||0,
        impact?.side===side*(hero?-1:1)?(impact.force??impact.power/1.55)*Math.exp(-age*.24):0),0,1)
      const pad=arm?.pad??compression
      m.scale.set(-side*(1.53+pad*.15),1.34-pad*.254,1.56+.114*pad)
      m.position.addScaledVector(d,.015*pad)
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
  return {pose,root,focusPoint,padPoint,contacts:[...feet,...gloves]}
}
