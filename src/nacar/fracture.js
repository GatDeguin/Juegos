import * as T from 'three'
import {random,TAU} from './geometry.js'

// Intersect a convex cell with n·x <= offset and close the new cut with a sorted cap.
function clip(faces,n,offset){
  const kept=[],cap=[]
  for(const face of faces){
    const out=[]
    let a=face.at(-1),da=n.dot(a)-offset
    for(const b of face){
      const db=n.dot(b)-offset
      if((da>0)!==(db>0)){
        const p=a.clone().lerp(b,da/(da-db))
        out.push(p)
        if(!cap.some(q=>q.distanceToSquared(p)<1e-10))cap.push(p)
      }
      if(db<=0)out.push(b)
      a=b;da=db
    }
    if(out.length>2)kept.push(out)
  }
  if(cap.length>=3){
    const center=cap.reduce((sum,p)=>sum.add(p),new T.Vector3()).multiplyScalar(1/cap.length)
    const u=cap[0].clone().sub(center).normalize()
    const v=n.clone().cross(u).normalize()
    const theta=p=>Math.atan2(p.dot(v)-center.dot(v),p.dot(u)-center.dot(u))
    kept.push(cap.sort((a,b)=>theta(a)-theta(b)))
  }
  return kept
}

// Build the cells once. All fragments share a draw call and separate on the GPU.
export function fragments(scene){
  const rand=random(442),positions=[],centres=[],facets=[]
  const shell=new T.IcosahedronGeometry(.445,1)
  const p=shell.attributes.position
  const faces=Array.from({length:p.count/3},(_,i)=>[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(p,3*i+j)))
  const seeds=Array.from({length:22},(_,i)=>{
    const y=(i+rand())/11-1,r=Math.sqrt(1-y*y),a=2.39996*i+.32*rand()
    return new T.Vector3(r*Math.sin(a),y,r*Math.cos(a)).multiplyScalar(.23+rand()*.16)
  })
  for(const seed of seeds){
    let cell=faces
    for(const other of seeds)if(seed!==other){
      const n=other.clone().sub(seed)
      const limit=(other.lengthSq()-seed.lengthSq())/(2*n.length())
      cell=clip(cell,n.normalize(),limit)
    }
    const angle=rand()*TAU
    for(const face of cell){
      const glint=.45+.55*rand()
      for(let i=2;i<face.length;i++){
        for(const point of [face[0],face[i-1],face[i]]){
          positions.push(...point.toArray())
          centres.push(...seed.toArray())
          facets.push(angle,glint)
        }
      }
    }
  }
  shell.dispose()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('centre',new T.Float32BufferAttribute(centres,3))
  geo.setAttribute('facet',new T.Float32BufferAttribute(facets,2))
  const mat=new T.ShaderMaterial({uniforms:{age:{value:0}},transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`attribute vec3 centre;
    attribute vec2 facet;
    uniform float age;
    varying float shine;
    void main(){
      float a=age*6.+facet.x;
      vec3 p=(position-centre)*pow(1.-age,3.)*.58;
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      p+=centre*(1.+age*3.);
      p.xy+=vec2(cos(facet.x),sin(facet.x))*.22*age;
      p.y+=.42*age*age;
      shine=facet.y*(.71+.29*sin(2.*a));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`uniform float age;
    varying float shine;
    void main(){
      vec3 c=mix(vec3(.1,.63,1.),vec3(2.,1.5,.69),shine);
      gl_FragColor=vec4(c,.72*(1.-age));
    }`})
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  scene.add(mesh)
  return (pickup,age)=>{
    mesh.visible=pickup?.kind==='pearl'&&age<1
    if(!mesh.visible)return
    mat.uniforms.age.value=age
    mesh.position.set(pickup.x,pickup.y,-1.65)
  }
}
