/* Detalle en milímetros respecto al centro de los ojos, siempre en reposo.
   La iluminación, las expresiones y los parpadeos siguen la malla articulada. */
const realceRostro = {"orbita":0.37,"ceja":0.43,"ala":0.4,"tinte":0.46}
const rostroGLSL = `
 float relieve=0.;
 vec3 mm=(vR-vec3(0.,uOjo.yz))*1000.;
 mm.y*=uRasgos.x;
 float zona=1.-smoothstep(107.,137.,length(mm.xy));
 float frontal=smoothstep(-48.,2.,mm.z)*zona;
 if(zona>0.){
   float x=abs(mm.x),y=mm.y,ex=x-uOjo.x*1000.;
   if(uRasgos.w>0.){
     float line=62.+5.*sin(x*.09)-.0016*x*x+min(0.,mm.z+9.)*.94;
     float cut=smoothstep(-7.,11.,y-line+4.*(n3(vR*180.)-.5))*
         smoothstep(-52.,-23.,y)*(1.-smoothstep(70.,78.,x));
     diffuseColor.rgb=mix(diffuseColor.rgb,uPelo*(.70+.91*n3(vR*1200.)),cut*.94);
   }
   float ang=sign(mm.x);
   float dist=length(vec2(ex*.82,y));
   float poro=n3(vR*1360.),capa=fb(vR*127.+uRasgos.w)-.5;
   float manchas=fb(vR*54.)-.5;
   float pliegue=y+.014*ex*ex;
   float ojera=exp(-pow(abs(pliegue+11.)*.13,2.))*exp(-ex*ex*.0025);
   // El repliegue bajo el párpado y las ventanas nasales reciben menos luz de cielo.
   float ala=length(vec2((x-9.)*.85,y+46.7+.21*(x-9.)));
   float fosa=(1.-smoothstep(.6,4.5,ala))*smoothstep(-9.,5.,mm.z);
   float marco=exp(-ex*ex*.0028-.0068*y*y);
   float cilio=exp(-abs(pliegue-4.2)*.69)*(1.-smoothstep(9.,16.,abs(ex)));
   float lgr=exp(-pow(abs(ex+13.)*.26,2.)-.098*y*y);
   float repliegue=exp(-abs(pliegue-9.2+manchas*1.6)*1.07)*(1.-smoothstep(8.,18.,abs(ex)));
   float borde=abs(y+72.+1.6*cos(.26*x));
   float labios=(1.-smoothstep(4.,10.,borde))*(1.-smoothstep(14.,23.,x));
   float peca=smoothstep(.72,.826,n3(vR*400.)*.67+n3(vR*890.)*.33);
   float rubor=exp(-pow((y+27.)/18.*(y+27.)/18.,1.))*(.4+.6*smoothstep(21.,42.,x));
   float ceja=12.6+4.0*sin(clamp((ex+20.)/44.,0.,1.)*2.91)+.05*ex+ang*.9;
   float fin=smoothstep(-26.,-16.,ex)*(1.-smoothstep(10.,29.,ex));
   float pelo=n3(vec3((x*.69+y*.97)*1.24+manchas,y*.48+ang,2.));
   float ancho=(2.15+1.55*fin+2.3*(pelo-.5))*(1.-smoothstep(0.,28.,ex)*.46);
   float arco=fin*(1.-smoothstep(.22,1.28,abs(ceja-y+1.45*manchas)/ancho));
   float surco=0.;
   for(int k=0;k<3;k++){
     float i=float(k);
     float h=y-32.-i*6.5-.040*x-1.36*sin(.14*x+i*.75)-capa*2.;
     surco+=exp(-h*h*1.3)*(1.-smoothstep(19.,49.,x+i*3.));
     float r=y+5.-(ex-18.)*(i-.86)*.38+1.45*manchas;
     surco+=exp(-r*r*1.28)*smoothstep(13.,22.,ex)*(1.-smoothstep(23.,37.,ex));
   }
   float labial=x-17.+(y+46.)*.37+capa*2.;
   surco+=exp(-labial*labial*.42)*smoothstep(-84.,-66.,y)*(1.-smoothstep(-49.,-42.,y));
   float hundido=exp(-abs(pliegue+9.)*1.2)*exp(-ex*ex*.0027);
   float pestana=exp(-abs(pliegue-5.)*.79)*(1.-smoothstep(9.,17.,abs(ex)));
   float pliegues=(surco*uRasgos.z+hundido)*(.78+.66*capa);
   vec3 color=diffuseColor.rgb;
   color*=vec3(1.+.21*manchas,.96+.075*capa,.93+.09*manchas);
   color*=mix(vec3(1.),vec3(1.06,.77,.75),clamp(rubor*(.22+.86*uRetrato.w)+peca*.42,0.,1.));
   color*=mix(vec3(1.),vec3(.64,.48,.45),clamp(ojera*.46+peca*.32,0.,1.));
   color*=clamp(1.-.19*pliegues-.25*pestana-.31*repliegue,.38,1.);
   color*=1.-(.4+.58*uRetrato.z)*fosa;
   color*=1.-(.09+.62*uRetrato.x)*marco;
   color*=mix(vec3(1.),vec3(1.04,.59,.50),lgr*.76);
   color*=1.-cilio*(.4+.41*uRetrato.x);
   color*=1.-.15*exp(-abs(y+59.)*.45)*(1.-smoothstep(1.,5.,x));
   color*=mix(vec3(1.),vec3(.98,.45,.46),labios*.90);
   color*=1.-.32*exp(-abs(y+72.)*1.5)*labios;
   color=mix(color,uPelo*.68,clamp(arco*(.42+.43*uRetrato.y+.41*pelo),0.,1.));
   color*=1.-.24*exp(-dist*dist*.004);
   color*=1.-.24*uRetrato.y*exp(-abs(ceja-y)*.14)*fin;
   float bosque=(1.-smoothstep(-8.,9.,y+71.-x*.64+capa*10.))*(1.-smoothstep(107.,123.,-y));
   float bigote=smoothstep(50.,60.,-y)*(1.-smoothstep(15.,27.,x))*(1.-smoothstep(68.,74.,-y));
   float barba=clamp(bosque+bigote,0.,1.)*(1.-labios)*uRasgos.y;
   float puntos=smoothstep(.53,.75,n3(vR*vec3(1640.,1120.,1640.)));
   color=mix(color,uPelo*(1.15+capa),barba*(.34+.54*puntos));
   float brillo=exp(-x*x*.004)*.7+smoothstep(14.,36.,y)*.5;
   // Zonas de espesor distinto. La nariz y las mejillas dejan pasar más luz roja.
   float puente=exp(-pow(x*.064,2.)-.0009*(y+29.)*(y+29.));
   float sien=smoothstep(41.,67.,x);
   float menton=exp(-.0023*(y+92.)*(y+92.)-.001*x*x);
   float sombraNariz=exp(-abs(y+50.)*.29-x*x*.005);
   float surcoBoca=exp(-abs(y+81.)*.42-.0045*x*x);
   float marcas=smoothstep(.72,.88,n3(vR*220.)*.69+poro*.31);
   color*=1.-.38*sombraNariz-.24*surcoBoca-.14*sien-.26*marcas;
   color*=mix(vec3(1.),vec3(1.085,.90,.84),min(1.,puente+menton*.34));
   color*=1.-.13*exp(-ex*ex*.0016-.0027*(y+1.)*(y+1.));
   color*=1.-.065*surco;
   diffuseColor.rgb=mix(diffuseColor.rgb,color,frontal);
   gRug=mix(gRug,clamp(.49+.2*capa-.125*brillo-.18*labios-.075*uSudor+.07*barba,.23,.68),frontal);
   relieve=frontal*(.000052*(poro-.5)-.00031*pliegues-.00011*puntos*barba-.00012*pestana-.00022*repliegue-.00028*fosa);
 }
`


