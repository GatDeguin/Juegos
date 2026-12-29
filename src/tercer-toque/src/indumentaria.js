const suave=(a,b,x)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Replegar sólo los bordes libres. La costura de UV puede tener dos
// índices en el mismo punto, de ahí que se compare la posición de reposo.
function ribete(g,id,centro){
  const {position:p,aM:m}=g.attributes,tri=g.index.array
  const libres=new Map(),nodos=new Map(),idPos=new Map()
  for(let i=0;i<p.count;i++)if(m.getX(i)===id){
    const clave=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
    if(!nodos.has(clave))nodos.set(clave,i)
    idPos.set(i,nodos.get(clave))
  }
  function borde(a,b){
    const u=idPos.get(a),v=idPos.get(b)
    if(u===v||u===undefined||v===undefined)return
    const clave=Math.min(u,v)*p.count+Math.max(u,v)
    if(libres.has(clave))libres.delete(clave)
    else libres.set(clave,[a,b])
  }
  for(let i=0;i<tri.length;i+=3)if(idPos.has(tri[i])){
    borde(tri[i],tri[i+1]);borde(tri[i+1],tri[i+2]);borde(tri[i+2],tri[i])
  }
  if(!libres.size)return
  const nuevos=new Map(),caras=[]
  function unir(a){
    if(nuevos.has(a))return nuevos.get(a)
    const n=p.count+nuevos.size*2
    nuevos.set(a,n)
    return n
  }
  for(const [a,b] of libres.values()){
    const u=unir(a),v=unir(b)
    caras.push(b,a,u,b,u,v,v,u,u+1,v,u+1,v+1)
  }
  for(const [key,at] of Object.entries(g.attributes)){
    const s=at.itemSize,arr=new at.array.constructor((p.count+nuevos.size*2)*s)
    arr.set(at.array)
    for(const [a,n] of nuevos)for(let i=n;i<=n+1;i++)arr.copyWithin(i*s,a*s,(a+1)*s)
    g.setAttribute(key,new at.constructor(arr,s,at.normalized))
  }
  const {position:pos,normal,aM:mat}=g.attributes
  for(const [a,n] of nuevos){
    const x=p.getX(a),y=p.getY(a),z=p.getZ(a)
    const [cx,cy,signo]=centro(x,y,z)
    const r=Math.max(.001,Math.hypot(x-cx,y-cy)),nx=(x-cx)/r,ny=(y-cy)/r
    pos.setXYZ(n,x-nx*.003,y-ny*.003,z+signo*.0014)
    pos.setXYZ(n+1,x-nx*r*.55,y-ny*r*.55,z-signo*.007)
    normal.setXYZ(n,-nx*.23,-ny*.23,signo*.973)
    normal.setXYZ(n+1,-nx*.48,-ny*.48,signo*.877)
    mat.setZ(n+1,.44)
  }
  const indices=new tri.constructor(tri.length+caras.length)
  indices.set(tri);indices.set(caras,tri.length)
  g.setIndex(new g.index.constructor(indices,1))
}

