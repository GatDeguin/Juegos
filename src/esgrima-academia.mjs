// Segunda piel de la sala. Las pistas, sus finales, el reloj y las bobinas
// de puntuación mantienen las medidas y coordenadas de la simulación.
export function academia(T,scene,room,lights,quality){
 const {PI,sin,cos}=Math
 const root=new T.Group(),v=(...a)=>new T.Vector3(...a)
 root.name='Galería de la sala de armas'
 room.group.add(root)
 const standard=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const blue=standard(0x122a40,.59,.09),steel=standard(0x667688,.27,.66)
 const gold=standard(0xd9a45c,.24,.86),silver=standard(0xb3cedd,.21,.93)
 const timber=standard(0x6e3a21,.51),ebony=standard(0x271c1c,.37,.15)
 const ivory=standard(0xe3d1ae,.81),brown=standard(0x9b6945,.58)
 const tube=standard(0x16191e,.79)
 const warm=new T.MeshStandardMaterial({color:0xffdeb0,emissive:0xffcc8e,emissiveIntensity:2.15})
 const cube=new T.BoxGeometry(1,1,1),base=new T.CylinderGeometry(1,1,1,16)
 const make=(parent,g,m,x,y,z)=>{
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh)
  return mesh
 }
 const box=(mat,x,y,z,w,h,d,parent=root)=>{
  const o=make(parent,cube,mat,x,y,z)
  o.scale.set(w,h,d);return o
 }
 const rod=(mat,x,y,z,r,h,parent=root)=>{
  const o=make(parent,base,mat,x,y,z);o.scale.set(r,h,r);return o
 }
 const arch=(mat,r,thickness,x,y,z,ratio=1)=>{
  const geo=new T.TorusGeometry(r,thickness,6,40,PI)
  const obj=make(root,geo,mat,x,y,z);obj.scale.y=ratio;return obj
 }
 const cord=(mat,r,pts)=>{
  const curve=new T.CatmullRomCurve3(pts.map(t=>v(...t)))
  return make(root,new T.TubeGeometry(curve,144,r,5,false),mat,0,0,0)
 }
 function surface(w,h,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h
  paint(c.getContext('2d'))
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshStandardMaterial({map,roughness:.68})
 }
 const plaque=surface(512,128,ctx=>{
  ctx.fillStyle='#102337';ctx.fillRect(0,0,512,128)
  ctx.strokeStyle='#d6aa67';ctx.lineWidth=4;ctx.strokeRect(7,7,498,114)
  ctx.textAlign='center';ctx.fillStyle='#f6ce87';ctx.font='bold 42px Georgia,serif'
  ctx.fillText('FLORETE',256,77)
 })
 for(const s of [-1,1]){
  // Los arcos laterales se apoyan delante de las espalderas de la sala.
  const x=s*4.52,z=-16.28
  box(blue,x,1.45,z,4.28,2.86,.16)
  box(ebony,x,1.487,z+.095,4.03,2.49,.064)
  for(let i=-2;i<=2;i++){
   box(timber,x+i,1.5,z+.147,.061,2.45,.124)
   box(gold,x+i,1.5,z+.212,.011,2.44,.01)
  }
  for(const y of [.16,.96,1.8,2.68,2.84]){
   box(timber,x,y,z+.19,4.42,.107,.4)
   box(gold,x,y+.011,z+.397,4.43,.022,.009)
   if(y>.4&&y<2.8)box(warm,x,y-.064,z+.27,3.91,.014,.04)
  }
  for(const dx of [-2.14,2.14]){
   box(timber,x+dx,1.48,z+.169,.2,2.88,.47)
   box(brown,x+dx,1.48,z+.411,.103,2.4,.015)
  }
  arch(gold,.98,.027,x,2.9,z+.3,.342)
  box(blue,x,2.951,z+.25,1.56,.4,.16)
  make(root,new T.PlaneGeometry(1.45,.36),plaque,x,2.95,z+.333)
  for(let i=0;i<12;i++){
   const px=x+((i%4)-1.5),py=.22+.834*Math.floor(i/4),pz=z+.237
   const material=[gold,silver,brown][(i+(s<0?1:0))%3]
   const h=.73+.27*sin(i*32+s)
   box(blue,px,py+.087,pz,.35,.17,.195)
   box(gold,px,py+.095,pz+.103,.227,.071,.009)
   if((i+(s>0?2:0))%5===1){
    box(timber,px,py+.385,pz,.34,.42,.055)
    box(blue,px,py+.385,pz+.032,.306,.391,.021)
    rod(gold,px,py+.385,pz+.074,.111,.029).rotation.x=PI/2
    box(gold,px,py+.231,pz+.05,.201,.025,.011)
    continue
   }
   const profile=[[.11,0],[.109,.038],[.052,.06],[.027,.11],[.029,.19],[.061,.22],[.108,.245],[.168,.32],[.188,.457],[.201,.48],[.201,.494],[.188,.495],[.17,.42],[.039,.25]]
   make(root,new T.LatheGeometry(profile.map(([r,t])=>new T.Vector2(r,t*h)),20),material,px,py+.17,pz)
   for(const side of [-1,1]){
    const ear=make(root,new T.TorusGeometry(.089*h,.011,6,20),material,px+side*.184,py+.48*h+.061,pz)
    ear.scale.y=1.24
   }
  }
  // Antepechos y marcos de las seis ventanas. El dorado queda bajo el reborde.
  box(timber,s*8.92,.684,0,.11,1.36,33.84)
  box(blue,s*8.887,1.46,0,.13,.172,33.86)
  for(const y of [.07,1.34,1.548])box(gold,s*8.811,y,0,.032,.027,33.84)
  for(let k=-8;k<=8;k++){
   box(ebony,s*8.864,.69,k*1.95,.126,1.22,.061)
   box(brown,s*8.8,.69,k*1.95,.021,1.2,.021)
  }
  for(let i=0;i<6;i++){
   const dz=-13.5+i*5.4
   for(const k of [-1,1]){
    box(blue,s*8.911,4.13,dz+1.37*k,.14,4.56,.154)
    box(gold,s*8.837,4.13,dz+1.37*k,.023,4.55,.027)
   }
   for(const y of [1.907,6.24])box(blue,s*8.87,y,dz,.18,.126,2.91)
   if(s<0){
    box(blue,-8.98,4.097,dz,.048,4.21,2.575)
    for(const angle of [-.48,.48]){
     const blade=rod(silver,-8.78,4.21,dz,.026,2.54)
     blade.rotation.x=angle
     box(gold,-8.78,3.31,dz-Math.sin(angle),.05,.056,.53).rotation.x=angle
     const handle=rod(timber,-8.78,3.09,dz-1.2*sin(angle),.065,.34)
     handle.rotation.x=angle
    }
   }
  }
  // Armero, empuñaduras de cuero y cazoletas escalonadas.
  const rack=6.79*s
  box(blue,rack,.1,-6,.84,.19,2.85)
  for(const d of [-1.29,1.29])box(timber,rack,.64,-6+d,.226,1.18,.114)
  box(timber,rack,.902,-6,.17,.13,2.69)
  for(let j=0;j<8;j++){
   const dz=-7.0375+.295*j
   const px=rack-s*.123
   rod(steel,px,.626,dz,.013,.875)
   make(root,new T.CylinderGeometry(.052,.105,.069,18),j%2?silver:gold,px,1.055,dz)
   rod(ebony,px,1.159,dz,.03,.184)
   rod(gold,px,1.259,dz,.031,.035)
  }
 }
 // Marcas de acero y remaches. Los números están fuera del área válida.
 for(const [i,x] of [-3.6,0,3.6].entries()){
  const number=surface(384,208,ctx=>{
   ctx.fillStyle='#10273e';ctx.fillRect(0,0,384,208)
   ctx.strokeStyle='#ceab68';ctx.lineWidth=5;ctx.strokeRect(9,9,366,190)
   ctx.textAlign='center';ctx.fillStyle='#f1e0b7';ctx.font='bold 44px Georgia,serif';ctx.fillText('PISTA',192,68)
   ctx.fillStyle='#fff7e9';ctx.font='bold 107px Arial';ctx.fillText('0'+(i+1),192,172)
  })
  for(const end of [-1,1]){
   const sign=make(root,new T.PlaneGeometry(.81,.447),number,x,.018,end*6.45)
   sign.rotation.x=-PI/2
   if(end===1)sign.rotation.z=PI
  }
  for(const side of [-1,1]){
   const dx=x+side*.938
   box(blue,dx,.008,0,.074,.0158,17)
   box(steel,x+.902*side,.013,0,.014,.012,17)
   for(let j=-16;j<=16;j++)rod(j%4===0?gold:steel,dx,.016,.5*j,.012,.004)
   for(let j=-7;j<=7;j++){
    const width=j%2?.12:.243
    box(blue,x+side*(.975+width*.5),.002,j,width,.002,j%2?.018:.038)
    if(!(j%2))box(gold,x+side*1.225,.002,j,.029,.003,.038)
   }
  }
 }
 // Cable de señal y pedal de la caja. La guía lateral no cruza la pista.
 cord(tube,.006,[[1.45,.025,-.9],[1.61,.016,-.955],[1.77,.01,-1.35],[1.69,.008,-1.57],[1.36,.008,-1.64],[1.28,.008,-1.29],[1.66,.006,-1.22],[1.98,.006,-2.47],[1.9,.006,-5.75],[1.21,.007,-8.95],[0,.067,-9.2]])
 for(const y of [.073,.4,.884,.94])rod(steel,1.45,y,-.9,.029,.031)
 rod(blue,1.45,.04,-.9,.079,.046)
 rod(gold,1.45,.029,-.9,.17,.005)
 // Reflejo de cada ventana sobre el barniz en su intersección real con la pared.
 const parquet=room.floorMat
  parquet.clearcoat=.45;parquet.clearcoatRoughness=.37
 parquet.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 parquetWorld;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nparquetWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
  sh.fragmentShader='varying vec3 parquetWorld;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 eye=normalize(parquetWorld-cameraPosition);
    vec3 ray=reflect(eye,vec3(0.,1.,0.));
    float span=(9.-parquetWorld.x)/max(.01,ray.x);
    vec3 hit=parquetWorld+ray*span;
    float panel=abs(mod(hit.z,5.4)-2.7);
    float reflected=(1.-smoothstep(.86,1.79,panel))*smoothstep(1.1,2.83,hit.y)*(1.-smoothstep(5.62,7.04,hit.y));
    reflected*=smoothstep(.03,.19,ray.x)*(1.-smoothstep(15.7,17.5,abs(hit.z)));
    float strand=.74+.17*sin(parquetWorld.z*59.+sin(parquetWorld.x*10.))+.09*sin(124.*parquetWorld.z);
    vec2 wood=parquetWorld.xz*vec2(7.5,.84);
    wood.y+=fract(floor(wood.x)*.618);
    float varnish=fract(sin(dot(floor(wood),vec2(11.9,7.1)))*1351.2);
    vec2 distToSeam=min(fract(wood),1.-fract(wood));
    vec2 join=smoothstep(vec2(0.),fwidth(wood)+.004,distToSeam);
    outgoingLight*=.92+.13*varnish+.055*join.x*join.y;
    outgoingLight+=vec3(.34,.38,.42)*strand*reflected*(.62+.48*varnish)*pow(1.-abs(eye.y),1.22);
    #include <opaque_fragment>`)
 }
 // El tono de la pared queda más frío en sombra. Conservar el foco cenital de pista.
 lights.sun.color.set(0xffdcad);lights.sun.intensity=6.12
 lights.hemi.color.set(0xcbe1ff);lights.hemi.groundColor.set(0xc99368);lights.hemi.intensity=1.68
 lights.key.intensity=218
 // Consolidar por tipo de material las piezas inmóviles; los dos carretes
 // que leen los tiradores conservan sus transformaciones en el grafo.
 const batches=new Map()
 room.group.updateMatrixWorld(true)
 const inverse=room.group.matrixWorld.clone().invert()
 room.group.traverse(o=>{
  if(!o.isMesh||Array.isArray(o.material)||o.material.transparent||o.material.transmission||!o.geometry.index)return
  const g=o.geometry
  if(!g.attributes.position||!g.attributes.uv||!g.attributes.normal||g.attributes.color)return
  const key=[o.material.uuid,o.castShadow,o.receiveShadow].join('|')
  if(!batches.has(key))batches.set(key,[])
  batches.get(key).push(o)
 })
 for(const batch of batches.values()){
  if(batch.length<3)continue
  const pos=[],normal=[],uv=[],indices=[]
  for(const obj of batch){
   const g=obj.geometry.clone()
   g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld))
   const offset=pos.length/3
   for(const k of g.index.array)indices.push(k+offset)
   for(const [attr,out] of [['position',pos],['normal',normal],['uv',uv]])for(const c of g.attributes[attr].array)out.push(c)
   obj.removeFromParent()
  }
  const g=new T.BufferGeometry()
  for(const [name,a,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(a,n))
  g.setIndex(indices);g.computeBoundingSphere()
  const first=batch[0],o=make(room.group,g,first.material,0,0,0)
  o.castShadow=first.castShadow;o.receiveShadow=first.receiveShadow
 }
}
