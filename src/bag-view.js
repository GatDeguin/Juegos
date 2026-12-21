import * as T from 'three'
import {ringWorld} from './vision/ring.mjs'
import {padHeight} from './vision/heavy-bag.mjs'

function texture(draw){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  draw(canvas.getContext('2d'))
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

function leatherTexture(ctx){
  let seed=188
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<8;i++){
    const x=i*128
    const g=ctx.createLinearGradient(x,0,x+128,0)
    for(const [at,color] of [[0,'#5f101e'],[.045,'#8f1d29'],[.4,'#c73335'],[.93,'#a41b27'],[1,'#661324']])g.addColorStop(at,color)
    ctx.fillStyle=g;ctx.fillRect(x,0,128,1024)
    ctx.strokeStyle='#ef9378';ctx.lineWidth=1;ctx.setLineDash([4,5])
    for(const j of [5,123]){ctx.beginPath();ctx.moveTo(x+j,0);ctx.lineTo(x+j,1024);ctx.stroke()}
  }
  ctx.setLineDash([])
  for(let y of [0,918]){
    ctx.fillStyle='#101422';ctx.fillRect(0,y,1024,106)
    ctx.fillStyle='#efb652';ctx.fillRect(0,y+(y?9:92),1024,4)
    for(let i=0;i<32;i++){
      ctx.fillStyle='#272938';ctx.beginPath()
      const x=i*32;ctx.moveTo(x,y+30);ctx.lineTo(x+11,y+30);ctx.lineTo(x+26,y+68);ctx.lineTo(x+15,y+68);ctx.fill()
    }
  }
  for(const x of [0,256,512,768,1024]){
    ctx.fillStyle='#101726';ctx.fillRect(x-98,461,196,87)
    ctx.strokeStyle='#d69954';ctx.lineWidth=2;ctx.strokeRect(x-94,465,188,79)
    ctx.fillStyle='#f6eee3';ctx.font='italic 900 47px Arial';ctx.textAlign='center'
    ctx.fillText('PULSO',x,519,161)
    ctx.fillStyle='#fbb52e';ctx.fillRect(x-75,527,150,4)
  }
  const pixels=ctx.getImageData(0,0,1024,1024),data=pixels.data
  for(let i=0;i<data.length;i+=4){
    const v=(rand()+rand()-1)*22
    for(let j=0;j<3;j++)data[i+j]+=v
  }
  ctx.putImageData(pixels,0,0)
  for(let i=0;i<410;i++){
    ctx.strokeStyle='rgba(255,220,185,.10)';ctx.lineWidth=rand()*2
    const x=rand()*1024,y=rand()*1024
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*18,y+rand()*8-4);ctx.stroke()
  }
}

function badge(ctx){
  for(const [r,w,color] of [[454,37,'#ffffff'],[409,5,'#ffffff'],[330,35,'#ffffff'],[128,27,'#ffffff']]){
    ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.arc(512,512,r,0,Math.PI*2);ctx.stroke()
  }
  ctx.fillStyle='#fff'
  for(let j=0;j<4;j++){
    ctx.save();ctx.translate(512,512);ctx.rotate(j*Math.PI/2)
    ctx.fillRect(-17,191,34,193);ctx.restore()
  }
  ctx.beginPath();ctx.arc(512,512,62,0,Math.PI*2);ctx.fill()
}

