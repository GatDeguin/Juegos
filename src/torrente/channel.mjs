// Coordinates in metres. Downstream is -Z. The centre line carries the boat,
// leaving the player in charge of lateral speed, strokes and race line.
export const length=2400, step=1/120
export const drops=[[320,6],[875,12],[1540,9],[2130,21]]
// A compact spillway clears the hull as it begins the ballistic arc.
export const lipLength=1.9
export const falls=[[38,1,20,9],[168,-1,30,13],[403,1,15,7],[758,-1,26,15],[989,1,26,15],[1250,-1,20,11],[1650,1,29,13],[1820,-1,19,7],[1987,1,21,12],[2269,-1,32,20]]
export const chambers=[[491,694],[1340,1490],[1892,1935]]
export const sections=[[0,'Rápidos del Cóndor'],[245,'Salto del Puma'],[490,'Gruta Azul'],[700,'Garganta del Viento'],[910,'Lago Espejo'],[1150,'Los Torbellinos'],[1340,'Caverna del Hielo'],[1500,'Salto del Zorro'],[1685,'Cañón de las Águilas'],[1940,'Rápidos del Diablo'],[2050,'Gran Cascada'],[2175,'Lago Austral']]
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const mix=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const approach=(x,y,rate,dt)=>mix(x,y,1-Math.exp(-rate*dt))
export function rng(n){return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296)}
export const zone=s=>sections.findLastIndex(([at])=>s>=at)
const {sin,cos}=Math
export function cave(s){
 let v=0
 for(const [a,b] of chambers)v+=smooth(a-8,a+10,s)*(1-smooth(b-10,b+7,s))
 return v*(1-.66*(1-smooth(1,9,Math.abs(s-592))))
}
export function lake(s){
 return smooth(886,957,s)*(1-smooth(1065,1175,s))+smooth(2140,2225,s)
}
export function rough(s){
 return (.75+.16*sin(s*.055)+.09*cos(s*.19))*(1-.965*lake(s))
}
// Progresión de corriente en m/s. Acelera dentro de cada garganta y cede
// en la poza de salida. El casco conserva la inercia al entrar o salir.
// Inicio, entrada al rápido, fin del tramo fuerte, remanso, aporte máximo.
const runs=[
 [22,82,146,206,6.6],       // Cóndor
 [218,276,321,398,8.4],     // Puma
 [412,458,478,526,4.2],
 [529,564,606,654,3.9],     // paso de luz de Gruta Azul
 [667,742,786,834,8.6],
 [797,852,876,916,9.2],     // Garganta del Viento
 [1146,1203,1243,1298,6.4],
 [1296,1330,1357,1400,4.4],
 [1416,1505,1541,1596,8.1],
 [1620,1692,1739,1798,6.9],
 [1798,1841,1872,1915,5.7],
 [1914,1968,2022,2082,10.2], // Diablo
 [2028,2090,2131,2165,11.4]  // Gran Cascada
]
export function rapid(s){
 let flow=0
 for(const [start,entry,exit,end,boost] of runs){
  if(s<start)break
  if(s<end)flow+=boost*smooth(start,entry,s)*(1-smooth(exit,end,s))
 }
 return flow
}
export const centre=s=>12*sin(s*.024)+8*sin(s*.043+.55)+19*sin(s*.009-2)
export const tangent=s=>(centre(s+1)-centre(s-1))*.5
export const width=s=>10.3+1.5*cos(s*.044)+1.3*sin(s*.08)+lake(s)*(s<1400?42:76)
export const lane=s=>Math.min(13,width(s)-2)
function base(s){
 // Two reaches of virtually horizontal water, connected by long inclined rapids.
 const inclined=s-Math.max(0,Math.min(246,s-896))-Math.max(0,s-2153)
 return -inclined*.061+.91*cos(.04*inclined)+.38*sin(.025*inclined)
}
export function river(s){
 let y=base(s)
 for(const [lip,h] of drops)y-=h*smooth(lip,lip+lipLength,s)
 return y
}
export function froth(s){
 let v=0
 for(const [lip] of drops)v+=smooth(lip-5,lip+1,s)*(1-smooth(lip+8,lip+29,s))
 return v
}
