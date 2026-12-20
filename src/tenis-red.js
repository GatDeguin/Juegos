// Membrana pretensada. Cada nodo tiene masa, velocidad y desplazamiento
// normal al plano de la red. Nodos anclados en los postes y en la base.
export function createNet({mesh,tape,cable,strap,height}){
  const cols=mesh.parameters.widthSegments+1,rows=mesh.parameters.heightSegments+1
  const rest=new Float32Array(cols*rows),speed=new Float32Array(rest.length)
  const offset=x=>Math.max(0,Math.min(cols-1.0001,(.5+x/12.8)*(cols-1)))
  let life=0
  function punch(x,y,impulse){
    const hit=offset(x),row=Math.max(0,1-y/(height(x)-.071))*(rows-1)
    for(let j=0;j<rows-1;j++){
      for(let i=Math.max(1,Math.floor(hit)-7);i<Math.min(cols-1,hit+8);i++){
        const d=(i-hit)**2*.095+(j-row)**2*.17
        speed[j*cols+i]+=impulse*Math.exp(-d)*(j===0?.74:1)
      }
    }
    life=1.65
  }
  function sample(x,y){
    const u=offset(x),v=Math.min(rows-1.0001,Math.max(0,1-y/(height(x)-.071))*(rows-1))
    const a=Math.floor(u),b=Math.floor(v),i=b*cols+a,du=u-a,dv=v-b
    return (rest[i]*(1-du)+rest[i+1]*du)*(1-dv)+(rest[i+cols]*(1-du)+rest[i+cols+1]*du)*dv
  }
  function draw(){
    for(const g of [mesh,tape,cable]){
      const p=g.attributes.position,base=g.userData.base
      for(let i=0;i<p.count;i++){
        p.setZ(i,base[i*3+2]+(g===mesh?rest[i]:sample(base[i*3],base[i*3+1])))
      }
      p.needsUpdate=true;g.computeVertexNormals()
    }
    const dz=rest[(cols-1)/2]
    strap.position.z=dz*.5;strap.rotation.x=Math.atan2(dz,.918)
  }
  function reset(){
    if(life>0){
      speed.fill(0);rest.fill(0);life=0;draw()
    }
  }
  function tick(dt){
    if(!life||dt<=0)return
    if(dt>=life){reset();return}
    life-=dt
    const n=Math.ceil(dt*240),h=dt/n
    for(let k=0;k<n;k++){
      for(let j=0;j<rows-1;j++){
        // Mayor tensión transversal en la cinta, carga extra en la correa central.
        const tension=j===0?9100:3650
        for(let x=1;x<cols-1;x++){
          const i=j*cols+x,z=rest[i]
          const dx=rest[i+1]+rest[i-1]-2*z
          const dy=rest[i+cols]-z+(j?rest[i-cols]-z:0)
          const anchor=x===(cols-1)/2?675:52
          speed[i]+=h*(tension*dx+1580*dy-8.3*speed[i]-anchor*z)
        }
      }
      for(let i=0;i<rest.length;i++)rest[i]+=speed[i]*h
    }
    draw()
  }
  return {sample,punch,reset,tick}
}
