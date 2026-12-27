import * as T from 'three'
import helmet from './casco.bin'
import steering from './potencia.bin'

// Una sola llamada de dibujo. Conservar por vértice los acabados de cada
// sección de Blender, también en el paquete sin conexión.
export const makeHelmet=()=>hardware(helmet,'casco',1.15)
export const makeSteering=()=>hardware(steering,'potencia',1.92)
function hardware(bytes,name,envMapIntensity){
  const buf=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const count=buf.getUint32(0,true),indices=buf.getUint32(4,true)
  const pos=new Float32Array(count*3),normal=new Int8Array(count*3)
  const rgb=new Float32Array(count*3),surface=new Uint8Array(count*2)
  for(let i=0;i<count;i++){
    const a=8+i*14
    for(let j=0;j<3;j++){
      pos[i*3+j]=buf.getInt16(a+2*j,true)/60000
      normal[i*3+j]=buf.getInt8(a+6+j)
      rgb[i*3+j]=(buf.getUint8(a+9+j)/255)**2
    }
    surface[i*2]=buf.getUint8(a+12)
    surface[i*2+1]=buf.getUint8(a+13)
    if(name==='casco'){
      // El acabado mate se concentra en la nuca y el borde inferior.
      // Usar posición local conserva la continuidad entre paneles.
      const [x,y,z]=pos.subarray(i*3,i*3+3)
      const rim=T.MathUtils.smoothstep(.65*z-y,.02,.18)
      const stain=rim*(.6+.4*Math.sin(119*x+37*y)*Math.sin(81*z+33*x))
      surface[i*2]=Math.min(255,surface[i*2]+53*stain)
      for(let j=0;j<3;j++)rgb[i*3+j]*=1-(.23+.04*j)*stain
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(pos,3))
  geometry.setAttribute('normal',new T.BufferAttribute(normal,3,true))
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3))
  geometry.setAttribute('finish',new T.BufferAttribute(surface,2,true))
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,bytes.byteOffset+8+count*14,indices),1))
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,envMapIntensity})
  material.customProgramCacheKey=()=>'D17-'+name
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute vec2 finish;varying vec2 vFinish;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvFinish=finish;')
    s.fragmentShader='varying vec2 vFinish;\n'+s.fragmentShader.replace('#include <metalnessmap_fragment>',
      '#include <metalnessmap_fragment>\nroughnessFactor=vFinish.x;metalnessFactor=vFinish.y;')
  }
  const mesh=new T.Mesh(geometry,material)
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
