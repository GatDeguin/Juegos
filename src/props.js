import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {glove,articulate} from './vision/glove.ts'
import {hide,leatherNormal,leatherAO} from './hide.js'
import {boxingArm,gloveFrame} from './boxing-arm.js'
import {shoulderAt} from './vision/arm.mjs'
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
// Dye and worn finish are fixed to the hide in millimetres. The palm
// stays matte, while the crown takes a higher polish than the strap.
function gloveFinish(material,geometry,section){
  const pos=geometry.getAttribute('position')
  const color=geometry.getAttribute('color')
  const polish=[]
  const {sin,cos,exp}=Math
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const mottling=sin(.09*x+.061*y)*cos(.13*z-.052*y)+.57*sin(.23*y+.19*z)
    const knuckle=section==='Cuero'?exp(-(((y-115)/54)**2+((x-11)/79)**2)):0
    const wrist=section==='Puno'
    const palm=z<0&&y<77?Math.min(1,-z/54):0
    const gathers=exp(-((y/27)**2))
    const wrap=wrist&&y< -122
    const thumbRoot=section==='Pulgar'?exp(-(((x+57)/17)**2+((y-39)/48)**2)):0
    const dye=(1+.092*mottling+.1*knuckle-.22*gathers-.12*palm)*(1-.34*thumbRoot)*(wrap?.82:1)
    color.setXYZ(i,color.getX(i)*dye,color.getY(i)*dye,color.getZ(i)*dye)
    polish.push(wrap?.99:.59+.061*mottling-.127*knuckle+.045*palm+(wrist ? .052 : 0))
  }
  geometry.setAttribute('finish',new T.Float32BufferAttribute(polish,1))
  material.metalness=.005
  material.roughnessMap=hide()
  material.aoMap=leatherAO()
  material.normalMap=leatherNormal()
  material.normalScale=new T.Vector2(.44,.44)
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float finish; varying float vFinish; varying vec3 vHide;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish=finish;vHide=position*1000.;')
    shader.fragmentShader='varying float vFinish; varying vec3 vHide;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
       // Doble costura en la vuelta del guante. La puntada se curva con la pieza.
       float foldLine=vHide.y+.00125*vHide.x*vHide.x-1.64*sin(vHide.z*.052);
       float cuff=abs(abs(foldLine+83.)-16.);
       float aa=max(.21,fwidth(foldLine)*.64);
       float edgeBand=1.-smoothstep(.63,1.91+aa,cuff);
       float thread=1.-smoothstep(.42,1.1+aa,abs(cuff-3.1));
       float dash=smoothstep(-.47,.14,sin((vHide.x+.52*vHide.z)*1.21));
       float seamFade=1.-smoothstep(.62,2.86,aa);
       float sewn=thread*dash*seamFade;
       diffuseColor.rgb*=1.-.49*edgeBand*seamFade;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.63,.37),.73*sewn);
       float creaseGlove=exp(-abs(foldLine-15.)*.035)*sin(foldLine*.59+sin(vHide.x*.18));
       diffuseColor.rgb*=1.+.135*creaseGlove*seamFade;
      `)
      .replace('#include <roughnessmap_fragment>',T.ShaderChunk.roughnessmap_fragment
        .replace('float roughnessFactor = roughness;', 'float roughnessFactor = clamp(vFinish+.22*sewn+.054*creaseGlove,.22,.96);'))
  }
}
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
    if(leatherPart){gloveFinish(mat,geom,node.name);geom.scale(.001,.001,.001)}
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
    let scale=pov?1.12:wild?.63:.79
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
    let joint
    gloves[i].joint=null
    arm.visible=!glove
    if(glove){
      const inv=c.quaternion.clone().invert()
      root.position.set(...ringWorld(glove.fist)).sub(c.position).applyQuaternion(inv)
      // Compensar sólo la ampliación del primer plano. El punto de contacto
      // y el codo siguen anclados en el espacio del ring.
      if(pov&&id==='pu')scale=.91+.21*T.MathUtils.smoothstep(-root.position.z,.66,1.18)
      const local=xyz=>{
        const v=new T.Vector3(...ringWorld(xyz)).sub(c.position).applyQuaternion(inv).sub(root.position)
        return v.divideScalar(scale)
      }
      const {chest,yaw}=state.ring?.player||state.duel.view
      joint=local(glove.elbow)
      const shoulder=local(state.ring&&state.opts.arm3d?shoulderAt(state.ring.player,side):
        [chest[0]+side*(state.bag?.244:.215),chest[1]-(state.bag?.233:state.duel?.19:.05),chest[2]+side*yaw*.18-(state.bag||state.duel?.072:0)])
      // The POV skin terminates inside the unseen torso behind the lens.
      // Keep the measured elbow, the wrist and the collision in world space.
      if(state.ring&&state.opts.arm3d){
        shoulder.z=Math.max(shoulder.z,(.16-root.position.z)/scale)
        shoulder.y=Math.min(shoulder.y,(-.46-root.position.y)/scale)
      }
      if(state.bag&&!state.bag.camera){
        // Keep the proximal arm below the near plane in the virtual guard.
        const depth=root.position.z+joint.z*scale
        joint.y=Math.min(joint.y,(Math.min(-.43,depth*.81)-root.position.y)/scale)
      }
      gloves[i].joint=joint
      limb(new T.Vector3(),joint,shoulder)
      const dir=joint.clone().negate().applyQuaternion(c.quaternion)
      gloveFrame(hand.quaternion,dir,side).premultiply(inv)
    }else limb?.()
    root.scale.set((glove?1:side)*scale,scale,scale)
    const elbow=a.elbow&&a.wrist?T.MathUtils.clamp((a.wrist.x-a.elbow.x)*side,-.56,.56):0
    if(!glove){
      arm.rotation.z=.31-.32*elbow
      arm.rotation.x=-.76-.33*punch
      arm.position.set(.065+elbow*.04,-.24,.153)
    }
    if(!glove)hand.rotation.set(-.23-.68*punch-.11*flex,-.26+.41*(a.roll||0)*side,.3+.48*a.tilt*side-.26*lift)
    if(thumb){
      thumb.rotation.z=.164*(flex-.7);thumb.position.x=.019*(flex-.7)
      const bag=state?.bag,hit=bag?.dents.findLast(d=>d.side===side)
      const age=hit?bag.frame-hit.frame:99
      const blow=state?.duel?.last
      const load=blow?.side===side?blow.force*Math.exp(-(state.frame-blow.frame)*.24):0
      const squeeze=hit?hit.power*Math.exp(-age*.38)*Math.sin(.76*age+.49):glove?.pad??Math.min(1,Math.max(glove?.compression||0,load))
      hand.scale.set((glove?side:1)*(1+squeeze*.098),1-squeeze*.19,1+squeeze*.073)
      if(glove)hand.position.copy(joint).normalize().multiplyScalar(.028+.011*squeeze)
      else hand.position.set(0,0,0)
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
