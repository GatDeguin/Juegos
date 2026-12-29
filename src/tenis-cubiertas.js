// Tribunas de 36 m. El borde interior de cada cubierta queda por fuera del
// recinto de juego (x = ±10,18). Las mallas se fusionan por material y sede.
export function arquitectura(key,{T,box,part,pole,material,steel,cream,glow,neon,grainN,knitN,lampMat}){
 const acabado=(color,roughness,metalness=0,tejido=false)=>{
  const m=material(color,{roughness,metalness,side:tejido?T.DoubleSide:T.FrontSide})
  m.normalMap=tejido?knitN:grainN
  m.normalScale.setScalar(tejido?.24:.1)
  return m
 }
 // Central. Galerías de piedra con pilastras de bronce y cubierta de cobre
 // detrás del marcador. Se mantienen libres las banderas y las dos pantallas.
 function club(s){
  const copper=acabado(0x46756b,.49,.48),brass=acabado(0xba9755,.34,.63)
  const y=11.87
  for(const d of [-1,1]){
   const x=d*11.3
   box(x,y,s*34,9.95,1.25,4.8,cream)
   for(let i=-4;i<=4;i++){
    const a=x+i*1.04
    box(a,12.11,s*31.45,.14,1.85,.28,brass)
    box(a,12.78,s*31.45,.31,.21,.47,cream)
   }
   box(x,12.97,s*33.4,10.36,.31,5.55,copper)
   box(x,12.74,s*30.69,10.5,.11,.14,glow)
   // Pabellón en la esquina, ocho paños metálicos y linterna superior.
   const u=d*15.14
   part(new T.CylinderGeometry(3.73,3.85,7.1,12).translate(u,11,s*34.6),cream)
   for(let i=0;i<12;i++){
    const a=(i+.5)*Math.PI/6
    part(new T.BoxGeometry(1.4,2.17,.13).rotateY(a).translate(u+3.68*Math.sin(a),13.08,s*34.6+3.68*Math.cos(a)),steel)
    pole([u+4*Math.sin(a),14.65,s*34.6+4*Math.cos(a)],[u+.72*Math.sin(a),18.11,s*34.6+.72*Math.cos(a)],.043,brass)
   }
   for(const [r,R,h,c,m] of [[4.09,4.05,.28,14.53,copper],[.71,4.02,3.46,16.39,copper],[.7,.7,1.25,18.53,glow],[0,.92,1.08,19.63,brass]])
    part(new T.CylinderGeometry(r,R,h,12).translate(u,c,s*34.6),m)
   pole([u,19,s*34.6],[u,20.85,s*34.6],.07,brass)
  }
 }
 // Costa. Paños anticlásticos anclados en cuatro puntos. Las uniones de lona
 // ceden en el centro y los cantos llevan cables tensados con la misma curva.
 function vela(d){
  const canvas=acabado(0xf8edd3,.85,0,true),edge=acabado(0x337f86,.8,0,true)
  for(const m of [canvas,edge]){
   m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float weave=abs(fract(vNormalMapUv.x*7.+.5)-.5);
     float fold=1.-smoothstep(.012,.024+fwidth(weave),weave);
     diffuseColor.rgb*=1.-fold*.16;
    `).replace('#include <opaque_fragment>',`
     outgoingLight+=diffuseColor.rgb*(.09+.46*dot(reflectedLight.directDiffuse,vec3(.21,.72,.07)));
     #include <opaque_fragment>
    `)
   }
  }
  for(let j=0;j<4;j++){
   const z0=-18+9*j,a=j%2?1:-1
   const point=(u,v)=>[d*(11.15+11.5*v+.85*Math.sin(Math.PI*u)*(1-2*v)),
    15.95+a*2.77*(2*u-1)*(2*v-1)-1.48*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),
    z0+9*u+.38*(1-2*u)*Math.sin(Math.PI*v)]
   for(const [v0,v1,m] of [[0,.074,edge],[.074,1,canvas]]){
    const g=new T.PlaneGeometry(1,1,20,12),{position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++)p.setXYZ(i,...point(uv.getX(i),v0+(v1-v0)*uv.getY(i)))
    g.computeVertexNormals();part(g,m)
   }
   for(let i=0;i<12;i++)for(const v of [0,1]){
    pole(point(i/12,v),point((i+1)/12,v),.051,cream)
    if(v===0||j===3)pole(point(v,i/12),point(v,(i+1)/12),.042,steel)
   }
  }
  for(let j=0;j<5;j++){
   const z=-18+9*j,peak=j%2?18.72:13.18
   pole([d*22.65,0,z],[d*22.65,20.36,z],.155,cream)
   pole([d*22.65,20.28,z],[d*11.15,peak,z],.056,steel)
   pole([d*22.65,12,z],[d*11.15,peak,z],.09,cream)
   box(d*11.15,peak-.12,z,.32,.33,.87,steel)
   box(d*11.15,peak-.29,z,.29,.055,.75,lampMat)
  }
 }
 // Los Andes. Ménsulas y cabios de madera laminada con testas vistas, herrajes
 // de acero y gabletes. La disposición deja libre el centro del valle.
 function bosque(d){
  const wood=acabado(0xbd7843,.78),batten=acabado(0x633725,.86),slate=acabado(0x283832,.58,.18)
  const split=16.58
  for(const q of [-1,1]){
   box(d*(split+q*3.09),14.12,0,7.12,.21,38,slate,-d*q*.45)
   box(d*(split+q*6.31),12.64,0,.28,.61,38.26,wood)
   for(let j=0;j<6;j++)
    box(d*(split+q*(j+.57)),15.31-.483*j,0,.15,.27,38.36,wood)
  }
  for(let j=-3;j<=3;j++){
   const z=j*6
   box(d*22,6.48,z,.47,12.96,.5,batten)
   box(d*16.55,12.35,z,12.54,.47,.42,wood)
   box(d*16.55,12.04,z,11.45,.106,.22,glow)
   box(d*split,13.86,z,.36,3.09,.36,wood)
   for(const q of [-1,1]){
    box(d*(split+q*3),13.75,z,6.86,.38,.48,wood,-d*q*.45)
    pole([d*split,15.15,z],[d*(split+q*3.72),12.34,z],.116,batten)
    for(const x of [split+q*5.35,split,split+q*3.74]){
     box(d*x,12.35,z+q*.24,.44,.52,.078,steel)
     for(const y of [12.25,12.45])pole([d*x,y,z-.33],[d*x,y,z+.33],.048,cream)
    }
   }
  }
  for(let j=-2;j<=2;j++)box(d*10.56,12.17,j*7.1,.48,.11,1.63,lampMat)
 }
 // Distrito. Graderíos en voladizo con costillas metálicas y líneas continuas
 // de luz. La piel de aluminio sube hacia el centro para enmarcar el puente.
 function urbano(d){
  const alloy=acabado(0x484366,.37,.68),joint=acabado(0x262535,.52,.4)
  const edge=(z,y=0)=>[d*(10.85+1.67*(z/18)**2),14.44+2.3*Math.cos(z*.087)+y,z]
  for(let j=-6;j<6;j++){
   const z=j*3,a=edge(z),b=edge(z+3)
   const g=new T.PlaneGeometry(1,1,1,1),p=g.attributes.position
   const panel=[a,b,[d*22.65,13,z],[d*22.65,13,z+3]]
   for(let i=0;i<4;i++)p.setXYZ(i,...panel[i])
   g.computeVertexNormals()
   alloy.side=T.DoubleSide
   part(g,alloy)
   pole([d*22.65,13,z],a,.15,joint)
   pole(a,b,.21,joint)
   for(const h of [-.22,-1.15])pole(edge(z,h),edge(z+3,h),.066,neon)
   pole(edge(z,-.18),edge(z+1.5,-1.18),.075,alloy)
   pole(edge(z+1.5,-1.18),edge(z+3,-.18),.075,alloy)
   if(j%2===0){
    pole([d*22.65,0,z],[d*22.65,13,z],.22,joint)
    pole([d*22.65,9.2,z],edge(z,-1.13),.19,alloy)
    pole(edge(z,-1.28),edge(z+2,-1.28),.079,lampMat)
   }
  }
  pole([d*22.65,0,18],[d*22.65,13,18],.22,joint)
  pole([d*22.65,13,18],edge(18),.15,joint)
 }
 for(const side of [-1,1])({central:club,bahia:vela,andes:bosque,ciudad:urbano})[key](side)
}
