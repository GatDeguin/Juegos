import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {leatherAO,leatherNormal,hide} from './hide.js'
import {ringWorld} from './vision/ring.mjs'
import {pearLoad} from './vision/pera-loca.mjs'

const {PI,sin,cos}=Math
const up=new T.Vector3(0,1,0)
const point=(...xyz)=>new T.Vector3(...xyz)
const world=p=>point(...ringWorld(p))
const material=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness})

function fabric(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')
  let seed=953
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  paint(ctx,rand)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Eight sewn gores. Scuff the screen-printed ink independently of the
// pebble grain so the lettering does not become embossed plastic.
function leather(){
  const map=fabric(1024,512,(c,rand)=>{
    for(let i=0;i<=8;i++){
      const x=i*128-64
      const g=c.createLinearGradient(x,0,x+128,0)
      const cool=i%4===2
      for(const [at,color] of [[0,'#1a0c10'],[.04,cool?'#191722':'#651e1d'],
        [.24,cool?'#212534':'#92261c'],[.48,cool?'#2e3040':i%2?'#af3528':'#bd3e26'],
        [.87,cool?'#232736':'#a02a20'],[.98,cool?'#171520':'#651d1c'],[1,'#1a0c10']])
        g.addColorStop(at,color)
      c.fillStyle=g;c.fillRect(x,0,128,512)
    }
    for(let i=0;i<460;i++){
      const x=rand()*1024,y=rand()*512,r=rand()*43+4
      const g=c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,i%2?'#ffbf8626':'#26142033');g.addColorStop(1,'#44212100')
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
    }
    // Broad chalk-coloured aiming band and a worn stamp on both faces.
    for(const y of [157,352]){
      c.fillStyle='#f2be6b';c.fillRect(0,y,1024,3)
      c.fillStyle='#411619';c.fillRect(0,y+5,1024,2)
    }
    for(const x of [0,512,1024]){
      c.fillStyle='#ffe4b5';c.textAlign='center'
      c.font='italic 900 55px Arial';c.fillText('PULSO',x,274,184)
      c.fillStyle='#f0bb64'
      c.fillRect(x-83,286,164,5)
      c.beginPath();c.arc(x,211,8,0,2*PI);c.fill()
    }
    for(let x=64;x<1024;x+=128){
      c.fillStyle='#160c12aa';c.fillRect(x-1,0,2,512)
      for(const d of [-1,1])for(let y=20;y<492;y+=7){
        c.strokeStyle='#230f19';c.lineWidth=2.75
        c.beginPath();c.moveTo(x+d*5,y);c.lineTo(x+d*5.64,y+4);c.stroke()
        c.strokeStyle='#d8a178';c.lineWidth=1.2;c.stroke()
      }
    }
    for(let i=0;i<1850;i++){
      const x=rand()*1024,y=rand()*512
      c.strokeStyle=i%3?'#efc6a447':'#37151577'
      c.lineWidth=.45+rand()
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+3,y-1,x+rand()*12,y+rand()*8-4);c.stroke()
    }
    for(let i=0;i<2600;i++){
      c.fillStyle=i%2?'#501c19a8':'#8f291db0'
      c.fillRect(382+rand()*260,192+rand()*117,rand()*5,rand()*2.2)
    }
    const pixels=c.getImageData(0,0,1024,512)
    for(let i=0;i<pixels.data.length;i+=4){
      const n=(rand()-rand())*28
      for(let j=0;j<3;j++)pixels.data[i+j]+=n
    }
    c.putImageData(pixels,0,0)
  })
  const normalMap=leatherNormal(6),roughnessMap=hide(6),aoMap=leatherAO(6)
  for(const layer of [normalMap,roughnessMap,aoMap])layer.repeat.y=3.4
  return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(.48,.48),
    roughnessMap,roughness:.66,aoMap})
}

