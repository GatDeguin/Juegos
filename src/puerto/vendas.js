import * as T from 'three'
import {bareHand} from './manos.js'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {PI,sin,cos}=Math
const {smoothstep}=T.MathUtils
let linen

// The same cotton on the roll, free end and wrist. Wale and weft share
// a repeating height field with a faint selvage and occasional dark fibre.
function weave(){
 if(linen)return linen
 const c=document.createElement('canvas')
 c.width=256;c.height=128
 const ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height)
 let seed=1549
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
   const k=4*(j*c.width+i),edge=Math.min(j,127-j)
   const strand=sin(PI*i/2+sin(.62*j)*.24)*cos(PI*j/2)+.56*cos(PI*j/3.2)
   const y=165+13*strand+rand()*22-33*(edge<2)-21*(edge>5&&edge<8)
   im.data.set([y,y*.963,y*.905,255],k)
 }
 ctx.putImageData(im,0,0)
 const map=new T.CanvasTexture(c)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 linen=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.00054,roughness:.86,side:T.DoubleSide})
 return linen
}
function add(parent,geometry,material){
 const obj=new T.Mesh(geometry,material)
 parent.add(obj)
 obj.frustumCulled=false
 obj.castShadow=obj.receiveShadow=true
 return obj
}
// A cloth envelope from support planes in the bisector of the hand and
// forearm. An oblique section avoids pinching the inside of a flexed
// wrist. The small atlas forearm and the larger fighter meet under it.
const sectors=28,levels=33,dy=.004,offset=-.092,turns=4,turnColumns=turns*48+1
const knuckleTone=new T.Color(.82,1.08,1.32),restTone=new T.Color(.98,1.12,1.26)
const sx=Array.from({length:sectors},(_,i)=>sin(i*2*PI/sectors))
const sz=Array.from({length:sectors},(_,i)=>cos(i*2*PI/sectors))
const U=v(0,1,0)
function winding(parent,coach=false){
 const total=sectors*levels
 const support=new Float32Array(total),radius=new Float32Array(total)
 const toPalm=new T.Quaternion(),fromPalm=new T.Quaternion(),d=v()
 const local=new T.Matrix4(),point=v(),sample=v(),origin=v()
 const segments=[],vertices=[]
 const steps=turnColumns-1,edge=[0,.017,.045,.095,.21,.41,.63,.8,.91,.97,.99,1]
 const g=new T.PlaneGeometry(1,1,steps,edge.length-1)
 const p=g.attributes.position,uv=g.attributes.uv
 const color=new T.BufferAttribute(new Float32Array(p.count*3),3)
 g.setAttribute('color',color)
 const mat=weave().clone()
 mat.vertexColors=true
 const mesh=add(parent,g,mat)
 let skin,hand,arm,preparedBroad
 const bands=new Float32Array(p.count*2)
 const center=y=>-Math.sqrt(y*y+.000025)
 const scale=coach?.89/1.05:1
 // Spread a point to its two neighbouring sections. Propagating each
 // facing separately keeps the radius changes continuous in motion.
 function enclose(p,forearm){
   const y=p.y/scale,at=(y-offset)/dy
   if(at< -9||at>levels+5)return
   const m=center(y),x=p.x/scale-d.x*m,z=p.z/scale-d.z*m
   const a=Math.max(0,Math.min(levels-2,Math.floor(at)))
   const lo=Math.abs(at-a)*dy,hi=Math.abs(at-a-1)*dy
   const slope=forearm?.13:.35
   const before=(at>=a?slope:1.45)*lo,after=(at>=a+1?slope:1.45)*hi
   for(let i=0,k=a*sectors;i<sectors;i++,k++){
     const r=x*sx[i]+z*sz[i]
     if(r-before>support[k])support[k]=r-before
     if(r-after>support[k+sectors])support[k+sectors]=r-after
   }
 }
 function fit(actor,axis,body,side,role){
   mesh.visible=true
   if(mesh.parent!==actor)actor.add(mesh)
   d.copy(axis).applyQuaternion(actor.quaternion.clone().invert()).normalize()
   point.copy(d).add(U).normalize()
   toPalm.setFromUnitVectors(U,point)
   fromPalm.copy(toPalm).invert()
   d.applyQuaternion(fromPalm).divideScalar(Math.max(.62,d.y))
   support.fill(.014)
   // Each posed grip is fixed in its own coordinates. Cache only the
   // part of the skinned hand near the heel and the base of the thumb.
   if(!hand||hand.role!==role){
     actor.updateWorldMatrix(true,false)
     actor.updateMatrixWorld(true)
     skin=actor.children[0].children.find(o=>o.isSkinnedMesh)
     local.copy(actor.matrixWorld).invert().multiply(skin.matrixWorld)
     hand={role,pts:[]}
     for(const i of new Set(skin.geometry.index.array)){
       skin.getVertexPosition(i,point).applyMatrix4(local)
       if(point.y<.092)hand.pts.push(point.clone())
     }
   }
   for(const h of hand.pts)enclose(point.copy(h).applyQuaternion(fromPalm),false)
   if(body){
     if(!arm){
       const ix=body.geometry.attributes.skinIndex,id=side?12:8
       arm=[]
       const indices=body.geometry.index.array,seen=new Set()
       for(let i=0;i<ix.count;i++)if(ix.getX(i)===id||ix.getX(i)===id+1){
         arm.push(i)
         vertices[i]=v()
       }
       for(let i=0;i<indices.length;i++){
         const a=indices[i],b=indices[i%3===2?i-2:i+1]
         if(!vertices[a]||!vertices[b])continue
         const key=Math.min(a,b)*ix.count+Math.max(a,b)
         if(!seen.has(key))segments.push([vertices[a],vertices[b]])
         seen.add(key)
       }
     }
     local.copy(actor.matrixWorld).invert().multiply(body.matrixWorld)
     for(const i of arm){
       const vertex=body.getVertexPosition(i,vertices[i]).applyMatrix4(local).applyQuaternion(fromPalm)
       enclose(vertex,true)
     }
     // The elbow atlas has sparse rings. Sample their connecting edges
     // at the same pitch as the fabric to bridge the space between rows.
     for(const [a,b] of segments){
       if(Math.max(a.y,b.y)<offset-.014)continue
       const count=Math.ceil(Math.abs(a.y-b.y)/dy)
       for(let j=1;j<count;j++)enclose(point.lerpVectors(a,b,j/count),true)
     }
   }else{
     // Elastic at the rolled back cuff and the short exposed forearm.
     const spin=new T.Quaternion().setFromUnitVectors(U,d.clone().normalize())
     for(let i=0;i<sectors;i++){
       for(const [y,r] of [[-.084,.045],[-.071,.041],[-.062,.039],[-.047,.032],[-.025,.028]]){
         enclose(point.set(sx[i]*r,y,sz[i]*r).applyQuaternion(spin),true)
       }
     }
   }
   for(let k=total-sectors-1;k>=0;k--){
     const r=support[k+sectors]-(k<sectors*21?.12:.35)*dy
     if(r>support[k])support[k]=r
   }
   for(let k=sectors;k<total;k++){
     const r=support[k-sectors]-(k<sectors*21?.34:1.45)*dy
     if(r>support[k])support[k]=r
   }
   for(let j=0;j<total;j+=sectors)for(let i=0;i<sectors;i++){
     let r=.067
     for(let n=-6;n<=6;n++){
       const s=support[j+(i+n+sectors)%sectors]
       r=Math.min(r,s/sz[Math.abs(n)])
     }
     radius[j+i]=r
   }
   const broad=role==='receiving'
   if(broad!==preparedBroad)pattern(broad)
   for(let i=0;i<=steps;i++){
     const a=i/steps*turns*2*PI+.76
     for(let k=i;k<p.count;k+=turnColumns){
       at(point,a,bands[2*k],bands[2*k+1])
       p.setXYZ(k,point.x,point.y,point.z)
     }
   }
   p.needsUpdate=true
   g.computeVertexNormals()
 }
 function pattern(broad){
   preparedBroad=broad
   for(let i=0;i<=steps;i++){
     const t=i/steps,a=t*turns*2*PI+.76
     const phase=t-.081*sin(2*PI*t)
     const fold=.00063*sin(4*a+.73)+.00031*sin(8*a-.23)+.00016*sin(13*a-.18)
     const seam=.0017*sin(a-.58*t)+.00074*cos(3*a+t)
     const mid=(broad?-.064+.068*phase:-.039+.041*phase)+seam
     for(let j=0;j<edge.length;j++){
       const q=edge[j],k=j*(steps+1)+i
       const y=mid+(broad?.035:.028)*(.5-q)
       const hem=smoothstep(q,.943,1)
       const rise=smoothstep(q,0,.047)
       const lift=.0021+(broad?.0035:.0028)*q+fold+.0005*rise-.00145*hem
       bands[2*k]=y
       bands[2*k+1]=lift
       const l=.71+.29*rise-.27*hem-.12*Math.exp(-((q-.44)**2)*54)+.018*sin(7*a-13*q)
       color.setXYZ(k,l,l,l*.988)
       uv.setXY(k,turns*3.35*t,1-q)
     }
   }
   uv.needsUpdate=color.needsUpdate=true
 }
 function at(out,a,y,bias){
   const u=(y-offset)/dy,h=Math.floor(u),f=u-h
   const q=a*sectors/(2*PI),k=Math.floor(q),t=q-k
   const i=h*sectors+(k%sectors+sectors)%sectors,j=h*sectors+((k+1)%sectors+sectors)%sectors
   const r=bias+(radius[i]*(1-t)+radius[j]*t)*(1-f)+(radius[i+sectors]*(1-t)+radius[j+sectors]*t)*f
   sample.set(r*sin(a),y,r*cos(a))
   origin.copy(d).multiplyScalar(center(y));origin.y=0
   return out.copy(sample).add(origin).multiplyScalar(scale).applyQuaternion(toPalm)
 }
 return {mesh,fit}
}

