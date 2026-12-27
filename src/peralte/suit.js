import * as T from 'three'
import {clamp} from './route.js'
import {randomSource,relief} from './surfaces.js'

// Una sola pernera visible desde el casco. La costura y los paneles siguen
// el tejido al flexionar la rodilla. El puño está fijo al tobillo.
function weave(){
  const n=256,field=new Float32Array(n*n),rgb=new Uint8Array(n*n*4)
  const rng=randomSource(901)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i
    const seam=Math.min(Math.abs(i-113),Math.abs(i-165))
    const stitch=(seam===2||seam===3)&&j%7<5
    const rib=Math.sin(i*1.571+j*.785)*.5+.5
    const grain=rng()-.5
    const perforated=i>116&&i<162&&((i+(j&4))%8<2&&j%5<=1)
    const panel=i>113&&i<165
    const color=stitch?[171,150,117]:seam<=1?[19,20,26]:
      i>=168&&i<=174?[236,71,35]:panel?[42,55,67]:[25,34,45]
    const gain=(.99+.32*grain+.12*rib)*(perforated?.49:1)
    field[k]=.46+.134*grain+.075*rib+(stitch?.21:perforated?-.26:seam<=1?-.28:0)
    rgb.set([Math.min(255,color[0]*gain),color[1]*gain,color[2]*gain,255],k*4)
  }
  const map=new T.DataTexture(rgb,n,n)
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.anisotropy=4
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping;map.needsUpdate=true
  return new T.MeshStandardMaterial({map,normalMap:relief(field,n,.82),vertexColors:true,roughness:.78})
}

export function suit(board,ankle){
  const v=(...xyz)=>new T.Vector3(...xyz)
  const a=v(.014,.152,.114),delta=v(.245,.303,.475).sub(a)
  const axis=delta.clone().normalize()
  const across=v(0,1,0).cross(axis).normalize(),up=axis.clone().cross(across)
  const pos=[],bend=[],indices=[],colors=[],uv=[]
  const n=64,m=80
  for(let j=0;j<=m;j++){
    const t=1.54*j/m
    const center=a.clone().addScaledVector(delta,t)
    for(let i=0;i<=n;i++){
      const u=i/n,w=(u-.5)*Math.PI*2
      const radial=up.clone().multiplyScalar(Math.cos(w)).addScaledVector(across,Math.sin(w))
      const z=t+.048*Math.sin(2*w+9*t)+.018*Math.cos(3*w-7*t)
      const fold=Math.sin(40*z+1.7*Math.sin(z*7))+.52*Math.sin(77*z+2*w)+.23*Math.cos(w*5-20*z)
      const envelope=(.65+.35*Math.sin(t*12+.6))*clamp(t*16)
      const radius=.06+.034*clamp(t)+.007*Math.sin(t*Math.PI)+.0055*fold*envelope+.002*Math.cos(w*6+3*t)
      pos.push(...center.addScaledVector(radial,radius).toArray())
      center.addScaledVector(radial,-radius)
      const flex=clamp(t*1.5)**2
      bend.push(...radial.multiplyScalar(.002*envelope*fold).add(v(-.025*flex,.019*flex,-.01*flex)).toArray())
      const shade=clamp(.79+.29*fold*envelope,.34,1)*(.54+.46*clamp(t*9))
      colors.push(shade,shade,shade);uv.push(u,t*1.43)
      if(i&&j){
        const d=j*(n+1)+i,b=d-n-1
        indices.push(b-1,d-1,d,b-1,d,b)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  geo.morphTargetsRelative=true
  geo.morphAttributes.position=[new T.Float32BufferAttribute(bend,3)]
  const mesh=new T.Mesh(geo,weave())
  mesh.position.copy(ankle.position);mesh.quaternion.copy(ankle.quaternion);mesh.scale.copy(ankle.scale)
  board.add(mesh)
  const flex=(r,motion)=>{
    mesh.morphTargetInfluences[0]=clamp(.08+.44*r.tuck+.23*Math.abs(r.steer)+.24*r.brake+
      motion*(.028*Math.sin(4*r.t)+.045*(r.v/25)*Math.sin(7.6*r.t)))
  }
  flex.mesh=mesh
  return flex
}
