import * as T from 'three'
import {gridNormals} from './puerto/surface.mjs'
import {forearmSkin} from './rival-skin.js'
import {locker} from './puerto/vestuario.js'

// The original glove points along +Y. The badge is on +Z and the right
// thumb sits on -X. Build the wrist frame before mirroring the left mesh.
// Both fighters use this convention in their own forward (-Z) space.
const reverse=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI)
const along=new T.Vector3(),across=new T.Vector3(),back=new T.Vector3()
const basis=new T.Matrix4()
export function gloveFrame(q,direction,side,turned=false){
  along.copy(direction).normalize()
  if(turned)along.applyQuaternion(reverse)
  if(along.lengthSq()<.99)along.set(0,1,0)
  // Pronate as the forearm extends. A rising fist stays closer to neutral.
  const forward=T.MathUtils.smoothstep(-along.z,.28,.94)
  const hook=T.MathUtils.smoothstep(-side*along.x,.43,.94)
  const turn=Math.max(forward,.85*hook)
  back.set(side*(1-.82*turn),.12+turn,-.29*(1-turn))
  across.crossVectors(along,back)
  if(across.lengthSq()<.012)across.crossVectors(along,back.set(0,0,1))
  across.normalize()
  back.crossVectors(across,along).normalize()
  q.setFromRotationMatrix(basis.makeBasis(across,along,back))
  if(turned)q.premultiply(reverse)
  return q
}

