// Estructuras a escala del edificio, en los mismos lotes de chapa, pintura y
// emisores que la planta baja. Las luces indirectas se hornean con estos huecos.
const sides=[-1,1]
const iron=0x344452,steel=0x738695,dark=0x152533,seal=0x0c141b
const brass=0xaf7c39,blue=0xb8dffd,amber=0xffb960,warn=0xff5d34

// Segunda vía o camino de grúas, entre el acceso y los edificios lejanos.
// En la ruta alta se ven el bastidor de comunicaciones y los contravientos.
export function viaduct({k,mission:m,roof,sector:s,quality:q}){
 const {box,lamp,pipe}=k,train=m===1
 const z=-(train?23.21:roof?22.29:23.81)-.42*s,y=(train?8.86:roof?6.3:8.04)+s*.78
 const tone=roof?steel:train?iron:0xa1532c
 const center=(roof?1:-1)*(s-1)*3.34
 const span=13.32+s*.593
 for(const a of sides){
  const x=center+a*span
  const h=roof?y+9.36:train?y:y+5.48
  for(const b of sides){
   box(x+b*1.16,h*.5,z,.536,h,1.17,tone)
   box(x+b*1.16,.638,z,1.182,1.276,1.95,dark)
   lamp(x+b*1.16,h+.11,z,.224,.245,.223,warn,2.71)
  }
  for(let i=0;i<8;i++){
   const p=x+(i%2?1:-1)*1.16
   pipe([p,h*i/8,z],[2*x-p,h*(i+1)/8,z],.191,steel,0,true)
  }
  box(x,h-.108,z,3.26,.351,1.31,iron)
  if(roof){
   for(let i=0;i<3;i++){
    const height=h-i*2.14
    box(x,height,z,3.93,.21,3.26,steel)
    box(x+.639*a,height+.89,z+1.22,.663,1.71,.42,0x8f9ba1)
    if(q)pipe([x,height,z],[center+a*(span-4.63-i*3.02),y+.32,z],.071,iron)
   }
  }
 }
 for(const a of sides){
  box(0,y,z+a*1.39,61,.627,.391,tone)
  box(0,y+.291,z+a*1.39,61,.074,.623,steel)
 }
 box(0,y-.05,z,61,.43,2.77,iron)
 for(let j=-14;j<=14;j++){
  const x=j*2.07
  box(x,y+.751,z+1.514,.082,1.05,.092,steel)
  box(x,y-.36,z,.184,.298,3.154,dark)
  if((j+s)%3===0)lamp(x,y-.545,z+1.23,.794,.087,.22,roof?blue:amber,1.58)
 }
 for(const h of [.78,1.276])box(0,y+h,z+1.514,61,.068,.075,steel)
 if(train){
  rib(k,center,z+1.418,span,y+.306,3.684+s*.319,.714,q?16:8,steel)
  for(let i=-3;i<=3;i++){
   const length=(1-(i/4)**2)*(3.684+s*.319)
   box(center+i*span/4,y+.306+length*.5,z+1.418,.102,length,.119,steel)
  }
 }else if(!roof){
  // Una carga suspendida tras la zona de señales. El carro, sus cables
  // y el contenedor se desplazan juntos.
  const width=6.08
  k.motion(0,y,z,(o,t,dt,p,c,g)=>{
   o.position.x=center+(g?.reduced?6:Math.sin(t*.23+s*1.67)*8.1)
  },()=>{
   box(0,y-.587,z,width,.47,1.676,iron)
   for(const a of sides)box(a*2.325,y-1.547,z,.06,1.627,.062,steel)
   box(0,y-2.373,z,width,.215,1.899,brass)
   box(0,y-3.56,z,width-.135,2.171,1.81,s===2?0x773921:0x285465)
   if(q)for(let i=-7;i<=7;i++)box(i*.378,y-3.56,z+.921,.127,2.11,.061,iron)
  })
 }
}

