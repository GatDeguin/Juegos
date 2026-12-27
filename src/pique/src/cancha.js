import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {rng} from './util.js'
import {ARO,ALTO} from './pelota.js'
const {PI,sin,cos}=Math,up=new T.Vector3(0,1,0)
const negro=0x191925,cromo=0x898784,marfil=0xf6dfb4,cobre=0xb57741
const aspa=0x414345,red=0xed4a1f
const V=(...a)=>new T.Vector3(...a)
const mover=(g,x,y,z)=>g.translate(x,y,z)

export function estadio(sede){
 const {esc,k}=sede,sem=rng(237),t={value:0},ruido={value:0}
 const mats=[
  new T.MeshStandardMaterial({roughness:.72,vertexColors:true}),
  new T.MeshStandardMaterial({roughness:.366,metalness:.66,vertexColors:true}),
  new T.MeshBasicMaterial({vertexColors:true}),
  new T.MeshStandardMaterial({roughness:.50,metalness:.12,vertexColors:true}),
 ]
 // Cuatro lotes por recinto. Las piezas de metal se mantienen separadas
 // de la lona y de las luces, que no proyectan sombras.
 const grupos=mats.map(()=>[])
 function add(g,c,l=0){
  const p=g.attributes.position,a=new Float32Array(p.count*3),color=new T.Color(c)
  for(let i=0;i<p.count;i++)color.toArray(a,3*i)
  g.setAttribute('color',new T.BufferAttribute(a,3))
  grupos[l].push(g)
 }
 function caja(x,y,z,w,d,h,col,m=0){add(mover(new T.BoxGeometry(w,d,h),x,y,z),col,m)}
 function barra(a,b,r,col,m=1,rb=r,n=9){
  const s=V(...a),d=V(...b).sub(s),mitad=s.clone().addScaledVector(d,.5)
  const g=new T.CylinderGeometry(rb,r,d.length(),n)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()))
  add(g.translate(...mitad.toArray()),col,m)
 }
 function arco(x,y,z,r,h,color,normal=[0,0,1],m=1){
  const g=new T.TorusGeometry(r,h,6,24)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),V(...normal)))
  add(g.translate(x,y,z),color,m)
 }
 function placa(x,y,z,w,h,render,dir=-1,opaca=false){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=Math.round(1024*h/w)
  const ctx=cv.getContext('2d')
  ctx.textAlign='center';ctx.textBaseline='middle'
  render(ctx,cv.width,cv.height)
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
  const g=new T.PlaneGeometry(w,h).rotateX(PI/2).rotateZ(dir*PI/2).translate(x,y,z)
  const e=new T.Mesh(g,new T.MeshStandardMaterial({map:tex,roughness:.83,transparent:!opaca,depthWrite:opaca}))
  e.receiveShadow=true;esc.add(e)
 }
 function broche(x,y,z,r=.019,dir=1){
  barra([x,y,z],[x-dir*.006,y,z],r,negro,3,r,16)
  barra([x-dir*.006,y,z],[x-dir*.019,y,z],r*.68,cromo,1,r*.68,6)
 }
 for(const dir of (k==='terraza'?[1]:[1,-1])){
  const org=dir===1?0:-24.85
  const xx=a=>org+a*dir
  for(let i=0;i<12;i++){
   const a=i*PI/6,r=ARO-.001,x=xx(r*cos(a)),y=r*sin(a)
   arco(x,y,ALTO-.009,.011,.0037,red,[cos(a)*dir,sin(a),0],3)
   arco(x,y,ALTO-.018,.009,.0038,marfil,[-sin(a)*dir,cos(a),0],0)
  }
  for(const s of [-1,1]){
   // Marcos, placa de apoyo y resorte del aro basculante.
   for(const z of [2.988,3.104])broche(xx(.309),s*.061,z,.012,dir)
   for(const h of [2.984,3.887])broche(xx(.383),s*.805,h,.017,dir)
   caja(xx(.326),s*.067,3.044,.121,.015,.096,red,3)
   barra([xx(.26),s*.058,3.007],[xx(.15),s*.179,3.043],.009,red,3)
   barra([xx(.263),s*.054,2.988],[xx(.263),s*.094,2.988],.015,cromo)
   for(let j=0;j<8;j++)arco(xx(.353),s*.031,2.942+.01*j,.021,.0036,aspa)
  }
  if(k!=='estadio'){
   const h=k==='club'?3.435:3.425
   for(const z of [h-.526,h+.525])caja(xx(.409),0,z,.048,1.827,.019,cromo,1)
   for(const y of [-.908,.908])caja(xx(.409),y,h,.048,.021,1.056,cromo,1)
   placa(xx(.380),-.666,h+.38,.269,.113,(x,w,h)=>{
    x.fillStyle=k==='club'?'#862031':'#183c43';x.fillRect(0,0,w,h)
    x.fillStyle='#ffe4bf';x.font='900 292px BS'
    x.fillText(k==='club'?'L P  ·  34':'PIQUE',w/2,h/2)
   },-dir,true)
  }else{
   caja(xx(.705),0,4.08,.1,.12,.47,aspa,1)
   caja(xx(.55),0,4.885,.59,1.02,.057,negro)
   for(const y of [-.384,.384])barra([xx(.665),y,4.35],[xx(.667),y*.4,3.813],.02,cromo)
   for(let i=0;i<5;i++)caja(xx(.548),-.281+i*.141,4.188,.043,.116,.025,red,2)
  }
 }
 if(k==='club'){
  const emblema=(x,w,h)=>{
   x.translate(w*.5,h*.5)
   x.strokeStyle=x.fillStyle='#74182b'
   x.lineWidth=11;x.beginPath();x.moveTo(-127,-141);x.lineTo(127,-141)
   x.quadraticCurveTo(155,89,0,159);x.quadraticCurveTo(-155,89,-127,-141);x.closePath();x.stroke()
   x.font='900 161px BS';x.fillText('LP',0,-33)
   x.font='700 42px BS';x.fillText('1 9 3 4',0,70)
   for(const s of [-1,1]){
    x.save();x.scale(s,1)
    for(let j=0;j<10;j++){
     const a=(j-.5)*.147+.163
     x.beginPath();x.ellipse(233*cos(a*.93-.44),-133+26*j,34,12,a-.69,0,2*PI);x.fill()
    }
    x.fillRect(307,-12,146,9);x.fillRect(330,5,123,4)
    x.restore()
   }
   x.globalCompositeOperation='destination-out'
   for(let i=0;i<2900;i++)x.fillRect(sem()*1024-512,sem()*470-235,sem()*4+1,sem()*3+1)
  }
  placa(3.422,0,1,3.01,1.59,emblema)
  for(const s of [-1,1]){
   const z=s*.78+1
   barra([3.417,-1.476,z],[3.417,1.476,z],.012,cobre,0)
   barra([3.423,s*1.495,.218],[3.423,s*1.495,1.782],.019,cobre,0)
   for(let j=0;j<6;j++)broche(3.425,s*1.523,.273+j*.286,.019)
   // Friso de protección de la pared y zócalo de madera.
   caja(3.566,s*6,.105,.07,8.8,.213,0x512328)
   caja(3.553,s*6,1.986,.095,8.8,.043,0xc79464)
   for(let j=0;j<7;j++)caja(3.58,s*(1.64+j*1.21),1,.031,.024,1.944,0x501523)
   for(let j=0;j<9;j++)caja(2.36-j*3.3,10.134,4.889,.057,.073,2.47,aspa)
  }
  // Espaldera del gimnasio, banco, botellas y cajón de entrenamiento.
  for(const y of [5.58,7.07]){
   caja(3.323,y,1.51,.119,.091,3.008,0x985834)
   for(const z of [.242,1.503,2.837])caja(3.454,y,z,.26,.064,.06,cromo,1)
  }
  for(let i=0;i<12;i++){
   const z=.235+i*.237
   barra([3.301,5.60,z],[3.301,7.065,z],.028,0xd3a062,0,.028,14)
  }
  for(const [y,len] of [[-5.53,3.55],[6.12,3.13]]){
   const x=2.797
   for(const a of [-1,0,1])caja(x+a*.129,y,.451,.117,len,.052,0xb17343)
   for(const s of [-1,1]){
    const yy=y+s*len*.393
    barra([x-.191,yy,.04],[x+.191,yy,.04],.031,negro)
    barra([x,yy,.055],[x,yy,.419],.033,aspa)
    caja(x,yy,.402,.38,.067,.048,aspa)
   }
   for(let j=0;j<3;j++){
    const yy=y+.2+.138*j
    barra([x,yy,.479],[x,yy,.707],.039,j===1?0x922631:marfil,3,.036,14)
    barra([x,yy,.705],[x,yy,.749],.036,cromo,1,.021)
    barra([x,yy,.746],[x,yy,.765],.022,negro)
   }
   caja(x,y-.28,.557,.41,.48,.15,0x202136)
   for(const q of [-1,1])barra([x-.21,y-.28+q*.135,.484],[x-.21,y-.28+q*.135,.63],.017,marfil,0)
  }
  for(const s of [-1,1]){
   const y=-6.6+s*1.52
   barra([3.485,y,4.61],[3.491,y,6.855],.009,negro)
   caja(3.34,y,3.95,.149,.074,1.596,cobre,1)
   for(let j=0;j<5;j++)broche(3.249,y,3.247+j*.348,.017)
  }
  const r=sem
  // Motas en contraluz junto a los ventanales de la tribuna.
  const P=[],B=[]
  for(let i=0;i<860;i++){
   const x=1.55-(i%6)*3.3+r()*1.5,y=r()*9.5
   P.push(x,y,Math.max(.09,.58*(y-.7)+r()*1.77))
   B.push(r())
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(P,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(B,1))
  const motas=new T.Points(geo,new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t},
   vertexShader:`
    uniform float t;attribute float seed;varying float a;
    void main(){
     vec3 p=position+.12*vec3(sin(seed*31.+t*.73),cos(seed*9.+t*.66),sin(seed*37.+t*.39));
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_PointSize=clamp(8./max(.1,-eye.z),1.,2.6);
     a=(.08+.23*seed)*smoothstep(.5,3.,-eye.z)*(.75+.25*sin(27.*seed+2.*t));
     gl_Position=projectionMatrix*eye;
    }`,
   fragmentShader:`varying float a; void main(){
    gl_FragColor=vec4(1.,.79,.47,a*(1.-smoothstep(.02,.49,length(gl_PointCoord-.5))));
   }`
  }))
  esc.add(motas);sede.sinReflejo.push(motas)
 }
 if(k==='terraza')azotea({sede,esc,caja,barra,arco,placa,t,sem})
 if(k==='estadio')coloso({esc,caja,barra,arco,placa,ruido})
 grupos.forEach((lista,i)=>{
  if(!lista.length)return
  const pieza=new T.Mesh(mergeGeometries(lista,false),mats[i])
  pieza.receiveShadow=i!==2
  pieza.castShadow=i===3
  pieza.name='Sede · '+k+' · '+i
  pieza.matrixAutoUpdate=false;esc.add(pieza)
  for(const g of lista)g.dispose()
 })
 return dt=>{t.value+=dt;ruido.value=sede.exc}
}