export function createBag(scene){
  const group=new T.Group(),bag=new T.Group()
  group.add(bag);scene.add(group)
  const metal=new T.MeshStandardMaterial({metalness:.66,roughness:.38,color:0xc5aa82})
  const strap=new T.MeshStandardMaterial({roughness:.65,color:0x151626})
  const add=(parent,geo,mat,x,y,z)=>{
    const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m
  }
  const r=.31,h=.917
  const map=texture(leatherTexture)
  const leather=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0012,roughness:.46})
  const skin=new T.CylinderGeometry(r,r,2*h,64,52,true)
  const mesh=add(bag,skin,leather,0,0,0)
  const pos=skin.attributes.position
  for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j),theta=Math.atan2(x,z)
    const edge=Math.max(0,(Math.abs(y)-.795)/.122)
    const crease=.013*Math.sin(theta*16+y*4)*edge+.005*Math.sin(y*31+theta*2)
    const f=1-.156*edge*edge+crease
    pos.setXYZ(j,x*f,y,z*f)
  }
  skin.computeVertexNormals()
  const original=pos.array.slice()
  const cap=new T.CylinderGeometry(.268,.268,.022,40)
  const trim=new T.TorusGeometry(.292,.012,8,48)
  for(const side of [-1,1]){
    add(bag,cap,strap,0,h*side,0)
    add(bag,trim,strap,0,(h-.066)*side,0).rotation.x=Math.PI/2
  }
  const aim=texture(badge),decals=[]
  const targets=padHeight.map((height,i)=>{
    const mat=new T.MeshStandardMaterial({map:aim,transparent:true,depthWrite:false,
      roughness:.7,color:i?0xffc34a:0x7deaff,emissive:i?0xffa621:0x2adfff,emissiveMap:aim})
    for(const s of [0,-1,1]){
      const geo=new T.CylinderGeometry(.314,.314,.423,22,12,true,-.69+s*2*Math.PI/3,1.38)
      geo.translate(0,height*1.48,0)
      add(bag,geo,mat,0,0,0)
      decals.push([geo,geo.attributes.position.array.slice()])
    }
    return mat
  })
  const link=new T.TorusGeometry(.041,.009,7,14),tab=new T.BoxGeometry(.084,.23,.032)
  const up=new T.Vector3(0,1,0)
  for(let i=0;i<4;i++){
    const a=(i+.5)*Math.PI/2,x=Math.sin(a),z=Math.cos(a)
    add(bag,tab,strap,.293*x,.853,.293*z).rotation.y=a
    add(bag,new T.SphereGeometry(.017,8,6),metal,.311*x,.827,.311*z)
    const hanger=new T.Group()
    group.add(hanger);hanger.position.set(.289*x,.973,.289*z)
    const dir=new T.Vector3(-.289*x,.776,-.289*z)
    hanger.quaternion.setFromUnitVectors(up,dir.normalize())
    for(let j=0;j<11;j++){
      const m=add(hanger,link,metal,0,j*.077,0)
      m.rotation.y=j%2?Math.PI/2:0;m.scale.y=1.37
    }
  }
  add(group,new T.CylinderGeometry(.037,.037,1.12,12),metal,0,2.31,0)
  const shadowTex=texture(ctx=>{
    const g=ctx.createRadialGradient(512,512,0,512,512,510)
    g.addColorStop(0,'#07091df0');g.addColorStop(1,'#07091d00')
    ctx.fillStyle=g;ctx.fillRect(0,0,1024,1024)
  })
  const shadow=add(scene,new T.PlaneGeometry(1.52,1.52),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,opacity:.67}),0,.018,0)
  shadow.rotation.x=-Math.PI/2
  const surfaces=[[mesh.geometry,original],...decals]
  let dented=false
  const strike=new T.Vector3()
  return function update(model,reduced){
    group.visible=shadow.visible=!!model
    if(!model)return
    group.position.set(...ringWorld(model.point(0)))
    const dir=new T.Vector3(...ringWorld(model.anchor)).sub(group.position)
    group.quaternion.setFromUnitVectors(up,dir.normalize())
    shadow.position.x=group.position.x;shadow.position.z=group.position.z
    bag.rotation.y=model.twist
    const impact=model.impact,age=impact?model.frame-impact.frame:100
    targets.forEach((material,i)=>{
      const active=!model.drill||i===(model.goal>>1)
      material.opacity=active?1:.24
      material.emissiveIntensity=active?(reduced?.41:.52+.17*Math.sin(model.frame*.116)):.02
      if(age<9&&Math.abs(impact.height-padHeight[i])<.15)material.emissiveIntensity=1.25
    })
    if(age<14||dented){
      if(age<14){
        strike.set(...ringWorld(impact.point))
        bag.worldToLocal(strike)
      }
      const strength=age<14?.14*Math.exp(-age*.24)*impact.power:0
      for(const [geometry,rest] of surfaces){
        const v=geometry.attributes.position
        v.array.set(rest)
        if(strength)for(let j=0;j<v.count;j++){
          const x=v.getX(j),y=v.getY(j),z=v.getZ(j)
          const dist=(x-strike.x)**2+(y-strike.y)**2+(z-strike.z)**2
          if(dist>.15)continue
          const f=1-strength*Math.exp(-dist*35)
          v.setXYZ(j,x*f,y,z*f)
        }
        v.needsUpdate=true
        geometry.computeVertexNormals()
      }
      dented=age<14
    }
  }
}