// El cuerpo de guardia y los talleres son de una planta. En vez de una
// pared ciega sobre el cartel, los pisos superiores se retiran hasta el
// patio. Las dos alas mantienen orientación y alineación con las calles.
export function cityCourt({k,sector:s,mission:m,quality:q},x,hall,yard){
 const {box,lamp,pipe}=k,precinct=!hall&&!yard
 const z=yard?-26.08:hall?-23.69:-24.95
 const tone=precinct?0x536573:hall?0x634d3e:0x734332
 const edge=precinct?steel:brass
 box(x,5.294,-19.52,24.124,.156,6.97,iron)
 box(x,5.462,-16.113,23.933,.206,.272,edge)
 for(let j=-5;j<=5;j++){
  const p=x+j*1.975
  box(p,5.811,-16.17,.061,.87,.069,iron)
  if((j+s)%3===0)lamp(p,5.269,-15.961,.394,.071,.077,hall?amber:blue,.92)
 }
 for(const h of [5.817,6.214])box(x,h,-16.156,23.699,.069,.064,dark)
 // Un ala queda recortada por el patio, la opuesta sube varios pisos.
 for(const a of sides){
  const w=yard?5.91:hall?6.42:7.75
  const b=x+a*(w*.5+(a>0?2.56:1.61))
  const floors=(m===5?5:yard?2:3)+(a===(hall?-1:1)?2:0)
  const f=z+(a>0?0:1.63)
  box(b,floors*1.49,f-2.453,w,floors*2.98,4.86,tone)
  for(let j=1;j<floors;j++){
   const y=j*2.98+1.418
   box(b,y+1.217,f,w+.109,.135,.424,iron)
   for(let i=-1;i<=1;i++){
    const u=b+i*w*.304,r=(j*7+i*3+s*4+a*2+m)%6
    box(u,y,f,w*.232,2.26,.176,dark)
    lamp(u,y,f+.118,w*.218,1.908,.041,r===0?blue:r<3?amber:0x395369,r===1?.57:.274)
    box(u,y+.47,f+.154,w*.222,.064,.07,iron)
    if(q)box(u+.145,y,f+.163,.054,1.91,.063,iron)
   }
  }
 }
 const height=hall?9.683:yard?8.166:10.773
 const w=hall?13.97:11.632
 box(x,height,z+.082,w,.247,1.098,iron)
 if(hall)rib(k,x,z+.594,w*.5,height+.21,2.32,.449,12,brass)
 else{
  const n=12
  for(let j=0;j<n;j++){
   const base=x-w*.5+w*j/n
   pipe([base,height+(j%2)*1.25,z+.514],[base+w/n,height+(1-j%2)*1.25,z+.514],.124,steel,0,true)
  }
  box(x,height+1.25,z+.514,w,.154,.163,iron)
 }
 // Conductos y extractor sobre descansos. La modulación de la puerta
 // continúa a ambos lados sin invadir las hojas en su desplazamiento.
 for(const a of sides){
  const u=x+a*(yard?3.21:4.72),b=-17.148-(a>0?1.59:0)
  const h=yard?1.45:.94
  box(u,5.374+h*.5,b,2.088,h,1.61,iron)
  for(let i=0;i<6;i++)box(u,5.474+i*h*.147,b+.826,1.92,.043,.079,steel)
  const xf=u+a*1.341
  pipe([xf,5.37,b],[xf,7.271,b],.103,steel)
  pipe([xf,7.271,b],[xf+.491*a,7.271,b],.103,steel)
 }
}

// Cercha curva de dos cordones. Mantener los montantes sobre los nudos,
// incluyendo la clave. Las diagonales cambian de mano a mitad de luz.
function rib(k,x,z,half,base,rise,width,n,tone){
 const point=(i,offset=0)=>{
  const t=i*2/n-1
  return [x+t*half,base+(1-t*t)*rise+offset,z]
 }
 for(let i=0;i<n;i++){
  k.pipe(point(i),point(i+1),width*.19,tone,0,true)
  k.pipe(point(i,width),point(i+1,width),width*.23,iron,0,true)
  const up=i<n/2
  k.pipe(point(i,up?0:width),point(i+1,up?width:0),width*.075,steel,0,true)
 }
 for(let i=0;i<=n;i++)k.box(...point(i,width*.5),width*.102,width,width*.123,iron)
}

// Las columnas del andén soportan una linterna de hierro. La nave continúa
// detrás del pasillo de embarque. La cumbrera deja ver la ciudad entre listones.
export function trainShed({k,sector:s,quality:q},base){
 const {box,lamp,pipe}=k
 const rise=3.64+s*.72,rail=base+rise+.77
 for(let j=0;j<8;j++){
  const z=1.8-j*5.03
  rib(k,0,z,7.41,base+.17,rise,.61,q?12:8,s===2?brass:steel)
  for(const a of sides){
   if(j>=5)box(a*7.41,base*.5,z,.39,base+.41,.42,iron)
   const x=a*3.04
   pipe([x,base-.08,z],[x,base+.17+rise*.832,z],.072,steel,0,true)
   if(j&&j<5){
    box(a*3.77,base+.23,z+2.515,.13,.23,5.03,steel)
    if(q)box(a*3.77,base+.41,z+2.515,.05,.15,5.03,brass)
   }
   if(q||j%2===0)lamp(a*1.14,rail-.739,z,.93,.057,.109,j%3?blue:amber,1.14)
  }
 }
 for(let a=-3;a<=3;a++)box(a*1.235,rail-(a/6)**2*rise,-15.81,.103,.102,35.36,iron)
 for(const a of sides){
  box(a*5.48,base+.15+rise*.452,-15.81,4.72,.125,35.38,iron,[0,0,-a*Math.atan(rise/4.2)])
  const d=a*8.16
  box(d,base-.12,-21.87,1.51,.29,19.78,dark)
  for(let j=0;j<7;j++){
   const z=-12.19-3.19*j
   box(a*7.51,base+.47,z,.061,.94,.061,steel)
   if(j<6)box(a*7.51,base+.97,z-1.595,.071,.066,3.19,brass)
  }
 }
}

