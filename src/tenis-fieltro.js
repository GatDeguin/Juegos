// Aproximar la distancia a la junta sobre la esfera en radianes. En los
// tramos verticales hay que compensar la pendiente y la latitud de la curva.
function distance(u,v){
  const a=u*4*Math.PI
  const latitude=.94*Math.sin(a),k=Math.cos(latitude)
  return Math.abs((v-.5)*Math.PI-latitude)*k/Math.hypot(k,1.88*Math.cos(a))
}

export function cover(cnv,tex,normalMap){
  const w=512,h=256,c=cnv(w,h,()=>{}),b=cnv(w,h,()=>{})
  const ctx=c.getContext('2d'),height=b.getContext('2d')
  const pigment=ctx.createImageData(w,h),relief=height.createImageData(w,h)
  let seed=792
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const fade=x=>Math.min(1,Math.max(0,x))
  for(let i=0;i<w*h;i++){
    const d=distance((i%w+.5)/w,((i/w|0)+.5)/h)
    const rubber=fade((.036-d)*132),lip=fade((.056-d)*80)*(1-rubber)
    const grain=(random()+random()-1)*(1-rubber*.87)
    const pile=1+grain*.21-.38*lip
    const k=i*4
    pigment.data[k]=220*pile*(1-rubber)+245*rubber
    pigment.data[k+1]=253*pile*(1-rubber)+246*rubber
    pigment.data[k+2]=14+grain*9+215*rubber
    pigment.data[k+3]=255
    relief.data[k]=157+73*grain-81*rubber-110*lip
    relief.data[k+3]=255
  }
  ctx.putImageData(pigment,0,0);height.putImageData(relief,0,0)
  return {map:tex(c),normalMap:tex(normalMap(b,3.3),{srgb:false})}
}

export function fibers(T,ball,r){
  const pos=[],color=[]
  const n=6600
  for(let i=0;i<n;i++){
    const y=1-2*(i+.5)/n,a=i*2.3999632297,b=Math.sqrt(1-y*y)
    const u=(.5-a/(2*Math.PI))%1
    if(distance(u,Math.acos(y)/Math.PI)<.039)continue
    const x=b*Math.cos(a),z=b*Math.sin(a),tilt=Math.sin(i*1.34)
    const l=.00032+.00046*(.5+.5*Math.sin(i*12.21))
    pos.push(x*r,y*r,z*r,x*(r+l)+z*l*tilt,y*(r+l),z*(r+l)-x*l*tilt)
    color.push(.51,.71,.012,.97,1,.27)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  const f=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.26,depthWrite:false}))
  f.renderOrder=2;ball.add(f);return f
}
