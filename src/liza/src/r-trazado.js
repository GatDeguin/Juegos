/* Trazado híbrido en espacio mundo. El primer impacto lo rasteriza Three.js.
   Dos árboles BVH en la misma textura: vallado fijo y geometría móvil.
   Cada fila representa una caja con salto o una primitiva de superficie. */
const RayosLiza=(()=>{
  const maxNodos=768,datos=new Float32Array(maxNodos*16)
  const mapa=new THREE.DataTexture(datos,4,maxNodos,THREE.RGBAFormat,THREE.FloatType)
  mapa.minFilter=mapa.magFilter=THREE.NearestFilter
  mapa.generateMipmaps=false
  const un={
    rtMapa:{value:mapa},rtN:{value:0},rtMovil:{value:0},
    rtSol:{value:V()},rtLuz:{value:V()},rtAmb:{value:V()}
  }
  const acero=[.43,.47,.51,.84],hierro=[.18,.19,.21,.62],palo=[.136,.072,.034,0]
  const piel=[.53,.285,.162,0],cuero=[.123,.052,.019,0],lino=[.53,.415,.28,0]
  const tela=[.18,.065,.029,0],llama=[1,.415,.103,4]
  const pool=[],lista=[],ejes=['x','y','z']
  const comparadores=ejes.map(e=>(a,b)=>a.centro[e]-b.centro[e])
  let n=0,filas=0,fijas=0
  const a=V(),b=V(),c=V(),d=V()
  function pieza(A,B,r,color,C=null){
    const p=pool[n]||(pool[n]={a:V(),b:V(),c:V(),min:V(),max:V(),centro:V()})
    p.a.copy(A);p.b.copy(B);p.r=r;p.color=color
    p.min.copy(A).min(B);p.max.copy(A).max(B)
    if(C){
      p.c.copy(C);p.min.min(C);p.max.max(C)
    }else p.c.setScalar(0)
    p.min.addScalar(-r-.0001);p.max.addScalar(r+.0001)
    p.centro.addVectors(p.min,p.max).multiplyScalar(.5)
    lista[n++]=p
  }
  // Preorden. Cuando el rayo no alcanza la caja, -A.w señala la primera
  // fila que queda fuera de ella. No hacen falta recursión ni pila en GLSL.
  function nodo(ini,fin){
    const o=16*filas++
    if(fin-ini===1){
      const p=lista[ini]
      p.a.toArray(datos,o);datos[o+3]=p.r
      p.b.toArray(datos,o+4);p.c.toArray(datos,o+8)
      datos.set(p.color,o+12)
      return
    }
    a.setScalar(Infinity);b.setScalar(-Infinity)
    for(let i=ini;i<fin;i++){a.min(lista[i].min);b.max(lista[i].max)}
    a.toArray(datos,o);b.toArray(datos,o+4)
    d.subVectors(b,a)
    const eje=d.x>d.y?(d.x>d.z?0:2):(d.y>d.z?1:2)
    const orden=lista.slice(ini,fin).sort(comparadores[eje])
    for(let i=0;i<orden.length;i++)lista[ini+i]=orden[i]
    const mitad=(ini+fin)>>1
    nodo(ini,mitad);nodo(mitad,fin)
    datos[o+3]=-filas
  }
  function valla(){
    const postes=Mundo.posts
    for(let i=0;i<postes.length;i++){
      const [x,z]=postes[i],[u,v]=postes[(i+1)%postes.length]
      pieza(a.set(x,.04,z),b.set(x,1.34,z),.077,palo)
      for(const y of [.48,1.04])pieza(a.set(x,y,z),b.set(u,y,v),.05,palo)
    }
    if(n)nodo(0,n)
    fijas=filas
  }
  function arma(hoja){
    if(!hoja?.model.visible||!hoja.model.parent)return
    const m=hoja.model,L=hoja.L
    if(hoja.id==='maza'||hoja.id==='garrote'){
      pieza(hoja.h,hoja.t,.021,palo)
      pieza(a.copy(hoja.h).lerp(hoja.t,.77),hoja.t,hoja.id==='maza'?.063:.037,hoja.id==='maza'?hierro:palo)
      return
    }
    const metal=m.userData.metal
    const perfil=m.children.find(q=>q.material===metal)?.geometry.attributes.position
    if(!perfil)return
    const orientar=p=>p.applyQuaternion(m.quaternion).add(m.position)
    const ancho=hoja.w.two?.123:hoja.id==='bracamarte'?.064:.094
    pieza(orientar(a.set(-ancho,.071,0)),orientar(b.set(ancho,.071,0)),.009,acero)
    pieza(orientar(a.set(0,hoja.w.two?-.182:-.071,0)),hoja.h,.015,cuero)
    // bladeGeo emite 16 caras por tramo, cada una con dos triángulos.
    // Usar los dos filos reales, incluidas las muescas y la curva del bracamarte.
    const filo=(p,i)=>{
      p.fromBufferAttribute(perfil,i)
      p.z+=m.userData.flex.value*Math.sin(Math.PI*clamp((p.y-.072)/(L-.072),0,1))
      return orientar(p)
    }
    for(let i=0;i+95<perfil.count;i+=96){
      filo(a,i);filo(b,i+1);filo(c,i+48);filo(d,i+49)
      pieza(a,b,0,acero,c);pieza(c,b,0,acero,d)
    }
  }
  function actor(e,primera=false){
    if(!e?.group.visible)return
    const p=primera?e.pa:e.p,gear=primera?e.gear:e.spec.gear
    if(!primera||e.alive){
      for(const h of BONES){
        if(primera&&(h.a<4||h.a>8))continue
        const tipo=armorAt(gear,h.z)
        const mat=tipo==='placa'?acero:tipo==='malla'?hierro:tipo==='piel'?piel:tipo==='paño'?lino:tela
        const r=h.r*(primera?1.03:e.spec.scale)*(tipo==='placa'?1.12:1)
        pieza(a.copy(p[h.a]).lerp(p[h.b],h.u),b.copy(p[h.a]).lerp(p[h.b],h.w),r,mat)
      }
      for(const i of [6,9])pieza(p[i],p[i],.042,gear.arms==='guanteletes'?acero:cuero)
    }
    if(primera||e.armed)arma(e.blade)
    if(e.loose)arma(e.loose)
  }
  function actualizar(){
    const modo=Opc.trazado||'auto'
    un.rtN.value=0
    if(modo==='no'||(modo!=='si'&&(Post.q.ao<9||Post.scale<.82)))return
    n=filas=0
    if(!fijas)valla()
    n=0;filas=fijas
    actor(Game.en)
    if(Game.av?.e.group.visible)actor(Game.av.e)
    else actor(Game.pl,true)
    for(const {f,l} of Mundo.fires){
      if(!l||l.intensity<=0)continue
      const {x,y,z}=f.position,r=y>2?.114:.235
      // Trace the support as well as the emissive tip, using the mesh anchors.
      if(y>2){
        pieza(a.set(x,0,z),b.set(x,2.45,z),.036,palo)
        pieza(a.set(x,2.42,z),b.set(x,2.5,z),.107,hierro)
      }else{
        pieza(a.set(x,.57,z),b.set(x,.72,z),.28,hierro)
      }
      pieza(a.set(x,y+r*.6,z),b.set(x,y+r*2.75,z),r*.76,llama)
    }
    // Un modelo futuro más complejo nunca debe escribir fuera del atlas.
    if(!n||filas+2*n-1>maxNodos)return
    nodo(0,n)
    un.rtMovil.value=fijas
    un.rtSol.value.copy(Mundo.sd)
    un.rtLuz.value.set(...Mundo.am.sol).multiplyScalar(Mundo.sun.intensity/Math.PI)
    un.rtAmb.value.set(...Mundo.am.niebla).multiplyScalar(.75).addScalar(Mundo.hemi.intensity*.36)
    un.rtN.value=filas
    mapa.needsUpdate=true
  }
  return {un,actualizar}
})()

