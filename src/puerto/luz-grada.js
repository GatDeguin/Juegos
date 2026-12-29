import * as T from 'three'

// Relative Planck radiance at three broad colour bands, white-balanced
// against daylight. These are artistic temperatures, not a calibrated
// spectral rendering. Values stay linear until the final tone mapping.
export const wavelengths=[610.67,551.24,457.26]
export function temperature(K,channels=wavelengths){
  const band=nm=>Math.expm1(14387769/(nm*6500))/Math.expm1(14387769/(nm*K))
  const c=new T.Color(band(channels[0]),band(channels[1]),band(channels[2]))
  return c.multiplyScalar(1/Math.max(c.r,c.g,c.b))
}
const halls=[
  [4970,8420,7270,8150], // Puerto Sur
  [5200,9300,8430,9020], // Distrito Neón
  [4520,7400,5280,4370]  // Gran Coliseo
].map(row=>row.map(k=>temperature(k)))
// Keep the louvres darker than the cores after lens bloom. The gold
// lining of the Coliseum has a much warmer red channel than the dock.
export const practicals=[[1.35,.47],[1.29,.42],[1.01,.46]]

// Cheap first angular moment of the spill on the audience. The broad
// overhead bounce and the four actual banks are sampled once per seat
// when the venue changes. Components are in arena-local metres.
export function spillBanks(arena){
  const lamps=[{x:0,y:4.1,z:.25,power:26}]
  for(const panel of arena.emitters){
    const n=new T.Vector3(0,0,1).applyQuaternion(panel.quaternion)
    const {x,y,z}=panel.position
    lamps.push({x,y,z,n,power:1.93*panel.userData.radiance.w})
  }
  return lamps
}

export const exposure=[.983,2.242,.41]
export function seatExposure(buffer,i,seats,lamps,[gain,spread,height]=exposure){
  const x=seats[i],y=seats[i+1]+height,z=seats[i+2]
  let u=0,v=0,w=0,total=0
  for(const source of lamps){
    const {n}=source
    const a=source.x-x,b=source.y-y,c=source.z-z
    const r2=a*a+b*b+c*c,inv=1/Math.sqrt(r2)
    const spreadLight=n?.25+.75*Math.max(0,-(n.x*a+n.y*b+n.z*c)*inv):gain
    const light=source.power*spreadLight/(r2+(n?.12:spread))
    total+=light
    u+=a*inv*light;v+=b*inv*light;w+=c*inv*light
  }
  const s=1/Math.sqrt(u*u+v*v+w*w)
  buffer[i]=u*s;buffer[i+1]=v*s;buffer[i+2]=w*s;buffer[i+3]=total
}

export function lamps(w,room,lights,uniforms){
  const rig=halls[w.arenaId]||halls[0]
  const [bulbs,halo]=practicals[w.arenaId]||practicals[0]
  if(lights){
    // Stage owns the light count, shadow map and outside-of-ring values.
    // Capture the fight preset only. The replay gets its original rig.
    lights.preset??=lights.map(([l])=>[l.color.clone(),l.intensity])
    for(let i=0;i<lights.length;i++){
      const l=lights[i][0],[color,level]=lights.preset[i]
      l.color.copy(color);l.intensity=level
      if(!room)continue
      if(i===2){
        // The opposite bank rakes the shadow cheek and the wrist tape.
        // Keep its fill distinct from the warm key in every hall.
        l.color.copy(rig[3])
        l.intensity*=1.42+.21*room.fill
        continue
      }
      if(i>1)continue
      l.color.lerp(rig[i],i?.53:.61)
      l.intensity*=i?1.12+.14*room.fill:1+.035*room.fill
    }
  }
  uniforms.front.value.copy(rig[0])
  uniforms.edgeLight.value.copy(rig[1])
  const arena=w.arena
  for(const [i,panel] of arena.emitters.entries()){
    // Feed direct appearance, fog and ray reflections from the same bank.
    // The distant trusses only run at full power on the later fight cards.
    const far=i%2,power=room?(far?.42+.58*room.fill:.81+.19*room.fill):1
    const radiance=panel.userData.radiance??=new T.Vector4()
    const emitter=panel.material.color
    emitter.setScalar((far?.91:1)*(i>=2?.93:1))
    if(room){
      const hue=rig[2+far]
      emitter.multiply(hue).multiplyScalar(power*bulbs)
      radiance.set(hue.r,hue.g,hue.b,power)
    }else radiance.set(.6,.86,1,1)
    arena.mist[i].material.opacity=room?halo*power:.54
  }
}

