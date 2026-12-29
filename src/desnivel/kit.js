import * as T from 'three'

// Perfiles sucesivos de una prenda, con UV continuas alrededor del cuerpo.
// La parte central del mapa corresponde a la espalda del corredor.
function panels(profile,steps,folds,limb=false,gatherCuff=false){
  const xyz=[],uv=[],indices=[]
  const n=44,top=profile.at(-1)[0],start=profile[0][0]
  for(let j=0;j<=steps;j++){
    const t=j/steps,y=start+t*(top-start)
    let i=1
    while(i<profile.length-1&&profile[i][0]<y)i++
    const a=profile[i-1],b=profile[i],k=(y-a[0])/(b[0]-a[0])
    const w=a[1]+(b[1]-a[1])*k,d=a[2]+(b[2]-a[2])*k
    for(let u=0;u<=n;u++){
      const q=u/n,h=(q-.5)*2*Math.PI
      const ripples=folds*(.36*Math.sin(39*t+3*Math.sin(2*h+t*4))+
        .45*Math.sin(65*t+1.5*Math.cos(4*h)+6*h)+.19*Math.cos(96*t-3*Math.cos(h*5)))
      let r=1+ripples*(.26+Math.max(0,1-t*2)+.47*Math.sin(h)**2)
      // Gather the loose forearm fabric where it meets the knitted cuff.
      // Avoid touching either end ring, which seats inside the neighbouring part.
      if(gatherCuff){
        const gather=Math.exp(-51*(t-.78)**2)*Math.min(1,(1-t)*14)
        const fold=Math.sin(43*t+3*Math.sin(h-.23)+.88*Math.cos(3*h+4*t))
        r+=gather*(.036+.049*fold-.013*Math.cos(17*t+4*h))
      }
      xyz.push(Math.sin(h)*w*r,limb?y-.5:y,Math.cos(h)*d*r)
      uv.push(q,t)
      const p=j*(n+1)+u
      if(u<n&&j<steps)indices.push(p,p+1,p+n+1,p+1,p+n+2,p+n+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  if(gatherCuff){
    // Two wave quadratures and the folds at full compression. The same
    // deformed silhouette casts shadows, without re-meshing every frame.
    const base=geo.attributes.position,normal=geo.attributes.normal
    const stitch=norm=>{
      for(let i=0;i<=steps;i++){
        const a=i*(n+1),b=a+n
        const dir=new T.Vector3().fromBufferAttribute(norm,a)
        dir.add(new T.Vector3().fromBufferAttribute(norm,b)).normalize()
        for(const j of [a,b])norm.setXYZ(j,dir.x,dir.y,dir.z)
      }
    }
    stitch(normal)
    const target=new T.BufferGeometry().setIndex(geo.index)
    geo.morphTargetsRelative=true
    geo.morphAttributes.position=[];geo.morphAttributes.normal=[]
    for(let k=0;k<3;k++){
      const deformed=base.clone()
      for(let i=0;i<base.count;i++){
        const t=uv[i*2+1],a=uv[i*2]*Math.PI*2
        const slack=Math.sin(Math.PI*t)**.88*(.67+.33*Math.cos(2*a-.38))
        const wave=29*t+2.3*Math.sin(a*2+5*t)+.54*Math.cos(a*5-2*t)
        const crease=Math.sin(44*t-3.2*Math.cos(a-.49)+1.8*Math.sin(3*a+4*t))
        const amplitude=k===2?(.027+.071*crease):.036*Math.sin(wave+k*Math.PI/2)
        const inflate=1+amplitude*slack
        deformed.setXYZ(i,base.getX(i)*inflate,base.getY(i)+(k===2?.026*slack:0),base.getZ(i)*inflate)
      }
      target.setAttribute('position',deformed);target.computeVertexNormals()
      const slope=target.attributes.normal.clone();stitch(slope)
      for(let i=0;i<deformed.array.length;i++){
        deformed.array[i]-=base.array[i]
        slope.array[i]-=normal.array[i]
      }
      geo.morphAttributes.position.push(deformed);geo.morphAttributes.normal.push(slope)
    }
    target.dispose()
  }
  return geo
}

export function outfit(paint){
  const oxford=paint(1024,512,(c,w,h)=>{
    const band=c.createLinearGradient(0,0,0,h)
    for(const [at,col] of [[0,'#a51508'],[.13,'#ff4d14'],[.49,'#f2380c'],[.85,'#be2006'],[1,'#751909']])band.addColorStop(at,col)
    c.fillStyle=band;c.fillRect(0,0,w,h)
    for(const a of [-1,1]){
      c.save();c.translate(512,0);c.scale(a,1)
      c.beginPath();c.moveTo(196,0);c.bezierCurveTo(140,122,218,296,128,512)
      c.lineTo(276,512);c.lineTo(276,0);c.closePath()
      c.fillStyle='#641810';c.fill();c.strokeStyle='#ff7137';c.lineWidth=4;c.stroke()
      c.setLineDash([3,4]);c.translate(-5,0);c.lineWidth=1.6;c.strokeStyle='#751704';c.stroke()
      for(let i=0;i<3;i++){
        c.fillStyle=i===1?'#f2b994':'#471410'
        c.fillRect(68,53+i*9,260,6)
      }
      c.restore()
    }
    c.fillStyle='#201614';c.fillRect(0,486,w,21)
    c.fillStyle='#fff0d4';c.textAlign='center';c.font='900 36px Race,Impact';c.fillText('D E S N I V E L',512,112,239)
    c.font='italic 900 258px Race,Impact';c.fillStyle='#190f0d';c.fillText('17',508,327,245)
    c.fillStyle='#ffb179';c.fillRect(456,356,112,4)
    c.font='700 23px Race,Impact';c.fillText('P R A H A',512,390)
    for(let j=0;j<512;j+=3){
      c.fillStyle='#170c0821';c.fillRect(0,j,w,1)
      for(let i=0;i<w;i+=6)c.fillRect(i+j%6,j,2,2)
    }
    // Salpicaduras de la cubierta trasera, con más carga en el dobladillo
    // y una franja más estrecha a la altura del dorsal.
    for(let i=0;i<650;i++){
      const depth=((i*17.421)%1)**2
      const x=512+(183-85*depth)*Math.sin(i*331.51)*Math.sin(i*27.05)
      c.fillStyle=i%6?'#43241654':'#f5bc874a'
      c.fillRect(x,h-12-depth*259,1+i%4,1+i%6)
    }
    for(let i=0;i<3800;i++){
      const x=(i*571.4)%w,y=h-135*Math.sin(i*2.54)**8
      c.fillStyle=i%4?'#46241655':'#ffe4b85a';c.fillRect(x,y,1+i%3,1+i%4)
    }
  })
  const bib=new T.MeshStandardMaterial({map:oxford,bumpMap:oxford,bumpScale:.0008,roughness:.88,side:T.DoubleSide})
  const jersey=panels([[-.03,.148,.122],[-.014,.193,.149],[.012,.211,.166],[.036,.21,.168],[.13,.185,.144],[.32,.22,.154],[.438,.259,.163],[.48,.243,.14],[.54,.132,.106],[.56,.091,.083]],68,.059)
  const sleeve=(r,end,cuff=false)=>panels(cuff?
    [[0,r*.96,r],[.11,r,r],[.79,end,end],[1,end*.89,end*.94]]:
    [[0,r*.94,r*.99],[.12,r*1.06,r],[.28,r*1.1,r*.97],[.53,r*.96,r*.91],
      [.72,end*1.13,end*1.04],[.87,end,end*.97],[1,end*.98,end*.94]],48,cuff?.014:.048,true,!cuff)
  const shorts=panels([[0,.109,.116],[.15,.124,.126],[.55,.11,.109],[.78,.102,.092],[.8,.089,.083],[1,.085,.085]],42,.043,true)
  const calf=panels([[0,.082,.085],[.16,.076,.075],[.32,.081,.082],[.49,.076,.078],
    [.6,.065,.071],[.69,.06,.061],[.91,.047,.055],[1,.05,.055]],36,.03,true)
  const kevlar=paint(512,512,(c,w,h)=>{
    c.fillStyle='#26272a';c.fillRect(0,0,w,h)
    for(const x of [0,256]){
      c.beginPath();c.moveTo(x+41,0);c.lineTo(x+172,0);c.lineTo(x+212,192)
      c.lineTo(x+127,471);c.lineTo(x+44,379);c.closePath()
      c.fillStyle='#3b3a3a';c.fill()
      c.setLineDash([5,4]);c.lineWidth=2;c.strokeStyle='#777470';c.stroke()
      for(let k=0;k<6;k++){
        c.fillStyle=k===0?'#ee561f':'#18191c'
        c.fillRect(x+61,116+k*15,114-k*4,8)
      }
      c.font='italic 900 68px Race,Impact';c.fillStyle='#dad4ca';c.fillText('17',x+98,308)
    }
    for(let i=0;i<h;i+=3){
      c.fillStyle='#15161a50';c.fillRect(0,i,w,1)
      c.fillStyle='#e9e3cf14';c.fillRect(i,0,1,h)
    }
    for(const y of [25,354,447]){
      c.fillStyle='#19191d';c.fillRect(0,y,w,28)
      c.fillStyle='#454445';c.fillRect(0,y+3,w,3)
      c.fillRect(0,y+22,w,1)
    }
  })
  const guards=new T.MeshStandardMaterial({map:kevlar,bumpMap:kevlar,bumpScale:.0017,roughness:.74})
  const jerseySleeve=paint(512,512,(c,w,h)=>{
    const shade=c.createLinearGradient(0,0,0,h)
    for(const [p,col] of [[0,'#bc2a09'],[.11,'#ea4313'],[.46,'#fa4d10'],[.7,'#e4380c'],[1,'#ab290c']])shade.addColorStop(p,col)
    c.fillStyle=shade;c.fillRect(0,0,w,h)
    for(const j of [27,31,89,462,475]){
      c.fillStyle='#711c0e';c.fillRect(0,j,w,j===89?18:3)
      c.fillStyle='#ff9d68';c.fillRect(0,j+3,w,1)
    }
    for(const i of [6,246]){
      c.fillStyle='#611603';c.fillRect(i,0,16,h)
      c.setLineDash([6,4]);c.lineWidth=1.5;c.strokeStyle='#f69669'
      c.beginPath();c.moveTo(i+5,0);c.lineTo(i+5,h);c.stroke()
      c.textAlign='center';c.font='italic 900 43px Race,Impact';c.fillStyle='#ffdfbb';c.fillText('DN / 17',i+125,233,126)
    }
    for(let i=0;i<6400;i++){
      const y=(i*79.2)%h
      c.fillStyle=i%5?'#39140343':'#fff3cc52'
      c.fillRect((i*193.83+31*Math.sin(i))%w,y,1+i%2,1+i%4)
    }
    // Interlaced stitches with continuous tonal variation. The weave must
    // disappear into mipmaps well before the end of the handlebar.
    for(let j=0;j<h;j+=4){
      c.fillStyle='#30150932';c.fillRect(0,j,w,1)
      for(let i=(j/2)%4;i<w;i+=4){
        c.fillStyle='#fff2cb20';c.fillRect(i,j+1,2,1)
        c.fillStyle='#250d0235';c.fillRect(i+1,j+2,1,2)
      }
    }
  })
  jerseySleeve.anisotropy=4
  const fabric=new T.MeshStandardMaterial({map:jerseySleeve,roughness:.85,envMapIntensity:.47,bumpMap:jerseySleeve,bumpScale:.0011})
  fabric.customProgramCacheKey=()=>'dh-jersey'
  fabric.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float aCloth=vMapUv.x*6.2831853;
      float along=vMapUv.y;
      float crimp=sin(43.*along-3.*sin(aCloth-.23)-.88*cos(3.*aCloth+4.*along));
      float cuffGather=exp(-51.*(along-.78)*(along-.78));
      float gather=crimp*(.24+.76*cuffGather);
      float seamDist=min(abs(vMapUv.x-.027),abs(vMapUv.x-.494));
      float edge=1.-smoothstep(.004,.028,seamDist);
      float ply=sin(aCloth*4.+21.*along+1.8*crimp);
      float mark=(1.-smoothstep(.0,.094,along))+(1.-smoothstep(.0,.145,1.-along));
      float dye=diffuseColor.r-.57*diffuseColor.g;
      diffuseColor.rgb*=vec3(.81,.78,.83)*(.93+.18*gather+.048*ply-.22*mark-.14*edge);
      roughnessFactor=clamp(.87-.14*dye+.084*ply+.08*edge-.13*mark,.52,.94);
    `)
  }
  // La cadera y el cuello anclan la malla. Desplazar también los vértices
  // de la sombra y reconstruir las normales, sin memoria de cuadros previos.
  const pos=jersey.attributes.position,rest=pos.array.slice(),folds=[]
  pos.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const weight=Math.max(0,Math.sin(Math.PI*(y+.03)/.59))**.74
    const side=Math.atan2(x,z)
    if(weight>.015)folds.push({j:i*3,dx:weight*Math.sin(side),dz:weight*Math.cos(side),
      a:51*y+2.7*Math.sin(3*side+y*7),b:85*y+5*side,loose:1-.79*y})
  }
  function ripple(r){
    const wind=Math.min(1,r.v/20),phase=r.t*16+r.s*.48
    const brake=r.transfer??r.brake
    for(const {j,dx,dz,a,b,loose} of folds){
      // El hombro exterior estira la espalda. El lado interior recoge
      // tela al frenar e inclinarse, con la costura sujeta a la cintura.
      const turn=dx*r.lean
      const gather=turn*.68+brake*.28+r.load*.22
      const fold=(.002+.009*wind*wind)*loose*(Math.sin(a-phase)+.45*Math.sin(b-phase*1.42))
        +(.012*r.shock+.013*gather)*Math.cos(a-2*turn)+.0025*Math.sin(r.t*4.3)
      pos.array[j]=rest[j]+dx*fold
      pos.array[j+1]=rest[j+1]+dx*(.014*r.lean+.006*brake*Math.sin(a))
      pos.array[j+2]=rest[j+2]+dz*(fold+.007*wind*loose)
    }
    pos.needsUpdate=true
    jersey.computeVertexNormals()
  }
  return {jersey,bib,sleeve,shorts,fabric,calf,guards,ripple}
}
