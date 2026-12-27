import * as T from 'three'

// Una sola manga continua. Los anillos siguen el pliegue del codo con una
// Bézier cuadrática entre los tramos rígidos, sin una esfera en la articulación.
export function sleeve(){
  const n=22,rings=30,xyz=new Float32Array((rings+1)*(n+1)*3)
  const geo=new T.BufferGeometry(),uv=[],indices=[]
  for(let i=0;i<=rings;i++)for(let j=0;j<=n;j++){
    uv.push(j/n,1-i/rings)
    const k=i*(n+1)+j
    if(i<rings&&j<n)indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)
  }
  const attr=new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',attr)
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const p=new T.Vector3(),t=p.clone(),u=p.clone(),v=p.clone(),a=p.clone(),b=p.clone(),c=p.clone(),d=p.clone()
  geo.bend=(shoulder,elbow,hand,side)=>{
    a.subVectors(elbow,shoulder);b.subVectors(hand,elbow)
    const bend=1-T.MathUtils.clamp(a.dot(b)/(a.length()*b.length()),-1,1)
    u.crossVectors(a,b).normalize().multiplyScalar(side)
    for(let i=0;i<=rings;i++){
      const f=i/rings
      if(f<.305){p.copy(shoulder).addScaledVector(a,2*f);t.copy(a)}
      else if(f>.695){p.copy(hand).addScaledVector(b,2*f-2);t.copy(b)}
      else{
        const x=(f-.305)/.39
        c.copy(elbow).addScaledVector(a,-.39*(1-x))
        d.copy(elbow).addScaledVector(b,.39*x)
        p.lerpVectors(c,d,x);t.lerpVectors(a,b,x)
      }
      v.crossVectors(t,u).normalize()
      const radius=.087-.028*f+.007*Math.sin(3*f*Math.PI)+.008*Math.exp(-(((f-.52)*10)**2))
      for(let j=0;j<=n;j++){
        const angle=j*Math.PI*2/n,cos=Math.cos(angle),sin=Math.sin(angle)
        const folds=.0028*Math.sin(f*68+cos*3)+.0019*Math.cos(f*92+angle*4)
        const compression=bend*Math.exp(-91*(f-.5)**2)*Math.max(0,-side*sin)
        const r=radius+folds+.004*compression*Math.cos(71*f+2*cos)
        const k=((n+1)*i+j)*3
        xyz[k]=p.x+r*(cos*u.x+sin*v.x)
        xyz[k+1]=p.y+r*(cos*u.y+sin*v.y)
        xyz[k+2]=p.z+r*(cos*u.z+sin*v.z)
      }
    }
    attr.needsUpdate=true
    geo.computeVertexNormals()
    const norm=geo.attributes.normal
    for(let i=0;i<=rings;i++){
      const k=i*(n+1)
      c.fromBufferAttribute(norm,k).add(d.fromBufferAttribute(norm,k+n)).normalize()
      for(const j of [k,k+n])norm.setXYZ(j,c.x,c.y,c.z)
    }
    geo.computeBoundingSphere()
  }
  return geo
}
