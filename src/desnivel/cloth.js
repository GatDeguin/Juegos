import * as T from 'three'
import {center,elevation,half} from './race.mjs'

// Membrana de 1,14 x 3,24 m. Integración Verlet con el borde izquierdo fijo,
// enlaces de urdimbre, trama y diagonales. Una vuelta de viento se simula
// una sola vez y se muestrea por tiempo absoluto también durante el replay.
const cols=10,rows=14,n=(cols+1)*(rows+1),stride=cols+1
const rate=48,period=rate*4,overlap=24
export function simulateCloth(){
  const rest=new Float32Array(3*n),links=[]
  for(let i=0;i<n;i++){
    const x=i%stride,y=Math.floor(i/stride)
    rest[i*3]=x*1.14/cols;rest[i*3+1]=y*3.24/rows
    function link(j){
      const len=Math.hypot(rest[3*i]-rest[3*j],rest[3*i+1]-rest[3*j+1])
      links.push([3*i,3*j,len,j%stride===0?1:.5])
    }
    if(x)link(i-1)
    if(y&&x)link(i-stride)
    if(x&&y)link(i-stride-1)
    if(y&&x&&x<cols)link(i-stride+1)
  }
  const p=rest.slice(),old=p.slice(),loop=[]
  for(let frame=-48;frame<period+overlap;frame++){
    const phase=2*Math.PI*frame/period
    for(let i=0;i<n;i++){
      if(!(i%stride))continue
      const j=i*3,u=rest[j],v=rest[j+1]
      const gust=17*Math.sin(phase*3-u*4+v)+8*Math.sin(phase*7-u*8+v*1.83)+5
      for(let k=j;k<j+3;k++){
        const a=k===j?21:k===j+1?-5.3:gust
        const before=p[k]
        p[k]+=.93*(p[k]-old[k])+a/(rate*rate)
        old[k]=before
      }
    }
    for(let step=0;step<4;step++)for(const [a,b,len,w] of links){
      const x=p[a]-p[b],y=p[a+1]-p[b+1],z=p[a+2]-p[b+2]
      const f=1-len/Math.sqrt(x*x+y*y+z*z)
      p[a]-=x*f*w;p[a+1]-=y*f*w;p[a+2]-=z*f*w
      if(w<1){p[b]+=x*f*w;p[b+1]+=y*f*w;p[b+2]+=z*f*w}
    }
    if(frame>=0)loop.push(p.slice())
  }
  for(let i=0;i<overlap;i++){
    const k=.5+.5*Math.cos(Math.PI*i/(overlap-1))
    for(let j=0;j<3*n;j++)loop[i][j]+=k*(loop[period+i][j]-loop[i][j])
  }
  loop.length=period
  return loop
}

export function flags(scene){
  const frames=simulateCloth(),list=[]
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide})
  for(const s of [6,1248,1272,1296])for(const sign of [-1,1]){
    const launch=s===6
    const geo=new T.BufferGeometry(),indices=[],rgb=[],color=new T.Color()
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const k=i+j*stride
      const stripe=launch?j>1&&j<12&&j%2===0:i>0&&i<cols-1&&j!==7
      color.setHex(stripe?0xe1d24f:0x19222a)
      for(const a of [k,k+1,k+stride,k+1,k+1+stride,k+stride]){
        indices.push(a)
        rgb.push(color.r,color.g,color.b)
      }
    }
    const pos=new T.Float32BufferAttribute(new Float32Array(indices.length*3),3).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position',pos)
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    const mesh=new T.Mesh(geo,material)
    mesh.position.set(center(s)+sign*(half(s)+(launch?.22:.51)),elevation(s),-s)
    mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false
    list.push({s,sign,launch,mesh,indices,pos});scene.add(mesh)
  }
  return r=>{
    for(const {s,sign,launch,mesh,indices,pos} of list){
      mesh.visible=s>r.s-12&&s<r.s+98
      if(!mesh.visible)continue
      const t=(r.t*rate+s*4+sign*13)%period,j=Math.floor(t),k=t-j
      const a=frames[j],b=frames[(j+1)%period]
      const at=i=>a[i]+k*(b[i]-a[i])
      for(let i=0;i<indices.length;i++){
        const offset=indices[i]*3
        const u=at(offset),v=at(offset+1)/3.24,dz=at(offset+2)
        const x=launch?u*.64:u,y=launch?1.37+v*2.95-u*.32*v**4:1.7+u*.48+v*(3.24-.48*u-.39*u*u)
        pos.setXYZ(i,x*sign,y,dz*(launch?.64:1))
      }
      pos.needsUpdate=true;mesh.geometry.computeVertexNormals()
    }
  }
}
