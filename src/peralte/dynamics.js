import * as T from 'three'
import {track,cones,clamp} from './route.js'
import {randomSource} from './surfaces.js'

const vec=(x,y,z)=>new T.Vector3(x,y,z)
export function fabric(){
  const c=document.createElement('canvas')
  c.width=128;c.height=512
  const ctx=c.getContext('2d')
  ctx.fillStyle='#072632';ctx.fillRect(0,0,128,512)
  ctx.fillStyle='#47ffe1'
  for(let i=0;i<3;i++){
    const y=88+i*162
    ctx.beginPath();ctx.moveTo(8,y);ctx.lineTo(64,y-60);ctx.lineTo(116,y-60)
    ctx.lineTo(61,y);ctx.lineTo(116,y+60);ctx.lineTo(64,y+60);ctx.closePath();ctx.fill()
  }
  ctx.fillStyle='#f3ddae'
  for(let y=0;y<512;y+=8)for(const x of [4,122])ctx.fillRect(x,y,2,4)
  const relief=document.createElement('canvas')
  relief.width=c.width;relief.height=c.height
  const w=relief.getContext('2d'),rnd=randomSource(167),pixels=w.createImageData(128,512)
  for(let y=0;y<512;y++)for(let x=0;x<128;x++){
    const edge=Math.min(x,127-x,y,511-y)
    const thread=(x%2===y%2?1:-1)*(17+5*Math.sin(y*.6))
    const fold=18*Math.sin(x*.184+.8*Math.sin(y*.043))
    const seam=edge<3?-50:edge===5?38:0
    const v=128+fold+thread+seam+rnd()*18
    const j=4*(x+y*128)
    pixels.data.set([v,v,v,255],j)
  }
  w.putImageData(pixels,0,0)
  ctx.globalAlpha=.24;ctx.globalCompositeOperation='multiply';ctx.drawImage(relief,0,0)
  const bumpMap=new T.CanvasTexture(relief);bumpMap.anisotropy=4
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0x91fff7,emissiveIntensity:.49,bumpMap,bumpScale:.00064,side:T.DoubleSide,roughness:.79})
}

// Tela de las puertas con la primera columna cosida al mástil. El resto de
// los puntos responde al viento, la gravedad y el rebufo al pasar la tabla.
export function pennant(group,p,d,mat,s){
  const nx=8,ny=16,geo=new T.PlaneGeometry(1,1,nx,ny)
  const pts=[],prev=[],links=[]
  const origin=p(0,0)
  const link=(i,j)=>links.push([i,j,pts[i].distanceTo(pts[j])])
  for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++){
    const u=j/nx,v=i/ny,index=pts.length
    const pos=p(.077+u*.51,2.43-v*(1.78-u*.16)).sub(origin)
    pts.push(pos);prev.push(pos.clone())
    if(j)link(index,index-1)
    if(j>=2)link(index,index-2)
    if(i)link(index,index-nx-1)
    if(i&&j)link(index,index-nx-2)
    if(i&&j<nx)link(index,index-nx)
  }
  const mesh=new T.Mesh(geo,mat)
  mesh.position.copy(origin);mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  const horizontal=pts[nx].clone().sub(pts[0]).normalize()
  const wind=vec(-horizontal.z*d,0,horizontal.x*d)
  const delta=new T.Vector3()
  let then=-1,acc=0
  function commit(){
    pts.forEach((q,i)=>geo.attributes.position.setXYZ(i,q.x,q.y,q.z))
    geo.attributes.position.needsUpdate=true;geo.computeVertexNormals()
  }
  commit()
  return r=>{
    if(r.s<s-67||r.s>s+3){then=-1;return}
    if(then<0||then>r.t){
      for(let i=0;i<pts.length;i++){
        const u=i%(nx+1)/nx,v=Math.floor(i/(nx+1))/ny
        pts[i].copy(p(.077+u*.51,2.43-v*(1.78-u*.16))).sub(origin)
        prev[i].copy(pts[i])
      }
      then=r.t;acc=.1
    }
    acc+=Math.min(.16,r.t-then);then=r.t
    const dt=1/60
    while(acc>=dt){
      acc-=dt
      const t=r.t-acc,blast=1+Math.exp(-Math.abs(s-r.s)*.61)*2.4
      for(let i=0;i<pts.length;i++){
        const u=i%(nx+1)/nx
        if(!u)continue
        const q=pts[i],old=prev[i]
        delta.copy(q).sub(old).multiplyScalar(.958)
        old.copy(q)
        q.add(delta).addScaledVector(horizontal,dt*dt*31)
        q.y-=dt*dt*6.4
        const gust=5+16*Math.sin(t*9-u*4+i*.075+s)+6*Math.cos(t*14+q.y*6)
        q.addScaledVector(wind,dt*dt*(gust+6*Math.sin(11*t-q.y*8.7+s*.35-u*3.8))*blast)
      }
      for(let step=0;step<4;step++)for(const [i,j,len] of links){
        const a=pts[i],b=pts[j],pinned=i%(nx+1)===0,locked=j%(nx+1)===0
        delta.subVectors(a,b)
        delta.multiplyScalar((1-len/Math.max(.0001,delta.length()))*(pinned||locked?1:.5))
        if(!pinned)a.sub(delta)
        if(!locked)b.add(delta)
      }
    }
    commit()
  }
}

