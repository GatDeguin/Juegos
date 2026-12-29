import * as T from 'three'
import {ringWorld} from './vision/ring.mjs'
import {ribContact} from './vision/impact-replay.mjs'
import {ramp} from './vision/arm.mjs'

// Only the press row lights up. The points occupy seats behind the ring,
// so a fighter can occlude one and the camera has actual parallax.
export function pressRow(scene){
  const count=7,coords=new Float32Array(count*3),timing=new Float32Array(count*2)
  const geometry=new T.BufferGeometry()
  const p=new T.BufferAttribute(coords,3),s=new T.BufferAttribute(timing,2)
  geometry.setAttribute('position',p)
  geometry.setAttribute('bulb',s)
  const clock={value:0},size={value:1}
  const material=new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{u:clock,scale:size},
    vertexShader:`attribute vec2 bulb;
      uniform float u,scale;
      varying float power;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*pos;
        float delta=u-bulb.x;
        power=smoothstep(-.023,.0,delta)*(1.-smoothstep(.0,.102,delta));
        gl_PointSize=scale*bulb.y*min(1.3,7./max(1.,-pos.z));
      }`,
    fragmentShader:`varying float power;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float d=dot(uv,uv);
        if(d>.25||power<.003)discard;
        float ray=exp(-abs(uv.y)*96.)*exp(-abs(uv.x)*6.);
        float core=exp(-540.*d)+.44*exp(-89.*d);
        float glow=.168*exp(-19.*d);
        gl_FragColor=vec4(vec3(.61,.81,1.)*(core+ray*.51+glow),power);
        #include <colorspace_fragment>
      }`
  })
  const row=new T.Points(geometry,material)
  row.frustumCulled=false
  row.visible=false
  row.name='Pulso · Prensa'
  scene.add(row)
  let last
  const update=(shot,stage)=>{
    row.visible=!!shot
    if(!shot)return
    const {hit,angle}=shot
    if(hit!==last){
      last=hit
      const [x,y,z]=ringWorld(hit.point),dx=Math.sin(angle),dz=Math.cos(angle)
      const events=[.06,.105,.335,.35,.395,.699,.74]
      // A low angle looks up past the elbow. Pick the seats on the
      // striking side, not a screen overlay: the wrist can still eclipse
      // the lens bulbs. Keep each one fixed in the arena for the shot.
      const wing=[-.81,2.15,1.44,2.88,.59,2.33,1.12]
      const deck=shot.tracked?[1.57,1.39,1.32,1.48,1.18,1.63,1.44]:
        [.32,2.53,.19,2.21,.66,2.55,.26]
      for(let i=0;i<count;i++){
        const k=hit.high?((i*5)%7-3)*.99+(i%2?.18:-.25):hit.side*wing[i]
        const distance=6.3+(i%3)*(hit.high?.77:.29)
        const height=hit.high?Math.max(.55,y+(i%4)*.55-.63):y+deck[i]
        p.setXYZ(i,x-dx*distance+dz*k,height,z-dz*distance-dx*k)
        s.setXY(i,events[i],(i%3)*22+78)
      }
      p.needsUpdate=s.needsUpdate=true
    }
    clock.value=shot.u
    size.value=stage.renderer.domElement.height/720
  }
  update.points=row
  return update
}