function profile(t,y){
  const edge=T.MathUtils.smoothstep(Math.abs(y),.061,.127)
  const fold=.024*sin(19*t+17*y)+.017*sin(29*t-35*y)
  const seam=Math.exp(-68*cos(4*t)**2)
  return 1-.018*seam+fold*edge+.005*cos(3*t+y*29)+.003*sin(14*t-y*57)
}
function deflection(d2){
  return d2>.022?0:Math.exp(-d2/.0039)-.14*Math.exp(-((d2-.008)**2)/.000015)
}
function shell({radius,half}){
  const levels=[]
  for(let i=-28;i<=28;i++){
    const t=Math.max(0,Math.abs(i)-2)/26*PI/2
    const y=radius*sin(t)+half*Math.min(1,Math.abs(i)*.5)
    levels.push(new T.Vector2(radius*cos(t),Math.sign(i)*y))
  }
  const geo=new T.LatheGeometry(levels,112,-PI,PI*2)
  const a=geo.attributes.position
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i),t=Math.atan2(x,z)
    const k=profile(t,y)
    a.setXYZ(i,x*k,y,z*k)
  }
  geo.computeVertexNormals()
  const original=a.array.slice()
  const q=new T.Quaternion(),patches=[]
  let active=false
  function deform(equipment){
    if(!active&&!equipment.dents.length)return
    active=!!equipment.dents.length
    patches.length=0
    a.array.set(original)
    for(const hit of equipment.dents){
      const depth=hit.compression*pearLoad(equipment.frame-hit.frame)
      if(!depth)continue
      const normal=point(),impact=point()
      q.setFromUnitVectors(up,normal.set(hit.axis[0],hit.axis[1],-hit.axis[2])).invert()
      normal.set(hit.normal[0],hit.normal[1],-hit.normal[2]).applyQuaternion(q).applyAxisAngle(up,-hit.angle)
      impact.copy(normal).multiplyScalar(radius)
      impact.y+=hit.axial
      patches.push({depth,normal,impact})
      for(let j=0;j<a.count;j++){
        const x=a.getX(j),y=a.getY(j),z=a.getZ(j)
        const r2=(x-impact.x)**2+(y-impact.y)**2+(z-impact.z)**2
        if(r2>.022)continue
        const amount=depth*deflection(r2)
        a.setXYZ(j,x-amount*normal.x,y-amount*normal.y,z-amount*normal.z)
      }
    }
    a.needsUpdate=true;geo.computeVertexNormals()
  }
  return {geo,deform,patches}
}

// The wrist is shared, but the near-camera mitt has a different scale.
// Fit the rendered knuckles to the dent after both arm rigs have posed.
// Never move sensor joints, award contact or pull a withdrawing hand back.
function seatHand(hand,body,patches,model,age){
  if(!hand)return
  hand.updateWorldMatrix(true,true)
  const inv=body.matrixWorld.clone().invert(),local=new T.Matrix4()
  const sample=point(),rest=point(),axis=point()
  const {half,radius}=model
  let gap=.045,near=Infinity
  for(const part of ['Cuero','Pulgar']){
    const m=hand.getObjectByName(part)
    if(!m)continue
    local.multiplyMatrices(inv,m.matrixWorld)
    const p=m.geometry.attributes.position
    for(let j=0;j<p.count;j++){
      sample.fromBufferAttribute(p,j).applyMatrix4(local)
      const y=Math.max(0,Math.abs(sample.y)-half)
      const d2=sample.x**2+sample.z**2+y*y
      near=Math.min(near,d2)
      if(d2>(radius+gap+.007)**2)continue
      // Invert the pressure map locally rather than using a convex
      // plane across the hollow left by the fist.
      rest.copy(sample)
      for(const patch of patches){
        const {normal,impact,depth}=patch
        let k=depth*deflection(rest.distanceToSquared(impact))
        if(!k)continue
        rest.addScaledVector(normal,k)
        rest.addScaledVector(normal,depth*deflection(rest.distanceToSquared(impact))-k)
      }
      const width=profile(Math.atan2(rest.x,rest.z),rest.y)
      const dy=rest.y-T.MathUtils.clamp(rest.y,-half,half)
      const d=Math.sqrt((rest.x**2+rest.z**2)/(width*width)+dy*dy)-radius
      if(d<gap){
        gap=d
        axis.set(rest.x,dy,rest.z)
      }
    }
  }
  if(gap>.034||age>0&&near>(radius+.008)**2||axis.lengthSq()<1e-9)return
  local.copy(hand.parent.matrixWorld).invert().multiply(body.matrixWorld)
  const shift=axis.normalize().multiplyScalar(T.MathUtils.clamp(-gap-.0007,-.034,.028))
  hand.position.add(shift.applyMatrix4(local).sub(sample.setFromMatrixPosition(local)))
  hand.updateWorldMatrix(false,true)
}

