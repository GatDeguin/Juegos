import * as T from 'three'
import {retrato} from '../../gnm/retrato.js'

const {abs,exp,hypot,min,sin,cos}=Math
const fade=T.MathUtils.smoothstep

// Una sola sección del cuello para las siete contexturas de Blender.
// Conserva los índices y pesos originales de los hombros y la ropa.
function separarTorso(d,sk){
  const g=new T.BufferGeometry(),m=d.geo
  const v=m.attributes.position,I=m.index.array,caras=[]
  const cuello=sk.h[sk.ix.neck01][2]
  const soft=sk.h[sk.ix.neck01][1]>-.008
  const z0=cuello+(soft?.026:-.011)*sk.k
  const y0=sk.eye0[1]+.094*sk.k
  const circ=[]
  function arriba(i){
    return m.attributes.aM.getX(i)!==1&&v.getZ(i)>z0&&abs(v.getX(i))<.132
  }
  for(const [key,att] of Object.entries(m.attributes))g.setAttribute(key,att)
  for(let i=0;i<I.length;i+=3){
    if(arriba(I[i])&&arriba(I[i+1])&&arriba(I[i+2]))continue
    caras.push(I[i],I[i+1],I[i+2])
  }
  g.setIndex(caras)
  const borde=v.clone()
  g.setAttribute('position',borde)
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i)-y0,z=v.getZ(i),r=hypot(x,y)
    if(r>.134||r<.012||m.attributes.aM.getX(i)!==0)continue
    if(z>z0-.017&&z<z0+.109){
      const nr=Math.min(r,(soft?.049:.062)*sk.k)*(1-.44*fade(z,z0-.016,z0+.006))
      const w=fade(z,z0-.016,z0+.001)
      const s=1+(nr/r-1)*w
      borde.setXYZ(i,x*s,y0+y*s,Math.min(z,z0+.001))
    }
    if(r<.088&&abs(z-z0)<.016)circ.push([x/r,y/r,r,z-z0])
  }
  const hair=new T.BufferGeometry(),base=d.gp
  if(base){
    for(const [key,att] of Object.entries(base.attributes))hair.setAttribute(key,att)
    const idx=base.index.array,tail=[],take=i=>base.attributes.aL.getY(i)>.001||base.attributes.position.getY(i)>y0+.073
    for(let i=0;i<idx.length;i+=3){
      if(take(idx[i])||take(idx[i+1])||take(idx[i+2]))tail.push(idx[i],idx[i+1],idx[i+2])
    }
    hair.setIndex(tail)
    // Llevar las raíces de la coleta al nuevo cuero cabelludo. La punta
    // conserva los pesos de balanceo y las direcciones de la malla original.
    const w=base.attributes.position.clone()
    for(let i=0;i<w.count;i++){
      const u=base.attributes.aL.getY(i)
      const k=1-fade(u,0,.79)
      w.setY(i,w.getY(i)-(.076+.006*Math.cos(u*4))*k)
      w.setZ(i,w.getZ(i)-.048*k)
    }
    hair.setAttribute('position',w)
    hair.deleteAttribute('normal')
    hair.computeVertexNormals()
  }
  return {g,hair,circ,z0,y0}
}

