// Movimiento de exhibición. Nunca modifica la trayectoria, el golpe ni el reloj.
const sat=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const k=sat(x);return k*k*(3-2*k)}
const pulse=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)))

export function closingGesture(p,clock,reduced){
 const v=p.v,start=p.ceremony
 const t=Math.max(0,clock-start.time),sg=p.hs*p.side
 const small=reduced?.28:1
 const other=start.other
 const fist=pulse(t,.04,.46,.61,1.16)
 const wave=pulse(t,1.24,2.08,2.48,3.34)
 const nod=pulse(t,3.23,3.64,3.72,4.26)
 const sway=pulse(t,.83,1.74,2.22,3.49),back=pulse(t,2.72,3.48,4.03,4.69)
 const weight=sg*(.039*fist-.061*sway+.028*back)*small
 const breath=small*Math.sin(t*3.13-.38)
 const lift=other?.6:1
 Object.assign(v,{
  x:start.x,z:start.z,clock,hop:0,stance:0,amp:0,lean:0,reach:0,contact:0,load:0,bank:0,
  fon:0,open:0,hold:0,sad:0,cele:Math.max(.08,4.68-t),effort:.18*(1-ease(t/2.3)),strain:0,torsion:0,
  shift:weight,crouch:.303+small*(.148*pulse(t,0,.16,.2,.48)-.095*wave+.06*nod),
  breath:.006*breath,blink:pulse(t,.95,1.025,1.037,1.119)+pulse(t,3.53,3.605,3.62,3.69),
  turn:sg*small*(.146*fist-.285*wave),yaw:-sg*.088,roll:-weight*1.28,recoil:.025*nod,
  twist:small*sg*.06*(wave-fist),look:sg*small*(.45*wave-.48*back),pitch:small*(.23*nod-.19*wave),
  gazeX:sg*.128*(wave-back),gazeY:.09*wave-.05*nod,
  // El saludo y la raqueta no suben a la vez en las dos variantes.
  signal:small*(fist*.47+lift*wave),pump:fist*small,wave:wave*small,salute:small*Math.sin(8.7*t)*wave,
  rx:start.x+p.hs*(.72-.128*fist+.16*wave),ry:1.09+small*(.45*fist+(other?.91:.25)*wave-.24*nod),
  rz:start.z-p.side*(.34+.12*fist),dx:p.hs*(.76-.21*wave),dy:.12+.38*fist+.72*wave,dz:-p.side*.34
 })
 const lag=t-.136
 const swing=pulse(lag,.04,.46,.61,1.16)-pulse(lag,1.24,2.08,2.48,3.34)
 const settle=small*(Math.sin(lag*7)*.073+.017*breath)
 v.swingHair=small*(.093+.19*swing+.084*nod)
 v.swingTip=v.swingHair*.74+settle
 v.pleatL=small*sg*.294*swing+settle
 v.pleatR=-small*sg*.207*swing+.41*settle
 v.flutter=small*sg*(.31*swing+.059*Math.sin(4.4*t))
}

// Una superficie desde el antebrazo hasta la base de los dedos. Las secciones
// alargadas conservan el volumen de la muñeca al abrir la mano del saque.
export function palmSurface(T,len,offset,side){
 const positions=[],indices=[],uv=[],rings=26,sides=36
 const gauss=x=>Math.exp(-x*x)
 const round=x=>Math.sign(x)*Math.pow(Math.abs(x),.79)
 for(let i=0;i<=rings;i++){
  const t=i/rings,y=-len-.021+t*(len+.004)
  const wrist=ease((y+len+.006)/(len-.034))
  const cap=Math.sqrt(Math.max(.001,1-Math.max(0,1-t/.18,(t-.85)/.15)**2))
  const x0=-offset*(1-wrist)
  const width=(.027+.015*wrist+.003*gauss((y+.052)/.018))*cap
  const depth=(.022-.006*wrist+.003*gauss((y+.071)/.022))*cap
  for(let j=0;j<sides;j++){
   const a=j*2*Math.PI/sides,c=round(Math.cos(a)),s=round(Math.sin(a))
   const x=x0+c*width,thumb=gauss((c*side-.66)/.36)*gauss((y+.061)/.024)
   const knuckles=gauss((y+.032)/.013)*(.5-.5*Math.cos(2*Math.PI*x/.019))
   const back=s<0?1:0
   const z=.005*wrist+s*(depth+cap*(.0044*thumb+.0027*knuckles*back))
   positions.push(x,y,z);uv.push(j/sides,t)
   if(i){
    const a=i*sides+j,b=i*sides+(j+1)%sides
    indices.push(a-sides,a,b-sides,a,b,b-sides)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 return g
}

// Secciones de la falange en el sistema de la palma. El orden se conserva
// al extender, flexionar o abrir la mano para poder interpolar toda la piel.
export function finger(T,path,thumb=false){
 const positions=[],indices=[],uv=[],sides=12
 const curve=new T.CatmullRomCurve3(path)
 const rows=thumb?12:20
 const width=thumb?.0136:.0092
 const across=new T.Vector3(1,0,0),radial=new T.Vector3()
 if(thumb)across.set(0,0,-1)
 let previous
 for(let i=0;i<=rows;i++){
  const t=i/rows,center=curve.getPoint(t),axis=curve.getTangent(t)
  if(previous)across.applyQuaternion(new T.Quaternion().setFromUnitVectors(previous,axis))
  else across.addScaledVector(axis,-across.dot(axis)).normalize()
  radial.crossVectors(axis,across)
  const bend=thumb?Math.cos(6*Math.PI*t):Math.cos(10*Math.PI*t)
  const r=width*(1.18-.35*t+.047*bend)*Math.sqrt(1-.994*sat((t-.923)/.077)**2)
  if(i===rows)center.addScaledVector(axis,width*.19)
  for(let j=0;j<sides;j++){
   const phi=j*2*Math.PI/sides,c=Math.cos(phi),s=Math.sin(phi)
   const tip=center.clone().addScaledVector(across,c*r).addScaledVector(radial,s*r*(.92+.066*s))
   positions.push(tip.x,tip.y,tip.z)
   uv.push(phi*.18,t*1.6)
   if(i){
    const a=i*sides+j,b=i*sides+(j+1)%sides
    indices.push(a-sides,b-sides,a,a,b-sides,b)
   }
  }
  previous=axis
 }
 for(let i=2;i<sides;i++)indices.push(rows*sides,rows*sides+i-1,rows*sides+i)
 const g=new T.BufferGeometry()
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 return g
}

export function palmTone(T,geometry){
 const pos=geometry.attributes.position,rgb=[],uv=geometry.attributes.uv
 const gauss=x=>Math.exp(-x*x)
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const folds=gauss((y+.032+Math.abs(x)*.21)/.0036)+.63*gauss((y+.06+x*.29)/.0027)
  const joints=gauss((y+.007)/.006)+gauss((y-.02)/.005)
  const vein=gauss((x-.019*Math.sin(33*y))/.0027)*ease(-y/.08)
  const base=.989-.11*folds-.06*joints-.044*vein+.013*Math.cos(x*421+y*241-z*189)
  rgb.push(base,base-.046*joints,base-.04*joints+.038*vein)
  uv.setXY(i,(x+.25*z)*12,(y+.49*z)*12)
 }
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
}
