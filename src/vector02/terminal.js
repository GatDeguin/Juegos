import * as T from 'three'

// Gráfica física sobre paramentos y vitrinas. Una sola textura y un lote
// por sector. Las caras comparten la niebla, la oclusión y el reflejo del piso.
export function lettering(root,quality,bake){
 const faces=[],tiles=new Map()
 function ink(x,y,z,w,h,yaw,art){
  if(bake)return
  const id=JSON.stringify(art)
  if(!tiles.has(id))tiles.set(id,tiles.size)
  faces.push({x,y,z,w,h,yaw,i:tiles.get(id)})
 }
 function finish(){
  if(!faces.length)return
  const cols=2,rows=Math.ceil(tiles.size/cols)
  const sheet=document.createElement('canvas'),res=quality===2?512:320
  sheet.width=cols*res;sheet.height=rows*res/2
  const c=sheet.getContext('2d')
  c.scale(res/512,res/512)
  for(const [art,i] of tiles){
   c.save();c.translate(i%cols*512,Math.floor(i/cols)*256)
   c.beginPath();c.rect(0,0,512,256);c.clip()
   print(c,JSON.parse(art))
   c.restore()
  }
  const pos=[],uv=[],idx=[]
  for(const {x,y,z,w,h,yaw,i} of faces){
   const b=pos.length/3,dx=.5*w*Math.cos(yaw),dz=-.5*w*Math.sin(yaw)
   for(const v of [-1,1])for(const u of [-1,1]){
    pos.push(x+u*dx,y+v*.5*h,z+u*dz)
    uv.push((i%cols+.5+u*.492)/cols,1-(Math.floor(i/cols)+.5-v*.486)/rows)
   }
   idx.push(b,b+1,b+2,b+1,b+3,b+2)
  }
  const map=new T.CanvasTexture(sheet);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
  const mat=new T.MeshBasicMaterial({map})
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Línea 07 · gráfica ambiental'
  root.add(mesh)
  return mat
 }
 return {ink,finish}
}

function print(c,{kind,title,code,color,seed=0}){
 const cream='#efece0',cyan='#85dbd5',amber='#ffba56',night='#09141c'
 function box(x,y,w,h,hue){c.fillStyle=hue;c.fillRect(x,y,w,h)}
 function words(text,x,y,size,width,hue,face='Arial'){
  c.font='bold '+size+'px '+face;c.fillStyle=hue;c.fillText(text,x,y,width)
 }
 const g=c.createLinearGradient(0,0,40,256)
 g.addColorStop(0,'#203447');g.addColorStop(1,night)
 box(0,0,512,256,g)
 if(kind==='train'){
  box(12,10,488,53,'#274255')
  words('PUERTO NÁCAR',24,49,35,316,cream)
  words('23:48',377,48,32,115,cyan,'monospace')
  words('07',20,155,92,119,amber)
  words(title,151,117,45,343,cream)
  words(code,155,157,28,330,amber,'monospace')
  box(22,184,466,2,'#52656a')
  for(let j=0;j<12;j++){
   const x=29+j*41
   if(j<11)box(x,215,42,5,j<7?cyan:'#526471')
   c.fillStyle=j===7?amber:j<7?cyan:'#6f8085'
   c.beginPath();c.arc(x,217,j===7?13:6,0,Math.PI*2);c.fill()
  }
 }else if(kind==='shop'){
  c.scale(1,2)
  box(0,0,512,7,color);box(0,121,512,7,color)
  box(19,19,86,90,color)
  words(code,27,87,64,69,night)
  words(title,124,88,67,366,cream)
 }else if(kind==='freight'){
  box(0,0,512,256,seed%2?'#564435':'#213648')
  box(12,15,88,140,'#d7ab64')
  for(let i=0;i<3;i++)box(40,39+30*i,60,13,night)
  words(title,119,80,58,376,'#d0cac0')
  words('NCU '+code,120,143,52,365,'#c4c6be','monospace')
  box(12,170,470,3,'#b6a88b')
  words('PUERTO NÁCAR',16,225,39,299,'#b6b6a5')
  for(let j=0;j<38;j++)box(339+j*4,195,1+(j*7+seed)%3,36,'#c4c5c4')
  for(let i=0;i<126;i++)box(i*231%512,i*67%238,1+i%4,4+i%28,'#0d16232e')
 }else if(kind==='bay'){
  box(0,0,512,256,color)
  words(code,14,221,227,262,'#dbded8')
  box(294,33,5,190,'#c2c9c7')
  words(title,320,116,44,176,cream)
  words('NÁCAR',320,165,41,164,'#9eaeb8')
  for(let i=0;i<4;i++)box(323+i*44,201,33,13,i===seed%4?amber:'#7e949f')
 }else if(kind==='network'){
  box(14,14,484,53,color)
  words(title,25,53,34,320,night)
  words(code,389,51,32,93,night,'monospace')
  for(let i=0;i<10;i++){
   box(22,88+14*i,35+(i*29+seed*31)%90,6,'#728e98')
   for(let j=0;j<8;j++)box(185+37*j,88+14*i,28,7,(i*13+seed+j*3)%11<3?color:'#2d454c')
  }
 }
 for(let j=1;j<256;j+=4)box(0,j,512,1,'#0b18252c')
}

