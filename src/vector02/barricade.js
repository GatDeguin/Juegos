import * as T from 'three'
import {fracture,panelsOf} from './fracture.js'
import {geometry} from './plates.js'

// Acabado de la parte desprendible, del canto interior y de los herrajes.
const concrete=[.02,.92,0xc1b69e],steel=[.58,.46,0xabbbc3],alloy=[.42,.31,0xdadbd6]
const timber=[0,.81,0xd9af7a],polymer=[.04,.63,0x707784],glass=[.18,.14,0xa1f5ed]
const ink=0x101d26,zinc=0x95a5ab,bone=0xe5debf
// En orden de sector. Las tres últimas entradas pertenecen a Azoteas.
const stock=[
 [concrete,0x918d80,0xfab334], [alloy,0xc4c8bd,0xed652b], [steel,0x275261,0xfbc54a],
 [timber,0x94552e,0xd9a456], [steel,0x24546b,0xe7822b], [polymer,0x25303c,0xf8b028],
 [polymer,0x15616b,0x69b9b7], [steel,0xb2392d,bone], [alloy,0x495a68,0xb8c4bf],
 [steel,0x374652,0xff9938], [alloy,0x798696,0x93e0f0], [polymer,0x293442,0xd1692a],
 [concrete,0xb0a588,0xc3422c], [steel,0x1b6874,0xc1c4bc], [timber,0x854028,0xe7bf62],
 [timber,0x715039,0xc59045], [polymer,0x193662,bone], [glass,0x366679,0x7bcbd7],
 [timber,0x705637,0xf1ae39], [steel,0x417264,0xf28739], [alloy,0x344a5c,0x62e1db],
 [alloy,0xc0c6bc,0xe58b21], [steel,0x374255,0xe88841], [polymer,0xb74923,0xf2c34b],
 [steel,0x5c7280,0xce6032], [glass,0x102f40,0x60dbed], [alloy,0x3c4255,0xb16442],
 [alloy,0x2d3752,0x5df5d5], [steel,0x535779,0xe2b868], [glass,0x30265b,0xd28bff],
 [polymer,0xb95b24,bone], [steel,0x7d93a1,0x293948], [alloy,0x2a485f,0xe89354]
]

