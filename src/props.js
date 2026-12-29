import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {glove,articulate} from './vision/glove.ts'
import {hide,leatherNormal,leatherAO} from './hide.js'
import {boxingArm,gloveFrame} from './boxing-arm.js'
import {shoulderAt} from './vision/arm.mjs'
import {ringWorld} from './vision/ring.mjs'
import {locker,gloveStyles} from './puerto/vestuario.js'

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
// Replace the flat end caps of the three exported strips with one
// continuous rolled edge. Millimetres, same axis as the leather. The
// innermost row sits inside the forearm even at full pad compression.
function wristWrap(){
  const rows=[
    // axial position, radius, ambient occlusion
    [-149,20,.12],[-153,31,.28],[-153.7,35,.46],[-153,37.6,.72],
    [-151.6,38.7,.91],[-149.4,39,.96],[-144,39.8,.8],[-143.5,39.65,.57],
    [-143.2,40.9,.78],[-142.2,41.75,.97],[-140.7,41.9,1],[-134.3,42.8,.79],
    [-134,42.68,.58],[-133.7,44.05,.82],[-132.5,44.8,.94],
    [-129,45.3,.86],[-124,46.4,.64],[-119,47.1,.32],[-116,47.4,.23]
  ]
  const n=56,pos=[],rgb=[],idx=[]
  for(let j=0;j<rows.length;j++){
    const [y,r,tone]=rows[j]
    for(let i=0;i<n;i++){
      const t=i*2*Math.PI/n,x=Math.cos(t),z=Math.sin(t)
      const bend=2.4*x-1.49*z+1.21*Math.sin(2*t+.17*y)+.54*Math.cos(5*t+.12*y)
      const roll=r+.55*Math.sin(t*3+.11*y)+.34*Math.cos(9*t+.17*y)
      pos.push(roll*x,y+bend,roll*z*.92)
      const k=tone*(.93+.064*Math.cos(3*t-.15*y)+.036*Math.sin(13*t))
      rgb.push(.602*k,.548*k,.449*k)
      const a=n*j+i,b=n*j+(i+1)%n
      if(j)idx.push(a-n,a,b-n,b-n,a,b)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
// Dye and worn finish are fixed to the hide in millimetres. The palm
// stays matte, while the crown takes a higher polish than the strap.
const cutLeather=new Map(),lastLeather=new WeakMap()
export function dressGlove(root,edition,dye,palm){
  const [, ,primary,thread,style]=gloveStyles[edition]||gloveStyles[0]
  const stamp=edition+'-'+(dye??'home')+'-'+(palm??'stock')
  for(const m of root.children){
    const g=m.geometry,cut=cutLeather.get(m.name)
    if(!g||!cut||lastLeather.get(g)===stamp)continue
    const {color:c,edition:detail}=g.attributes
    if(!detail)continue
    lastLeather.set(g,stamp)
    const base=new T.Color(dye??primary),trim=new T.Color(thread)
    const scale=dye?1.86/Math.max(.001,base.r,base.g,base.b):
      (style===2?7.6:style===4?3.9:style===3?2.55:3.24)
    const {cloth,accent,stock}=cut
    c.array.set(stock)
    if(edition||dye){
      const swatch=m.name==='Pulgar'&&[2,3,6].includes(style)?trim:base
      const gain=swatch===trim?1.82:scale
      for(const [i,b] of cloth)c.setXYZ(i,swatch.r*b*gain,swatch.g*b*gain,swatch.b*b*gain)
      if(palm!=null&&cut.palm){
        const inside=new T.Color(palm),[start,end,blue]=cut.palm
        for(let i=start;i<end;i++){
          const value=stock[3*i+2]/blue
          c.setXYZ(i,inside.r*value,inside.g*value,inside.b*value)
        }
      }
      for(const [i,t] of accent)c.setXYZ(i,trim.r*t,trim.g*t,trim.b*t)
    }
    detail.array.fill(style)
    detail.needsUpdate=c.needsUpdate=true
  }
}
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
    const wrap=wrist&&y< -111&&color.getX(i)>.055&&Math.hypot(x,z)<52
    const thumbRoot=section==='Pulgar'?exp(-(((x+57)/17)**2+((y-39)/48)**2)):0
    const dye=(1+.092*mottling+.1*knuckle-.22*gathers-.12*palm)*(1-.34*thumbRoot)*(wrap?.82:1)
    color.setXYZ(i,color.getX(i)*dye,color.getY(i)*dye,color.getZ(i)*dye)
    polish.push(wrap?.99:.59+.061*mottling-.127*knuckle+.045*palm+(wrist ? .052 : 0))
  }
  geometry.setAttribute('finish',new T.Float32BufferAttribute(polish,1))
  const cloth=[],accent=[]
  for(let i=0;i<pos.count;i++){
    const r=color.getX(i),b=color.getZ(i)
    if(b>2*r)cloth.push([i,b])
    else if(r>.18&&r>b*1.6&&pos.getY(i)>-111)accent.push([i,r*1.18])
  }
  cutLeather.set(section,{cloth,accent,stock:color.array.slice()})
  geometry.setAttribute('edition',new T.Uint8BufferAttribute(new Uint8Array(pos.count),1))
  material.metalness=.005
  material.roughnessMap=hide()
  material.aoMap=leatherAO()
  material.normalMap=leatherNormal()
  // Blend slopes in object space before Three transforms the normal. The
  // underside and mirrored mitt then stay lit from the same side as the mesh.
  material.normalMapType=T.ObjectSpaceNormalMap
  material.normalScale=new T.Vector2(.44,.44)
  material.onBeforeCompile=shader=>{
    const varyings='varying float vFinish, vEdition; varying vec3 vHide, vHideNormal;\n'
    shader.vertexShader='attribute float finish,edition; '+varyings+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n vFinish=finish;vEdition=edition;vHide=position*1000.;vHideNormal=normal;')
    shader.fragmentShader=varyings+shader.fragmentShader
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
       float wearBias=0.;
       if(vEdition>.5){
         float a=vHide.x,b=vHide.y;
         float signZone=smoothstep(18.,38.,vHide.z)*(1.-smoothstep(109.,157.,b));
         float curve=foldLine+abs(a)*.46;
         float nick=abs(sin(39.*b+12.*a+.009*a*b));
         float ink=0.;
         vec3 accent=vec3(.72,.56,.31);
         if(vEdition<1.5){
           ink=abs(abs(curve-59.)-5.)-2.;
           accent=vec3(.82,.77,.6);
         }else if(vEdition<2.5){
           ink=min(abs(abs(a)-38.)-2.,abs(curve-86.)-4.5);
           wearBias=-.066;
         }else if(vEdition<3.5){
           ink=abs(a-.35*b+14.)-8.;
           accent=vec3(.026,.05,.071);
         }else if(vEdition<4.5){
           ink=abs(cuff-7.)-2.;
           wearBias=.102;
         }else if(vEdition<5.5){
           ink=abs(length(vec2(a*.96,b-67.))-21.)-2.4;
           accent=vec3(.54,.65,.62);
         }else if(vEdition<6.5){
           ink=abs(abs(a)-39.)-6.;
           accent=vec3(.021,.008,.015);
         }else{
           ink=abs(abs(curve-75.)-9.)-4.;
           accent=vec3(.027,.035,.053);
           wearBias=-.05;
         }
         float stripe=(1.-smoothstep(-aa,aa,ink))*signZone*seamFade;
         diffuseColor.rgb=mix(diffuseColor.rgb,accent,stripe*(.75-.06*nick));
       }
       // One physical grain size on the knuckles, sides and palm. Blend
       // the same three projections for the finish and its surface slopes.
       vec3 hideN=normalize(vHideNormal);
       vec3 w=hideN*hideN;
       w*=w;
       w/=dot(w,vec3(1.));
       vec3 uvw=vHide/86.;
       vec2 finishRG=w.x*texture2D(roughnessMap,uvw.yz).rg
                    +w.y*texture2D(roughnessMap,uvw.zx).rg
                    +w.z*texture2D(roughnessMap,uvw.xy).rg;
       vec2 dx=texture2D(normalMap,uvw.yz).xy*2.-1.;
       vec2 dy=texture2D(normalMap,uvw.zx).xy*2.-1.;
       vec2 dz=texture2D(normalMap,uvw.xy).xy*2.-1.;
       vec3 slope=w.x*vec3(0.,dx)+w.y*vec3(dy.y,0.,dy.x)+w.z*vec3(dz,0.);
       // Rough cotton follows the roll, even on the underside of a
       // mirrored glove. Fade subpixel threads before they start to crawl.
       float weaveAA=length(fwidth(vHide));
       if(vFinish>.965){
         float turn=atan(vHide.z*1.087,vHide.x);
         float band=vHide.y-2.4*cos(turn)+1.49*sin(turn);
         float warp=sin(168.*turn+.49*band);
         float weft=sin(band*4.14+.46*warp);
         float threadMask=1.-smoothstep(.32,1.49,weaveAA);
         float fibre=threadMask*(.14*warp+.11*weft+.066*warp*weft);
         diffuseColor.rgb*=1.+fibre+.035*sin(band*1.41+3.*turn);
         slope*=.42;
         slope+=threadMask*(.14*weft*vec3(0.,1.,0.)+
                 .12*warp*vec3(-hideN.z,0.,hideN.x));
       }
       slope-=hideN*dot(hideN,slope);
      `)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=clamp(vFinish+wearBias+.22*sewn+.054*creaseGlove,.22,.96)*finishRG.g;
      `)
      .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps
        .replace('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0','hideN+normalScale.x*slope'))
      // AO in hide.js is a remap of the height in R. Share the three reads.
      .replace('#include <aomap_fragment>',T.ShaderChunk.aomap_fragment
        .replace('texture2D( aoMap, vAoMapUv ).r','min(1.,154./255.+.49*finishRG.r)'))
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
    let offset=0,palm
    const pieces=gltf.meshes[node.mesh].primitives.map(s=>{
      const g=new T.BufferGeometry(),pos=data(s.attributes.POSITION)
      g.setAttribute('position',pos)
      g.setAttribute('normal',data(s.attributes.NORMAL))
      g.setIndex(data(s.indices))
      const rgb=gltf.materials[s.material].pbrMetallicRoughness.baseColorFactor||[1,1,1]
      // Select the inner leather panel before the primitives are merged.
      // Keep the seam, thumb and cuff separate even if they share a dye.
      if(node.name==='Cuero'&&gltf.materials[s.material].name==='Pigment_091c30')
        palm=[offset,offset+pos.count,rgb[2]]
      offset+=pos.count
      const c=[],uv=[]
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
        const occlusion=leatherPart?.78+.22*Math.min(1,Math.abs(y+20)/60):1
        c.push(rgb[0]*occlusion,rgb[1]*occlusion,rgb[2]*occlusion)
        if(!leatherPart)uv.push((x+z*.19)/86,(y-z*.24)/86)
      }
      if(!leatherPart)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(c,3))
      return g
    })
    if(node.name==='Puno'){
      // Only the three wrap sections end beyond the cuff's lowest seam.
      const end=g=>{g.computeBoundingBox();return g.boundingBox.min.y< -123}
      for(let i=pieces.length-1;i>=0;i--)if(end(pieces[i]))pieces.splice(i,1)
      pieces.push(wristWrap())
    }
    const geom=mergeGeometries(pieces)
    const mat=node.name==='Cristal'?new T.MeshBasicMaterial({vertexColors:true}):
      new T.MeshStandardMaterial({vertexColors:true,metalness:node.name==='Vagon'?.4:.083,roughness:leatherPart?.36:.62})
    if(leatherPart){gloveFinish(mat,geom,node.name);geom.scale(.001,.001,.001)}
    if(palm)cutLeather.get(node.name).palm=palm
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
    return {root,hand,side,bones,thumb,dial,arm,limb:boxing?boxingArm(root,null,side):null}
  })
}

