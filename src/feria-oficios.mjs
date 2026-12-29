// Cada instancia comparte la transmisión del vidrio. La pared del
// envase mide milímetros. La base y la boca absorben más que los flancos.
export function cristaleria(material,kind){
  const tone=[[.062,.39,.123],[.53,.151,.024],[.78,.855,.88],[.039,.27,.59]][kind]
  material.thickness=.009
  material.attenuationDistance=kind===2?.26:.048
  material.roughness=.082
  material.clearcoatRoughness=.051
  material.customProgramCacheKey=()=>'vidrio-caseta-2'
  material.onBeforeCompile=shader=>{
    shader.uniforms.tintBottle={value:tone}
    shader.vertexShader='varying vec3 glassPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      glassPoint=position;
    `)
    shader.fragmentShader='varying vec3 glassPoint; uniform vec3 tintBottle;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float heightGlass=glassPoint.y;
        float seam=1.-smoothstep(.0004,.0016,abs(glassPoint.x));
        float stripe=1.-smoothstep(.001,.004,abs(heightGlass-.231));
        roughnessFactor+=.12*seam+.19*stripe;
      `).replace('#include <opaque_fragment>',`
        // Luz de las bombillas reflejada en el hombro y reenviada a
        // través del borde grueso. El centro conserva la escena refractada.
        vec3 glassView=normalize(vViewPosition);
        float fresnel=pow(1.-clamp(dot(normal,glassView),0.,1.),2.);
        float shoulder=smoothstep(.139,.176,heightGlass)*(1.-smoothstep(.188,.212,heightGlass));
        float ring=1.-smoothstep(.001,.006,abs(heightGlass-.247));
        float heel=1.-smoothstep(.002,.036,heightGlass);
        float body=1.-smoothstep(.03,.24,heightGlass);
        vec3 reflection=reflect(-glassView,normal);
        float card=1.-smoothstep(.022,.16,abs(reflection.x+.56-.19*reflection.y));
        float light=1.-smoothstep(.035,.14,abs(reflection.x-.62+.12*reflection.y));
        // Attenuate the straight-through ray near the foot. Separate
        // highlights from the dark centre of the thicker green bottles.
        float row=.75+.25*cos(glassPoint.y*44.+reflection.y);
        vec3 glint=vec3(1.,.79,.47)*(.28*card+.15*light)*(.65+.35*reflection.z)*row;
        outgoingLight*=mix(vec3(.29),vec3(.81),tintBottle)*(1.-.51*heel);
        outgoingLight+=tintBottle*(.082+.24*shoulder+.43*fresnel+.34*ring+.064*body);
        outgoingLight+=glint+vec3(1.,.73,.35)*(.16*stripe+.039*seam+.124*ring);
        #include <opaque_fragment>
      `)
  }
}