// Ajuste en pose de reposo, una vez por modelo. Mantener el labio de la
// media sobre el gemelo, la piel dentro del tejido y el pie bajo la lengüeta.
export function ajustarMedias(geo,sk){
  const {position:p,aM:m,aUv:uv}=geo.attributes
  for(const lado of 'LR'){
    const sg=lado==='L'?1:-1
    const [ax,ay,az]=sk.h[sk.ix['foot.'+lado]]
    const [kx,ky,kz]=sk.h[sk.ix['lowerleg01.'+lado]]
    let alto=0
    for(let i=0;i<p.count;i++)if(m.getX(i)===4&&p.getX(i)*sg>0)alto=Math.max(alto,p.getZ(i))
    if(!alto)continue
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i),id=m.getX(i)
      if(z>alto+.036||p.getX(i)*sg<=0||id!==0&&id!==4)continue
      const x=p.getX(i),y=p.getY(i)
      const t=Math.max(0,(z-az)/(kz-az)),cx=ax+(kx-ax)*t,cy=ay+(ky-ay)*t+.01
      const bajo=suave(.129,.066,z)
      if(id===0){
        const cubrir=suave(alto+.008,alto-.042,z)
        const ajuste=1-(.31+.36*bajo)*cubrir
        p.setXYZ(i,cx+(x-cx)*ajuste,cy+(y-cy)*ajuste,z-.025*bajo)
      }else{
        // El volumen que antes cubría el empeine se aloja dentro del calzado.
        const punta=suave(.048,.092,ay-y)
        const interior=Math.max(punta,bajo)
        const puño=suave(alto-.034,alto-.007,z)
        const ancho=1.064-.64*interior-.044*puño
        const largo=1.038-.55*interior-.021*puño
        const borde=suave(alto-.02,alto-.004,z)
        const h=z+(.032-z)*interior*.57
        p.setXYZ(i,cx+(x-cx)*ancho+sg*.006*interior,cy+(y-cy)*largo,h+(alto-.002-z)*borde*.7)
        uv.setXY(i,Math.min(1,Math.max(0,.5+(x-cx)*5)),z/alto)
      }
    }
  }
  ribete(geo,4,(x,y,z)=>{
    const lado=x>0?'L':'R',sg=x>0?1:-1
    const [ax,ay,az]=sk.h[sk.ix['foot.'+lado]]
    const [kx,ky,kz]=sk.h[sk.ix['lowerleg01.'+lado]]
    const t=(z-az)/(kz-az)
    return [ax+(kx-ax)*t+.009*sg,ay+(ky-ay)*t+.012,1]
  })
}

// Dejar holgura bajo las dos bandas elásticas y espesor sobre la rótula.
// Los ejes locales se deforman junto al muslo y la tibia al caer del salto.
export function ajustarRodilleras(geo,sk){
  const {position:p,aM:m,aUv:uv,skinIndex:h}=geo.attributes
  for(const lado of 'LR'){
    const sg=lado==='L'?1:-1
    const [kx,ky,kz]=sk.h[sk.ix['lowerleg01.'+lado]]
    let bajo=Infinity,alto=-Infinity
    for(let i=0;i<p.count;i++)if(m.getX(i)===3&&p.getX(i)*sg>0){
      bajo=Math.min(bajo,p.getZ(i))
      alto=Math.max(alto,p.getZ(i))
    }
    if(!(alto>bajo))continue
    for(let i=0;i<p.count;i++){
      const id=m.getX(i),z=p.getZ(i),x=p.getX(i),y=p.getY(i)
      if(x*sg<=0||z<bajo-.041||z>alto+.041||id!==0&&id!==3)continue
      const v=(z-bajo)/(alto-bajo)
      const centro=kx-sg*.16*(z-kz)
      const dx=x-centro,dy=y-ky-.24*Math.max(0,kz-z)
      if(id===0){
        if(!sk.B[h.getX(i)].includes('leg'))continue
        const cubrir=suave(bajo-.019,bajo+.03,z)*suave(alto+.019,alto-.03,z)
        p.setXYZ(i,x-dx*cubrir*.28,y-dy*cubrir*.28,z)
      }else{
        const r=Math.max(.003,Math.hypot(dx,dy))
        const delante=Math.max(0,-dy/r)
        const pad=delante*delante*(1-suave(.12,.36,Math.abs(v-.49)))
        const banda=suave(.16,.052,Math.min(v,1-v))
        const grosor=.0052+.012*pad-.0039*banda
        p.setXYZ(i,x+dx/r*grosor,y+dy/r*grosor,z)
        m.setY(i,delante)
        uv.setXY(i,Math.min(1,Math.max(0,.5+dx*5.31/sk.k)),v)
      }
    }
  }
  ribete(geo,3,(x,y,z)=>{
    const lado=x>0?'L':'R',sg=x>0?1:-1
    const [kx,ky,kz]=sk.h[sk.ix['lowerleg01.'+lado]]
    return [kx-sg*.16*(z-kz),ky+.24*Math.max(0,kz-z),z>kz?1:-1]
  })
}
