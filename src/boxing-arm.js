import * as T from 'three'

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
export function boxingArm(root,legSkin=null){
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
        const patella=bell(k,.105)*bell(z-1,.39)
        const calf=bell(k-.29,.31),quad=bell(k+.34,.29)
        const r=.079+.037*quad+.014*calf+.009*patella-.023*bell(k-.94,.40)
        profile.push([x*r,z*r-.012*calf+.008*patella])
        const ao=(1-.35*bell(k+.4,.186)-.2*bell(k-.665,.118))*(1-.22*bell(k,.1)*Math.max(0,-z))
        rgb.push(ao,ao*(1-.145*patella),ao*(1-.12*patella))
        uv.push(i/n,j/m)
        continue
      }
      const fore=t-1,vein=bell(Math.sin(a+.75+.52*Math.sin(t*7)),.052)*bell(t-1.49,.31)
      const base=t<1?.074+.037*bell(t-.22,.31)+.017*bell(t-.61,.24):
        .072+.014*bell(fore-.25,.19)-.022*fore+.003*bell(fore-.78,.09)
      const ext=bell(fore-.33,.25),line=Math.cos(a*3+t*3)
      const r=(base+.005*line*ext+.0017*vein+.004*Math.cos(2*a-.8)*bell(t-.6,.24))*Math.min(1,Math.sqrt(t*6),Math.sqrt((2-t)*14))
      profile.push([Math.cos(a)*r,Math.sin(a)*r*(.94-.078*ext)])
      const ao=1-.21*bell(fore,.107)-.35*bell(t-1.76,.103)-.12*line*ext
      rgb.push(ao*(1-.13*vein),ao*(.96-.1*vein),ao*.93)
      uv.push(i/n,j/m)
    }
  }
  g.setAttribute('position',pos);g.setIndex(idx)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const tube=new T.Mesh(g,legSkin||skinMaterial());tube.frustumCulled=false
  root.add(tube)
  const upper=new T.Vector3(),fore=new T.Vector3(),across=new T.Vector3(),inside=new T.Vector3()
  const center=new T.Vector3(),along=new T.Vector3()
  return (fist,elbow,shoulder,cloth=null)=>{
    tube.visible=!!fist
    if(!fist)return
    if(legSkin&&cloth){
      // A shin bends through the knee, but its rim has to stay in the
      // horizontal opening of the laced boot. Construct sorted sections
      // between that rim and the hem, including in a low evasive stance.
      const {dy,dx,dz,hip}=cloth
      const d=Math.max(.001,elbow.distanceTo(fist))
      const bx=(elbow.x-fist.x)*1.04/d,bz=(elbow.z-fist.z)*1.04/d
      const by=Math.max(.58,(elbow.y-fist.y)/d)
      const mouth=fist.y+.0115+.2115*by
      const hem=hip.y-.133-.31*dy
      const high=hip.y-.132,low=Math.min(mouth-.036*by,high-.044)
      const mid=T.MathUtils.clamp(elbow.y,low+.019,high-.019)
      for(let j=0,k=0;j<=m;j++){
        const u=2*j/m-1
        const y=mid-u*(u>0?mid-low:high-mid)
        const rise=Math.max(0,(y-fist.y-.0115)/by)
        const fall=Math.max(0,(hip.y-.133-y)/dy)
        const above=T.MathUtils.smoothstep(y,mouth+.002,mouth+.112)
        const below=1-T.MathUtils.smoothstep(y,hem-.082,hem-.006)
        const open=above*below
        const upperMix=above*(1-below)
        const bend=(1-Math.min(1,Math.abs(u)))**2
        const tx=hip.x+dx*fall,tz=hip.z+dz*fall
        const ix=fist.x+bx*rise,iz=fist.z+bz*rise
        const x=ix+(tx-ix)*upperMix+open*((u<0?tx:ix)-ix)*(1-bend)+open*bend*(elbow.x-ix)
        const z=iz+(tz-iz)*upperMix+open*((u<0?tz:iz)-iz)*(1-bend)+open*bend*(elbow.z-iz)
        for(let i=0;i<=n;i++,k++){
          const [a,b]=profile[k]
          const scale=Math.min(1,(.053+.057*above)/Math.sqrt(a*a+b*b))
          pos.setXYZ(k,x+a*scale,y,z+b*scale)
        }
      }
      pos.needsUpdate=true;g.computeVertexNormals()
      return
    }
    upper.subVectors(elbow,shoulder);fore.subVectors(fist,elbow)
    const reach=fore.length()
    across.crossVectors(upper,fore)
    if(across.lengthSq()<1e-8)across.set(1,0,0)
    across.normalize()
    for(let j=0,k=0;j<=m;j++){
      const u=2*j/m-1,s=T.MathUtils.clamp((u+.175)/.35,0,1)
      center.copy(elbow).addScaledVector(upper,Math.min(u,-.175*s*s+.35*s-.175)-.45*Math.max(0,-u)**3)
        .addScaledVector(fore,Math.max(u,.175*s*s))
      along.lerpVectors(upper,fore,s).normalize()
      inside.crossVectors(along,across).normalize()
      // Fit the forearm under the 42 mm inside radius of the wrist wrap.
      // Its position follows the fist, even when tracking shortens the lever.
      const distance=(1-u)*reach
      const taper=T.MathUtils.smoothstep(distance,.178,.316)
      const radiusLimit=.039
      for(let i=0;i<=n;i++,k++){
        let [x,y]=profile[k]
        if(taper<1){
          const radius=Math.sqrt(x*x+y*y)
          if(radius>radiusLimit){
            const scale=taper+(1-taper)*radiusLimit/radius
            x*=scale;y*=scale
          }
        }
        pos.setXYZ(k,center.x+x*across.x+y*inside.x,center.y+x*across.y+y*inside.y,center.z+x*across.z+y*inside.z)
      }
    }
    pos.needsUpdate=true;g.computeVertexNormals()
  }
}
