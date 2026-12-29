/* Dosel de tres tramos. Una pieza de lino desde el larguero trasero
   hasta el festón. El cambio de pendiente coincide con una costura. */
function brocado(){
  const c=document.createElement('canvas')
  c.width=2048;c.height=512
  const q=c.getContext('2d'), oro='#e0b567', claro='#f1db96', grana='#842431', azul='#172e4b'
  const banda=(x,y,w,h,color)=>{q.fillStyle=color;q.fillRect(x,y,w,h)}
  // Sólo un tercio de las franjas se teje en azul. El borde y el escudo
  // están en la misma textura para no superponer caras en el vuelo.
  for(let j=0;j<24;j++){
    const w=c.width/24,x=w*j
    banda(x,0,w+1,344,j%2?(j<8||j>=16?grana:azul):'#e4d4a6')
    banda(x,0,3,344,'#593631');banda(x+4,0,2,344,oro)
  }
  banda(0,340,2048,172,grana)
  banda(682,340,684,172,azul)
  for(const y of [340,498]){
    banda(0,y,2048,14,'#5e3320');banda(0,y+3,2048,6,oro)
    banda(0,y+3,2048,1,claro)
  }
  for(let j=0;j<15;j++){
    q.save()
    q.translate((j+.5)*2048/15,421)
    const estrella=(n,r,s)=>{
      q.beginPath()
      for(let k=0;k<2*n;k++){
        const a=k*Math.PI/n,b=k%2?s:r
        q.lineTo(b*Math.sin(a),b*Math.cos(a))
      }
      q.closePath();q.fill()
    }
    q.lineWidth=3;q.strokeStyle=oro;q.fillStyle=oro
    q.beginPath();q.moveTo(0,-60);q.lineTo(61,0);q.lineTo(0,69);q.lineTo(-61,0);q.closePath();q.stroke()
    estrella(8,43,15)
    q.fillStyle=claro;estrella(4,34,8)
    q.restore()
  }
  const t=new THREE.CanvasTexture(c)
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8
  return pbr({t:'lino',esc:[23,10],doble:true,key:'dosel',un:{tBrocado:{value:t}},
    frag:s=>s.replace('uniform sampler2D tC,tN;', 'uniform sampler2D tC,tN,tBrocado;')
      .replace('diffuseColor.rgb*=cT.rgb*gan;',`
        vec3 patron=texture2D(tBrocado,vU).rgb;
        float oro=smoothstep(.13,.28,patron.r-patron.b)*smoothstep(.27,.51,patron.g);
        gRug=mix(gRug,.44,oro);
        float pliegue=sin(6.28318*(vU.x*48.+.23*sin(63.*vU.x+vU.y*4.)));
        diffuseColor.rgb*=cT.rgb*gan*patron*(.92+.27*fb(vR*3.)+.075*pliegue);
        diffuseColor.rgb+=oro*.078*patron;
      `)})
}

function doselDeTorneo(g){
  const N=180,H=16,B=7,W=N+1
  const geo=new THREE.PlaneGeometry(1,1,N,H+B)
  const a=geo.attributes.position,uv=geo.attributes.uv
  for(let i=0;i<=N;i++){
    const u=i/N,x=(u-.5)*8.82,paño=Math.sin(u*3*Math.PI)**2
    const onza=Math.sin(u*15*Math.PI)**2
    const y=3.62-.21*paño+.023*onza
    for(let j=0;j<=H+B;j++){
      const k=j*W+i
      if(j<=H){
        const v=j/H
        const cumbrera=Math.max(0,1-Math.abs(2*v-1))
        const altura=1.10+.61*Math.exp(-x*x*.27)
        const carga=.16*Math.cos(u*6*Math.PI)-.049*(1.-Math.cos(48*Math.PI*u))
        a.setXYZ(k,x,y+.14*(1-v)+altura*cumbrera**1.39+carga*Math.sin(v*Math.PI),-3.01+3.32*v)
        uv.setXY(k,u,1-v*2/3)
      }else{
        const v=(j-H)/B
        const plisado=.036*Math.sin(u*96*Math.PI+v*.9)+.019*Math.cos(u*136*Math.PI)
        a.setXYZ(k,x,y-v*(.30+.21*onza+.052*paño),.31+plisado*v)
        uv.setXY(k,u,(1-v)/3)
      }
    }
  }
  geo.computeVertexNormals()
  const f=mesh(geo,brocado())
  f.frustumCulled=false
  g.add(f)
  return {g,f,H,B,W,base:a.array.slice(),offset:new Float32Array(W*(B+1)),vel:new Float32Array(W*(B+1))}
}

