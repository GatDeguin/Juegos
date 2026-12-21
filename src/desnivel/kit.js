import * as T from 'three'

// Perfiles sucesivos de una prenda, con UV continuas alrededor del cuerpo.
// La parte central del mapa corresponde a la espalda del corredor.
function panels(profile,steps,folds,limb=false){
  const xyz=[],uv=[],indices=[]
  const n=44,top=profile.at(-1)[0],start=profile[0][0]
  for(let j=0;j<=steps;j++){
    const t=j/steps,y=start+t*(top-start)
    let i=1
    while(i<profile.length-1&&profile[i][0]<y)i++
    const a=profile[i-1],b=profile[i],k=(y-a[0])/(b[0]-a[0])
    const w=a[1]+(b[1]-a[1])*k,d=a[2]+(b[2]-a[2])*k
    for(let u=0;u<=n;u++){
      const q=u/n,h=(q-.5)*2*Math.PI
      const ripples=folds*(.36*Math.sin(39*t+3*Math.sin(2*h+t*4))+
        .45*Math.sin(65*t+1.5*Math.cos(4*h)+6*h)+.19*Math.cos(96*t-3*Math.cos(h*5)))
      const r=1+ripples*(.26+Math.max(0,1-t*2)+.47*Math.sin(h)**2)
      xyz.push(Math.sin(h)*w*r,limb?y-.5:y,Math.cos(h)*d*r)
      uv.push(q,t)
      const p=j*(n+1)+u
      if(u<n&&j<steps)indices.push(p,p+1,p+n+1,p+1,p+n+2,p+n+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}

export function outfit(paint){
  const oxford=paint(1024,512,(c,w,h)=>{
    const band=c.createLinearGradient(0,0,0,h)
    for(const [at,col] of [[0,'#a51508'],[.13,'#ff4d14'],[.49,'#f2380c'],[.85,'#be2006'],[1,'#751909']])band.addColorStop(at,col)
    c.fillStyle=band;c.fillRect(0,0,w,h)
    for(const a of [-1,1]){
      c.save();c.translate(512,0);c.scale(a,1)
      c.beginPath();c.moveTo(196,0);c.bezierCurveTo(140,122,218,296,128,512)
      c.lineTo(276,512);c.lineTo(276,0);c.closePath()
      c.fillStyle='#641810';c.fill();c.strokeStyle='#ff7137';c.lineWidth=4;c.stroke()
      c.setLineDash([3,4]);c.translate(-5,0);c.lineWidth=1.6;c.strokeStyle='#751704';c.stroke()
      for(let i=0;i<3;i++){
        c.fillStyle=i===1?'#f2b994':'#471410'
        c.fillRect(68,53+i*9,260,6)
      }
      c.restore()
    }
    c.fillStyle='#201614';c.fillRect(0,486,w,21)
    c.fillStyle='#fff0d4';c.textAlign='center';c.font='900 36px Race,Impact';c.fillText('D E S N I V E L',512,112,239)
    c.font='italic 900 258px Race,Impact';c.fillStyle='#190f0d';c.fillText('17',508,327,245)
    c.fillStyle='#ffb179';c.fillRect(456,356,112,4)
    c.font='700 23px Race,Impact';c.fillText('P R A H A',512,390)
    for(let j=0;j<512;j+=3){
      c.fillStyle='#170c0821';c.fillRect(0,j,w,1)
      for(let i=0;i<w;i+=6)c.fillRect(i+j%6,j,2,2)
    }
    for(let i=0;i<3800;i++){
      const x=(i*571.4)%w,y=h-135*Math.sin(i*2.54)**8
      c.fillStyle=i%4?'#46241655':'#ffe4b85a';c.fillRect(x,y,1+i%3,1+i%4)
    }
  })
  const bib=new T.MeshStandardMaterial({map:oxford,roughness:.88,side:T.DoubleSide})
  const jersey=panels([[-.03,.148,.122],[-.014,.193,.149],[.012,.211,.166],[.036,.21,.168],[.13,.185,.144],[.32,.22,.154],[.438,.259,.163],[.48,.243,.14],[.54,.132,.106],[.56,.091,.083]],68,.059)
  const sleeve=(r,end)=>panels([[0,r*.91,r*.91],[.13,r*1.02,r*1.02],[.45,r,r],[.94,end,end],[1,end*.98,end*.98]],48,.065,true)
  const shorts=panels([[0,.12,.133],[.15,.13,.128],[.55,.121,.12],[.78,.112,.104],[.8,.095,.086],[1,.088,.09]],42,.052,true)
  const jerseySleeve=paint(512,512,(c,w,h)=>{
    const shade=c.createLinearGradient(0,0,0,h)
    for(const [p,col] of [[0,'#bc2a09'],[.11,'#ea4313'],[.46,'#fa4d10'],[.7,'#e4380c'],[1,'#ab290c']])shade.addColorStop(p,col)
    c.fillStyle=shade;c.fillRect(0,0,w,h)
    for(const j of [27,31,89,462,475]){
      c.fillStyle='#711c0e';c.fillRect(0,j,w,j===89?18:3)
      c.fillStyle='#ff9d68';c.fillRect(0,j+3,w,1)
    }
    for(const i of [6,246]){
      c.fillStyle='#611603';c.fillRect(i,0,16,h)
      c.setLineDash([6,4]);c.lineWidth=1.5;c.strokeStyle='#f69669'
      c.beginPath();c.moveTo(i+5,0);c.lineTo(i+5,h);c.stroke()
      c.textAlign='center';c.font='italic 900 43px Race,Impact';c.fillStyle='#ffdfbb';c.fillText('DN / 17',i+125,233,126)
    }
    for(let i=0;i<6400;i++){
      const y=(i*79.2)%h
      c.fillStyle=i%5?'#39140343':'#fff3cc52'
      c.fillRect((i*193.83+31*Math.sin(i))%w,y,1+i%2,1+i%4)
    }
    for(let j=0;j<h;j+=4){c.fillStyle='#30150925';c.fillRect(0,j,w,1)}
  })
  const fabric=new T.MeshStandardMaterial({map:jerseySleeve,roughness:.85,envMapIntensity:.47})
  const shell=panels([[-.105,.127,.157],[-.065,.153,.180],[.015,.165,.193],[.085,.151,.181],[.145,.12,.134],[.178,.072,.08],[.19,.001,.001]],24,0)
  const coat=paint(1024,512,(c,w,h)=>{
    c.fillStyle='#fff2d7';c.fillRect(0,0,w,h)
    for(const [y,l,col] of [[258,86,'#201f22'],[336,10,'#f74d21'],[429,19,'#ff4819'],[448,64,'#14161a']]){
      c.fillStyle=col;c.fillRect(0,y,w,l)
    }
    c.font='italic 900 54px Race,Impact';c.textAlign='center';c.fillStyle='#ffefd0';c.fillText('17',512,315)
    for(const x of [226,798])c.fillText('D E S N I V E L',x,315)
    for(let i=-2;i<=2;i++){
      for(const y of [88,178,394]){
        c.fillStyle='#141516';c.beginPath();c.roundRect(497+i*47,y-8*Math.abs(i),29,y>360?28:58,12);c.fill()
        c.fillStyle='#746957';c.fillRect(503+i*47,y+5-8*Math.abs(i),16,3)
      }
    }
    c.fillStyle='#ed4219';c.fillRect(448,0,128,45)
  })
  const helmetMat=new T.MeshStandardMaterial({map:coat,roughness:.34,metalness:.08})
  return {jersey,bib,sleeve,shorts,shell,helmetMat,fabric}
}