// Celdas convexas de Voronoi por intersección de semiplanos. Cada celda
// forma una esquirla con su propio centro de giro, no un dibujo de grietas.
export function cells(n,rand){
  const sites=Array.from({length:n},()=>new T.Vector2(rand(),rand()))
  return sites.map(a=>{
    let poly=[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>new T.Vector2(x,y))
    for(const b of sites){
      if(a===b)continue
      const normal=b.clone().sub(a),mid=a.clone().lerp(b,.5)
      const result=[]
      for(let i=0;i<poly.length;i++){
        const p=poly[i],q=poly[(i+1)%poly.length]
        const u=p.dot(normal)-mid.dot(normal),v=q.dot(normal)-mid.dot(normal)
        if(u<=0)result.push(p)
        if((u<=0)!==(v<=0))result.push(p.clone().lerp(q,u/(u-v)))
      }
      poly=result
    }
    return {center:a,poly}
  })
}
export function gravel(scene){
  const rand=randomSource(9234),parts=new T.Group()
  const material=new T.MeshStandardMaterial({color:0xbc7950,roughness:.98,side:T.DoubleSide})
  for(const {center,poly} of cells(16,rand)){
    const shape=new T.Shape(poly.map(p=>p.clone().sub(center).multiplyScalar(.49)))
    const geo=new T.ExtrudeGeometry(shape,{depth:.02+rand()*.052,bevelEnabled:false})
    const obj=new T.Mesh(geo,material)
    obj.scale.setScalar(.26)
    obj.userData.velocity=vec((center.x-.5)*8,1.45+rand()*1.68,-4-rand()*7)
    obj.userData.origin=vec((center.x-.5)*.49,.024,(center.y-.5)*.49)
    obj.castShadow=true;parts.add(obj)
  }
  parts.visible=false;scene.add(parts)
  let strikes=0,stamp=-1,speed=0
  return r=>{
    if(!r.t){strikes=0;stamp=-1}
    if(r.strikes>strikes){
      const hit=cones[r.cone-1],p=track(hit.s,hit.x)
      parts.position.set(p.x,p.y,p.z);parts.rotation.y=-p.h
      stamp=r.t;strikes=r.strikes;speed=r.v
    }
    const t=r.t-stamp
    parts.visible=stamp>=0&&t<.74
    if(!parts.visible)return
    for(const obj of parts.children){
      const {velocity,origin}=obj.userData
      obj.position.copy(origin).addScaledVector(velocity,t)
      // El impulso de la tabla arrastra los trozos hacia adelante, luego
      // la resistencia los frena y el corredor vuelve a alcanzarlos.
      obj.position.z=-((speed-velocity.z)*(1-Math.exp(-1.45*t)))/1.45
      obj.position.y-=t*t*4.905
      obj.rotation.set(-Math.PI/2+t*velocity.z,velocity.x*t,velocity.y*t)
    }
  }
}
export function particles(scene,time,calm){
  const rng=randomSource(426),geo=new T.BufferGeometry()
  const seeds=new Float32Array(520*3)
  for(let i=0;i<seeds.length;i++)seeds[i]=rng()
  geo.setAttribute('position',new T.BufferAttribute(seeds,3))
  const uniforms={elapsed:time,impact:{value:0},origin:{value:vec()},px:{value:1}}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      uniform float elapsed,impact,px;
      uniform vec3 origin;
      varying float brightness;
      void main(){
        vec3 q=position,p;
        if(q.x<.66){
          p=mod(q*vec3(271.,51.,176.)-cameraPosition+vec3(.7*elapsed,.35*sin(elapsed+q.z*33.),0.),vec3(20.,9.,31.))+cameraPosition-vec3(10.,3.,29.);
          brightness=.36*(.51+.49*sin(q.y*645.+elapsed*1.8))*smoothstep(1.,3.,distance(p,cameraPosition));
        }else{
          float age=fract(elapsed*2.4+q.x*136.);
          p=origin+vec3((q.y-.5)*age*4.,age*(q.z*1.4-age),.7*age);
          brightness=impact*(1.-age)*2.;
        }
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_PointSize=px*clamp((7.+q.x*16.)/max(-mv.z,1.),1.3,5.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`varying float brightness;
      void main(){float a=1.-smoothstep(.06,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(vec3(1.7,1.07,.36)*brightness,a);}`
  })
  const obj=new T.Points(geo,mat);obj.frustumCulled=false;obj.visible=!calm;scene.add(obj)
  return (r,px)=>{
    const p=track(r.s+1.62,r.x,.09)
    uniforms.origin.value.set(p.x,p.y,p.z);uniforms.px.value=px
    uniforms.impact.value=clamp(.33*r.shake+(r.edge?.15:0))
  }
}