function azotea({esc,caja,barra,arco,placa,t,sem}){
 // Tanques, estructuras y antenas sobre los techos de los bloques cercanos.
 for(const [x,y,z] of [[8.2,-7.3,2.1],[10.3,8.5,3],[-19.5,9,4],[-20,-14,7],[-11,23,7],[-3,-23,2]]){
  const h=.8+sem()*.51,w=.88+sem()*.19
  for(const a of [-.58,.58])for(const b of [-.58,.58]){
   barra([x+a,y+b,z],[x+a,y+b,z+h],.046,aspa)
   barra([x+a,y+b,z],[x-a,y+b,z+h],.022,cromo)
  }
  caja(x,y,z+h,2.15,2.15,.19,0x655859)
  barra([x,y,z+h+.04],[x,y,z+h+1.716],w,0x59656c,0,w,28)
  for(let i=0;i<4;i++)arco(x,y,z+h+.207+i*.465,w,.038,aspa)
  barra([x,y,z+h+1.713],[x,y,z+h+1.963],w+.052,0x343942,1,.422,28)
  caja(x,y,z+h+1.981,.72,.72,.07,aspa)
  const u=x+1.69
  barra([u,y,z],[u,y,z+4.183],.024,negro)
  for(let j=0;j<2;j++){
   const e=z+3.691-j*.498
   barra([u-.85,y,e],[u+.85,y,e],.016,cromo)
   for(let i=0;i<5;i++){
    const q=.143+i*.06
    barra([u-.7+i*.35,y-q,e],[u-.7+i*.35,y+q,e],.014,cromo)
   }
  }
 }
 const P=[],I=[],C=[],F=[],L=[],pal=[0xc9442d,0xdb9845,0xe8ddc2,0x229192,0x283b65]
 for(const s of [-1,1]){
  for(let i=0;i<8;i++){
   const x=2.982-2.228*i,y=s*8.905
   caja(x,y,2.57,.057,.067,3.352,aspa,1)
   caja(x,y,4.287,.108,.108,.088,cromo,1)
   for(const z of [1.113,2.272,3.986])arco(x,y,z,.05,.009,cobre)
  }
  barra([-13.47,s*8.924,4.202],[3.37,s*8.924,4.202],.038,aspa)
  for(const y of [1.4,3.7,6,8.3])caja(3.362,s*y,2.55,.058,.069,3.308,aspa,1)
  caja(3.318,s*4.45,.919,.19,8.9,.066,0x16404b,1)
  // La guirnalda cae entre postes. Sólo las puntas libres toman viento.
  const at=i=>[3.185,s*(1.41+7.5*i),4.066-2.8*i*(1-i)]
  for(let i=0;i<21;i++){
   const u=i/21,a=at(u),b=at((i+1)/21),n=P.length/3
   barra(a,b,.0064,aspa)
   const col=new T.Color(pal[(i+(s>0?0:3))%pal.length])
   for(let j=0;j<=4;j++){
    const v=j/4,p=at((i+.5)/21)
    for(const side of [-1,1]){
     const d=(1-v)*side*s
     P.push(p[0],p[1]+d*.138,p[2]+d*s*(b[2]-a[2])*.45-v*.343)
     C.push(...col.toArray());F.push(v);L.push(i+s*27)
    }
    const q=n+j*2
    if(j)I.push(q-2,q-1,q,q,q-1,q+1)
   }
  }
  for(let i=0;i<3;i++){
   const y=s*(6.91+i*.628)
   barra([3.164,y,0],[3.164,y,.453],.165,0x995339,0,.241,16)
   arco(3.164,y,.448,.236,.026,0xc3734b,[0,0,1],0)
   for(let j=0;j<24;j++){
    const a=j*2.4,r=.128+sem()*.19,h=.594+sem()*.364
    barra([3.164,y,.44],[3.164+r*cos(a),y+r*sin(a),h],.041,j%3===0?0x728045:0x345439,0,.003,5)
   }
  }
  caja(3.071,s*5.651,.223,.412,.593,.441,s<0?0x16404b:0xbd5345)
  caja(3.071,s*5.651,.456,.43,.61,.057,0xd5cbaa)
  for(let i=0;i<3;i++){
   const y=s*(5.532+i*.125)
   barra([3.071,y,.495],[3.071,y,.714],.037,marfil,0,.03)
   barra([3.071,y,.705],[3.071,y,.747],.018,negro)
  }
 }
 const geo=new T.BufferGeometry()
 for(const [n,d,c] of [['position',P,3],['color',C,3],['libre',F,1],['fase',L,1]])geo.setAttribute(n,new T.Float32BufferAttribute(d,c))
 geo.setIndex(I);geo.computeVertexNormals()
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83,emissive:0x3e1c09})
 m.onBeforeCompile=s=>{
  s.uniforms.tick=t
  s.vertexShader='uniform float tick;attribute float libre,fase;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float v=libre*libre;
   transformed.x+=v*(.043+.096*sin(tick*4.75+fase*.774-libre*3.3)+.029*sin(tick*10.42+fase));
   transformed.z+=v*(.064+.061*cos(tick*5.33+fase+libre));`)
 }
 esc.add(new T.Mesh(geo,m))
 placa(3.393,-.86,.439,1.349,.594,(x,w,h)=>{
  x.font='900 264px BS';x.fillStyle='#e8aa53';x.fillText('ALTURA',w/2,h*.435)
  x.font='900 91px BS';x.fillStyle='#fff0d5';x.fillText('T E R R A Z A',w/2,h*.86)
 })
 const cielo=new T.DirectionalLight(0xc7dfff,.96)
 cielo.position.set(-5.7,-2.65,4.72);esc.add(cielo)
}

function coloso({esc,caja,barra,arco,placa,ruido}){
 const teal=0x0c3039,luz=0x92e4ff
 for(const s of [-1,1]){
  const dir=x=>s===1?x:-24.85-x
  const x=dir(3.043)
  for(let i=0;i<2;i++){
   caja(x,0,.568+i*1.023,.026,1.19,.974,teal,3)
   caja(dir(3.023),0,.974+i*1.023,.012,1.195,.018,0x2a7d8f)
  }
  for(const a of [-1,1]){
   caja(dir(3.026),a*.564,1.16,.036,.027,1.96,0x306673)
   arco(dir(3.318),a*.566,.148,.119,.027,negro,[0,1,0])
   barra([dir(2.982),a*.51,2.21],[dir(1.3),a*.189,3.378],.039,cromo)
  }
  placa(dir(3.018),0,1.37,.938,.39,(x,w,h)=>{
   x.fillStyle='#ecdfc6';x.font='900 346px BS';x.fillText('PIQUE',w*.5,h*.5)
  },-s)
  // Pasarelas y cerchas por encima de las dos tribunas.
  for(let j=0;j<20;j++){
   const a=-28.5+j*1.63,y=s*10.01,h=11.8
   for(const z of [h,h+.88])barra([a,y,z],[a+1.63,y,z],.044,cromo)
   barra([a,y,h],[a+.77,y,h+.88],.033,cromo)
   barra([a+.77,y,h+.88],[a+1.63,y,h],.033,cromo)
   if(j%2)for(const dx of [.07,.32,.57]){
    caja(a+dx,y,h-.15,.232,.256,.243,aspa,1)
    caja(a+dx,y-s*.132,h-.17,.176,.015,.169,luz,2)
   }
  }
  // Bancos de cámara TV con teleobjetivo y piloto de transmisión.
  for(const y of [-7.53,-3.69,4.51,7.68]){
   const a=dir(4.672),z=1.391
   for(let j=0;j<3;j++){
    const q=PI*2*j/3
    barra([a+.409*cos(q),y+.409*sin(q),.06],[a,y,z],.021,aspa)
    barra([a+.18*cos(q),y+.18*sin(q),.78],[a,y,.601],.014,cromo)
   }
   caja(a,y,z,.33,.297,.072,cromo,1)
   caja(a,y,z+.212,.56,.391,.361,0x323340,1)
   caja(a,y,z+.478,.294,.225,.153,negro)
   caja(a-s*.155,y,z+.51,.031,.086,.055,0xee3136,2)
   barra([a-s*.252,y,z+.205],[a-s*.806,y,z+.205],.134,marfil,0,.149,20)
   for(let j=0;j<3;j++)arco(a-s*(.34+.09*j),y,z+.205,.136,.024,negro,[1,0,0],0)
   barra([a-s*.67,y,z+.205],[a-s*.889,y,z+.205],.145,negro,1,.184,18)
   barra([a-s*.882,y,z+.205],[a-s*.891,y,z+.205],.149,0x27485d,1,.152,18)
   arco(a-s*.893,y,z+.205,.161,.013,aspa,[1,0,0])
   const pts=[[a+s*.271,y,z+.212],[a+s*.54,y+.108,z],[a+s*.52,y+.2,.087],[a+s*.744,y+.177,.025]]
   for(let j=0;j<3;j++)barra(pts[j],pts[j+1],.011,negro)
  }
  for(let j=0;j<17;j++){
   const y=-18.1+j*2.256
   barra([dir(14.85),y,6.27],[dir(14.85),y,7.04],.026,cromo)
   barra([dir(14.85),y,7.04],[dir(14.85),y+2.253,7.04],.031,cromo)
  }
 }
 // Las cintas reflejan la intensidad de la hinchada en ambos fondos.
 const P=[],C=[]
 for(const [x,z] of [[15.116,5.39],[-39.886,5.39]]){
  for(let j=0;j<96;j++){
   const y=-21+j*.44
   P.push(x,y,z,x,y+.394,z,x,y+.394,z+.071,x,y,z,x,y+.394,z+.071,x,y,z+.071)
   for(let i=0;i<6;i++)C.push(j)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(P,3))
 g.setAttribute('barra',new T.Float32BufferAttribute(C,1))
 const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{ruido},
  vertexShader:'attribute float barra; varying float num; void main(){num=barra;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying float num;uniform float ruido;void main(){
   float len=abs(num-47.5)/48.;
   float fill=smoothstep(len-.02,len+.02,.06+ruido);
   gl_FragColor=vec4(mix(vec3(.019,.055,.078),mix(vec3(.05,.99,1.81),vec3(1.8,.35,.087),len),fill),1.);
  }`})
 esc.add(new T.Mesh(g,m))
}
