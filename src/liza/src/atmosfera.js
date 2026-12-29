/* Atmósfera de la liza. El panorama conserva el relieve del horizonte.
   La bóveda, las nubes y el volumen de aire usan la misma dirección solar. */
const estratosGLSL = `
uniform int pasosCielo;
uniform float tormenta,cubierta,destello;
float nube(vec3 p){
  return n3(p)*.54+n3(2.13*p+8.7)*.286+n3(4.5*p-3.1)*.128+n3(9.1*p)*.046;
}
vec3 boveda(vec3 d,vec3 fondo){
  if(d.y<.018)return fondo;
  float sol=max(0.,dot(d,sd));
  float ras=exp(-d.y*3.8);
  float ocaso=(1.-smoothstep(.16,.48,sd.y))*(1.-est);
  vec3 cenit=mix(vec3(.068,.195,.435),vec3(.063,.098,.204),ocaso);
  vec3 linea=mix(vec3(.59,.71,.84),vec3(1.31,.57,.19),ocaso);
  vec3 aire=mix(cenit,linea,ras);
  aire=mix(aire,fog*1.18,cubierta*.65);
  aire+=sc*(.19*pow(sol,6.)+.53*pow(sol,32.))*(1.-cubierta*.74);
  aire=mix(aire,vec3(.006,.012,.044)+vec3(.06,.088,.15)*ras,est);
  aire+=sc*(1.-cubierta)*(.68*pow(sol,165.)+7.*smoothstep(.99957,.99996,sol));
  float paso=1./max(1.,float(pasosCielo));
  float tr=1.;
  vec3 luz=vec3(0.);
  // Intersección de cada rayo con una capa de nubes entre dos planos.
  // Trayecto finito junto al horizonte. Reducir el espesor aparente al
  // ras evita que las rebanadas de la integración se vean como franjas.
  float ang=sqrt(d.y*d.y+.048);
  float grosor=mix(.41,.95,smoothstep(.14,.51,d.y));
  vec3 dir=d/ang;
  vec3 viento=vec3(-.015*uT,0.,uT*.006)*(1.+tormenta);
  for(int i=0;i<12;i++){
    if(i>=pasosCielo||tr<.025)break;
    float h=(float(i)+.5)*paso;
    vec3 p=dir*(2.55+h*grosor)+viento;
    p.y+=.23*n3(p*.65+3.52);
    float borde=.095*pow(abs(2.*h-1.),2.);
    float forma=.635-.285*cubierta;
    float dens=smoothstep(forma+borde,forma+.18+borde,nube(p));
    if(dens<.002)continue;
    vec3 sombraP=p+sd*.24;
    float sombra=smoothstep(forma-.06,forma+.16,.68*n3(sombraP)+.32*n3(sombraP*2.13+8.7));
    float a=1.-exp(-dens*paso*3.15/(.42+ang));
    vec3 amb=mix(vec3(.29,.355,.46),vec3(.069,.092,.145),tormenta);
    vec3 directo=sc*(.18+1.25*(1.-sombra)+.36*h+.51*pow(sol,7.))*(1.-.77*cubierta);
    vec3 tinte=(amb*(.84+.57*h)+directo)*mix(1.,.087,est);
    tinte+=destello*vec3(.58,.68,1.)*.14;
    luz+=tr*a*tinte;
    tr*=1.-a;
  }
  vec3 capa=aire*tr+luz;
  // El fondo fotográfico queda en la franja baja, bajo las nubes.
  float mezcla=smoothstep(.025,.24,d.y)*mix(.84,.60,est);
  vec3 c=mix(fondo,capa,mezcla);
  c*=1.-.28*tormenta-.13*ocaso;
  float rayo=max(0.,dot(d,normalize(vec3(-.388,.39,-1.))));
  return c+destello*vec3(.13,.17,.30)*pow(rayo,29.);
}`