// Un display comparte el pivote del plano de montaje con su caja de
// Blender. La lámina queda 6 mm por delante del vidrio oscuro.
export function serviceBoard(env,x,y,z,yaw,scale,art){
 const d=scale*.166
 env.mount.push(['board',x,y,z,scale,scale,scale,yaw])
 env.ink(x+d*Math.sin(yaw),y,z+d*Math.cos(yaw),2.398*scale,1.278*scale,yaw,art)
}

const steel=0x728795,iron=0x273540,seal=0x101821,paint=0x196066
const amber=0xffb971,glass=0x91c7cc,orange=0xc75d31,half=Math.PI/2

// La pared se retranquea en la boletería. El vestíbulo de atrás se ve
// entre los pilares. Los pasajeros pueden pasar por delante del banco.
export function concourse(env){
 const {k,sector:s,ink,emit,quality}=env,{box,lamp,pipe}=k
 const desk=[-12.8,-6.6,-13.5][s],z=[-8.62,-11.92,-8.62][s]
 const yaw=-.746,x=6.08,y=s===1?3.07:2.605
 const tilt=[0,yaw,0]
 const finish=s===1?0x386181:s===2?0x8a4933:paint
 const warm=0xffb075
 box(8.45,2.33,-8.9,.22,4.66,21.4,iron)
 box(6.82,.085,-8.89,3.39,.17,21.39,steel)
 for(let i=0;i<9;i++){
  const p=.54-i*2.36,near=Math.abs(p-desk)<2.1,lit=(i+2*s)%4
  box(7.45,4.31,p,2.11,.31,2.36,iron)
  box(8.29,2.35,p,.13,2.66,2.31,seal)
  if(lit)lamp(8.22,2.61,p,.038,1.92,2.11,near?warm:glass,near?.63:.17+.085*lit)
  for(const a of [-1,1]){
   box(7.9,2.53,p+a*.703,.47,.075,.048,steel)
   box(7.384,2.43,p+a*.592,.084,2.27,.048,iron)
  }
  box(7.369,2.776,p,.093,.057,2.36,iron)
  box(7.376,3.651,p,.15,.13,2.36,iron)
  box(7.364,.759,p,.164,1.218,2.362,finish)
  box(7.361,1.375,p,.244,.087,2.36,steel)
  box(7.23,2.158,p-1.18,.337,4.26,.193,steel)
  box(7.06,2.16,p-1.18,.067,4.21,.085,iron)
  if(quality&&lit===2)for(let h=0;h<9;h++)box(7.31,3.52-h*.105,p,.086,.07,2.211,steel,[0,0,.38])
 }
 for(let j=0;j<3;j++){
  const p=desk+(j-1)*1.237
  box(6.225,.649,p,1.063,1.04,1.191,j===1?steel:finish)
  box(6.216,1.194,p,1.22,.08,1.228,0xb7a989)
  box(6.65,1.913,p,.089,1.43,.964,seal)
  if(j!==s)lamp(6.59,1.91,p,.049,1.27,.859,0xffce91,.45)
  else for(let h=0;h<15;h++)box(6.578,1.282+h*.091,p,.071,.076,.955,steel)
  box(6.139,1.984,p+.613,.094,1.626,.07,iron)
  box(6.2,1.461,p,.097,.428,.632,iron,[0,0,-.128])
  lamp(6.136,1.499,p,.014,.292,.55,glass,.39,[0,0,-.128])
  box(5.66,.687,p,.073,.41,.91,iron)
  for(const a of [-1,1])box(5.59,.663+a*.163,p,.094,.025,.84,steel)
 }
 box(6.63,2.905,desk,2.4,.557,4.01,iron)
 box(5.409,2.886,desk,.102,.484,3.92,finish)
 lamp(5.646,2.612,desk,.067,.027,3.65,amber,2.23)
 emit(5.658,2.601,desk,.142,2.36,amber,.129)
 if(s!==1)ink(5.346,2.874,desk,2.01,.446,-half,{kind:'shop',title:['BOLETERÍA','GUARDA','CONTROL'][s],code:'0'+(s+1),color:'#ffa954'})
 // Soporte sobre la pared en dos alturas. El extremo interior está por
 // fuera de la fila de evacuación y por encima de la estación SOS.
 for(const a of [-1,1]){
  const p=z-a*.68*Math.sin(yaw)-.067*Math.cos(yaw),u=x+a*.68*Math.cos(yaw)-.067*Math.sin(yaw)
  box(u,2.038,p,.139,3.76,.139,iron,tilt)
  box(u,.234,p,.29,.135,.318,steel,tilt)
  box((7.31+u)/2,3.789,p,7.31-u,.152,.156,steel)
  pipe([u,3.304,p],[7.31,3.794,p],.043,iron)
 }
 serviceBoard(env,x,y,z,yaw,s===1?1:.855,{kind:'train',title:'CENTRAL',code:['DEMORADO','DEMORADO','ÚLTIMO TREN'][s]})
 // Banco de listones, asientos perforados y apoyabrazos tubulares.
 const bench=s===1?-15.30:-5.22
 for(let i=0;i<5;i++){
  box(5.446+i*.102,.568,bench,.094,.063,2.73,i%2?0x996049:0x91553a)
  if(i<4)box(5.847+i*.016,.745+.109*i,bench,.052,.094,2.73,0xaa7049,[0,0,-.16])
 }
 for(const a of [-1,1]){
  const p=bench+a*1.099
  box(5.666,.362,p,.118,.382,.128,iron)
  box(5.65,.514,p,.57,.065,.122,iron)
  pipe([5.415,.58,p],[5.415,.791,p],.027,steel)
  pipe([5.415,.791,p],[5.879,.791,p],.027,steel)
  pipe([5.855,.491,p],[5.966,1.123,p],.045,steel)
 }
 // Costilla de azulejos y marquesina que se escalonan al otro lado de
 // las hojas. Se conserva el puente superior para los evacuados.
 const b=1.59-1.53*s,side=s===2?1:-1
 const tx=b+side*3.128
 box(tx,2.181,-19.572,1.365,4.362,.401,finish)
 box(b,3.945,-19.564,5.031,.823,.337,iron)
 for(const a of [-1,1]){
  box(tx+a*.671,2.19,-19.342,.056,4.38,.091,steel)
  box(b+2.455*a,1.94,-19.22,.131,3.88,.297,iron)
  box(b+2.453*a,3.694,-19.019,.129,.332,.201,steel)
  lamp(b+2.451*a,3.622,-18.884,.082,.142,.092,amber,1.91)
 }
 box(tx,2.21,-19.335,1.276,2.306,.121,seal)
 for(let h=0;h<8;h++)box(tx,.301+.076*h,-19.308,1.201,.02,.163,steel)
 ink(tx,2.513,-19.265,1.237,.715,0,{kind:'bay',title:'ZONA',code:['A','B','C'][s],color:'#20545f'})
 for(let h=0;h<4;h++)lamp(tx,1.43+.09*h,-19.26,.812,.026,.037,h===s?amber:glass,h===s?1.19:.24)
 const arm=b+side*4.632
 box(arm,3.16,-19.121,1.588,.18,1.42,iron)
 lamp(arm,3.041,-18.603,1.287,.056,.2,glass,1.61)
 for(const a of [-1,1])pipe([arm+a*.705,2.289,-19.491],[arm+a*.705,3.052,-18.63],.056,steel)
 // Dos canales de servicio, con luz de respaldo en el otro extremo.
 const sx=b-side*2.947
 box(sx,1.892,-19.627,.564,3.784,.53,seal)
 for(let i=0;i<3;i++){
  const u=sx+.18*(i-1)
  pipe([u,.03,-19.31],[u,3.574,-19.31],.076,i===1?orange:steel)
  for(let a=0;a<4;a++)box(u,.486+a*.833,-19.31,.174,.064,.176,iron)
 }
}
