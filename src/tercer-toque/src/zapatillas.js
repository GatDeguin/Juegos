import * as T from 'three'

// La pieza 14 de los ocho modelos es la lengüeta. Seguir sus filas para
// pasar los cordones entre ojales reales del ancho de cada empeine.
// Empaquetarlos en la misma malla evita otro envío por jugador y por pie.
export function atarZapatillas(g,sk){
  const {position:p,aM:m,aUv:uv}=g.attributes
  const extra=[],caras=[]
  for(const s of 'LR'){
    const sg=s==='L'?1:-1,bone=sk.ix['foot.'+s]
    const filas=[],ids=[]
    for(let i=0;i<p.count;i++)if(p.getX(i)*sg>0&&m.getX(i)===14)ids.push(i)
    if(ids.length!==66)continue
    ids.sort((a,b)=>p.getY(b)-p.getY(a))
    for(let r=0;r<=10;r++){
      const puntos=ids.slice(r*6,r*6+6).sort((a,b)=>p.getX(a)-p.getX(b))
      const pt=n=>new T.Vector3().fromBufferAttribute(p,puntos[n])
      const c=pt(2).lerp(pt(3),.5)
      filas.push({c,r:(pt(5).x-pt(0).x)*.5})
    }
    const a=filas[0].c,b=filas[10].c,largo=a.y-b.y
    for(let i=0;i<p.count;i++)if(p.getX(i)*sg>0){
      const id=m.getX(i)
      if(id!==5&&id!==6&&id!==7&&id!==14)continue
      const y=(a.y-p.getY(i))/largo
      const x=(p.getX(i)-T.MathUtils.lerp(a.x,b.x,y))*sg
      uv.setXY(i,T.MathUtils.clamp(.5+x*5,0,1),T.MathUtils.clamp(.37+.31*y,0,1))
      // La oclusión original se horneó con la media atravesando el cuero.
      // Mantener el abrigo local del tobillo y del encuentro con la suela.
      const ankle=Math.exp(-((x/.039)**2+((y+.345)/.42)**2))
      const rim=Math.exp(-((p.getZ(i)/.012)**2))
      m.setZ(i,.895+.105*m.getZ(i)-.37*ankle*Math.max(0,p.getZ(i)/.10)-.15*rim)
      if(id===14)p.setZ(i,p.getZ(i)+.0023)
    }
    const eje=new T.Vector3(0,.295,.956).normalize()
    function cordon(curva,n=6,r=.00235){
      const path=new T.CatmullRomCurve3(curva)
      const normal=new T.Vector3(),offset=new T.Vector3()
      let lado=new T.Vector3().crossVectors(path.getTangent(0),eje).normalize()
      for(let i=0;i<=n;i++){
        const v=path.getPoint(i/n),t=path.getTangent(i/n)
        lado.addScaledVector(t,-lado.dot(t)).normalize()
        normal.crossVectors(t,lado).normalize()
        const fila=p.count+extra.length
        for(let j=0;j<6;j++){
          const ang=j*Math.PI/3
          offset.copy(lado).multiplyScalar(Math.cos(ang)).addScaledVector(normal,.74*Math.sin(ang))
          extra.push({pos:v.clone().addScaledVector(offset,r),n:offset.clone().normalize(),bone})
          if(i<n){
            const q=fila+j,w=fila+(j+1)%6
            caras.push(q,w,q+6,w,w+6,q+6)
          }
        }
      }
    }
    const ojal=(i,h)=>{
      const row=filas[i]
      return row.c.clone().add(new T.Vector3(h*(row.r+.003),0,-.007))
    }
    // Los cruces se alternan en altura. Hundir las puntas en los ojales.
    for(let i=0;i<10;i+=2)for(const h of [-1,1]){
      const x=ojal(i,h),y=ojal(i+2,-h)
      const z=filas[i+1].c.clone()
      z.z+=h===sg?.0098:.0056
      const u=x.clone().lerp(z,.32),v=y.clone().lerp(z,.32)
      u.z+=.0043;v.z+=.0043
      cordon([x,u,z,v,y])
    }
    const centro=filas[1].c.clone()
    centro.z+=.015
    for(const h of [-1,1]){
      const pt=(x,y,z)=>centro.clone().add(new T.Vector3(h*x,y,z))
      cordon([ojal(0,h),pt(.012,.004,-.004),centro,pt(.021,.005,.002),
        pt(.031,-.004,-.003),pt(.022,-.011,-.004),pt(.001,0,-.002)],10,.0021)
      cordon([centro,pt(.012,-.014,-.005),pt(.017,-.028,-.013),pt(.027,-.035,-.023)],6,.002)
    }
  }
  if(!extra.length)return
  for(const [key,attr] of Object.entries(g.attributes)){
    const array=new attr.array.constructor((attr.count+extra.length)*attr.itemSize)
    array.set(attr.array)
    g.setAttribute(key,new T.BufferAttribute(array,attr.itemSize,attr.normalized))
  }
  const attr=g.attributes
  extra.forEach(({pos,n,bone},j)=>{
    const i=p.count+j
    attr.position.setXYZ(i,pos.x,pos.y,pos.z)
    attr.normal.setXYZ(i,n.x,n.y,n.z)
    attr.aM.setXYZ(i,14,1,.97)
    attr.skinIndex.setX(i,bone)
    attr.skinWeight.setX(i,1)
  })
  const indices=new Uint16Array(g.index.count+caras.length)
  indices.set(g.index.array);indices.set(caras,g.index.count)
  g.setIndex(new T.BufferAttribute(indices,1))
}
