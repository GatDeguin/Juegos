import * as T from 'three'
import {center,half,elevation} from './race.mjs'
import {sunDirection} from './lighting.js'

// Un penacho de hojas curvas por instancia. La malla comparte las raíces
// con el terraplén y solo el extremo libre sigue las ráfagas.
export function meadows(scene){
  let seed=319
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const p=[],uv=[],idx=[]
  for(let i=0;i<9;i++){
    const a=i*2.399,s=Math.sin(a),c=Math.cos(a),r=.022+.113*rand()
    const height=.22+.33*rand(),width=.012+.011*rand(),bend=.054+.118*rand()
    const k=p.length/3
    for(const t of [0,.58,1])for(const side of [-1,1]){
      const off=width*side*(1.-.97*t),d=r+bend*t*t
      p.push(c*d-off*s,t*height,s*d+off*c);uv.push(side,t)
    }
    for(const j of [k,k+2])idx.push(j,j+1,j+3,j,j+3,j+2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx);geo.computeVertexNormals()
  const time={value:0}
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide})
  mat.onBeforeCompile=s=>{
    s.uniforms.grassTime=time
    s.uniforms.solar={value:sunDirection.clone().normalize()}
    s.vertexShader='uniform float grassTime; varying vec2 blade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      blade=uv;
      vec3 foot=instanceMatrix[3].xyz;
      float wind=sin(foot.z*1.26+foot.x*.95+grassTime*3.1)+.45*sin(foot.x*4.72+grassTime*6.9);
      transformed.z+=wind*.063*uv.y*uv.y;
      transformed.x+=.035*wind*uv.y;
    `)
    s.fragmentShader='uniform vec3 solar; varying vec2 blade;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float transmit=pow(max(0.,dot(normalize(-vViewPosition),mat3(viewMatrix)*solar)),3.);
      outgoingLight+=diffuseColor.rgb*vec3(1.42,1.03,.25)*(.21+transmit);
      outgoingLight*=mix(.27,1.43,blade.y)*(.81+.19*smoothstep(0.,.18,blade.x));
      #include <opaque_fragment>
    `)
  }
  const patches=[],obj=new T.Object3D(),tint=new T.Color()
  for(const [from,to,side] of [[15,52,0],[135,213,1],[214,340,0],[491,542,0],[790,841,0],[1161,1209,-1]]){
    for(let start=from;start<to;start+=16){
      const count=side?248:496
      const mesh=new T.InstancedMesh(geo,mat,count)
      mesh.name='Pastos de la ladera'
      for(let i=0;i<count;i++){
        const sign=side||(i%2?1:-1),s=start+rand()*Math.min(to-start,16)
        const d=.18+rand()**1.6*1.28
        obj.position.set(center(s)+sign*(half(s)+d),elevation(s)-.07,-s)
        obj.scale.setScalar((.63+.79*rand())*(.89+.24*Math.sin(1.78*s)))
        obj.rotation.y=rand()*6.28
        obj.updateMatrix()
        mesh.setMatrixAt(i,obj.matrix)
        mesh.setColorAt(i,tint.setHSL(.146+.078*rand(),.38+rand()*.26,.29+.18*rand(),T.SRGBColorSpace))
      }
      mesh.computeBoundingSphere()
      mesh.receiveShadow=true
      patches.push({start,mesh});scene.add(mesh)
    }
  }
  return (r,low)=>{
    time.value=r.t
    for(const {start,mesh} of patches){
      mesh.visible=start<r.s+(low?19:40)&&r.s<start+22
      mesh.count=mesh.instanceMatrix.count/(low?2:1)
    }
  }
}
