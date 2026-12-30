import * as T from 'three'

// Coordenadas de taller en metros. La cara que mira a Vector está en Z=0.
// La cresta central se mantiene a menos de 55 mm de la línea de cobertura.
const iron=0x687b86,aluminium=0xb4c1bf,ink=0x14202c,gasket=0x0c141b
const amber=0xe79b32,rust=0xae512f,ivory=0xe0dac3,copper=0xbb7454
const marine=0x22716d,navy=0x234469,red=0xad392a,blue=0x3375a0
const paint=0,metal=1,matte=2,pi=Math.PI,sides=[-1,1]

// Grano de superficie en luz lineal. Las manchas cruzan la junta de la
// textura. La distancia de repetición y el relieve dependen del acabado.
let grain
function patina(){
 if(!grain){
  const bytes=grain=new Uint8Array(256*256*4)
  let seed=109
  const next=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  const cloud=new Float32Array(65536)
  for(let step=32;step>=1;step/=4){
   const value=Float32Array.from({length:65536/(step*step)},()=>next()-.5)
   const n=256/step,get=(x,y)=>value[x%n+y%n*n]
   for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const i=x/step|0,j=y/step|0,a=x/step-i,b=y/step-j
    cloud[x+y*256]+=(get(i,j)*(1-a)+get(i+1,j)*a)*(1-b)+(get(i,j+1)*(1-a)+get(i+1,j+1)*a)*b
   }
  }
  for(let k=0;k<65536;k++){
   const shade=Math.min(255,217+cloud[k]*42+(next()-.5)*46)
   bytes.fill(shade,4*k,4*k+3);bytes[4*k+3]=255
  }
  for(let j=0;j<211;j++){
   const a=next()*256,b=next()*256,slope=next()**3-.15,length=2+next()**3*37
   for(let i=0;i<length;i++)if(next()>.2){
    const k=((a+i)&255)+((b+i*slope)&255)*256
    bytes.fill(j%3?152:252,4*k,4*k+3)
   }
  }
 }
 const map=new T.DataTexture(grain,256,256)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.needsUpdate=true
 return map
}

