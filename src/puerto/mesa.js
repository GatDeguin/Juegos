import * as T from 'three'

// Objects on the same slatted bench that stands between the spare gloves
// and the flask. Each appearance follows a spoken cue. One sheet, one
// canvas, no set of full-screen stills and no access to the player's save.
export function paperCue(n,j){
  if(n===0&&j===0)return 'notice'
  if(n===1&&j===0)return 'rent'
  if(n===1&&j===4)return 'jab'
  if(n===2&&j===3)return 'bid'
  if(n===3&&j===1)return 'shift'
  if(n===5&&j===0)return 'settled'
  if(n===8&&j===0)return 'dues'
  if(n===11&&j===0)return 'double'
  if(n===13&&j===1)return 'claim'
  if(n===14&&j===0)return 'salary'
  if(n===17&&j===0)return 'lease'
  return ''
}

const ink='#212b36',red='#9d2922',blue='#224681'
function prng(){
  let s=9317
  return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)
}
function map(w,h){
  const el=document.createElement('canvas')
  el.width=w;el.height=h
  const tex=new T.CanvasTexture(el)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function mark(c,rand,value){
  const {width:w,height:h}=c.canvas
  const dot=c.getImageData(0,0,w,h),d=dot.data
  for(let j=0;j<d.length;j+=4){
    const shift=value*(rand()+rand()-1)
    d[j]+=shift;d[j+1]+=shift;d[j+2]+=shift
  }
  c.putImageData(dot,0,0)
}
function stationery(map,key,en){
  const c=map.image.getContext('2d',{willReadFrequently:true})
  const pick=(s,t)=>en?t:s
  const letter=key==='notice'||key==='bid'||key==='lease'
  const list=key==='dues'||key==='shift'||key==='claim'
  const rand=prng()
  function write(x,y,size,label,color=ink,font='bold Arial',max=912){
    const i=font.indexOf(' ')
    c.fillStyle=color
    c.font=font.slice(0,i)+' '+size+'px '+font.slice(i+1)
    c.fillText(label,x,y,max)
  }
  function line(points,t=3,color=blue){
    c.beginPath();c.lineWidth=t;c.strokeStyle=color
    c.moveTo(...points[0])
    for(let j=1;j<points.length;j++)c.lineTo(...points[j])
    c.stroke()
  }
  function circle(x,y,rx,ry,angle=-.06,color=blue){
    c.lineWidth=3.4;c.strokeStyle=color;c.beginPath()
    c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.stroke()
  }
  function signature(x,y,w,h){
    c.save();c.translate(x,y);c.scale(w,h)
    c.rotate(-.013-rand()*.17)
    c.beginPath();c.moveTo(0,6)
    c.bezierCurveTo(54,-66,88,-47,21,14)
    for(let i=0;i<8;i++){
      const b=i*13
      c.bezierCurveTo(b+58,18-rand()*18,b+22,-rand()*54,b+35,rand()*5)
    }
    c.quadraticCurveTo(133,-9,158,-5)
    c.quadraticCurveTo(92,-2,10,17);c.lineWidth=2.9;c.strokeStyle=blue;c.stroke()
    c.restore()
  }
  function stamp(x,y,w,label){
    c.save();c.translate(x,y);c.rotate(-.105)
    c.globalAlpha=.84
    c.strokeStyle=red;c.lineWidth=6;c.strokeRect(0,0,w,94)
    c.lineWidth=2;c.strokeRect(9,9,w-18,76)
    c.textAlign='center';write(w/2,66,54,label,red,'bold Arial',w-25)
    c.restore()
  }
  c.save()
  c.lineJoin='round';c.lineCap='round'
  const paper=key==='salary'?'#cf9d61':list?'#c8cdc4':'#e4dbc3'
  const wash=c.createLinearGradient(0,0,912,724)
  wash.addColorStop(0,paper);wash.addColorStop(.7,key==='salary'?'#dcb075':list?'#e1daca':'#f8f0db')
  wash.addColorStop(1,paper)
  c.fillStyle=wash;c.fillRect(0,0,1024,736)
  if(key==='salary'){
    line([[0,0],[512,247],[1024,0]],5,'#86633c')
    line([[0,7],[512,255],[1024,7]],4,'#f2c98d')
    for(const a of [0,1024])line([[a,724],[512,247]],3,'#95734c')
    c.translate(170,293);c.rotate(-.083)
    write(71,118,115,'Vega',blue,'italic Georgia')
    write(99,200,56,pick('Clases del sábado','Saturday classes'),blue,'italic Georgia')
    signature(501,102,1.68,1.73)
  }else if(key==='jab'){
    c.translate(507,352);c.rotate(-.062)
    write(-362,-201,64,'Nael   /   Bruno',blue,'italic Georgia')
    const arrow=(x,y,dx,dy)=>{
      line([[x,y],[x+dx*.38,y+dy*.33],[x+dx*.81,y+dy*.8+3],[x+dx,y+dy]],8)
      line([[x+dx-57,y+dy-23],[x+dx+3,y+dy],[x+dx-55,y+dy+32]],7)
    }
    arrow(-333,-43,394,-40);arrow(-280,119,487,-59)
    circle(244,-23,141,157,.07)
    circle(239,-19,143,152,.11)
    for(const x of [-331,-305,-279,-253,-172])line([[x,209],[x+8,261]],5)
    line([[-352,246],[-224,219]],6)
    write(31,222,47,pick('esperá el 2°','wait for #2'),blue,'italic Georgia')
  }else if(list){
    const claim=key==='claim',shift=key==='shift'
    write(66,72,29,claim?pick('LIGA LOCAL    /    RECLAMO','LOCAL LEAGUE    /    CLAIM'):'CLUB PULSO',ink,'bold monospace')
    write(66,147,53,claim?pick('Devolución del seguro','Insurance refund'):
      shift?pick('Sábados   ·   05.00 h','Saturdays   ·   5 AM'):pick('Cuotas de socios','Membership dues'))
    const names=['Ramón','Fer','Lucho','Ale','Andrés','Nico','Martín','Quique','Diego','Fede','Pato','José']
    line([[42,168],[963,168]],3,ink)
    if(claim){
      for(let i=0;i<15;i++){
        const x=68+304*(i%3),y=239+99*Math.floor(i/3)
        line([[x,y+21],[x+257,y+21]],1.5,'#515963')
        write(x,y+6,23,String(i+1).padStart(2,'0'),ink,'normal monospace')
        if(i===14)write(x+74,y+2,49,'Arno',blue,'italic Georgia')
        else signature(x+55,y,1.05+rand()*.2,1.17+rand()*.35)
      }
      circle(811,623,111,46,-.15,red)
    }else{
      for(let k=0;k<2;k++){
        const x=55+k*469
        for(let i=0;i<6;i++){
          const y=236+i*79,j=i+6*k
          line([[x,y+17],[x+425,y+17]],2,'#707f85')
          write(x,y,23,String(j+1).padStart(2,'0'),ink,'bold monospace')
          write(x+65,y,44,names[j],blue,'italic Georgia',251)
          if(!shift&&[1,3,7,8,9].includes(j)){
            line([[x+325,y-34],[x+360,y+2]],6,red);line([[x+359,y-35],[x+324,y+5]],5,red)
          }else line([[x+325,y-18],[x+342,y-2],[x+375,y-43]],5)
        }
      }
    }
  }else{
    const top=letter?(key==='bid'?pick('TASACIONES','APPRAISALS'):pick('ADMINISTRACIÓN','PROPERTY OFFICE')):
      key==='double'?pick('LIGA LOCAL','LOCAL LEAGUE'):pick('RECIBO DE ALQUILER','RENT RECEIPT')
    write(63,78,33,top,ink,'bold Georgia',645)
    write(749,78,24,'N°  00'+(key==='settled'?482:449),ink,'normal monospace')
    line([[62,98],[954,98]],4,ink)
    const text={
      notice:[pick('Intimación de pago','Payment overdue'),pick('Club Pulso   /   Alquiler del local','Club Pulso   /   Gym lease'),
        pick('3 meses vencidos','3 months outstanding'),pick('PENDIENTE','OVERDUE')],
      rent:['Club Pulso',pick('Alquiler del local','Gym lease'),pick('1 mes abonado','1 month paid'),pick('RECIBIDO','RECEIVED')],
      settled:['Club Pulso',pick('Alquiler del local','Gym lease'),pick('Saldo pendiente   $ 0','Balance due   $ 0'),pick('AL DÍA','PAID')],
      double:[pick('Liquidación   /   Vega','Payout   /   Vega'),pick('Seguro del combate     − 1','Bout insurance       − 1'),
        pick('Seguro del combate     − 1','Bout insurance       − 1'),pick('RECLAMO','CLAIM')],
      bid:[pick('Oferta de compra','Purchase offer'),pick('Club Pulso   /   Equipamiento','Club Pulso   /   Equipment'),
        pick('1 ring completo','1 complete ring'),pick('A CONFIRMAR','PENDING')],
      lease:[pick('Renovación de contrato','Lease renewal'),pick('Club Pulso   /   Plazo de 3 años','Club Pulso   /   3 years'),
        pick('Depósito de garantía','Security deposit'),pick('CUBIERTO','COVERED')]
    }[key]
    write(63,215,70,text[0],ink,'bold Georgia',883)
    write(66,312,39,text[1],ink,'normal monospace',859)
    write(65,398,56,text[2],ink,key==='double'?'bold monospace':'bold Arial',867)
    if(key==='double')circle(413,341,397,106,.015,red)
    else line([[62,414],[360,419],[566,414]],5)
    signature(114,540,1.67,1.87)
    stamp(508,493,404,text[3])
    line([[75,587],[401,587]],2,'#44454f')
    write(91,628,21,pick('Firma y aclaración','Authorized signature'),ink,'normal monospace')
  }
  c.restore()
  // Ink dropout follows the grain and two folds of the paper.
  for(let i=0;i<8000;i++){
    c.fillStyle=i%6?'#f0ebd945':'#61584720'
    c.fillRect(rand()*1024,rand()*736,rand()*3,rand()*2)
  }
  for(const x of [326,691]){
    const fold=c.createLinearGradient(x-17,0,x+18,0)
    fold.addColorStop(0,'#483d2400');fold.addColorStop(.47,'#473c3027')
    fold.addColorStop(.54,'#fffcf241');fold.addColorStop(1,'#d59d6600')
    c.fillStyle=fold;c.fillRect(x-17,0,36,736)
  }
  mark(c,rand,13)
  map.needsUpdate=true
}

function timber(){
  const tex=map(1024,512),rand=prng(),c=tex.image.getContext('2d',{willReadFrequently:true})
  c.fillStyle='#65412d';c.fillRect(0,0,1024,512)
  for(let j=0;j<560;j++){
    const drift=(rand()-.5)*31
    const y=j+rand()*4
    c.strokeStyle=rand()<.39?'#25180c41':'#c5865047'
    c.lineWidth=rand()*2.9+.45
    c.beginPath()
    for(let x=0;x<=1030;x+=8){
      const b=Math.exp(-((x-188)**2+(y-311)**2)/10883)
      c.lineTo(x,y+Math.sin(x*.008+y*.02)*6+drift*x/1000+Math.sin(.05*y)*26*b+rand()*.63)
    }
    c.stroke()
  }
  for(let j=0;j<2250;j++){
    const x=rand()*1024,y=rand()*512
    c.strokeStyle=j%4?'#eddca524':'#35100854'
    c.lineWidth=.4+rand()*1.2
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()**3*97,y+(rand()-.5)*8);c.stroke()
  }
  for(let i=0;i<20;i++){
    c.lineWidth=2.4
    c.strokeStyle=i%3?'#30191620':'#cb96642f'
    c.beginPath();c.ellipse(142,174,51+rand()*4,63+rand()*4,0,rand()*2,4.6+rand()*1.5);c.stroke()
  }
  mark(c,rand,17)
  tex.needsUpdate=true
  return tex
}
export function clubBench(scene){
  const root=new T.Group()
  root.name='Banco del club'
  // Bench slat tops are at y=.565. Local XY is the page, +Z points up.
  root.position.set(2.724,.5654,-3.885)
  root.rotation.x=-Math.PI/2
  // Join the portrait depth pass so the writing is not classified as
  // distant scenery by the lens. Keep the actual folds in that pass.
  root.userData.portrait=true
  root.visible=false
  scene.add(root)
  const mat=(color,props)=>new T.MeshStandardMaterial({color,roughness:.72,...props})
  function item(group,geo,skin,x=0,y=0,z=0){
    const part=new T.Mesh(geo,skin)
    part.position.set(x,y,z);part.receiveShadow=true
    group.add(part)
    return part
  }
  // A painted contact gradient for each object meets the exact feet
  // of the model, including on the profile without a shadow map.
  const soft=map(192,192),s=soft.image.getContext('2d')
  for(let j=0;j<17;j++){
    s.fillStyle='rgba(27,17,12,.108)'
    s.fillRect(j,j,192-j*2,192-j*2)
  }
  soft.needsUpdate=true
  function shade(group,w,h,x,y,z,alpha=.74){
    const paint=new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,opacity:alpha})
    return item(group,new T.PlaneGeometry(w,h),paint,x,y,z)
  }
  const wood=timber()
  for(let i=0;i<4;i++){
    const g=new T.PlaneGeometry(.696,.145)
    const uv=g.attributes.uv
    for(let j=0;j<uv.count;j++){
      let u=uv.getX(j),v=uv.getY(j)
      uv.setXY(j,i%2?1-u:u,v*.48+(i>1?.52:0))
    }
    item(root,g,mat(0xffffff,{map:wood,bumpMap:wood,bumpScale:.00127,roughness:.61}),0,.242-i*.159)
  }
  const paper=map(1024,736)
  const fold=new T.Group()
  root.add(fold)
  const g=new T.PlaneGeometry(.262,.188,54,36),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const u=g.attributes.uv.getX(i),v=g.attributes.uv.getY(i)
    const curl=.013*Math.max(.0,1-u*4)**2*v**5+.006*(u*v)**6
    const crease=x=>.00139*Math.exp(-Math.abs(u-x)*67)
    const ripple=.00036*Math.sin(v*16+u*19)+.00028*Math.cos(u*21+v*3)
    p.setZ(i,curl+crease(.318)-crease(.674)*.7+ripple)
  }
  g.computeVertexNormals()
  const shadow=shade(fold,.293,.211,-.001,-.003,.0005)
  shadow.material.opacity=.9
  item(fold,new T.PlaneGeometry(.259,.189),mat(0xbcb092),-.008,.004,.0012).rotation.z=.088
  item(fold,new T.PlaneGeometry(.261,.187),mat(0xd5c3a9),.004,-.002,.0018).rotation.z=-.037
  item(fold,g,mat(0xfffcf6,{map:paper,bumpMap:paper,bumpScale:.000086,roughness:.86,side:T.DoubleSide}),0,0,.0036)
  const pen=new T.Group()
  root.add(pen)
  pen.position.set(.17,.012,.0056);pen.rotation.z=-.206
  const steel=mat(0xadaaad,{roughness:.28,metalness:.71})
  const plastic=mat(0x1b2f5b,{roughness:.33})
  function shaft(y,h,r,t,material){
    const cyl=item(pen,new T.CylinderGeometry(r,t,h,22),material,0,y)
    cyl.castShadow=true
  }
  shaft(.004,.119,.00465,.0041,plastic)
  shaft(-.059,.007,.0041,.0038,steel)
  shaft(-.067,.009,.0038,.0008,steel)
  shaft(.067,.008,.00487,.0047,plastic)
  shaft(.056,.002,.00488,.00488,steel)
  shaft(.073,.004,.00285,.00285,steel)
  item(pen,new T.BoxGeometry(.0027,.04,.00086),steel,0,.04,.0055)
  shade(pen,.017,.161,.002,-.001,-.005).material.opacity=.66
  const ring=new T.Group()
  ring.position.set(-.179,-.018,.003);ring.rotation.z=.32
  root.add(ring)
  const brass=mat(0xbc9656,{metalness:.77,roughness:.36})
  item(ring,new T.TorusGeometry(.014,.001,6,44,6.18),steel,0,.014,.001)
  item(ring,new T.TorusGeometry(.008,.0023,8,32),brass,0,-.003,.0015)
  item(ring,new T.BoxGeometry(.007,.032,.0023),brass,0,-.025)
  for(const [y,x] of [[-.023,.0039],[-.031,.0045],[-.037,.0042]]){
    item(ring,new T.BoxGeometry(.0032,.0031,.0019),brass,x,y)
  }
  shade(ring,.017,.059,.001,-.015,-.0025,.6)
  let last=''
  return (camera,cut,key,progress)=>{
    root.visible=!!key
    if(!key)return
    const label=key+cut.en
    if(last!==label){
      stationery(paper,key,cut.en)
      last=label
    }
    const side=cut.scene.no%2?1:-1
    fold.rotation.z=side*.067-.03
    ring.visible=key==='rent'||key==='jab'||key==='lease'||key==='notice'
    pen.position.x=key==='salary'?.147:.171
    const a=camera.aspect,mobile=Math.min(1,a/1.33)
    const distance=.388-.018*progress
    const centre=root.position
    camera.position.set(centre.x+side*(.023+.02*progress),centre.y+distance,centre.z+.126)
    camera.lookAt(centre.x,centre.y+.003,centre.z+.021)
    camera.fov=Math.atan(Math.tan(.344)/mobile)*360/Math.PI
    camera.userData.focusDistance=Math.hypot(distance-.003,.11,.032)
    camera.userData.aperture=1.35
  }
}
