// Position-based dynamics for rectangular towels. The stitched edge is
// pinned to its animated support. Keep the solver independent of render Hz.
export function clothSolver(geometry){
  const {widthSegments:w,heightSegments:h}=geometry.parameters,cols=w+1
  const attr=geometry.attributes.position,xyz=attr.array
  const rest=xyz.slice(),last=xyz.slice(),links=[]
  function connect(i,j,k){
    const d=Math.hypot(rest[i]-rest[j],rest[i+1]-rest[j+1])
    const a=i>=3*cols,b=j>=3*cols
    if(a||b)links.push([i,j,d,a?(b?.5:1)*k:0,b?(a?.5:1)*k:0])
  }
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
    const i=3*(x+y*cols)
    if(x)connect(i,i-3,.96)
    if(y)connect(i,i-3*cols,.97)
    if(y&&x)connect(i,i-3*cols-3,.49)
    if(y&&x<w)connect(i,i-3*cols+3,.49)
    if(y>1)connect(i,i-6*cols,.18)
  }
  let t=0,lag=0,active=false
  const step=1/90
  return (dt,visible,still)=>{
    if(!visible){active=false;return}
    if(!active||still){
      t=lag=0
      xyz.set(rest)
      for(let i=2;i<xyz.length;i+=3)xyz[i]=.014*Math.sin(xyz[i-2]*32)
      last.set(xyz)
    }
    active=true;lag+=still?0:Math.min(dt,.06)
    while(lag>=step){
      t+=step;lag-=step
      for(let i=cols*3;i<xyz.length;i+=3){
        const wave=t*7+xyz[i+1]*5+xyz[i]*2
        const ax=7.2*Math.sin(5.5*t),az=3.6*Math.sin(wave)+1.8*Math.sin(1.81*wave)
        for(let j=i;j<i+3;j++){
          const prev=xyz[j]
          xyz[j]+=.964*(prev-last[j])+(j===i?ax:j===i+1?-9.81:az)*step*step
          last[j]=prev
        }
      }
      for(let pass=0;pass<4;pass++)for(let n=0;n<links.length;n++){
        const l=links[n],i=l[0],j=l[1]
        const dx=xyz[i]-xyz[j],dy=xyz[i+1]-xyz[j+1],dz=xyz[i+2]-xyz[j+2]
        const delta=1-l[2]/Math.max(.00001,Math.sqrt(dx*dx+dy*dy+dz*dz))
        for(let k=0;k<3;k++){
          const d=(xyz[i+k]-xyz[j+k])*delta
          xyz[i+k]-=l[3]*d;xyz[j+k]+=l[4]*d
        }
      }
    }
    attr.needsUpdate=true
    geometry.computeVertexNormals()
  }
}