// La cara y la pared de la boca comparten malla. Marcar sólo el interior
// desde el fondo hacia la arcada, sin tocar mejillas, mentón ni cuello.
// Las coordenadas quedan vinculadas a los vértices al abrir la mandíbula.
function marcarInterior(g,ojo,arco){
  const p=g.attributes.position,idx=g.index.array
  const uv=new Float32Array(p.count*2),zona=new Uint8Array(p.count)
  let centro=-1,min=Infinity
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*1000,y=(p.getY(i)-ojo[1])*1000,z=(p.getZ(i)-ojo[2])*1000
    if(Math.abs(x)>44||y< -116||y> -16||z< -87||z>arco+2.2-.024*x*x)continue
    const d=x*x+(y+68)**2+(z+75)**2
    if(d<min){min=d;centro=i}
    zona[i]=1
  }
  if(centro<0||min>225)return
  zona[centro]=2
  // Crecer por triángulos contiguos. La parte externa de la cara queda
  // separada por la curva de los labios incluso de perfil.
  let cambios=true
  while(cambios){
    cambios=false
    for(let i=0;i<idx.length;i+=3){
      if(zona[idx[i]]!==2&&zona[idx[i+1]]!==2&&zona[idx[i+2]]!==2)continue
      for(let j=i;j<i+3;j++)if(zona[idx[j]]===1){zona[idx[j]]=2;cambios=true}
    }
  }
  for(let i=0;i<p.count;i++)if(zona[i]===2){
    uv[2*i]=1
    uv[2*i+1]=arco-(p.getZ(i)-ojo[2])*1000
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2))
}

