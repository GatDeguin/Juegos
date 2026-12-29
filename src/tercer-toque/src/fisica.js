// Z arriba. Impulsos por unidad de masa. La pelota es una cáscara hueca.
export const R=.105, G=9.81
const Iinv=1.5/R
const quieta=[0,0,0]
// Integrar la orientación en el reloj físico. En un cuadro lento puede
// haber dos giros distintos separados por un choque.
export function girar(B,h){
  const [x,y,z]=B.w,m=Math.hypot(x,y,z)
  if(m<.001)return
  const u=.5*m*h,s=Math.sin(u)/m,c=Math.cos(u),q=B.q
  const [a,b,d,e]=q
  q[0]=c*a+s*(x*e+y*d-z*b)
  q[1]=c*b+s*(y*e+z*a-x*d)
  q[2]=c*d+s*(z*e+x*b-y*a)
  q[3]=c*e-s*(x*a+y*b+z*d)
}
export function normal(x,y,z){
  const d=Math.hypot(x,y,z)
  return d>1e-8?[x/d,y/d,z/d]:[0,0,1]
}
export function impacto(B,n,restitucion,mu,superficie=quieta){
  const {v,w}=B,[a,b,c]=n
  const x=v[0]-superficie[0],y=v[1]-superficie[1],z=v[2]-superficie[2]
  const u=-(x*a+y*b+z*c)
  if(u<=0)return 0
  const j=(1+restitucion)*u
  // Deslizamiento relativo en el parche de contacto. Limitar por Coulomb
  // y por el impulso que agota el patinaje, sin invertirlo.
  const tx=x+u*a+R*(b*w[2]-c*w[1])
  const ty=y+u*b+R*(c*w[0]-a*w[2])
  const tz=z+u*c+R*(a*w[1]-b*w[0])
  const k=Math.min(.4,mu*j/Math.max(1e-9,Math.hypot(tx,ty,tz)))
  v[0]+=j*a-k*tx;v[1]+=j*b-k*ty;v[2]+=j*c-k*tz
  w[0]+=Iinv*k*(b*tz-c*ty)
  w[1]+=Iinv*k*(c*tx-a*tz)
  w[2]+=Iinv*k*(a*ty-b*tx)
  B.flota=0
  return u
}
export function comprimir(B,n,carga){
  B.apln=n
  B.apl=Math.min(1,carga)
}
export function apoyar(B,S,n,h) {
  const {v,w}=B
  const vn=-(v[0]*n[0]+v[1]*n[1]+v[2]*n[2])
  const rodando=vn*S.rebote<.38
  const f=impacto(B,n,rodando?0:S.rebote,S.arena?.76:.34)
  if(!f)return 0
  if(f>.4)comprimir(B,n,f/(S.arena?25:17))
  // Resistencia por hundimiento y rodadura en la superficie. Frenar
  // rotación y traslación juntas para conservar la condición de rodadura.
  const k=(S.arena?Math.exp(-Math.min(1.04,f*.126)):1)*(rodando?Math.exp(-h*(S.arena?5.2:.69)):1)
  for(let i=0;i<3;i++){v[i]*=k;w[i]*=k}
  if(rodando&&Math.hypot(...v)<(S.arena?.085:.045)&&Math.hypot(w[0],w[1])*R<.08){
    v.fill(0);w.fill(0)
  }
  return f
}

// Barrido en el plano transversal de la red. La banda superior es redondeada,
// el paño se mueve según la onda que dejó el golpe anterior.
export function tocarRed(B,tela,anterior,h){
  const {p,v}=B
  if(Math.abs(p[0])>tela.w||Math.abs(p[1])>.7||p[2]<tela.h-1-R-.06||p[2]>tela.h+R+.15)return
  const x=p[0],y=tela.desvio(x,p[2]),z=tela.altura(x)
  const radio=R+.004
  const dy=p[1]-anterior[1],dz=p[2]-anterior[2]
  const lado=anterior[1]<y?-1:1
  const tPlano=Math.abs(dy)>1e-10?(y+lado*radio-anterior[1])/dy:2
  let t=1,ny=lado,nz=0
  if(tPlano>=0&&tPlano<=1&&anterior[2]+tPlano*dz<=z&&dy*lado<0){
    t=tPlano
  }else{
    const oy=anterior[1]-y,oz=anterior[2]-z
    const a=dy*dy+dz*dz,b=dy*oy+dz*oz,c=oy*oy+oz*oz-radio*radio
    const d=b*b-a*c
    if(a>1e-12&&d>=0&&c>=0&&b<0){
      t=(-b-Math.sqrt(d))/a
      if(t<0||t>1)return
    }else if((p[1]-y)**2+Math.max(0,p[2]-z)**2>radio*radio)return
    const cy=oy+t*dy,cz=Math.max(0,oz+t*dz),m=Math.hypot(cy,cz)
    if(m>1e-8){ny=cy/m;nz=cz/m}
  }
  const altura=anterior[2]+t*dz
  if(altura<z-1-R)return
  const borde=altura>z-.07
  const n=normal(0,ny,nz)
  const f=impacto(B,n,borde?.29:.102,borde?.23:.48)
  if(!f)return
  const resto=(1-t)*h
  p[0]=anterior[0]+t*(p[0]-anterior[0])+v[0]*resto
  p[1]=y+ny*radio+v[1]*resto
  p[2]=(nz>0?z+nz*radio:altura)+v[2]*resto
  comprimir(B,n,f/(borde?21:30))
  const impulso=-ny*Math.min(.42,f*(borde?.019:.029))
  tela.golpe(x,Math.min(z,altura),impulso)
  return {p:[x,y,Math.min(z,altura)],v:f,impulso,borde}
}