// The dart grip's "open" pose still curls the fingertips into the opposite
// palm. For this exchange only, align each phalanx in the hand's own frame
// while retaining the original axial twist. Mirror after posing, not before.
const prepared=new Map()
export function fitPalm(actor,role){
 if(!actor||(role!=='support'&&role!=='receiving'))return
 const mesh=actor.children[0].children.find(o=>o.isSkinnedMesh)
 if(!mesh)return
 const bones=mesh.skeleton.bones
 let joints=prepared.get(role)
 if(!joints){
   joints=[]
   const orientation=bones[4].quaternion
   const offset=v(),aim=v(),turn=new T.Quaternion()
   const finger=(first,tip,goals)=>{
     const parent=orientation.clone()
     if(first!==5)parent.multiply(bones[first-1].quaternion)
     for(let j=0;j<3;j++){
       const i=first+j
       const joint=parent.clone().multiply(bones[i].quaternion).normalize()
       if(j<2)offset.copy(bones[i+1].position)
       else offset.fromArray(tip)
       offset.normalize().applyQuaternion(joint)
       aim.fromArray(goals[j]).normalize()
       joint.premultiply(turn.setFromUnitVectors(offset,aim))
       joints.push([i,parent.clone().invert().multiply(joint).normalize()])
       parent.copy(joint)
     }
   }
   // Axes of the last segments follow their actual fingertip vertices.
   const lift=role==='support'?.08:.04
   finger(9,[25,-192,200],[[.075,1,lift],[.028,1,lift+.065],[-.021,1,lift+.155]])
   finger(13,[-20,-199,180],[[.008,1,lift],[.018,1,lift+.048],[.021,1,lift+.164]])
   finger(17,[-50,-249,143],[[-.041,1,lift+.032],[0,1,lift+.098],[.039,1,lift+.18]])
   finger(21,[-27,-198,81],[[-.108,1,lift+.061],[-.039,1,lift+.132],[.047,1,lift+.255]])
   finger(5,[63,-180,236],[[1,.55,.93],[.68,1,.53],[.12,1,.32]])
   prepared.set(role,joints)
 }
 for(const [i,q] of joints)bones[i].quaternion.copy(q)
}