const sombraInterior=s=>s.replace('#include <opaque_fragment>',`
  if(vU.x>0.){
    // Los destellos puntuales no proyectan sombras. Atenuar también su
    // componente especular según la profundidad tras la línea de dientes.
    float fondo=smoothstep(0.,68.,vU.y);
    float oclusion=smoothstep(0.,.88,vU.x);
    vec3 rebote=reflectedLight.indirectDiffuse+.022*reflectedLight.directDiffuse;
    vec3 mucosa=rebote*vec3(.37,.085,.066)*mix(1.,.64,fondo);
    outgoingLight=mix(outgoingLight,mucosa,oclusion);
  }
  #include <opaque_fragment>`)

// El dorso de la lengua queda detrás de los incisivos, unido a la arcada
// inferior. Se integra a la misma malla para compartir huesos, gestos y dibujo.
function dorsoLengua(g,raiz){
  const ancho=16,fondo=12,n=(ancho+1)*(fondo+1)
  const base=g.attributes.position.count
  const p=g.attributes.position,x0=p.getX(raiz),y0=p.getY(raiz),z0=p.getZ(raiz)
  function extender(a){
    const datos=new a.array.constructor((base+n)*a.itemSize)
    datos.set(a.array)
    return new THREE.BufferAttribute(datos,a.itemSize,a.normalized)
  }
  for(const [k,a] of Object.entries(g.attributes))g.setAttribute(k,extender(a))
  const {position,uv,skinIndex,skinWeight}=g.attributes
  const gestos=g.morphAttributes.position=g.morphAttributes.position.map(extender)
  const idx=Array.from(g.index.array)
  for(let j=0;j<=fondo;j++)for(let i=0;i<=ancho;i++){
    const s=i*2/ancho-1,t=j/fondo,k=base+j*(ancho+1)+i
    const curva=1-(1-t)**3
    const x=s*(.016+.006*curva)
    const y=-.005+.004*curva-.005*s*s-.0012*Math.exp(-s*s*70)-.004*t**4
    const z=-.010-.053*t-.008*s*s*(1-t)
    position.setXYZ(k,x0+x,y0+y,z0+z)
    uv.setXY(k,s,-2-t)
    skinWeight.copyAt(k,skinWeight,raiz)
    skinIndex.copyAt(k,skinIndex,raiz)
    for(const a of gestos){
      const f=.91-.72*curva
      a.setXYZ(k,a.getX(raiz)*f,a.getY(raiz)*f,a.getZ(raiz)*f)
    }
    if(i&&j)idx.push(k-ancho-2,k-ancho-1,k-1,k-1,k-ancho-1,k)
  }
  g.setIndex(idx)
  // Conservar las normales originales de los dientes.
  const normal=g.attributes.normal,incisivos=normal.array.slice(0,base*3)
  g.computeVertexNormals()
  normal.array.set(incisivos)
}

