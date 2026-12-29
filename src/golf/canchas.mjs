// Cuatro escenarios de ocho hoyos. Cada uno define su relieve, hora del día,
// paleta, niebla y tratamiento de color. N trae el ruido determinista del juego.
import {completarVuelta} from './vuelta.mjs'
const {sin,cos,max,abs,hypot,exp,floor}=Math

// Muro de montaña y relieve lejano que cierran el horizonte.
const rim=(x,z,N,h=28,v=34)=>{const i=N.smooth(235,460,max(abs(x),abs(z)));return i*i*(h+v*N.fbm(x/380+5,z/380,4))}
const ridges=(x,z,N,h=90,v=330)=>N.smooth(700,2600,hypot(x,z))*(h+v*N.ridge(x/1700+.3,z/1700-.8,6))
// Crestas secundarias y canales de erosión. Dejamos intacta toda la zona de juego.
const relief=(x,z,N)=>{
 const a=N.smooth(320,520,max(abs(x),abs(z)))
 if(!a)return 0
 const cut=N.fbm(x/230,z/270+2,3)
 return a*(cut*22+N.ridge(x/94+cut,z/125,3)*9)
}
const micro=(x,z,N)=>.45*N.fbm(x/22+11,z/22,3)
const terrace=(h,step,a=.3,b=.62)=>N=>{const f=h/step,i=floor(f);return (i+N.smooth(a,b,f-i))*step}

const coast=z=>205+16*sin(z/74)+7*sin(z/29+1)-92*exp(-(((z-168)/40)**2))
const canyon=x=>10+28*sin(x/85)+10*sin(x/37)