// Misma suma por triángulo y mismo redondeo Float32 que computeVertexNormals.
// En el dosel se incluyen las caras fijas adyacentes a la costura pero sólo
// se escriben las normales de la costura y las filas que se movieron.
function normalesDeTela(geo,ancho,fila=0){
  const {position,normal}=geo.attributes
  const p=position.array,n=normal.array,indices=geo.index.array
  const desde=fila*ancho*3
  n.fill(0,desde)
  for(let i=Math.max(0,fila-1)*(ancho-1)*6;i<indices.length;i+=3){
    const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2]
    const x=p[c]-p[b],y=p[c+1]-p[b+1],z=p[c+2]-p[b+2]
    const u=p[a]-p[b],v=p[a+1]-p[b+1],w=p[a+2]-p[b+2]
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
    if(a>=desde){n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz}
    if(b>=desde){n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz}
    if(c>=desde){n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz}
  }
  for(let i=desde;i<n.length;i+=3){
    const x=n[i],y=n[i+1],z=n[i+2]
    const k=1/(Math.sqrt(x*x+y*y+z*z)||1)
    n[i]=x*k;n[i+1]=y*k;n[i+2]=z*k
  }
  if(fila){
    normal.clearUpdateRanges()
    normal.addUpdateRange(desde,n.length-desde)
    const inicio=desde+ancho*3
    position.clearUpdateRanges()
    position.addUpdateRange(inicio,p.length-inicio)
  }
  normal.needsUpdate=position.needsUpdate=true
}

// Membrana suspendida. Propagar la presión a vecinos, con el primer borde
// clavado. La tela mojada pesa más y disipa antes las oscilaciones.
function moverDosel(d,t,dt,am){
  if(!(dt>0))return
  const {W,H,B,offset,vel,base}=d,geo=d.f.geometry,a=geo.attributes.position
  const mojada=am.lluvia||0,masa=1+.67*mojada
  const n=Math.min(6,Math.ceil(dt*120)),h=Math.min(1/120,dt/n)
  const amort=Math.exp(-h*(3.1+2.8*mojada))
  for(let paso=0;paso<n;paso++){
    const tiempo=t-(n-paso-1)*h
    for(let j=1;j<=B;j++)for(let i=0;i<W;i++){
      const k=j*W+i, p=offset[k],x=base[(k+H*W)*3]
      const lap=offset[k-W]+offset[j<B?k+W:k]+offset[i?k-1:k]+offset[i<W-1?k+1:k]-4*p
      const ola=Math.sin(4.1*tiempo-1.51*x)+.57*Math.sin(7.4*tiempo-3.37*x+.26*j)
      const aire=(1+.73*mojada)*(.93+2.23*ola)*j/B
      vel[k]=amort*(vel[k]+h*(lap*386-19*p+aire)/masa)
    }
    for(let k=W;k<offset.length;k++)offset[k]=clamp(offset[k]+vel[k]*h,-.145,.145)
  }
  for(let k=W;k<offset.length;k++){
    const i=k+H*W,b=i*3,z=offset[k]
    const l=base[(H*W+k%W)*3+1]-base[b+1]
    a.setXYZ(i,base[b],base[b+1]+Math.min(l*.42,z*z/(2*l)),base[b+2]+z)
  }
  normalesDeTela(geo,W,H)
}

function guarnecerPalco(m){
  const g=m.toldo.g,w=m.wood,oro=M.brass
  const varal=(a,b,r,mat=w)=>{
    const palo=mesh(new THREE.CylinderGeometry(r*.96,r,a.distanceTo(b),8),mat)
    palo.position.copy(a).lerp(b,.5);palo.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())
    g.add(palo)
  }
  g.add(box(8.65,.14,.16,w,0,3.32,.065),box(8.65,.12,.14,w,0,3.46,-2.75))
  for(const x of [-4.2,-1.4,1.4,4.2]){
    g.add(box(.14,.63,.14,w,x,3.37,.05))
    for(const y of [1.32,1.47,2.78,3.21,3.58])g.add(box(.17,.052,.17,oro,x,y,.05))
    for(const lado of [-1,1]){
      if(Math.abs(x+lado) <4.2)varal(V(x,2.58,.052),V(x+.85*lado,3.32,.052),.068)
    }
    varal(V(x,3.35,.05),V(x,3.48,-2.75),.071)
    varal(V(x,3.28,.05),V(x,3.96,.05),.04)
    g.add(ball(.083,oro,x,3.8,.05),mesh(new THREE.ConeGeometry(.075,.26,8),oro,x,3.99,.05))
  }
  g.add(box(8.55,.14,.135,w,0,3.49,-1.35))
  for(const x of [-4.2,0,4.2]){
    const y=x===0?5.34:4.96
    varal(V(x,3.5,-1.35),V(x,y+.16,-1.35),.046)
    g.add(ball(.11,oro,x,y+.1,-1.35))
  }
  // Cortinas de fondo fruncidas. Recogen los laterales dejando un vano al centro.
  for(const s of [-1,1]){
    const geo=new THREE.PlaneGeometry(1,1,45,12),a=geo.attributes.position
    for(let i=0;i<a.count;i++){
      const u=a.getX(i)+.5,v=.5-a.getY(i),k=Math.sin(v*3.63)
      const x=1.07+u*3.22+(1-u)*k*1.21
      const pliegue=Math.cos(u*18*Math.PI+v*.8+u*u*3.53)
      a.setXYZ(i,s*x,3.73-v*2.53-.16*Math.sin(u*3.14),-2.99+.098*pliegue*(1-.55*k))
      geo.attributes.uv.setXY(i,(s>0?.69:.01)+.3*u,.111-.062*v)
    }
    geo.computeVertexNormals()
    g.add(mesh(geo,m.toldo.f.material))
  }
}