function vestirBoca(C){
  const g=C.geo('dientes')
  if(!g)return
  const p=g.attributes.position,m=g.morphAttributes.position[1]
  const ojo=C.d.j.eyL,uv=new Float32Array(p.count*2)
  // Las dos hileras tienen el mismo material. La inferior, a diferencia
  // de la superior, acompaña el gesto de apertura de la mandíbula.
  let arco=-Infinity,raiz=-1
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*1000,lado=m.getY(i)<-.003?-1:1
    const frente=1-smooth((Math.abs(x)-7)/16)
    if(lado<0&&(raiz<0||p.getY(i)-Math.abs(p.getX(i))>p.getY(raiz)-Math.abs(p.getX(raiz))))raiz=i
    arco=Math.max(arco,(p.getZ(i)-ojo[2])*1000)
    uv[2*i]=x*(1+.00041*x*x)
    // Acortar la exposición al cielo hacia las muelas del fondo.
    const profundidad=(p.getZ(i)-ojo[2])*1000
    uv[2*i+1]=lado*(.12+.88*smooth((profundidad+5)/18))
    // Asoman los incisivos superiores al tensarse el labio. En reposo
    // se mantiene el cierre original de las dos hileras.
    if(lado>0)m.setY(i,m.getY(i)-.0045*frente)
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2))
  if(raiz>=0)dorsoLengua(g,raiz)
  if(C.parts.piel)marcarInterior(C.parts.piel.geometry,ojo,arco)
  const material=pbr({tono:0xcbbda6,rug:.5,key:'esmalte',
    un:{uAbertura:C.up.uAbertura},
    frag:s=>s.replace('varying vec2 vU;uniform','varying vec2 vU;uniform float uAbertura;uniform')
      .replace('#include <opaque_fragment>',`
      float anchoPixel=fwidth(vU.x);
      if(vU.y< -1.5){
        float x=vU.x,z=-vU.y-2.;
        float valle=exp(-110.*x*x);
        float relieve=.82+.32*n3(vR*1570.)-.28*valle;
        float oclusion=(1.-smoothstep(.12,.96,z))*(1.-smoothstep(.35,1.,abs(x)));
        vec3 rebote=reflectedLight.indirectDiffuse+.012*reflectedLight.directDiffuse;
        vec3 tono=rebote*vec3(.36,.076,.067)*relieve*(.18+.82*oclusion);
        outgoingLight=tono/(1.+tono*3.2);
      }else{
        float superior=step(0.,vU.y);
        float paso=mix(5.8,8.4,superior);
        float pieza=vU.x/paso;
        float borde=abs(fract(pieza+.5)-.5)*paso;
        float pixel=max(.04,anchoPixel);
        float junta=(1.-smoothstep(.06,.54+pixel*.52,borde))*(1.-smoothstep(.55,2.8,pixel));
        float lateral=abs(vU.y)*(1.-smoothstep(7.,26.,abs(vU.x)));
        float esmalte=(1.-.69*junta)*(.89+.09*cos(6.283*(pieza-.5)));
        float ventana=mix(.11,1.,smoothstep(.025,.68,uAbertura));
        float luz=ventana*esmalte*mix(.66,1.34,superior);
        vec3 lit=reflectedLight.indirectDiffuse+.08*reflectedLight.directDiffuse;
        vec3 marfil=lit*vec3(1.,.84,.72)*luz;
        vec3 fondo=lit*vec3(.038,.007,.004)*ventana;
        outgoingLight=mix(fondo,marfil/(1.+marfil*1.95),lateral);
      }
      #include <opaque_fragment>`)})
  C.add('dientes',material,{geo:g,sombra:false})
}