// En el coche el tablero de ventilación central permanece a su altura
// original. Dos lucernarios laterales dan al túnel. La galería de servicio y
// la catenaria usan el mismo paso que los apoyos exteriores de la vía.
export function clerestory({k,sector:s,mission:m,quality:q},travel,top,wall,tint){
 const {box,lamp}=k,rise=(m===3?.91:.53)+s*.11
 const head=top+rise
 box(0,head+.13,-5,5.07,.26,23,iron)
 box(0,top+.107,-5,2.46,.23,23,wall)
 box(0,(head+top)*.5,-16.15,5.05,rise+.1,.21,iron)
 for(const a of sides){
  box(a*3.93,top+.15,-5,2.98,.32,23,wall)
  box(a*2.44,(head+top)*.5,-5,.12,rise,23,iron)
  box(a*1.23,(head+top)*.5,-5,.088,rise,23,dark)
  box(a*1.826,head-.022,-5,1.06,.033,23,seal)
  box(a*10.12,1.08,-9.96,4.1,.21,37.91,dark)
  box(a*10.02,4.84,-9.96,4.18,.31,37.91,dark)
  for(let i=0;i<9;i++){
   const z=4.4-i*2.34
   box(a*1.811,top+.19,z,1.14,.29,.073,steel)
   box(a*1.82,head-.055,z,.105,.084,2.34,steel)
   for(const b of sides){
    lamp(a*(1.818+b*.258),head-.069,z-1.08,.147,.064,1.92,(i+s)%4?tint:amber,.53)
    box(a*3.62,top-.142,z+b*.084,1.32,.064,.045,steel)
   }
   if(q)for(let j=1;j<5;j++)box(a*1.814,top+.041,z-j*.455,1.18,.058,.038,dark)
  }
  for(let j=0;j<15;j++){
   const z=3.2-j*2.34
   travel.box(a*8.23,2.87,z,.27,3.44,.24,steel)
   travel.box(a*11.68,2.83,z,.17,3.42,.17,steel)
   travel.lamp(a*11.63,2.31,z-1.16,.048,.243,1.98,(s+j)%3?blue:amber,.91)
   if(q)travel.box(a*10.1,4.46,z,3.64,.24,.41,iron)
  }
  for(let i=0;i<3;i++)box(a*8.39,1.3+i*.53,-9.96,.042,.057,37.91,i===2?brass:steel)
 }
}

