import * as T from 'three'

// Un perfil continuo desde los nudillos hasta el cierre del guante.
// Los dedos se articulan aparte para que el índice acompañe a la manija.
const hand=[
  [-6,386,26,47,25],[7,386,24,57,36],[18,386,22,60,42],
  [33,389,21,59,44],[46,391,20,57,46],[62,394,22,54,45],
  [79,399,24,50,43],[89,403,26,51,44],[95,405,27,54,47],
  [102,407,29,56,48],[119,413,30,56,51],[129,418,30,52,47]
]
export function dorsal(a){
  const xyz=[],uv=[],index=[],n=56,N=54
  // Los dos remates se cierran dentro de los nudillos y de la manga.
  // La cámara del casco ve el extremo del puño al flexionar las muñecas.
  for(let row=-6;row<=N+8;row++){
    const t=Math.max(0,Math.min(1,row/N)),z=135*t-6
    let i=1
    while(i<hand.length-1&&hand[i][0]<z)i++
    const q=hand[i-1],b=hand[i],u=(z-q[0])/(b[0]-q[0])
    const [,x,y,w,h]=q.map((s,j)=>s+(b[j]-s)*u)
    const arc=Math.PI*.5*(row<0?row/6:row>N?(row-N)/8:0)
    const end=Math.sin(arc),bend=Math.max(0,end)
    for(let j=0;j<=n;j++){
      const v=j/n,ang=(v-.5)*2*Math.PI,s=Math.sin(ang),c=Math.cos(ang)
      const knuckle=Math.exp(-((t-.19)**2)*89)*Math.max(0,c)
      const fold=Math.exp(-((t-.62)**2)*42)*Math.sin(t*88+2*Math.cos(ang*3)+2*a*s)
      const welt=1.7*Math.exp(-((Math.abs(s)-.71)**2)*680)
      const r=(1+.023*fold+.032*knuckle*Math.cos(12*s))*Math.cos(arc)
      xyz.push((a*(x+bend*12)+s*w*r)*.001,(y+(r*h+welt*Math.cos(arc))*c)*.001,
        (z+end*(row<0?13:38))*.001)
      uv.push(v,1-t+.026*end)
      const k=(row+6)*(n+1)+j
      if(row<N+8&&j<n)index.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

export function fabric(paint){
  const tex=paint(1024,512,(c,w,h)=>{
    c.fillStyle='#16191f';c.fillRect(0,0,w,h)
    c.fillStyle='#303238';c.fillRect(384,0,256,h)
    for(let y=0;y<h;y+=6)for(let x=(y%12?3:0);x<w;x+=6){
      c.fillStyle='#090b0eb0';c.fillRect(x,y,3.6,3.8)
      c.fillStyle='#adb7be40';c.fillRect(x,y+4,4,1)
    }
    for(const d of [-1,1]){
      c.save()
      c.translate(512,0);c.scale(d,1)
      c.beginPath();c.moveTo(109,-6);c.bezierCurveTo(94,137,154,154,113,329);c.lineTo(144,384)
      c.lineWidth=32;c.strokeStyle='#171921';c.stroke()
      c.lineWidth=2;c.setLineDash([7,5]);c.strokeStyle='#afa38d';c.stroke()
      c.setLineDash([]);c.translate(21,0);c.lineWidth=3;c.strokeStyle='#66666a';c.stroke()
      c.restore()
    }
    for(let i=0;i<4;i++){
      const x=512+(i-1.5)*60
      c.fillStyle='#191d23';c.beginPath();c.roundRect(x-25,42,50,112,16);c.fill()
      for(let j=0;j<5;j++){
        c.fillStyle='#4a4e56';c.fillRect(x-17,58+j*16,34,6)
        c.fillStyle='#10161d';c.fillRect(x-17,64+j*16,34,4)
      }
    }
    for(let i=0;i<2;i++){
      c.lineWidth=i?12:23;c.lineJoin='bevel';c.strokeStyle=i?'#eb4524':'#dad6c8'
      c.beginPath();c.moveTo(437,251+i*40);c.lineTo(512,189+i*40);c.lineTo(587,251+i*40);c.stroke()
    }
    for(let j=0;j<3;j++){
      c.fillStyle='#161922';c.fillRect(0,348+7*j,w,4)
      c.fillStyle='#55565a';c.fillRect(0,348+7*j,w,1)
    }
    c.fillStyle='#14181c';c.fillRect(0,386,w,80)
    c.fillStyle='#ee4821';c.fillRect(0,390,w,6)
    c.fillStyle='#dbd6c2';c.textAlign='center';c.font='italic 900 45px Race,Impact'
    c.fillText('D  /  17',512,448,126)
    for(let i=0;i<430;i++){
      const x=512+146*Math.sin(37.1*i),y=78+64*Math.cos(12.27*i)
      c.fillStyle=i%3?'#72513e80':'#c3ae8766'
      c.fillRect(x,y,1+i%6,1+i%3)
    }
  })
  tex.anisotropy=8
  return new T.MeshStandardMaterial({map:tex,roughness:.78,bumpMap:tex,bumpScale:.00046,envMapIntensity:.48})
}