// Muestreo por área. Cada fibra conserva huesos y desplazamientos faciales de su raíz.
// El generador privado impide que añadir detalle altere la secuencia de los duelos.
const peinados=new Map()
function fibras(cuerpo,nombre){
  const g=new THREE.BufferGeometry()
  const d=cuerpo.d,barba=nombre==='barba',key=d.j.eyL.join('/')+nombre
  // Se conserva una sola copia de los datos, con objetos independientes por esqueleto.
  const aplicar=datos=>{
    for(const [id,attr] of Object.entries(datos.attr))g.setAttribute(id,new THREE.BufferAttribute(attr.array,attr.itemSize))
    g.morphTargetsRelative=true
    g.morphAttributes.position=datos.mov.map(v=>new THREE.BufferAttribute(v.array,3))
    return g
  }
  if(peinados.has(key))return aplicar(peinados.get(key))
  const src=cuerpo.parts.piel.geometry,{position:P,normal:N,skinIndex:SI,skinWeight:SW}=src.attributes
  const idx=src.index.array, morph=src.morphAttributes.position||[]
  const pos=[],norm=[],col=[],bones=[],weights=[],mov=morph.map(()=>[])
  const origin=V(),normal=V(),a=V(),b=V(),c=V(),side=V(),tip=V(),comb=V()
  const eye=d.j.eyL
  let seed=7001+Math.round(eye[1]*10000)
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const actual=d.partes.find(part=>part.n===nombre)
  const largo=barba?clamp((actual?.L||.006)*.68,.0025,.016):.008
  const tri=[0,0,0],w=[0,0,0]
  for(let k=0;k<idx.length;k+=3){
    tri[0]=idx[k];tri[1]=idx[k+1];tri[2]=idx[k+2]
    a.fromBufferAttribute(P,tri[0])
    if(a.y<eye[1]-(barba?.134:.06))continue
    b.fromBufferAttribute(P,tri[1]).sub(a);c.fromBufferAttribute(P,tri[2]).sub(a)
    const area=side.crossVectors(b,c).length()*.5
    const count=Math.min(360,Math.floor(random()+area*(barba?610000:460000)))
    for(let j=0;j<count;j++){
      const t=Math.sqrt(random())
      w[0]=1-t;w[1]=t*random();w[2]=t-w[1]
      origin.copy(a).addScaledVector(b,w[1]).addScaledVector(c,w[2])
      const x=Math.abs(origin.x)*1000,y=(eye[1]-origin.y)*1000,z=(origin.z-eye[2])*1000
      const dir=Math.sign(origin.x)
      let density,lip=false
      if(barba){
        if(y<2||y>119||z< -65||x>73)continue
        const chin=smooth((y-63+x*.62+3.5*Math.sin(x*.32))/19)*smooth((119-y)/13)
        const temple=smooth((x-50)/12)*smooth((y-1)/22)*smooth((z+66)/26)*smooth((2-z)/15)
        lip=y>50&&y<74&&x<27
        const upper=lip?smooth((y-50)/7)*smooth((28-x)/8):0
        const opening=smooth((Math.hypot(Math.max(0,x-12)*.78,y-72)-6)/4)
        density=Math.max(chin,upper,temple)*opening*smooth((z+65)/22)
        if(z< -12&&x<41)density*=smooth((z+35)/23)
      } else {
        if(x>74&&z< -33&&z> -116&&y> -29)continue
        const line=62+5*Math.sin(x*.09)-.0016*x*x+Math.min(0,z+9)*.94
        density=smooth((-y-line+6)/17)*smooth((57-y)/21)
      }
      if(random()>density||density<.01)continue
      normal.set(0,0,0)
      for(let i=0;i<3;i++)normal.addScaledVector(side.fromBufferAttribute(N,tri[i]),w[i])
      normal.normalize()
      if(barba && (normal.z<-.33||normal.y>.65))continue
      const curl=random()-.5
      comb.set(barba?(lip?dir*.93:-dir*.13)+curl*1.12:.36+curl*.56,barba?-1:-.46,-.45+curl*.85)
      comb.addScaledVector(normal,-normal.dot(comb)).normalize()
      side.crossVectors(normal,comb).normalize()
      const length=largo*(.38+.62*density)*(.51+.65*random())*(lip?.63:1)
      origin.addScaledVector(normal,-.00016)
      tip.copy(origin).addScaledVector(normal,length*(barba?.39:.36)).addScaledVector(comb,length*.83)
      side.multiplyScalar((.000128+random()*.000095)*(.6+.4*density))
      pos.push(origin.x-side.x,origin.y-side.y,origin.z-side.z,origin.x+side.x,origin.y+side.y,origin.z+side.z,tip.x,tip.y,tip.z)
      const base=tri[w[0]>w[1]&&w[0]>w[2]?0:w[1]>w[2]?1:2]
      const tint=.58+random()*.66+(random()<.032?1.04:0)
      for(let v=0;v<3;v++){
        norm.push(normal.x,normal.y,normal.z)
        const lum=tint*(v===2?1.02:.59)
        col.push(lum,lum,lum)
        for(let l=0;l<4;l++){bones.push(SI.getComponent(base,l));weights.push(SW.getComponent(base,l))}
        for(let l=0;l<mov.length;l++)for(let m=0;m<3;m++){
          let sum=0
          for(let i=0;i<3;i++)sum+=morph[l].getComponent(tri[i],m)*w[i]
          mov[l].push(sum)
        }
      }
    }
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3))
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4))
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(bones,4))
  g.morphTargetsRelative=true
  g.morphAttributes.position=mov.map(v=>new THREE.Float32BufferAttribute(v,3))
  peinados.set(key,{attr:g.attributes,mov:g.morphAttributes.position})
  return g
}