// Offsets in metres, followed by directional slopes in the receiving
// palm's frame. The sleeves face different ways in the two scenes.
// Calibrated on both posed skins in tools/test-pulso-apoyo.mjs.
export const palmSettings=[
  [.19216,.05135,-.11491,.02225,1.12336,.08614],
  [.29364,.04331,.12373,.02897,-.58697,.04513]
]
export function palmMarks(at,axis,palm,opening,settings=palmSettings[opening?0:1]){
 const [along,down,side,tilt,yaw,roll]=settings
 const n=palm.clone().addScaledVector(axis,-palm.dot(axis)).normalize()
 const z=v().crossVectors(axis,n).multiplyScalar(opening?1:-1)
 const receiving={axis,wrist:at,palm,curl:.073,wrapped:true,role:'receiving'}
 const support={wrist:at.clone().addScaledVector(axis,along).addScaledVector(n,down).addScaledVector(z,side),
   axis:axis.clone().negate().addScaledVector(n,tilt).addScaledVector(z,yaw).normalize(),
   palm:n.negate().addScaledVector(z,roll),curl:.31,role:'support'}
 return {receiving,support}
}

// Match Vega's palm to the adult forearm. The glove and punch solver
// have independent contact surfaces. Keep the wrist at the IK endpoint.
export const handScale=1.31
export function openHand(root,side){
 const h=bareHand(root,side,1.05*handScale)
 if(!h)return null
 h.actor.name=side<0?'Vega · derecha':'Vega · izquierda'
 const layers=winding(h.actor)
 layers.mesh.name='Vendas de Vega'
 h.layers=layers;h.forearm=v()
 const band=add(h.actor,new T.CylinderGeometry(.046,.047,.043,42),weave())
 band.scale.z=.91;band.position.y=-.013
 const facing=v(),palm=v()
 h.pose=(wrist,d,hand,skin,bulk)=>{
   facing.copy(hand.axis||d)
   palm.copy(hand.palm||v(-side,.37,.1))
   const exchange=hand.role||hand.binding==='giver'
   h.aim(wrist,facing,palm,hand.curl??.265,exchange?.05:.067,0)
   fitPalm(h.actor,hand.role)
   h.material.color.set(skin).multiply(restTone)
   h.material.normalScale.setScalar(1.05)
   h.forearm.copy(d)
   h.wrapRole=hand.role||hand.binding
   layers.mesh.visible=!!h.wrapRole
   band.visible=!h.wrapRole
   band.scale.set(1.12+.37*bulk,1.12,1.02+.32*bulk)
 }
 return h
}

