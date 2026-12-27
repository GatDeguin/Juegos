// Se inyecta en la exportación de Esgrima con su propia versión de Three.
export function sala(T,scene,opponent,player){
  const linen=new T.MeshStandardMaterial({color:0x12385e,roughness:.72})
  const braid=new T.MeshStandardMaterial({color:0xe6b461,metalness:.61,roughness:.32})
  const seam=new T.MeshStandardMaterial({color:0x263547,roughness:.45})
  function add(root,geo,mat,x=0,y=0,z=0){
    const part=new T.Mesh(geo,mat)
    part.position.set(x,y,z)
    part.receiveShadow=true
    root.add(part)
    return part
  }
  // El remate de la careta sigue los cuatro bordes de la rejilla recortada.
  const mask=opponent.mask,grid=mask.children[1].geometry.attributes.position
  const path=[]
  for(let i=0;i<49;i++)path.push(i)
  for(let i=1;i<=32;i++)path.push(i*49+48)
  for(let i=47;i>=0;i--)path.push(32*49+i)
  for(let i=31;i>0;i--)path.push(49*i)
  const rim=new T.CatmullRomCurve3(path.map(i=>new T.Vector3().fromBufferAttribute(grid,i)),true)
  add(mask,new T.TubeGeometry(rim,144,.006,8,true),linen)
  for(const side of [-1,1]){
    const screw=add(mask,new T.CylinderGeometry(.014,.014,.009,16),braid,.108*side,.005,-.043)
    screw.rotation.z=Math.PI/2
  }
  const cloth=opponent.M
  cloth.lame.color.set(0xb0c1cd)
  cloth.lame.roughness=.49
  cloth.mesh.color.set(0x546473)
  cloth.chrome.roughness=.24
  const stripe=(part,y,r,width,mat)=>add(part,new T.CylinderGeometry(r,r,width,36,1,true),mat,0,y,0)
  for(const f of [player,opponent]){
    const kit=f===player?seam:linen
    stripe(f.m.gauntlet,.106,.0625,.018,kit)
    stripe(f.m.gauntlet,.094,.061,.004,braid)
    for(const hand of ['R','L']){
      stripe(f.m['ua'+hand],.052,.0598,.031,kit)
      stripe(f.m['ua'+hand],.074,.0593,.006,braid)
    }
    // Las falanges se mantienen unidas al puño al variar la extensión.
    for(let i=0;i<4;i++){
      const knuckle=add(f.fist,new T.SphereGeometry(.017,14,10),cloth.glove,.033,(i-1.5)*.020,-.012)
      knuckle.scale.set(1.04,.67,1.6-Math.abs(i-1.2)*.14)
    }
    add(f.fist,new T.SphereGeometry(.021,14,10),cloth.glove,-.024,.015,-.021).scale.set(.86,1.3,1.1)
  }
  // Estandartes bordados. Las ondulaciones son geometría, no sombras pintadas.
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=1024
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#102f4e';ctx.fillRect(0,0,512,1024)
  ctx.strokeStyle='#e6b968';ctx.lineWidth=10
  ctx.strokeRect(26,25,460,972)
  ctx.lineWidth=3;ctx.strokeRect(39,38,434,946)
  ctx.translate(256,488)
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1)
    ctx.fillStyle='#e7b968'
    for(let j=0;j<11;j++){
      ctx.save();ctx.rotate(-j*.154)
      ctx.beginPath();ctx.ellipse(26,178,21,7,-.47,0,2*Math.PI);ctx.fill()
      ctx.restore()
    }
    ctx.rotate(.55)
    ctx.fillStyle='#f2e4b8';ctx.beginPath();ctx.moveTo(0,-235);ctx.lineTo(7,90);ctx.lineTo(-7,90);ctx.fill()
    ctx.fillStyle='#f6b95d';ctx.beginPath();ctx.arc(0,89,31,0,Math.PI);ctx.fill()
    ctx.fillRect(-6,100,12,60);ctx.restore()
  }
  for(let i of [-1,0,1]){
    ctx.save();ctx.translate(76*i,-303);ctx.rotate(Math.PI/4);ctx.fillRect(-10,-10,20,20);ctx.restore()
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const satin=new T.MeshStandardMaterial({map,roughness:.78,side:T.DoubleSide})
  const banner=new T.PlaneGeometry(1.55,3.22,48,6)
  const pos=banner.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    pos.setZ(i,.053*Math.sin(x*19+y*.32)+.03*Math.cos(12*x-y*.45))
    pos.setY(i,y+.21*Math.abs(x)*(1.6-y)/3.2)
  }
  banner.computeVertexNormals()
  for(const side of [-1,1]){
    const flag=add(scene,banner,satin,side*4.5,4.5,-16.57)
    flag.castShadow=true
    add(scene,new T.CylinderGeometry(.034,.034,1.84,12),braid,side*4.5,6.12,-16.57).rotation.z=Math.PI/2
  }
  // Relleno frío frente al sol cálido de las ventanas altas.
  const bounce=new T.DirectionalLight(0xafdbff,.77)
  bounce.position.set(-5,4,-6)
  scene.add(bounce)
  const shade=new T.HemisphereLight(0xffedd0,0xc1895c,.33)
  scene.add(shade)
  // Sombras locales bajo las zapatillas, con radio dependiente de la altura.
  const c=document.createElement('canvas');c.width=c.height=96
  const a=c.getContext('2d'),grad=a.createRadialGradient(48,48,0,48,48,47)
  grad.addColorStop(0,'#170f0ada');grad.addColorStop(.5,'#20181071');grad.addColorStop(1,'#21181000')
  a.fillStyle=grad;a.fillRect(0,0,96,96)
  const shadow=new T.CanvasTexture(c)
  for(const foot of ['footL','footR']){
    const anchor=opponent.m[foot]
    const contact=add(opponent.g,new T.PlaneGeometry(.27,.48),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}))
    contact.rotation.x=-Math.PI/2
    const offset=new T.Vector3()
    contact.onBeforeRender=()=>{
      offset.set(0,0,-.064).applyQuaternion(anchor.quaternion).add(anchor.position)
      contact.position.set(offset.x,.016,offset.z)
      contact.rotation.z=Math.atan2(anchor.position.x-offset.x,anchor.position.z-offset.z)
      contact.material.opacity=.88*Math.max(0,1-7*anchor.position.y)
      contact.updateMatrixWorld()
    }
    contact.frustumCulled=false
  }
}