function draw(parent,geometry,mat){
  const mesh=new T.Mesh(geometry,mat)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}

// Batch the hardware by finish, keeping the two swivels and the floor
// plate independent of the moving shell and the stretched cords.
function fittings(parent){
  const bins=new Map()
  function part(mat,geometry,x,y,z){
    if(!bins.has(mat))bins.set(mat,[])
    bins.get(mat).push(geometry.translate(x,y,z))
  }
  const tube=(m,x,y,z,r,h,rt=r,n=24)=>part(m,new T.CylinderGeometry(rt,r,h,n),x,y,z)
  const ring=(m,x,y,z,r,w,horizontal=false)=>{
    const g=new T.TorusGeometry(r,w,8,32)
    if(horizontal)g.rotateX(PI/2)
    part(m,g,x,y,z)
  }
  const rod=(m,a,b,r)=>{
    const mid=a.clone().lerp(b,.5),d=b.clone().sub(a)
    const g=new T.CylinderGeometry(r,r,d.length(),12)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()))
    part(m,g,mid.x,mid.y,mid.z)
  }
  const finish=()=>{
    for(const [mat,items] of bins){
      const geo=mergeGeometries(items)
      draw(parent,geo,mat)
      for(const g of items)g.dispose()
    }
  }
  return {part,tube,ring,rod,finish}
}

function hardware(root,body,floor,ceiling,steel,bronze,rubber){
  const fixed=fittings(root)
  const z=floor.z
  fixed.tube(rubber,0,.015,z,.175,.027,.167,48)
  fixed.tube(steel,0,.036,z,.155,.022,.145,48)
  fixed.tube(rubber,0,.056,z,.081,.021,.068)
  fixed.ring(bronze,0,.045,z,.126,.003,true)
  for(let i=0;i<6;i++){
    const a=i*PI/3,x=.103*cos(a),d=z+.103*sin(a)
    fixed.tube(bronze,x,.049,d,.017,.005)
    fixed.tube(steel,x,.057,d,.012,.012,.012,6)
  }
  fixed.tube(steel,0,.091,z,.022,.056)
  fixed.ring(bronze,0,floor.y-.023,z,.027,.007)
  // A rigid offset bracket fits the existing eye of the heavy-bag beam.
  const eye=world([0,2.64,.825])
  fixed.rod(steel,eye,ceiling,.017)
  for(const s of [-1,1]){
    const corner=point(s*.095,3.471,eye.z+.095)
    fixed.rod(steel,corner,point(s*.018,ceiling.y+.07,z),.009)
  }
  fixed.tube(steel,0,ceiling.y+.062,z,.031,.075)
  fixed.ring(bronze,0,ceiling.y+.019,z,.023,.006)
  fixed.finish()
  const links=fittings(body)
  for(const sign of [-1,1]){
    links.tube(rubber,0,.122*sign,0,.046,.015,.046,40)
    links.ring(bronze,0,.127*sign,0,.038,.0015,true)
    links.tube(steel,0,.134*sign,0,.015,.011,.015,8)
    links.ring(steel,0,.148*sign,0,.012,.0038)
    for(let i=0;i<8;i++){
      const x=.033*sin(i*PI/4),z=.033*cos(i*PI/4)
      links.tube(bronze,x,.13*sign,z,.0031,.003,.0031,10)
    }
  }
  links.finish()
}

