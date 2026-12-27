// Los dorsales coinciden con la posición de cada rival en la liga.
// Cada retrato se hornea con este mismo vestuario (tools/pulso-retratos.mjs).
import * as T from 'three'
const roster=[
 // Corte, tono del pelo, guantes, cinta opcional
 [1,0x271e1e,0xc62123], // Rocco
 [4,0x17131a,0x177989], // Nael
 [2,0xc8c2b9,0xc05220], // Silvo
 [1,0x552822,0xb12f1f], // Dante
 [1,0xdcaf58,0x47bdec,0x43c4f6], // Teo
 [0,0x2e1e17,0x934022], // Atlas
 [1,0x977552,0x159185], // Ivo
 [2,0x241518,0x972b2d], // Bruno
 [1,0x9d371e,0xbd4528], // Kael
 [4,0x32221d,0x248e73,0x289871], // Nilo
 [1,0x2b181c,0xa3284c,0xcd2751], // Tito
 [4,0xb27029,0xc49a2c], // Volta
 [1,0x201815,0x922b20], // Omar
 [0,0x462d24,0x68468f], // Arno
 [4,0x28191b,0x793d74], // Damián
 [4,0x1b181a,0xba2a27,0xc52431], // Kenzo
 [0,0x30211b,0x2e624d], // Dario
 [1,0xb49762,0xbc8024] // Titán
]
function sweatBand(cap){
 const vertices=[],colors=[],indices=[]
 const rows=[[-.115,-.05,.42],[-.11,0,.93],[-.093,.004,1.25],[-.083,.003,.83],
  [-.054,.005,.99],[-.02,.003,.9],[.033,.006,1],[.084,0,.84],[.095,.003,1.3],[.11,0,.92],[.114,-.05,.46]]
 for(let i=0;i<=64;i++){
  const a=i*Math.PI/32,c=Math.cos(a),s=Math.sin(a)
  for(let j=0;j<rows.length;j++){
   const [h,dr,k]=rows[j]
   vertices.push(.159*(.79+dr-.025*c)*s,.159*(8.733+.052*c+h+.011*Math.sin(a*3)),.159*(.5+(1.085+dr)*c))
   const v=k*(.943+.057*Math.cos(27*a+j*.2));colors.push(v,v,v)
   if(i&&j){
    const p=i*rows.length+j,q=p-rows.length
    indices.push(q-1,p-1,p,q-1,p,q)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 const band=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92}))
 band.name='Cinta'
 band.castShadow=band.receiveShadow=true
 cap.add(band)
 return band
}

export function wardrobe(root,cap,strands,glove){
 const band=sweatBand(cap)
 const leather=[]
 for(const m of glove.children){
  const c=m.geometry.attributes.color
  const samples=[]
  for(let i=0;i<c.count;i++)if(c.getZ(i)>2*c.getX(i))samples.push([i,1.86*c.getZ(i)])
  leather.push({c,samples})
 }
 // Los clones del peinado comparten geometría, cada actor conserva su tinte.
 for(const cut of [1,2,4]){
  const hair=strands['crop'+cut]
  hair.name='crop'+cut
  const wisps=hair.getObjectByName('Mechones')
  wisps.material=wisps.material.clone()
  hair.material.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    #ifdef USE_MAP
     vec4 hairSample=texture2D(map,vMapUv);
     float fiber=dot(hairSample.rgb,vec3(.299,.587,.114));
     diffuseColor*=vec4(vec3(.22+.92*sqrt(fiber)),hairSample.a);
    #endif`)
  }
 }
 return id=>{
  const [style,tone,dye,ribbon]=roster[id]
  root.userData.rival=id
  const hairColor=new T.Color(tone)
  for(const n of [1,2,4]){
   const m=strands['crop'+n]
   m.visible=style===n
   if(!m.visible)continue
   m.material.color.copy(hairColor)
   m.getObjectByName('Mechones').material.color.copy(hairColor).multiplyScalar(62)
  }
  strands.brow.material.color.set(0x44312a).lerp(hairColor,.33)
  band.visible=!!ribbon
  if(ribbon)band.material.color.set(ribbon)
  const hue=new T.Color(dye),scale=1/Math.max(hue.r,hue.g,hue.b)
  for(const {c,samples} of leather){
   for(const [i,x] of samples)c.setXYZ(i,hue.r*x*scale,hue.g*x*scale,hue.b*x*scale)
   c.needsUpdate=true
  }
 }
}
