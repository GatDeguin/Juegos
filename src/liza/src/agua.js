/* Charcos de la pista. Metros, segundos, profundidad efectiva de 3,5 cm.
   Una sola descripción de las ondas alimenta la malla, sus normales y la flotación. */
const cubetas=[[1.21,1.08,.96,1.34],[-1.78,-.90,1.31,.88],[.12,-3.72,1.65,.79]]
const trenesDeAgua=[
  [ .43, .44,.0057,.188],
  [-.76, .29,.0033,.139],
  [1.32, .18,.0019,.097]
].map(([ang,longitud,a,s])=>{
  const k=2*Math.PI/longitud
  return {x:Math.cos(ang),z:Math.sin(ang),a,s,k,w:Math.sqrt(9.81*k*Math.tanh(.035*k))}
})
const aguaGLSL=`
float cuenca(vec2 w){
  float d=10.;
  ${cubetas.map(([x,z,a,b])=>'d=min(d,length((w-vec2('+x.toFixed(4)+','+z.toFixed(4)+'))/vec2('+a.toFixed(4)+','+b.toFixed(4)+')));').join('\n')}
  return 1.-smoothstep(.58,1.06,d);
}
void ola(vec2 p,vec2 d,float k,float w,float a,float s,float fuerza,
  inout vec3 delta,inout vec3 X,inout vec3 Z){
  float f=k*dot(p,d)-w*uT;
  float c=cos(f)*fuerza,b=sin(f)*fuerza;
  delta+=vec3(d.x*s*c/k,a*b,d.y*s*c/k);
  vec3 grad=vec3(-d.x*s*b,a*k*c,-d.y*s*b);
  X+=d.x*grad;
  Z+=d.y*grad;
}
vec3 oleaje(vec2 p,float fuerza,out vec3 normalAgua,out float jac){
  vec3 delta=vec3(0.),X=vec3(1.,0.,0.),Z=vec3(0.,0.,1.);
  ${trenesDeAgua.map(({x,z,a,s,k,w})=>'ola(p,vec2('+x+','+z+'),'+k+','+w+','+a+','+s+',fuerza,delta,X,Z);').join('\n')}
  jac=X.x*Z.z-X.z*Z.x;
  normalAgua=normalize(cross(Z,X));
  return delta;
}
`
function desplazarBarro(v){
  return v.replace('varying vec3 vR;',`uniform float uMoja,uT,uNie,uRojo;
    uniform sampler2D tH,tRojo;
    ${aguaGLSL}
    varying vec3 vR;`).replace('vR=position;',`
      float zona=cuenca(position.xz)*smoothstep(.16,1.,uMoja);
      vec3 N;float J;
      if(zona>.0)transformed+=oleaje(position.xz,zona,N,J);
      if(uNie>.5&&max(abs(position.x),abs(position.z))<6.45){
        vec2 hv=position.xz/13.+.5;
        vec3 marca=texture2D(tH,hv).rgb;
        transformed.y+=.005*marca.b-.009*marca.r;
        if(uRojo>.5)transformed.y-=.003*texture2D(tRojo,hv).r;
      }
      vR=position;`)
}
const superficieDeAgua=`
  float espesor=clamp((uCh-lo+.02)*.15,.003,.043)*pud;
  float fuerza=cuenca(W)*smoothstep(.16,1.,uMoja);
  espesor+=.034*fuerza;
  vec3 aguaN=vec3(0.,1.,0.);
  float jac=1.,estela=0.;
  if(pud>.08){
    vec3 delta=oleaje(W,max(fuerza,pud*(.065+uLl*.50)),aguaN,jac);
    for(int k=0;k<6;k++){
      vec4 paso=uOnda[k];
      float edad=uT-paso.z;
      if(edad<0.||edad>1.45)continue;
      vec2 dp=W-paso.xy;
      if(dot(dp,dp)>1.52)continue;
      float d=length(dp);
      float fase=d-.108-edad*.64+.021*(n3(vec3(W*11.,2.))-.5);
      float banda=exp(-abs(fase)*11.)*paso.w*(1.-smoothstep(.04,1.45,edad));
      float ondas=sin(fase*82.)+.42*sin((fase+.038)*146.);
      aguaN.xz+=(dp/max(.012,d))*banda*ondas*.30;
      estela=max(estela,banda);
    }
    float foco=clamp(1./max(.42,jac)-1.,-.28,.85);
    float rayos=.5+.5*n3(vec3(W*18.+aguaN.xz*2.,uT*.6));
    // Refracción aire-agua hasta el lecho. Desviar las dos proyecciones
    // de barro en metros en vez de desplazar la silueta de las botas.
    vec3 vista=normalize(vWp-cameraPosition);
    vec3 r=refract(vista,normalize(aguaN),1./1.333);
    vec2 lecho=r.xz*espesor/max(.25,-r.y);
    // La microtextura del fondo se proyecta en el mismo punto refractado.
    float granoLecho=texture2D(tN,(W+lecho)*.42).z;
    vec3 tierra=mix(texture2D(tC,uvt+lecho*.42).rgb,
      texture2D(tC,uv2+mat2(.8,.6,-.6,.8)*lecho*.31).rgb,mz)*bt;
    float peso=smoothstep(.008,.034,espesor)*(1.-gm)*(1.-sn)*(1.-hu.g);
    vec3 transmision=exp(-vec3(22.,17.,14.)*espesor);
    vec3 fondo=mix(diffuseColor.rgb,tierra*(1.-.50*wet),peso*.82);
    fondo*=1.+foco*rayos*(.85-.53*uLl)+peso*.34*(granoLecho-.5);
    diffuseColor.rgb=mix(fondo*transmision+vec3(.043,.039,.026)*(1.-transmision),vec3(.028,.024,.016),.39*pud);
    float cresta=1.-smoothstep(.64,.769,jac);
    // El detalle fino se integra al alejarse, sin cuadros blancos sobre la onda.
    float fino=1.-smoothstep(.003,.018,max(length(dFdx(W)),length(dFdy(W))));
    vec3 nube=vec3(W*68.+aguaN.xz*1.4,uT*1.65);
    float vidrio=n3(nube)*.61+n3(nube*2.17+.47)*.39;
    float burbujas=mix(.11,smoothstep(.54,.78,vidrio),fino);
    gEspuma=clamp((cresta*.056+estela*.43)*burbujas*pud,0.,.4);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.43,.39),gEspuma);
    // El barro húmedo dispersa los reflejos puntuales de las antorchas.
    gRug=mix(gRug,mix(.48,.213,smoothstep(.18,.86,uMoja))+.105*(terron-.25)+.41*gEspuma,pud);
    aguaN.xz*=mix(.55,.78,uLl);
  }
`
class HojasFlotantes {
  constructor(){
    const r=azarDeCampo(9247)
    this.piezas=[];this.obj=new THREE.Object3D()
    const puntos=[],caras=[],uv=[]
    for(let i=0;i<=8;i++){
      const t=i/8,ancho=.021*Math.sin(t*Math.PI)**.72+.0005
      for(const s of [-1,0,1]){
        uv.push(t,.5+s*.5)
        puntos.push((t-.5)*.103,.004*(s*s+Math.sin(t*4)),ancho*s)
      }
      if(i)for(let k=0;k<2;k++){
        const a=i*3+k-3
        caras.push(a,a+1,a+3,a+3,a+1,a+4)
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(puntos,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geo.setIndex(caras);geo.computeVertexNormals()
    const mat=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.41,map:nervadura()})
    this.mesh=new THREE.InstancedMesh(geo,mat,cubetas.length*7)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled=false;this.mesh.receiveShadow=true
    this.mesh.renderOrder=0
    for(const [x,z,a,b] of cubetas)for(let i=0;i<7;i++){
      const ang=r()*2*Math.PI,dist=.12+.32*r()
      this.mesh.setColorAt(this.piezas.length,new THREE.Color([0x83612a,0x93612c,0x5a5226,0x765032][i%4]))
      this.piezas.push({x:x+a*Math.cos(ang)*dist,z:z+b*Math.sin(ang)*dist,
        giro:r()*6.28,esc:.57+r()*.47,y:0,v:0})
    }
    scene.add(this.mesh)
  }
  update(t,dt,humedad){
    this.mesh.visible=humedad>.25
    if(!this.mesh.visible)return
    const _o=this.obj,amp=smooth((humedad-.16)/.84)
    const reset=this.t==null||t<this.t||t-this.t>.12
    this.t=t
    const h=clamp(dt,0,.05)*.5
    for(let j=0;j<this.piezas.length;j++){
      const o=this.piezas[j]
      let x=o.x+.063*Math.sin(t*.59+o.giro),z=o.z+.037*Math.sin(t*.88+j),y=0,nx=0,nz=0
      for(const onda of Mundo.uG.uOnda.value){
        const edad=t-onda.z
        if(edad<0||edad>1.45||onda.w<=0)continue
        const dx=x-onda.x,dz=z-onda.y,d=Math.hypot(dx,dz)
        if(d>1.23||d<.002)continue
        const fase=d-.108-edad*.64
        const k=onda.w*amp*Math.exp(-Math.abs(fase)*11)*(1-smooth((edad-.04)/1.41))
        x+=k*.049*dx/d;z+=k*.049*dz/d
        y+=.007*k*Math.sin(82*fase)
        nx+=k*.21*dx/d;nz+=k*.21*dz/d
      }
      for(const q of trenesDeAgua){
        const f=q.k*(q.x*x+q.z*z)-q.w*t, c=Math.cos(f)*amp
        y+=Math.sin(f)*q.a*amp;nx+=q.x*q.k*q.a*c;nz+=q.z*q.k*q.a*c
      }
      // Empuje vertical proporcional al volumen sumergido y arrastre viscoso.
      if(reset){o.y=y;o.v=0}
      for(let k=0;k<2;k++){
        o.v+=((y-o.y)*790-o.v*33)*h
        o.y+=o.v*h
      }
      _o.position.set(x,o.y+.001,z)
      _o.rotation.set(nz,o.giro+.26*Math.sin(t*.56+j),-nx,'ZXY')
      _o.scale.setScalar(o.esc)
      _o.updateMatrix();this.mesh.setMatrixAt(j,_o.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate=true
  }
}

// Una sola tanda de gotas, sin estado por cuadro. Compartir uOnda con el
// agua hace que cada pisada tenga un único reloj para onda, espuma y vuelo.
function crearSalpicado(m){
  const geo=new THREE.BufferGeometry(),r=azarDeCampo(38752),p=[],sem=[]
  for(let i=0;i<6;i++)for(let k=0;k<64;k++){
    const a=(k+r())*Math.PI/32
    p.push(i,Math.cos(a),Math.sin(a));sem.push(r(),r(),r())
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  geo.setAttribute('sem',new THREE.Float32BufferAttribute(sem,3))
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uT:m.uT,uOnda:m.uG.uOnda,uMoja:m.uMoja,alto:{value:720},cielo:m.uS.fog,sol:m.uS.sd},
    vertexShader:`uniform float uT,alto,uMoja;
      uniform vec3 sol;
      uniform vec4 uOnda[6];
      attribute vec3 sem;
      varying float brillo;
      varying vec2 eje;
      ${aguaGLSL}
      void main(){
        vec4 golpe=uOnda[int(position.x)];
        float t=uT-golpe.z;
        float fuerza=cuenca(golpe.xy)*smoothstep(.26,.88,uMoja)*clamp(golpe.w,0.,1.);
        float v=(.45+1.95*sem.x*sem.x)*sqrt(fuerza);
        float y=t*(v-4.905*t);
        if(t<0.||y<0.||fuerza<.02){
          gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
        }
        vec2 vel=position.yz*(.47+1.14*sem.y)*sqrt(fuerza);
        vec2 q=golpe.xy+position.yz*.067+vel*t*(1.-.53*t);
        vec3 w=vec3(q.x,.006+y,q.y);
        vec4 c=viewMatrix*vec4(w,1.);
        vec3 d=normalize(cameraPosition-w);
        vec3 mov=vec3(vel.x,v-9.81*t,vel.y);
        eje=normalize((mat3(viewMatrix)*mov).xy+vec2(.0001));
        brillo=pow(max(0.,dot(normalize(d+sol),normalize(mov))),9.);
        gl_Position=projectionMatrix*c;
        gl_PointSize=clamp(alto*(.003+.008*sem.z)*projectionMatrix[1][1]/max(.24,-c.z),1.,10.);
      }`,fragmentShader:`
      uniform vec3 cielo;
      varying float brillo;
      varying vec2 eje;
      void main(){
        vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.);
        vec2 p=vec2(dot(q,vec2(-eje.y,eje.x))*1.53,dot(q,eje));
        float l=dot(p,p);
        float glint=1.-smoothstep(.00,.37,length(q-vec2(-.1,.28)));
        vec3 c=cielo*(.49+1.22*l)+vec3(.71,.82,.98)*(glint+brillo)*2.45;
        gl_FragColor=vec4(c,(1.-smoothstep(.55,1.,l))*.79);
      }`
  })
  const gotas=new THREE.Points(geo,mat)
  gotas.layers.set(1);gotas.frustumCulled=false;gotas.renderOrder=4
  scene.add(gotas)
  return gotas
}

function nervadura(){
  const c=document.createElement('canvas')
  c.width=192;c.height=80
  const g=c.getContext('2d')
  g.fillStyle='#c6aa82';g.fillRect(0,0,192,80)
  const r=azarDeCampo(373)
  for(let i=0;i<640;i++){
    g.fillStyle=r()>.29?'#53433460':'#2f231a89'
    g.fillRect(r()*192,r()*80,r()*6,r()*4)
  }
  g.beginPath();g.moveTo(0,40);g.lineTo(192,40)
  for(let i=0;i<8;i++)for(const s of [-1,1]){
    const x=i*21
    g.moveTo(x,40);g.quadraticCurveTo(x+21,40+s*14,x+43,40+s*39)
  }
  g.strokeStyle='#776042';g.lineWidth=2;g.stroke()
  const t=new THREE.CanvasTexture(c);t.anisotropy=4
  return t
}