export function workshop(quality){
 const root=new T.Group(),texture=patina()
 const batches=[[.24,.61,.54,.00062],[.66,.41,.37,.00035],[.035,.99,.65,.0021]].map(
  ([metalness,roughness,pitch,bumpScale])=>({
    material:new T.MeshStandardMaterial({vertexColors:true,metalness,roughness,map:texture,
      roughnessMap:texture,bumpMap:quality?texture:null,bumpScale}),
    pitch,p:[],uv:[],c:[],n:[],index:[]
  }))
 const tone=new T.Color(),normal=new T.Vector3(),edge=new T.Vector3()
 function vertex(batch,v,n,c){
  const {x,y,z}=v
  batch.p.push(x,y,z);batch.n.push(n.x,n.y,n.z)
  batch.uv.push((x+.63*z)/batch.pitch,(y-.81*z)/batch.pitch)
  const occlusion=1+Math.min(0,y)*.31
  batch.c.push(c.r*occlusion,c.g*occlusion,c.b*occlusion)
 }
 function surface(batch,vertices,color,light,triangles){
  const offset=batch.p.length/3
  const [a,b,c]=vertices
  if(triangles)normal.set(0,0,light<0?-1:1)
  else normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize()
  tone.setHex(color).multiplyScalar(Math.abs(light))
  for(const v of vertices)vertex(batch,v,normal,tone)
  if(triangles){
   for(const [i,j,k] of triangles)batch.index.push(offset+i,offset+j,offset+k)
  }else batch.index.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
 }
 // Perfil extruido con bisel físico. La cara plana y el canto conservan
 // normales separadas, incluso después de combinar los accesorios.
 function slab(points,front,depth,color,kind=paint,bevel=.005){
  const loop=points.map(([x,y])=>new T.Vector2(x,y))
  if(T.ShapeUtils.isClockWise(loop))loop.reverse()
  const tris=T.ShapeUtils.triangulateShape(loop,[])
  const batch=batches[kind],n=loop.length,r=Math.min(bevel,depth*.46)
  const a=[],b=[],c=[]
  for(let i=0;i<n;i++){
   const p=loop[i],t=p.clone().sub(loop[(i+n-1)%n]).normalize()
   const u=loop[(i+1)%n].clone().sub(p).normalize(),d=r/(1+t.dot(u))
   a.push(new T.Vector3(p.x-(t.y+u.y)*d,p.y+(t.x+u.x)*d,front))
   b.push(new T.Vector3(p.x,p.y,front-r))
   c.push(new T.Vector3(p.x,p.y,front-depth))
  }
  surface(batch,a,color,1,tris)
  surface(batch,c,color,-.68,tris.map(([i,j,k])=>[i,k,j]))
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   if(r)surface(batch,[a[i],b[i],b[j],a[j]],color,kind===matte?1.06:1.31)
   surface(batch,[b[i],c[i],c[j],b[j]],color,.88)
  }
 }
 // x en el centro. y y z en los bordes superior y frontal.
 function block(x,y,w,h,z,d,color,kind=paint,cut=0,bevel=.005){
  const l=x-w/2,r=x+w/2,b=y-h,t=Math.min(cut,w*.46,h*.46)
  slab(t?[[l,b+t],[l+t,b],[r-t,b],[r,b+t],[r,y-t],[r-t,y],[l+t,y],[l,y-t]]:
   [[l,b],[r,b],[r,y],[l,y]],z,d,color,kind,Math.min(bevel,w*.21,h*.21,t?t*.65:1))
 }
 function disc(x,y,r,z,d,color,kind=metal,n=quality===2?32:20){
  slab(Array.from({length:n},(_,i)=>[x+r*Math.cos(2*i*pi/n),y+r*Math.sin(2*i*pi/n)]),
    z,d,color,kind,Math.min(r*.14,.006))
 }
 function pipe(points,r,color,kind=metal,closed=false){
  const batch=batches[kind],start=batch.p.length/3
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
  const geo=new T.TubeGeometry(path,points.length===2?1:points.length*(quality?4:2),r,quality?10:7,closed)
  const {position,normal}=geo.attributes
  const v=new T.Vector3(),n=new T.Vector3()
  tone.setHex(color)
  for(let i=0;i<position.count;i++)vertex(batch,v.fromBufferAttribute(position,i),n.fromBufferAttribute(normal,i),tone)
  for(const i of geo.index.array)batch.index.push(i+start)
  geo.dispose()
 }
 function finish(){
  for(const {material,p,c,n,uv,index} of batches){
   if(!index.length){material.dispose();continue}
   const g=new T.BufferGeometry()
   for(const [key,data,size] of [['position',p,3],['normal',n,3],['color',c,3],['uv',uv,2]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size))
   g.setIndex(index)
   const mesh=new T.Mesh(g,material)
   mesh.receiveShadow=quality===2
   root.add(mesh)
  }
  return {root,dispose(){
   texture.dispose()
   for(const m of root.children){m.geometry.dispose();m.material.dispose()}
  }}
 }
 return {block,slab,disc,pipe,finish}
}

