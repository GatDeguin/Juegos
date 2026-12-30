import * as T from 'three'

// Cortar sólo la chapa del robot alcanzado. Los insertos de Blender del
// lote, el motor, los tensores y las hélices siguen siendo piezas enteras.
// Dos planos oblicuos convergen hacia el punto de carga en la malla local.
// Se conservan normales, pintura, UV y máscaras. El canto tiene metal crudo.
function bisect(mesh,at,side,second){
  const g=mesh.geometry
  if(g.index||!g.attributes.position||g.attributes.position.count>3100)return
  if(!g.boundingBox)g.computeBoundingBox()
  const dims=g.boundingBox.getSize(new T.Vector3())
  const center=g.boundingBox.getCenter(new T.Vector3())
  const order=[0,1,2].sort((a,b)=>dims.getComponent(b)-dims.getComponent(a))
  const [u,v,w]=order,span=dims.getComponent(u)
  if(span<.074)return
  if(!Number.isFinite(at.x+at.y+at.z+span))return
  const n=new T.Vector3()
  n.setComponent(u,1).setComponent(v,(second?-.36:.32)*side).setComponent(w,second?.12:-.17).normalize()
  const bias=T.MathUtils.clamp(at.sub(center).dot(n),-.14*span,.14*span)
  const h=center.dot(n)+bias+span*(second?-.04:.117)
  const channels=Object.entries(g.attributes),outputs=[{},{}]
  for(const out of outputs)for(const [key] of channels)out[key]=[]
  const pos=g.attributes.position.array
  const dist=i=>n.x*pos[3*i]+n.y*pos[3*i+1]+n.z*pos[3*i+2]-h
  const join=(i,j,t)=>[i,j,t]
  function vertex(out,p,lip){
    const [i,j,t]=p
    for(const [key,{array:a,itemSize:m}] of channels){
      const dest=out[key]
      for(let k=0;k<m;k++){
        let x=a[i*m+k]+t*(a[j*m+k]-a[i*m+k])
        if(lip){
          if(key==='position')x+=.036*(center.getComponent(k)-x)
          if(key==='normal')x=lip*n.getComponent(k)
          if(key==='paint'||key==='color')x=k===3?1:.16+.044*k
          if(key==='beacon')x=0
        }
        dest.push(x)
      }
    }
  }
  for(let i=0;i<pos.length/3;i+=3){
    const d0=dist(i),d1=dist(i+1),d2=dist(i+2)
    if(Math.max(d0,d1,d2)<=0||Math.min(d0,d1,d2)>=0){
      const out=outputs[Number(d0+d1+d2>0)]
      for(const [key,{array:a,itemSize:m}] of channels){
        for(let j=i*m;j<(i+3)*m;j++)out[key].push(a[j])
      }
      continue
    }
    const d=[d0,d1,d2],half=[[],[]],cut=[]
    for(let k=0;k<3;k++){
      const j=(k+1)%3,s=Number(d[k]>0)
      half[s].push(join(i+k,i+k,0))
      if(s!==Number(d[j]>0)){
        const p=join(i+k,i+j,d[k]/(d[k]-d[j]))
        half[0].push(p);half[1].push(p);cut.push(p)
      }
    }
    for(let s=0;s<2;s++){
      const poly=half[s],out=outputs[s]
      for(let k=2;k<poly.length;k++){
        vertex(out,poly[0]);vertex(out,poly[k-1]);vertex(out,poly[k])
      }
      // Doblar el borde hacia adentro para que la punta no se vea
      // infinitamente delgada al girar a contraluz.
      const a=cut[s],b=cut[1-s],lip=s?-1:1
      vertex(out,a);vertex(out,b);vertex(out,b,lip)
      vertex(out,b,lip);vertex(out,a,lip);vertex(out,a)
    }
  }
  if(outputs.some(o=>o.position.length<27))return
  // El lado recién expuesto tiene un respaldo mate. Usar la misma
  // reducción que en el labio para cerrar el borde sin caras superpuestas.
  function backing(out){
    const extent=out.position.length/3
    for(const [key,{itemSize:m}] of channels){
      const dst=out[key]
      for(let i=0;i<extent;i++){
        const other=(i+2-2*(i%3))*m
        for(let k=0;k<m;k++){
          let x=dst[other+k]
          if(key==='position')x+=.036*(center.getComponent(k)-x)
          else if(key==='normal')x=-x
          else if(key==='paint'||key==='color')x=k===3?1:.062+.016*k
          else if(key==='beacon')x=0
          dst.push(x)
        }
      }
    }
  }
  const pieces=outputs.map(out=>{
    if(second)backing(out)
    const geo=new T.BufferGeometry()
    for(const [key,attr] of channels)geo.setAttribute(key,new T.Float32BufferAttribute(out[key],attr.itemSize))
    geo.computeBoundingSphere()
    return geo
  })
  const frag=mesh.clone(false)
  frag.name='VZ02/fragmento'
  frag.userData.fracture=true
  const take=Number(pieces[0].attributes.position.count>pieces[1].attributes.position.count)
  frag.geometry=pieces[take];mesh.geometry=pieces[1-take]
  mesh.parent.add(frag)
  g.dispose()
  return frag
}