// Escenografía de Feria Nocturna. Se inserta junto a la exportación original
// sin librerías globales adicionales. Un lote por geometría y acabado.
export function talleres(G,q,atracciones,objetos){
 const {PI,sin,cos,min,max}=Math
 const oro=0xd29a49,laton=0x9a5728,rojo=0x9a1720,crema=0xf7dc9d,verde=0x0f5853
 const tinta=0x1a2037,azul=0x14688d,grana=0x570e1a,acero=0x5a6375
 const quieto=matchMedia('(prefers-reduced-motion: reduce)').matches
 const puestos=Object.fromEntries(atracciones.map(a=>[a.id,a.group]))
 const dummy=new G.Object3D(),pal=new G.Color(),tandas=new Map(),moviles=[]
 const caja=new G.BoxGeometry(1,1,1),cil=new G.CylinderGeometry(1,1,1,20)
 const oval=new G.SphereGeometry(1,18,11),aro=new G.TorusGeometry(1,.066,8,32)
 const materiales=[
  new G.MeshStandardMaterial({roughness:.54,metalness:.078}),
  new G.MeshStandardMaterial({roughness:.292,metalness:.674}),
  new G.MeshBasicMaterial({color:new G.Color(2.4,1.93,1.55)})
 ]
 const escena=(p,x=0,y=0,z=0)=>{const o=new G.Group();o.position.set(x,y,z);p.add(o);return o}
 function pieza(p,g,c,x,y,z,a,b,h,rx=0,ry=0,rz=0,m=0){
  const id=p.id+':'+g.id+':'+m
  if(!tandas.has(id))tandas.set(id,{p,g,m,list:[]})
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(a,b,h);dummy.updateMatrix()
  tandas.get(id).list.push([dummy.matrix.clone(),c])
 }
 const tabla=(p,c,x,y,z,w,h,d,rot=0,m=0)=>pieza(p,caja,c,x,y,z,w,h,d,0,0,rot,m)
 const piedra=(p,c,x,y,z,a,b=a,d=a,m=0)=>pieza(p,oval,c,x,y,z,a,b,d,0,0,0,m)
 const rodaja=(p,c,x,y,z,r,d=.018,m=1)=>pieza(p,cil,c,x,y,z,r,d,r,PI/2,0,0,m)
 const borde=(p,c,x,y,z,r,plano=false)=>pieza(p,aro,c,x,y,z,r,r,r,plano?PI/2:0,0,0,1)
 function varilla(p,c,x1,y1,x2,y2,z,r=.009){
  tabla(p,c,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),r,r,Math.atan2(y2-y1,x2-x1),1)
 }
 function ruedas(p,x,y,z,r,n,speed){
  const a=escena(p,x,y,z)
  rodaja(a,laton,0,0,0,r*.94,r*.21);borde(a,oro,0,0,r*.119,r*.76)
  rodaja(a,acero,0,0,r*.089,r*.528,r*.11)
  for(let i=0;i<n;i++){
   const u=2*PI*i/n
   tabla(a,oro,r*cos(u),r*sin(u),0,r*.24,r*3.4/n,r*.18,u,1)
   if(i%2===0)tabla(a,laton,.36*r*cos(u),.36*r*sin(u),r*.155,r*.54,r*.092,.012,u,1)
  }
  rodaja(a,oro,0,0,r*.167,r*.204,r*.14);rodaja(a,tinta,0,0,r*.245,r*.089,r*.056)
  if(!quieto)moviles.push([p,()=>a.rotation.z=q.t*speed])
  return a
 }
 function marco(p,x,y,z,w,h,c=oro,espesor=.021){
  for(const sign of [-1,1]){
   tabla(p,c,x,y+sign*h/2,z,w+espesor,espesor,.021,0,1)
   tabla(p,c,x+sign*w/2,y,z,espesor,h,.021,0,1)
   for(const s of [-1,1])piedra(p,crema,x+sign*w/2,y+s*h/2,z+.014,espesor*.61,espesor*.61,.007,1)
  }
 }
 function pintura(p,x,y,z,w,h,paint,giro=0,lum=.14){
  const canvas=document.createElement('canvas')
  canvas.width=w/h<.86?384:1024
  canvas.height=Math.min(1400,Math.round(canvas.width*h/w))
  const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height
  ctx.textAlign='center';ctx.textBaseline='middle'
  paint(ctx,W,H)
  const map=new G.CanvasTexture(canvas)
  map.colorSpace=G.SRGBColorSpace;map.anisotropy=8
  const mat=new G.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:lum,roughness:.656,alphaTest:.32,side:G.DoubleSide})
  const o=new G.Mesh(new G.PlaneGeometry(w,h),mat)
  o.position.set(x,y,z);o.rotation.x=giro;o.receiveShadow=true;p.add(o)
  return o
 }
 function estrella(x,u,v,r,c,n=5){
  x.fillStyle=c;x.beginPath()
  for(let i=0;i<2*n;i++){
   const t=PI*i/n,r0=i%2?r*.478:r
   x.lineTo(u+sin(t)*r0,v-cos(t)*r0)
  }
  x.closePath();x.fill()
 }
 function placa(p,x,y,z,w,h,tipo,frase,letra='#ffdf91',giro=0){
  return pintura(p,x,y,z,w,h,(a,W,H)=>{
   const tono=a.createLinearGradient(0,0,0,H)
   tono.addColorStop(0,tipo);tono.addColorStop(1,'#220d1e')
   a.fillStyle=tono;a.fillRect(0,0,W,H)
   for(const d of [.042,.108]){
    a.lineWidth=H*(d<.1?.039:.011);a.strokeStyle=letra
    a.strokeRect(H*d,H*d,W-H*d*2,H-H*d*2)
   }
   for(const t of [-1,1])estrella(a,W/2+(W*.5-H*.36)*t,H/2,H*.159,letra,4)
   a.font=H*.485+'px Rye, serif'
   a.fillStyle='#160d0c';a.fillText(frase,W*.504,H*.56,W-H*1.15)
   a.fillStyle=letra;a.fillText(frase,W*.5,H*.517,W-H*1.15)
  },giro,.206)
 }
 function rayos(a,W,H,x,y,c,d,n=32){
  a.fillStyle=c;a.fillRect(0,0,W,H)
  a.fillStyle=d
  for(let i=0;i<n;i+=2){
   a.beginPath();a.moveTo(x,y)
   for(let j=i;j<=i+1;j++)a.lineTo(x+cos(2*PI*j/n)*(W+H),y+sin(2*PI*j/n)*(W+H))
   a.closePath();a.fill()
  }
 }
 const lados=[-1,1]
 // Aro-Botella. Corchos pintados, divisores de latón y dos vitrinas de premio.
 {
  const p=puestos.aros
  marco(p,0,.898,-1.691,.91,.058,oro,.008)
  for(let j=0;j<7;j++)piedra(p,oro,(j-3)*.118,.896,-1.681,.009,.009,.003,1)
  for(const s of lados){
   tabla(p,rojo,s*.568,.787,-2.03,.236,.037,.786)
   tabla(p,oro,s*.561,.826,-2.09,.064,.014,1.05,0,1)
   for(let j=0;j<5;j++){
    const x=s*(.647-.022*j)
    pieza(p,cil,j%2?oro:laton,x,.862,-1.659-j*.172,.011,.011,.011,0,0,0,1)
   }
   const x=s*1.376
   tabla(p,grana,x,1.275,-4.87,.786,1.523,.137)
   marco(p,x,1.275,-4.787,.756,1.48,oro,.029)
   pintura(p,x,1.281,-4.792,.684,1.391,(a,W,H)=>{
    rayos(a,W,H,W*.5,H*.456,s>0?'#246b66':'#8b202c',s>0?'#114847':'#621227',30)
    for(let j=0;j<9;j++)estrella(a,W*(.13+.733*(j%3)/2),H*(.161+Math.floor(j/3)*.318),W*.071,'#efb560',4)
    a.lineWidth=W*.038;a.strokeStyle='#f2b366'
    for(let j=0;j<3;j++){
     a.beginPath();a.ellipse(W*.5,H*(.383+.079*j),W*.35,W*.149,.3-.32*j,0,2*PI);a.stroke()
    }
    a.font=W*.217+'px Rye';a.fillStyle='#ffdda0'
    a.fillText(s>0?'Suerte':'Pulso',W*.5,H*.871,W*.73)
   })
   for(let i=0;i<6;i++)piedra(p,crema,x+s*.394,.68+.235*i,-4.751,.025,.025,.024,2)
  }
 }

 // Cajas de mecanismos para las tres filas de dianas. Los cojinetes
 // coinciden con los ejes de los blancos que se levantan y caen.
 {
  const p=puestos.dianas
  for(let row=0;row<3;row++){
   const y=1+.38*row,z=-3-.25*row
   tabla(p,oro,0,y-.052,z+.158,3.38,.009,.014,0,1)
   for(let i=0;i<5;i++){
    const x=-1.30+i*.65
    for(const s of lados){
     rodaja(p,laton,x+s*.059,y-.033,z+.156,.016,.017)
     rodaja(p,acero,x+s*.059,y-.033,z+.168,.009,.014)
    }
   }
   for(const sign of lados)tabla(p,oro,sign*1.682,y-.13,z+.162,.024,.216,.021,0,1)
  }
  for(const s of lados){
   ruedas(p,1.485*s,.698,-2.778,.137,16,s*.39)
   ruedas(p,1.286*s,.799,-2.758,.077,10,-s*.624)
  }
  pintura(p,0,.733,-2.84,2.32,.296,(a,W,H)=>{
   const premios=[['DIANA','10'],['PATO','20'],['ESTRELLA','50']]
   for(let i=0;i<3;i++){
    const u=(i+.5)*W/3
    a.fillStyle='#112d2e';a.fillRect(u-W*.148,H*.108,W*.296,H*.787)
    a.strokeStyle='#daa459';a.lineWidth=3;a.strokeRect(u-W*.146,H*.135,W*.292,H*.727)
    a.fillStyle='#efd795';a.font='44px Rye';a.fillText(premios[i][0],u-44,H*.51,169)
    a.fillStyle='#fff4c9';a.font='64px Rye';a.fillText(premios[i][1],u+88,H*.515)
   }
  })
  for(const j of [0,1]){
   const y=1.133+.38*j,z=-3.091-j*.25
   for(let i=0;i<13;i++){
    const x=-1.542+i*.257
    tabla(p,laton,x,y,z,.043,.043,.015,PI/4,1)
    piedra(p,crema,x,y,z+.019,.009,.009,.009,i%3===j?2:1)
   }
  }
 }
 // Patos. Frente del canal con olas serigrafiadas, boyas de corcho,
 // cadenas y dos reductores acoplados al sentido de desplazamiento.
 {
  const p=puestos.patitos
  pintura(p,0,.858,-2.554,3.54,.32,(a,W,H)=>{
   a.lineWidth=2.2
   for(let j=0;j<6;j++){
    a.strokeStyle=['#bc9b66','#f1d9aa','#3d8d9c'][j%3]
    a.beginPath()
    for(let i=0;i<W;i++)a.lineTo(i,H*(.205+.126*j)+6*sin(i*.042+j*.18))
    a.stroke()
   }
   for(const s of lados){
    const x=W/2+s*W*.287
    a.beginPath();a.arc(x,H/2,32,0,2*PI);a.fillStyle='#193750';a.fill()
    a.strokeStyle='#e5b977';a.lineWidth=3;a.stroke()
    estrella(a,x,H/2,25,'#ffce73')
   }
  })
  placa(p,0,.864,-2.538,1.229,.253,'#164359','LAGUNA')
  for(const sign of lados){
   ruedas(p,sign*1.45,.86,-2.531,.153,18,sign*.442)
   ruedas(p,sign*1.684,.841,-2.524,.081,10,-sign*.796)
   for(let i=0;i<9;i++)piedra(p,laton,sign*(.672+.076*i),.997,-2.545,.012,.012,.008,1)
   for(let i=0;i<2;i++){
    const y=1.459+.41*i,z=-3.047-i*.2
    borde(p,crema,sign*1.757,y,z,.079)
    rodaja(p,oro,sign*1.757,y,z,.043,.013)
    for(let j=0;j<18;j++)rodaja(p,laton,sign*(.057+j*.092),y-.068,z,.009,.012)
   }
  }
  const rifle=objetos.rifle
  for(const z of [-.698,-.43,-.286,-.195])pieza(rifle,cil,oro,0,.012,z,.0113,.01,.0113,PI/2,0,0,1)
  for(let i=0;i<5;i++)tabla(rifle,i%2?laton:oro,0,.029,-.035-i*.029,.031,.002,.004,0,1)
  tabla(rifle,oro,0,.036,-.716,.004,.005,.006,0,2)
  const danza=new G.Group()
  p.add(danza)
  const rings=[]
  for(let i=0;i<6;i++){
   const espuma=new G.Mesh(new G.TorusGeometry(1,.029,5,30),new G.MeshBasicMaterial({color:0xccebf2,opacity:.46,transparent:true,depthWrite:false}))
   espuma.rotation.x=PI/2;danza.add(espuma);rings.push(espuma)
  }
  const objetivos=objetos.patos.filter(a=>a.kind==='rubber')
  moviles.push([p,()=>{
   objetivos.forEach((a,i)=>{
    const m=rings[i],d=a.pivot.position,h=(q.t*1.65+i*.622)%1
    if(!m)return
    m.position.set(d.x-.057,1.064,d.z)
    m.scale.set(.106+h*.095,.049+h*.036,.066)
    m.material.opacity=.42*(1-h)
    m.visible=Math.abs(d.x)<1.635&&!a.hit
   })
  }])
 }
 // Tumbalatas. Teatrillo con cortinajes, tirantes, rosetones y letrero.
 {
  const p=puestos.latas
  for(const s of lados){
   const x=s*1.285
   for(let j=0;j<6;j++){
    const a=x+s*(j*.081)
    pieza(p,cil,j%2?grana:rojo,a,1.297,-2.743-.05*cos(j*4),.076,2.65,.104,0,0,0,0)
   }
   tabla(p,oro,x+s*.217,1.075,-2.56,.573,.077,.047,-s*.144,1)
   piedra(p,oro,x,1.044,-2.492,.076,.069,.027,1)
   for(let j=0;j<9;j++)varilla(p,oro,x-.011,1.041,x+.063*(j-4)/5,.843+j%3*.012,-2.485,.011)
   for(let j=0;j<9;j++){
    const u=j/8
    piedra(p,crema,s*(.065+1.132*u),1.975+.61*(u-.365)**2,-2.674,.028,.028,.018,2)
   }
   for(let j=0;j<4;j++){
    const a=j*.185
    varilla(p,oro,s*(.463+a),1.14,s*(.644+a),1.261,-2.891,.011)
    varilla(p,oro,s*(.464+a),1.125,s*(.644+a),1.026,-2.891,.011)
   }
   tabla(p,oro,s*.67,.886,-1.544,.038,.219,.022,0,1)
   for(const h of [.812,.969])rodaja(p,laton,s*.669,h,-1.524,.012,.009)
  }
  placa(p,0,.869,-1.533,.92,.153,'#78161b','10 POR LATA')
  pintura(p,0,1.999,-2.622,.666,.398,(a,W,H)=>{
   for(const i of [-1,0,1])estrella(a,W*.5+i*W*.321,H*(.49+.171*Math.abs(i)),W*(i?.137:.223),'#ffbd5c')
   estrella(a,W*.5,.49*H,W*.167,'#c94125');estrella(a,W*.5,.49*H,W*.103,'#ffe9ac')
  })
 }

 // Martillo. Bancada de cuñas, escala metálica y reloj mecánico conectado
 // al desplazamiento verdadero del patín. La aguja vuelve con la palanca.
 {
  const p=puestos.martillo,maza=objetos.maza
  for(const s of lados){
   for(const y of [.055,.235])tabla(p,oro,0,y,.908,1.41,.017,.018,0,1)
   tabla(p,laton,s*.689,.145,.905,.061,.279,.029,0,1)
   for(let j=0;j<7;j++)rodaja(p,oro,s*(.11+j*.094),.148,.918,.012,.012)
   tabla(p,acero,s*.45,.344,.184,.064,.022,.822,0,1)
   for(const v of [-.16,.521])pieza(p,cil,oro,s*.45,.361,v,.021,.018,.021,0,0,0,1)
   for(let i=0;i<84;i++){
    const r=i%7?.029:.069
    tabla(p,i%7?laton:crema,s*(.288-r/2),.409+i*.059,.012,r,.006,.006,0,1)
   }
   borde(maza,oro,0,.98,s*.111,.096)
   borde(maza,laton,0,.98,s*.144,.092)
   for(let i=0;i<10;i++){
    const u=i*PI*.2
    piedra(maza,laton,.072*cos(u),.98+.072*sin(u),s*.155,.005,.005,.004,1)
   }
  }
  for(let i=0;i<8;i++)borde(maza,i===0||i===7?oro:grana,0,.077+i*.037,0,.025,true)
  for(const z of [.398,.393])borde(p,z===.398?oro:laton,0,z,.62,z===.398?.139:.156,true)
  const reloj=escena(p,-.563,.764,.022)
  tabla(p,acero,-.45,.76,-.058,.35,.129,.065,0,1)
  rodaja(reloj,laton,0,0,0,.227,.09)
  borde(reloj,oro,0,0,.052,.209)
  pintura(reloj,0,0,.048,.403,.403,(a,W,H)=>{
   a.translate(W*.5,H*.5);a.fillStyle='#f4daa5';a.beginPath();a.arc(0,0,W*.494,0,PI*2);a.fill()
   a.lineWidth=22;a.strokeStyle='#971a26';a.beginPath();a.arc(0,0,W*.443,-.947,-.07);a.stroke()
   for(let i=0;i<=40;i++){
    const u=-2.04+4.08*i/40,r=i%5?W*.397:W*.359
    a.strokeStyle=i<31?'#352120':'#9c2226';a.lineWidth=i%5?5:13
    a.beginPath();a.moveTo(sin(u)*r,-cos(u)*r);a.lineTo(sin(u)*W*.447,-cos(u)*W*.447);a.stroke()
   }
   a.font='105px Rye';a.fillStyle='#541d1c';a.fillText('FUERZA',0,H*.23)
   a.font='123px Rye';a.fillText('0',-W*.268,H*.121);a.fillText('100',W*.287,H*.121,W*.181)
   estrella(a,0,-H*.232,82,'#a42325')
  })
  const aguja=escena(reloj,0,0,.066)
  tabla(aguja,rojo,0,.067,0,.013,.183,.009,0,1)
  rodaja(reloj,oro,0,0,.077,.023,.019)
  moviles.push([p,()=>aguja.rotation.z=2.04-4.08*min(1,max(0,(objetos.disco.position.y-.34)/5.11))])
 }
 // Látigo. La fijación del globo queda a la vista al estallar el látex.
 {
  const p=puestos.latigo
  marco(p,0,1.56,-1.694,3.394,1.58,oro,.014)
  for(let i=0;i<7;i++){
   for(let j=0;j<4;j++){
    const x=-1.42+i*.46+(j%2)*.12,y=1.03+j*.36
    pieza(p,aro,0xb68b4a,x,y,-1.724,.085,.085,.085,0,0,0,1)
    rodaja(p,laton,x,y,-1.715,.016,.021)
    for(const u of lados)tabla(p,crema,x+.044*u,y,-1.71,.035,.003,.003,0,1)
   }
  }
  for(let s of lados){
   for(let i=0;i<11;i++)rodaja(p,i%2?laton:oro,1.683*s,.891+i*.135,-1.675,.013,.012)
   const x=s*1.844
   tabla(p,verde,x,1.61,-1.799,.183,1.894,.093)
   marco(p,x,1.61,-1.725,.17,1.882,laton,.012)
   for(let i=0;i<8;i++){
    tabla(p,i%2?oro:rojo,x,.873+i*.212,-1.735,.093,.093,.015,PI/4,1)
    piedra(p,crema,x,.873+i*.212,-1.72,.023,.023,.018,2)
   }
  }
 }
 // Golpea al Topo. Aros esmaltados que se encienden por la salida real
 // de cada topo y detalles de latón en el mazo de espuma.
 {
  const p=puestos.topo,mazo=objetos.topo
  for(const s of lados){
   tabla(p,oro,s*.635,1.204,-1.431,.033,.523,.028,0,1)
   for(const y of [1.012,1.476])rodaja(p,laton,s*.634,y,-1.408,.015,.014)
   for(const x of [.406,.497,.57]){
    rodaja(p,laton,s*x,1.256,-1.413,.034,.016)
    piedra(p,crema,s*x,1.256,-1.395,.024,.024,.014,2)
   }
   for(let i=0;i<7;i++)piedra(p,laton,s*.613,.932,-1.294+.113*i,.008,.004,.008,1)
   pieza(mazo,aro,oro,s*.081,0,0,.076,.076,.076,0,PI/2,0,1)
  }
  marco(p,0,1.25,-1.375,.687,.239,oro,.014)
  for(const [i,a] of objetos.topos.entries()){
   const {x,z}=a.h
   const o=new G.Mesh(aro,new G.MeshBasicMaterial({color:0xffd77a,transparent:true,depthWrite:false}))
   o.scale.set(.104,.104,.104);o.rotation.x=PI/2;o.position.set(x,.931,-.95+z)
   p.add(o)
   moviles.push([p,()=>{
    o.visible=a.state!=='down'
    o.material.color.set(a.gold?0xffcc27:0x67ffd2)
    o.material.opacity=(a.gold?.92:.73)+(quieto?0:.08*cos(q.t*7+i))
   }])
  }
  pintura(p,0,.929,-.95,1.286,.909,(a,W,H)=>{
   for(const u of lados)for(const v of lados){
    estrella(a,W*(.5+.431*u),H*(.5+.411*v),29,'#962e29',8)
    estrella(a,W*(.5+.431*u),H*(.5+.411*v),17,'#efc565',8)
   }
   for(let i=0;i<9;i++){
    const x=W*(.5+(i%3-1)*.26438),y=H*(.5+(Math.floor(i/3)-1)*.297)
    for(let j=0;j<20;j++){
     const u=PI*j/10
     a.fillStyle=j%2?'#90332c':'#bb7639';a.beginPath()
     a.arc(x+W*.091*cos(u),y+W*.091*sin(u),j%5?2:4,0,2*PI);a.fill()
    }
   }
  },-PI/2)
 }
 // Canasta. Alas pintadas y un indicador de racha bajo el tablero.
 {
  const p=puestos.canasta
  for(const s of lados){
   const x=s*1.091
   pintura(p,x,1.908,-2.965,.816,1.719,(a,W,H)=>{
    rayos(a,W,H,W*.5,H*.45,'#771624','#992429',24)
    a.fillStyle='#0e3944';a.fillRect(0,H*.71,W,H*.29)
    a.font='125px Rye';a.fillStyle='#ffdf98';a.fillText(s>0?'CON ARO':'LIMPIA',W/2,H*.792,W*.793)
    a.font='140px Rye';a.fillText(s>0?'+2':'+3',W/2,H*.916,W*.54)
    for(const u of [-1,0,1])estrella(a,W*(.5+.252*u),H*(.133+.038*Math.abs(u)),W*(u?.092:.131),'#ffd899')
    const r=W*.338
    a.save();a.translate(W/2,H*.444);a.rotate(-.493*s)
    a.beginPath();a.arc(0,0,r,0,PI*2);a.fillStyle='#cd5621';a.fill()
    a.lineWidth=9;a.strokeStyle='#2d171a';a.stroke();a.clip()
    for(const v of lados){a.beginPath();a.arc(v*r*1.532,0,r*1.083,0,2*PI);a.stroke()}
    a.beginPath();a.moveTo(-r,0);a.lineTo(r,0);a.moveTo(0,-r);a.lineTo(0,r);a.stroke()
    a.restore()
   })
   marco(p,x,1.908,-2.943,.821,1.741,oro)
   for(let j=0;j<8;j++)piedra(p,crema,s*1.545,1.164+.211*j,-2.932,.021,.021,.015,2)
   for(const y of [1.991,2.504])rodaja(p,laton,s*.472,y,-2.913,.013,.013)
  }
  const luces=[]
  tabla(p,grana,0,1.312,-2.889,.946,.187,.081)
  marco(p,0,1.312,-2.835,.931,.179,oro,.014)
  for(const x of [-.29,0,.29]){
   rodaja(p,oro,x,1.312,-2.829,.069,.027)
   const m=new G.Mesh(oval,new G.MeshBasicMaterial({color:0x47151f}))
   m.position.set(x,1.312,-2.817);m.scale.set(.051,.051,.024)
   p.add(m);luces.push(m)
  }
  moviles.push([p,()=>{
   const n=objetos.racha()
   luces.forEach((m,i)=>n>i?m.material.color.setRGB(3.7,2.1,.44):m.material.color.set(0x472424))
  }])
 }
 for(const {p,g,m,list} of tandas.values()){
  const inst=new G.InstancedMesh(g,materiales[m],list.length)
  list.forEach(([mat,c],i)=>{inst.setMatrixAt(i,mat);inst.setColorAt(i,pal.set(c))})
  inst.receiveShadow=m!==2
  p.add(inst)
 }
 return ()=>{for(const [p,tick] of moviles)if(p.visible)tick()}
}
