import * as T from 'three'
import data from './equipment.json'

// The Blender export stores each unit in its own joint space. Decode once
// and share immutable geometry between POV, chase and the replay ghost.
const palette={
 shell:[0x171e2b,.22,.41],rubber:[0x11151b,.69,0],nylon:[0x2a3039,.78,0],
 leather:[0x292526,.59,.015],plate:[0x454955,.41,.19],steel:[0xb9c2ca,.29,.73],
 amber:[0xffbc12,.39,.08],chalk:[0xdfe5e6,.58,0],glass:[0xa26334,.17,.39]
}
const bytes=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))
function unpack(name,glass){
 const points=[],normals=[],colors=[],values=[],indices=[]
 for(const [key,[vertices,faces]] of Object.entries(data[name])){
  if((key==='glass')!==glass)continue
  const [hex,r,m]=palette[key],color=new T.Color(hex)
  const buf=new DataView(bytes(vertices).buffer),offset=points.length/3
  for(let i=0;i<buf.byteLength;i+=10){
   for(let j=0;j<3;j++){
    points.push(buf.getInt16(i+2*j,true)*.0001)
    normals.push(buf.getInt8(i+6+j)/127)
   }
   colors.push(color.r,color.g,color.b)
   values.push(r,m)
  }
  const index=new DataView(bytes(faces).buffer)
  for(let i=0;i<index.byteLength;i+=2)indices.push(index.getUint16(i,true)+offset)
 }
 const geo=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',points,3],['normal',normals,3],['color',colors,3],['finish',values,2]])
  geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 geo.setIndex(indices)
 if(name==='30_glove')knuckles(geo)
 return geo
}
const surfaces=new Map()
// Decals operate on existing material coordinates. No extra collision mesh.
export const stitches={value:new T.Vector3()}
const material=new T.MeshStandardMaterial({vertexColors:true})
material.onBeforeCompile=shader=>{
 shader.uniforms.ribbons=stitches
 const io='uniform vec3 ribbons; varying vec2 surface; varying vec3 localPoint;\n'
 shader.vertexShader=io+'attribute vec2 finish;\n'+shader.vertexShader.replace('#include <begin_vertex>',
  '#include <begin_vertex>\n surface=finish;localPoint=position;')
 shader.fragmentShader=io+shader.fragmentShader
  .replace('#include <roughnessmap_fragment>',`
   float roughnessFactor=surface.x;
   vec2 weave=vec2(localPoint.x+localPoint.z*.37,localPoint.z+localPoint.y*.53)*1460.;
   float thread=sin(weave.x)*sin(weave.y);
   float fabric=smoothstep(.56,.76,surface.x);
   float crease=localPoint.z+abs(localPoint.x)*.62;
   float pucker=sin(crease*160.+sin(143.*localPoint.y+localPoint.x*37.));
   float shade=smoothstep(.16,.265,localPoint.y);
   diffuseColor.rgb*=1.+fabric*(.14*pucker-.26*shade);
   // Cross seams and a bound lower edge on the fabric container.
   float welt=abs(crease-.051);
   float joint=(1.-smoothstep(.004,.011+fwidth(welt),welt))*shade;
   diffuseColor.rgb*=1.-.67*joint;
   float grain=thread*(1.-smoothstep(.82,2.9,length(fwidth(weave))));
   diffuseColor.rgb*=1.+grain*surface.x*.28;
   roughnessFactor+=.047*grain;
   #ifdef CHIN_PANEL
    // Banda y entradas de aire solidarias al casco, en su espacio local.
    vec3 chin=localPoint*vec3(1.,1.,-1.);
    float rail=abs(chin.y+.078-.025*pow(abs(chin.x)*6.,2.));
    float rimWidth=max(.001,fwidth(rail));
    float band=1.-smoothstep(.002,.003+rimWidth,rail);
    float visorLip=smoothstep(.011,.05,chin.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.385,.052),band*visorLip);
    float slot=abs(fract((chin.x+.011)/.022)-.5)*.022;
    float vent=max(slot-.006,abs(chin.y+.103)-.011);
    float ventMask=smoothstep(.069,.106,chin.z)*(1.-smoothstep(.058,.068,abs(chin.x)));
    float air=(1.-smoothstep(-.001,.002,vent))*ventMask;
    diffuseColor.rgb*=1.-.94*air;
    diffuseColor.rgb+=vec3(.13,.14,.16)*ventMask*(1.-smoothstep(0.,.003,abs(vent-.0015)));
    roughnessFactor+=.24*air;
    // White summit ridges swept along the helmet shell.
    float ridge=abs(chin.x)-.047-.016*cos(18.*chin.z)-.026*max(0.,chin.z);
    float line=1.-smoothstep(.006,.009+fwidth(ridge),abs(ridge));
    float echo=1.-smoothstep(.002,.005+fwidth(ridge),abs(ridge-.018));
    float stripe=(line+.6*echo)*smoothstep(-.085,.045,chin.y)*ribbons.x;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.83,.9),stripe);
    roughnessFactor+=.17*stripe;
   #endif
   #ifdef CONTAINER
    // The roundel is stitched onto the rear flap, following the flap angle.
    vec2 badge=vec2(localPoint.x,localPoint.y-.182);
    float radius=length(badge);
    float aa=clamp(fwidth(radius),.001,.006);
    float circle=1.-smoothstep(.048-aa,.048+aa,radius);
    float threadRing=1.-smoothstep(.002,.003+aa,abs(radius-.042));
    float peak=abs(badge.y-.019+1.16*abs(badge.x));
    float crest=(1.-smoothstep(.004,.007+aa,peak))*step(-.017,badge.y);
    vec3 badgeColor=mix(vec3(.003,.078,.15),vec3(.49,.9,1.),max(threadRing,crest));
    float flap=smoothstep(.019,.072,localPoint.z)*ribbons.y;
    diffuseColor.rgb=mix(diffuseColor.rgb,badgeColor,circle*flap);
    roughnessFactor=mix(roughnessFactor,.74,circle*flap);
   #endif
  `).replace('#include <metalnessmap_fragment>','float metalnessFactor=surface.y;')
  .replace('#include <opaque_fragment>',`
   float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
   vec3 sky=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float film=(1.-surface.x)*(1.-.58*surface.y)*smoothstep(-.22,.53,sky.y);
   outgoingLight+=vec3(.08,.13,.21)*(.85*rim+.51*film)*(.24+surface.y);
   outgoingLight+=vec3(.46,.24,.105)*film*pow(max(0.,-sky.x),6.)*(.1+surface.y);
   #include <opaque_fragment>
  `)
}
const chin=material.clone()
chin.defines={...material.defines,CHIN_PANEL:1}
chin.onBeforeCompile=material.onBeforeCompile
const badge=material.clone()
badge.defines={...material.defines,CONTAINER:1}
badge.onBeforeCompile=material.onBeforeCompile
export function attach(parent,key,visor=null){
 const id=key+(visor?'-glass':'')
 if(!surfaces.has(id))surfaces.set(id,unpack(key,!!visor))
 const piece=new T.Mesh(surfaces.get(id),visor||(key==='10_shell'?chin:key==='20_container'?badge:material))
 piece.name=id
 parent.add(piece)
 return piece
}

