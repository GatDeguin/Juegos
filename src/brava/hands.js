import {count,skin} from './palm.js'
import * as T from 'three'
import {clamp,mix,wallAt,shape} from './surf.mjs'

// In hand space +Y is the back of the hand and the fingers extend down -Z.
// The web between neighbouring fingers is shared by the two sides of the palm.
export function hand(parent,sign,material){
 const group=new T.Group()
 parent.add(group)
 const bones=[],points=[],indices=[],weights=[],colors=[],triangles=[]
 function joint(base,x,y,z,name,Type=T.Group){
   const link=new Type()
   link.name=name
   link.position.set(x,y,z)
   base.add(link)
   bones.push(link)
   return {link,id:bones.length-1}
 }
 const base=joint(group,0,0,0,'wrist',T.Bone)
 const digits=[]
 function vertex(x,y,z,tone,warm,a=0,b=0,blend=0){
   indices.push(a,b,0,0)
   weights.push(1-blend,blend,0,0)
   points.push(x*sign,y,z)
   colors.push(tone*(1+.16*warm),tone*(1-.16*warm),tone*(1-.1*warm))
   return points.length/3-1
 }
 function face(a,b,c){
   if(sign>0)triangles.push(a,b,c)
   else triangles.push(a,c,b)
 }
 function sew(row,next){
   for(let i=0;i<row.length;i++){
     const j=(i+1)%row.length
     face(row[i],next[i],row[j])
     face(row[j],next[i],next[j])
   }
 }
 const nails=new T.MeshPhongMaterial({color:0xbe7965,specular:0x74564c,shininess:57})
 function nail(parent,w,l){
   const plate=[],ix=[]
   for(let j=0;j<=6;j++){
     const t=j/6
     for(let i=0;i<=8;i++){
       const u=i/4-1
       const x=u*w*.705*(.8+.2*Math.sin(t*Math.PI))
       plate.push(x,w*(.87-.28*u*u-.08*(t-.3)**2),l*(.051-.16*t+.04*u*u*(t-.5)))
       const k=j*9+i
       if(i&&j)ix.push(k-10,k-9,k,k-10,k,k-1)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(plate,3))
   g.setIndex(ix);g.computeVertexNormals()
   const mesh=new T.Mesh(g,nails)
   mesh.name='nail';parent.add(mesh)
 }
 // Cross-sections are flattened at the nail bed and widened at the joints.
 // Blend the ring on either side of each crease between the two adjacent bones.
 function finger(root,mid,tip,x,y,z,l,width){
   const pad=new T.Object3D()
   pad.name='pad'
   pad.position.z=-.105*l
   tip.link.add(pad)
   nail(pad,width*.884,l)
   let last
   // A rounded thenar root stays smooth as it rolls out of the palm.
   const start=width>.012?[[-.172,.1],[-.15,.45],[-.115,.69],[-.069,.83],[-.021,.945]]:[[-.082,1.09]]
   for(const [f,r] of [...start,[.01,1],[.12,.972],[.30,.897],[.39,.93],[.455,.979],[.52,.908],[.63,.803],[.711,.786],[.751,.827],[.799,.789],[.88,.775],[.932,.726],[.972,.558],[.993,.333],[1.004,.061]]){
     const row=[]
     const joint=f<.604?.455:.751
     const b=clamp(.5+(f-joint)*4.4)
     const a=joint===.455?root.id:mid.id,c=joint===.455?mid.id:tip.id
     const crease=Math.exp(-((f-joint)**2)/.00065)
     for(let i=0;i<16;i++){
       const t=i*Math.PI/8,cs=Math.cos(t),sn=Math.sin(t)
       const volar=sn<0
       const radius=r*width
       const dy=radius*sn*(volar?1.06-.17*crease:.89+.077*crease)
       const tone=1-.16*crease-(volar?.045:0)+.062*cs*cs
       row.push(vertex(x+radius*cs,y+dy,z-l*f,tone,.58*crease+.45*f,a,c,b))
     }
     if(last)sew(last,row)
     else for(let i=1;i<15;i++)face(row[0],row[i],row[i+1])
     last=row
   }
   for(let i=1;i<15;i++)face(last[0],last[i+1],last[i])
   return pad
 }
 // Blender's wrist, MCPs and thenar pad follow the same bones as the digits.
 // Bind the six exported groups after creating all of their targets.
 for(let i=0;i<4;i++){
   const x=(i-1.5)*.022,z=-.042+.006*Math.abs(1-i)
   const l=[.092,.101,.093,.078][i]
   const root=joint(group,x*sign,0,z,'mcp-'+i)
   const mid=joint(root.link,0,0,-.455*l,'pip-'+i)
   const tip=joint(mid.link,0,0,-.296*l,'dip-'+i)
   const pad=finger(root,mid,tip,x,0,z,l,[.0107,.011,.01,.0092][i])
   digits.push({root:root.link,mid:mid.link,tip:tip.link,pad})
 }
 const thumb=joint(group,-.027*sign,-.004,.028,'opposition',T.Bone)
 const thumbJoint=joint(thumb.link,0,0,-.04186,'thumb-mcp',T.Bone)
 const end=joint(thumbJoint.link,0,0,-.027232,'thumb-ip',T.Bone)
 finger(thumb,thumbJoint,end,-.027,-.004,.028,.092,.014)
 const palmStart=points.length/3
 const targets=[base.id,...digits.map(d=>bones.indexOf(d.root)),thumb.id]
 const packed=new DataView(Uint8Array.from(atob(skin),c=>c.charCodeAt(0)).buffer)
 for(let i=0;i<count;i++){
   const ptr=i*14
   const coord=n=>packed.getInt16(ptr+n,true)*.00001
   const id=vertex(coord(0),coord(2),coord(4),packed.getUint8(ptr+6)/200,packed.getUint8(ptr+7)/255)
   let total=0,at=id*4
   for(let b=0;b<targets.length;b++){
     const w=packed.getUint8(ptr+8+b)
     if(!w)continue
     total+=w
     indices[at]=targets[b]
     weights[at++]=w
   }
   for(let j=4*id;j<at;j++)weights[j]/=total
 }
 for(let offset=count*14;offset<packed.byteLength;offset+=6){
   const index=n=>palmStart+packed.getUint16(offset+n,true)
   face(index(0),index(2),index(4))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 g.setIndex(triangles);g.computeVertexNormals()
 const wet=material(0xaa6343,26)
 wet.userData.tissue=1
 wet.vertexColors=true
 const finish=wet.onBeforeCompile
 wet.customProgramCacheKey=()=>'brava-hand'
 wet.onBeforeCompile=shader=>{
   finish(shader)
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 mm=localSurface*1000.;
     float tendons=cos(.286*mm.x*(1.+.21*smoothstep(-18.,25.,mm.z))+.014*mm.z);
     float dorsal=smoothstep(.0,8.,mm.y)*(1.-smoothstep(27.,49.,abs(mm.z)));
     float tendril=abs(mm.x+5.+2.3*sin(mm.z*.127)+.078*mm.z);
     float joint=1.-smoothstep(1.,6.,abs(mm.z+35.+4.*cos(.265*mm.x)));
     outgoingLight*=1.+.065*dorsal*tendons-.092*joint;
     outgoingLight*=mix(vec3(1.),vec3(.83,.99,.96),dorsal*(1.-smoothstep(.0,1.29,tendril)));
     float folds=abs(mm.z+80.+2.1*sin(mm.x*.3));
     float crease=(1.-smoothstep(.35,2.2,folds))*smoothstep(44.,83.,-mm.z);
     float palmEdge=smoothstep(27.,46.,mm.z);
     float damp=smoothstep(.34,.75,net)*(.45+.55*dorsal);
     outgoingLight*=1.-.24*crease-.42*palmEdge;
     outgoingLight+=vec3(.006,.032,.045)*damp*(1.-palmEdge);
     outgoingLight+=hotLight*(.13+.09*damp)*pow(max(0.,dot(R,L)),116.)*(1.-palmEdge);
     outgoingLight+=vec3(.029,.009,.004)*joint;
     outgoingLight+=vec3(.034,.021,.009)*dorsal*max(0.,tendons);
     vec3 cell=localSurface*359.;
     vec3 salt=fract(cell);
     float distribution=fract(sin(dot(floor(cell),vec3(17.,39.,73.)))*1731.);
     float drop=(1.-smoothstep(.14,.33,length(salt-.5)))*smoothstep(.74,.95,distribution);
     outgoingLight+=vec3(.63,.71,.74)*drop*(.12+.55*rim);
     outgoingLight+=vec3(.12,.043,.012)*rim;
     #include <opaque_fragment>
   `)
 }
 const mesh=new T.SkinnedMesh(g,wet)
 group.add(mesh);mesh.frustumCulled=false
 group.updateMatrixWorld(true)
 mesh.bind(new T.Skeleton(bones))
 const point=new T.Vector3()
 // A pad may press into the wall slightly. Measure its signed distance in
 // scene space and adjust only the base joint, preserving the distal curl.
 function graze(s,trace){
   let count=0,x=0,y=0,z=0
   function gap(pad){
     pad.getWorldPosition(point)
     return wallAt(shape(s.t,point.z),point.y)-point.x-.008
   }
   for(let i=0;i<digits.length;i++){
     const {root,pad}=digits[i]
     const angle=root.rotation.x
     const start=gap(pad)
     const target=[.009,-.002,-.002,.001][i]
     root.rotation.x+=.045
     const slope=(gap(pad)-start)/.045
     root.rotation.x=angle+clamp((target-start)/Math.max(.025,slope),-.32,.31)
     const remaining=gap(pad)
     if(remaining<-.003)root.rotation.x+=clamp((-.002-remaining)/Math.max(.026,slope),0,.112)
     const pressure=clamp((.003-gap(pad))/.005)
     x+=point.x*pressure;y+=point.y*pressure;z+=point.z*pressure
     count+=pressure
   }
   if(trace&&count>.1){
     trace.x=x/count;trace.y=y/count;trace.z=z/count
   }
 }
 return {group,graze,flex(curl,fan,grip=0,phase=0){
   const bend=clamp(curl,0,1.2)
   thumb.link.rotation.set(-.295-.32*bend-1.027*grip+.09*fan,(1.044-.28*bend-1.014*grip-.087*fan)*sign,-.5*sign,'YXZ')
   thumbJoint.link.rotation.x=-.12-.27*bend+.78*grip
   end.link.rotation.x=-.24-.19*bend+.26*grip
   for(let i=0;i<4;i++){
     const {root,mid,tip}=digits[i]
     const wave=(1-grip)*Math.sin(phase+i*1.49)
     const rest=(1-grip)*(1-clamp(fan))
     const k=clamp(bend+.101*wave+.097*(i-1)*(1-grip)+rest*(.104*wave+.075*(i-1)),0,1.2)
     root.rotation.x=-.052-k*(.26+.064*i)
     const spread=mix(.133+.017*fan,.095+.015*Math.abs(1-i),grip)
     root.rotation.y=((1.5-i)*spread*(1-.63*k)+.022*wave)*sign
     mid.rotation.x=-.1-k*(.65+.054*i)
     tip.rotation.x=-.06-.48*k
     // Lift the knuckle and wrap the outer joints over the rail. Counter-
     // rotate the MCP so the fingertip stays on the same surface.
     const hook=grip*(.424+.041*i)
     root.rotation.x+=.588*hook
     mid.rotation.x-=hook
     tip.rotation.x-=.84*hook
   }
 }}
}