// Roll in the giver's palm frame, with +Y along its axis. The palm,
// thumb pad and curled fingers are the three stops for this grip.
export const rollFit={x:-.00536,y:.07696,z:.05595,r:.0317,width:.036,curl:.81}
function rollOfTape(parent){
 const core=new T.Group()
 core.name='Rollo de venda'
 parent.add(core)
 const {r,width}=rollFit,half=.5*width
 const outer=new T.CylinderGeometry(r,r,width,64,10,true)
 const op=outer.attributes.position,uv=outer.attributes.uv
 for(let i=0;i<op.count;i++){
   const a=uv.getX(i)*2*PI,q=uv.getY(i)
   const rr=r+.00013*sin(3*a+.43)+.00009*sin(5*a-4*q)-.0005*Math.pow(Math.abs(q*2-1),13)
   op.setXYZ(i,rr*sin(a),op.getY(i),rr*cos(a))
   uv.setX(i,uv.getX(i)*3)
 }
 outer.computeVertexNormals()
 add(core,outer,weave())
 const card=new T.MeshStandardMaterial({color:0x584737,side:T.DoubleSide,roughness:.9})
 add(core,new T.CylinderGeometry(.008,.008,width,32,1,true),card)
 // Wound cut end. Offset concentric fibres give the end grain a shallow
 // spiral rather than loose rings or raised hard plastic ribs.
 const end=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94})
 const g=new T.RingGeometry(.008,r,56,40)
 const p=g.attributes.position,c=new T.BufferAttribute(new Float32Array(p.count*3),3)
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),d=Math.hypot(x,y)
   const a=Math.atan2(y,x),q=(d-.008)/(r-.008)
   const spiral=cos(2*PI*q*14+a+.36*cos(2*a-5*q))
   const shade=q<.07?.11:.33+.079*spiral+.027*sin(23*q+3*a)
   c.setXYZ(i,shade,shade*.905,shade*.794)
   p.setZ(i,.00016*spiral-.00039*Math.pow(q,15))
 }
 g.setAttribute('color',c)
 g.computeVertexNormals()
 for(const s of [-1,1]){
   const edge=add(core,g,end)
   edge.position.y=s*half
   edge.rotation.x=-s*PI*.5
 }
 return core
}