function cable(root,braid,metal,grip,anchor){
  const line=draw(root,new T.CylinderGeometry(1,1,1,12,1,true),braid)
  const ends=[new T.Group(),new T.Group()]
  for(const end of ends){
    root.add(end)
    const tip=fittings(end)
    tip.tube(grip,0,.042,0,.015,.084,.0115)
    tip.tube(metal,0,.016,0,.017,.023)
    for(let i=0;i<4;i++)tip.tube(grip,0,.064+i*.009,0,.013,.0035)
    tip.finish()
  }
  const dir=point()
  let nominal=0
  return to=>{
    dir.subVectors(to,anchor)
    const d=dir.length()
    nominal||=d
    const r=.0081*Math.sqrt(nominal/d)
    line.position.copy(anchor).lerp(to,.5)
    line.scale.set(r,d,r)
    line.quaternion.setFromUnitVectors(up,dir.normalize())
    ends[0].position.copy(anchor);ends[0].quaternion.copy(line.quaternion)
    ends[1].position.copy(to);ends[1].quaternion.setFromUnitVectors(up,dir.negate())
  }
}

export function crearPeraLoca(w,rays){
  let root,body,skin,lines,model
  const axis=point(),lo=point(),hi=point()
  function build(model){
    root=new T.Group();root.name='Pera loca · doble extremo'
    w.scene.add(root)
    const scale=new T.Group()
    root.add(scale);scale.scale.set(1.58,1.48,1.58)
    body=new T.Group();scale.add(body)
    skin=shell(model)
    const cover=leather(),steel=material(0x79848b,.37,.73)
    const bronze=material(0xc48752,.36,.67),rubber=material(0x222530,.74)
    const grain=fabric(64,128,c=>{
      c.fillStyle='#1a1922';c.fillRect(0,0,64,128)
      for(let i=-64;i<128;i+=8)for(let j=0;j<128;j+=8){
        c.beginPath();c.moveTo(i,j);c.lineTo(i+8,j+8);c.lineWidth=3.1
        c.strokeStyle=(i+j)%32?'#47414a':'#bc7532';c.stroke()
        c.beginPath();c.moveTo(i+4,j+8);c.lineTo(i+12,j);c.lineWidth=2.4
        c.strokeStyle='#151826';c.stroke()
      }
    })
    grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(1,18)
    const braid=new T.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.0004,roughness:.78})
    const bag=draw(body,skin.geo,cover)
    bag.name='Cuero · pera de doble extremo'
    const anchors=model.anchors.map(world)
    hardware(root,body,...anchors,steel,bronze,rubber)
    lines=anchors.map(p=>cable(root,braid,bronze,rubber,p))
    for(const mat of [cover,steel,bronze])rays?.receive(mat,true)
    const shadowMap=fabric(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64)
      g.addColorStop(0,'#0a0711ed');g.addColorStop(.46,'#160e1bc6');g.addColorStop(1,'#06071100')
      c.fillStyle=g;c.fillRect(0,0,128,128)
    })
    const shadow=new T.Mesh(new T.PlaneGeometry(.7,.7),
      new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,opacity:.78}))
    shadow.rotation.x=-PI/2;shadow.position.set(0,.003,anchors[0].z);root.add(shadow)
  }
  function update(bag,reduced,quality,dt){
    model=bag?.circuit?.kind==='double'&&bag.circuit.equipment
    if(!model){if(root)root.visible=false;return}
    if(!root)build(model)
    root.visible=true
    body.parent.position.set(...ringWorld(model.center))
    body.quaternion.setFromUnitVectors(up,axis.set(model.axis[0],model.axis[1],-model.axis[2]))
    body.rotateY(model.twist)
    body.updateWorldMatrix(true,false)
    skin.deform(model)
    lines[0](lo.set(0,-.16,0).applyMatrix4(body.matrixWorld))
    lines[1](hi.set(0,.16,0).applyMatrix4(body.matrixWorld))
    if(rays?.enabled)rays.local(body,lo.set(0,-model.half,0),hi.set(0,model.half,0),1.54*model.radius,3)
  }
  update.seat=hands=>{
    if(!hands||!model)return
    for(const hit of model.dents){
      const age=model.frame-hit.frame
      // At 15 Hz the old camera sample can still be pressing into the
      // leather on the third tick. seatHand checks for actual separation.
      if(age<=2)seatHand(hands[hit.side>0?1:0],body,skin.patches,model,age)
    }
  }
  return update
}