// Un único lote indexado por panel. Separar las normales de los cantos
// biselados evita que el brillo se extienda por todo el frente plano.
function panel({w,h,x:cx,z:cz},j,slot,paint,accent){
 const pos=[],rgb=[],idx=[],surface=[],uv=[]
 const mid=j===1,side=j===0?-1:1
 const color=new T.Color()
 function face(points,c,finish,gain=1){
  const n=pos.length/3
  color.setHex(c).multiplyScalar(gain)
  for(const [x,y,z] of points){
   pos.push(x,y-h*.5,z)
   uv.push(x+cx,y)
   rgb.push(color.r,color.g,color.b)
   surface.push(finish[0],finish[1],finish[2],z+cz)
  }
  for(let i=2;i<points.length;i++)idx.push(n,n+i-1,n+i)
 }
 const enamel=[.23,.42,0],chrome=[.78,.28,0],rubber=[.045,.73,0],lamp=[.08,.19,.83]
 // El plano de fractura está en z=0,1325. Los refuerzos llegan a 0,18.
 function solid(poly,z0,z1,c,mat,b=.003){
  const low=poly.map(([x,y])=>[x,y,z0])
  const lip=poly.map(([x,y])=>[x,y,z1-b])
  const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length,cy=poly.reduce((s,p)=>s+p[1],0)/poly.length
  const high=poly.map(([x,y])=>[x+(cx-x)*.055,y+(cy-y)*.055,z1])
  for(let i=0;i<poly.length;i++){
   const k=(i+1)%poly.length
   face([low[i],low[k],lip[k],lip[i]],c,mat,.72)
   face([lip[i],lip[k],high[k],high[i]],c,mat,1.18)
  }
  face(high,c,mat)
  face(low.reverse(),c,mat,.68)
 }
 // Posición relativa al panel. Radios y espesor de las fijaciones en metros.
 function strip(x,y,u,v,c,z=.148,mat=enamel,a=0,back=.129){
  const ca=Math.cos(a),sa=Math.sin(a),l=u*w*.5,r=v*h*.5
  // Con hojas estrechas las riostras diagonales pueden sobrepasar la
  // jamba. Acotar los cuatro vértices, incluso después del giro.
  const fit=Math.min(1,(.5-Math.abs(x))*w/(Math.abs(ca)*l+Math.abs(sa)*r),
    Math.min(y,1-y)*h/(Math.abs(sa)*l+Math.abs(ca)*r))
  solid([[-l,-r],[l,-r],[l,r],[-l,r]].map(([p,q])=>[x*w+(ca*p-sa*q)*fit,y*h+(sa*p+ca*q)*fit]),back,z,c,mat)
 }
 function disc(x,y,r,c,z=.157,mat=chrome,n=12){
  const radius=Math.min(r*w,Math.min(1-y,y)*h-.003,(.5-Math.abs(x))*w)
  solid(Array.from({length:n},(_,i)=>[x*w+radius*Math.cos(i*2*Math.PI/n),y*h+radius*Math.sin(i*2*Math.PI/n)]),.132,z,c,mat)
 }
 function rod(x,y,X,Y,t,c,z=.157,mat=enamel){
  const dx=(X-x)*w,dy=(Y-y)*h
  strip((x+X)*.5,(y+Y)*.5,Math.hypot(dx,dy)/w,t/h,c,z,mat,Math.atan2(dy,dx))
 }
 function rows(n,lo,hi,fn){for(let i=0;i<n;i++)fn(lo+(hi-lo)*(i+.5)/n,i)}
 function louvers(n,lo,hi,width=.7){
  strip(0,(lo+hi)/2,width+.055,hi-lo,ink,.14,rubber)
  rows(n,lo,hi,y=>strip(0,y,width,(hi-lo)*.57/n,zinc,.152,chrome))
 }
 function dial(y,r,c,spokes=0){
  r=Math.min(r,h*(slot===22?.17:slot===8?.237:slot===31?.27:.314)/w)
  disc(0,y,r,ink,.148,rubber,18)
  disc(0,y,r*.87,zinc,.154,chrome,18)
  disc(0,y,r*.72,c,.159,enamel,18)
  for(let k=0;k<spokes;k++){
   const a=2*Math.PI*k/spokes
   rod(0,y,r*.7*Math.cos(a),y+r*.7*w/h*Math.sin(a),r*w*.16,zinc,.167,chrome)
  }
  if(spokes)disc(0,y,r*.26,ink,.175)
 }
 function brace(c){
  for(const s of [-1,1])rod(-.405,.5-s*.324,.405,.5+s*.324,.062,c,s>0?.158:.148)
 }
 function stripe(y,c){
  strip(0,y,.98,.139,c,.15)
  rows(3,-.43,.43,x=>strip(x,y,.133,.138,ink,.156,rubber,-.42))
 }
 function drawers(n,c){
  rows(n,.13,.908,y=>{
   strip(0,y,.91,.73/n,c,.146)
   strip(0,y+.15/n,.53,.134/n,ink,.154,rubber)
   strip(0,y+.176/n,.49,.066/n,zinc,.164,chrome)
  })
 }
 // El armazón mantiene la silueta completa que usa el trazador incluso
 // cuando ya se abrieron fisuras en la cara desprendible.
 strip(0,.5,1,1,ink,.093,rubber,0,-.137)
 const [stockType]=stock[slot]
 const cap=stockType===timber?accent:stockType===concrete?paint:zinc
 strip(0,.955,.998,.09,cap,.15,stockType===timber?rubber:enamel,0,-.126)
 strip(0,.066,.998,.132,stockType===concrete?paint:ink,.155,rubber,0,-.129)
 for(const s of [-1,1]){
  strip(s*.469,.52,.06,.788,stockType===timber?accent:ink,.143,rubber,0,.081)
  disc(s*.385,.069,.034,zinc,.166,chrome,6)
 }
 // Nariz del carril a cota constante entre hojas de distinta altura.
 // Los tramos viajan con cada panel y se separan al romper la cobertura.
 if(stockType!==timber){
  const rail=.038/h
  strip(0,rail,.999,.055/h,0x354755,.169,chrome,0,.141)
  strip(0,.011/h,.996,.022/h,ink,.171,rubber,0,.118)
  strip(0,.06/h,.996,.009/h,zinc,.173,chrome,0,.159)
  for(const a of [-1,1]){
   strip(a*.429,.064/h,.119,.121/h,0x50616b,.175,chrome,0,.124)
   strip(a*.429,.114/h,.116,.016/h,ink,.178,rubber,0,.163)
   disc(a*.432,.058/h,.032,zinc,.18,chrome,6)
  }
 }
 switch(slot){
  case 0: // Módulos de borde de vía, asa de izado y placa retrorreflectante.
   stripe(.786,accent)
   strip(0,.195,.99,.14,paint,.18,rubber)
   strip(0,.255,.99,.024,zinc,.181,chrome)
   strip(0,.84,.969,.013,bone,.161)
   for(const s of [-1,1]){
    disc(s*.3,.48,.063,0x6a645d,.144,rubber)
    disc(s*.3,.48,.046,ink,.15,rubber)
    disc(s*.3,.48,.027,zinc,.157,chrome,6)
    strip(s*.422,.49,.033,.42,0x625c55,.145,rubber)
   }
   if(mid){
    strip(0,.51,.344,.19,ink,.147,rubber)
    strip(0,.55,.283,.032,bone,.157)
    for(let i=0;i<3;i++)strip(-.101+i*.092,.478,.055,.047,i===1?accent:zinc,.154)
   }else strip(side*.364,.593,.07,.146,side===1?0xd74823:bone,.157,chrome)
   break
  case 1: // Hojas de puerta con ventanillas y junta de goma.
   // El módulo central tiene el mecanismo de cierre y la hoja
   // exterior conserva la ventanilla de inspección.
   if(mid){
    strip(0,.678,.739,.347,0x334855,.148,chrome)
    louvers(5,.551,.799,.569)
    strip(0,.418,.313,.084,ink,.153,rubber)
    strip(0,.427,.246,.029,zinc,.171,chrome)
   }else{
    strip(0,.689,.758,.356,0x455c68,.149,chrome)
    strip(0,.69,.718,.334,ink,.155,rubber)
    strip(0,.69,.617,.272,0x19405a,.157,[.32,.16,.116])
    strip(0,.772,.61,.019,0x7c9eac,.159,chrome)
    if(h>1.16)strip(side*.087,.69,.019,.272,zinc,.16,chrome)
   }
   strip(0,.278,.972,.119,accent)
   strip(0,.336,.969,.017,bone,.152)
   strip(side*.399,.52,.082,.82,ink,.162,rubber)
   for(const y of [.198,.49,.875]){
    strip(side*.403,y,.145,.051,0x596674,.17,chrome)
    disc(side*.373,y,.021,bone,.177,chrome,6)
   }
   if(!mid)strip(-side*.344,.393,.081,.077,side<0?0x698392:0x9a6638,.159,chrome)
   break
  case 2: // Armario de señalización ferroviaria.
   if(mid)for(let k=0;k<3;k++){
   const radius=Math.min(.156,.104*h/w)
   disc(0,.283+k*.225,radius,ink,.154)
   disc(0,.283+k*.225,radius*.69,k===1?accent:0x48625c,.161,k===1?lamp:chrome)
   }
   else{louvers(5,.19,.54);strip(0,.79,.74,.099,accent)}
   break
  case 3: // Cajón clavado de carga.
   rows(5,.127,.897,y=>strip(0,y,.88,.014,ink,.14))
   brace(accent)
   for(const s of [-1,1])strip(s*.414,.52,.113,.828,accent,.166)
   break
  case 4: // Celosía del puente.
   for(const s of [-1,1])rod(0,mid?.83:.17,s*.37,mid?.17:.83,.096,accent)
   strip(0,.88,.99,.092,zinc,.17,chrome)
   break
  case 5: // Tope elástico de maniobras.
   rows(5,-.45,.45,x=>strip(x,.49,.129,.688,ink,.163,rubber))
   stripe(.849,accent);dial(.46,.324,ink,4)
   break
  case 6: // Respaldos y apoyacabezas.
   strip(0,.794,.82,.246,accent,.175,rubber)
   rows(4,-.393,.393,x=>strip(x,.435,.173,.381,paint,.162,rubber))
   strip(0,.178,.84,.103,accent,.17,rubber)
   break
  case 7: // Freno neumático y caños de presión.
   if(mid)dial(.53,.371,ink,5)
   else for(const s of [-1,1]){
    strip(s*.213,.5,.14,.79,zinc,.153,chrome)
    for(const y of [.23,.72])strip(s*.213,y,.219,.077,accent,.166)
   }
   break
  case 8: // Mamparo estanco con ojos de buey.
   dial(.661,.26,0x163240);louvers(3,.194,.381)
   break
  case 9:{ // Una hoja de cierre entre dos mordazas de distinto sentido.
   const r=Math.min(.167,.235*h/w)
   if(mid){
    brace(accent)
    disc(0,.5,r,ink,.161,rubber,18)
    disc(0,.5,r*.86,zinc,.165,chrome,18)
    disc(0,.5,r*.64,0x375051,.17,chrome,12)
    rod(-.064,.5,.064,.5,.035,accent,.178)
    for(const s of [-1,1])strip(s*.383,.51,.032,.697,zinc,.142,chrome)
   }else{
    for(const s of [-1,1]){
     rod(-side*.334,.5+s*.331,side*.197,.5,.082,zinc,.151,chrome)
     rod(-side*.334,.5+s*.331,side*.197,.5,.038,accent,.16)
     disc(-side*.334,.5+s*.331,.047,ink,.167,rubber,10)
     disc(-side*.334,.5+s*.331,.03,zinc,.173,chrome,6)
    }
    strip(side*.269,.5,.131,.71,0x66757a,.15,chrome)
    strip(side*.24,.5,.244,.224,0x162836,.163,rubber)
    disc(side*.211,.5,r*.55,accent,.17,chrome,10)
    disc(side*.211,.5,r*.32,ink,.177,chrome,6)
   }
   break
  }
  case 10: // Placas hexagonales del blindado.
   for(const y of [.31,.673]){
    const radius=Math.min(.278,.169*h/w)
    disc(0,y,radius,ink,.149,rubber,6)
    disc(0,y,radius*.791,accent,.159,chrome,6)
    disc(0,y,radius*.432,paint,.17,enamel,6)
   }
   break
  case 11: // Fuelle de desacople.
   rows(6,.14,.89,y=>strip(0,y,.893,.088,ink,.172,rubber))
   strip(0,.511,.985,.107,accent,.18)
   break
  case 12: // Bolardos de la explanada.
   for(const y of [.59,.821])strip(0,y,.997,.099,accent,.15)
   strip(0,.19,.99,.16,paint,.176,rubber)
   break
  case 13: drawers(4,paint);break // Carro de herramientas.
  case 14: // Frente del mostrador de madera.
   rows(6,-.46,.46,x=>strip(x,.5,.088,.731,paint,.162,rubber))
   strip(0,.851,.99,.078,accent,.173,chrome)
   break
  case 15: drawers(2,paint)
   for(const y of [.246,.635])strip(0,y,.32,.081,bone,.151)
   break
  case 16: // Escudo policial con visor.
   strip(0,.736,.867,.147,ink,.16,rubber)
   strip(0,.736,.72,.065,zinc,.167,chrome)
   rows(5,-.475,.475,(x,i)=>strip(x,.341,.188,.1,(i+j)%2?accent:ink))
   break
  case 17: // Vidrio blindado esmerilado.
   rows(3,.479,.619,y=>strip(0,y,.951,.025,accent))
   for(const s of [-1,1])strip(s*.404,.511,.079,.818,zinc,.161,chrome)
   break
  case 18: // Cajón marinero cinchado.
   rows(6,.13,.914,y=>strip(0,y,.9,.023,ink,.142))
   for(const s of [-1,1]){
    strip(s*.295,.515,.106,.855,accent,.159)
    strip(s*.295,.398,.163,.113,zinc,.167,chrome)
   }
   break
  case 19: louvers(8,.163,.854);strip(.32,.5,.079,.812,accent,.165);break
  case 20: // Repetidor con antenas impresas.
   rows(5,-.395,.395,(x,i)=>strip(x,.454,.081,.555-Math.abs(2-i)*.134,accent,.16,i===2?lamp:chrome))
   strip(0,.813,.69,.045,zinc)
   break
  case 21: // Rodillos del transportador.
   rows(5,-.428,.428,x=>strip(x,.5,.131,.716,zinc,.174,chrome))
   stripe(.827,accent);break
  case 22: // Bobinas de carga.
   for(const y of [.31,.677])dial(y,.254,accent,6)
   break
  case 23: // Parada de emergencia con pulsador central.
   if(mid){
    const radius=Math.min(.394,.332*h/w)
    disc(0,.53,radius,accent);disc(0,.53,radius*.63,0xae2820,.178,rubber)
   }
   else stripe(.529,accent)
   break
  case 24: // Persiana reforzada.
   rows(6,.133,.904,y=>strip(0,y,.941,.101,paint,.163,chrome))
   rod(-.39*side,.741,.39*side,.26,.072,accent,.179)
   break
  case 25: // Monitores de operaciones con telemetría.
   strip(0,.634,.875,.44,ink,.144)
   rows(7,-.351,.351,(x,i)=>{
    const size=.075+.187*Math.abs(Math.cos(i*.71+j))
    strip(x,.474+size*.5,.058,size,accent,.153,lamp)
   })
   louvers(2,.171,.331)
   break
  case 26: // Disipadores de cobre.
   rows(6,-.422,.422,x=>strip(x,.525,.087,.675,accent,.173,chrome))
   for(const y of [.214,.79])strip(0,y,.969,.059,ink,.179)
   break
  case 27: // Bus de control.
   for(const s of [-1,1]){
    strip(s*.271,.529,.077,.75,accent,.146,lamp)
    rod(s*.261,.661,0,.495,.042,zinc)
   }
   disc(0,.491,.135,accent,.167,lamp,8)
   break
  case 28: // Bandejas de memoria.
   if(mid){
    louvers(6,.17,.474,.776)
    strip(0,.665,.836,.314,0x34415b,.146)
    strip(0,.665,.697,.214,ink,.154,rubber)
    rows(8,-.32,.32,(x,i)=>strip(x,.686,.042,.083,i===2?accent:0x7dbdcc,.167,i%3===0?lamp:enamel))
    strip(0,.609,.38,.015,zinc,.166)
   }else{
    drawers(5,0x27364d)
    rows(5,.13,.908,(y,i)=>{
     strip(-.358,y,.058,.03,(i+side)%3?accent:0x583342,.17,lamp)
     strip(.363,y,.074,.047,zinc,.159,chrome)
     strip(.363,y,.035,.025,ink,.167,rubber)
    })
   }
   break
  case 29: // Acumuladores concéntricos del núcleo.
   dial(.524,mid?.361:.281,accent,8)
   for(const y of [.221,.818])strip(0,y,.62,.034,accent,.145,lamp)
   break
  case 30: // Bloque de balizamiento de helipuerto.
   for(const y of [.24,.61])for(const s of [-1,1])rod(s*.388,y,0,y+.211,.078,accent)
   break
  case 31: // Extractores de cubierta.
   dial(.501,.407,ink,9);louvers(2,.792,.89)
   break
  case 32: // Antena de microondas y sus soportes.
   for(const s of [-1,1])rod(s*.325,.163,0,.575,.057,zinc)
   dial(.621,.338,accent);disc(0,.621,Math.min(.117,.105*h/w),ink,.175)
   break
 }
 // Integrar el herraje en el lote del bastidor. Mantiene la misma
 // trayectoria al caer la hoja, sin sobresalir de su volumen de impacto.
 function fit(id,width,height,y,z,available){
  const part=geometry(id),{position,color,finish}=part.attributes
  const scale=Math.min(id==='valve'?.775:id==='latch'?.966:1,available*w/width,(y>.5?.078:.113)*h/height)
  const start=pos.length/3
  for(let i=0;i<position.count;i++){
   const x=position.getX(i)*scale,v=y*h+position.getY(i)*scale,d=z+position.getZ(i)*scale
   pos.push(x,v-h*.5,d);uv.push(x+cx,v)
   rgb.push(color.getX(i),color.getY(i),color.getZ(i))
   surface.push(finish.getY(i),finish.getX(i),Math.min(.84,finish.getZ(i)),d+cz)
  }
  for(const index of part.index.array)idx.push(start+index)
 }
 if([0,2,4,7,8,9,10,12,16,18,19,21,22,24,26,30,31].includes(slot))
  fit('splice',.374,.066,.955,.149,.905)
 if([2,7,10,20,21,23,24,25,26,27,28,29,31,32].includes(slot))
  fit('valve',.25,.087,.066,.154,.66)
 else if(stockType===timber||stockType===polymer||slot===1)
  fit('latch',.154,.087,.066,.154,.65)
 else fit('lifter',.368,.085,.066,.154,.67)
 const g=new T.BufferGeometry()
 g.setIndex(idx)
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('finish',new T.Float32BufferAttribute(surface,4))
 for(const [key,data] of [['position',pos],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
 g.computeVertexNormals()
 return g
}

// Una sola pasada para el contacto de todos los pies. El degradado sigue
// los retranqueos de la planta y pierde densidad al despegar el bastidor.
function footprint(panels){
 const position=[],color=[],index=[]
 for(const {x,z,w} of panels){
  const base=position.length/3
  for(const [inset,opacity] of [[-.008,.95],[.079,.52],[.292,0]]){
   for(const [sx,sz] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
    position.push(x+sx*(w*.5+inset),.012,z+sz*(.145+inset))
    color.push(.001,.002,.005,opacity)
   }
  }
  index.push(base,base+1,base+2,base,base+2,base+3)
  for(let i=0;i<8;i++){
   const a=base+i,b=a+(i%4===3?-3:1)
   index.push(a,a+4,b+4,a,b+4,b)
  }
 }
 const g=new T.BufferGeometry()
 g.setIndex(index)
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('color',new T.Float32BufferAttribute(color,4))
 const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false})
 const shade=new T.Mesh(g,m)
 shade.name='Apoyo'
 shade.raycast=()=>{}
 return shade
}