let skin
export function skinMaterial(){
  if(skin)return skin
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  let seed=368
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  c.fillStyle='#c98260';c.fillRect(0,0,512,512)
  for(let i=0;i<1100;i++){
    const r=4+rng()*43,x=rng()*512,y=rng()*512
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,i%2?'#982f1c18':'#ffddbc22');g.addColorStop(1,'#b8745100')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  const p=c.getImageData(0,0,512,512)
  for(let i=0;i<p.data.length;i+=4){
    const v=(rng()+rng()-1)*24
    for(let j=0;j<3;j++)p.data[i+j]+=v
  }
  c.putImageData(p,0,0)
  for(let i=0;i<4800;i++){
    const x=rng()*512,y=rng()*512
    c.fillStyle=i%37?'#461c1230':'#72311460'
    c.beginPath();c.arc(x,y,i%37?.67:1.8,0,6.29);c.fill()
    if(i%3||y<243||y>469)continue
    c.strokeStyle='#431c1844';c.lineWidth=rng()*.85
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+4,y-5,x+rng()*9,y-4-rng()*9);c.stroke()
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  skin=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.59,bumpMap:map,bumpScale:.00032})
  return skin
}
// One skin from deltoid to wrist. Round the measured elbow and orient
// the paired muscle bellies relative to the plane of flexion.
export function boxingArm(root,legSkin=null,side=1){
  const n=legSkin?24:36,m=legSkin?32:52
  const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array((n+1)*(m+1)*3),3)
  const idx=[],uv=[],rgb=[],profile=[]
  const bell=(x,width)=>Math.exp(-((x/width)**2))
  for(let j=0;j<=m;j++){
    const t=2*j/m
    for(let i=0;i<=n;i++){
      const k=j*(n+1)+i,a=2*Math.PI*i/n
      if(i<n&&j<m)idx.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
      if(legSkin){
        // One continuous surface through the bent knee, including the patella and calf.
        const x=Math.cos(a),z=Math.sin(a),k=t-1
        const patella=bell(k,.165)*bell(z-1,.43)
        const calf=bell(k-.30,.255),quad=bell(k+.34,.285)
        // The calf bulges behind the tibia, then tapers into the tendon
        // well before the laces. Keep the front of the shin nearly straight.
        const back=T.MathUtils.smoothstep(-z,-.45,.91)
        const tibia=bell(z-.97,.13)*bell(k-.43,.32)
        const r=.072+.041*quad+.006*bell(k,.18)+.005*patella-.018*T.MathUtils.smoothstep(k,.245,.92)
        profile.push([x*(r+calf*(.006+.006*back)),
          z*r-.014*calf*(.44+.78*back)+.010*patella+.003*tibia,
          .43+.32*calf+.13*quad])
        const ao=(1-.35*bell(k+.4,.186)-.2*bell(k-.665,.118))*(1-.22*bell(k,.1)*Math.max(0,-z))
        rgb.push(ao,ao*(1-.145*patella),ao*(1-.12*patella))
        uv.push(i/n,j/m)
        continue
      }
      // Cross sections in the glove frame. +radial is the thumb and
      // +dorsal is the back of the hand, on either side of the body.
      const radial=-side*Math.cos(a),dorsal=-Math.sin(a)
      const u=(t-1)*26/19,fore=Math.max(0,u)
      const radius=.0402+.024*(1-T.MathUtils.smoothstep(fore,.29,.96))
      const extensors=bell(u-.26,.29)*bell(dorsal-.83,.54)
      const flexors=bell(u-.32,.28)*bell(dorsal+.79,.6)
      const outer=bell(u-.285,.33)*bell(radial-.94,.41)
      const ridge=bell(u-.62,.35)*bell(radial+.92,.28)*bell(dorsal-.25,.47)
      const styloid=bell(u-.885,.085)*bell(radial+.96,.31)
      const tendons=bell(u-.83,.24)*bell(dorsal+.91,.27)*
        (bell(radial-.32,.18)+.61*bell(radial+.115,.17))
      const wrist=T.MathUtils.smoothstep(fore,.33,.95)
      const bicep=bell(t-.625,.25),tricep=bell(t-.5,.32)
      const elbow=bell(t-1,.145)
      const r=(radius+.0085*extensors+.0095*flexors+.016*outer+
        .003*ridge+.0027*styloid+.00185*tendons+
        .023*bell(t-.24,.34)+.016*bicep*bell(dorsal+.91,.7)+
        .013*tricep*bell(dorsal-.78,.68)+.005*elbow*bell(dorsal-.92,.46))*
        Math.min(1,Math.sqrt(t*6),Math.sqrt((2-t)*14))
      profile.push([Math.cos(a)*r,Math.sin(a)*r*(1-.063*wrist),bicep*bell(dorsal+.91,.55)+outer*.52])
      const ao=1-.24*elbow*Math.max(-dorsal,0)-.44*bell(u-1.005,.072)
      rgb.push(ao,ao*(.96-.06*elbow),ao*.93)
      uv.push(i/n,j/m)
    }
  }
  g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage));g.setIndex(idx)
  g.setAttribute('normal',new T.BufferAttribute(new Float32Array(pos.array.length),3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const pov=legSkin?null:forearmSkin(side)
  const tube=new T.Mesh(g,legSkin||pov.mat);tube.frustumCulled=false
  root.add(tube)
  const upper=new T.Vector3(),fore=new T.Vector3(),across=new T.Vector3(),inside=new T.Vector3()
  const center=new T.Vector3(),along=new T.Vector3()
  const roll=new T.Quaternion(),axis=new T.Vector3(),thumb=new T.Vector3()
  return (fist,elbow,shoulder,cloth=null,frame=null,bout=null)=>{
    tube.visible=!!fist
    if(!fist)return
    if(legSkin&&cloth){
      // En las categorías pesadas crecen sobre todo los gemelos,
      // preservando el asiento del tendón dentro de la bota.
      const bulk=cloth.bulk||0
      // In a knockdown the boot and the hem no longer open horizontally.
      // Transport the existing calf and patella sections along two links,
      // ending inside the laces, in the boot's own coordinate system.
      const weight=T.MathUtils.smoothstep(cloth.bend||0,0,.84)
      if(weight){
        upper.subVectors(elbow,shoulder).normalize()
        fore.subVectors(fist,elbow).normalize()
        across.crossVectors(upper,fore)
        if(across.lengthSq()<.0001)across.set(1,0,0)
        across.normalize()
        const shaft=fore.clone().negate().applyQuaternion(cloth.boot.clone().invert())
        const rim=shaft.set(.2115*shaft.x*1.04,.0115+.2115*Math.max(.58,shaft.y),.2115*shaft.z*1.04)
          .applyQuaternion(cloth.boot).add(fist).sub(elbow)
        const depth=rim.length()+.041
        rim.normalize()
        const top=upper.clone().multiplyScalar(.238),bottom=rim.clone().multiplyScalar(depth)
        const normal=axis.set(0,-1,0).applyQuaternion(cloth.boot)
        for(let j=0,k=0;j<=m;j++){
          const u=2*j/m-1,w=T.MathUtils.clamp((u+.39)/.78,0,1)
          const collar=T.MathUtils.smoothstep(u,.49,.9)
          // Round the knee without collapsing the inside of the joint.
          center.copy(elbow).addScaledVector(top,u<-.39?u:-.39*(1-w)**2)
            .addScaledVector(bottom,u>.39?u:.39*w*w)
          along.copy(upper).lerp(rim,w).lerp(normal,collar).normalize()
          inside.crossVectors(along,across).normalize()
          const radial=thumb.crossVectors(inside,along)
          for(let i=0;i<=n;i++,k++){
            const [a,b,flesh]=profile[k],scale=(1-.31*collar)*(1+bulk*flesh*(1-collar))
            pos.setXYZ(k,center.x+scale*(a*radial.x+b*inside.x),center.y+scale*(a*radial.y+b*inside.y),
              center.z+scale*(a*radial.z+b*inside.z))
          }
        }
        if(weight===1){gridNormals(g);return}
      }
      // A shin bends through the knee, but its rim has to stay in the
      // horizontal opening of the laced boot. Construct sorted sections
      // between that rim and the hem, including in a low evasive stance.
      const {dy,dx,dz,hip}=cloth
      const d=Math.max(.001,elbow.distanceTo(fist))
      const bx=(elbow.x-fist.x)*1.04/d,bz=(elbow.z-fist.z)*1.04/d
      const by=Math.max(.58,(elbow.y-fist.y)/d)
      const mouth=fist.y+.0115+.2115*by
      const high=hip.y-.132,low=Math.min(mouth-.036*by,high-.044)
      const mid=T.MathUtils.clamp(elbow.y,low+.019,high-.019)
      // Redondear el encuentro entre muslo y tibia. Integrar ambas
      // pendientes evita el vértice en la cara exterior de la rótula.
      // Fuera de la articulación se conserva el eje de la bota o del ruedo.
      const radius=Math.min(.112,(high-mid)*.84,(mid-low)*.78)
      const up=(hip.y-.133-mid)/dy,down=(mid-fist.y-.0115)/by
      const tx=hip.x+dx*up,tz=hip.z+dz*up
      const ix=fist.x+bx*down,iz=fist.z+bz*down
      for(let j=0,k=0;j<=m;j++){
        const u=2*j/m-1
        const y=mid-u*(u>0?mid-low:high-mid)
        const above=T.MathUtils.smoothstep(y,mouth+.002,mouth+.112)
        const s=T.MathUtils.clamp(.5+.5*(y-mid)/radius,0,1)
        const blend=s*s*(3-2*s)
        const top=(s===1?y-mid:radius*s*s)/dy
        const bottom=(s===0?y-mid:-radius*(1-s)*(1-s))/by
        const x=ix+(tx-ix)*blend-dx*top+bx*bottom
        const z=iz+(tz-iz)*blend-dz*top+bz*bottom
        for(let i=0;i<=n;i++,k++){
          const [a,b,flesh]=profile[k]
          const scale=Math.min(1+bulk*flesh*above,(.053+(.057+.069*bulk)*above)/Math.sqrt(a*a+b*b))
          // The two surfaces have identical rows and orientation. Blend
          // them over the fall and rise, never switch on the first tick.
          const px=x+a*scale,pz=z+b*scale
          if(weight)pos.setXYZ(k,px+(pos.getX(k)-px)*weight,y+(pos.getY(k)-y)*weight,pz+(pos.getZ(k)-pz)*weight)
          else pos.setXYZ(k,px,y,pz)
        }
      }
      gridNormals(g)
      return
    }
    let volume=1
    if(pov){
      const look=locker.read(bout?.opts?.equipo)
      if(look.skin!==pov.tone){
        pov.tone=look.skin
        pov.mat.color.set(look.skin).multiply(new T.Color(.775,.495,.38))
      }
      volume+=.52*(look.build-1.04)
    }
    if(pov&&bout){
      const fighter=bout.player
      const fatigue=1-(fighter?.stamina??100)/100
      const damage=1-(fighter?.hp??100)/(fighter?.maxHp||100)
      pov.warmth.x=T.MathUtils.clamp(.39*fatigue+.28*damage+.47*(1-Math.exp(-(bout.frame||0)/3120)),0,1)
    }
    upper.subVectors(elbow,shoulder);fore.subVectors(fist,elbow)
    const reach=fore.length()
    // Carry the wrist frame around the elbow by the shortest rotation.
    // Cross products of nearly parallel segments used to flip the skin
    // right at punch extension. The wrist stays seated under the wrap even
    // when foreshortening changes the local length of the forearm.
    axis.copy(fore).normalize()
    if(axis.lengthSq()<.001)axis.set(0,1,0)
    thumb.set(1,0,0)
    if(frame)thumb.applyQuaternion(frame)
    thumb.addScaledVector(axis,-thumb.dot(axis))
    if(thumb.lengthSq()<.0001)thumb.set(0,0,1).cross(axis)
    thumb.normalize()
    const flex=.5*(1-T.MathUtils.clamp(upper.dot(axis)/Math.max(.001,upper.length()),-1,1))
    const rim=Math.max(.19,1-.17/Math.max(.001,reach))
    // In the close guard the rendered segment is long. Keep the falloff
    // from muscle to tendon close to the cuff rather than halfway up it.
    const bend=.77*T.MathUtils.smoothstep(reach,.435,.745)
    for(let j=0,k=0;j<=m;j++){
      const t=2*j/m-1,v=t*26/19
      const u=t<0?t:v<1?v*(1+bend*(1-v))*rim:rim+(v-1)*(19/7)*(1-rim)
      const s=T.MathUtils.clamp((u+.175)/.35,0,1)
      center.copy(elbow).addScaledVector(upper,Math.min(u,-.175*s*s+.35*s-.175)-.45*Math.max(0,-u)**3)
        .addScaledVector(fore,Math.max(u,.175*s*s))
      along.lerpVectors(upper,fore,s).normalize()
      if(along.lengthSq()<.001)along.copy(axis)
      across.copy(thumb).applyQuaternion(roll.setFromUnitVectors(axis,along))
      inside.crossVectors(along,across)
      const taper=T.MathUtils.smoothstep((1-u)*reach,.17,.20)
      for(let i=0;i<=n;i++,k++){
        let [x,y,load]=profile[k]
        const tension=volume*(1+.087*flex*load)
        x*=tension;y*=tension
        if(taper<1){
          const radius=Math.sqrt(x*x+y*y)
          if(radius>.039){
            const scale=taper+(1-taper)*.039/radius
            x*=scale;y*=scale
          }
        }
        pos.setXYZ(k,center.x+x*across.x+y*inside.x,center.y+x*across.y+y*inside.y,center.z+x*across.z+y*inside.z)
      }
    }
    gridNormals(g)
    // Join the lighting across the duplicated UV edge.
    const normal=g.attributes.normal
    for(let j=0;j<=m;j++){
      const k=j*(n+1)
      along.fromBufferAttribute(normal,k).add(inside.fromBufferAttribute(normal,k+n)).normalize()
      normal.setXYZ(k,along.x,along.y,along.z);normal.setXYZ(k+n,along.x,along.y,along.z)
    }
  }
}
