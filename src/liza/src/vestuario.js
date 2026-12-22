/* Piezas adheridas a las prendas. Todas las coordenadas están en metros de la malla en reposo.
   La búsqueda de superficie se hace al equipar la prenda. La GPU anima la pieza con el esqueleto. */
function tachuela(r,m,x,y,z,sx=1,sy=1,sz=1){
  const o=mesh(new THREE.SphereGeometry(r,9,6),m,x,y,z)
  o.scale.set(sx,sy,sz)
  return o
}

function coserFrente(C,prenda){
  const base=C.parts[prenda]?.geometry
  if(!base)return
  const {position:p,skinIndex:si,skinWeight:sw}=base.attributes, idx=base.index.array
  const lino=prenda==='camisa', cuello=C.d.j.nec[1], inicio=cuello-.064
  const fin=lino?inicio-.133:C.d.j.pel[1]+.085
  const filas=new Map()
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    if(Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<.045)continue
    const ax=p.getX(a),ay=p.getY(a),bx=p.getX(b),by=p.getY(b),cx=p.getX(c),cy=p.getY(c)
    if(Math.min(ax,bx,cx)>.073||Math.max(ax,bx,cx)<-.073)continue
    const y0=Math.floor(Math.min(ay,by,cy)*100), y1=Math.floor(Math.max(ay,by,cy)*100)
    if(y0>inicio*100+2||y1<fin*100-2)continue
    const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
    if(Math.abs(den)<1e-10)continue
    for(let j=y0;j<=y1;j++){
      if(!filas.has(j))filas.set(j,[])
      filas.get(j).push({a,b,c,ax,ay,bx,by,cx,cy,den})
    }
  }
  function superficie(x,y){
    let z=-1, pesos
    for(const {a,b,c,ax,ay,bx,by,cx,cy,den} of filas.get(Math.floor(100*y))||[]){
      const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/den
      const v=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/den
      if(u<-.0001||v<-.0001||u+v>1.0001)continue
      const h=u*p.getZ(a)+v*p.getZ(b)+(1-u-v)*p.getZ(c)
      if(h<=z)continue
      z=h;pesos=new Map()
      for(const [id,w] of [[a,u],[b,v],[c,1-u-v]])for(let j=0;j<4;j++){
        const bone=si.getComponent(id,j)
        pesos.set(bone,(pesos.get(bone)||0)+sw.getComponent(id,j)*w)
      }
    }
    if(!pesos)return
    const top=Array.from(pesos).sort((a,b)=>b[1]-a[1]).slice(0,4)
    while(top.length<4)top.push([0,0])
    const suma=top.reduce((s,e)=>s+e[1],0)
    return {z,bones:top.map(v=>v[0]),weights:top.map(v=>v[1]/suma)}
  }
  const lotes=new Map()
  // Parámetros en el plano frontal. Se descartan los tramos que salgan de la prenda.
  function tira(material,n,m,fn){
    if(!lotes.has(material))lotes.set(material,{pos:[],uv:[],indices:[],huesos:[],w:[]})
    const {pos,uv,indices,huesos,w}=lotes.get(material)
    const tabla=[]
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,h]=fn(i/n,j/m),s=superficie(x,y),k=tabla.length
      if(!s){tabla.push(-1);continue}
      const id=pos.length/3;tabla.push(id)
      pos.push(x,y,s.z+h);uv.push(x*2.8,y*2.8);huesos.push(...s.bones);w.push(...s.weights)
      if(i&&j){
        const a=tabla[k-n-2],b=tabla[k-n-1],c=tabla[k-1]
        if(Math.min(a,b,c)>=0)indices.push(a,c,b,c,id,b)
      }
    }
  }
  const cuero=pbr({tipo:'cuero',t:'cuero',esc:2.1,tono:lino?0x795635:0x603a24,doble:true})
  const hilo=pbr({tipo:'tela',tono:lino?0xb69a6f:0xd8a967,doble:true})
  const cobre=pbr({tipo:'acero',tono:0xbe8847,metal:.9,doble:true,oxido:.34})
  const len=inicio-fin
  for(const s of [-1,1]){
    tira(cuero,6,Math.ceil(len/.007),(u,v)=>[s*(lino?.012:.015)+(u-.5)*(lino?.016:.023),inicio-len*v,.0018+.0026*Math.sin(Math.PI*u)])
    // Pespuntes de hilo de lino por fuera de los ojales.
    for(let k=0;k<Math.floor(len/.009);k++){
      tira(hilo,1,1,(u,v)=>[s*(lino?.017:.023)+(u-.5)*.00145,inicio-.003-.009*k-.005*v,.0043])
    }
  }
  const filasLazo=lino?4:8
  for(let j=0;j<filasLazo;j++){
    const y=inicio-.012-j*(len-.024)/(filasLazo-1)
    for(const s of [-1,1]){
      const x=s*(lino?.011:.014)
      tira(cobre,12,3,(u,v)=>{
        const a=2*Math.PI*(1-u),r=.0061-.0038*v
        return [x+r*Math.cos(a),y+r*Math.sin(a),.004+.0025*Math.sin(v*Math.PI)]
      })
      if(j+1===filasLazo)continue
      const alto=(len-.024)/(filasLazo-1)
      tira(hilo,4,10,(u,v)=>[x*(1-2*v)+(u-.5)*.004,y-v*alto,.005+.0019*Math.sin(Math.PI*u)+(s>0?.002:0)*Math.sin(Math.PI*v)])
    }
  }
  let numero=0
  for(const [mat,{pos,uv,indices,huesos,w}] of lotes){
    if(!indices.length){mat.dispose();continue}
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(huesos,4))
    geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(w,4))
    geo.setIndex(indices);geo.computeVertexNormals()
    C.add('atadura'+numero++,mat,{geo,sombra:false})
  }
}