// The release is a support line from the actual roll to a section of the
// deformed cloth. Blend neighbouring tangencies to avoid popping when
// the outermost turn changes. The free span has a fine folded selvage.
function ribbon(parent,core){
 const fold=8,columns=21+fold,rows=[0,.022,.05,.13,.31,.5,.69,.87,.95,.978,1]
 const g=new T.PlaneGeometry(1,1,columns-1,rows.length-1)
 const mac=weave().clone()
 mac.vertexColors=true
 const a=g.attributes.position,uv=g.attributes.uv
 const colors=new T.BufferAttribute(new Float32Array(a.count*3),3)
 g.setAttribute('color',colors)
 const strip=add(parent,g,mac)
 strip.name='Venda · tramo libre'
 const axis=v(),radial=v(),tangent=v(),reach=v(),unit=v(),end=v(),point=v(),start=v(),base=v(),pos=v()
 const localX=v(),localZ=v(),q=new T.Quaternion(),scores=new Float32Array(turnColumns)
 const dist=new Float32Array(turnColumns),depth=new Float32Array(turnColumns)
 return (actor,layers,bar,size)=>{
   actor.getWorldPosition(base)
   actor.getWorldQuaternion(q)
   axis.copy(U).applyQuaternion(q)
   const scale=actor.getWorldScale(point).y
   reach.subVectors(core.position,base)
   radial.copy(reach).addScaledVector(axis,-reach.dot(axis))
   const length=radial.length()
   radial.normalize()
   tangent.crossVectors(axis,radial).multiplyScalar(-bar)
   const r=rollFit.r*size,width=rollFit.width*size
   const p=layers.mesh.geometry.attributes.position
   const iQ=q.invert()
   localX.copy(radial).applyQuaternion(iQ);localZ.copy(tangent).applyQuaternion(iQ)
   for(let j=0;j<rows.length;j++){
     const b=rows[j],f=.5-b
     const y=(-.029+.034*f)*(bar<0?.89/1.05:1)
     // Intersect the columns of the actual helix with this plane.
     let count=0,slope=-Infinity
     const stride=turnColumns
     for(let i=0;i<stride;i++){
       for(let k=i;k<p.count-stride;k+=stride){
         const s=p.getY(k),t=p.getY(k+stride)
         if(y>s||y<t||s===t)continue
         point.fromBufferAttribute(p,k).lerp(pos.fromBufferAttribute(p,k+stride),(s-y)/(s-t))
         const x=point.dot(localX)*scale,z=point.dot(localZ)*scale
         const m=(z-r)/Math.max(.024,length-x)
         dist[count]=x;depth[count]=z;scores[count++]=m
         slope=Math.max(slope,m)
       }
     }
     let sum=0,along=0
     for(let i=0;i<count;i++){
       const weight=Math.exp((scores[i]-slope)*length/.0014)
       along+=weight*dist[i];sum+=weight
     }
     along/=sum||1
     if(!count)slope=0
     unit.copy(tangent).addScaledVector(radial,slope).normalize()
     const across=r+(length-along)*slope+.00046
     start.copy(base).addScaledVector(axis,y*scale).addScaledVector(radial,along).addScaledVector(tangent,across)
     end.copy(core.position).addScaledVector(axis,width*f).addScaledVector(unit,r-.00038)
     const u=start.distanceTo(end)/(.069*size)
     const arc=Math.atan2(along,across),radius=Math.hypot(along,across)
     const hem=Math.pow(2*f,12)
     for(let i=0;i<columns;i++){
       // The portrait depth pass is front-sided. Mirror the winding as
       // well as the support line when the two characters swap roles.
       const k=(bar<0?rows.length-1-j:j)*columns+i,t=(i-fold)/20,wave=sin(PI*Math.max(0,t))
       let lengthUV=u*(1-t)
       if(i<fold){
         // Roll the attached end over the wrist rather than terminating
         // in a straight edge at the tangent. Sink it under the next turn.
         const phase=1-i/fold,bend=1.46*phase
         const x=sin(arc-bend),z=cos(arc-bend)
         let rim=0
         for(let n=0;n<count;n++){
           const off=x*depth[n]-z*dist[n]
           rim=Math.max(rim,dist[n]*x+depth[n]*z-59*off*off)
         }
         const reach=radius+(rim-radius)*smoothstep(phase,0,.38)
           +.00075-.00044*hem-.0044*smoothstep(phase,.71,1)
         point.copy(base).addScaledVector(axis,y*scale).addScaledVector(radial,x*reach).addScaledVector(tangent,z*reach)
         lengthUV=u+bend*radius/(.069*size)
       }else{
         point.lerpVectors(start,end,t)
           .addScaledVector(unit,wave*(.00135*sin(7*t+3*f)-.00085*cos(f*8)+.0015)-.00064*hem)
         point.y-=.0019*wave
       }
       a.setXYZ(k,point.x,point.y,point.z)
       uv.setXY(k,lengthUV,b)
       const tone=.94-.22*hem-.18*Math.pow(1-wave,4)
       colors.setXYZ(k,tone,tone,tone)
     }
   }
   a.needsUpdate=uv.needsUpdate=colors.needsUpdate=true
   g.computeVertexNormals()
 }
}