const identidades={m1:0,m2:6,m3:1,m4:7,f1:4,f2:5,f3:8}
const rivales=[2,3,4,1,7,5]
const corte={m1:1,m2:5,m3:7,m4:2,f1:3,f2:6,f3:4}
export function vestirCara(c,opts){
  const {d,sk}=c
  const {g,hair,circ,z0,y0}=d.torso??=separarTorso(d,sk)
  const {modelo,visitante,numero}=opts
  const id=visitante?rivales[numero]:identidades[modelo],k=sk.k
  const soft=modelo.startsWith('f')
  const style=visitante?[2,7,4,0,5,6][numero]:corte[modelo]
  const perfil=retrato(T,{
    id,style,soft,origin:[0,0,0],scale:[k*(soft?.983:1.022),.996*k,k],
    tint:new T.Color(...opts.piel).multiplyScalar(1.045),eyeTone:(id*5+numero)%4,
    hairColor:new T.Color(...opts.pelo),skull:sk.ix.head,chest:sk.ix.neck01,
    neckWidth:soft?.932:1.03,neckLength:soft?15:32
  })
  const {geometry,mesh}=perfil
  const pos=geometry.attributes.position,weights=geometry.attributes.skinWeight
  const skin=geometry.userData.gnm.skinVertices
  const eye=sk.eye0
  for(let i=0;i<pos.count;i++){
    let x=pos.getX(i),y=eye[1]-pos.getZ(i),z=eye[2]+pos.getY(i)
    const l=(z0-z)/k
    if(i<skin&&l>-.023&&y>eye[1]+.024){
      const r=hypot(x,y-y0)||.0001,nx=x/r,ny=(y-y0)/r
      let div=0,sum=0
      for(const [a,b,rad,dz] of circ){
        const s=exp(-74*(1-nx*a-ny*b)-11200*dz*dz)
        div+=s;sum+=s*rad
      }
      const rr=div>1e-5?sum/div:.056*k
      const target=Math.max(.041*k,Math.min(rr,soft?.059:.069))+.003-.025*fade(l,.002,.026)
      const ratio=1+(target/Math.max(.021,r)-1)*fade(l,-.017,.001)
      x*=ratio;y=y0+(y-y0)*ratio
      const head=weights.getX(i)*(1-fade(l,-.016,.004))
      weights.setXY(i,head,1-head)
    }
    pos.setXYZ(i,x,y,z)
  }
  for(const m of geometry.morphAttributes.position)
    for(let i=0;i<skin;i++)m.setXYZ(i,m.getX(i),-m.getZ(i),m.getY(i))
  geometry.computeVertexNormals()
  perfil.materials[2].envMapIntensity=.44
  perfil.materials[2].color.setScalar(.76)
  mesh.bindMode='detached';mesh.bind(c.esq,new T.Matrix4());mesh.frustumCulled=false
  c.g.add(mesh)
  c.malla.geometry=g
  if(c.pelo){
    c.pelo.visible=soft&&hair.index?.count>0
    if(c.pelo.visible)c.pelo.geometry=hair
  }
  const fase=numero*1.943+(visitante?.67:.17)
  return {
    mesh,
    posar(t,accion){
      const a=t+fase
      const festeja=accion==='fes',esfuerzo=accion==='rem'||accion==='blo'||accion==='pla'
      const impulso=esfuerzo?.32+.6*fade(c.g.position.z,0,.54):.076
      const blink=exp(-(((a%(3.55+.34*sin(fase))-.34)/.051)**2))
      perfil.update({blink,smile:festeja?.92:accion==='pena'?0:.048,
        breath:(festeja?.57:.21)+.12*sin(2.32*a)+.14*c.u.uSudor.value,
        strain:impulso,focus:festeja?.13:accion==='pena'?.4:.62,
        x:.036*sin(1.79*a)+.08* Math.tanh(c.v[9]*.34),
        y:accion==='pena'?-.19:.093*Math.tanh((c.v[11]-1.7)*.68)})
    },
    liberar(){
      geometry.dispose()
      for(const m of perfil.materials){m.map?.dispose();m.dispose()}
    }
  }
}

// El cuello tejido se ajusta a la abertura de cada camiseta. Distintas
// alturas de nuca y pecho, con los mismos pesos de huesos que el borde.
export function ribete(c){
  const {sk,d}=c, {y0}=d.torso, z=sk.h[sk.ix.neck01][2], k=sk.k
  const {position:p,aM,skinIndex:J,skinWeight:W}=d.geo.attributes
  const borde=[]
  for(let i=0;i<p.count;i++){
    if(aM.getX(i)!==1||p.getZ(i)<z-.093)continue
    const x=p.getX(i),y=p.getY(i)-y0,r=hypot(x,y)
    if(r<=.134)borde.push([x/r,y/r,r,p.getZ(i),i])
  }
  const N=88, seccion=[[-.009,-.005],[-.009,.005],[-.004,.008],[.003,.006],[.012,.002],[.015,-.003],[.009,-.009]]
  const points=[],uv=[],bones=[],weights=[],index=[],paint=[]
  for(let i=0;i<=N;i++){
    const a=i/N*Math.PI*2,u=cos(a),v=sin(a)
    let r=0,h=0,n=0,best=0,bone=0
    for(const [x,y,R,H,j] of borde){
      const t=exp(-114*(1-x*u-y*v)-214*(R-.079))
      n+=t;r+=R*t;h+=H*t
      if(t>best){bone=j;best=t}
    }
    for(let j=0;j<seccion.length;j++){
      const [sx,sy]=seccion[j],len=r/n+sx*k
      points.push(len*u,y0+len*v,h/n+sy*k)
      uv.push(i/N,j/(seccion.length-1))
      paint.push(15,0,.91)
      for(let q=0;q<4;q++){
        bones.push(J.getComponent(bone,q))
        weights.push(W.getComponent(bone,q))
      }
      if(i>0&&j>0){
        const b=points.length/3-1,c=b-seccion.length
        index.push(c-1,b-1,b,c-1,b,c)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  g.setAttribute('aUv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('aM',new T.Float32BufferAttribute(paint,3))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
