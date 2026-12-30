import {portal} from './portal.js'

// Las piezas comparten lotes y material con el lugar donde se montan.
// El eje de cada tramo es el de su puerta, también en la vía desplazada.
export function gangway({k,mission:m,sector:s,roof,quality}){
 const index=m*3+s
 if(![2,3,4,5,18,19].includes(index))return
 const {box,lamp,pipe,motion}=k,{x,z,w}=portal(m,s,roof)
 const rubber=0x151f27,steel=0x758894,edge=0xafbec0,iron=0x354752
 const amber=0xffb43d,cold=0x9dddf7,mint=0x69ffce
 const sides=[-1,1],start=z+.79
 const release=g=>{
  if(g?.phase!=='clear')return 0
  const t=g.reduced?1:Math.min(1,(g.transition||0)/.74)
  return t*t*(3-2*t)
 }

 // Carriles del ramal. La primera vía ya incluye el riel y sus grapas.
 // Repetir el paso de los postes de catenaria en los reflejos laterales.
 if(index===3||index===4){
  const tint=s?cold:amber
  for(const a of sides){
   const rail=a*1.452
   box(rail,.062,start+2.68,.047,.003,5.36,edge)
   box(a*1.916,.015,start+2.68,.256,.03,5.36,rubber)
   for(let j=0;j<7;j++){
    const b=start+.32+j*.777
    box(a*1.916,.034,b,.221,.013,.592,iron)
    box(a*1.916,.043,b,.14,.011,.101,j%3?steel:tint,[0,a*.46,0])
   }
  }
  // La luz se acorta al dejar la banda, sin un salto visible al repetir.
  for(let j=0;j<2;j++)motion(0,0,start,(o,t,dt,p,c,g)=>{
   const u=g?.reduced ? .25+j*.5 : (t*9.31/5.36+j*.5)%1
   o.position.z=start+u*5.36
   o.scale.z=Math.max(.001,Math.min(1,u*9,(1-u)*9))
  },()=>{
   for(const a of sides)lamp(a*1.916,.054,start,.067,.009,.91,tint,1.98)
  })
  return
 }

 // El estribo queda entre la jamba del coche y las dos barreras abatibles.
 // La chapa dentada desliza por debajo del borde fijo. Los pliegues laterales
 // se estiran a la vez sin poner un techo encima del jugador.
 if(index===5){
  const reach=1.86,end=start+reach
  box(x,.009,start+reach*.5,w,.018,reach,rubber)
  box(x,.035,end+.314,w,.041,.628,steel)
  for(const a of sides){
   const side=x+a*(w*.5+.144)
   box(side,.029,start+reach*.5,.274,.058,reach,iron)
   pipe([side,.117,start],[side,.117,end],.053,steel)
   box(side,.106,end,.334,.209,.15,iron)
   lamp(side,.207,end,.201,.021,.064,mint,1.27)
  }
  motion(x,0,start,(o,t,dt,p,c,g)=>{
   o.scale.z=.23+.77*release(g)
  },()=>{
   for(const a of sides){
    const side=x+a*(w*.5+.144)
    for(let j=0;j<14;j++){
     const dir=j%2?1:-1
     box(side,.42,start+(j+.5)*reach/14,.034,.532,.199,
      dir>0?rubber:iron,[0,dir*a*.841,0])
    }
    box(side,.45,end,.193,.608,.053,steel)
    lamp(side,.708,end+.03,.109,.031,.011,mint,1.54)
   }
  })
  // La parte retraída queda debajo de la plataforma de embarque.
  motion(0,0,0,(o,t,dt,p,c,g)=>{
   o.position.z=(1-release(g))*.54
  },()=>{
   box(x,.03,start+reach*.5,w-.058,.021,reach,steel)
   for(let j=0;j<16;j++)box(x,.045,start+.056+j*.116,w-.139,.009,.046,iron)
   for(const a of sides)box(x+a*(w*.5-.11),.051,start+reach*.5,.068,.006,reach,amber)
  })
  return
 }

 // Acceso a vagoneta, pasarela del muelle y línea de vida de la azotea.
 // La última termina antes de los perfiles longitudinales de chapa.
 const boarding=index===2,length=boarding?3.54:roof?2.94:3.93
 const mid=start+length*.5,r=w*.5+.083
 const accent=boarding?mint:roof?cold:amber
 const count=boarding?3:s?5:4
 for(const a of sides){
  const b=x+a*r
  box(b,.021,mid,.167,.042,length,iron)
  box(b-a*.111,.019,mid,.045,.038,length,boarding?amber:edge)
  for(let i=0;i<count;i++){
   const d=start+(i+.5)*length/count
   box(b-a*.342,.011,d,.396,.022,length/count-.028,rubber)
   for(let j=-2;j<=2;j++)box(b-a*.342,.026,d+j*.107,.334,.009,.046,steel,[0,a*.191,0])
   if(2*i+1!==count)lamp(b,.048,d,.087,.012,boarding ? .49 : .23,accent,1.52)
   if(quality)for(const h of sides)box(b+a*.056,.046,d+h*.287,.031,.013,.036,edge)
  }
  // Barandillas telescópicas. Durante el combate sólo quedan a la vista
  // las guías de piso, fuera de la banda de rodadura de las patrullas.
  motion(b,0,mid,(o,t,dt,p,c,g)=>{
   o.position.y=(release(g)-1)*1.055
  },()=>{
   const top=boarding ? .886 : 1.022
   const first=start+.079,last=start+length-.079
   for(const d of [first,mid,last]){
    box(b,top*.5,d,.057,top,.067,iron)
    box(b,top-.092,d,.081,.119,.087,boarding?steel:roof?edge:amber)
   }
   pipe([b,top,first],[b,top,last],.031,boarding?edge:roof?steel:amber)
   if(roof){
    for(const h of [.389,.69])pipe([b,h,first],[b,h,last],.012,edge)
    lamp(b,top,last,.082,.066,.081,cold,1.61)
   }else if(!boarding){
    pipe([b,.444,first],[b,.444,last],.022,steel)
    box(b,.119,mid,.078,.134,length-.143,iron)
    if(s)for(const d of [first,mid])
     pipe([b,.164,d],[b,.789,d+(last-first)*.5],.036,steel,0,true)
   }else{
    for(const d of [first,last])pipe([b,.421,d],[b,.771,d],.04,rubber)
    lamp(b,.857,last,.076,.038,.085,mint,1.19)
   }
  })
 }
}
