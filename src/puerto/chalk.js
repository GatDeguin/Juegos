import * as T from 'three'
import {ringWorld} from '../vision/ring.mjs'

// Clip the dry chalk patch to the half-planes closer to each grain than
// its neighbours. Build once. No triangulation or buffer uploads on hit.
export function chalkCells(sites){
  const disk=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)])
  return sites.map(([x,y],i)=>{
    let polygon=disk
    for(let j=0;j<sites.length&&polygon.length;j++){
      if(i===j)continue
      const [u,v]=sites[j],a=u-x,b=v-y,c=.5*(a*(u+x)+b*(v+y))
      const result=[]
      let p=polygon.at(-1),s=p[0]*a+p[1]*b-c
      for(const q of polygon){
        const t=q[0]*a+q[1]*b-c
        if((s<=0)!==(t<=0)){
          const f=s/(s-t)
          result.push([p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])])
        }
        if(t<=0)result.push(q)
        p=q;s=t
      }
      polygon=result
    }
    return polygon
  })
}

export function chalk(scene){
  const sites=Array.from({length:48},(_,i)=>{
    const r=Math.sqrt((i+.35)/48),a=i*2.399963
    return [r*Math.cos(a),r*Math.sin(a)]
  })
  const pos=[],centers=[]
  chalkCells(sites).forEach((polygon,i)=>{
    const [x,y]=sites[i],seed=((i+1)*.37397)%1
    for(let j=2;j<polygon.length;j++)for(const [u,v] of [polygon[0],polygon[j-1],polygon[j]]){
      pos.push(u-x,v-y,0);centers.push(x,y,seed)
    }
  })
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(centers,3))
  const uniforms={age:{value:0},kick:{value:0},drift:{value:0}}
  const fx=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec3 seed;
      uniform float age,kick,drift;
      varying float alpha;
      void main(){
        float t=age,angle=t*(16.+seed.z*59.);
        float c=cos(angle),s=sin(angle);
        vec2 chip=mat2(c,s,-s,c)*position.xy;
        vec2 center=seed.xy*(.054+t*kick*(1.1+seed.z));
        center+=vec2(drift*t,(.56+seed.z*.41)*t-2.66*t*t);
        vec3 offset=vec3(center+chip*(.024+.015*seed.z),.024+t*(.11+.68*seed.z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(offset,1.);
        alpha=kick*(1.-smoothstep(.04,.19+.25*seed.z,t))*(.41+.39*abs(c));
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){gl_FragColor=vec4(1.,.876,.69,alpha);}
    `
  }))
  fx.name='Magnesio · fractura de contacto';fx.visible=false;fx.frustumCulled=false;scene.add(fx)
  let last
  return (bag,enabled)=>{
    const hit=bag?.impact
    const t=hit?(bag.frame-hit.frame)/60:1
    fx.visible=!!(enabled&&t>=0&&t<.44&&hit.power>.57)
    if(!fx.visible)return
    if(hit!==last){
      last=hit
      fx.position.set(...ringWorld(hit.point))
      uniforms.kick.value=Math.min(1,hit.power/1.55)
      uniforms.drift.value=hit.dv[0]*.8+hit.side*.21
    }
    uniforms.age.value=t
  }
}
