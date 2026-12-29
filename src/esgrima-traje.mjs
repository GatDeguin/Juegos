// La sala original utiliza Three r170 en un bundle cerrado. La función se
// incluye allí con sus objetos de escena y las articulaciones de su propia IK.
export function traje(T,opponent,player){
 const {sin,cos,PI,abs,exp,max,min}=Math,tau=2*PI
 const metal=(color,metalness=.72,roughness=.31)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const trim=metal(0x142c49,.15,.58),gilt=metal(0xe9b35b),joint=metal(0x68788b,.56,.26)
 const black=metal(0x16181c,.15,.68)
 const v=(x,y,z)=>new T.Vector3(x,y,z)
 const fade=(x,a,b)=>{const f=max(0,min(1,(x-a)/(b-a)));return f*f*(3-2*f)}
 function attach(parent,geometry,material,x=0,y=0,z=0){
  const obj=new T.Mesh(geometry,material)
  obj.position.set(x,y,z);obj.receiveShadow=true;parent.add(obj)
  return obj
 }
 const tube=(parent,points,mat,r=.0016,closed=false,segments=40)=>attach(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),segments,r,6,closed),mat)
 function loop(parent,radius,width,y,mat,z=0,sy=1){
  const t=attach(parent,new T.TorusGeometry(radius,width,6,48),mat,0,y,z)
  t.rotation.x=PI/2;t.scale.y=sy
  return t
 }
 const woven=opponent.M.white.clone()
 woven.vertexColors=true;woven.roughness=.79;woven.sheen=.44
 woven.color.set(0xdeddd7)
 woven.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 tramaUV;\n'+s.vertexShader.replace('#include <uv_vertex>',
    '#include <uv_vertex>\ntramaUV=uv;')
  s.fragmentShader='varying vec2 tramaUV;\n'+s.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       vec2 thread=tramaUV*vec2(86.,124.);
       float grain=cos(6.283*thread.x)*sin(6.283*thread.y)
           *(1.-smoothstep(.24,.6,length(fwidth(thread))));
       roughnessFactor=clamp(roughnessFactor+grain*.13,.49,.96);
       diffuseColor.rgb*=1.+grain*.094;`)
 }
 const socks=opponent.M.sock.clone()
 socks.vertexColors=true;socks.color.set(0xe9edf0)
 const silver=opponent.M.lame.clone()
 silver.vertexColors=true;silver.color.set(0x97adbf);silver.metalness=.74
 silver.roughness=.65;silver.normalScale.set(.72,.72)
 const warm=opponent.M.glove.clone()
 warm.vertexColors=true;warm.color.set(0xdbc9b5);warm.clearcoat=.045
 warm.roughness=.71;warm.normalScale.set(.74,.74)
 const leather=warm.clone();leather.vertexColors=false
 const n=44
 // La sección de la prenda es elíptica y cambia en los puntos de apoyo.
 // Las pinzas siguen la dirección de la tensión, sin modificar el esqueleto.
 function cut(obj,material,rows,form,tint=()=>1){
  const pos=[],uv=[],index=[],color=[]
  for(let j=0;j<rows.length;j++){
   const [y,x,z=x,cx=0,cz=0]=rows[j]
   for(let i=0;i<=n;i++){
    const a=tau*i/n,t=j/(rows.length-1)
    const [r,dy=0]=form(y,a,t)
    const point=v(cx+(x+r)*sin(a),y+dy,cz+(z+r)*cos(a))
    pos.push(point.x,point.y,point.z)
    uv.push(i/n,.15+2.37*y)
    const val=tint(y,a,t)
    if(Array.isArray(val))color.push(...val)
    else{const k=val*(1+min(.059,r*9));color.push(k,k,k)}
    if(i&&j){const b=j*(n+1)+i;index.push(b-n-2,b-n-1,b-1,b-1,b-n-1,b)}
   }
  }
  const g=new T.BufferGeometry()
  for(const [name,values,k] of [['position',pos,3],['color',color,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(values,k))
  g.setIndex(index);smoothSeam(g)
  obj.geometry=g;obj.material=material
 }
 function smoothSeam(g){
  g.computeVertexNormals()
  const normal=g.attributes.normal,bisect=v()
  for(let k=0;k<normal.count/(n+1);k++){
   const a=k*(n+1)
   bisect.fromBufferAttribute(normal,a).add(v().fromBufferAttribute(normal,a+n)).normalize()
   for(const i of [a,a+n])normal.setXYZ(i,bisect.x,bisect.y,bisect.z)
  }
 }
 function badgeAtlas(){
  const c=document.createElement('canvas')
  c.width=c.height=384
  const ctx=c.getContext('2d')
  ctx.translate(192,180)
  const path=(s,color)=>{
   ctx.save();ctx.scale(s,s);ctx.fillStyle=color;ctx.beginPath()
   ctx.moveTo(0,-155);ctx.quadraticCurveTo(64,-128,143,-125);ctx.lineTo(131,13)
   ctx.quadraticCurveTo(123,117,0,182);ctx.quadraticCurveTo(-123,117,-131,13)
   ctx.lineTo(-143,-125);ctx.closePath();ctx.fill();ctx.restore()
  }
  path(1,'#142537');path(.97,'#dab372');path(.919,'#142d48');path(.85,'#ddc08c');path(.83,'#102841')
  ctx.fillStyle='#fff2c9';ctx.textAlign='center';ctx.font='bold 80px Georgia,serif';ctx.fillText('S A',0,-22)
  for(let side of [-1,1]){
   ctx.save();ctx.scale(side,1);ctx.translate(0,58);ctx.rotate(.75)
   ctx.beginPath();ctx.moveTo(0,-83);ctx.lineTo(-4,53);ctx.lineTo(4,53);ctx.fill()
   ctx.beginPath();ctx.arc(0,48,19,0,PI);ctx.fill()
   ctx.fillRect(-4,60,8,32);ctx.restore()
  }
  ctx.globalAlpha=.18;ctx.fillStyle='#826036'
  for(let i=-113;i<129;i+=3)ctx.fillRect(-97,i,194,1)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshStandardMaterial({map,alphaTest:.44,roughness:.67,side:T.DoubleSide})
 }
 const badge=badgeAtlas()
 const rows=[[-.058,.12,.1],[-.047,.154,.111],[-.036,.174,.114],[-.019,.176,.118],[.006,.168,.118],[.029,.163,.113],[.044,.164,.114],[.067,.16,.111],[.086,.163,.114],[.109,.162,.112],[.125,.165,.116],[.155,.168,.117],[.188,.176,.124],[.224,.185,.132],[.263,.191,.138],[.298,.198,.144],[.33,.202,.144],[.352,.204,.141],[.37,.202,.136],[.393,.196,.129],[.417,.188,.114],[.435,.174,.104],[.458,.139,.099],[.471,.1,.087],[.481,.07,.073]]
 const stitch=(y,a,t)=>[.0031*sin(7*a+16*y)+.0036*sin(130*y+4*cos(3*a+y*13))*exp(-((y-.07)**2)/.016)+.002*cos(3*a-y*20),.0017*cos(a*5+13*t)]
 const marks=(y,a)=>y<-.037||y>.465?.6:(y<-.017?[.25,.32,.41]:1+.047*sin(a*31))
 // El lamé es independiente del blanco de la chaquetilla y sigue respirando.
 cut(opponent.m.lame,silver,rows,stitch,marks)
 // Guardar la camiseta y la parte alta del pantalón bajo la malla tejida.
 opponent.m.torso.geometry.scale(.904,1,.845)
 const hip=opponent.m.pelvis.geometry
 for(let i=0;i<hip.attributes.position.count;i++){
  const p=hip.attributes.position,k=fade(p.getY(i),-.12,.043)
  p.setX(i,p.getX(i)*(1-.24*k));p.setZ(i,p.getZ(i)*(1-.31*k))
 }
 hip.computeVertexNormals()
 const chest=opponent.m.lame
 for(let side of [-1,1]){
  const line=rows.slice(1,-1).map(([y,x,z])=>{
   const a=PI+side*(.9+.21*sin(6*y)+.24*fade(y,.31,.45))
   const r=stitch(y,a,.5)[0]+.0018
   return v((x+r)*sin(a),y,(z+r)*cos(a))
  })
  tube(chest,line,joint,.0021)
 }
 const zip=rows.slice(1,-1).map(([y,x,z])=>{
  const a=PI-.42-.35*fade(y,.21,.45),r=stitch(y,a,.5)[0]+.002
  return v((x+r)*sin(a),y,(z+r)*cos(a))
 })
 tube(chest,zip,trim,.004)
 tube(chest,zip.map(q=>q.clone().add(v(.002,0,-.002))),joint,.002)
 const plate=attach(chest,new T.PlaneGeometry(.069,.079,8,1),badge,.071,.345,-.14)
 plate.rotation.y=PI-.25;plate.rotation.x=-.16
 loop(chest,.169,.003,.008,trim,0,.71)
 loop(chest,.17,.0013,.014,gilt,0,.704)
 const mask=opponent.mask,grille=mask.children[1]
 // La careta comprime el canto junto al babero y marca una arista sobre
 // la nariz. Construir los vivos a partir de ese mismo borde evita que
 // se despeguen de la rejilla al cambiar de guardia.
 const grid=grille.geometry.clone(),gp=grid.attributes.position
 const cols=grid.parameters.widthSegments+1, last=gp.count-cols
 for(let i=0;i<gp.count;i++){
  const x=gp.getX(i),y=gp.getY(i),z=gp.getZ(i)
  const visor=1-fade(abs(y),.044,.130)
  gp.setXYZ(i,x*(1+.09*visor-.11*fade(-y,.04,.134)),y,
    z-(.011*Math.pow(1-fade(abs(x),0,.093),1.25)+.006)*visor)
 }
 grid.computeVertexNormals()
 grille.geometry=grid
 const backing=attach(mask,grid,metal(0x0c1726,.15,.73),0,0,.003)
 backing.scale.setScalar(.99)
 grille.material.roughness=.51
 // Una segunda trama oblicua permite leer los hilos de la careta de cerca.
 const weave=document.createElement('canvas');weave.width=weave.height=512
 const pen=weave.getContext('2d')
 pen.fillStyle='#060b10';pen.fillRect(0,0,512,512)
 for(let k=-32;k<=64;k++){
  const x=k*16
  for(const side of [-1,1]){
   pen.lineWidth=3.1;pen.strokeStyle=side>0?'#92abc1':'#697e8e'
   pen.beginPath();pen.moveTo(x,0);pen.lineTo(x+512*side,512);pen.stroke()
  }
 }
 const net=new T.CanvasTexture(weave)
 net.colorSpace=T.SRGBColorSpace
 net.wrapS=net.wrapT=T.RepeatWrapping;net.repeat.set(.91,.88);net.anisotropy=8
 // One diagonal grid, with its own recesses. Overlaying the original alpha
 // grid and a second weave merged into a flat highlight at guard distance.
 grille.material=metal(0x9eaab7,.48,.52)
 grille.material.map=grille.material.bumpMap=net
 grille.material.bumpScale=.00072
 // La trama metálica refleja la sala sobre el paño interior oscuro.
 // Sin interpolar otra rejilla: los huecos no devuelven brillo de acero.
 grille.material.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 maskP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmaskP=position;')
  sh.fragmentShader='varying vec3 maskP;\n'+sh.fragmentShader
  sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec3 wire=texture2D(map,vMapUv).rgb;
   float steel=smoothstep(.013,.17,wire.g);
   float brow=smoothstep(.035,.114,maskP.y);
   float lip=smoothstep(.048,.135,-maskP.y);
   float worn=smoothstep(.068,.107,abs(maskP.x));
   roughnessFactor=mix(.89,.38,steel)+.052*lip;
   diffuseColor.rgb*=(.39+.72*steel)*(1.-.42*brow-.33*lip+.41*worn);
  `).replace('#include <metalnessmap_fragment>',`
   float metalnessFactor=.68*steel;
  `)
 }
 grille.material.customProgramCacheKey=()=>'acero-trenzado-contorneado'
 const rim=[]
 for(let i=0;i<cols;i++)rim.push(i)
 for(let i=cols*2-1;i<gp.count;i+=cols)rim.push(i)
 for(let i=gp.count-2;i>=last;i--)rim.push(i)
 for(let i=last-cols;i>0;i-=cols)rim.push(i)
 const edging=rim.map(i=>v().fromBufferAttribute(gp,i))
 tube(mask,edging,trim,.0072,true,68)
 tube(mask,edging.map(p=>p.clone().multiplyScalar(1.049)),joint,.00215,true,68)
 for(let s of [-1,1]){
  const cheek=attach(mask,new T.CylinderGeometry(.0175,.0175,.003,24),trim,s*.111,.005,-.043)
  cheek.rotation.z=PI/2
  attach(cheek,new T.CylinderGeometry(.009,.009,.0038,16),gilt,0,-s*.002,0)
 }
 const strap=mask.children[3];strap.material=trim
 const bib=mask.children[0]
 bib.material=bib.material.clone()
 bib.material.color.set(0xcac4b8)
 bib.material.roughness=.94
 const drape=(a,t)=>{
  const x=sin(a),z=cos(a)
  const fold=.0062*sin(9*a+.41*t)+.0029*cos(19*a-2*t)
  // La costura alta entra debajo del aro incluso al inclinar la careta.
  const r=.075+.069*t+fold*(.25+.75*t)
  return v(r*x,.039-.161*t-.035*t*t*z*z,-r*z)
 }
 const bp=[],bu=[],bc=[],bi=[]
 // Las ondas corren a lo ancho. Bastan seis intervalos longitudinales
 // para conservar la caída, incluso en el pase de sombras.
 const across=46,down=6
 for(let j=0;j<=down;j++)for(let i=0;i<=across;i++){
  const t=j/down,a=PI*(-.59+1.18*i/across),q=drape(a,t)
  const sh=(.48+.52*fade(t,.1,.69))*(.95+.05*sin(9*a+.41*t))
  bp.push(...q.toArray());bu.push(i/across,t);bc.push(sh,sh,sh)
  if(i&&j){const k=j*(across+1)+i,l=k-across-1;bi.push(l-1,l,k,l-1,k,k-1)}
 }
 const cloth=new T.BufferGeometry()
 for(const [key,values,size] of [['position',bp,3],['uv',bu,2],['color',bc,3]])cloth.setAttribute(key,new T.Float32BufferAttribute(values,size))
 cloth.setIndex(bi);cloth.computeVertexNormals()
 bib.geometry=cloth;bib.material.vertexColors=true
 tube(bib,Array.from({length:across+1},(_,i)=>drape(PI*(-.59+1.18*i/across),1)),trim,.0038,false,across)
 for(let s of [-1,1]){
  const label=s===1?'R':'L'
  const f=opponent.m
  const leg=[[0,.083,.094],[.029,.096,.104],[.063,.101,.108],[.105,.098,.108],[.14,.094,.105],[.174,.087,.102],[.194,.09,.1],[.213,.088,.096],[.239,.083,.092],[.269,.08,.087],[.293,.077,.082],[.317,.073,.08],[.34,.068,.078],[.371,.067,.076],[.397,.065,.073],[.419,.066,.07],[.439,.066,.069],[.458,.054,.057]]
  cut(f['th'+label],woven,leg,(y,a,t)=>{
   const crease=fade(t,.44,.89)*(.003*sin(182*y+3*cos(a))+.002*cos(122*y+7*a))
   return [crease+.0017*cos(5*a-10*y+s),.0016*sin(2*a+8*y)]
  },(y,a,t)=>abs(a-1.57)<.103&&t<.89?[.15,.23,.32]:t>.94?.82:1)
  cut(f['sh'+label],socks,[[0,.061],[.018,.063],[.042,.067],[.057,.066],[.062,.067],[.068,.067],[.081,.066],[.09,.065],[.1,.066],[.12,.064,.076],[.164,.06,.073],[.212,.052,.064],[.268,.047,.051],[.323,.039,.046],[.36,.038,.044],[.37,.039,.043],[.392,.035,.037],[.411,.036],[.439,.035]],(y,a)=>[.0013*cos(9*a)+.0011*sin(178*y+6*a)],(y,a)=>y>.054&&y<.069?[.043,.112,.17]:y>.076&&y<.091?[.71,.48,.14]:1)
  const foot=f['foot'+label]
  for(const side of [-1,1]){
   tube(foot,[v(side*.044,.024,.032),v(side*.048,.045,-.015),v(side*.045,.028,-.07),v(side*.046,.034,-.119)],trim,.0032,false,16)
  }
  loop(f['cuff'+label],.066,.0015,.041,trim)
 }
 for(const fencer of [opponent,player]){
  const outfit=fencer.m
  const bends=[]
  // Local compression near the elbow or knee. Both ends stay attached.
  function gather(mesh,atEnd,amplitude,a,b,c){
   const geo=mesh.geometry,base=geo.attributes.position,target=base.clone()
   for(let i=0;i<base.count;i++){
    const t=Math.floor(i/(n+1))/(base.count/(n+1)-1),a0=tau*(i%(n+1))/n
    const pinch=amplitude*sin(35*t+2*sin(a0*2))*sin(t*PI)*(atEnd?t:1-t)
    target.setXYZ(i,base.getX(i)+pinch*sin(a0),base.getY(i)+.47*pinch,base.getZ(i)+pinch*cos(a0))
   }
   // Las normales del pliegue se interpolan al mismo tiempo que sus fibras.
   const deformed=new T.BufferGeometry()
   deformed.setAttribute('position',target)
   deformed.setIndex(geo.index)
   smoothSeam(deformed)
   geo.morphAttributes.position=[target]
   geo.morphAttributes.normal=[deformed.attributes.normal]
   mesh.updateMorphTargets()
   bends.push({mesh,a,b,c})
  }
  const first=v(),second=v()
  fencer.ajustarTela=()=>{
   for(const {mesh,a,b,c} of bends){
    first.subVectors(fencer.j[a],fencer.j[b]).normalize()
    second.subVectors(fencer.j[c],fencer.j[b]).normalize()
    mesh.morphTargetInfluences[0]=fade(1+first.dot(second),.01,.87)
   }
  }
  for(let s of ['L','R']){
   const fold=(y,a)=>[.0022*sin(137*y+3*cos(a*2))+.0016*cos(6*a+28*y),.0015*cos(3*a+24*y)]
   cut(outfit['ua'+s],woven,[[0,.059],[.02,.063],[.043,.061],[.08,.058],[.11,.061],[.13,.063],[.17,.062],[.19,.058],[.211,.056],[.237,.055],[.247,.053],[.258,.055],[.275,.051],[.297,.048]],fold)
   cut(outfit['fa'+s],woven,[[0,.044],[.017,.046],[.034,.047],[.046,.049],[.057,.045],[.085,.049],[.107,.048],[.134,.047],[.166,.043],[.179,.043],[.188,.041],[.214,.039],[.236,.038],[.258,.037],[.271,.037]],fold)
   gather(outfit['ua'+s],true,.008,'sh'+s,'el'+s,'wr'+s)
   gather(outfit['fa'+s],false,.006,'sh'+s,'el'+s,'wr'+s)
   if(fencer===opponent)gather(outfit['th'+s],true,.009,'hip'+s,'kn'+s,'an'+s)
  }
  // Cuero doblado, presilla de velcro y ribete interior de la cazoleta.
  const cuff=outfit.gauntlet
  cut(cuff,warm,[[0,.039],[.007,.053],[.022,.055],[.026,.052],[.05,.049],[.062,.05],[.067,.052],[.078,.057],[.083,.059],[.105,.06],[.118,.062],[.125,.058],[.135,.05]],(y,a)=>[.002*sin(5*a+y*37)+.0016*cos(2*a+y*181)])
  loop(cuff,.053,.002,.01,trim)
  loop(cuff,.057,.0015,.079,joint)
  const flap=attach(cuff,new T.BoxGeometry(.042,.021,.005),trim,0,.061,.052)
  flap.rotation.z=-.12
  for(const side of [-1,1])tube(cuff,[v(.043*side,.013,-.031),v(.038*side,.058,-.032),v(.05*side,.117,-.033)],trim,.0013,false,10)
  // A short asymmetric index on the inside lip makes pronation readable.
  attach(fencer.guard,new T.BoxGeometry(.012,.015,.003),gilt,.006,.054,.003)
  for(let i=0;i<4;i++){
   const y=(i-1.5)*.02
   const finger=attach(fencer.fist,new T.CapsuleGeometry(.011,.024,4,8),leather,.017,y,-.041)
   finger.rotation.z=PI*.5-.09*(i-1.5)
  }
  const rim=attach(fencer.guard,new T.TorusGeometry(.0635,.0027,10,56),joint,0,0,-.009)
  rim.castShadow=true
  attach(fencer.guard,new T.TorusGeometry(.0535,.002,8,52),gilt,0,0,-.002)
  for(let i=0;i<6;i++){
   const a=tau*i/6
   attach(fencer.guard,new T.SphereGeometry(.0026,8,6),black,.058*cos(a),.058*sin(a),-.002)
  }
 }
 const hand=opponent.m.handL
 hand.scale.set(.56,1.01,.82)
 for(let i=0;i<4;i++){
  const digit=attach(hand,new T.CapsuleGeometry(.012,.037-.003*abs(i-1),4,10),opponent.M.skin,.004,.049,.022*(i-1.5))
  digit.rotation.x=(i-1.4)*.17;digit.rotation.z=-.32+i*.041
 }
 attach(hand,new T.CapsuleGeometry(.014,.036,4,10),opponent.M.skin,-.018,.003,.045).rotation.x=.84
}
