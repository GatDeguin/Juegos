// El tiempo del partido es la referencia tanto a 30 como a 144 Hz.
// La cámara elige una sola banda antes de reproducir. Puntúa la separación
// proyectada respecto del compañero más cercano y la visibilidad del balón.
const {min,max,abs,hypot}=Math
const mix=(a,b,k)=>a+(b-a)*k
function evaluar(f,cam){
  const j=f.c[0],p=f.b
  const x=j[0]-cam[0],y=j[1]-cam[1],z=j[2]+1.24-cam[2]
  const d=hypot(x,y)
  const [u,v]=[x/d,y/d]
  let cost=0
  for(let i=1;i<f.c.length;i++){
    const a=f.c[i]
    const ax=a[0]-cam[0],ay=a[1]-cam[1]
    const along=u*ax+v*ay,cross=abs(v*ax-u*ay)
    if(along<.1)continue
    const margin=cross*d/along
    if(margin<1){
      const altura=cam[2]+z*along/d
      const cerca=altura>a[2]+2||altura<a[2]?.16:1
      cost+=cerca*(1-margin)**2*(along<d?9:3.5)
    }
    // En el salto, la línea al pecho puede pasar por encima del armador
    // mientras su cabeza tapa ambos pies. Proyectar también la bajada de
    // las piernas a la profundidad del compañero, en la misma escala.
    if(j[2]>.06&&along<d&&a[1]<0){
      const pie=cam[2]+(j[2]+.12-cam[2])*along/d
      const cabeza=a[2]+1.87
      const lado=max(0,1-cross/.82)
      cost+=12*lado*lado*min(1,max(0,(cabeza+.20-pie)/.42))
    }
    const px=p[0]-cam[0],py=p[1]-cam[1],l=Math.max(.01,hypot(px,py))
    const t=(ax*px+ay*py)/(l*l),h=cam[2]+t*(p[2]-cam[2])
    if(t>0&&t<1&&abs(h-a[2]-1)<1.14&&abs(ax*py-ay*px)<.51*l)cost+=3
  }
  return cost+.46*max(0,4.9-d)
}
export function proyectar(g,fin,guardar){
  const last=g.length-1
  let toque=-1
  for(let i=last;i>=0;i--){
    if(g[i].toque?.yo&&['remate','bloqueo','saque','suave'].includes(g[i].toque.kind)){toque=i;break}
  }
  if(toque<0)for(let i=last;i>=0;i--){if(g[i].toque){toque=i;break}}
  if(toque<0)toque=Math.floor(last*.65)
  const a=g[toque].c[0]
  const inicio=max(g[0].t,g[last].t-4.6,g[toque].t-1.64)
  const i=max(0,g.findIndex(f=>f.t>=inicio))
  let opt=Infinity,desde
  for(const x of [-6.17,6.17])for(const later of [-1.54,-3.93,1.58,-5.95,-7.7])for(const h of [2.05,2.57,3.54]){
    const pos=[x,max(-10,min(-1.36,a[1]+later)),h]
    let cost=.18*abs(h-2.45)+.11*max(0,abs(x-a[0])-6.8)
    // Siempre medir el fotograma del toque, también si cierra el clip.
    cost+=8*evaluar(g[toque],pos)
    for(let k=i;k<g.length;k+=5){
      const near=1+5*max(0,1-abs(g[k].t-g[toque].t)*3)
      cost+=near*evaluar(g[k],pos)
    }
    // Evitar planos tan frontales que el poste o la cinta corten la toma.
    if(abs(x-a[0])<3.35)cost+=6
    if(cost<opt){desde=pos;opt=cost}
  }
  return {g,i,fin,guardar,desde,t:g[i].t,impacto:g[toque].t,objetivo:null}
}
export function avanzar(r,dt){
  if(r.i>=r.g.length-1)return false
  const lento=1-min(1,abs(r.t-r.impacto)/.39)
  r.t+=dt*mix(.97,.255,lento*lento*(3-2*lento))
  while(r.i<r.g.length-1&&r.g[r.i+1].t<=r.t)r.i++
  return r.i<r.g.length-1
}
export function encuadre(r,c,dt){
  const clip=r.g[r.i],pelota=clip.b,j=clip.c[0],p=r.desde
  const h=1.46+j[2]*.81
  const objetivo=[mix(j[0],pelota[0],.42),mix(j[1],pelota[1],.42),mix(h,pelota[2],.49)]
  const f=r.objetivo??=objetivo.slice()
  for(let i=0;i<3;i++)f[i]=mix(f[i],objetivo[i],1-Math.exp(-dt*11))
  const distancia=hypot(p[0]-f[0],p[1]-f[1],p[2]-f[2])
  const ancho=1.55+hypot(pelota[0]-j[0],pelota[1]-j[1])*.59
  const alto=max(2.05,abs(h-pelota[2])*.56+1.25)
  const apertura=max(28,min(69,Math.atan2(max(ancho/c.aspect,alto),distancia)*360/Math.PI))
  r.fov=mix(r.fov??apertura,apertura,1-Math.exp(-dt*9))
  c.up.set(0,0,1);c.position.set(...p);c.lookAt(...f)
  c.fov=r.fov;c.updateProjectionMatrix()
}
