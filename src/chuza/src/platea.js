import * as T from 'three'
import {Hueso} from './cuerpo.js'
import {geoQ,ver} from './recursos.js'
import {mat} from './pintura.js'

// Una pose de banco por modelo, a partir del esqueleto y pesos del juego.
// Agrupar vértices en el espacio de reposo antes del skinning y conservar
// mayor resolución en la cara. La ropa y el pelo no se sueldan a la piel.
export function espectador(B,m,variante){
  const H=new Hueso(m),V=T.Vector3
  H.resolver()
  const cadera=H.h[H.ix.Hips].z
  for(const [s,k] of [['Left',-1],['Right',1]]){
    H.apuntar(s+'UpLeg',new V(k*(variante?.06:.18),1,-.09),s+'Leg')
    H.apuntar(s+'Leg',new V(0,variante?-.09:.14,-1),s+'Foot')
    H.global(s+'Foot',new T.Quaternion())
    if(variante&&k<0){
      // Antebrazo elevado, palma bajo la barbilla.
      H.apuntar(s+'Arm',new V(-.14,.62,-.96),s+'ForeArm')
      H.apuntar(s+'ForeArm',new V(.66,.06,.89),s+'Hand')
      H.apuntar(s+'Hand',new V(.28,-.65,.88),s+'HandMiddle1')
      continue
    }
    H.apuntar(s+'Arm',new V(.025*k,.37,-1),s+'ForeArm')
    H.apuntar(s+'ForeArm',new V(-.32*k,.83,-.68),s+'Hand')
    H.apuntar(s+'Hand',new V(-.4*k,.5,-.85),s+'HandMiddle1')
  }
  const src=geoQ(B,m),attr=src.attributes.position
  const weights=ver(B,m.jw),bones=ver(B,m.ji),aux=ver(B,m.aux)
  const remap=[],cells=new Map(),vertices=[],faces=[],part=[]
  const v=new V(),p=new V(),q=new V()
  for(let i=0;i<attr.count;i++){
    v.fromBufferAttribute(attr,i)
    const id=aux[4*i],scale=v.z>1.47?108:24
    const key=[id,Math.round(v.x*scale),Math.round(v.y*scale),Math.round(v.z*scale)].join(',')
    if(!cells.has(key)){
      cells.set(key,vertices.length)
      vertices.push({sum:new V(),n:0})
      part.push(id)
    }
    const cell=vertices[remap[i]=cells.get(key)]
    q.setScalar(0)
    let w=0
    for(let j=i*4;j<i*4+4;j++){
      const k=bones[j]
      if(!weights[j])continue
      p.subVectors(v,H.h[k]).applyQuaternion(H.g[k]).add(H.p[k])
      q.addScaledVector(p,weights[j])
      w+=weights[j]
    }
    q.divideScalar(w)
    q.z-=cadera-.116
    if(id===5){
      q.x*=1.08
      q.y=(q.y-.058)*1.07+.058
      q.z+=(q.z-.785)*.073
    }
    cell.sum.add(q)
    cell.n++
  }
  const ix=src.index.array
  for(let i=0;i<ix.length;i+=3){
    const a=remap[ix[i]],b=remap[ix[i+1]],c=remap[ix[i+2]]
    if(a!==b&&b!==c&&a!==c)faces.push(a,b,c)
  }
  src.dispose()
  const g=new T.BufferGeometry()
  g.setFromPoints(vertices.map(a=>a.sum.divideScalar(a.n)))
  g.setAttribute('zona',new T.Float32BufferAttribute(part,1))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

const uniforme=()=>mat(`
  attribute float zona;
  attribute vec4 tono;
  uniform float uTiempo,uImpacto,uPie;
  uniform vec3 uSeguir;
  varying vec3 P,N,tela;
  varying float Z;
  varying vec3 cara;
  varying vec2 tipo;
  mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  void main(){
    vec3 v=position,n=normal;
    float seed=tono.w;
    cara=position;
    tipo=vec2(zona,fract(seed*3.36));
    if(zona>4.5){
      float larga=(1.-smoothstep(-.03,.04,v.y))*(1.-smoothstep(.805,.885,v.z));
      v.z-=larga*tipo.y*.061;
      v.x*=1.+.071*tipo.y;
    }
    // Apoyar las suelas en el andén sin escalar el cuerpo entero.
    v.z*=mix(1.,tono.x,smoothstep(.05,.34,-v.z));
    float t=uTiempo*(1.53+.06*seed)+seed*4.;
    float delay=uImpacto-.12-.18*fract(seed*5.);
    float reaccion=smoothstep(0.,.25,delay)*(1.-smoothstep(.28,1.42,delay));
    float exito=1.-smoothstep(.0,7.,uPie);
    float salto=smoothstep(.08,.3,delay)*(1.-smoothstep(.31,.89,delay));
    // Mirar un remate que quedó corto o levantar la cabeza al caer el último.
    float gesto=mix(-.15,.23,exito)*reaccion+.09*salto*sin(seed);
    mat2 cuello=rot(gesto*smoothstep(.58,.73,v.z));
    v.yz=cuello*(v.yz-vec2(0.,.60))+vec2(0.,.60);n.yz=cuello*n.yz;
    vec3 local=(uSeguir-instanceMatrix[3].xyz)*mat3(instanceMatrix);
    float yaw=clamp(atan(-local.x,local.y),-.74,.74)*(.63+.33*fract(seed));
    mat2 cabeza=rot((yaw+.11*sin(t*.7))*smoothstep(.59,.71,v.z));
    v.xy=cabeza*v.xy;n.xy=cabeza*n.xy;
    mat2 torso=rot((-.17-.184*sin(seed)+.034*sin(t)+(.08+.23*exito)*reaccion)*smoothstep(.10,.33,v.z));
    v.yz=torso*(v.yz-vec2(0.,.12))+vec2(0.,.12);n.yz=torso*n.yz;
    vec4 w=modelMatrix*instanceMatrix*vec4(v,1.);
    vec3 piel=mix(vec3(.135,.047,.022),vec3(.66,.33,.173),fract(seed*2.72));
    tela=zona<.5?piel:zona<1.5?instanceColor:zona<2.5?mix(vec3(.021,.033,.05),vec3(.14,.085,.062),step(.72,fract(seed))):
      zona<3.5?mix(vec3(.05,.025,.018),vec3(.49,.445,.39),step(.55,fract(seed))):
      vec3(.019,.011,.008)+vec3(.16,.074,.032)*pow(fract(seed*8.7),4.);
    P=w.xyz;N=normalize(mat3(instanceMatrix)*n);Z=v.z;
    gl_Position=projectionMatrix*viewMatrix*w;
  }`,`
  varying vec3 P,N,tela;
  varying float Z;
  varying vec3 cara;
  varying vec2 tipo;
  void main(){
    vec3 n=normalize(N),v=normalize(uOjo-P);
    vec3 L=normalize(vec3(-sign(P.x)*.6,.08,1.));
    float key=max(0.,dot(L,n));
    float contorno=pow(1.-clamp(dot(v,n),0.,1.),3.);
    vec3 c=tela*(vec3(.17,.222,.245)+uOpal*key*.73)+contorno*key*.11*uOpal;
    if(tipo.x<.5&&cara.y>.085){
      vec2 ojo=vec2(abs(cara.x)-.032,cara.z-.786);
      c*=1.-.68*exp(-dot(ojo*vec2(52.,68.),ojo*vec2(52.,68.)));
      vec2 boca=vec2(cara.x,cara.z-.727);
      c*=1.-.43*exp(-dot(boca*vec2(40.,128.),boca*vec2(40.,128.)));
      if(tipo.y<.32)c*=.54+.46*smoothstep(.725,.761,cara.z);
    }
    if(abs(tipo.x-1.)<.5){
      float banda=1.-smoothstep(.008,.017,abs(cara.z-.414));
      c+=banda*step(.46,tipo.y)*vec3(.21,.158,.086);
      c*=.8+.28*n3(cara*vec3(27.,21.,51.));
    }
    c*=.63+.37*smoothstep(-.10,.40,Z);
    gl_FragColor=sale(c*uPotencia*(.57+.53*uSede.y),P);
  }`,{uTiempo:{value:0},uImpacto:{value:-1},uPie:{value:10},uSeguir:{value:new T.Vector3(0,0,1)}})

const colores=[0xb84331,0x125667,0xedb14d,0x49243a,0x336d64,0xf6ddbc,0x2f3a63,0x873832]
export function platea(m,s){
  const estacion=s.n==='estacion'
  const asientos=[]
  if(estacion){
    for(const lado of [-1,1]){
      for(const [y,k] of [[3.2,.48],[8.6,-.53],[8.6,.24],[14,-.42],[14,.34]]){
        if(lado<0&&y===8.6&&k<0)continue
        if(lado>0&&y===14&&k>0)continue
        asientos.push([lado*4.24,y+lado*k,1.07,lado*Math.PI*.5+.55*k])
      }
    }
  }else for(const x of [-5.2,-4.55,-3.2,3.4,4.05,5.3])asientos.push([x,-4.26,.50,x*.046])
  const material=uniforme()
  m.espectadores??=['gaston','zurda'].map((id,i)=>espectador(m.B,m.D[id],i))
  const grupos=[]
  m.espectadores.forEach((base,k)=>{
    const g=base.clone()
    const lista=asientos.filter((_,i)=>(estacion?[0,1,0,1,1,0,1,0][i]:i%2)===k)
    const gente=new T.InstancedMesh(g,material,lista.length)
    g.computeBoundingBox()
    const sombra=new T.InstancedMesh(new T.PlaneGeometry(1.48,1.86),sombraBanco(),lista.length)
    const tonos=[]
    lista.forEach(([x,y,z,a],i)=>{
      const j=2*i+k,r=1+.048*Math.sin(4*j)
      const color=new T.Color(colores[(j*3+2)%colores.length])
      tonos.push((z-(estacion?.62:0))/(-g.boundingBox.min.z*r),0,0,1.34+j*1.739)
      gente.setColorAt(i,color)
      const pose=new T.Matrix4().makeRotationZ(a).setPosition(x,y,z)
      gente.setMatrixAt(i,pose.clone().scale(new T.Vector3(.91+.13*Math.sin(j),r,r)))
      sombra.setMatrixAt(i,pose.setPosition(x,y,estacion?.626:.002))
    })
    g.setAttribute('tono',new T.InstancedBufferAttribute(new Float32Array(tonos),4))
    grupos.push(gente,sombra)
    s.grupo.add(gente,sombra)
  })
  return (t,dt,bola,eco,pie)=>{
    const u=material.uniforms
    u.uTiempo.value=t
    u.uImpacto.value=dt;u.uPie.value=pie
    if(bola)u.uSeguir.value.copy(bola)
    else u.uSeguir.value.set(0,0,1)
    const vista=m.cam.matrixWorld.elements
    const detras=!estacion&&m.cam.position.y>=-3.8&&vista[6]>-.36&&vista[9]<-.91
    for(const o of grupos){
      o.visible=!detras
      o.count=eco?Math.ceil(o.instanceMatrix.count*.65):o.instanceMatrix.count
    }
  }
}

function sombraBanco(){
  // Mezclar sólo el color, sin modificar el canal de distancia de la lente.
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.CustomBlending,
    blendSrc:T.ZeroFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`varying vec2 q;
      void main(){q=position.xy;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;
      void main(){
        vec2 d=vec2(abs(q.x)-.15,q.y-.50)*vec2(9.,5.);
        float oc=.66*exp(-dot(d,d))+.45*exp(-8.*dot(q,q));
        gl_FragColor=vec4(0.,0.,0.,oc);
      }`
  })
}
