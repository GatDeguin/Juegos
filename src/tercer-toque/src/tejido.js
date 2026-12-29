// Membrana tensada, en metros. Las columnas extremas están sujetas a
// los cordeles. La cinta superior tiene mayor rigidez que los hilos.
const NX=64, NZ=10, N=(NX+1)*(NZ+1), dt=1/120
export class Tejido {
  constructor(w,h,viento){
    this.w=w
    this.h=h
    this.viento=viento
    this.y=new Float32Array(N)
    this.vel=new Float32Array(N)
    this.restante=0
    this.activo=0
    this.t=0
    this.piezas=[]
  }
  fijar(g){
    const p=g.attributes.position
    const indices=new Uint16Array(p.count),fraccion=new Float32Array(p.count)
    for(let i=0;i<p.count;i++){
      const x=Math.round((p.getX(i)/this.w+1)*NX*.5)
      const z=Math.max(0,Math.min(NZ,Math.round((this.h-p.getZ(i))*NZ*1e5)/1e5))
      const fila=Math.min(NZ-1,Math.floor(z))
      fraccion[i]=z-fila
      indices[i]=fila*(NX+1)+x
    }
    const reposo=p.clone()
    g.setAttribute('reposo',reposo)
    this.piezas.push({p,indices,fraccion,reposo})
    this.forma()
    return g
  }
  desvio(x,z){
    const u=Math.max(0,Math.min(NX,(x/this.w+1)*NX*.5))
    const v=Math.max(0,Math.min(NZ,(this.h-z)*NZ))
    const i=Math.min(NX-1,u|0),j=Math.min(NZ-1,v|0)
    const a=j*(NX+1)+i,b=a+NX+1
    const s=this.y[a]+(this.y[a+1]-this.y[a])*(u-i)
    const t=this.y[b]+(this.y[b+1]-this.y[b])*(u-i)
    return s+(t-s)*(v-j)
  }
  altura(x){
    return this.h-.022*(1-(x/this.w)**2)-.105*Math.abs(this.desvio(x,this.h))
  }
  golpe(x,z,a){
    this.activo=3.5
    const ix=(1+x/this.w)*NX*.5,iz=(this.h-z)*NZ
    for(let j=0;j<=NZ;j++)for(let i=1;i<NX;i++){
      const d2=((i-ix)*2*this.w/NX)**2+((j-iz)/NZ)**2
      this.vel[j*(NX+1)+i]+=a*28*Math.exp(-d2/.062)*(j ? .98 : .68)
    }
  }
  paso(s){
    if(s<=0||(!this.viento&&!this.activo))return
    this.activo=Math.max(0,this.activo-s)
    this.restante+=Math.min(.1,s)
    const {y,vel,viento}=this,dx2=(NX/(2*this.w))**2
    while(this.restante>=dt-1e-9){
      this.t+=dt
      this.restante-=dt
      for(let j=0;j<=NZ;j++){
        const k=j*(NX+1),banda=j===0
        const tension=(banda?136:j===NZ?62:36)*dx2
        const kz=banda?18:32
        const aire=(.15+.85*j/NZ)*viento
        for(let i=1;i<NX;i++){
          const n=k+i,q=y[n]
          const ax=(y[n-1]+y[n+1]-2*q)*tension
          const az=((j>0?y[n-NX-1]-q:0)+(j<NZ?y[n+NX+1]-q:0))*kz*NZ*NZ
          const brisa=aire*(.47+Math.sin(i*.156-this.t*2.7)+.38*Math.sin(i*.33+j*.4+this.t*3.4))
          vel[n]+=dt*(ax+az+brisa-vel[n]*5.4-q*((banda?94:27)+240*q*q))
        }
      }
      for(let i=0;i<N;i++)y[i]+=dt*vel[i]
    }
    if(!this.viento&&!this.activo)this.reiniciar()
    else this.forma()
  }
  forma(a=this.y,b=a,t=0){
    for(const {p,indices,fraccion,reposo} of this.piezas){
      for(let i=0;i<p.count;i++){
        const n=indices[i],m=n+NX+1
        const sup=a[n]+(b[n]-a[n])*t,inf=a[m]+(b[m]-a[m])*t
        const q=sup+(inf-sup)*fraccion[i]
        const x=reposo.getX(i)/this.w
        p.setY(i,reposo.getY(i)+q)
        p.setZ(i,reposo.getZ(i)-.022*(1-x*x)-.105*Math.abs(q))
      }
      p.needsUpdate=true
    }
  }
  reiniciar(){
    this.y.fill(0)
    this.vel.fill(0)
    this.restante=this.t=this.activo=0
    this.forma()
  }
}
