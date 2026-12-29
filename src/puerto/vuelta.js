// The title has its own clock. Replaying a chapter, getting photographed or
// being interrupted here can never land another punch or rescore the bout.
import * as T from 'three'
import {cinturon} from './cinturon.js'

import {paperShower,flutter} from '../vision/serpentinas.mjs'

const {sin,cos}=Math
const curve=T.MathUtils.smoothstep
const occasions=[.46,3.06,5.47,7.22]
const voices=[
  [0,'cheer',.24,.94,-.12,3.74],[.88,'claps',.17,.91,.4,1.46],
  [1.54,'whistle',.111,1.08,-.68,2.37],[2.7,'cheer',.33,1.09,.33,3.27],
  [3.27,'claps',.24,1.05,-.46,1.37],[4.19,'claps',.18,.84,.7,1.73],
  [5.36,'cheer',.28,.9,-.26,2.59],[6.05,'claps',.15,.99,.37,1.49],
  [6.63,'whistle',.092,.96,-.62,1.37]
]
export function award(api,options,tag){
  const reduced=api.still(),duration=reduced?4.1:8.56
  const seats={opts:{mode:'campaign',rival:17,seed:1818},state:'fight',frame:0,duel:{}}
  let cue=0,instant=0,bus=null,mixer=null
  const tick=(t,paused)=>{
    seats.frame=t*60
    const rise=reduced?1:curve(t,2.31,2.71)*(1-curve(t,7.83,8.35))
    tag.style.opacity=rise
    tag.style.transform='translateY('+((1-rise)*.81)+'em)'
    if(paused)return
    const sound=api.volume()&&api.effects()
    if(!mixer&&sound){
      mixer=api.audioEngine()?.club
      if(mixer){
        bus={voices:new Set(),bus:mixer.ctx.createGain()}
        bus.bus.connect(mixer.focus)
      }
    }
    const now=mixer?.ctx.currentTime
    while(cue<voices.length&&t>=voices[cue][0]){
      const [at,clip,vol,tune,x,tail]=voices[cue++]
      if(mixer&&sound&&t-at<.32)mixer.sample(clip,now,vol,tune,x,tail,0,bus)
    }
    if(instant<occasions.length&&t>=occasions[instant]){
      const frame=Math.round(60*occasions[instant++])
      seats.duel.last={force:1.06,frame}
      if(mixer&&sound&&api.flash()&&api.quality()&&options.cinematic&&!reduced)
        mixer.material('shutter',now+.05,.047,1.02-.041*instant,instant%2?.63:-.59,0,bus)
    }
  }
  return {duration,seats,tick,finish(){
    if(!bus)return
    const now=mixer.ctx.currentTime,g=bus.bus.gain
    g.setTargetAtTime(0,now,.021)
    for(const voice of bus.voices)voice.stop(now+.131)
  }}
}

// Separate ribbons tumble and settle on the canvas. All positions come
// from take time, not accumulated dt, so the pause control freezes them.
function streamers(){
  const count=332,shape=new T.PlaneGeometry(1,1,1,6)
  const a=shape.attributes.position
  for(let i=0;i<a.count;i++){
    const y=a.getY(i)
    a.setZ(i,.098*Math.sin(y*5.17)+.22*a.getX(i)*y)
  }
  shape.computeVertexNormals()
  // Give the depth pass the same two sides as the colour pass.
  const indices=Array.from(shape.index.array)
  shape.setIndex(indices.concat(indices.slice().reverse()))
  const surface=new T.MeshStandardMaterial({metalness:.35,roughness:.316})
  surface.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nif(dot(normal,vViewPosition)<0.)normal=-normal;')
      .replace('#include <opaque_fragment>',`
       #if NUM_DIR_LIGHTS > 0
         for(int k=0;k<NUM_DIR_LIGHTS;k++){
           float backlight=max(0.,-dot(normal,directionalLights[k].direction));
           outgoingLight+=diffuseColor.rgb*directionalLights[k].color*(.036+.102*backlight);
         }
       #endif
       #include <opaque_fragment>`)
  }
  const bits=new T.InstancedMesh(shape,surface,count),dummy=new T.Object3D()
  bits.instanceMatrix.setUsage(T.DynamicDrawUsage)
  bits.name='Papel picado · Liga local'
  bits.frustumCulled=false
  bits.userData.portrait=true
  const tones=[0xffb332,0xf0a828,0xffe599,0xe5e7ea,0x197fcb,0xebe8df].map(x=>new T.Color(x))
  const data=paperShower(count),pos={}
  bits.setColorAt(0,tones[0])
  bits.instanceColor.setUsage(T.DynamicDrawUsage)
  const draw=(t,quality)=>{
    let used=0
    const max=quality>1?count:quality?210:72
    for(let i=0;i<max;i++){
      const p=data[i]
      if(!flutter(p,t,pos))continue
      dummy.position.set(pos.x,pos.y,pos.z)
      dummy.scale.set(p.w,p.l,p.l)
      dummy.rotation.set(pos.pitch,pos.yaw,pos.roll,'YXZ')
      dummy.updateMatrix()
      bits.setColorAt(used,tones[i%tones.length])
      bits.setMatrixAt(used++,dummy.matrix)
    }
    bits.count=used
    bits.instanceMatrix.needsUpdate=bits.instanceColor.needsUpdate=true
  }
  return {bits,draw}
}

export function victory(scene,rays){
  const belt=cinturon(rays),{bits,draw}=streamers()
  scene.add(bits)
  // Fit the leather to the full elastic, including the stitched chevron.
  // The front recedes towards the abdomen. Keep the clasp centred on the
  // back without pitching the large face plate through the lower piping.
  belt.matrixAutoUpdate=false
  belt.matrix.set(1.059,0,0,0, 0,1,0,.093, 0,-.08,1.002,.0345, 0,0,0,1)
  belt.matrixWorldNeedsUpdate=true
  return (w,actor,cut,reduced,quality)=>{
    const active=!!cut?.award
    belt.visible=active
    bits.visible=active&&!reduced
    if(!active)return
    const t=reduced?4.6:cut.t,c=w.camera
    const hips=actor.contacts[6]
    if(belt.parent!==hips)hips.add(belt)
    if(bits.visible)draw(t,quality)
    // The initial dolly tracks the actual pelvis, then pulls back under
    // the top rope to include the fists, Inés and the first rows.
    const detail=belt.localToWorld(new T.Vector3(0,0,.25))
    const wide=curve(t,1.22,3.5),late=curve(t,4.08,8.53)
    const target=new T.Vector3(-.02-.114*late,1.537+.021*sin(t*1.4),.046)
    const angle=.21-.34*curve(t,0,2.02)
    c.clearViewOffset()
    c.position.set(detail.x+.7*sin(angle),detail.y+.063,detail.z+.7*cos(angle))
    const close=curve(t,5.84,7.58)*wide
    const room=new T.Vector3(.43-.88*late,1.105+.42*late,2.79-.32*late)
    target.lerp(new T.Vector3(-.196,1.63,-.003),close)
    room.lerp(new T.Vector3(-.201,1.625,1.49),close)
    c.position.lerp(room,wide)
    const field=24+(19.7+3.7*late-11.8*close)*wide
    const zoom=Math.min(1,c.aspect/(1.66-.427*wide+.388*close))
    c.fov=2*Math.atan(Math.tan(field*Math.PI/360)/zoom)*180/Math.PI
    c.lookAt(detail.lerp(target,wide))
    c.userData.focusDistance=c.position.distanceTo(detail)-.097*wide
    c.userData.aperture=2.43-.99*wide
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
}
