import * as T from 'three'
import {corte} from '../gnm/pelo.js'

// Cortar el cuero cabelludo sobre el mismo volumen que usa cada pasajero.
// Los mechones cortos, los sueltos y el recogido comparten material y lote.
export function civilGroom(head,tint,style,quality,id,crowd=false){
 const src=head.attributes.position.array.map(v=>v*1000)
 const flags=head.userData.flags||new Uint8Array(src.length/3).fill(128)
 const p=[],rgb=[],strand=[],el=[],tau=2*Math.PI
 const tone=new T.Color(tint)
 const capped=!crowd&&id%5===0
 let seed=(id+3)*43517
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const vertices=[]
 const faces=corte(src,flags,head.index.array,style,(x,y,z,r,g,b,u,f)=>{
   vertices.push([x,y,z,r,g,b,u,f])
   return vertices.length-1
 })
 function vertex(x,y,z,r,g,b,f=0,layer=0){
   p.push(x*.001,y*.001,z*.001)
   rgb.push(r,g,b)
   strand.push(f,layer)
   return p.length/3-1
 }
 // Los haces tienen 5 vértices y 3 caras. Conservar la raíz y la punta
 // juntas al reducir el costo del pelo de fondo.
 const remap=new Map()
 function emit(k){
   if(remap.has(k))return remap.get(k)
   const [x,y,z,r,g,b,,f]=vertices[k]
   const yFit=capped&&y>27?27+(y-27)*.83:y
   const v=vertex(capped?x*.985:x,yFit,z,tone.r*r,tone.g*g,tone.b*b,f)
   remap.set(k,v);return v
 }
 for(let i=0;i<faces.length;){
   const strip=vertices[faces[i+2]][7]>.1
   if(strip&&(capped&&vertices[faces[i]][1]>17||rnd()>(crowd?.046:[.13,.58,1][quality]))){i+=9;continue}
   const count=strip?9:3
   for(let j=0;j<count;j++)el.push(emit(faces[i++]))
 }
 const {sin,cos}=Math
 function lock(path,width,color,rigid=false){
   const sample=path.length
   let last
   for(let i=0;i<sample;i++){
     const f=i/(sample-1),r=rigid?width:width*(1-.964*f*f)
     const [x,y,z]=path[i],a=i===0?path[i]:path[i-1],b=i===sample-1?path[i]:path[i+1]
     const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
     const u=new T.Vector3(d.y,-d.x,0)
     if(u.lengthSq()<.01)u.set(1,0,0)
     u.normalize()
     const v=new T.Vector3().crossVectors(u,d)
     const start=p.length/3
     for(let j=0;j<4;j++){
       const q=tau*j/4,w=r*cos(q),h=r*.88*sin(q)
       const l=.75+.4*f
       vertex(x+u.x*w+v.x*h,y+u.y*w+v.y*h,z+u.z*w+v.z*h,color.r*l,color.g*l,color.b*l,rigid?0:f,1)
       if(i){
         const n=(j+1)%4
         el.push(last+j,start+j,start+n,last+j,start+n,last+n)
       }
     }
     last=start
   }
 }
 // Las coletas nacen en la zona occipital. El apoyo permanece fijo y sólo
 // el largo libre oscila al cambiar de dirección.
 if(!crowd&&id%4===2){
   for(let i=0;i<(quality?40:16);i++){
     const a=i*2.39996,r=Math.sqrt(rnd()),x=36*cos(a)*r,dy=31*sin(a)*r
     const y=-130-55*rnd(),z=-180-22*rnd()
     lock([[x*.57,17+dy,-133],[x*.56,6+dy*.6,-165],[x,-31+dy,-191],[x*1.05+8,-84+dy*.75,z-13],[x*.92+17,y,z],[x*.7+12,y-14,z+6]],
       (quality?8:13)*(.82+.36*rnd()),tone.clone().multiplyScalar(.78+.93*rnd()))
   }
 }
 if(!crowd&&quality){
   const swept=style===3?-1:1
   for(let i=0;i<53;i++){
     const u=rnd(),x=(u-.5)*94,y=80-x*x*.004+7*rnd(),z=5-9*rnd(),drop=rnd()**4
     const curl=style===2||style===5
     if(style===1||style===7||id%5===0)break
     lock([[x,y+5,z-42],[x+11*swept,y+7,z-18],[x+20*swept,y-1,z-6],[x+(curl?10:19)*swept,y-12-19*drop,z+6],[x+13*swept,y-18-26*drop,z+4]],
       .82+1.72*rnd(),tone.clone().multiplyScalar(.62+1.2*rnd()))
   }
 }
 // Armazón óptico de alambre, con puente y varillas hasta las orejas.
 if(!crowd&&id%4===1){
   const trim=new T.Color(0x243039)
   for(const side of [-1,1]){
     const ring=[]
     for(let i=0;i<=24;i++){
       const t=i*tau/24
       ring.push([side*(33+28*cos(t)),-5+17*sin(t),39-8*cos(t)])
     }
     for(let i=0;i<24;i+=3)lock(ring.slice(i,i+4),1.77,trim,true)
     lock([[side*60,-5,31],[side*72,3,14],[side*79,4,-21],[side*81,-3,-43],[side*78,-22,-55]],2.03,trim,true)
   }
   lock([[-9,0,46],[-5,3,48],[4,3,48],[10,0,46]],2.3,trim,true)
 }
 // Seis paneles de sarga y visera curva. El volumen de la copa sigue el
 // contorno del pelo, sin relleno esférico delante de los ojos.
 if(capped){
   const tint=new T.Color(0x36485b),step=36
   const front=(x,y,z,shade)=>vertex(x,y,z,tint.r*shade,tint.g*shade,tint.b*shade)
   for(let i=0;i<=9;i++){
     const a=.015+i*.169
     for(let j=0;j<=step;j++){
       const u=j*tau/step
       const k=front(95.5*sin(a)*sin(u),30+101*cos(a)-2*cos(u),-57+113*sin(a)*cos(u),j%6===0?.55:.91)
       if(i&&j)el.push(k-step-2,k-step-1,k,k-step-2,k,k-1)
     }
   }
   for(let i=0;i<=3;i++)for(let j=0;j<=24;j++){
     const x=j/12-1,bend=x*x,y=42-11*bend-1.9*i
     const k=front(82*x,y,32-43*bend+i*(25-15*bend),i===3?.51:.77)
     if(i&&j)el.push(k-26,k-25,k,k-26,k,k-1)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('strand',new T.Float32BufferAttribute(strand,2))
 g.setIndex(el);g.computeVertexNormals()
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68})
 const swing=mat.userData.swing={value:new T.Vector4()}
 mat.onBeforeCompile=s=>{
   s.uniforms.swing=swing
   const channel='uniform vec4 swing; varying vec3 localHair; varying vec2 lock; varying vec3 fibreDir;\n'
   s.vertexShader=channel+'attribute vec2 strand;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     lock=strand;\n     fibreDir=normalMatrix*vec3(.26,-.87,.37+position.z);
     localHair=position;
     float freeEnd=lock.x*lock.x*lock.y;
     float w=smoothstep(.053,.153,-position.y);
     transformed.x+=freeEnd*(.0018*sin(2.61*swing.x+position.y*24.)+swing.y*w);
     transformed.z-=freeEnd*(swing.z*w+.0023*sin(position.x*21.+swing.x*2.91));
   `)
   s.fragmentShader=channel+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=.71-.32*swing.w-.117*lock.x;
   `).replace('#include <opaque_fragment>',`
     vec3 eye=normalize(vViewPosition);
     vec3 fibre=normalize(fibreDir);
     float glint=pow(clamp(1.-abs(dot(normalize(eye+vec3(-.5,.74,-.53)),fibre)),0.,1.),7.);
     float edge=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
     outgoingLight+=vec3(.058,.084,.106)*(.26+.91*swing.w)*(.44*edge+glint)*(.31+.69*lock.x);
     #include <opaque_fragment>`)
 }
 const mesh=new T.Mesh(g,mat)
 mesh.name='Viajero/pelo'
 mesh.castShadow=quality>1
 return mesh
}