export function poseHands(gloves,show,hands,pov,c,player,time,state,id,dt,arms=null,nearGloves=1){
  const wild=id==='vu'
  gloves?.forEach(({root,hand,side,bones,thumb,dial,arm,limb},i)=>{
    const h=hands?.[i]
    const a=h?.active?h:{x:side*.53,y:0,tilt:0,roll:0,depth:0,curl:[.8,.86,.9,.92,.96]}
    root.visible=!!show&&(pov||!!h?.active)
    if(!root.visible)return
    if(id==='pu')dressGlove(hand.children[0],locker.read(state?.opts?.equipo).glove)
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
    gloves[i].catchAge=-1
    arm.visible=!glove
    if(glove){
      const inv=c.quaternion.clone().invert()
      root.position.set(...ringWorld(glove.fist)).sub(c.position).applyQuaternion(inv)
      // Compensar sólo la ampliación del primer plano. El punto de contacto
      // y el codo siguen anclados en el espacio del ring.
      if(pov&&id==='pu'){
        const z=-root.position.z
        // Ease out the near-field adjustment before meeting a target.
        // Projected elbows, wrists and glove centres stay on the same rays.
        const near=1-T.MathUtils.smoothstep(z,.78,1.04)
        scale=(.91+.21*T.MathUtils.smoothstep(z,.66,1.18))*(1+near*(nearGloves-1))
        // A high guard can come much closer than the calibrated stance.
        // Ease the apparent diameter without moving either joint. The
        // projected size still increases toward the eye, with a smooth
        // return to the selected size before the glove goes out to strike.
        if(z<.432&&state.ring&&state.opts.distancia===1&&state.opts.arm3d===1&&
           state.state==='fight'&&!state.replayShot){
          scale*=.68+.32*T.MathUtils.smoothstep(z,.168,.432)
        }
        const incoming=state.duel?.homeHit
        if(state.ring?.shot?.cover===i&&incoming?.zone==='glove'&&incoming.blocked){
          gloves[i].catchAge=state.frame-incoming.frame
        }
      }
      const local=xyz=>{
        const v=new T.Vector3(...ringWorld(xyz)).sub(c.position).applyQuaternion(inv).sub(root.position)
        return v.divideScalar(scale)
      }
      const {chest,yaw}=state.ring?.player||state.duel.view
      joint=local(glove.elbow)
      const shoulder=local(state.ring&&state.opts.arm3d?shoulderAt(state.ring.player,side):
        [chest[0]+side*(state.bag?.244:.215),chest[1]-(state.bag?.233:state.duel?.19:.05),chest[2]+side*yaw*.18-(state.bag||state.duel?.072:0)])
      if(glove.socket)shoulder.lerp(local(glove.socket),glove.load)
      // The POV skin terminates inside the unseen torso behind the lens.
      // Keep the measured elbow, the wrist and the collision in world space.
      if(!glove.socket&&state.ring&&state.opts.arm3d){
        shoulder.z=Math.max(shoulder.z,(.16-root.position.z)/scale)
        shoulder.y=Math.min(shoulder.y,(-.46-root.position.y)/scale)
      }
      if(state.bag&&!state.bag.camera){
        // Keep the proximal arm below the near plane in the virtual guard.
        const depth=root.position.z+joint.z*scale
        joint.y=Math.min(joint.y,(Math.min(-.43,depth*.81)-root.position.y)/scale)
      }
      gloves[i].joint=joint
      const dir=joint.clone().negate().applyQuaternion(c.quaternion)
      gloveFrame(hand.quaternion,dir,side).premultiply(inv)
      limb(new T.Vector3(),joint,shoulder,null,hand.quaternion,state)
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
      const blow=state?.duel?.last
      const load=blow?.side===side?blow.force*Math.exp(-(state.frame-blow.frame)*.24):0
      const squeeze=state?.bag?.squeeze?.(side)??glove?.pad??Math.min(1,Math.max(glove?.compression||0,load))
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

// A first-person glove is scaled for the lens. At a confirmed catch the
// two collision spheres can be touching while the leather is still apart.
// Measure opposing support planes on the padded pieces (never the cuffs).
export function padEdge(parts,axis,sign,out,probe=null){
  let best=-Infinity
  for(const part of parts){
    const e=part.matrixWorld.elements,p=part.geometry.attributes.position.array
    const x=sign*(axis.x*e[0]+axis.y*e[1]+axis.z*e[2])
    const y=sign*(axis.x*e[4]+axis.y*e[5]+axis.z*e[6])
    const z=sign*(axis.x*e[8]+axis.y*e[9]+axis.z*e[10])
    const t=sign*(axis.x*e[12]+axis.y*e[13]+axis.z*e[14])
    let slot=-1
    if(probe){
      slot=probe(part,x,y,z,t,best)
      if(slot>=0)best=x*p[slot]+y*p[slot+1]+z*p[slot+2]+t
    }else for(let j=0;j<p.length;j+=3){
      const d=x*p[j]+y*p[j+1]+z*p[j+2]+t
      if(d>best){best=d;slot=j}
    }
    if(slot>=0)out.fromArray(p,slot).applyMatrix4(part.matrixWorld)
  }
}
export function seatGloveBlock(gloves,ring,awayGloves){
  if(!gloves||!ring?.foe?.arms||!awayGloves)return
  // Start rolling the incoming wrist only on a converging line to a
  // raised glove. Leave the measured clearance until actual contact.
  const shot=ring.shot
  let closing=-1,near=.356
  if(shot?.target&&!shot.done&&!shot.stop&&!ring.hands.some(h=>h.touch?.guardArm===shot.i)){
    const b=ring.foe.arms[shot.i]?.fist
    if(b)for(let i=0;i<2;i++){
      const a=ring.player.arms[i]?.fist
      if(!a||ring.hands[i].touch)continue
      const d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
      if(d>=near)continue
      const goal=shot.target
      const x=goal[0]-b[0],y=goal[1]-b[1],z=goal[2]-b[2]
      const t=Math.min(1,((a[0]-b[0])*x+(a[1]-b[1])*y+(a[2]-b[2])*z)/Math.max(1e-8,x*x+y*y+z*z))
      if(t<=0||Math.hypot(a[0]-b[0]-x*t,a[1]-b[1]-y*t,a[2]-b[2]-z*t)>.215)continue
      near=d;closing=i
    }
  }
  for(let i=0;i<2;i++){
    const touch=ring.hands[i].touch,g=gloves[i]
    if(!g?.root.visible)continue
    // A stationary guard can reset its own strike path on the next
    // camera frame. The incoming glove is still loaded until it peels
    // off. Follow that glove's clock, even on a repeated camera sample.
    const approaching=i===closing
    const caught=approaching||shot?.cover===i&&shot.stop&&g.catchAge>=0
    if(!caught&&(touch?.zone!=='glove'||!touch.blocked))continue
    const index=caught?ring.shot.i:touch.guardArm
    const away=awayGloves[index]
    const a=ring.player.arms[i]?.fist,b=ring.foe.arms[index]?.fist
    if(!away||!a||!b)continue
    const distance=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
    const pressure=approaching?1-T.MathUtils.smoothstep(distance,.186,.356):
      (1-T.MathUtils.smoothstep(distance,.186,.222))*
      (caught?1-T.MathUtils.smoothstep(g.catchAge,1,5):1)
    if(!pressure||distance<.17)continue
    const {root,hand}=g
    hand.updateWorldMatrix(true,true)
    away.updateWorldMatrix(true,true)
    const player=[hand.getObjectByName('Cuero'),hand.getObjectByName('Pulgar')]
    const rival=[away.getObjectByName('Cuero'),away.getObjectByName('Pulgar')]
    if(!player[0]||!player[1]||!rival[0]||!rival[1])continue
    const axis=new T.Vector3(...ringWorld(b)).sub(new T.Vector3(...ringWorld(a))).normalize()
    const p=new T.Vector3(),q=new T.Vector3(),normal=new T.Vector3(),pivot=new T.Vector3()
    // Refine the separating plane as a turned thumb comes into view.
    function separation(steps){
      let gap=-Infinity
      for(let j=0;j<steps;j++){
        padEdge(player,axis,1,p);padEdge(rival,axis,-1,q)
        q.sub(p)
        const depth=q.dot(axis)
        if(depth>gap){
          gap=depth;normal.copy(axis);pivot.copy(p)
          if(caught)pivot.add(q)
        }
        axis.addScaledVector(q.addScaledVector(axis,-depth),3.6/(1+.42*j)).normalize()
      }
      axis.copy(normal)
      return gap
    }
    const gap=separation(caught?6:4)
    if(gap<=0)continue
    // Seat the moving mitt, never push an observed stationary guard toward
    // the camera. Rotate around its cuff and keep both elbow anchors.
    const mitt=caught?away:hand,parent=caught?away.parent:root
    const origin=mitt.position.clone(),start=mitt.quaternion.clone()
    const inv=parent.matrixWorld.clone().invert()
    const cushion=approaching?.006+Math.max(0,distance-.186)*1.56:0
    const travel=pressure*Math.min(caught?.094:.067,gap+(caught?.0055:.0016)-cushion)
    if(travel<=0)continue
    const shift=normal.clone().multiplyScalar(caught?-travel:travel).applyMatrix3(new T.Matrix3().setFromMatrix4(inv))
    pivot.applyMatrix4(inv).sub(origin)
    const along=new T.Vector3(0,1,0).applyQuaternion(start)
    const length=Math.max(.13,.14*mitt.scale.y+pivot.dot(along))
    const turn=new T.Quaternion().setFromUnitVectors(along,along.clone().multiplyScalar(length).add(shift).normalize())
    mitt.position.add(shift).add(pivot).sub(pivot.applyQuaternion(turn))
    mitt.quaternion.premultiply(turn)
    // The first rotation can bring a different part of the pad forward.
    // Estimate closure again before settling the wrist under compression.
    mitt.updateWorldMatrix(false,true)
    const closure=gap-separation(caught?6:3)
    if(closure>.001){
      const t=Math.min(1.35,travel/closure)
      mitt.position.lerp(origin,1-t)
      mitt.quaternion.slerp(start,1-t)
    }
  }
}