function alturaExterior(x,z){
  const r=Math.hypot(x,z)
  return (vnoise(x*.9+40,z*.9+40,512)-.5)*.05*smooth((r-RING)/2)
        +(vnoise(x*.35+9,z*.35+9,512)-.5)*.16*smooth((r-7)/5)-.012*smooth((r-13)/4)
}

// Los cuatro vestidos largos del paquete acaban en el ruedo. Unir las
// botas a la misma malla conserva el instanciado y el pase de sombras.
function completarCalzado(g){
  const p=g.attributes.position
  let lo=Infinity
  for(let i=0;i<p.count;i++)lo=Math.min(lo,p.getY(i))
  if(lo<.085)return
  const N=8,perfil=[
    [-.011,.049,.118,.042],[.024,.056,.133,.044],[.057,.054,.121,.04],
    [.10,.048,.069,-.007],[.26,.065,.065,-.013]]
  const extra=2*N*perfil.length
  for(const [k,a] of Object.entries(g.attributes)){
    const A=new a.array.constructor(a.array.length+extra*a.itemSize)
    A.set(a.array)
    g.setAttribute(k,new THREE.BufferAttribute(A,a.itemSize,a.normalized))
  }
  const {position,normal,color}=g.attributes,ind=Array.from(g.index.array)
  let v=p.count
  for(const s of [-1,1])for(let j=0;j<perfil.length;j++){
    const [y,w,l,z]=perfil[j],inicio=v
    for(let i=0;i<N;i++,v++){
      const a=i*2*Math.PI/N,x=Math.sin(a),d=Math.cos(a)
      position.setXYZ(v,s*(.102+.016*d)+x*w,y,z+l*d+s*.025)
      const n=V(x,j===2?.62:j===3?.41:0,d*.69).normalize()
      normal.setXYZ(v,n.x,n.y,n.z)
      color.setXYZW(v,.248,.167,.115,0)
      if(j){
        const k=inicio+(i+1)%N
        ind.push(v-N,k-N,v,v,k-N,k)
      }
    }
  }
  g.setIndex(ind)
}

// Un solo mapa para los contactos estáticos. Cada perfil selecciona
// un subconjunto distinto de personas, incluso detrás de la cámara.
function sombrearGrada(m,n){
  if(m.sombrasDeGrada===n)return
  m.sombrasDeGrada=n
  const t=m.uG.tGrada.value,c=t.image
  c.width=c.height=512
  const g=c.getContext('2d')
  g.fillStyle='white';g.fillRect(0,0,512,512)
  g.translate(256,256);g.scale(512/28,-512/28)
  const halo=g.createRadialGradient(0,0,0,0,0,1)
  halo.addColorStop(0,'rgba(0,0,0,.91)')
  halo.addColorStop(.42,'rgba(0,0,0,.57)')
  halo.addColorStop(1,'rgba(0,0,0,0)')
  g.fillStyle=halo
  function apoyo(x,z,a,w,l){
    g.save();g.translate(x,z);g.rotate(-a);g.scale(w,l)
    g.fillRect(-1,-1,2,2)
    g.restore()
  }
  for(const {activos,me} of m.crowd.sets)for(let i=0;i<activos;i++){
    const q=me[i]
    if(q.y>.3)continue
    for(const s of [-1,1])apoyo(q.x+s*.105*Math.cos(q.a),q.z-s*.105*Math.sin(q.a),q.a,.15,.26)
  }
  for(const [x,z] of m.posts)apoyo(x,z,0,.26,.26)
  t.needsUpdate=true
}