// Integral de dispersión frontal a resolución reducida. El canal A guarda
// la transmitancia. La composición limita el alcance en cada píxel de la espada.
function pasoDeBruma(){
  return pass(`${field}
    #include <packing>
    uniform sampler2D depth,mapaSol;
    uniform mat4 inversa,sombra;
    uniform vec4 hogares[10];
    uniform vec3 origen,sol,niebla,tinte;
    uniform vec2 tanF;
    uniform float densidad,tiempo,intensidad;
    uniform int pasos;
    float visibilidad(vec3 p){
      vec3 q=(sombra*vec4(p,1.)).xyz;
      float borde=max(abs(q.x-.5),abs(q.y-.5));
      if(borde>=.5)return 1.;
      float altura=unpackRGBAToDepth(texture2D(mapaSol,q.xy));
      return mix(.18,1.,max(smoothstep(.43,.5,borde),smoothstep(-.004,.002,altura-q.z)));
    }
    void main(){
      float z=11./(220.-219.95*texture2D(depth,u).r);
      vec3 v=(inversa*vec4((2.*u-1.)*tanF,-1.,0.)).xyz;
      float l=min(z,27.)*length(v);
      vec3 d=normalize(v);
      float ds=max(0.,l-1.6)/float(pasos);
      // Fase de Henyey-Greenstein normalizada para un medio poco denso.
      float coseno=clamp(dot(d,sol),-1.,1.);
      float fase=.085+.093*.64/pow(1.36-1.2*coseno,1.5);
      float T=1.;
      vec3 S=vec3(0.);
      for(int i=0;i<10;i++){
        if(i>=pasos)break;
        vec3 p=origen+d*(1.6+(float(i)+.5)*ds);
        vec3 q=p*vec3(.24,.41,.24)+vec3(-tiempo*.053,0.,tiempo*.019);
        float vapor=.65*n3(q)+.35*n3(q*2.73);
        float bajo=exp(-max(.0,p.y)*.85);
        float banco=smoothstep(.39,.67,vapor);
        float rho=densidad*(.22+1.26*banco)*(.28+.72*bajo);
        rho*=1.+bajo*banco*.48;
        float a=1.-exp(-rho*ds);
        float luz=visibilidad(p)*(1.-.58*smoothstep(.28,.75,n3(q+sol*.66)));
        S+=T*a*(niebla*(.60+.37*luz)+tinte*luz*intensidad*fase*1.73);
        T*=1.-a;
      }
      // Integral de 1/(r² + radio²) en un tramo finito del rayo hasta la
      // superficie opaca. Un radio de fuente evita singularidades en la llama.
      float fuego=0.;
      for(int i=0;i<10;i++){
        vec3 q=hogares[i].xyz-origen;
        float z0=dot(q,d);
        vec3 radial=q-z0*d;
        float b2=dot(radial,radial);
        if(b2>=6.25||z0<-.6||z0>l+2.5)continue;
        float b=sqrt(b2+(i<6?.034:.012));
        float integral=(atan((l-z0)/b)+atan(z0/b))/b;
        fuego+=integral*(i<6?.74:1.91)*hogares[i].w*(1.-smoothstep(.03,6.25,b2));
      }
      S+=vec3(1.,.309,.060)*fuego*T*densidad*.061;
      gl_FragColor=vec4(S,T);
    }`,{tNoise:grano3D,depth:null,mapaSol:null,sombra:new THREE.Matrix4(),hogares:[...lumbres.focos,...luzPalco],
      inversa:new THREE.Matrix4(),origen:V(),sol:V(),niebla:V(),tinte:V(),
      tanF:new THREE.Vector2(),densidad:0,tiempo:0,intensidad:0,pasos:6})
}
function integrarBruma(post,depth,am){
  if(!post.volumen)return
  const m=post.mVol||(post.mVol=pasoDeBruma()),u=m.uniforms
  u.depth.value=depth
  u.mapaSol.value=Mundo.sun.shadow.map.texture
  u.sombra.value.copy(Mundo.sun.shadow.matrix)
  u.inversa.value.copy(camera.matrixWorld)
  u.origen.value.setFromMatrixPosition(camera.matrixWorld)
  u.sol.value.copy(Mundo.sd)
  u.niebla.value.set(...am.niebla)
  u.tinte.value.set(...am.sol)
  const p=camera.projectionMatrixInverse.elements
  u.tanF.value.set(p[0],p[5]);u.tiempo.value=Mundo.uT.value
  u.densidad.value=.006+am.dens*.84
  u.intensidad.value=am.rayo+.16*Mundo.uS.destello.value
  u.pasos.value=post.q===PERFILES.ultra?10:5
  post.run(m,post.volumen)
}

