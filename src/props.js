import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {glove,articulate} from './vision/glove.ts'
import {ringWorld} from './vision/ring.mjs'

// A small repeating grain, with occasional long creases breaking up the specular
// reflection. The mesh and leather share a physical scale across both wrists.
let grain
export function leather(){
  if(grain)return grain
  const size=256,data=new Uint8Array(size*size*4)
  let seed=257
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++){
    seed=Math.imul(seed,1664525)+1013904223|0
    const q=118+(seed>>>25)*.53+32*Math.cos(.36*x+Math.cos(y*.15)*5)*Math.sin(y*.44)
    data.set([q,q,q,255],i);i+=4
  }
  grain=new T.DataTexture(data,size,size)
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.magFilter=T.LinearFilter
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter
  grain.needsUpdate=true
  return grain
}

// The Blender exporter emits indexed, uncompressed, identity-transform rigid
// sections. Collapse their individual pigments to one vertex-colour draw per part.
let prototype
export function prop(){
  if(prototype)return prototype.clone()
  const b=Uint8Array.from(atob(PROP),x=>x.charCodeAt(0))
  const len=new DataView(b.buffer).getUint32(12,true)
  const gltf=JSON.parse(new TextDecoder().decode(b.subarray(20,20+len)))
  function data(index){
    const a=gltf.accessors[index],v=gltf.bufferViews[a.bufferView]
    const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType]
    const arity=a.type==='VEC3'?3:1
    return new T.BufferAttribute(new Type(b.buffer,28+len+(v.byteOffset||0)+(a.byteOffset||0),a.count*arity),arity)
  }
  prototype=new T.Group()
  for(const node of gltf.nodes){
    if(node.mesh==null){prototype.name=node.name;continue}
    const leatherPart=['Pulgar','Cuero','Puno'].includes(node.name)
    const pieces=gltf.meshes[node.mesh].primitives.map(s=>{
      const g=new T.BufferGeometry(),pos=data(s.attributes.POSITION)
      g.setAttribute('position',pos)
      g.setAttribute('normal',data(s.attributes.NORMAL))
      g.setIndex(data(s.indices))
      const rgb=gltf.materials[s.material].pbrMetallicRoughness.baseColorFactor||[1,1,1]
      const c=[],uv=[]
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
        const occlusion=leatherPart?.78+.22*Math.min(1,Math.abs(y+20)/60):1
        c.push(rgb[0]*occlusion,rgb[1]*occlusion,rgb[2]*occlusion)
        uv.push((x+z*.19)/86,(y-z*.24)/86)
      }
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(c,3))
      return g
    })
    const geom=mergeGeometries(pieces)
    const mat=node.name==='Cristal'?new T.MeshBasicMaterial({vertexColors:true}):
      new T.MeshStandardMaterial({vertexColors:true,metalness:node.name==='Vagon'?.4:.083,roughness:leatherPart?.36:.62})
    if(leatherPart){geom.scale(.001,.001,.001);mat.bumpMap=leather();mat.bumpScale=.00052}
    if(node.name==='Aspas')geom.translate(0,-1.96,-.65)
    const section=new T.Mesh(geom,mat)
    if(node.name==='Aspas')section.position.set(0,1.96,.65)
    section.name=node.name
    prototype.add(section)
  }
  return prototype.clone()
}

function ring(parent,r,y,h,color){
  const m=new T.Mesh(new T.CylinderGeometry(r,r*1.018,h,28),new T.MeshStandardMaterial({color,roughness:.48}))
  m.position.y=y;m.scale.z=.85;parent.add(m)
  return m
}
// Both arm segments meet at the *measured* elbow. The cuff follows the
// forearm axis, including hooks that cross the camera's centre line.
function boxingArm(root){
  const skin=new T.MeshStandardMaterial({color:0xab5b40,roughness:.56})
  const segment=(profile,material=skin)=>{
    const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),22)
    const mesh=new T.Mesh(geometry,material)
    root.add(mesh)
    return mesh
  }
  const fore=segment([[.001,-.18],[.064,-.1],[.076,.02],[.087,.23],[.085,.41],[.074,.57],[.065,.72],[.058,.9],[.048,1],[.001,1.04]])
  const upper=segment([[.001,-.22],[.073,-.13],[.106,0],[.115,.17],[.108,.29],[.097,.46],[.091,.64],[.074,.83],[.069,1],[.001,1.14]])
  const edge=segment([[.111,.31],[.109,.34],[.108,.36],[.104,.38]],
    new T.MeshStandardMaterial({color:0x15213b,roughness:.68}))
  const axis=new T.Vector3(0,1,0)
  function fit(mesh,start,end){
    const dir=end.clone().sub(start)
    mesh.position.copy(start)
    mesh.scale.y=dir.length()
    mesh.quaternion.setFromUnitVectors(axis,dir.normalize())
  }
  return (fist,elbow,shoulder)=>{
    fore.visible=upper.visible=edge.visible=!!fist
    if(!fist)return
    fit(fore,elbow,fist);fit(upper,shoulder,elbow);fit(edge,shoulder,elbow)
  }
}
export function gauntlets(camera,id){
  const wild=id==='vu',boxing=id==='pu'
  const materials=[.67,.34,.42].map((r,i)=>new T.MeshStandardMaterial({vertexColors:true,metalness:i===1&&!wild?.54:.09,roughness:r}))
  materials[0].bumpMap=leather();materials[0].bumpScale=.00018
  if(!wild)materials[2].emissive.setHex(0x23b9ff)
  return [-1,1].map(side=>{
    const root=new T.Group(),hand=new T.Group()
    root.add(hand);camera.add(root)
    let bones,thumb,dial
    if(boxing){
      const padded=prop()
      thumb=padded.getObjectByName('Pulgar')
      hand.add(padded)
    }else{
      bones=glove(hand,materials,wild)
      ring(hand,.077,-.108,.035,wild?0x573120:0x122634)
      ring(hand,.078,-.122,.006,wild?0xbca274:0xdde9f1)
      const face=new T.Mesh(new T.CylinderGeometry(.046,.048,.018,32),new T.MeshStandardMaterial({color:wild?0x946334:0x37526c,metalness:.57}))
      face.rotation.x=Math.PI/2;face.position.set(0,-.107,.068);hand.add(face)
      const inset=new T.Mesh(new T.CircleGeometry(.04,32),new T.MeshBasicMaterial({color:0x061423}))
      inset.position.set(0,-.107,.078);hand.add(inset)
      dial=new T.Mesh(new T.RingGeometry(.027,.035,42,1,0,Math.PI*2),new T.MeshBasicMaterial({color:wild?0xffbf56:0x25fafa}))
      dial.position.set(0,-.107,.079);hand.add(dial)
      if(!wild){
        const cell=new T.Mesh(new T.RingGeometry(.012,.019,32),new T.MeshBasicMaterial({color:0x5cfffc}))
        cell.position.set(0,-.037,.064);hand.add(cell);hand.userData.charge=cell
      }
    }
    const arm=ring(root,.069,-.30,.44,wild?0x23554c:boxing?0x964f35:0x172c48)
    return {root,hand,side,bones,thumb,dial,arm,limb:boxing?boxingArm(root):null}
  })
}

