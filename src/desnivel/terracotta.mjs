// Un paño periódico de 16 x 12 tejas. Las uniones, el relieve y el desgaste
// provienen de la misma pieza. No consume la secuencia aleatoria de la ciudad.
export function kiln(w=512){
  const count=w*w,albedo=new Uint8ClampedArray(count*4),normals=new Uint8ClampedArray(count*4)
  const height=new Float32Array(count)
  let seed=53127
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const tiles=Array.from({length:192},()=>[rand(),rand(),rand(),rand()])
  const ramp=x=>Math.min(1,Math.max(0,x))
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const i=y*w+x,k=i*4
    const v=(y+.5)*12/w,row=Math.floor(v)
    const u=(x+.5)*16/w+.5*(row%2),col=Math.floor(u)
    const [a,b,c,d]=tiles[16*row+col%16]
    const t=u-col-.5,s=v-row
    const barrel=Math.cos(6.283185*t)
    const lip=.055*t*t*4+.031*c+.014*Math.sin(6*t+d)
    const overlap=s<lip
    const edge=overlap?1+s-lip:s-lip
    const ridge=ramp((.5-Math.abs(t))*28)
    const seam=ramp(edge*28)*ramp((1-edge)*11)
    const pore=rand()-.5
    const patina=Math.cos(42*u+Math.sin(v*11))*.021+.032*Math.sin(19*v+Math.cos(u*7))
    // Metros perpendiculares a la falda. Los canales desaguan hacia v=0.
    height[i]=.021*barrel+.029*(1-edge)+.003*a+.0008*pore-.006*(1-ridge)-.004*(1-seam)
    const soot=.68+.32*seam
    const clay=(.85+.24*a+.055*barrel+patina+.103*pore)*(.73+.27*ridge)*soot
    albedo[k]=clay*(161+34*c)
    albedo[k+1]=clay*(70+32*b+11*d)
    albedo[k+2]=clay*(46+21*b+14*d)
    albedo[k+3]=255
  }
  const at=(x,y)=>height[((y+w)%w)*w+(x+w)%w]
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
    const k=(y*w+x)*4
    const a=(at(x-1,y)-at(x+1,y))*w/8,b=(at(x,y-1)-at(x,y+1))*w/8
    const len=127/Math.hypot(a,b,1)
    normals[k]=128+a*len;normals[k+1]=128+b*len;normals[k+2]=128+len;normals[k+3]=255
  }
  return {w,albedo:new Uint8Array(albedo.buffer),normals:new Uint8Array(normals.buffer)}
}

// La textura original conserva los marcos tallados, los postigos se hunden
// en el muro. El recorte se calcula en el espacio del atlas, no en metros.
export function facade(g,x,y,z,dx,dz,h,nx,nz,tint,uv){
  const [u,v,U,V]=uv,lo=Math.floor(2*u)*.5,base=Math.floor(2*v)*.5
  const pt=(a,b,depth=0)=>{
    const p=(a-u)/(U-u)
    return [x+p*dx+nx*depth,y+h*(b-v)/(V-v),z+p*dz+nz*depth]
  }
  function wall(a,b,c,d,depth=0,ink=tint){
    if(c>a&&d>b)g.quad('wall',pt(a,b,depth),pt(c,b,depth),pt(c,d,depth),pt(a,d,depth),ink,[a,b,c,d])
  }
  const sill=(p,w,H,D,color)=>g.box(...p,dx?w:D,H,dz?w:D,color)
  let cursor=v
  // Coordenadas medidas en cada cuarto del atlas. La puerta queda intacta.
  for(const [bottom,top] of [[.12,.292],[.446,.602],[.752,.899]]){
    const b=base+bottom*.5,d=base+top*.5
    wall(u,cursor,U,b)
    let start=u
    for(const center of [.218,.504,.79]){
      if(center===.504&&bottom===.12)continue
      const a=lo+(center-.055)*.5,c=lo+(center+.055)*.5
      wall(start,b,a,d)
      const recess=-.155
      wall(a,b,c,d,recess,0xf1f5ff)
      const edges=[[a,b],[c,b],[c,d],[a,d]]
      for(let i=0;i<4;i++){
        const p=edges[i],q=edges[(i+1)%4]
        g.quad('plain',pt(...p),pt(...q),pt(...q,recess),pt(...p,recess),i===2?0x886b56:0xccaf90)
      }
      const w=Math.hypot(dx,dz)*(c-a)/(U-u)
      const mid=(a+c)/2
      const p=pt(mid,b)
      sill(p,w+.26,.085,.36,0xb7a084)
      sill(pt(mid,d,.024),w+.19,.064,.18,0xb69c80)
      const half=pt(mid,(d+b)/2,-.13)
      sill(half,.049,h*(d-b)/(V-v),.064,0xe3d7bf)
      start=c
    }
    wall(start,b,U,d)
    cursor=d
  }
  wall(u,cursor,U,V)
}

// Cubrejuntas de cinc y cuello escalonado bajo el remate de la chimenea.
export function flashing(g,x,top,z,side,w){
  const rib=(a,b,dx,dz,c)=>g.box(x,(a+b)*.5,z,dx,b-a,dz,c)
  const y=top+3-9/w
  rib(top+3.64,top+3.735,.95,.86,0x673f31)
  rib(top+3.77,top+3.9,.99,.9,0xc8906d)
  const pos=(i,j,offset)=>[x+i*.575,y-i*side*3.45/w+offset,z+j*.527]
  const path=[[-1,-1],[-1,1],[1,1],[1,-1]]
  for(let i=0;i<4;i++){
    const a=path[i],b=path[(i+1)%4]
    g.quad('plain',pos(...a,-.02),pos(...b,-.02),pos(...b,.16),pos(...a,.16),0x554944)
    g.quad('plain',pos(...a,.16),pos(...b,.16),pos(0,0,.24),pos(0,0,.24),0x998274)
  }
}