// Integrate a single-scattering approximation along the visible chord
// of each finite cone. The shell is instanced, depth-tested against the
// fighters, ropes and lamps. Local axial distance and radii are in metres.
export const dilutionCurve=[1.96819,.98264]
export const chordSample=.21485
export const moteCurve=[.33731,.14912]
const volumeVertex=`
attribute vec4 bulb,foot,gel;
varying vec3 p,eye;
varying vec4 shade;
varying vec3 cone;
void main(){
  vec3 axis=bulb.xyz-foot.xyz;
  float h=length(axis);
  axis/=h;
  vec3 across=normalize(cross(axis,vec3(0.,0.,1.)));
  mat3 basis=mat3(across,axis,cross(across,axis));
  float u=.5-position.y;
  vec2 offset=position.xz*mix(bulb.w,foot.w,u);
  p=vec3(offset,h*u);
  vec3 point=bulb.xyz+basis*vec3(offset.x,-p.z,offset.y);
  vec3 view=(cameraPosition-modelMatrix[3].xyz-bulb.xyz)*basis;
  eye=vec3(view.x,view.z,-view.y);
  cone=vec3(bulb.w,(foot.w-bulb.w)/h,h);
  shade=gel;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
}`
const volumeFragment=`
uniform float drift;
varying vec3 p,eye;
varying vec4 shade;
varying vec3 cone;
float density(vec3 q){
  float r=cone.x+q.z*cone.y;
  float falloff=max(0.,1.-dot(q.xy,q.xy)/(r*r));
  float end=1.-smoothstep(.68,1.,q.z/cone.z);
  float u=q.z*cone.y/cone.x;
  return end*falloff*falloff/(1.+u*(${dilutionCurve[0]}+${dilutionCurve[1]}*u));
}
void main(){
  vec3 ray=eye-p;
  float dist=max(length(ray),.001);
  ray/=dist;
  float r=cone.x+p.z*cone.y,k=ray.z*cone.y;
  float a=dot(ray.xy,ray.xy)-k*k;
  float b=dot(p.xy,ray.xy)-r*k;
  float c=dot(p.xy,p.xy)-r*r;
  float bound=ray.z>0.?cone.z-p.z:p.z;
  float t=clamp(bound/max(abs(ray.z),.0001),0.,dist);
  if(a>.0001)t=min(t,max(0.,sqrt(max(0.,b*b-a*c))-b)/a);
  float optical=t*.5*(density(p+${chordSample}*t*ray)+density(p+${1-chordSample}*t*ray));
  // Broad forward scattering, strongest looking up at the actual bank.
  // Integrate spatial variations at the centroid of the visible chord.
  // Never move the pattern with the image plane or with a cut.
  vec3 m=p+.5*t*ray;
  float haze=.90+.10*sin(5.2*m.x+2.7*m.y+drift)*sin(7.1*m.y+1.7*m.z-drift*.4);
  float alignment=max(ray.z,0.);
  float phase=.082+.33*alignment*alignment*alignment;
  // El aire sólo devuelve una fracción del flujo de la lámpara. La
  // saturación suave evita saltos junto al borde ocluido de la carcasa.
  float veil=.13*(1.-exp(-8.*phase*optical*shade.w*haze));
  gl_FragColor=vec4(shade.rgb,veil);
}`