// Two finger poses, built once in wrist space. Positional and normal deltas
// use the same joint rotation. The cuff remains rigid through every pose.
function knuckles(geo){
 const {position:p,normal:n}=geo.attributes
 const pos=[],norm=[]
 for(const thumb of [false,true]){
  const q=p.clone(),r=n.clone()
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const root=thumb?.044:.106
   const t=T.MathUtils.smoothstep(x,root,thumb?.093:.203)
   const side=(1-T.MathUtils.smoothstep(z,-.057,-.032))*(1-T.MathUtils.smoothstep(y,-.021,-.004))
   const digit=T.MathUtils.clamp((z+.043)/.087,0,1)
   const bend=t*(thumb?side*.73:(1.-side)*(.29+.51*digit))
   const c=Math.cos(bend),s=Math.sin(bend),u=x-root,v=y+(thumb?.019:.002)
   const dx=u*(c-1)+s*v,dy=v*(c-1)-s*u
   const fan=(digit-.46)*.023*t*(1-side)
   q.setXYZ(i,dx,dy,thumb?side*t*.015:fan)
   r.setXYZ(i,n.getX(i)*(c-1)+s*n.getY(i),n.getY(i)*(c-1)-s*n.getX(i),0)
  }
  pos.push(q);norm.push(r)
 }
 geo.morphAttributes.position=pos
 geo.morphAttributes.normal=norm
 geo.morphTargetsRelative=true
}
