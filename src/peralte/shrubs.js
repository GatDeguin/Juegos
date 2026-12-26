import * as T from 'three'
import {randomSource} from './surfaces.js'

// Las dos resoluciones nacen del mismo tallo. Cada hoja conserva su
// orientación, longitud y tono cuando pasa al fondo del plano.
function sprig(close){
  const rng=randomSource(38716)
  const positions=[],colors=[],indices=[]
  const radial=(a,r,y)=>new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r)
  function vertex(point,color,gain=1){
    positions.push(point.x,point.y,point.z)
    colors.push(color.r*gain,color.g*gain,color.b*gain)
    return positions.length/3-1
  }
  const bark=new T.Color(0x705136)
  function stem(base,end,r0,r1){
    if(!close)return
    const start=positions.length/3
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3
      vertex(radial(a,r0,0).add(base),bark,.32+.6*base.y)
      vertex(radial(a,r1,0).add(end),bark,.55+.8*end.y)
    }
    for(let i=0;i<3;i++){
      const k=start+2*i,l=start+2*((i+1)%3)
      indices.push(k,k+1,l,l,k+1,l+1)
    }
  }
  function leaf(base,angle,lift,bud){
    const length=(.121+rng()*.086)*(1-.3*bud)
    const width=length*(.17+.09*rng())
    const axis=radial(angle,1,lift).normalize()
    const side=radial(angle+Math.PI/2,1,0).applyAxisAngle(axis,rng()*1.2-.6)
    const up=side.clone().cross(axis)
    const tip=base.clone().addScaledVector(axis,length)
    const center=base.clone().lerp(tip,.49).addScaledVector(up,length*.09)
    const tint=new T.Color(0x345838).lerp(new T.Color(0xa6b44c),.1+.45*rng()+.47*bud)
    // Oclusión entre las ramas bajas y brotes tiernos a pleno sol.
    tint.multiplyScalar((.2+.86*center.y)*(.65+rng()*.47))
    if(!close){
      const foot=base.clone().lerp(tip,.13)
      const a=vertex(foot.clone().addScaledVector(side,-width*1.55),tint,.69)
      vertex(foot.addScaledVector(side,width*1.55),tint,.69)
      vertex(tip,tint,1.22)
      indices.push(a,a+1,a+2)
      return
    }
    const root=vertex(base,tint,.48),mid=vertex(center,tint,1.13),end=vertex(tip,tint,1.21)
    for(const sign of [-1,1]){
      const edge=(t,w)=>base.clone().lerp(tip,t).addScaledVector(side,sign*width*w).addScaledVector(up,length*.042)
      const a=vertex(edge(.34,.89),tint,.72),b=vertex(edge(.68,.85),tint,.9)
      if(sign>0)indices.push(root,a,mid,mid,a,b,mid,b,end)
      else indices.push(root,mid,a,mid,b,a,mid,end,b)
    }
  }
  let base=new T.Vector3()
  for(let i=0;i<15;i++){
    const t=i/14,a=i*2.4+.81*rng()
    const joint=radial(1.2+2*t,.147*t,.069+.661*t)
    stem(base,joint,.022-.014*t,.021-.014*t)
    base=joint
    const reach=(.26+.2*rng())*(1-.83*t**4)
    const rise=.09+.122*rng()+.073*t
    const fork=joint.clone().add(radial(a,reach*.65,rise*.29))
    const end=joint.clone().add(radial(a+.28,reach,rise))
    stem(joint,fork,.009,.005)
    stem(fork,end,.005,.002)
    for(let j=0;j<10;j++){
      const u=(j+.12+.8*rng())/10
      const point=u<.5?joint.clone().lerp(fork,u*2):fork.clone().lerp(end,2*u-1)
      const angle=a+(j%2?1:-1)*(.52+1.38*rng())
      leaf(point,angle,rng()*1.01-.53+u*u*.93,u*u*(.42+.58*t))
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function roadsideShrubs(scene,shoots,time){
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88})
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  // El pase de sombras y el de color comparten el viento y la raíz fija.
  function wind(shader){
    shader.uniforms.elapsed=time
    shader.vertexShader='uniform float elapsed;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz,vec2(1.39,.74));
      transformed.x+=position.y*position.y*(.038*sin(elapsed*2.6+phase)+.016*sin(elapsed*4.+phase*.3));`)
  }
  depth.onBeforeCompile=wind
  material.onBeforeCompile=shader=>{
    wind(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float lightBehind=max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction));
      outgoingLight+=diffuseColor.rgb*vec3(1.,.9,.46)*(.24+1.38*pow(lightBehind,3.));
      #include <opaque_fragment>`)
  }
  // Ocho tallos por mata, una mata cada cuatro metros. Actualizar las dos
  // tandas sólo al cruzar otra mata, también al retroceder en la repetición.
  const stride=4
  function batch(meters,close){
    const mesh=new T.InstancedMesh(sprig(close),material,meters/stride*8)
    mesh.frustumCulled=false
    mesh.castShadow=close
    mesh.receiveShadow=true
    mesh.customDepthMaterial=depth
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  const behind=32,ahead=36,horizon=236
  const near=batch(behind+ahead,true),far=batch(horizon-ahead,false)
  let last,lastStart
  return (s,roadStart)=>{
    const row=Math.floor(s/stride)*stride
    // En la cámara exterior la ruta puede terminar en mitad de una tanda.
    const start=Math.max(roadStart,row-behind)
    if(last===row&&lastStart===start)return
    last=row
    lastStart=start
    near.count=far.count=0
    for(const shoot of shoots){
      if(shoot.row<start)continue
      const d=shoot.row-row
      if(d>=horizon)break
      const mesh=d<ahead?near:far
      mesh.setMatrixAt(mesh.count,shoot.matrix)
      mesh.setColorAt(mesh.count++,shoot.tint)
    }
    for(const mesh of [near,far]){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}