// Separar el azar visual del generador que gobierna decisiones del contrincante.
function azarDeCampo(semilla){
  return ()=>((semilla=(Math.imul(semilla,1664525)+1013904223)>>>0)/4294967296)
}
function relampago(){
  const rand=azarDeCampo(12670),puntos=[],colores=[]
  function rama(a,b,n,brillo){
    if(n===0){
      puntos.push(...a.toArray(),...b.toArray())
      for(let i=0;i<2;i++)colores.push(brillo*.62,brillo*.79,brillo)
      return
    }
    const m=a.clone().lerp(b,.5),d=a.distanceTo(b)
    m.x+=d*(rand()-.5)*.48;m.z+=d*(rand()-.5)*.27
    rama(a,m,n-1,brillo);rama(m,b,n-1,brillo)
    if(n>=3&&rand()<.68&&brillo>.29){
      rama(m,m.clone().add(V((rand()-.5)*d*1.55,-d*.49,d*.22)),n-2,brillo*.44)
    }
  }
  rama(V(-21,42,-53),V(-18,1,-55),7,1)
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(puntos,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colores,3))
  const mat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,
    fog:false,blending:THREE.AdditiveBlending})
  const r=new THREE.LineSegments(geo,mat)
  r.scale.setScalar(1.52);r.visible=false;r.renderOrder=1;scene.add(r)
  return r
}
function climaDelCielo(m,t){
  const fase=(t+16.4)%19
  const activo=m.am.lluvia&&!Opc.estable&&!m.sinDestellos.matches
  const energia=activo&&fase<1?smooth(fase/.13)*Math.exp(-Math.max(0,fase-.13)*5.5)*(1-smooth((fase-.76)/.24)):0
  Snd.relampago(energia)
  m.rayo.visible=energia>.01
  m.rayo.material.color.setRGB(5*energia,5*energia,6*energia)
  m.uS.destello.value=energia
  m.hemi.intensity=m.am.hemi*.86+energia*.32
  m.sun.intensity=m.am.solK*(m.am.lluvia?1.14:1.085)+energia*.74
}

// Banderas de 18 × 6 paños. Los siete puntos del mástil son fijos y
// las restricciones cruzadas evitan que el viento estire el escudo.
function ondear(f,t,dt,lluvia){
  const geo=f.f.geometry,x=geo.attributes.position.array,b=f.b
  const W=19,H=7,n=W*H
  if(!f.antes){
    f.antes=b.slice()
    const tiras=[]
    const unir=(i,j,k)=>{
      const a=i*3,c=j*3
      tiras.push(a,c,Math.hypot(b[a]-b[c],b[a+1]-b[c+1]),i%W===0?0:j%W===0?1:.5,k)
    }
    for(let i=0;i<n;i++){
      if(i%W)unir(i-1,i,1)
      if(i>=W&&i%W){
        unir(i-W,i,.97)
        unir(i-W-1,i,.37)
        unir(i-1,i-W,.37)
      }
      if(i%W>1)unir(i-2,i,.24)
    }
    f.tiras=new Float32Array(tiras)
  }
  if(!dt)return
  const o=f.antes,h=Math.min(.033,dt),h2=h*h
  const marcha=Math.pow(.915,h*60)*clamp(h/(f.dt||h),0,1.5)
  f.dt=h
  const viento=lluvia?1.44:1
  for(let i=0;i<n;i++){
    if(i%W===0)continue
    const a=i*3,dist=b[a],z=x[a+2],y=x[a+1]
    const fase=t*5.3*viento-dist*5.6+f.s
    const rafaga=Math.sin(fase+.71*y)+.36*Math.sin(fase*1.68-y*4.)
    const vx=(x[a]-o[a])*marcha,vy=(y-o[a+1])*marcha,vz=(z-o[a+2])*marcha
    o[a]=x[a];o[a+1]=y;o[a+2]=z
    x[a]+=vx+h2*(22*viento+9*(b[a]-x[a]))
    x[a+1]+=vy+h2*(-6.5+2.1*rafaga+16*(b[a+1]-y))
    x[a+2]+=vz+h2*(rafaga*95*f.k*viento-z*29)
  }
  const li=f.tiras
  const iter=Post.q===PERFILES.ultra?3:2
  for(let it=0;it<iter;it++)for(let j=0;j<li.length;j+=5){
    const a=li[j],c=li[j+1],dx=x[c]-x[a],dy=x[c+1]-x[a+1],dz=x[c+2]-x[a+2]
    const l=Math.sqrt(dx*dx+dy*dy+dz*dz)
    const k=(1-li[j+2]/Math.max(l,.00001))*li[j+4],u=k*li[j+3],v=k-u
    x[a]+=dx*u;x[a+1]+=dy*u;x[a+2]+=dz*u
    x[c]-=dx*v;x[c+1]-=dy*v;x[c+2]-=dz*v
  }
  f.f.rotation.y=-.53+.21*Math.sin(t*.49+f.s)
  normalesDeTela(geo,W)
}
