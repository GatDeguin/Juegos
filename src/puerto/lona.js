import {Color,DynamicDrawUsage,InstancedMesh,Matrix4,ShaderMaterial,Vector3} from 'three'

// One batch of soft contact patches. In each quad the circular caps
// keep the same radius as the straight part, even under a pitched sole.
const vertexShader=`
  varying vec2 p;
  varying vec3 patchData;
  void main(){
    p=uv*2.-1.;
    patchData=instanceColor;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }
`
// Half-width of the contact footprint is the local length unit. Calibrate
// pressure and penumbra jointly for a raised glove, shoe, knee or temple.
export const contactFit=[4.711,4.5306,1.9868,0,.5804]
const fragmentShader=`
  varying vec2 p;
  varying vec3 patchData;
  void main(){
    float end=patchData.y;
    float d=length(vec2(p.x,max(0.,abs(p.y)-end)/(1.-end)));
    float soft=1.-smoothstep(.0,1.,d);
    float umbra=1.-smoothstep(${contactFit[3].toFixed(4)},${contactFit[4]},d);
    float visibility=patchData.x*mix(soft,.52*soft+.48*umbra,patchData.z);
    gl_FragColor=vec4(.001,.002,.005,visibility);
    #include <colorspace_fragment>
  }
`
const clamp=x=>Math.max(0,Math.min(x,1))

export function matContacts(scene,planes){
  const material=new ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  const mesh=new InstancedMesh(planes[1].geometry,material,40)
  mesh.name='Lona · apoyos'
  mesh.frustumCulled=false
  const matrix=new Matrix4(),data=new Color()
  mesh.setColorAt(0,data)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.instanceColor.setUsage(DynamicDrawUsage)
  scene.add(mesh)
  // The shared plane measures 2 x 1.2. Keep its normal up and orient the
  // long axis along both support points in the plane of the canvas.
  function patch(a,b,r,gap,strength){
    if(gap>.46)return
    const h=Math.max(0,gap)
    const lift=h/r
    const pressure=1/(1+lift*(contactFit[0]+contactFit[1]*lift))
    const alpha=strength*pressure*(1-clamp((h-.26)/.20))
    if(alpha<.017)return
    let dx=b.x-a.x,dz=b.z-a.z
    const len=Math.hypot(dx,dz)
    if(len>.00001){dx/=len;dz/=len}else{dx=0;dz=-1}
    const radius=r+contactFit[2]*h
    const along=len*.5+radius
    matrix.set(-dz*radius,dx*along/.6,0,(a.x+b.x)*.5,
      0,0,1,.0012,dx*radius,dz*along/.6,0,(a.z+b.z)*.5,0,0,0,1)
    mesh.setMatrixAt(mesh.count,matrix)
    mesh.setColorAt(mesh.count++,data.setRGB(alpha,1-radius/along,pressure))
  }
  const a=new Vector3(),b=new Vector3(),hip=new Vector3(),back=new Vector3(),elbow=new Vector3()
  // As the toe leaves the mat, shorten the occluding length towards the
  // heel rather than fading a full boot-shaped mark in the wrong place.
  function support(r,pressure,depth=0,sole=false){
    const tilt=Math.abs(a.y-b.y)
    if(tilt>.045){
      const u=1-.045/tilt
      if(a.y>b.y)a.lerp(b,u)
      else b.lerp(a,u)
    }
    const h=Math.min(a.y,b.y)-depth
    if(sole)patch(a,b,.245,h,.38)
    patch(a,b,r,h,pressure)
  }
  function project(box,lit){
    if(!box.root.visible)return
    const parts=box.contacts,bones=box.body.skeleton.bones
    box.body.updateWorldMatrix(true,false)
    parts[6].getWorldPosition(hip)
    parts[7].getWorldPosition(back)
    // Broad ambient occlusion tracks the mass of the fighter. The
    // directional lights already project the long part of the shadow.
    patch(hip,back,.69,.035,lit?.27:.5)
    if(hip.y<.67||back.y<.67){
      patch(hip,back,.43,Math.min(hip.y,back.y)-.18,.68)
      patch(hip,hip,.34,hip.y-.226,.75)
    }
    for(let i=0;i<2;i++){
      const boot=parts[i].parent
      boot.updateWorldMatrix(true,false)
      const m=boot.matrixWorld
      // Edge points from the measured toe and heel of the kit boot.
      a.set(0,-.121,-.117).applyMatrix4(m)
      b.set(0,-.121,.269).applyMatrix4(m)
      support(.138,.84,0,true)
      parts[4+i].getWorldPosition(a)
      patch(a,a,.174,a.y-.075,.82)
      const mitt=parts[i+2]
      mitt.updateWorldMatrix(true,false)
      a.set(0,.015,0).applyMatrix4(mitt.matrixWorld)
      b.set(0,.083,0).applyMatrix4(mitt.matrixWorld)
      support(.215,.86,.122)
      const upper=bones[7+i*4]
      upper.updateWorldMatrix(false,false)
      // Bind-space elbow, carried by the same humerus as the skin.
      elbow.set(i?.565:-.565,.617,.029).applyMatrix4(upper.matrixWorld)
      elbow.lerp(a,.075)
      patch(elbow,elbow,.147,elbow.y-.074,.69)
      patch(elbow,a,.195,(elbow.y+a.y)*.5-.065,.49)
    }
    if(back.y<.8){
      bones[3].updateWorldMatrix(false,false)
      a.set(-.119,.869,-.182).applyMatrix4(bones[3].matrixWorld)
      b.set(.119,.869,-.182).applyMatrix4(bones[3].matrixWorld)
      support(.255,.71)
      bones[5].updateWorldMatrix(false,false)
      a.set(0,1.34,.091).applyMatrix4(bones[5].matrixWorld)
      patch(a,a,.295,a.y-.157,.48)
      patch(a,a,.184,a.y-.184,.9)
    }
  }
  return {
    hide(){mesh.visible=false},
    draw(home,away,lit){
      mesh.count=0
      project(home,lit)
      project(away,lit)
      mesh.visible=mesh.count>0
      if(!mesh.visible)return
      for(const p of planes)p.visible=false
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
  }
}
