/* Una fuente por hogar. Las brasas, la luz sobre la armadura y la dispersión
   en el aire comparten posición y energía. Temperaturas aproximadas en RGB lineal. */
const lumbres = {
  focos: Array.from({length:6},()=>new THREE.Vector4()),
  // Valores de referencia para fuego bajo, llama y núcleo caliente.
  temperatura(k){
    const a=[1,.194,.017],b=[1,.315,.066],c=[1,.471,.174]
    const f=clamp((k-1800)/700,0,2)
    return a.map((x,i)=>f<=1?lerp(x,b[i],f):lerp(b[i],c[i],f-1))
  },
  crear(m){
    const r=azarDeCampo(41839)
    // Escoria negra sobre fisuras al rojo. Mapa periódico para que el dorso de
    // cada carbón y la copia de la sonda tengan la misma incandescencia.
    const lado=128, tex=new Uint8Array(lado*lado*4)
    for(let j=0;j<lado;j++)for(let i=0;i<lado;i++){
      const x=i/lado,y=j/lado
      const grano=vnoise(x*8,y*8,8)*.55+vnoise(x*16,y*16,16)*.29+vnoise(x*64,y*64,64)*.16
      const grieta=1-smooth((Math.abs(grano-.47)-.01)/.072)
      const v=clamp(.04+grieta*.71+grano**4,0,1)
      tex.set([255*v,255*v*v,180*v**4,255],4*(j*lado+i))
    }
    const mapa=new THREE.DataTexture(tex,lado,lado)
    mapa.wrapS=mapa.wrapT=THREE.RepeatWrapping
    mapa.generateMipmaps=true;mapa.magFilter=THREE.LinearFilter
    mapa.minFilter=THREE.LinearMipmapLinearFilter;mapa.needsUpdate=true
    const mat=this.carbon=new THREE.MeshStandardMaterial({color:0x201916,roughness:.96,
      emissiveMap:mapa,emissive:new THREE.Color().setRGB(...this.temperatura(1970))})
    const geo=new THREE.SphereGeometry(1,8,6),p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const a=.78+.36*vnoise(5+x*4+z,8+y*3,16)
      p.setXYZ(i,x*a,y*a,z*a)
    }
    geo.computeVertexNormals()
    const brasas=new THREE.InstancedMesh(geo,mat,4*12+2*32)
    const o=new THREE.Object3D(),hogares=[],semillas=[]
    let n=0
    for(const {f,l,b} of m.fires){
      const grande=b>1, R=grande?.32:.104, count=grande?32:12
      l.decay=2;l.distance=15
      l.position.y=grande?.47:.29
      for(let i=0;i<count;i++){
        const ang=2.39996*i,radio=R*Math.sqrt(i/count)
        o.position.copy(f.position)
        o.position.x+=Math.cos(ang)*radio;o.position.z+=Math.sin(ang)*radio
        o.position.y+=grande?.035+r()*.037:.051+r()*.029
        o.rotation.set(r()*.64,ang,r()*.74)
        const tam=(grande?.078:.042)*(.74+r()*.51)
        o.scale.set(tam*1.14,tam*.56,tam*.81);o.updateMatrix()
        brasas.setMatrixAt(n++,o.matrix)
      }
      for(let i=0;i<(grande?49:26);i++){
        hogares.push(...f.position.toArray())
        semillas.push(r(),r(),r(),R)
      }
    }
    brasas.receiveShadow=true;scene.add(brasas)
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(hogares,3))
    g.setAttribute('aBrasa',new THREE.Float32BufferAttribute(semillas,4))
    this.chispas=new THREE.Points(g,new THREE.ShaderMaterial({
      uniforms:{uT:m.uT,alto:{value:720},vigor:{value:1}},transparent:true,
      depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:`attribute vec4 aBrasa;
        uniform float uT,alto,vigor;
        varying vec3 incandescencia;
        void main(){
          float t=fract(uT*(.48+.38*aBrasa.z)+aBrasa.x);
          float fase=aBrasa.y*61.7;
          float radio=aBrasa.w*(.32+aBrasa.z*.68)+.16*t;
          float altoMax=.59+1.62*aBrasa.y+2.*aBrasa.w;
          vec3 p=position+vec3(cos(fase+t*3.8)*radio,t*altoMax+.12,sin(fase+t*4.)*radio);
          p.xz+=vec2(.53+.13*sin(uT*.84),-.24)*t*t;
          vec4 v=viewMatrix*vec4(p,1.);
          float energia=smoothstep(.02,.19,t)*(1.-smoothstep(.41,1.,t));
          energia*=smoothstep(.40,.85,aBrasa.z)*vigor;
          incandescencia=vec3(5.7,1.94-t*1.61,.16)*energia;
          gl_PointSize=clamp(alto*(.009+.014*aBrasa.z)/max(.25,-v.z),1.,8.);
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`varying vec3 incandescencia;
        void main(){
          vec2 d=(gl_PointCoord-.5)*vec2(2.8,2.);
          gl_FragColor=vec4(incandescencia,1.-smoothstep(.02,1.,dot(d,d)));
        }`
    }))
    this.chispas.frustumCulled=false;this.chispas.renderOrder=7
    scene.add(this.chispas)
  },
  actualizar(m,t){
    const estable=Opc.estable||m.sinDestellos.matches
    const noche=m.am.estrellas||0, k=m.am.fuego, lluvia=m.am.lluvia||0
    const pulso=estable?0:1
    for(let i=0;i<m.fires.length;i++){
      const {f,l,s,b}=m.fires[i]
      const flama=Math.sin(t*9.3+s)*Math.sin(t*6.7+s*2)+.32*Math.sin(t*21+s*3)
      const j=pulso*flama
      l.intensity=k*(noche?4.55:3.35)*b*(.89+.112*j)
      l.position.x=.029*j
      l.color.setRGB(...this.temperatura(2390+210*j-130*lluvia))
      const a=f.position,p=l.position
      this.focos[i].set(a.x+p.x,a.y+p.y,a.z+p.z,l.intensity)
    }
    this.carbon.emissiveIntensity=(3.4+.78*k)*(1.+.09*pulso*Math.sin(t*6.))
    const u=this.chispas.material.uniforms
    this.chispas.visible=!estable && Post.q.ao>0
    u.vigor.value=(.32+.24*k)*(1.-.76*lluvia)
    u.alto.value=Post.h||720
  }
}

// Cada hogar ya tiene dos planos con semillas distintas. Conservar una
// base ancha sobre el carbón y adelgazar los filamentos al subir.
const llamaGLSL=`
varying vec2 u;
varying float S;
uniform float uT,k;
${NOISE}
void main(){
  float y=clamp(u.y,0.,1.),x=u.x*2.-1.,t=uT+S*11.;
  float r=n3(vec3(3.2*x,3.8*y-t*2.67,S+uT*.42));
  float h=n3(vec3(7.*x,7.6*y-t*5.34,1.4*S+t*.39));
  float fina=n3(vec3(13.*x,14.7*y-10.*t,S));
  float ruido=(r-.5)*.68+(h-.5)*.34+(fina-.5)*.14;
  float impulso=.91+.16*sin(6.4*t);
  x-=y*y*(.32+.16*sin(uT*.84))+.14*y*sin(10.*y-4.*t);
  x+=ruido*(.17+y*.96);
  float radio=.51*(1.-pow(y,.67))*(.75+.47*h);
  float lengua=abs(x)-radio+ruido*.17;
  float llama=(1.-smoothstep(-.072,.085,lengua))*(1.-smoothstep(.34,.91,y/impulso+ruido));
  float centro=(1.-smoothstep(.01,.275,abs(x)+.23*y))*(1.-smoothstep(.07,.48,y-.13*h));
  float borde=exp(-14.*abs(lengua))*(1.-smoothstep(.02,.72,y-ruido));
  vec3 c=vec3(2.7,.53,.029)*llama*(.3+h*.74)+vec3(1.26,.17,.021)*borde;
  c+=centro*vec3(4.81,2.44,.43);
  c*=smoothstep(.064,.153,y)*(1.-smoothstep(.76,.99,y));
  gl_FragColor=vec4(c*(.47+.52*k),1.);
}`

// Las caras planas del escudo comparten índices con las tiras del canto
// en el LOD reducido. Reconstruir las dos islas del atlas en metros.
function proyectarEscudo(g){
  const {position:p,normal:n,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    if(Math.abs(n.getZ(i))<.48)continue
    const x=p.getX(i),y=p.getY(i)
    uv.setXY(i,n.getZ(i)>0?.206+.756*x:.621-.741*x,clamp(.465-.716*y,.012,.984))
  }
}

const luzPalco=Array.from({length:4},(_,i)=>new THREE.Vector4(-4.2+i*2.8,2.49,-7.74,0))
// Una única lectura de la fuente más cercana por fragmento, con un
// fundido cerca de la bisectriz. El volumen recibe las mismas posiciones.
function reflejarFaroles(s){
  s.uniforms.faroles={value:luzPalco}
  s.fragmentShader=s.fragmentShader.replace('varying vec3 vWp;', 'uniform vec4 faroles[4];varying vec3 vWp;')
   .replace('#include <opaque_fragment>',`
     if(vWp.z < -5.4 && abs(vWp.x)<6.2){
       int i=int(clamp(floor((vWp.x+5.6)/2.8),0.,3.));
       vec4 fuente=faroles[i];
       vec3 dif=fuente.xyz-vWp;
       float d2=dot(dif,dif)+.028;
       float borde=1.-smoothstep(.77,1.4,abs(dif.x));
       float difusa=.19+.81*max(0.,dot(normal,mat3(viewMatrix)*dif)*inversesqrt(d2));
       vec3 rebote=vec3(1.,.386,.109)*fuente.w*borde*(1.-smoothstep(.4,5.,d2))/d2;
       outgoingLight+=rebote*diffuseColor.rgb*difusa*.273;
     }
     #include <opaque_fragment>`)
}

function adornarLumbres(m,metal){
  // Aros y nervios de hierro para unir las varillas del cesto.
  for(const {f,b} of m.fires){
    const x=f.position.x,z=f.position.z
    for(const [y,r] of (b>1?[[.85,.395],[.774,.373]]:[[2.69,.127],[2.588,.131],[2.49,.103],[2.37,.043]])){
      const aro=mesh(new THREE.TorusGeometry(r,.011,5,20),metal,x,y,z)
      aro.rotation.x=Math.PI*.5;scene.add(aro)
    }
  }
  // Los cristales tienen una máscara de emisión con plomo, hollín y un
  // centro caliente. Se repite una vez por cara del prisma.
  const c=document.createElement('canvas')
  c.width=96;c.height=192
  const q=c.getContext('2d')
  const rad=q.createRadialGradient(48,103,1,48,100,115)
  rad.addColorStop(0,'#fff2bf');rad.addColorStop(.28,'#ffca69')
  rad.addColorStop(.72,'#c87a44');rad.addColorStop(1,'#43170c')
  q.fillStyle=rad;q.fillRect(0,0,96,192)
  q.strokeStyle='#231309';q.lineWidth=6;q.strokeRect(1,0,94,192)
  q.lineWidth=3
  q.beginPath();q.moveTo(48,12);q.lineTo(94,98);q.lineTo(48,179);q.lineTo(2,98);q.closePath();q.stroke()
  const t=new THREE.CanvasTexture(c)
  t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;t.repeat.set(6,1)
  const vidrio=m.pabilo=new THREE.MeshStandardMaterial({
    color:0x81552b,roughness:.36,emissiveMap:t,emissive:0xffb652,emissiveIntensity:1.4})
  for(const {x,y,z} of luzPalco){
    const add=(geo,mat,h)=>scene.add(mesh(geo,mat,x,y+h,z,false))
    add(new THREE.CylinderGeometry(.131,.110,.312,6,1,true),vidrio,0)
    add(new THREE.CylinderGeometry(.047,.174,.118,6),metal,.218)
    add(new THREE.CylinderGeometry(.13,.042,.094,6),metal,-.203)
    add(new THREE.CylinderGeometry(.014,.014,.504,7),metal,.524)
    for(const h of [-.16,.16])add(new THREE.CylinderGeometry(.141,.136,.026,6),M.brass,h)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      scene.add(mesh(new THREE.CylinderGeometry(.009,.008,.328,5),metal,x+.122*Math.sin(a),y,z+.122*Math.cos(a),false))
    }
    scene.add(box(.042,.043,.392,metal,x,3.259,z-.19))
  }
}
function alumbrarGrada(m,t){
  const am=m.am,estable=Opc.estable||m.sinDestellos.matches
  const fuerza=am.estrellas?1.55:.016+.47*smooth((am.fuego-.75)/1.21)
  m.pabilo.emissiveIntensity=fuerza*(6.1+(estable?0:.28*Math.sin(t*8.7)))
  for(let i=0;i<4;i++){
    luzPalco[i].w=fuerza*(1.+(estable?0:.052*Math.sin(t*7.3+3.1*i)))
  }
}