export function splitPlate(root,piece,impact,side,quality){
  if(!quality||piece.userData.batched)return []
  const mesh=piece.isMesh?piece:piece.children.find(c=>c.isMesh&&c.geometry.attributes.paint)
  if(!mesh||mesh.geometry.index||mesh.userData.batched||mesh.material.transparent)return []
  const point=new T.Vector3()
  if(impact&&Number.isFinite(impact.x+impact.y+impact.z))mesh.worldToLocal(root.localToWorld(point.copy(impact)))
  else {mesh.geometry.computeBoundingBox();mesh.geometry.boundingBox.getCenter(point)}
  const a=bisect(mesh,point.clone(),side,false)
  if(!a)return []
  const b=quality===2&&bisect(mesh,point,side,true)
  return b?[a,b]:[a]
}

// Una sola malla para el aro desgarrado, las bobinas de cobre y los cables.
// Los extremos calientes se enfrían en la pieza, sin agregar luces de escena.
export function openSocket(parent,x,y,z,r,side,leg,quality){
  const p=[],rgb=[],heat=[]
  const shell=new T.Color(0x252931),lip=new T.Color(0x99a6ac),liner=new T.Color(0x101318)
  const copper=new T.Color(0xc27139),seal=new T.Color(0x943817)
  const n=quality===2?19:12,tau=Math.PI*2
  const add=(a,b,c,color,hot=0)=>{
    for(const v of [a,b,c]){
      p.push(...v);rgb.push(color.r,color.g,color.b);heat.push(hot)
    }
  }
  const at=(a,d,z)=>[Math.cos(a)*d,Math.sin(a)*d,z]
  for(let j=0;j<n;j++){
    const a=tau*j/n,b=tau*(j+1)/n
    const tooth=i=>.19+.12*Math.cos(i*9.6)+.057*Math.sin(7*i)
    const A=at(a,1,-.38),B=at(b,1,-.38)
    const C=at(a,.94,tooth(j)),D=at(b,.94,tooth((j+1)%n))
    const E=at(a,.73,.073),F=at(b,.73,.073)
    add(A,B,C,shell);add(B,D,C,shell)
    add(C,D,E,j%3?lip:copper,.19);add(E,D,F,shell,.12)
    add(E,F,[0,0,-.13],liner)
    if(j%3){
      const h=at(a,.57,.112),i=at(b-.06,.57,.112),k=at(a,.36,.031),l=at(b-.06,.36,.031)
      add(h,i,k,copper,.7);add(i,l,k,seal,.43)
    }
  }
  const count=quality===2?5:3
  for(let j=0;j<count;j++){
    const angle=j*tau/count,Y=Math.sin(angle),X=Math.cos(angle)
    let previous
    for(let k=0;k<6;k++){
      const t=k/5,curve=[]
      const flex=side*(.2-.16*j)*t*t
      const hang=leg?.31*t*t:-t*t*(.78+.27*(j%3))
      const reach=t*(j%2?1.27:.76)+.27*Math.sin(3.1*t)
      const width=k===5?.042:.086
      for(let i=0;i<5;i++){
        const a=i*tau/5
        curve.push([X*(.26+.37*t)+flex+width*Math.cos(a),Y*(.26+.37*t)+hang+width*Math.sin(a),reach])
      }
      if(previous)for(let i=0;i<5;i++){
        const m=(i+1)%5
        const color=k===5?copper:j===2?seal:j===0?shell:liner,h=k===5?1:0
        add(previous[i],previous[m],curve[i],color,h)
        add(previous[m],curve[m],curve[i],color,h)
      }
      previous=curve
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('heat',new T.Float32BufferAttribute(heat,1))
  g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({metalness:.38,roughness:.39,vertexColors:true,side:T.DoubleSide})
  const power={value:0}
  m.onBeforeCompile=s=>{
    s.uniforms.arcPower=power
    s.vertexShader='attribute float heat; varying float current;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncurrent=heat;')
    s.fragmentShader='varying float current; uniform float arcPower;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.13,.16,.19)+current*arcPower*vec3(3.8,.69,.076);')
  }
  const mesh=new T.Mesh(g,m)
  mesh.name='VZ02/conector'
  mesh.scale.setScalar(r)
  mesh.position.set(x,leg?y+.21*r:y,z)
  if(leg)mesh.rotation.x=.48
  else mesh.rotation.y=side*1.12
  parent.add(mesh)
  let elapsed=0
  return (dt,animate)=>{
    elapsed+=dt
    power.value=animate&&elapsed<1.6?Math.exp(-2.65*elapsed)*(.96+.42*Math.cos(elapsed*52)):0
  }
}
