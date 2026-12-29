import {trainingDummy} from './muneco.js'
import {leatherPanel,bendLeather} from './vision/leather-panel.mjs'
import * as T from 'three'
import {hide,leatherNormal,leatherAO} from './hide.js'
import {ringWorld} from './vision/ring.mjs'
import {padHeight} from './vision/heavy-bag.mjs'

function texture(draw,size=1024){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  draw(canvas.getContext('2d',{willReadFrequently:draw===leatherTexture}))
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
    for(const [at,color] of [[0,'#280f10'],[.035,'#611e18'],[.4,'#962e21'],[.93,'#741d15'],[1,'#350f0a']])g.addColorStop(at,color)
    ctx.fillStyle=g;ctx.fillRect(x,0,128,1024)
    ctx.strokeStyle='#b67352';ctx.lineWidth=1;ctx.setLineDash([4,5])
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
  for(let i=0;i<1550;i++){
    const x=rand()*1024,y=rand()*1024,r=5+rand()*87
    const stain=ctx.createRadialGradient(x,y,0,x,y,r)
    stain.addColorStop(0,rand()<.5?'#fec09315':'#17090924');stain.addColorStop(1,'#350b0800')
    ctx.fillStyle=stain;ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  for(const x of [0,341,683,1024]){
    ctx.fillStyle='#101726';ctx.fillRect(x-98,461,196,87)
    ctx.strokeStyle='#d69954';ctx.lineWidth=2;ctx.strokeRect(x-94,465,188,79)
    ctx.fillStyle='#f6eee3';ctx.font='italic 900 47px Arial';ctx.textAlign='center'
    ctx.fillText('PULSO',x,519,161)
    ctx.fillStyle='#fbb52e';ctx.fillRect(x-75,527,150,4)
  }
  const pixels=ctx.getImageData(0,0,1024,1024),data=pixels.data
  for(let i=0;i<data.length;i+=4){
    const v=(rand()+rand()-1)*37
    for(let j=0;j<3;j++)data[i+j]+=v
  }
  ctx.putImageData(pixels,0,0)
  for(let i=0;i<1700;i++){
    ctx.strokeStyle='rgba(255,220,185,.15)';ctx.lineWidth=rand()*2
    const x=rand()*1024,y=rand()*1024
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*12,y+rand()*14-7);ctx.stroke()
  }
}

function badge(ctx){
  ctx.fillStyle=ctx.strokeStyle='#ffffff'
  for(const [r,w] of [[440,24],[388,7],[131,21]]){
    ctx.lineWidth=w;ctx.beginPath();ctx.arc(512,512,r,0,Math.PI*2);ctx.stroke()
  }
  ctx.beginPath();ctx.arc(512,512,67,0,Math.PI*2);ctx.fill()
  ctx.globalCompositeOperation='destination-out'
  let seed=178
  for(let i=0;i<19000;i++){
    seed=Math.imul(seed,1664525)+1013904223>>>0
    ctx.fillRect(seed%1024,seed>>>22,3+(i%11),2+(i%4))
  }
}

function profile(theta,y){
  const edge=Math.min(1,Math.max(0,(Math.abs(y)-.75)/.167))
  const fold=Math.sin(16*theta+3*y+Math.sin(7*theta))+.54*Math.sin(27*theta-8*y)
  const seam=Math.exp(-80*Math.sin(4*theta)**2)
  return 1-.153*edge*edge+.033*fold*edge+.007*Math.sin(y*31+theta*2)
    +.008*Math.sin(y*13+theta*5)+.016*Math.cos(theta*3+y*3)-.015*seam
    +.011*Math.sin(57*y+4*theta)*Math.exp(-((Math.abs(y)-.65)**2)/.023)
}
function dress(geo,r){
  const p=geo.attributes.position
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j),theta=Math.atan2(x,z)
    const f=profile(theta,y)*r/Math.hypot(x,z)
    p.setXYZ(j,x*f,y,z*f)
  }
  geo.computeVertexNormals()
  return leatherPanel(geo)
}