export function shelter(slot,quality=1){
 const {block,slab,disc,pipe,finish}=workshop(quality)
 function housing(color,top=-.05,kind=paint,front=0){
  block(0,top,3.85,1.25+top,front,.31+front,color,kind,0,.012)
 }
 function bolt(x,y,z=.014,r=.017){
  disc(x,y,r*1.34,z-.005,.014,gasket,matte,12)
  disc(x,y,r,z,.011,aluminium,metal,6)
  disc(x,y,r*.45,z+.001,.003,ink,metal,6)
 }
 function grille(x,y,w,count,color=iron){
  block(x,y,w,.04+.046*count,.006,.02,gasket,matte,.018)
  for(let i=0;i<count;i++)block(x,y-.021-i*.046,w-.032,.024,.017,.017,color,metal,.006)
 }
 function pull(x,y,w,color=aluminium){
  block(x,y,w+.08,.108,.008,.022,gasket,matte,.025)
  block(x,y-.014,w,.039,.029,.031,color,metal,.012)
 }
 function staple(x,y,w,h,color=aluminium,r=.026){
  const a=x-w/2,b=x+w/2,z=-.14
  pipe([[a,y-h,z],[a,y-.05,z],[a+.05,y,z],[b-.05,y,z],[b,y-.05,z],[b,y-h,z]],r,color)
 }
 function latch(x,y,color=amber){
  block(x,y,.144,.244,.01,.06,gasket,matte,.023)
  block(x,y-.018,.107,.184,.019,.016,aluminium,metal,.015)
  block(x,y-.035,.073,.102,.028,.013,color,paint,.008)
  block(x,y-.111,.118,.029,.033,.022,iron,metal,.006)
  bolt(x,y-.168,.026,.012)
 }
 function socket(x,y,r,color){
  disc(x,y,r,.012,.06,iron)
  disc(x,y,r*.86,.016,.02,gasket,matte)
  disc(x,y,r*.69,.019,.02,color,paint)
  for(const a of sides)bolt(x+a*r*.46,y,.03,r*.102)
 }
 function rim(x,y,r,color,kind=metal){
  pipe(Array.from({length:12},(_,i)=>[x+r*Math.cos(i*pi/6),y+r*Math.sin(i*pi/6),.016]),.015,color,kind,true)
 }
 function turbine(x,y,r){
  disc(x,y,r,.007,.067,iron,metal,40)
  disc(x,y,r*.92,.009,.02,gasket,matte,40)
  for(let i=0;i<9;i++){
   const a=i*2*pi/9
   slab([[0,.1],[.18,.69],[.48,.74],[.72,.38],[.33,.49],[.1,.07]].map(([u,v])=>
    [x+r*(u*Math.cos(a)-v*Math.sin(a)),y+r*(u*Math.sin(a)+v*Math.cos(a))]),.014,.009,iron,metal,.002)
  }
  rim(x,y,r*.87,ink)
  disc(x,y,r*.28,.026,.02,ink)
  for(let i=-3;i<=3;i++){
   const dx=Math.sqrt(.9**2-(i/4)**2)*r
   block(x,y+r*i/4+.005,dx*2,.01,.033,.011,aluminium,metal)
  }
 }
 function conduit(x,y,w,r,color){
  const z=.029-r
  pipe([[x-w/2,y,z],[x+w/2,y,z]],r,color)
  for(const i of sides)block(x+i*(w/2-.031),y+r+.013,.076,r*2+.026,.034,.138,iron,metal,.011)
 }
 function mullion(x,h,w,color){
  block(x,h,w,h+1.06,.016,.357,color,paint,.033,.009)
  for(const y of [h-.057,-.56])bolt(x,y,.029)
 }
 function cabinet(x,w,y,color,count){
  block(x,y,w,1.25+y,-.013,.294,ink,paint,.025)
  for(let i=0;i<count;i++){
   const t=y-.021-i*.222
   block(x,t,w-.036,.212,0,.04,color,paint,.018)
   pull(x,t-.039,.34)
  }
 }
 function stone(x,y,w,h,color){
  block(x,y,w,h,0,.34,color,matte,.007,.005)
 }
 function ledge(x,y,w,color=ivory,kind=paint){
  block(x,y,w,.095,.019,.373,color,kind,.015,.009)
 }
 function documents(x,y,count){
  for(let i=0;i<count;i++){
   const dx=.025*Math.sin(6*i+.9*i)
   block(x+dx,y+i*.036,.336,.037,-.045+dx,.249,i%2?0x9a7651:0xb5925c,matte,.006)
   block(x+dx,y-.005+i*.036,.316,.024,-.043+dx,.247,ivory,matte)
  }
 }
 function consoleSide(x,color){
  block(x,.18,.51,.87,0,.279,color,paint,.066,.014)
  block(x,.12,.416,.324,.012,.06,gasket,matte,.03)
  for(let i=-1;i<=1;i++)socket(x+i*.12,.028,.041,i?iron:amber)
  for(let i=0;i<6;i++)block(x+.055*i-.14,-.084,.032,.077,.022,.014,aluminium,metal,.006)
  grille(x,-.299,.362,5)
 }
 function rack(x,y,color){
  block(x,y,.596,.859,0,.281,ink,paint,.032)
  for(let j=0;j<4;j++){
   const u=y-.027-.187*j
   block(x,u,.55,.171,.01,.06,color,metal,.017)
   block(x,u-.026,.326,.118,.014,.016,gasket,matte,.01)
   for(let i=-3;i<=3;i++)block(x+.038*i,u-.039,.023,.09,.022,.016,iron,metal)
   for(let i of sides)bolt(x+i*.223,u-.088,.028)
  }
 }
 switch(slot){
  case 0: // Andén. Murete de hormigón, remate de azulejos y pasamanos.
   housing(0x999788,-.018,matte)
   for(let i=-5;i<=5;i++){
    const x=i*.35
    block(x,-.301,.344,.197,.009,.034,i%4?marine:0x385f63,paint,.009)
    block(x,-.504,.344,.197,.009,.034,0xbab7a8,paint,.009)
   }
   for(const s of sides){
    block(s*1.39,-.006,1.048,.067,.01,.339,0xc3b694,matte,.007)
    for(let j=0;j<3;j++)disc(s*(.76+j*.41),-.167,.023,.003,.01,0x4b4c43,matte)
   }
   block(0,.009,1.72,.079,.011,.341,0xd1c7ac,matte,.008)
   mullion(-1.069,.166,.16,marine)
   staple(-1.414,.245,.69,.34,aluminium,.036)
   break
  case 1: // Zócalo de las puertas telescópicas.
   housing(0x819697,-.039,metal)
   for(const s of sides){
    block(.947*s,s>0?.022:.003,1.89,.06,.009,.318,iron,metal,.013)
    block(s*.947,-.324,1.882,.197,.009,.064,0xcc602d)
    block(1.538*s,-.065,.349,.206,.008,.028,ink,matte,.047)
    for(let j=0;j<5;j++)block(s*(1.44+j*.049),-.106,.019,.121,.016,.022,iron,metal)
   }
   block(-.691,-.012,.068,.902,.019,.358,gasket,matte)
   mullion(1.513,.177,.16,0xd46625)
   latch(1.513,.102,ink)
   break
  case 2: // Gabinete de enclavamiento ferroviario.
   housing(0x3f685e,-.044)
   block(.044,-.019,2.09,.062,.013,.335,0x6d887c,metal,.011)
   for(const s of sides){
    cabinet(1.472*s,.85,s>0?.064:.114,0x54645e,3)
    socket(.771*s,-.159,.112,s>0?amber:marine)
    grille(.425*s,-.398,.722,5)
   }
   break
  case 3: // Cajón de herramientas del carro de vías.
   housing(0x995139,-.01)
   ledge(0,.049,3.83,0xc27a45,metal)
   for(const s of sides){
    staple(1.293*s,.111,.391,.124,ink)
    latch(.773*s,.027,ink)
    mullion(1.615*s,.07,.115,iron)
    pull(.74*s,-.376,.608)
   }
   break
  case 4: // Faldón aerodinámico del carro con nervaduras estampadas.
   housing(0x86979b,-.05,paint)
   slab([[-1.92,-.058],[-1.92,.246],[-1.61,.246],[-1.246,.117],[-.92,.022],[.811,.022],
     [1.18,.102],[1.82,.134],[1.92,.082],[1.92,-.058]],.003,.294,0x566d7e,metal,.008)
   for(const s of sides){
    for(let i=0;i<7;i++){
     const x=(.725+i*.163)*s
     slab([[x-.15,-.718],[x-.106,-.718],[x+.074,-.086],[x+.03,-.086]],.016,.043,aluminium,metal)
    }
   }
   break
  case 5: // Estribo. Tope de goma, fuelle y palanca del acoplador.
   housing(iron,-.02,metal)
   for(let i=-3;i<=3;i++)block(.236*i,.017,.232,.083,.016,.236,gasket,matte,.013)
   for(let i=0;i<5;i++)block(0,-.326-.069*i,2.058,.058,.018,.044,ink,matte,.023)
   for(let s of sides)socket(s*.828,-.19,.116,amber)
   block(1.437,.078,.813,.87,.006,.33,ink,matte,.051)
   pipe([[1.155,-.083,-.1],[1.176,.083,-.1],[1.304,.222,-.1],[1.674,.224,-.1],[1.708,.057,-.1]],.043,amber,paint)
   grille(1.437,-.076,.512,8)
   break
  case 6: // Tres respaldos de salpicadero textil y apoyacabezas.
   housing(gasket,-.093,matte,-.061)
   for(let i=-1;i<=1;i++){
    const x=1.248*i,h=i===0?-.016:i===1?.042:.052
    block(x,h,1.246,1.11,0,.239,0x285469,matte,.092,.032)
    block(x,h-.353,1.247,.024,.004,.055,0x507c8a,matte,.007)
    block(x,h-.381,1.143,.431,.018,.082,0x243747,paint,.046,.015)
    pull(x,h-.418,.131)
    if(i)staple(x,h+(i>0?.089:.166),.394,.203,ivory,.026)
   }
   break
  case 7: // Tuberías de freno y rueda de corte.
   housing(0x984330,-.032)
   ledge(.394,.025,3.016,red)
   block(-1.395,.159,.852,.993,.004,.29,0x682923,paint,.053)
   socket(-1.321,-.061,.195,iron)
   rim(-1.321,-.061,.242,ivory)
   for(let i=0;i<6;i++){
    const a=i*pi/3
    pipe([[-1.321,-.061,.018],[-1.321+.242*Math.sin(a),-.061+.242*Math.cos(a),.018]],.012,red,paint)
   }
   for(let j=0;j<3;j++)conduit(.43,-.402-j*.139,2.07,.051,j?iron:copper)
   for(let j=0;j<2;j++)socket(.823+j*.349,-.179,.144,j?red:ivory)
   break
  case 8: // Mamparo de aluminio con las guías de las hojas superpuestas.
   housing(0xadb2a6,-.024)
   for(const s of sides){
    block(.819*s,.032,1.63,.071,.011,.302,ink,matte,.016)
    for(let i=0;i<3;i++)mullion((1.062+i*.219)*s,.07+i*(s===1?.101:.054),.143,iron)
    block(s*.743,-.081,.136,.54,.006,.027,ink,matte,.042)
    block(s*.743,-.109,.067,.417,.026,.04,amber,metal,.028)
   }
   break
  case 9: // Maletas de transporte, pestañas de cierre contrapuestas.
   housing(0x717f77,-.014,metal)
   for(const s of sides){
    block(1.452*s,.148,.906,1.085,.006,.291,0x495c5f,metal,.065)
    for(let j=0;j<4;j++)block(s*(1.175+j*.176),.047,.064,.71,.025,.047,ink,matte,.02)
    latch(.734*s,.046)
    block(.922*s,.052,.086,.892,.013,.348,iron,metal,.017)
   }
   block(0,.032,1.861,.054,.011,.318,aluminium,metal,.013)
   pull(0,-.343,.499,ink)
   break
  case 10: // Bastidor de la cuna. Planchas inclinadas al centro.
   housing(0x364452,-.036)
   slab([[-1.91,-.07],[-1.91,.194],[-1.258,.194],[-1.003,.023],[-.481,.023],
     [-.336,-.022],[.663,-.022],[.81,.048],[1.509,.048],[1.692,.151],[1.915,.151],[1.915,-.07]],
     .009,.352,iron,metal,.011)
   for(let s of sides){
    turbine(1.299*s,-.347,.314)
    slab([[.404*s,-.552],[.499*s,-.552],[.823*s,-.078],[.733*s,-.078]],.013,.066,amber,paint)
    bolt(s*.799,-.44)
   }
   break
  case 11: // Desacople. Eje pasante y dos cajas de rodamientos.
   housing(0x57615b,-.043)
   conduit(0,-.026,3.68,.051,aluminium)
   for(const s of sides){
    block(s*1.128,.101,.487,.883,.009,.327,ink,paint,.072)
    socket(s*1.128,-.128,.193,rust)
    grille(s*.528,-.365,.669,5,iron)
   }
   break
  case 12: // Parapeto de piedra de la escalinata.
   housing(0x989782,-.043,matte)
   for(let i=-2;i<=2;i++){
    const x=i*.769
    block(x,.011+i*.009,.763,.076,.009,.334,0xc2b8a3,matte,.008)
    stone(x,-.36,.764,.36,0xaca794)
    block(x,-.359,.761,.353,.012,.027,0x887f6c,matte,.012)
   }
   mullion(1.518,.269,.249,0x56655f)
   staple(1.245,.192,.491,.27,0xb89252,.037)
   break
  case 13: // Banco de carpintería y mordaza del taller.
   housing(0x97603d,-.009,matte)
   ledge(0,.05,3.845,0xc69356,matte)
   for(let i=0;i<4;i++)block(0,-.297-i*.155,3.837,.149,.008,.034,i%2?0x855137:0xac774b,matte)
   for(let s of sides){
    block(1.015*s,-.036,.135,.972,.016,.138,0x653b29,matte,.009)
    for(let y of [-.124,-.387,-.667])bolt(1.015*s,y,.027)
   }
   block(1.37,.179,.433,.285,.007,.283,0x325965,paint,.04)
   block(1.37,.215,.539,.071,.016,.32,iron,metal,.012)
   socket(1.37,.027,.114,aluminium)
   break
  case 14: // Recepción de madera, canto de latón y archivadores.
   housing(0x77503a,-.021,matte)
   ledge(0,.022,3.841,0xc2ae90,matte)
   block(0,-.059,3.843,.018,.021,.042,0xc29753,metal)
   for(let i=-13;i<=13;i++)block(i*.14,-.31,.131,.843,.011,.052,0x9b6848,matte,.008)
   documents(1.196,.052,3)
   for(let i=0;i<5;i++){
    const x=-1.021-i*.093,y=.286-.024*(i%3)
    block(x,y,.09,y-.017,-.062,.193,i===1?rust:navy,matte,.006)
    disc(x,y-.159,.016,-.059,.012,aluminium)
   }
   break
  case 15: // Fichero de expedientes.
   housing(0x66766d,-.035)
   for(let s of sides)cabinet(s*1.266,1.288,s>0?.048:.017,0x536862,5)
   block(0,-.011,1.239,.059,.017,.363,0x9da494,metal)
   pull(0,-.324,.278)
   documents(-1.236,.044,5)
   break
  case 16: // Escudo portátil de la comisaría con refuerzos oblicuos.
   housing(navy,-.008)
   block(0,.047,2.231,.081,.018,.325,gasket,matte,.035)
   for(const s of sides){
    slab([[.97*s,-.91],[.97*s,.009],[1.181*s,.214],[1.655*s,.214],[1.913*s,-.048],[1.913*s,-.91]],.01,.333,navy,paint,.015)
    for(let i=0;i<2;i++){
     const x=.738+.277*i
     slab([[s*x,-.537],[s*(x+.189),-.537],[s*(x+.526),-.099],[s*(x+.337),-.099]],.014,.041,i?blue:ivory)
    }
    for(let x of [1.241,1.59])bolt(s*x,.145,.024)
   }
   break
  case 17: // Mesa de comunicaciones y teléfono de campaña.
   housing(0x3e5761,-.039)
   block(0,-.011,3.844,.069,.008,.321,ink,matte,.015)
   consoleSide(1.316,navy)
   rack(-1.373,.056,iron)
   staple(1.314,.254,.328,.107,ink,.041)
   pipe([[1.475,.161,-.04],[1.672,.132,-.02],[1.701,-.28,.011],[1.436,-.575,.019],[1.311,-.453,.012]],.011,gasket,matte)
   break
  case 18: // Defensa de madera sobre el cantil. Noray y amarras.
   housing(0x412e22,-.059,matte,-.035)
   for(let j=0;j<4;j++)block(0,-.022-j*.309,3.848,.3,0,.29,[0xa0754c,0x885e45,0x6c4835,0x905936][j],matte,.017)
   for(let s of sides){
    block(s*.748,.003,.111,1.188,.014,.333,0x614439,metal,.013)
    for(let y of [-.086,-.202,-.449])bolt(s*.748,y,.026,.023)
    block(1.358*s,.078,.186,.143,-.066,.158,ink,metal,.023)
    block(1.358*s,.136,.411,.099,-.039,.226,0x975337,metal,.034)
   }
   for(let i=0;i<3;i++){
    const y=.05-i*.027
    pipe([[-1.487,y,-.261],[-1.492,y,-.06],[-1.267,y,-.043],[-1.184,y,.014],
     [-1.012,y-.215,.018],[-.8,y-.372,.02],[.261,y-.487,.017],[.88,y-.348,.018],
     [1.053,y-.202,.018],[1.184,y,.014],[1.267,y,-.043],[1.491,y,-.05],[1.493,y,-.266]],.013,0xc1ab77,matte)
   }
   break
  case 19: // Bomba de achique con brida y caños de retorno.
   housing(0x37655f,-.032)
   block(0,.011,3.84,.072,.011,.247,0x5f8375,metal,.02)
   block(1.311,.191,.714,1.144,.002,.326,0x4c7565,paint,.082)
   socket(1.311,-.139,.292,copper)
   for(let i=0;i<10;i++){
    const a=i*pi/5
    bolt(1.311+.256*Math.cos(a),-.139+.256*Math.sin(a),.026,.016)
   }
   for(let i=0;i<3;i++)conduit(-.322,-.368-i*.133,2.896,.056,i===0?rust:iron)
   grille(-1.13,-.088,.781,3,0x749989)
   break
  case 20: // Armario del repetidor a la intemperie.
   housing(0x819192,-.014,metal)
   block(0,.027,3.828,.059,.017,.322,0x495766,metal,.016)
   rack(-1.301,.209,0x49636c)
   for(let i=0;i<2;i++){
    const x=.96+.4*i
    block(x,.023,.393,.798,.003,.281,marine,paint,.021)
    latch(x,-.038,amber)
    for(let j=0;j<5;j++)block(x,-.33-j*.043,.258,.013,.012,.029,gasket,matte)
   }
   for(let i=0;i<3;i++){
    const x=-1.334+.098*i
    pipe([[x,.155,-.11],[x,.271,-.123],[x-.23,.272,-.128],[x-.352,.194,-.143],[x-.366,-.025,-.143]],.016,i===1?amber:ink,matte)
   }
   break
  case 21: // Mesa de rodillos de la línea de montaje.
   housing(0xbac7c0,-.039)
   for(let i=-12;i<=12;i++){
    const x=i*.151
    pipe([[x,-.039,-.005],[x,-.039,-.291]],.068,i%3?iron:aluminium)
    disc(x,-.039,.047,.012,.051,ink)
    disc(x,-.039,.035,.019,.015,iron,metal,8)
   }
   block(0,-.308,3.838,.147,.011,.127,rust,paint,.025)
   for(let x of [-1.409,1.133])mullion(x,.116,.223,0xd16d34)
   break
  case 22: // Banco de ensayo con orejetas de izado y amortiguadores.
   housing(0x5c6673,-.015,metal)
   ledge(0,.046,3.835,0x8b9398,metal)
   for(let s of sides){
    disc(s*1.213,.015,.218,.005,.232,0xbe632a,paint)
    disc(s*1.213,.051,.108,.009,.02,gasket,matte)
    disc(s*1.213,.051,.083,.014,.02,iron)
    socket(1.213*s,-.35,.234,amber)
    for(let i=0;i<7;i++)block(.759*s,-.077-.083*i,.214,.051,.019,.16,i%2?iron:ink,metal,.019)
   }
   break
  case 23: // Pedestal de accionamiento manual con palanca y cableado.
   housing(0x657b85,-.013)
   block(.461,.012,2.901,.073,.015,.32,ink,matte,.025)
   consoleSide(-1.389,0xcf6231)
   pipe([[-1.341,.129,-.153],[-1.366,.212,-.148],[-1.576,.218,-.148],[-1.593,.154,-.151]],.024,gasket,matte)
   for(let i=0;i<3;i++)socket(.728+.317*i,-.183,.132,i===1?red:ink)
   for(let i=0;i<4;i++){
    const x=.93+i*.083
    pipe([[x,-.379,-.034],[x,-.458,.006],[x-.369,-.618,.004],[x-.537,-.583,.005],[x-.622,-.449,-.034]],.015,i%2?copper:ink,matte)
   }
   break
  case 24: // Cierre de hojas de aluminio con bisagras embutidas.
   housing(0x486172,-.049,metal)
   for(let i=-2;i<=2;i++){
    const x=i*.755
    block(x,-.024+Math.abs(i)*.047,.746,.059+Math.abs(i)*.047,.005,.351,aluminium,metal,.021)
    if(i===0)continue
    const a=x-Math.sign(i)*.119
    for(let j=0;j<4;j++)block(a,-.071-j*.152,.091,.149,.024,.13,j%2?iron:aluminium,metal,.012)
    block(x+.131*Math.sign(i),-.091,.335,.503,.007,.043,0x394e63,paint,.051)
    for(const y of [-.147,-.537])bolt(x+.131*Math.sign(i),y,.019)
   }
   break
  case 25: // Escritorio de operadores. Módulo de audio y bandeja.
   housing(0x75493a,-.026,matte)
   ledge(0,.018,3.848,0x474947,matte)
   cabinet(-1.317,1.072,-.068,0x5a3c2f,4)
   block(1.421,.182,.549,.194,-.022,.267,ink,paint,.036)
   for(let i of sides){
    disc(1.421+i*.136,.093,.084,-.013,.038,iron)
    disc(1.421+i*.136,.093,.071,-.007,.038,0x222429,matte)
    disc(1.421+i*.136,.093,.037,.005,.038,0x524d4b,matte)
   }
   documents(-1.216,.052,2)
   grille(.998,-.294,.731,5,0x443c3c)
   break
  case 26: // Módulos del cortafuegos montados en bastidor.
   housing(0x303e4c,.009,metal)
   for(let s of sides){
    rack(1.261*s,s===1?.118:.205,iron)
    mullion(.821*s,.051,.096,0xbd6541)
    for(let i=0;i<3;i++)socket((.21+.199*i)*s,-.431,.093,i===0?red:ink)
   }
   block(0,.043,1.583,.074,.012,.32,0x587686,metal,.021)
   break
  case 27: // Distribuidor local de doce circuitos ópticos.
   housing(0xb9bab6,-.054)
   for(let s of sides){
    slab([[s*.941,-.356],[s*.941,-.041],[s*1.262,.114],[s*1.88,.114],[s*1.88,-.356]],.006,.309,ivory,paint,.02)
    socket(s*1.421,-.118,.185,marine)
    for(let i=0;i<6;i++){
     const x=s*(.109+i*.281)
     block(x,-.335,.248,.301,.007,.119,ink,matte,.032)
     block(x,-.374,.181,.23,.014,.061,i%3===1?marine:iron,metal,.031)
     bolt(x,-.419,.027)
    }
   }
   block(0,-.021,1.923,.041,.012,.32,0x415265,matte,.011)
   break
  case 28: // Memoria de respaldo. Casetes blindados de esquinas truncadas.
   housing(0x546375,-.02,metal,-.033)
   for(let i=-1;i<=1;i++){
    const x=i*1.238,h=[.048,.023,.053][i+1]
    block(x,h,1.219,.964,0,.351,i?0x425964:0x718697,metal,.099,.024)
    block(x,h-.323,.976,.298,.009,.197,ink,matte,.071)
    pull(x,h-.403,.601,copper)
    if(i){
     for(let s of sides)latch(x+s*.329,h-.033,marine)
     staple(x,i>0?.179:.12,.408,.196,copper)
    }
   }
   break
  case 29: // Blindaje del núcleo. Aletas de disipación y colector de cobre.
   housing(0x364250,-.026,metal)
   slab([[-1.908,-.059],[-1.908,.102],[-1.338,.244],[-.948,.028],[-.61,.028],[-.412,-.014],
     [.524,-.014],[.734,.034],[1.908,.034],[1.908,-.059]],.005,.322,iron,metal,.009)
   turbine(-1.332,-.214,.365)
   for(let i=0;i<7;i++){
    const x=.709+i*.163
    slab([[x,-.65],[x+.057,-.65],[x+.2,-.078],[x+.146,-.078]],.021,.174,i%3?iron:copper,metal,.01)
   }
   for(let j=0;j<3;j++)conduit(-.109,-.389-j*.114,1.339,.046,copper)
   break
  case 30: // Azotea. Pretil de la helisuperficie y anclaje de seguridad.
   housing(0x999690,-.01,matte)
   for(let s of sides){
    stone(s*1.321,.042,1.193,.107,0x9ba59f)
    for(let j=0;j<2;j++)disc(s*(.796+j*.686),-.178,.045,.004,.01,0x5c5d59,matte)
   }
   block(0,.003,1.458,.069,.01,.365,0xc4c6b9,matte)
   block(-1.302,.158,.673,.963,.012,.356,0x777e7c,matte,.042)
   staple(-1.272,.249,.342,.191,amber,.038)
   latch(-1.283,.073,amber)
   block(0,-.354,3.826,.2,.006,.018,0xcab381,matte)
   break
  case 31: // Pasarela. Guardapiés corrugado y baranda baja tubular.
   housing(0x778691,-.041,metal)
   for(let s of sides){
    for(let i=0;i<8;i++)block(s*(.651+i*.169),-.064,.087,.763,.012,.129,iron,metal,.022)
    mullion(1.572*s,s>0?.116:.078,.126,0x455c65)
   }
   conduit(0,-.034,3.729,.057,amber)
   for(let i=-4;i<=4;i++)block(i*.218,-.313,.113,.718,.01,.052,iron,metal,.012)
   break
  case 32: // Antena. Caja de climatización con conductos aislados.
   housing(0x7f9093,-.027)
   block(0,.013,3.829,.071,.009,.339,aluminium,metal,.01)
   turbine(-1.111,-.349,.277)
   block(1.373,.155,.853,1.11,.004,.297,0x56676b,metal,.053)
   grille(1.373,.093,.723,12,aluminium)
   for(let i=0;i<3;i++){
    const x=1.109+i*.16,y=.183+i*.037
    pipe([[x,.131,-.153],[x,y,-.153],[x+.253,y,-.153],[x+.253,.133,-.153]],.032,i?ink:copper,i?matte:metal)
   }
   for(let j=0;j<2;j++)conduit(.131,-.411-j*.148,1.579,.059,j?copper:iron)
   break
  default:throw new RangeError('Sector sin cobertura '+slot)
 }
 return finish()
}
