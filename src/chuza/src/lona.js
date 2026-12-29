import * as T from 'three'

// Red de tela en metros. Integrar una ráfaga periódica al armar Salina.
// La tabla de estados permite avanzar, pausar y retroceder sin depender
// de cuántas veces se haya dibujado la pista.
const N=16,W=N+1,delta=1.9/N,hz=48,periodo=hz*5
export function simularLona(){
  const puntos=W*W,x=new Float32Array(3*puntos),ant=x.slice()
  const pesos=new Float32Array(puntos),costuras=[]
  function unir(a,b,r,k){
    const wa=pesos[a],wb=pesos[b]
    if(wa+wb>0)costuras.push([3*a,3*b,r*delta,k*wa/(wa+wb),k*wb/(wa+wb)])
  }
  for(let y=0;y<W;y++)for(let i=0;i<W;i++){
    const a=y*W+i
    x[3*a]=i*delta-.95
    x[3*a+2]=.95-y*delta
    pesos[a]=(y===0&&i%4===0)||((i===0||i===N)&&y%4===0)?0:1
    if(i)unir(a,a-1,1.014,.93)
    if(y)unir(a,a-W,1.008,.96)
    if(i&&y){
      unir(a,a-W-1,1.433,.44)
      unir(a-1,a-W,1.433,.44)
    }
    if(i>1)unir(a,a-2,2.008,.17)
    if(y>1)unir(a,a-2*W,2.004,.17)
  }
  ant.set(x)
  const estados=[]
  for(let f=-hz;f<periodo+hz;f++){
    const fase=f/periodo*2*Math.PI
    for(let a=0;a<puntos;a++){
      if(!pesos[a])continue
      const b=a*3
      const viento=2.3+3.8*Math.sin(fase*2-x[b]*3)+2.1*Math.sin(fase*5-x[b]*7+x[b+2]*4)
      for(let j=b;j<b+3;j++){
        const actual=x[j]
        x[j]+=(actual-ant[j])*.956
        ant[j]=actual
      }
      x[b+1]+=viento/(hz*hz)
      x[b+2]-=9.81/(hz*hz)
    }
    for(let paso=0;paso<4;paso++)for(let l=0;l<costuras.length;l++){
      const [a,b,r,wa,wb]=costuras[l]
      const dx=x[b]-x[a],dy=x[b+1]-x[a+1],dz=x[b+2]-x[a+2]
      const error=1-r/Math.sqrt(dx*dx+dy*dy+dz*dz)
      x[a]+=wa*dx*error;x[a+1]+=wa*dy*error;x[a+2]+=wa*dz*error
      x[b]-=wb*dx*error;x[b+1]-=wb*dy*error;x[b+2]-=wb*dz*error
    }
    for(let i=0;i<W;i++){
      const base=(N*W+i)*3
      x[base+2]=Math.max(-.984,x[base+2])
      x[i*W*3]=Math.max(-.965,x[i*W*3])
      x[(i*W+N)*3]=Math.min(.965,x[(i*W+N)*3])
    }
    if(f>=0)estados.push(x.slice())
  }
  // Cruzar dos ciclos sólo en la zona solapada, con derivada nula en los extremos.
  for(let i=0;i<hz;i++){
    const a=estados[i],b=estados[i+periodo],k=T.MathUtils.smoothstep(i,0,hz-1)
    for(let j=0;j<a.length;j++)a[j]=T.MathUtils.lerp(b[j],a[j],k)
  }
  estados.length=periodo
  return estados
}

export function crearLona(mural){
  const estados=simularLona()
  const g=new T.PlaneGeometry(1.9,1.9,N,N)
  g.rotateX(Math.PI/2)
  mural.geometry.dispose()
  mural.geometry=g
  const p=g.attributes.position
  p.setUsage(T.DynamicDrawUsage)
  return (t,viento=.05)=>{
    // Reflejar la simulación para invertir la propagación de la ráfaga.
    // Los puntos de amarre y las UV permanecen en su lado de la lona.
    const rapidez=T.MathUtils.clamp(.74+5.2*Math.abs(viento),.74,1.17)
    t*=rapidez
    const fase=(t*hz%periodo+periodo)%periodo
    const i=Math.floor(fase),k=fase-i
    const a=estados[i],b=estados[(i+1)%periodo]
    for(let fila=0;fila<W;fila++)for(let col=0;col<W;col++){
      const l=(fila*W+col)*3
      const j=(fila*W+(viento<0?N-col:col))*3
      p.array[l]=(viento<0?-1:1)*T.MathUtils.lerp(a[j],b[j],k)
      p.array[l+1]=T.MathUtils.lerp(a[j+1],b[j+1],k)
      p.array[l+2]=T.MathUtils.lerp(a[j+2],b[j+2],k)
    }
    p.needsUpdate=true
    g.computeVertexNormals()
  }
}