// Reciprocal near-field occlusion in the upper palm's own frame. The
// opposing surface is a height field of the posed triangles. A texel
// subtends a small disk whose solid angle falls off with separation.
const pitch=2.6,cols=88,rows=104,limit=16
function handSurface(actor,frame,facing){
 actor.updateWorldMatrix(true,false)
 actor.updateMatrixWorld(true)
 const skin=actor.children[0].children.find(o=>o.isSkinnedMesh)
 const source=skin.geometry,indices=source.index.array,count=source.attributes.position.count
 const mat=new T.Matrix4().multiplyMatrices(frame,skin.matrixWorld)
 const sign=Math.sign(mat.determinant())
 const depth=new Float32Array(cols*rows).fill(-Infinity)
 const p=new Float32Array(3*count),n=new Float32Array(3*count),point=v()
 for(let i=0;i<count;i++){
   skin.getVertexPosition(i,point).applyMatrix4(mat).multiplyScalar(1000/pitch)
   p[i*3]=point.x+cols/2
   p[i*3+1]=point.y+5
   p[i*3+2]=point.z
 }
 for(let k=0;k<indices.length;k+=3){
   const a=indices[k]*3,b=indices[k+1]*3,c=indices[k+2]*3
   const x=p[a],y=p[a+1],z=p[a+2]
   const u=p[b]-x,w=p[b+1]-y,h=p[b+2]-z
   const i=p[c]-x,j=p[c+1]-y,l=p[c+2]-z
   const X=w*l-h*j,Y=h*i-u*l,Z=u*j-w*i
   n[a]+=X;n[a+1]+=Y;n[a+2]+=Z
   n[b]+=X;n[b+1]+=Y;n[b+2]+=Z
   n[c]+=X;n[c+1]+=Y;n[c+2]+=Z
   if(sign*facing*Z<.000001)continue
   const left=Math.max(0,Math.ceil(x+Math.min(0,u,i))),right=Math.min(cols-1,x+Math.max(0,u,i))
   const top=Math.max(0,Math.ceil(y+Math.min(0,w,j))),bottom=Math.min(rows-1,y+Math.max(0,w,j))
   for(let r=top;r<=bottom;r++)for(let s=left;s<=right;s++){
     const m=((s-x)*j-(r-y)*i)/Z,t=((r-y)*u-(s-x)*w)/Z
     if(m<0||t<0||m+t>1)continue
     const q=r*cols+s
     depth[q]=Math.max(depth[q],facing*(z+h*m+l*t))
   }
 }
 return {skin,source,p,n,depth,sign,facing}
}
function shadePalm(hand,other,colors){
 const {p,n,sign,facing}=hand
 const tint=colors.array.fill(255),rad=limit/pitch
 for(let i=0;i<p.length;i+=3){
   const x=p[i],y=p[i+1],z=p[i+2]
   if(y<12||x<7||x>=cols-7||y>=rows-7)continue
   const m=sign/Math.sqrt(.000001+n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2])
   const nx=n[i]*m,ny=n[i+1]*m,nz=n[i+2]*m
   if(nz*facing<-.52)continue
   let covered=0
   for(let v=Math.ceil(y-rad);v<=y+rad;v++)for(let u=Math.ceil(x-rad);u<=x+rad;u++){
     const l=-facing*other.depth[v*cols+u]-z
     const a=u-x,b=v-y,d2=a*a+b*b+l*l
     if(d2>=rad*rad)continue
     const d=Math.sqrt(d2+.14),incidence=(a*nx+b*ny+l*nz)/d
     const cosine=Math.min(1,(Math.abs(l)+.43)/d)
     const fall=1-d2/(rad*rad)
     covered+=fall*fall*cosine*Math.max(0,.26+.74*incidence)/(PI*d2+1)
   }
   const occlusion=1-Math.exp(-2.65*covered)
   tint[i]=Math.round(255*(1-.75*occlusion))
   tint[i+1]=Math.round(255*(1-.81*occlusion))
   tint[i+2]=Math.round(255*(1-.83*occlusion))
 }
 colors.needsUpdate=true
}
function contactSkin(actor){
 const skin=actor.children[0].children.find(o=>o.isSkinnedMesh)
 const source=skin.geometry,g=new T.BufferGeometry()
 const colors=new T.BufferAttribute(new Uint8Array(source.attributes.position.count*3),3,true)
 for(const key in source.attributes)g.setAttribute(key,source.attributes[key])
 g.setIndex(source.index)
 g.setAttribute('color',colors)
 const original=skin.material,lit=original.clone()
 lit.vertexColors=true
 return {colors,show(enabled){
   skin.geometry=enabled?g:source
   skin.material=enabled?lit:original
   if(!enabled)return
   lit.color.copy(original.color);lit.normalScale.copy(original.normalScale)
   lit.map=original.map;lit.normalMap=original.normalMap
 }}
}
export function palmContact(upper,lower){
 const above=contactSkin(upper),below=contactSkin(lower)
 const frame=new T.Matrix4(),pose=new T.Matrix4()
 const saved=new T.Matrix4().multiplyScalar(0)
 return on=>{
   if(on){
     upper.updateWorldMatrix(true,false)
     lower.updateWorldMatrix(true,false)
     frame.copy(upper.matrixWorld).invert()
     pose.multiplyMatrices(frame,lower.matrixWorld)
     // The exchange moves as a unit. Only relative motion matters,
     // including separation or a different fit at the reach limit.
     for(let i=0;i<15;i++){
       if(Math.abs(saved.elements[i]-pose.elements[i])<(i<12?.005:.0006))continue
       const a=handSurface(upper,frame,1),b=handSurface(lower,frame,-1)
       shadePalm(a,b,above.colors);shadePalm(b,a,below.colors)
       saved.copy(pose)
       break
     }
   }
   above.show(on);below.show(on)
 }
}