// A short independently operable side camera. Aim between the knuckle and
// the moving contact patch. At the ribs stay below the protecting elbow.
export function insertCamera(camera,shot,actors,lens){
  const {hit,u,age}=shot
  const hook=hit.technique===512||hit.technique===8192
  // From the striking side a hook completely masks the cheek. Look
  // across the tangent of the glove, through the open side of the guard.
  const side=-hit.side
  const mark=new T.Vector3(...ringWorld(hit.point))
  const face=actors.focusPoint
  const target=mark.clone()
  if(hit.high){
    target.lerp(face,.42+.42*ramp(age,1.6,10))
    target.y+=.033
  }else{
    target.y+=.022
    target.z-=.046*ramp(age,0,7)
  }
  // A real arm can hang much lower than the authored guard. Look
  // along the ribcage underneath it, clear of Vega's other elbow.
  // A low, lateral tracked strike can load the outer rib arc.
  // Stay below the guarding elbow on the struck side throughout the
  // take, instead of looking through the other half of the rib cage.
  const flank=shot.scan&&shot.tracked&&!hit.high&&(shot.costal||shot.study?.kind==='bone')
  const x=flank?ribContact(hit):0
  const yaw=hit.bodyYaw||0,localSide=Math.sign(x)
  const tucked=flank&&localSide!==hit.side
  const overhead=tucked&&Math.abs(yaw)>.7
  const reach=Math.abs(x)
  const outer=reach>.224
  // Looking over a cross-body strike exposes the near obliques. On
  // the same side, clear the elbow below and outside the forearm.
  const turn=Math.abs(yaw)
  const inside=reach<.142&&!tucked
  const square=1-ramp(turn,.07,.188)
  const highRib=ramp(shot.touch?.y||0,.652,.689)
  const level=-.698+.309*ramp(turn,.334,.39)-.22*square
  const lowAngle=overhead?.882-.205*highRib:outer?-.333:inside?.065-.352*square:level
  const pitch=hit.high?(hit.technique===1024?.243:.172):flank?lowAngle:shot.tracked?-.535:-.32
  // A wide hook needs a more frontal view than the same hook landing
  // on the brow. Use the original normal, so recoil never pans the lens.
  const lateral=hit.normal?T.MathUtils.clamp(hit.normal[0]*hit.side,0,.74):0
  const cheek=hook?(shot.tracked?1.29-.64*lateral:.797):1.08
  // Work in the rival's chest frame. On the retreat a cross can land
  // beyond the centre line and fold the far elbow over the glove.
  const arc=overhead?-.042+.169*highRib:outer?.143:inside?1.145+.47*square:tucked?1.556:2.124+.211*square
  const angle=shot.angle=flank?arc*localSide-yaw:
    side*(hit.high?cheek:shot.tracked?1.225:hook?.715:.81)
  // The follow-through changes with the edit, after the actual contact
  // pose. Leave the camera angle and glove registration intact on impact.
  const take=shot.study
  const follow=ramp(u,.31,.85)
  // Open a line of sight over the forearm of either low hook.
  // The change happens after contact, before the shutter locks.
  const peek=!hit.high&&hook&&take?.kind==='bone'&&shot.scan&&!shot.tracked?
    ramp(u,.32,.65)*(1-ramp(u,.7,1)):0
  const azimuth=angle+side*((u-.47)*.155+(take?.orbit||0)*follow+(hit.technique===512?.119:.048)*peek)
  const radius=1.21-.135*ramp(u,0,.42)+.22*ramp(u,.8,1)
  const height=(hit.high?.58:.65)+.18*(1-ramp(u,0,.25))+.27*ramp(u,.76,1)-.108*peek-(flank?.082*ramp(u,.26,.64)*(1-ramp(u,.72,.96)):0)
    -(take?.index===2?.039:take?.index===1?.025:0)*follow
  camera.clearViewOffset()
  camera.position.set(Math.sin(azimuth)*radius,pitch+(take?.drift||0)*follow+.38*peek,Math.cos(azimuth)*radius).add(target)
  camera.lookAt(target)
  camera.rotateZ(-.026*side*ramp(u,.2,.82))
  camera.fov=2*Math.atan(.5*height/Math.min(1,camera.aspect/1.27)/radius)*180/Math.PI
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  camera.userData.focusDistance=camera.position.distanceTo(target)-.08
  camera.userData.aperture=1.79
  const patch=target.project(camera)
  lens.punch.set(.5+.5*patch.x,.5+.5*patch.y,.88,camera.aspect)
}
