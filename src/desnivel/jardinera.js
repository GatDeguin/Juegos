import * as T from 'three'
import bytes from './jardinera.bin'

// Malla de Blender ya triangulada. Se comparte entre las fachadas cercanas.
// Evita un archivo externo, un decodificador o una descarga al arrancar.
export function balconyMesh(){
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const count=data.getUint32(0,true),indices=data.getUint32(4,true)
  const position=new Float32Array(3*count),normal=new Int8Array(3*count),color=new Uint8Array(3*count)
  for(let v=0;v<count;v++){
    const p=8+12*v
    for(let i=0;i<3;i++){
      position[3*v+i]=data.getInt16(p+2*i,true)/10000
      normal[3*v+i]=data.getInt8(p+6+i)
      color[3*v+i]=data.getUint8(p+9+i)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(position,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  geometry.setAttribute('color',new T.BufferAttribute(color,3,true))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,bytes.byteOffset+8+count*12,indices),1))
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84,envMapIntensity:.3})
  return placements=>{
    const mesh=new T.InstancedMesh(geometry,material,placements.length)
    const matrix=new T.Matrix4(),scale=new T.Vector3()
    placements.forEach(({x,y,z,side},i)=>{
      const k=.95+.13*Math.sin(z*1.49)
      matrix.makeRotationY(-side*Math.PI/2)
      matrix.scale(scale.set(k,1+.13*Math.cos(z*.77),1))
      matrix.setPosition(x,y,z)
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,new T.Color(1,.91+.09*Math.cos(z),.91+.09*Math.sin(z)))
    })
    mesh.castShadow=mesh.receiveShadow=true
    mesh.computeBoundingSphere()
    return mesh
  }
}