// Both ends of the story use a common mark in world space. The giver
// pinches the roll. The other hand supports the receiving palm. Convert
// each wrist into the actor's own coordinates before solving the elbows.
const local=(parent,mark)=>{
 const q=parent.getWorldQuaternion(new T.Quaternion()).invert()
 return {...mark,wrist:parent.worldToLocal(mark.wrist.clone()),
  axis:mark.axis.clone().applyQuaternion(q),palm:mark.palm.clone().applyQuaternion(q)}
}
const poseCoach=(coach,side,mark)=>{
 const h=local(coach.body,mark),cap=v(side?.213:-.213,1.406,.003)
 h.wrist.sub(cap).clampLength(.17,.622).add(cap)
 const actor=coach.arms[side](h.wrist,h.axis,(h.curl-.26)/.58,0,.27,h.palm,0,h.role==='receiving')
 fitPalm(actor,h.role)
 return actor
}

export function taping(scene,coach){
 const group=new T.Group()
 group.name='Dame la otra mano'
 group.userData.portrait=true
 group.visible=false;scene.add(group)
 const core=rollOfTape(group),span=ribbon(group,core)
 const wrap=winding(group,true)
 wrap.mesh.name='Vendas de Inés'
 const scale=v()
 const shadows=[]
 let patient,pinch,rest,opening,feed,current
 const prepare=(w,cut,reduced,mode)=>{
   group.visible=!!mode
   wrap.mesh.visible=mode===2
   if(!mode){current?.(false);current=null;return}
   opening=mode===1
   const t=reduced?.75:cut.t
   const pulse=sin(t*2.97),bar=opening?1:-1
   const z=opening?0:.21
   const axis=v(-bar,.082,.041).normalize(),palm=v(.01,-1,.023)
   const at=v(opening?-.019:-.041,1.202+.012*sin(1.92*t),.165+z)
   const {receiving,support}=palmMarks(at,axis,palm,opening)
   const angle=1.015+.706*pulse+.064*sin(1.41*t)
   const out=v(0,sin(angle),cos(angle))
   out.addScaledVector(axis,-axis.dot(out)).normalize()
   const tension=.139+.029*cos(t*3.71)
   const target=at.clone().addScaledVector(axis,-.029).addScaledVector(out,tension)
   const aim=axis.clone().negate()
   const toward=out.clone().negate()
   const cross=v().crossVectors(aim,toward).normalize()
   const size=opening?.89/1.05:w.hero.root.scale.y*handScale
   feed=bar*(angle-tension/(size*rollFit.r))
   const giver={wrist:target.addScaledVector(aim,-rollFit.y*size).addScaledVector(toward,-rollFit.z*size)
       .addScaledVector(cross,-bar*rollFit.x*size),axis:aim,palm:toward,curl:rollFit.curl,binding:'giver'}
   const handover=opening&&cut.index===5?smoothstep(cut.progress,.39,.96):0
   const free={wrist:v(.409-.346*handover,1.041+.13*handover,.48-.036*handover+z),
     axis:v(-1,.12+.27*handover,.23).normalize(),palm:v(.06,-.26,-1),curl:.23,binding:'free'}
   if(opening){
     patient=null
     rest=poseCoach(coach,1,support)
     pinch=poseCoach(coach,0,giver)
   }else{
     patient=poseCoach(coach,1,receiving)
     pinch=null
   }
   w.hero.acting.hands=(opening?[free,receiving]:[giver,support]).map(h=>local(w.hero.root,h))
 }
 function draw(hero){
   if(!group.visible)return
   const base=opening?hero.hands[0]?.actor:patient
   const grip=opening?pinch:hero.hands[1]?.actor
   if(!base||!grip){group.visible=false;return}
   hero.root.updateMatrixWorld(true)
   for(let i=0;i<2;i++){
     const h=hero.hands[i]
     // Match the two different scanned albedos in linear light. Sample
     // the current fighter tint so changing his complexion stays valid.
     h.material.color.copy(hero.body.material.color).multiply(knuckleTone)
     h.material.normalScale.setScalar(.76)
     h.layers.fit(h.actor,h.forearm,hero.body,i,h.wrapRole)
   }
   if(!opening)wrap.fit(base,base.userData.forearm,null,1,'receiving')
   const id=opening?0:1
   current=shadows[id]??=palmContact(base,opening?rest:hero.hands[0].actor)
   current(true)
   const bar=opening?1:-1
   const size=grip.getWorldScale(scale).y*(opening?.89/1.05:handScale)
   core.position.set(bar*rollFit.x,rollFit.y,rollFit.z).multiplyScalar(opening?.89/1.05:handScale)
   grip.localToWorld(core.position)
   grip.getWorldQuaternion(core.quaternion)
   core.rotateY(feed)
   core.scale.setScalar(size)
   span(base,opening?hero.hands[0].layers:wrap,bar,size)
 }
 return {prepare,draw}
}
