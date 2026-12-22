import * as T from 'three'
import anatomy from './leg.json' with {type:'json'}
import {clamp,smooth} from './surf.mjs'

// A single surface runs from the collar through the hips to both ankles.
// Each thigh shares 24 edges of the waist and eight edges of the inseam.
const torso=[
 [0,.193,.153],[.07,.186,.147],[.16,.163,.134],[.24,.149,.121],
 [.32,.148,.12],[.4,.158,.123],[.51,.175,.132],[.64,.19,.139],
 [.75,.207,.142],[.83,.222,.142],[.9,.233,.136],[.97,.219,.122],
 [1.03,.184,.099],[1.08,.106,.085],[1.12,.077,.071]
]
// Cross sections exported by tools/brava-leg/10_leg.py, Blender +Y is back.
const {stations:leg,profile}=anatomy
const vector=()=>new T.Vector3()
export function suit(parent,mat){
 const geo=new T.BufferGeometry(),indices=[],uv=[]
 // Index the circular seams rather than duplicating vertices. Pattern coordinates
 // run from the spine to the sternum on each half, without an interpolated wrap.
 const ring=(count,coord)=>{
   const ids=[]
   for(let i=0;i<count;i++){
     ids.push(uv.length/2);uv.push(...coord(i/count))
   }
   return ids
 }
 function join(lower,upper){
   for(let i=0;i<lower.length;i++){
     const j=(i+1)%lower.length
     indices.push(lower[i],lower[j],upper[i],upper[i],lower[j],upper[j])
   }
 }
 const bands=torso.map(([u])=>ring(48,v=>[Math.min(v,1-v),u]))
 for(let j=1;j<bands.length;j++)join(bands[j-1],bands[j])
 const crotch=ring(7,u=>[.5-(u*7+1)/16,-.058])
 const waist=bands[0]
 const legs=[-1,1].map(sign=>{
   const start=sign===1?0:24
   const top=Array.from({length:25},(_,j)=>waist[(start+j)%48])
   top.push(...(sign===1?crotch:crotch.slice().reverse()))
   const loops=leg.map(t=>ring(32,v=>[.5*Math.abs(2*v-.75),-t]))
   for(let i=0;i<loops.length;i++)join(loops[i],i?loops[i-1]:top)
   return {sign,loops,top}
 })
 const pos=new T.BufferAttribute(new Float32Array(uv.length/2*3),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices)
 // Keep the fabric under tension where the hip turns into the thighs.
 const adjacency=Array.from({length:pos.count},()=>new Set())
 for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
   const a=indices[i+j],b=indices[i+(j+1)%3]
   adjacency[a].add(b);adjacency[b].add(a)
 }
 const relax=adjacency.flatMap((neighbours,i)=>{
   const h=uv[2*i+1]
   return h>=-.46&&h<=.32?[[3*i,Array.from(neighbours,n=>3*n)]]:[]
 })
 const scratch=new Float32Array(pos.array.length)
 const fabric=mat(0x10232b,37)
 const shade=fabric.onBeforeCompile
 fabric.customProgramCacheKey=()=>'brava-suit'
 fabric.onBeforeCompile=shader=>{
   shade(shader)
   shader.vertexShader='varying vec2 tailoring;\n'+shader.vertexShader.replace('localSurface=position;','localSurface=position;tailoring=uv;')
   shader.fragmentShader='varying vec2 tailoring;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     float seam=tailoring.x;
     float h=tailoring.y;
     float panel=h+.145*smoothstep(.0,.21,seam);
     float stitchLine=abs(seam-.21+.028*sin(h*5.));
     if(panel>.86&&h<1.05)diffuseColor.rgb=vec3(.012,.034,.041);
     if(abs(panel-.86)<.008)diffuseColor.rgb=vec3(.37,.032,.009);
     if(stitchLine<.0035)diffuseColor.rgb*=1.77;
     if(seam<.014&&h>.2)diffuseColor.rgb=vec3(.002,.005,.007);
     if(seam<.003&&h>.22)diffuseColor.rgb=vec3(.045,.064,.068)*(.67+.26*cos(h*256.));
     if(seam<.012&&h>.92&&h<1.01)diffuseColor.rgb=vec3(.31,.34,.28);
     if(seam<.046&&abs(seam-.33*(.78-h))<.0055&&h<.78&&h>.59)
       diffuseColor.rgb=vec3(.62,.62,.51);
     if(h>1.015)diffuseColor.rgb=vec3(.003,.01,.012);
     float flex=exp(-18.*(h-.22)*(h-.22))+.84*exp(-23.*(h+1.)*(h+1.));
     float ridge=sin(h*67.+6.*sin(8.*seam+h*2.7)+1.04*cos(29.*seam-h*5.));
     float fold=ridge*flex*(.58+.42*cos(h*31.+seam*16.));
     float stitch=1.-smoothstep(.0005,.004,abs(stitchLine-.007));
     // The stretch panels change direction at the knee and popliteal fold.
     float surround=abs(h+1.03+.064*sin(seam*13.));
     float reinforcement=1.-smoothstep(.215,.226,surround);
     float inset=smoothstep(.026,.123,seam)*(1.-smoothstep(.319,.38,seam));
     float kneepad=reinforcement*inset;
     float tape=1.-smoothstep(.001,.011,abs(surround-.224));
     float cuff=1.-smoothstep(.009,.024,abs(h+1.81));
     float tensionLine=abs(h+.40+.17*cos(seam*8.));
     float yoke=(1.-smoothstep(.002,.014,tensionLine))*step(h,-.08);
     float channel=1.-smoothstep(.002,.007,abs(stitchLine-.014));
     float lowerPanel=smoothstep(.25,.72,-h);
     float tuck=sin(h*92.+3.*cos(seam*14.))*exp(-65.*(h+.81)*(h+.81));
     diffuseColor.rgb*=1.+.14*fold-.44*stitch-.37*kneepad+.31*tape+.076*tuck;
     diffuseColor.rgb+=vec3(.012,.022,.024)*(.68*cuff+.83*yoke+.65*channel*lowerPanel+.25*tape);
     diffuseColor.rgb*=1.-.32*exp(-48.*(h+.142)*(h+.142));
   `).replace('#include <normal_fragment_maps>',`
     float crease=sin(21.*seam-42.*h+4.*sin(16.*seam+8.*h));
     float tension=exp(-51.*(h-.64)*(h-.64))+.7*flex;
     float wet=sin(seam*108.+h*32.)*cos(h*26.+2.*crease);
     normal=normalize(normal+vec3(.108,.15,.088)*fold+vec3(.023,-.058,.02)*stitch
       +vec3(.75,-1.,.41)*(.092*crease*tension+.029*wet+.038*tuck-.021*tape));
     #include <normal_fragment_maps>
   `).replace('#include <opaque_fragment>',`
     // Broad, broken reflections on stretched rubber, a duller knee patch.
     outgoingLight*=.94-.25*kneepad+.04*ridge;
     outgoingLight+=vec3(.029,.054,.057)*lowerPanel*(.19+.24*tape+.44*yoke+.12*wet+.17*tuck);
     #include <opaque_fragment>
   `)
 }
 const obj=new T.Mesh(geo,fabric);obj.frustumCulled=false;obj.name='neoprene';parent.add(obj)
 const centre=vector(),lateral=vector(),back=vector(),axis=vector(),point=vector()
 const down=vector(),shin=vector(),side=vector(),prev=vector(),edge=vector()
 return (hip,top,hipAngle,angle,tilt,compress,stance)=>{
   const arc=.028+.023*compress
   for(let i=0;i<torso.length;i++){
     const [u,rad,depth]=torso[i]
     const orientation=hipAngle+(angle-hipAngle)*smooth(.03,1,u)
     centre.lerpVectors(hip,top,u)
     centre.z+=Math.sin(Math.PI*u)*arc
     axis.subVectors(top,hip)
     axis.z+=Math.cos(Math.PI*u)*arc*Math.PI
     axis.normalize()
     // The base of the trunk follows the pelvis, not the leaning shoulders.
     axis.lerp(edge.set(0,1,0),.46*(1-smooth(.015,.69,u))).normalize()
     lateral.set(Math.cos(orientation),tilt*clamp(u),Math.sin(orientation))
     back.crossVectors(lateral,axis).normalize();lateral.crossVectors(axis,back).normalize()
     for(let j=0;j<48;j++){
       const a=j*Math.PI/24,x=Math.sin(a),z=Math.cos(a)
       const blades=.014*Math.sin(2*a)**2*Math.exp(-((u-.76)**2)/.042)
       const spine=.008*Math.exp(-x*x*27)*smooth(.13,.61,u)
       const ribs=.005*compress*Math.cos(46*u+3*x)*Math.exp(-((u-.31)**2)/.033)
       point.copy(centre).addScaledVector(lateral,x*(rad+ribs))
       point.addScaledVector(back,z*(depth+(z>0?blades-spine:0)+ribs))
       pos.setXYZ(bands[i][j],point.x,point.y,point.z)
     }
   }
   const front=point.fromBufferAttribute(pos,waist[24]),rear=edge.fromBufferAttribute(pos,waist[0])
   for(let j=1;j<8;j++){
     const t=j/8
     centre.lerpVectors(front,rear,t)
     centre.y-=.133*Math.sin(Math.PI*t)
     pos.setXYZ(crotch[j-1],centre.x,centre.y,centre.z)
   }
   for(let i=0;i<2;i++){
     const {socket,knee,ankle}=stance[i],{loops,sign,top:joinRing}=legs[i]
     down.subVectors(knee,socket).normalize();shin.subVectors(ankle,knee).normalize()
     // The tibia and femur define the axis of rotation. Blend from the
     // shared pelvis ring into this frame before reaching the kneecap.
     const bend=clamp(1-down.dot(shin))
     const wide=.205+.185*bend
     prev.crossVectors(shin,down).normalize()
     for(let k=0;k<leg.length;k++){
       const t=leg[k]
       // Round the hinge with a quadratic fillet tangent to both shafts.
       // A wider transition prevents the inside of the joint folding over.
       const v=clamp((t-1+wide)/(2*wide))
       if(v===0)centre.lerpVectors(socket,knee,t)
       else if(v===1)centre.lerpVectors(knee,ankle,t-1)
       else centre.copy(knee).addScaledVector(down,-.433*wide*(1-v)**2)
         .addScaledVector(shin,.43*wide*v*v)
       axis.copy(down).lerp(shin,v).normalize()
       side.copy(prev)
       back.crossVectors(axis,side).normalize();side.crossVectors(back,axis).normalize()
       const blend=1-smooth(0,.42,t)
       const tuck=bend*Math.exp(-38*(t-1)**2)
       const bridge=1-smooth(.13,.66,t)
       for(let j=0;j<32;j++){
         // Reversing the ring traversal compensates for mirroring the leg.
         const column=(sign>0?j+28:52-j)%32
         const [x,z]=profile[32*k+column]
         point.copy(centre).addScaledVector(side,sign*x*(1+.089*tuck+.157*bridge))
         point.addScaledVector(back,z*(1+(z>0?-.23:.12)*tuck+.12*bridge))
         if(blend>0){
           edge.fromBufferAttribute(pos,joinRing[j]).addScaledVector(down,t*.32)
           point.lerp(edge,blend*.47)
         }
         pos.setXYZ(loops[k][j],point.x,point.y,point.z)
       }
     }
   }
   for(let pass=0;pass<7;pass++){
     for(const [id,neighbours] of relax){
       let x=0,y=0,z=0
       for(const index of neighbours){
         x+=pos.array[index];y+=pos.array[index+1];z+=pos.array[index+2]
       }
       const weight=.62/neighbours.length
       scratch[id]=x*weight;scratch[id+1]=y*weight;scratch[id+2]=z*weight
     }
     for(const [id] of relax)for(let k=id;k<=id+2;k++)pos.array[k]=.38*pos.array[k]+scratch[k]
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
 }
}

// One bent sleeve. Transport the shoulder frame to the wrist by the shortest
// rotation, so that the longitudinal seam stays on the same side of the arm.
export function sleeve(parent,material){
 const loft=[[-.25,.016],[-.20,.055],[-.1,.08],[0,.089],[.13,.09],[.24,.084],
 [.36,.078],[.49,.073],[.63,.069],[.76,.061],[.84,.059],[.91,.058],[.965,.058],
 [1,.059],[1.05,.058],[1.11,.059],[1.19,.062],[1.28,.061],[1.43,.056],
 [1.58,.05],[1.72,.045],[1.84,.043],[1.89,.043],[1.96,.038],[2,.033],[2.02,.028],[2.025,.021]]
 const count=24,geo=new T.BufferGeometry(),index=[],uv=[]
 const pos=new T.BufferAttribute(new Float32Array(loft.length*count*3),3).setUsage(T.DynamicDrawUsage)
 const circle=Array.from({length:count},(_,j)=>[Math.cos(j*Math.PI/12),Math.sin(j*Math.PI/12)])
 for(let k=0;k<loft.length;k++)for(let j=0;j<count;j++){
   uv.push(loft[k][0],j/count)
   if(k){
     const a=k*count+j,b=k*count+(j+1)%count
     index.push(a-count,a,b-count,b-count,a,b)
   }
 }
 geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index)
 const obj=new T.Mesh(geo,material);parent.add(obj);obj.frustumCulled=false
 obj.name='sleeve'
 const upper=vector(),lower=vector(),u=vector(),side=vector(),out=vector(),p=vector(),point=vector()
 const rotation=new T.Quaternion(),rest=new T.Vector3(0,-1,0)
 return (socket,elbow,wrist)=>{
   upper.subVectors(elbow,socket).normalize()
   lower.subVectors(wrist,elbow).normalize()
   const bend=1-upper.dot(lower)
   // A down-pointing arm is common in the aerial. Projecting a nearly
   // vertical reference onto that arm used to flip the shoulder seam.
   rotation.setFromUnitVectors(rest,upper)
   side.set(1,0,0).applyQuaternion(rotation)
   for(let k=0;k<loft.length;k++){
     const [t,r]=loft[k]
     u.copy(upper).lerp(lower,smooth(.77,1.26,t)).normalize()
     rotation.setFromUnitVectors(upper,u)
     out.copy(side).applyQuaternion(rotation)
     point.crossVectors(out,u)
     if(t<=1)p.lerpVectors(socket,elbow,t)
     else p.lerpVectors(elbow,wrist,t-1)
     const flex=Math.exp(-51*(t-1)**2)*bend
     if(t>.74&&t<1.26){
       const soften=.022*(1-Math.abs(t-1)/.26)**2
       p.addScaledVector(upper,-soften).addScaledVector(lower,soften)
     }
     for(let j=0;j<count;j++){
       const [x,z]=circle[j]
       const R=r*(1+.038*x+.032*z*x+.041*flex*(x*x-.5)+.027*flex*Math.sin(64*t+2*x))
       const at=k*count+j
       pos.setXYZ(at,p.x+R*(x*out.x+z*point.x),p.y+R*(x*out.y+z*point.y),p.z+R*(x*out.z+z*point.z))
     }
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
 }
}