export function poseHands(gloves,show,hands,pov,c,player,time,state,id,dt,arms=null){
  const wild=id==='vu'
  gloves?.forEach(({root,hand,side,bones,thumb,dial,arm,limb},i)=>{
    const h=hands?.[i]
    const a=h?.active?h:{x:side*.53,y:0,tilt:0,roll:0,depth:0,curl:[.8,.86,.9,.92,.96]}
    root.visible=!!show&&(pov||!!h?.active)
    if(!root.visible)return
    const scale=pov?1.12:wild?.63:.79
    const phase=player?player.t/Math.max(player.duration||1,1):0
    let punch=pov&&player&&player.side===side?
      player.action==='wind'?.45*phase*phase:player.action==='hit'?.45+.55*Math.sin(phase*1.57):
      player.action==='recover'?Math.cos(phase*1.57)**2:0:0
    const guard=pov&&player?.action==='guard'
    const lift=hand.userData.lift=T.MathUtils.damp(hand.userData.lift||0,guard?1:0,24,dt)
    const flex=h?.pose?.fold??.65
    const breath=.005*Math.sin(2.73*time+i*.4)
    const span=Math.min(1,c.aspect)
    let x=(side*(.24-lift*.123)+a.x*.111)*(1-.68*punch)*span
    let y=-.329+lift*.188+a.y*.134+punch*(player?.high?.393:.015)+breath
    if(!pov){
      const reach=wild?.148:.315
      x=(side*reach+a.x*(wild?.066:.14))*span
      y=-(wild?.256:.299)+.082*a.y+breath+(h.grip?.019:0)-(state?.phase==='cover'?.11:0)
    }
    const advance=state?.cool?state.cool*.25:0
    root.position.set(x,y,-.62-a.depth*.106-.61*punch+advance)
    const glove=arms?.[i]
    if(arms&&!glove){root.visible=false;return}
    arm.visible=!glove
    if(glove){
      const inv=c.quaternion.clone().invert()
      root.position.set(...ringWorld(glove.fist)).sub(c.position).applyQuaternion(inv)
      const local=xyz=>{
        const v=new T.Vector3(...ringWorld(xyz)).sub(c.position).applyQuaternion(inv).sub(root.position)
        v.x*=side
        return v.divideScalar(scale)
      }
      const {chest,yaw}=state.ring.player
      const joint=local(glove.elbow)
      const shoulder=local([chest[0]+side*.215,chest[1]-(state.bag?.125:.05),chest[2]+side*yaw*.18])
      limb(new T.Vector3(),joint,shoulder)
      const dir=joint.clone().normalize()
      punch=T.MathUtils.clamp(dir.z,0,1)
      hand.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),dir)
      hand.rotateY(-.19+.19*(a.roll||0))
      hand.rotateZ(.06*side)
    }else limb?.()
    root.scale.set(side*scale,scale,scale)
    const elbow=a.elbow&&a.wrist?T.MathUtils.clamp((a.wrist.x-a.elbow.x)*side,-.56,.56):0
    if(!glove){
      arm.rotation.z=.31-.32*elbow
      arm.rotation.x=-.76-.33*punch
      arm.position.set(.065+elbow*.04,-.24,.153)
    }
    if(!glove)hand.rotation.set(-.23-.68*punch-.11*flex,-.26+.41*(a.roll||0)*side,.3+.48*a.tilt*side-.26*lift)
    if(thumb){
      thumb.rotation.z=.164*(flex-.7);thumb.position.x=.019*(flex-.7)
      hand.scale.set(1+punch*.073,1-punch*.07,1)
    }else{
      const pinch=articulate(bones,a,0,.066,breath*2)
      if(!wild){
        const cell=hand.userData.charge
        cell.visible=!!state?.charged
        cell.scale.setScalar(1.36+.19*Math.sin(time*6))
      }
      dial.geometry.setDrawRange(0,6*Math.max(1,Math.round(42*(wild?.1+.9*Math.max(pinch,flex):Math.min(1,(state?.ammo??8)/8)))))
      dial.material.color.set(wild?pinch>.65?0xfff9d6:0xffb534:state?.phase==='cover'?0x64ff96:state?.ammo<3?0xff5533:0x62fdff)
    }
  })
}