// Intersecciones directas. No se usa la profundidad de pantalla ni la imagen
// del cuadro anterior: un objeto detrás de la cámara también puede aparecer.
const trazadoGLSL=`
uniform highp sampler2D rtMapa;
uniform int rtN,rtMovil;
uniform vec3 rtSol,rtLuz,rtAmb;

float rtBola(vec3 o,vec3 d,float r){
  float b=dot(o,d),h=b*b-dot(o,o)+r*r;
  return h<0.?1e4:-b-sqrt(max(0.,h));
}
float rtCapsula(vec3 o,vec3 d,vec3 eje,float r,out vec3 N){
  float l2=dot(eje,eje);
  float l=max(.0000001,l2),v=dot(d,eje),w=dot(o,eje);
  vec3 q=o-eje*clamp(w/l,0.,1.);
  if(dot(q,q)<=r*r)return 1e4;
  float t=1e4;
  if(l2>.0000001){
    float a=l-v*v,b=l*dot(o,d)-w*v,c=l*(dot(o,o)-r*r)-w*w;
    float h=b*b-a*c;
    if(h>=0.&&a>.00000001){
      float u=(-b-sqrt(h))/a, y=w+u*v;
      if(y>=0.&&y<=l)t=u;
    }
  }
  if(t==1e4){
    float t0=rtBola(o,d,r),t1=rtBola(o-eje,d,r);
    t=min(t0,t1);
  }
  N=(o+t*d-eje*clamp((w+t*v)/l,0.,1.))/r;
  return t;
}
// Möller–Trumbore de doble cara sobre el perfil flexible.
float rtTriangulo(vec3 o,vec3 d,vec3 e1,vec3 e2,out vec3 N){
  vec3 h=cross(d,e2);
  float det=dot(e1,h);
  if(abs(det)<1.e-9)return 1e4;
  float u=dot(o,h)/det;
  if(u<0.||u>1.)return 1e4;
  vec3 q=cross(o,e1);
  float v=dot(d,q)/det;
  if(v<0.||u+v>1.)return 1e4;
  N=normalize(cross(e1,e2))*sign(det);
  return dot(e2,q)/det;
}
bool rtBuscar(vec3 origen,vec3 dir,bool sombra,inout float limite,out vec3 N,out vec4 mat){
  vec3 rd=mix(vec3(.000001),dir,greaterThan(abs(dir),vec3(.000001)));
  vec3 inv=1./rd;
  int i=sombra?rtMovil:0,mejor=-1;
  while(i<rtN){
    vec4 a=texelFetch(rtMapa,ivec2(0,i),0);
    vec3 b=texelFetch(rtMapa,ivec2(1,i),0).xyz;
    if(a.w<0.){
      vec3 x=(a.xyz-origen)*inv,y=(b-origen)*inv;
      vec3 m=min(x,y),M=max(x,y);
      float cerca=max(.002,max(m.x,max(m.y,m.z)));
      float lejos=min(limite,min(M.x,min(M.y,M.z)));
      i=cerca>lejos?int(-a.w):i+1;
      continue;
    }
    vec3 n;
    float t;
    if(a.w==0.){
      vec3 c=texelFetch(rtMapa,ivec2(2,i),0).xyz;
      t=rtTriangulo(origen-a.xyz,dir,b-a.xyz,c-a.xyz,n);
    }else t=rtCapsula(origen-a.xyz,dir,b-a.xyz,a.w,n);
    if(t>.009&&t<limite){
      if(sombra&&texelFetch(rtMapa,ivec2(3,i),0).a<2.)return true;
      if(!sombra){limite=t;mejor=i;N=n;}
    }
    ++i;
  }
  if(mejor<0)return false;
  mat=texelFetch(rtMapa,ivec2(3,mejor),0);
  return true;
}
vec4 rtReflejo(vec3 P,vec3 normalMundo,vec3 incidente,float rug){
  vec3 R=reflect(incidente,normalMundo),O=P+.006*normalMundo;
  float t=12.;
  vec3 N;vec4 mat;
  bool piso=R.y<-.001&&O.y>0.&&-O.y/R.y<t;
  if(piso)t=-O.y/R.y;
  if(!rtBuscar(O,R,false,t,N,mat)){
    if(!piso)return vec4(0.);
    vec2 w=(O+t*R).xz;
    float tierra=.65+.65*n3(vec3(w*1.72,.25));
    mat=vec4(vec3(.19,.134,.091)*tierra*(1.-.58*uMoja),0.);
    N=vec3(0.,1.,0.);
  }
  float nl=max(dot(N,rtSol),0.);
  vec3 L=mat.rgb*(rtAmb*(.63+.32*N.y)+nl*rtLuz);
  if(mat.a>2.)L=mat.rgb*mat.a;
  else if(mat.a>.1){
    vec3 H=normalize(rtSol-R);
    L+=rtLuz*mat.a*(.095+2.55*pow(max(0.,dot(N,H)),36.));
  }
  // Atenuar la zona de contacto: las cápsulas no copian los pliegues.
  float peso=smoothstep(.012,.079,t)*(1.-smoothstep(.155,.63,rug))*(1.-smoothstep(6.,12.,t));
  return vec4(L,peso/(1.+t*rug*.27));
}
bool rtSombra(vec3 P,vec3 N,float dist){
  vec4 m;vec3 n;
  return rtBuscar(P+.007*N,rtSol,true,dist,n,m);
}
`

const aceroRT=`
  if(rtN>0&&roughnessFactor<.67){
    vec3 rtNormal=normalize(normal*mat3(viewMatrix));
    vec4 localRT=rtReflejo(vWp,rtNormal,normalize(vWp-cameraPosition),roughnessFactor);
    reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,
      localRT.rgb*material.specularColor,.62*localRT.a);
    if(dot(rtNormal,rtSol)>.01&&rtSombra(vWp,rtNormal,2.8)){
      reflectedLight.directSpecular*=.62;
      reflectedLight.directDiffuse*=.74;
    }
  }
`