// Planta técnica sobre la sala principal. La antigua losa continua se abre
// entre dos balcones. Un vacío de varios niveles deja leer los retornos de
// la galería y los pisos de la otra ala por encima de las puertas.
export function upperDeck({k,sector:s,mission:m,quality:q},skin,tint,height,core){
 const {box,lamp,pipe}=k
 const office=m===5,lab=m===7
 const sill=office?2.84:4.12
 const back=core?-13.39:-16.48,depth=6.5-back,mid=6.5-depth*.5
 const span=office?10.37:lab?13.74:11.49+s*.84
 const roof=height+(lab?5.91:office?4.36:7.23)+s*.37
 const end=core?-24.11:-25.37,wall=end-.18
 const sidesDepth=6.5-end,sideCenter=6.5-sidesDepth*.5
 const hot=office?amber:tint
 box(0,roof+.164,sideCenter,span*2,.33,sidesDepth,iron)
 box(0,roof*.5,wall,span*2,roof,.36,dark)
 for(const a of sides){
  box(a*span,roof*.5,sideCenter,.34,roof,sidesDepth,skin)
  // Piso sobre la hilera de máquinas. Los depósitos llegan hasta la losa
  // lateral, a diferencia de los armarios y boxes de comisaría.
  const landing=lab?height:sill
  box(a*(span+6.39)*.5,landing-.096,sideCenter,span-6.19,.192,sidesDepth,iron)
  box(a*6.24,landing+.098,sideCenter,.217,.196,sidesDepth,steel)
  for(let i=0;i<2;i++)box(a*6.245,landing+.535+i*.418,sideCenter,.058,.064,sidesDepth,i?brass:steel)
  // Las líneas de luz bajas penden de la estructura superior.
  box(a*2.514,height+.168,mid,.257,.21,depth,steel)
  box(a*5.31,height+.117,mid,1.891,.234,depth,iron)
  for(let i=0;i<9;i++){
   const z=2.67-i*2.94
   box(a*6.24,landing+.5,z,.073,1.01,.078,iron)
   if(z>back){
    box(a*2.514,(height+roof)*.5,z,.077,roof-height,.077,dark)
    box(a*5.886,(height+roof)*.5,z,.218,roof-height,.289,steel)
    pipe([a*5.86,height+.21,z],[a*2.49,height+1.47,z],.131,iron,0,true)
   }
   // Una ventana profunda por módulo, plintos físicos y combinaciones de
   // iluminación diferentes por planta y por ala.
   const y=landing+1.53,lit=(i*3+a+2*s+7)%5,xf=span-.47
   box(a*xf,y,z,.61,2.77,2.75,dark)
   lamp(a*(xf-.32),y+.03,z,.048,1.713,2.423,lit===0?amber:hot,lit===1?.04:lit===3?.38:.179)
   if(q){
    box(a*(xf-.372),y+.471,z,.082,.08,2.53,steel)
    box(a*(xf-.39),y,z-.464,.096,2.17,.078,iron)
   }
   box(a*(span-.387),landing+2.99,z,.984,.274,2.94,steel)
  }
  for(let i=0;i<(core?5:7);i++){
   const z=2.67-i*2.94
   if(i%2===0){
    box(a*span*.5,roof-.56,z,span,.41,.23,iron)
    lamp(a*3.87,roof-.794,z,3.21,.073,.214,hot,.91)
   }
  }
 }
 // Mantener el bolsillo de la esclusa radial despejado hasta el último
 // tramo del alzado. El puente de inspección cruza por detrás del cierre.
 const z=core?-20.03:-21.71,y=core?7.39:m===8?6.88+s*.14:5.35+s*.14
 box(0,y,z,2*span,.31,2.87,iron)
 box(0,y-.144,z+1.424,2*span,.143,.124,steel)
 for(const a of sides){
  box(a*(core?5.42:4.62),y*.5,z,.408,y,1.18,steel)
  if(!core){
   const cap=m===8?6.52:4.86
   box(a*4.97,cap-.127,-15.974,5.78,.264,.29,iron)
   box(a*4.97,cap-.013,-15.831,5.86,.078,.094,steel)
   for(const h of [.53,1.066])box(a*4.97,cap+h,-16.07,5.78,.044,.054,h>1?brass:steel)
   for(let i=0;i<=4;i++)box(a*(2.09+i*1.443),cap+.53,-16.07,.056,1.091,.054,iron)
   box(a*4.971,cap-.098,-17.893,5.78,.196,3.24,dark)
  }
 }
 for(let i=-5;i<=5;i++){
  const x=i*span/5.5,lit=(i*i+m+s)%4
  box(x,y+1.74,end+.17,span*.168,2.91,.429,dark)
  lamp(x,y+1.7,end+.397,span*.148,2.26,.04,lit===1?amber:hot,lit===2?.075:.38)
  box(x,y+2.031,end+.463,span*.149,.059,.085,steel)
  box(x,y+.63,z+1.42,.072,1.189,.083,steel)
  if(q)box(x,y+1.748,end+.473,.078,2.26,.083,dark)
 }
 for(const h of [.62,1.147])box(0,y+h,z+1.42,2*span,.061,.068,h>1?brass:steel)
 if(lab||office){
  // El carro corre por el alma del puente, con límites físicos. En la
  // comisaría es un cabezal de vigilancia y en el taller un polipasto.
  const z=-12.86+s*.74,top=height+1.368
  box(0,top,z,2*span,.37,.318,iron)
  box(0,top-.184,z,2*span,.056,.423,steel)
  k.motion(0,top,z,(p,t,dt,r,c,g)=>{
   p.position.x=g?.reduced?0:3.62*Math.sin(t*.26+s*1.42)
  },()=>{
   box(0,top-.294,z,1.296,.242,.721,lab?brass:iron)
   box(0,top-.537,z,.727,.349,.46,dark)
   for(const a of sides)lamp(a*.447,top-.293,z+.367,.163,.071,.024,amber,1.49)
   if(lab)for(const a of sides)box(a*.149,top-.948,z,.057,.482,.074,steel)
  })
 }else{
  for(const a of sides){
   const x=4.05*a
   for(let i=0;i<3;i++)pipe([x+a*i*.226,height+.469,6],[x+a*i*.226,height+.469,back],.095,i===1?brass:iron)
   if(q)for(let j=0;j<4;j++)box(x+a*.22,height+.471,-3.71-j*3.11,.82,.244,.069,steel)
  }
 }
}