export function barricade(parent,b,weather){
 const body=new T.Group(),slot=b.slot??0,panels=panelsOf(b)
 const [[metalness,roughness,cut],paint,accent]=stock[slot]
 const mat=new T.MeshStandardMaterial({vertexColors:true})
 const strike=new T.Vector4(0,0,0,0)
 mat.onBeforeCompile=s=>{
  s.uniforms.vzStrike={value:strike}
  s.uniforms.vzWeather={value:weather}
  s.uniforms.vzOffset={value:new T.Vector2(b.x*.29,b.z*.53)}
  s.vertexShader='attribute vec4 finish; varying vec3 coat,platePos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoat=finish.xyz;platePos=vec3(uv,finish.w);')
  s.fragmentShader='varying vec3 coat,platePos; uniform vec4 vzStrike;uniform sampler2D vzWeather;uniform vec2 vzOffset;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 delta=platePos-vzStrike.xyz;
     delta.z=max(0.,abs(delta.z)-.039);
     float radius=length(delta);
     float scar=(1.-smoothstep(.019,.121,radius))*vzStrike.w;
     float lip=(1.-smoothstep(.001,.019,abs(radius-.04)))*vzStrike.w;
     diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.92*scar),vec3(.56,.55,.51),lip*.85);
     vec2 patchUV=platePos.xy+vzOffset;
     vec4 pits=texture2D(vzWeather,patchUV*1.36);
     vec4 swipe=texture2D(vzWeather,vec2(patchUV.x*.37+patchUV.y*.144,patchUV.y*5.3));
     float grease=smoothstep(.43,.76,pits.a+.25*(swipe.a-.5));
     float scuff=smoothstep(.64,.8,.27*pits.a+.61*swipe.a+.19*pits.b)*smoothstep(.07,.25,coat.x)*(1.-scar);
     diffuseColor.rgb*=mix(.55,1.,smoothstep(.0,.31,platePos.y))*(1.07-.31*grease+.23*(pits.b-.5));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.47,.44,.39),scuff*.69);`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(clamp(coat.y+.17*grease-.123*scuff+.08*(swipe.a-.5),.17,.94),.87,scar);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=coat.x;')
   .replace('#include <emissivemap_fragment>',`
    vec3 ref=reflect(-normalize(vViewPosition),normalize(normal+vec3((pits.xy-.5)*.044,0.)));
    float sheen=exp(-29.*abs(ref.y+.18*ref.x-.385));
    vec3 lamps=vec3(.22,.32,.41)*(.18+sheen)+vec3(.17,.1,.05)*smoothstep(.35,.88,-ref.y);
    totalEmissiveRadiance+=(diffuseColor.rgb*coat.z+coat.x*lamps)*(1.-scar);`)
 }
 const slabs=[]
 // Reservar la válvula, el pulsador o el indicador para la hoja más
 // próxima al centro. En caso de empate, usar la de mayor superficie.
 const main=panels.reduce((a,p)=>Math.abs(a.x)-a.w*a.h*.07<=Math.abs(p.x)-p.w*p.h*.07?a:p)
 for(const p of panels){
  const role=p===main?1:p.x<main.x?0:2
  const slab=new T.Mesh(panel(p,role,slot,paint,accent),mat)
  slab.geometry.computeBoundingBox()
  slab.receiveShadow=true
  slabs.push({slab,pivot:p.h*.5,x:p.x,z:p.z,w:p.w})
  body.add(slab)
 }
 body.position.set(b.x,b.base??0,b.z)
 parent.add(body)
 const plate=fracture(body,b,{metalness,roughness,cut,paint,weather})
 const shadow=footprint(panels)
 body.add(shadow)
 function update(b,reduced=false){
  body.position.y=b.base??0
  body.visible=body.position.y> -b.height
  if(b.retract!=null)return
  const r=b.hp?0:Math.min(1,b.breakAge/.94),d=1-b.hp/b.max
  shadow.material.opacity=1-T.MathUtils.smoothstep(r,0,.27)
  shadow.visible=shadow.material.opacity>0
  strike.set(b.hitX??0,b.hitY??0,b.hitZ??.14,d>0&&b.hitX!=null?1:0)
  for(let j=0;j<slabs.length;j++){
   const {slab,pivot,x,z,w}=slabs[j],s=panels.length>1?2*j/(panels.length-1)-1:0
   slab.visible=r<1
   const fly=r*(reduced?.18:1)
   slab.position.set(x*(1+fly*.65),pivot+fly*(1.49+s*.23)-r*r*5,z+fly*.45-.023*d)
   slab.rotation.set(-Math.min(Math.PI/2,r*3.5)+d*.042,s*fly,Math.min(.37,fly)*s)
   slab.scale.y=1-Math.max(0,(r-.73)/.27)
   if(!r&&d){
    // Al ceder la chapa, los extremos que mandan en la proyección son
    // la arista trasera superior (-137 mm) y el pie delantero (+152 mm).
    // Comprimir la junta para conservar la altura exacta del trazador.
    const tilt=slab.rotation.x,drop=Math.sin(tilt)
    slab.scale.y=(1-.289*drop/(pivot*2))/Math.cos(tilt)
    slab.position.y+=.0075*drop
   }else if(slab.visible&&r){
    // Proyección del volumen local sobre la normal del piso. Incluye
    // tanto el giro lateral como el espesor trasero del bastidor.
    slab.updateMatrix()
    const e=slab.matrix.elements,{min,max}=slab.geometry.boundingBox
    const bottom=Math.abs(e[1])*w*.5+Math.abs(e[5])*pivot-Math.min(e[9]*min.z,e[9]*max.z)
    slab.position.y=Math.max(bottom,slab.position.y)
   }
  }
  plate.update(b,reduced)
 }
 update(b)
 return {body,slabs,update,dispose(){
  body.removeFromParent()
  shadow.geometry.dispose();shadow.material.dispose()
  plate.dispose();mat.dispose()
  for(const {slab} of slabs)slab.geometry.dispose()
 }}
}