export const COURSES=[{
 id:'sierra',name:'Sierra',when:'Media mañana',tagline:'Calles anchas entre robles, lagunas y cerros.',
 holes:[
  {name:'Hoyo 1',par:4,tee:{c:[-150,246],hw:5,hl:8,raise:2.4},fairway:[[-149,206],[-145,140],[-140,92],[-129,12],[-113,-60]],fwW:15,green:{c:[-100,-93],r:[15,12],rot:.5,seed:1.3},pin:[-97,-97],bunkers:[{c:[-161,42],r:[10,4.5],rot:1.45,seed:2,depth:.85},{c:[-84,-80],r:[6.5,4],rot:.6,seed:2.7,depth:1},{c:[-117,-99],r:[7,4],rot:1.2,seed:3.1,depth:1},{c:[-96,-111],r:[8,3.4],rot:.25,seed:.4,depth:.9}]},
  {name:'Hoyo 2',par:3,tee:{c:[-62,-142],hw:5,hl:7,raise:3},fairway:[[52,-165],[74,-170]],fwW:10,green:{c:[88,-172],r:[13.5,11],rot:-.3,seed:4.1},pin:[91,-169.5],bunkers:[{c:[103,-179],r:[7,3.5],rot:1.1,seed:1.1,depth:1},{c:[80,-156.5],r:[6.5,3.5],rot:.2,seed:5.2,depth:1},{c:[83,-188.5],r:[7,3.6],rot:.15,seed:2.2,depth:1}]},
  {name:'Hoyo 3',par:4,tee:{c:[132,-118],hw:5,hl:8,raise:1.6},fairway:[[133,-84],[138,-30],[146,20],[146,90],[125,150]],fwW:15,green:{c:[112,175],r:[15,12],rot:.2,seed:5.7},pin:[108.5,179],bunkers:[{c:[127,60],r:[10,4.5],rot:1.5,seed:3.9,depth:.85},{c:[163,106],r:[8,4],rot:1.3,seed:1.7,depth:.85},{c:[128,168],r:[6,4],rot:.9,seed:4.4,depth:1},{c:[99,160],r:[7,3.5],rot:.4,seed:.9,depth:1}]}],
 ponds:[{c:[6,-156],r:[48,22],rot:.12,seed:3.3},{c:[-139,-74],r:[13,8.5],rot:.8,seed:6.1}],
 base:(x,z,N)=>9*N.fbm(x/300+3.1,z/300-1.7,4)+2.6*N.fbm(x/90,z/90+7,4),
 natural(x,z,N){return this.base(x,z,N)+micro(x,z,N)+rim(x,z,N)+ridges(x,z,N)+relief(x,z,N)},
 sky:{elev:33,az:160,turbidity:2.6,rayleigh:1.35,mie:.0045,mieG:.86,cloudCoverage:.34,cloudDensity:.55,cloudElevation:.55,cloudScale:17e-5,cloudSpeed:1e-5},
 sun:{tint:[1,.96,.9],power:1.09},env:.78,exposure:.98,
 fog:{density:112e-6,falloff:1/900,base:0,mist:0,lowMist:0,color:[1,1,1],sunGlow:1,shafts:.28},
 grade:{lift:[.0,.004,.012],gamma:[1,1,1],gain:[1.03,1,.96],sat:1.02,contrast:1.14,vignette:.26},
 pal:{rough:[.042,.068,.022],dry:[.105,.098,.045],cut:[.047,.096,.026],fair:[.066,.118,.032],green:[.054,.118,.034],sand:[.38,.315,.225],dirt:[.10,.075,.05],rock:[.17,.155,.135],canopy:[.030,.052,.018]},
 grassy:1,strata:0,water:{deep:[.012,.034,.03],absorb:[.9,.42,.5],waves:1},
 trees:1400,pines:.16,far:16000,leaf:[1,1,1],forest:1,birds:'tero'
},{
 id:'costa',name:'Costa',when:'Atardecer',tagline:'Desde el faro hasta las dunas, al filo del acantilado.',
 holes:[
  {name:'Hoyo 1',par:4,tee:{c:[104,-262],hw:5,hl:8,raise:1.8},fairway:[[116,-222],[138,-142],[152,-62],[158,-2]],fwW:15,green:{c:[152,50],r:[14,12],rot:.3,seed:2.2},pin:[149,53],bunkers:[{c:[121,-70],r:[9,4.5],rot:1.4,seed:2,depth:.95},{c:[173,-34],r:[7,4],rot:1.2,seed:3.4,depth:.9},{c:[134,44],r:[6.5,4],rot:.9,seed:1.1,depth:1.1},{c:[160,67],r:[7,3.6],rot:.1,seed:4.7,depth:1}]},
  {name:'Hoyo 2',par:3,tee:{c:[164,93],hw:5,hl:7,raise:1.6},fairway:[[150,226],[149,236]],fwW:11,green:{c:[147,250],r:[14,12],rot:-.2,seed:5.3},pin:[145,252],bunkers:[{c:[166,246],r:[6,4],rot:1.3,seed:1.9,depth:1.1},{c:[128,244],r:[6.5,3.6],rot:1.6,seed:.6,depth:1},{c:[146,270],r:[8,3.4],rot:0,seed:2.4,depth:1}]},
  {name:'Hoyo 3',par:5,tee:{c:[70,256],hw:5,hl:8,raise:1.8},fairway:[[42,216],[-10,150],[-60,70],[-95,-20],[-92,-100]],fwW:16,green:{c:[-62,-164],r:[15,12],rot:.7,seed:3.1},pin:[-60,-168],bunkers:[{c:[-50,112],r:[9,4.6],rot:.8,seed:2.8,depth:.9},{c:[-112,34],r:[9,4.4],rot:1.2,seed:3.6,depth:.9},{c:[-74,-72],r:[8,4],rot:1.4,seed:1.5,depth:.9},{c:[-81,-160],r:[6.5,4],rot:1.1,seed:4.2,depth:1.1},{c:[-48,-150],r:[7,3.6],rot:.5,seed:.9,depth:1}]}],
 ponds:[{c:[2,86],r:[19,12],rot:.5,seed:2.6}],sea:0,
 base(x,z,N){
  const d=x-coast(z)+7*N.perlin(z/13,x/40),cove=exp(-(((z-168)/44)**2))
  let h=15.5+5.5*N.fbm(x/210+1.1,z/210-4,4)+1.8*N.fbm(x/70+3,z/70,3)
  // El terreno se quiebra en un acantilado; en la caleta baja como playa.
  const cliff=N.smooth(-3,13,d)*(1-.16*N.ridge(x/24,z/24,3)),beach=N.smooth(-58,34,d)
  h=h*(1-(cliff*(1-cove)+beach*cove))-8*N.smooth(2,70,d)
  return h},
 natural(x,z,N){
  const d=x-coast(z),land=1-N.smooth(-60,20,d)
  return this.base(x,z,N)+micro(x,z,N)*land+(rim(x,z,N,20,22)+ridges(x,z,N,40,210)+relief(x,z,N)*.73)*(1-N.smooth(-260,40,x-.1*abs(z)))*land
   +9*exp(-(((x-262)/13)**2+((z+46)/10)**2))+7*exp(-(((x-251)/7)**2+((z-40)/9)**2))},
 sky:{elev:8.5,az:68,turbidity:5.5,rayleigh:2.3,mie:.006,mieG:.84,cloudCoverage:.46,cloudDensity:.6,cloudElevation:.5,cloudScale:15e-5,cloudSpeed:1.4e-5},
 sun:{tint:[1,.62,.35],power:1.15},env:1,exposure:.8,
 fog:{density:20e-5,falloff:1/420,base:0,mist:.12,mistTop:5,lowMist:.018,lowTop:1.6,color:[1.05,.92,.95],sunGlow:1.1,shafts:.6},
 grade:{lift:[.012,.004,.022],gamma:[1.02,.99,.98],gain:[1.07,1,.92],sat:1.12,contrast:1.1,vignette:.3},
 pal:{rough:[.062,.076,.030],dry:[.15,.125,.058],cut:[.050,.102,.034],fair:[.064,.128,.040],green:[.050,.128,.042],sand:[.42,.35,.25],dirt:[.12,.09,.06],rock:[.15,.125,.105],canopy:[.045,.055,.022]},
 grassy:1,strata:.35,water:{deep:[.008,.036,.05],absorb:[.5,.17,.14],waves:2.6},
 trees:420,pines:.72,far:5200,leaf:[.95,.92,.8],forest:.35,birds:'gaviota',wind:[3,9]
},{
 id:'bosque',name:'Bosque',when:'Amanecer',tagline:'Pinos altos, un lago quieto y el sol entre las ramas.',
 holes:[
  {name:'Hoyo 1',par:4,tee:{c:[-232,-182],hw:5,hl:8,raise:2.2},fairway:[[-192,-172],[-112,-152],[-40,-122],[28,-96]],fwW:14.5,green:{c:[84,-64],r:[14,12],rot:.5,seed:3.7},pin:[87,-61],bunkers:[{c:[-92,-124],r:[9,4.4],rot:.4,seed:1.2,depth:.9},{c:[6,-128],r:[8,4.2],rot:.5,seed:2.8,depth:.9},{c:[92,-82],r:[7,3.8],rot:.2,seed:4.1,depth:1},{c:[68,-52],r:[6.5,3.6],rot:.9,seed:.7,depth:1}]},
  {name:'Hoyo 2',par:3,tee:{c:[118,-24],hw:5,hl:7,raise:2.8},fairway:[[198,74],[206,84]],fwW:10,green:{c:[215,96],r:[13.5,11.5],rot:.8,seed:1.6},pin:[217,94],bunkers:[{c:[231,88],r:[6.5,3.6],rot:1.5,seed:3.3,depth:1},{c:[200,104],r:[6.5,3.8],rot:.7,seed:5,depth:1}]},
  {name:'Hoyo 3',par:4,tee:{c:[202,162],hw:5,hl:8,raise:2},fairway:[[160,186],[90,206],[10,200],[-62,166]],fwW:14.5,green:{c:[-106,106],r:[14.5,12],rot:-.4,seed:4.9},pin:[-109,103],bunkers:[{c:[78,184],r:[9,4.4],rot:.1,seed:2.1,depth:.9},{c:[-22,206],r:[9,4.4],rot:.4,seed:3.9,depth:.9},{c:[-88,118],r:[6.5,3.8],rot:.6,seed:1.4,depth:1.05},{c:[-123,114],r:[7,3.6],rot:1.2,seed:.3,depth:1}]}],
 ponds:[{c:[-24,42],r:[58,36],rot:-.35,seed:2.2},{c:[165,36],r:[26,16],rot:.9,seed:4.4}],
 base:(x,z,N)=>7.5*N.fbm(x/240-6.1,z/240+2.7,4)+2.4*N.fbm(x/80+4,z/80,4)+4*N.smooth(80,260,hypot(x+20,z-40)),
 natural(x,z,N){return this.base(x,z,N)+micro(x,z,N)*1.5+rim(x,z,N,40,46)+ridges(x,z,N,145,445)+relief(x,z,N)*2.05},
 sky:{elev:12.5,az:112,turbidity:6,rayleigh:1.9,mie:.007,mieG:.82,cloudCoverage:.28,cloudDensity:.4,cloudElevation:.6,cloudScale:14e-5,cloudSpeed:.6e-5},
 sun:{tint:[1,.76,.5],power:1.3},env:.95,exposure:.95,
 fog:{density:30e-5,falloff:1/260,base:0,mist:.8,mistTop:6,lowMist:.094,lowTop:2.1,color:[.92,1.02,1.1],sunGlow:1,shafts:.9},
 grade:{lift:[.0,.012,.02],gamma:[.99,1.01,1.02],gain:[1.04,1.01,.93],sat:.98,contrast:1.14,vignette:.34},
 pal:{rough:[.032,.054,.020],dry:[.07,.06,.032],cut:[.038,.082,.026],fair:[.052,.100,.032],green:[.046,.104,.034],sand:[.36,.31,.235],dirt:[.075,.055,.036],rock:[.11,.115,.105],canopy:[.016,.034,.016]},
 grassy:1,strata:0,water:{deep:[.010,.024,.020],absorb:[1.1,.6,.75],waves:.35},
 trees:1750,pines:.82,far:17000,leaf:[.82,.92,.9],forest:1,birds:'cuervo',wind:[.3,2.2]
},{
 id:'desierto',name:'Desierto',when:'Última hora de la tarde',tagline:'Tierra roja, cactus y un tiro sobre el cañón.',
 holes:[
  {name:'Hoyo 1',par:4,tee:{c:[-242,-96],hw:5,hl:8,raise:2.2},fairway:[[-202,-110],[-122,-136],[-42,-150],[38,-148]],fwW:15,green:{c:[96,-122],r:[14.5,12],rot:.4,seed:1.9},pin:[99,-119],bunkers:[{c:[-96,-112],r:[10,4.6],rot:-.3,seed:2.6,depth:1},{c:[-6,-170],r:[9,4.4],rot:0,seed:3.8,depth:1},{c:[82,-108],r:[6.5,4],rot:.9,seed:1.3,depth:1.1},{c:[108,-139],r:[7.5,3.8],rot:.5,seed:4.6,depth:1}]},
  {name:'Hoyo 2',par:3,tee:{c:[130,-76],hw:5,hl:7,raise:2.4},fairway:[[121,88],[120,94]],fwW:10,green:{c:[118,106],r:[14,12],rot:.1,seed:3.3},pin:[116,108],bunkers:[{c:[100,104],r:[6.5,3.8],rot:1.4,seed:2.1,depth:1.1},{c:[137,112],r:[6.5,4],rot:1.1,seed:.8,depth:1.1}]},
  {name:'Hoyo 3',par:5,tee:{c:[182,152],hw:5,hl:8,raise:2},fairway:[[142,176],[60,200],[-30,206],[-112,180],[-172,140]],fwW:16,green:{c:[-216,84],r:[15,12.5],rot:.9,seed:5.1},pin:[-219,81],bunkers:[{c:[46,180],r:[9.5,4.6],rot:.2,seed:1.7,depth:1},{c:[-58,222],r:[9,4.4],rot:.3,seed:2.9,depth:1},{c:[-146,178],r:[8,4.2],rot:.9,seed:4,depth:1},{c:[-198,92],r:[7,4],rot:1.1,seed:3.2,depth:1.1},{c:[-226,102],r:[7.5,3.6],rot:.5,seed:.5,depth:1}]}],
 ponds:[{c:[22,158],r:[15,9.5],rot:.3,seed:1.1}],sea:0,
 base(x,z,N){
  const w=20+5*sin(x/47+2)+4*N.perlin(x/19,z/19),d=abs(z-canyon(x))-w
  let h=19+5.5*N.fbm(x/230+8,z/230+2,4)+1.6*N.fbm(x/75,z/75+5,3)
  // Cañón escalonado con un río angosto en el fondo.
  const open=N.smooth(6,-13,d+2.6*N.perlin(x/9,z/9)),step=terrace(open*4,1,.15,.75)(N)/4
  return h+( -1.7-h)*step},
 natural(x,z,N){
  const far=max(abs(x),abs(z)),open=N.smooth(225,330,far),river=N.smooth(26,44,abs(z-canyon(x)))
  const mesa=N.fbm(x/330+12,z/330-3,4),tall=N.smooth(.02,.2,mesa)
  const eroded=relief(x,z,N)*(.22+.47*tall)
  return this.base(x,z,N)+micro(x,z,N)*.7*river+open*river*(tall*(46+30*N.fbm(x/900,z/900,2))+terrace(N.smooth(.0,.5,mesa)*4,1)(N)*7+eroded)+ridges(x,z,N,20,170)*river},
 sky:{elev:19,az:128,turbidity:4.2,rayleigh:1.25,mie:.005,mieG:.82,cloudCoverage:.2,cloudDensity:.4,cloudElevation:.62,cloudScale:19e-5,cloudSpeed:1.2e-5},
 sun:{tint:[1,.83,.6],power:1.12},env:.9,exposure:.88,
 fog:{density:16e-5,falloff:1/500,base:0,mist:.06,mistTop:4,lowMist:0,color:[1.12,.95,.8],sunGlow:1.2,shafts:.7},
 grade:{lift:[.006,.002,.016],gamma:[1,1,.99],gain:[1.06,1,.92],sat:1.08,contrast:1.13,vignette:.28},
 pal:{rough:[.235,.118,.062],dry:[.30,.175,.10],cut:[.075,.098,.034],fair:[.070,.116,.034],green:[.056,.118,.036],sand:[.50,.37,.235],dirt:[.20,.10,.055],rock:[.30,.135,.07],canopy:[.23,.125,.07]},
 grassy:.05,strata:1,water:{deep:[.02,.045,.035],absorb:[.8,.4,.5],waves:.6},
 trees:0,pines:0,far:0,leaf:[1,1,1],forest:0,birds:'jote',wind:[1,5]
}]

COURSES.forEach(completarVuelta)
export const N=(perlin,fbm,ridge,smooth)=>({perlin,fbm,ridge,smooth})
