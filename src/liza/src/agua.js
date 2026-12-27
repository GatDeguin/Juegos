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
      float fase=d-.13-edad*.64;
      float banda=exp(-abs(fase)*16.)*paso.w*(1.-smoothstep(.04,1.45,edad));
      aguaN.xz+=(dp/max(.012,d))*banda*sin(fase*65.)*.27;
      estela=max(estela,banda);
    }
    float foco=clamp(1./max(.42,jac)-1.,-.28,.85);
    float rayos=.5+.5*n3(vec3(W*18.+aguaN.xz*2.,uT*.6));
    vec3 transmision=exp(-vec3(25.,19.,15.)*espesor);
    vec3 fondo=diffuseColor.rgb*(1.+foco*rayos*(.85-.53*uLl));
    diffuseColor.rgb=mix(fondo*transmision+vec3(.043,.039,.026)*(1.-transmision),vec3(.028,.024,.016),.39*pud);
    float cresta=1.-smoothstep(.64,.769,jac);
    gEspuma=clamp((cresta*.31+estela*.57)*smoothstep(.32,.64,rayos)*pud,0.,.65);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.43,.39),gEspuma);
    // El barro húmedo dispersa los reflejos puntuales de las antorchas.
    gRug=mix(gRug,mix(.41,.255,smoothstep(.18,.86,uMoja))+.135*(terron-.25)+.41*gEspuma,pud);
  }
`
class HojasFlotantes {
  constructor(){
    const r=azarDeCampo(9247)
    this.piezas=[];this.obj=new THREE.Object3D()
    const puntos=[],caras=[]
    for(let i=0;i<=8;i++){
      const t=i/8,ancho=.021*Math.sin(t*Math.PI)**.72+.0005
      for(const s of [-1,0,1])puntos.push((t-.5)*.103,.004*(s*s+Math.sin(t*4)),ancho*s)
      if(i)for(let k=0;k<2;k++){
        const a=i*3+k-3
        caras.push(a,a+1,a+3,a+3,a+1,a+4)
      }
    }
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(puntos,3))
    geo.setIndex(caras);geo.computeVertexNormals()
    const mat=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.53})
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
      _o.position.set(x,o.y+.007,z)
      _o.rotation.set(nz,o.giro+.26*Math.sin(t*.56+j),-nx,'ZXY')
      _o.scale.setScalar(o.esc)
      _o.updateMatrix();this.mesh.setMatrixAt(j,_o.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate=true
  }
}