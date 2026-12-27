// Ornamentos compartidos por las ocho casetas. Se agrupan para que el coste
// de los remaches y luces no crezca con la cantidad de piezas.
export function decorarCaseta(T,booth,clock){
  const dummy=new T.Object3D()
  function series(geo,material,rows){
    const obj=new T.InstancedMesh(geo,material,rows.length)
    rows.forEach(([x,y,z,scale,angle=0],i)=>{
      dummy.position.set(x,y,z)
      dummy.rotation.set(0,0,angle)
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      obj.setMatrixAt(i,dummy.matrix)
    })
    booth.add(obj)
    return obj
  }
  const trim=new T.MeshStandardMaterial({color:0xd9a04d,metalness:.68,roughness:.32})
  const rivets=[],stars=[],lights=[]
  for(const s of [-1,1]){
    for(let i=0;i<23;i++){
      const y=.29+i*.111
      rivets.push([s*2.083,y,-2.5,.014],[s*2.083,y,-5.9,.014])
      if(i%3===1)lights.push([s*2.02,y,-2.53,.034])
    }
    for(let i=0;i<8;i++)stars.push([s*(.19+i*.245),2.72,-6.015,.079,i%2?.12:-.12])
  }
  const star=new T.Shape()
  for(let i=0;i<10;i++){
    const t=i*Math.PI/5,r=i%2?.47:1
    star[i?'lineTo':'moveTo'](Math.sin(t)*r,Math.cos(t)*r)
  }
  star.closePath()
  series(new T.ExtrudeGeometry(star,{depth:.06,bevelThickness:.055,bevelSize:.04,bevelSegments:2}),trim,stars)
  series(new T.SphereGeometry(1,8,6),trim,rivets)
  series(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:new T.Color(3.6,1.9,.55)}),lights)
  // Reflejo en el cristal de las bombillas y halo local con oclusión real.
  const c=document.createElement('canvas');c.width=c.height=96
  const a=c.getContext('2d'),g=a.createRadialGradient(48,48,0,48,48,48)
  for(const [s,v] of [[0,1],[.14,.52],[.37,.15],[1,0]])g.addColorStop(s,'rgba(255,205,115,'+v+')')
  a.fillStyle=g;a.fillRect(0,0,96,96)
  const halo=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false})
  const bloom=series(new T.PlaneGeometry(1,1),halo,lights.map(([x,y,z])=>[x,y,z+.039,.42]))
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  if(!still)bloom.onBeforeRender=()=>{halo.opacity=.34+.048*Math.sin(clock.t*3.1)+.029*Math.sin(clock.t*5.4)}
  const lamp=new T.PointLight(0xffbb71,3.45,5,1.9)
  lamp.position.set(-1.31,2.4,-2.38)
  booth.add(lamp)
  // Un solo sistema de partículas para los impactos sobre chapa.
  const geometry=new T.BufferGeometry(),coords=new Float32Array(3*18)
  const pos=new T.BufferAttribute(coords,3)
  geometry.setAttribute('position',pos)
  const shards=new T.Points(geometry,new T.PointsMaterial({color:0xffc350,map:halo.map,size:.065,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  booth.add(shards)
  shards.frustumCulled=shards.visible=false
  let start=0
  const origin=new T.Vector3()
  return {
    hit(point){
      if(still)return
      start=clock.t;origin.copy(point);booth.worldToLocal(origin)
      shards.visible=true
    },
    tick(){
      if(!shards.visible)return
      const dt=clock.t-start
      if(dt>.36){shards.visible=false;return}
      shards.material.opacity=1-dt/.36
      for(let i=0;i<18;i++){
        const phase=i*2.4,speed=.38+(i%7)*.175
        pos.setXYZ(i,origin.x+dt*speed*Math.cos(phase),origin.y+dt*(.6+speed*Math.sin(phase)-4.9*dt),origin.z+.02+dt*(i%4)*.31)
      }
      pos.needsUpdate=true
    }
  }
}
