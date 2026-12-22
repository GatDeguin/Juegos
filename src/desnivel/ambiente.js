import * as T from 'three'
import {center,half,surface,clamp} from './race.mjs'

// Cada hoja vuelve a ocupar la misma posición al rebobinar. Usamos un
// solo lote, incluso en la llegada, sin integrar el tiempo del navegador.
export function ambience(scene,material){
  const time={value:0},rider={value:0}
  material.onBeforeCompile=shader=>{
    shader.uniforms.arrival=time;shader.uniforms.racer=rider
    shader.vertexShader='uniform float arrival,racer;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float excitation=1.-smoothstep(3.,28.,abs(position.z+racer));
      float phase=arrival*(3.+excitation*4.)+position.z*1.4+position.x;
      transformed.x+=uv.y*(.035+.085*excitation)*sin(phase);
      transformed.y+=uv.y*excitation*.095*(1.+sin(phase*1.25));
    `)
  }
  const leaf=new T.BufferGeometry()
  leaf.setAttribute('position',new T.Float32BufferAttribute([0,0,-1,-.49,.06,-.18,0,.19,.2,.49,0,-.24,0,0,1],3))
  leaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);leaf.computeVertexNormals()
  const pieces=new T.InstancedMesh(leaf,new T.MeshLambertMaterial({side:T.DoubleSide}),144)
  pieces.frustumCulled=false;pieces.receiveShadow=true;pieces.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const dummy=new T.Object3D(),color=new T.Color()
  scene.add(pieces)
  const spots=[]
  for(const [start,length,n] of [[4,32,37],[136,74,76],[228,108,136],[495,50,55],[770,33,35],[1217,84,159]]){
    for(let i=0;i<n;i++){
      const phase=i*2.39996+start,s=start+length*(i+.5)/n
      spots.push({phase,s,x:Math.sin(phase)*half(s)*.93,size:.034+.048*Math.cos(phase*13)**2,final:start>1200})
    }
  }
  return (r,low)=>{
    time.value=r.t;rider.value=r.s
    let n=0
    for(const {s,x,phase,size,final} of spots){
      if(s<r.s-4||s>r.s+49)continue
      if(n>=(low?42:144))break
      const age=phase+r.t*(.34+.1*Math.sin(phase)),f=age-Math.floor(age)
      const ahead=s-r.s
      const blown=clamp(r.v/16)*(1-clamp(Math.abs(x-r.x)/2.3))*(1-clamp(Math.abs(ahead-1)/5))
      const y=final?6*(1-f):Math.max(0,1-f*1.47)*3.5
      const angle=phase*3+r.t*2.8
      const scale=size*clamp((49-ahead)/9)*clamp((ahead+4)/2)*clamp(f*12)*clamp((1-f)*10)
      dummy.position.set(center(s)+x+.24*y*Math.sin(angle*.44)+blown*Math.sin(phase),
        surface(s,x)+.055+y+blown*.75,s*-1+.41*Math.cos(angle)+blown*.6)
      dummy.rotation.set(angle*.9,angle*2.1,y>.1?angle:blown)
      dummy.scale.set(scale,scale,final?scale*.61:scale)
      dummy.updateMatrix()
      pieces.setMatrixAt(n,dummy.matrix)
      pieces.setColorAt(n++,color.setHex(final?[0xffbc51,0xf4efa5,0xea5715,0xdde93d][Math.floor(s*3)%4]:
        [0xc88423,0x748336,0x98542a,0xdbb34b][Math.floor(s*5)%4]))
    }
    pieces.visible=n>0;pieces.count=n
    if(n){pieces.instanceMatrix.needsUpdate=true;pieces.instanceColor.needsUpdate=true}
  }
}