// World-space motes. The same physical beam lights the air and the
// particles within it. No particle updates or uploads on the CPU.
function dust(){
  const g=new T.BufferGeometry(),s=new Float32Array(4*96*3)
  let seed=792080
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  for(let i=0;i<s.length;i++)s[i]=random()
  g.setAttribute('position',new T.BufferAttribute(s,3))
  const uniforms={clock:{value:0},pixels:{value:1},lamp:{value:[]},end:{value:[]},energy:{value:[]}}
  for(const key of ['lamp','end','energy'])for(let i=0;i<4;i++)uniforms[key].value.push(new T.Vector4())
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      uniform vec4 lamp[4],end[4],energy[4];
      uniform float clock,pixels;
      varying vec4 dust;
      void main(){
        int i=gl_VertexID/96;
        vec4 a=lamp[i],b=end[i];
        float t=clock*(.038+.041*position.z);
        // Uniform axial fractions crowd the bulb. Warp them by the
        // volume of the expanding frustum. Rotate in the same local
        // plane as the shaft rather than on the camera-facing plane.
        float u=fract(position.x+t);
        float s=u/(${moteCurve[0]}+u*(${1-moteCurve[0]}+${moteCurve[1]}*(1.-u)));
        float angle=6.283185*position.y+t*1.39;
        float d=sqrt(position.z)*(.91+.076*sin(4.1*t+23.*position.x));
        vec3 axis=normalize(a.xyz-b.xyz);
        vec3 across=normalize(cross(axis,vec3(0.,0.,1.)));
        vec3 radial=across*cos(angle)+cross(across,axis)*sin(angle);
        vec3 point=mix(a.xyz,b.xyz,s)+radial*d*mix(a.w,b.w,s);
        float grain=fract(19.81*position.y+7.67*position.x);
        float scatter=(.14+.53*pow(grain,6.))*sin(s*3.14159)*(1.-d*d);
        dust=vec4(energy[i].rgb,energy[i].w*scatter);
        vec4 clip=projectionMatrix*modelViewMatrix*vec4(point,1.);
        gl_Position=clip;
        gl_PointSize=clamp(pixels*(.006+.014*position.x)/max(clip.w,.4),1.,4.);
      }`,
    fragmentShader:`
      varying vec4 dust;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float k=max(0.,1.-dot(uv,uv));
        gl_FragColor=vec4(dust.rgb,dust.a*k*k);
      }`})
  return new T.Points(g,m)
}

export function ringAir(scene){
  const cylinder=new T.CylinderGeometry(1,1,1,24)
  const g=new T.InstancedBufferGeometry()
  g.setAttribute('position',cylinder.attributes.position)
  g.setIndex(cylinder.index)
  for(const name of ['bulb','foot','gel'])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(16),4))
  const m=new T.ShaderMaterial({
    vertexShader:volumeVertex,fragmentShader:volumeFragment,side:T.BackSide,uniforms:{drift:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  })
  const shaft=new T.Mesh(g,m),motes=dust()
  const u=motes.material.uniforms
  shaft.frustumCulled=motes.frustumCulled=false
  shaft.name='Haces del ring'
  motes.name='Partículas en suspensión'
  scene.add(shaft,motes)
  let previous,show
  return (w,room,t,reduced)=>{
    const arena=w.arena
    const enabled=!!room&&w.quality>0
    arena.cones=shaft.visible=enabled
    motes.visible=enabled&&!reduced
    if(!enabled)return
    // The legacy texture beams and drifting point set are still used
    // outside the live ring and during close-up replay inserts.
    for(let i=0;i<4;i++)arena.beams[i].visible=false
    arena.dust.visible=false
    if(previous!==arena||show!==room){
      previous=arena;show=room
      // Near pair first, so the medium tier draws two instances.
      const order=[0,2,1,3]
      for(let j=0;j<4;j++){
        const lamp=arena.emitters[order[j]],p=lamp.position
        const side=Math.sign(p.x),far=j>=2
        const at=u.lamp.value[j].set(p.x,p.y,p.z+.06,.681*lamp.scale.x)
        const to=u.end.value[j].set(side*(far?2.21:.54),.091,far?-1.7:1.28,far?1.67:1.96)
        const rgba=u.energy.value[j].copy(lamp.userData.radiance)
        g.attributes.bulb.setXYZW(j,at.x,at.y,at.z,at.w)
        g.attributes.foot.setXYZW(j,to.x,to.y,to.z,to.w)
        g.attributes.gel.setXYZW(j,rgba.x,rgba.y,rgba.z,rgba.w)
      }
      for(const key of ['bulb','foot','gel'])g.attributes[key].needsUpdate=true
    }
    g.instanceCount=w.quality===2?4:2
    m.uniforms.drift.value=reduced?0:t*.004
    motes.geometry.setDrawRange(0,96*g.instanceCount)
    u.clock.value=t/60;u.pixels.value=w.renderer.domElement.height
    shaft.position.copy(arena.root.position)
    motes.position.copy(arena.root.position)
  }
}