// Borde de lino doblado sobre el hueco original de la camisa. Las costuras UV
// duplican vértices, de modo que hay que soldarlos antes de reconocer el borde.
function dobladillo(cuerpo,prenda='camisa'){
  const cap=prenda==='cofia', cuello=prenda==='gambeson'
  const tela=cuerpo.parts[prenda].geometry
  const {position:p,skinIndex:si,skinWeight:sw}=tela.attributes,indices=tela.index.array
  const points=new Map(),edges=new Map(),roots=[]
  const altura=cuerpo.d.j.nec[1]
  for(let i=0;i<p.count;i++){
    if(cap){
      if(p.getY(i)<cuerpo.d.j.eyL[1]-.042||p.getZ(i)<.045)continue
    }else if(p.getY(i)<altura-.105||Math.abs(p.getX(i))>(cuello?.14:.117))continue
    const key=[p.getX(i),p.getY(i),p.getZ(i)].join('/')
    if(!points.has(key))points.set(key,i)
    roots[i]=points.get(key)
  }
  for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
    const a=roots[indices[i+j]],b=roots[indices[i+(j+1)%3]]
    if(a==null||b==null||a===b)continue
    const id=Math.min(a,b)*p.count+Math.max(a,b)
    if(edges.has(id))edges.delete(id)
    else edges.set(id,[a,b])
  }
  if(!edges.size)return
  const g=new THREE.BufferGeometry(),pos=[],normal=[],uv=[],bones=[],weights=[],faces=[]
  const rings=new Map(),sides=cuello?6:10
  function ring(i){
    if(rings.has(i))return rings.get(i)
    const start=pos.length/3,pt=V().fromBufferAttribute(p,i)
    const side=V(pt.x,0,pt.z-(cuello?cuerpo.d.j.nec[2]:cap?.044:.026)).normalize()
    const az=Math.atan2(side.x,side.z)
    for(let j=0;j<sides;j++){
      const t=j*(2*Math.PI/sides),cs=Math.cos(t),sn=Math.sin(t)
      const off=(cap?.0031:.00255)*cs+.00045
      if(cuello){
        // Filas cosidas al borde real de cada jubón. Reutilizar pesos para que sigan los hombros.
        const z0=cuerpo.d.j.nec[2], f=[0,.12,.34,.47,.58,.62][j]
        const y=pt.y+[0,.004,.009,.009,.002,-.004][j]
        pos.push(pt.x*(1-f),y,z0+(pt.z-z0)*(1-f))
        normal.push(side.x*cs,.8,side.z*cs)
      }else{
        pos.push(pt.x+off*side.x,pt.y+.0028*sn,pt.z+off*side.z)
        normal.push(side.x*cs,sn,side.z*cs)
      }
      uv.push(az*.081,t*.0037)
      for(let k=0;k<4;k++){
        bones.push(si.getComponent(i,k))
        weights.push(sw.getComponent(i,k))
      }
    }
    rings.set(i,start)
    return start
  }
  for(const [i,j] of edges.values()){
    const a=ring(i),b=ring(j)
    for(let k=0;k<sides-(cuello?1:0);k++){
      const q=(k+1)%sides
      faces.push(a+k,a+q,b+k,a+q,b+q,b+k)
    }
  }
  g.setIndex(faces)
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(bones,4))
  g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4))
  cuerpo.add('orla'+prenda,pbr({t:'lino',esc:7,tono:cuello?0x69503b:cap?0xab977b:0xc1b08b,tipo:'tela',doble:true,g:cuerpo.un}),{geo:g})
}