export function createBag(scene,rays){
  const group=new T.Group(),bag=new T.Group()
  group.add(bag);scene.add(group)
  const metal=new T.MeshStandardMaterial({metalness:.66,roughness:.38,color:0xc5aa82})
  const strap=new T.MeshStandardMaterial({roughness:.65,color:0x151626})
  const add=(parent,geo,mat,x,y,z)=>{
    const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m
  }
  const r=.31,h=.917
  const map=texture(leatherTexture)
  const grain=hide(11)
  const leather=new T.MeshStandardMaterial({map,aoMap:leatherAO(11),normalMap:leatherNormal(11),normalScale:new T.Vector2(.58,.58),roughnessMap:grain,roughness:.62})
  const skin=new T.CylinderGeometry(r,r,2*h,112,82,true)
  const mesh=add(bag,skin,leather,0,0,0)
  rays.receive(leather,true)
  rays.receive(strap,true)
  rays.receive(metal,true)
  const bottom=new T.Vector3(0,-h+r,0),top=new T.Vector3(0,h-r,0)
  const surfaces=[dress(skin,r)]
  const cap=new T.CylinderGeometry(.268,.268,.022,40)
  const trim=new T.TorusGeometry(.292,.012,8,48)
  for(const side of [-1,1]){
    add(bag,cap,strap,0,h*side,0).castShadow=true
    add(bag,trim,strap,0,(h-.066)*side,0).rotation.x=Math.PI/2
  }
  const aim=texture(badge),hangers=[]
  const targets=padHeight.map((height,i)=>{
    const mat=new T.MeshStandardMaterial({map:aim,transparent:true,depthWrite:false,
      roughness:.76,color:i?0xe6b261:0xdfd5be,emissive:i?0xffa621:0x2adfff,emissiveMap:aim})
    for(const s of [0,-1,1]){
      const geo=new T.CylinderGeometry(.313,.313,.388,32,22,true,-.69+s*2*Math.PI/3,1.38)
      geo.translate(0,height*1.48,0)
      add(bag,geo,mat,0,0,0)
      surfaces.push(dress(geo,.313))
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
    hangers.push(hanger);bag.add(hanger);hanger.position.set(.289*x,.973,.289*z)
    const dir=new T.Vector3(-.289*x,.776,-.289*z)
    hanger.quaternion.setFromUnitVectors(up,dir.normalize())
    for(let j=0;j<11;j++){
      const m=add(hanger,link,metal,0,j*.077,0)
      m.rotation.y=j%2?Math.PI/2:0;m.scale.y=1.37
    }
  }
  mesh.castShadow=true;mesh.receiveShadow=true
  const shadowTex=texture(ctx=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,63)
    g.addColorStop(0,'#07091df0');g.addColorStop(.23,'#07091dc9')
    g.addColorStop(.63,'#07091d3d');g.addColorStop(1,'#07091d00')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  },128)
  const shadow=add(scene,new T.PlaneGeometry(1.52,1.52),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),0,.002,0)
  shadow.rotation.x=-Math.PI/2
  let dented=false,dummy=null
  const hook=new T.Vector3(),linkAxis=new T.Vector3()
  return function update(model,reduced){
    group.visible=shadow.visible=!!model
    if(!model?.dummy&&dummy)dummy(null)
    if(!model)return
    bag.visible=!model.dummy
    group.position.set(...ringWorld(model.point(0)))
    const dir=new T.Vector3(...ringWorld(model.point(.60))).sub(group.position)
    group.quaternion.setFromUnitVectors(up,dir.normalize())
    if(model.dummy){
      dummy??=trainingDummy(group,scene,leather.normalMap)
      dummy(model)
      shadow.position.set(0,.002,ringWorld(model.anchor)[2])
      shadow.scale.setScalar(1);shadow.material.opacity=.67
      if(rays.enabled){
        group.updateWorldMatrix(true,false)
        rays.local(group,bottom,top,.224,3)
      }
      return
    }
    // The key already casts a directional shadow. Ambient occlusion
    // follows the bottom cap and its solid angle as the bag swings.
    shadow.position.copy(group.position).addScaledVector(dir,-h)
    const clearance=Math.max(0,shadow.position.y-.011)
    shadow.position.y=.002
    shadow.scale.setScalar((r+1.24*clearance)/.76)
    shadow.material.opacity=(rays.enabled?.68:.93)*r*r/(r*r+clearance*clearance)
    bag.rotation.y=model.twist
    if(rays.enabled){
      group.updateWorldMatrix(true,false)
      rays.local(group,bottom,top,r*.98,3)
    }
    const impact=model.impact,age=impact?model.frame-impact.frame:100
    hook.set(...ringWorld(model.anchor))
    bag.worldToLocal(hook)
    for(const hanger of hangers){
      linkAxis.subVectors(hook,hanger.position)
      hanger.scale.y=linkAxis.length()/.77
      hanger.quaternion.setFromUnitVectors(up,linkAxis.normalize())
    }
    targets.forEach((material,i)=>{
      const marked=model.drill||model.marked
      const active=!marked||i===(model.goal>>1)
      material.opacity=active?(marked?1:.69):.26
      material.emissiveIntensity=marked&&active?(reduced?.32:.42+.12*Math.sin(model.frame*.116)):0
      if(marked&&age<9&&Math.abs(impact.height-padHeight[i])<.15)material.emissiveIntensity=.82
    })
    if(model.dents.length||dented){
      for(const panel of surfaces)bendLeather(panel,model)
      dented=model.dents.length>0
    }
  }
}
