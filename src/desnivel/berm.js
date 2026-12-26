import {bank,center,elevation,half,mix} from './race.mjs'

// El borde bajo sigue las mismas cuerdas de un metro que la calzada.
// Cuatro hileras por metro con uniones alternadas sobre los largueros.
export function timberBerm(g,s){
  const point=(u,t,depth=0)=>{
    const x=mix(-mix(half(s),half(s+1),t),-1,u)
    return [mix(center(s),center(s+1),t)+x,elevation(s+t)+bank(s+t,x)-depth,-s-t]
  }
  const tones=[0xefdfca,0xc4b7a9,0xe4c9aa,0xb7a599,0xf6e6ce,0xd4c4b1,0xf1daba]
  // Perfil de acero al ras de los adoquines. Termina en u=1, sin
  // invadir la calzada. La junta entre perfiles queda cada tres metros.
  const stop=s%3===2?.993:1
  for(const [lo,hi,h0,h1,color] of [
    [.963,.969,0,-.006,0x28201b],[.969,.975,-.006,-.008,0x695d4e],
    [.975,.996,-.008,-.008,0x373431],[.996,1,-.008,0,0x756755]
  ]){
    g.quad('plain',point(lo,0,h0),point(hi,0,h1),point(hi,stop,h1),point(lo,stop,h0),color)
  }
  // La base opaca queda visible en las juntas de drenaje.
  for(let i=0;i<4;i++){
    const row=4*(s-1050)+i
    const start=i/4,end=(i+1)/4
    g.quad('plain',point(0,start,.024),point(1,start,.024),point(1,end,.024),point(0,end,.024),0x191412)
    const join=[.33,.67,.5,.33,.5,.67,.33,.67,.5,.67,.33][row%11]
    const grain=(row*7+Math.floor(row/13)*3)%16
    for(const [a,b] of [[0,join],[join,1]]){
      const tint=tones[(row*5+Math.floor(row/7)+Number(a>0)*3)%tones.length]
      // La veta corre a lo largo de la tabla. Evitar los bordes y tornillos
      // pintados del atlas de la rampa, aquí el bisel tiene geometría propia.
      function ring(inset,h){
        const l=a+inset*.22,r=b-inset*.22,y=start+inset,z=end-inset
        return [point(l,y,h),point(r,y,h),point(r,z,h),point(l,z,h)]
      }
      const face=ring(.009,0),edge=ring(.003,.008)
      const u0=.066+.868*a,u1=.066+.868*b,v0=(grain+.13)/16,v1=(grain+.84)/16
      g.quad('berm',...face,tint,[u0,v0,u1,v1])
      for(let j=0;j<4;j++){
        const k=(j+1)%4
        g.quad('endGrain',edge[j],edge[k],face[k],face[j],j===0?0x805936:0x4e321e)
      }
    }
  }
}

// UV locales al tablero. El agua escurre hacia el pie del peralte en vez de
// formar un espejo continuo, y el neumático pule la zona de mayor tránsito.
export const plankFinish=`
  float crossDeck=(vMapUv.x-.066)/.868;
  float across=fract(vMapUv.y*16.)-.485;
  vec2 coord=vec2(crossDeck*4.9,cityPos.z);
  vec2 footprint=fwidth(coord);
  float row=mod(floor(vMapUv.y*16.),16.);
  vec2 grainUV=vec2(coord.x*.082+row*.37,across*.22+row*.61);
  vec3 grain=texture2D(grit,grainUV+vec2(0.,.026*n.g)).rgb;
  float fibre=texture2D(grit,grainUV*vec2(1.67,4.8)).g;
  float dirt=smoothstep(.31,.82,n.r*.56+n.g*.27+grain.g*.17);
  float border=min(crossDeck,1.-crossDeck);
  float edge=1.-smoothstep(.025,.15+.13*dirt,border);
  float joint=smoothstep(.221,.355,abs(across));
  float track=coord.x-2.21-.42*sin(coord.y*.125)-.08*sin(coord.y*.36);
  float wear=exp2(-2.4*track*track)*(.45+.55*n.g);
  float skid=track+.21*sin(coord.y*.34)+.04*(n.b-.5);
  float rubber=exp2(-44.*track*track)+.69*exp2(-115.*(skid-.24)*(skid-.24));
  rubber*=smoothstep(.19,.59,n.g)*(.4+.6*fibre);
  float wet=clamp(.047+.17*dirt+.22*wear+.21*edge+.16*grain.r-.15*joint,.015,.78);
  vec3 oak=diffuseColor.rgb*(.35+.43*grain.g+.28*fibre+.41*grain.r);
  vec3 ash=vec3(dot(oak,vec3(.27,.59,.14)))*vec3(1.19,1.08,.96);
  diffuseColor.rgb=mix(oak,ash,.18+.66*dirt);
  diffuseColor.rgb*=max(.14,1.-.38*wet-.48*edge-.29*joint-.41*rubber);
  roughnessFactor=clamp(.89-.33*wet-.11*wear+.23*(grain.g-.5),.44,.94);
  // Dos tirafondos por apoyo. Filtrar las arandelas al alejarse de la cámara.
  float lateral=border<.1?abs(border-.063):abs(abs(fract(crossDeck*6.)-.5)-.392)/6.;
  float d=length(vec2(lateral*4.9,(abs(across)-.196)*.33));
  float aa=clamp(.46*max(footprint.x,footprint.y),.001,.021);
  float resolved=1.-smoothstep(.022,.079,max(footprint.x,footprint.y));
  float washer=(1.-smoothstep(.018-aa,.018+aa,d))*resolved;
  float screw=(1.-smoothstep(.011-aa,.011+aa,d))*resolved;
  diffuseColor.rgb*=1.-.36*exp2(-870.*d*d)*resolved;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.042,.034,.022),washer);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.23,.185),screw);
  metalnessFactor=.64*screw;
  roughnessFactor=mix(roughnessFactor,.51,screw);
  wet*=.28;
`
