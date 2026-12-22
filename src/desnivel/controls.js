import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Perfil del manubrio en milímetros. X desde la potencia, subida, avance y radio.
// Las mordazas aprietan el tramo recto de 40 mm. Las manos toman los extremos.
const stations=[
  [0,0,0,20],[46,0,0,20],[51,1,1.3,20],[58,4,6,19.9],
  [69,10,15,19.6],[81,15,22,19],[96,18.5,25,18.4],[112,19,25,18],
  [148,16,20,17.3],[190,10,12,16.7],[228,4,5,16],[250,1,1,15.4],
  [265,0,0,15],[320,0,0,15],[448,0,0,15]
]
export function barProfile(mm){
  const x=Math.abs(mm)
  let i=1
  while(i<stations.length-1&&stations[i][0]<x)i++
  const a=stations[i-1],b=stations[i],u=(x-a[0])/(b[0]-a[0])
  return [1,2,3].map(j=>(a[j]+(b[j]-a[j])*u)*.001)
}

function riser(){
  const pos=[],norm=[],uv=[],ix=[]
  const n=48
  for(let i=0;i<=224;i++){
    const x=4*i-448,[up,forward,r]=barProfile(x)
    const lo=barProfile(x-4),hi=barProfile(x+4)
    for(let j=0;j<=n;j++){
      const theta=(j/n-.5)*2*Math.PI+.87,s=Math.sin(theta),c=Math.cos(theta)
      const nx=((lo[0]-hi[0])*s+(hi[1]-lo[1])*c+lo[2]-hi[2])/.008
      const scale=1/Math.hypot(nx,1)
      pos.push(x*.001,up+s*r,-forward+c*r)
      norm.push(nx*scale,s*scale,c*scale)
      uv.push(i/224,j/n)
      const k=i*(n+1)+j
      if(j<n&&i<224)ix.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  return g
}

function laminate(paint){
  const map=paint(3072,512,(c,w,h)=>{
    // Sarga 2×2 en diagonal bajo laca. Una familia de fibras recoge más luz.
    c.fillStyle='#181b20';c.fillRect(0,0,w,h)
    c.save();c.translate(w/2,h/2);c.rotate(.74)
    for(let j=-112;j<112;j++)for(let i=-112;i<112;i++){
      const vertical=((i-j+512)%4)<2
      c.fillStyle=vertical?'#32363a':'#26282e'
      c.fillRect(i*16,j*16,15,15)
      c.fillStyle=vertical?'#494d51':'#383a40'
      for(let q=2;q<16;q+=4){
        if(vertical)c.fillRect(i*16+q,j*16,1,15)
        else c.fillRect(i*16,j*16+q,15,1)
      }
    }
    c.restore()
    c.translate(w/2,h/2);c.scale(w/896,4.5)
    const bone='#d8d7cb',warm='#ed5224'
    c.textAlign='center';c.textBaseline='middle'
    c.font='italic 900 18px Race,Impact,Arial'
    c.fillStyle=bone;c.fillText('DESNIVEL',-156,0,89)
    c.fillText('DN',127,0,31)
    c.fillStyle=warm;c.fillText('17',149,0,20)
    c.fillStyle=bone;c.font='bold 7px Arial';c.fillText('CARBON',185,-4,38)
    c.fillStyle='#aeafb2';c.fillText('DH  /  35',185,4,38)
    for(const a of [-1,1]){
      c.save();c.scale(a,1)
      for(const x of [53,58,218,235]){
        c.fillStyle=x===53||x===218?'#aaa89e':warm
        c.fillRect(x,-41,x===235?3:.9,82)
      }
      for(let k=-6;k<=6;k++){
        c.fillStyle=bone;c.fillRect(55,k*3,k%3?2.2:5,.55)
        c.fillRect(220,k*3,k%3?4:9,.7)
      }
      c.transform(1,0,.38,1,0,0)
      for(let j=0;j<3;j++){
        c.fillStyle=j===0?warm:j===1?'#a33417':'#663021'
        c.fillRect(79+j*7,-11,4.5,22)
      }
      c.restore()
    }
    c.fillStyle=bone
    c.fillRect(-14,-.48,28,.96)
    for(let i=-4;i<=4;i++)c.fillRect(i*3.4,i%4?-2:-5,.6,i%4?4:10)
  })
  map.anisotropy=8
  const m=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.000082,
    metalness:.31,roughness:.285,envMapIntensity:1.62})
  return m
}

// Dos latiguillos. Cada extremo conserva su racor mientras el arco cede
// con la compresión y vuelve a su lugar después de una recepción.
function hoses(parent){
  const values=[]
  const ends=[new T.Vector3(-.089,-.34,-.092),new T.Vector3(.026,-.28,.079)]
  for(const a of [-1,1]){
    const path=new T.CatmullRomCurve3([
      [a*.227,.004,-.068],[a*.185,.022,-.101],[a*.095,.042,-.149],
      [-a*.042,a>0?.036:.012,-.16+a*.022],[-a*.111,-.039,-.125],
      [-a*.105,-.177,-.063],ends[a>0?0:1].toArray()
    ].map(p=>new T.Vector3(...p)))
    values.push(new T.TubeGeometry(path,48,a===1?.0038:.0033,9,false))
  }
  const geo=mergeGeometries(values)
  for(const g of values)g.dispose()
  const lines=new T.Mesh(geo,new T.MeshStandardMaterial({color:0x171b21,roughness:.35,metalness:.12,envMapIntensity:.84}))
  lines.name='hidraulica'
  lines.castShadow=lines.receiveShadow=true
  parent.add(lines)
  const pos=geo.attributes.position,rest=pos.array.slice()
  pos.setUsage(T.DynamicDrawUsage)
  const travel=[new T.Vector3(),new T.Vector3()]
  const inv=new T.Quaternion()
  return (r,release,fork)=>{
    inv.copy(parent.quaternion).invert()
    travel[0].copy(fork).sub(parent.position).applyQuaternion(inv)
    travel[1].set(.024,.822,-.393).sub(parent.position).applyQuaternion(inv)
    travel[0].sub(ends[0])
    travel[1].sub(ends[1])
    const energy=Math.min(1,r.v/16)*(1-release)
    const impulse=Math.min(.033,r.shock*.054+r.impact*.026)
    for(let i=0;i<pos.count;i+=10){
      const t=geo.attributes.uv.getX(i),side=i<pos.count/2?1:-1
      const phase=1.78*r.s-5*t+side*1.13
      const bend=4*t*(1-t)
      const end=travel[side>0?0:1],pull=t*t*t
      const x=bend*(.008*r.steer+energy*.0024*Math.cos(phase))+end.x*pull
      const y=bend*(energy*.003*Math.sin(phase)-impulse*(.62+.35*side))+end.y*pull
      const z=bend*(.014*r.brake+impulse*.32)+end.z*pull
      for(let j=3*i;j<3*i+30;j+=3){
        pos.array[j]=rest[j]+x;pos.array[j+1]=rest[j+1]+y;pos.array[j+2]=rest[j+2]+z
      }
    }
    pos.needsUpdate=true
  }
}

export function forkFinish(frame,paint,tube){
  const badge=paint(512,512,(c,w,h)=>{
    c.fillStyle='#252932';c.fillRect(0,0,w,h)
    for(const x of [0,256,512]){
      c.lineWidth=4;c.strokeStyle='#89887c'
      c.beginPath();c.moveTo(x-63,402);c.lineTo(x-47,42);c.lineTo(x+47,42);c.lineTo(x+63,402);c.stroke()
      c.fillStyle='#e1d5ba';c.textAlign='center';c.font='italic 900 70px Race,Impact'
      c.fillText('17',x,156,64)
      for(let j=0;j<3;j++){
        c.strokeStyle=['#f3471c','#a7311c','#6e2e23'][j];c.lineWidth=12
        c.beginPath();c.moveTo(x-31,185+26*j);c.lineTo(x,207+26*j);c.lineTo(x+31,185+26*j);c.stroke()
      }
    }
  })
  const enamel=new T.MeshStandardMaterial({map:badge,metalness:.42,roughness:.31,envMapIntensity:1.2})
  tube(frame,enamel,.035,[0,.779,-.422],[0,.955,-.381],.03,40)
  for(const [h,w,r,color] of [[.951,.004,.032,0x131619],[.945,.005,.033,0x52555c],[.94,.003,.033,0xd99939],[.932,.007,.034,0x11161d]]){
    tube(frame,color,r,[0,h,-.381],[0,h-w,-.383],r,36)
  }
  const hardcoat=paint(256,512,(c,w,h)=>{
    c.fillStyle='#e7a241';c.fillRect(0,0,w,h)
    for(let i=0;i<h;i++){
      c.fillStyle=i%7?'#6f350713':'#ffe5ad28'
      c.fillRect(0,i,w,Math.abs(Math.cos(i*46.7)))
    }
    c.fillStyle='#613a1b';c.fillRect(0,21,w,3)
    for(let j=0;j<22;j++)c.fillRect(-6,35+j*5,j%5?12:24,1.4)
  })
  const sliders=new T.MeshStandardMaterial({map:hardcoat,metalness:.84,roughness:.21,envMapIntensity:2.12})
  // El bruñido longitudinal refleja una banda del cielo incluso bajo los
  // arcos. Proyectar la reflexión perpendicular al eje real de cada barra.
  sliders.customProgramCacheKey=()=>'DN17-barras'
  sliders.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 piston;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\npiston=normalize(modelViewMatrix[1].xyz);')
    s.fragmentShader='varying vec3 piston;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      vec3 stripe=normalize(ray-piston*dot(ray,piston)+vec3(1e-6));
      vec3 sky=normalize(mat3(viewMatrix)*vec3(-.52,.88,.33));
      sky=normalize(sky-piston*dot(sky,piston)+vec3(1e-6));
      float band=max(dot(stripe,sky),0.);
      outgoingLight+=vec3(.66,.41,.134)*(.48*pow(band,6.)+.71*pow(band,64.));
      #include <opaque_fragment>
    `)
  }
  return sliders
}

export function controls(h,{paint,obj,tube,blob,batch,group}){
  const anodized=new T.MeshStandardMaterial({color:0x262e37,metalness:.64,roughness:.32,envMapIntensity:1.72})
  const steel=new T.MeshStandardMaterial({color:0xb8bfc5,metalness:.86,roughness:.243,envMapIntensity:2.24})
  const bronze=new T.MeshStandardMaterial({color:0xe3a349,metalness:.74,roughness:.26,envMapIntensity:1.94})
  const rubber=new T.MeshStandardMaterial({color:0x14171b,roughness:.63})
  const capMap=paint(256,256,(c,w,H)=>{
    c.fillStyle='#2d3239';c.fillRect(0,0,w,H)
    c.fillStyle='#c6c7bd';c.textAlign='center';c.font='italic 900 52px Race,Impact'
    c.fillText('D17',w/2,125,114)
    c.fillStyle='#df5125';c.fillRect(71,137,110,8)
    c.fillStyle='#959aa1';c.font='bold 19px Arial';c.fillText('MINERAL',128,174)
  })
  const cap=new T.MeshStandardMaterial({map:capMap,roughness:.42,metalness:.32,envMapIntensity:1.16})
  const rounded=(g,m,x,y,z,w,H,d,r)=>obj(g,new RoundedBoxGeometry(w,H,d,1,r),m,x,y,z)
  const screw=(g,x,y,z,r)=>{
    const head=(m,r,h,d,n)=>tube(g,m,r,[x,y+h,z],[x,y+h+d,z],r,n)
    head(rubber,r*1.25,-.0007,.0011,16)
    head(steel,r,.0004,.00145,20)
    head(0x101419,r*.53,.00185,.00018,6)
  }
  obj(h,riser(),laminate(paint)).name='carbono'
  const levers=[]
  for(const a of [-1,1]){
    const sleeve=(m,x,r,w)=>tube(h,m,r,[a*(x-w/2),0,0],[a*(x+w/2),0,0],r,32)
    sleeve(rubber,.376,.025,.144)
    for(let j=0;j<6;j++)sleeve(anodized,.31+j*.003,.0258,.0012)
    for(const x of [.312,.446]){
      sleeve(bronze,x,.027,.008)
      sleeve(anodized,x,.0274,.003)
    }
    sleeve(anodized,.268,.023,.027)
    sleeve(bronze,.252,.022,.005)
    sleeve(steel,.249,.020,.0014)
    rounded(h,anodized,a*.267,.001,-.033,.039,.036,.077,.008)
    rounded(h,rubber,a*.26,.016,-.046,.048,.009,.059,.004)
    rounded(h,anodized,a*.26,.021,-.046,.046,.006,.057,.003)
    const lid=obj(h,new T.PlaneGeometry(.04,.05),cap,a*.26,.0241,-.046)
    lid.rotation.x=-Math.PI/2
    for(const j of [-1,1])screw(h,a*(.26+j*.015),.024,-.046+j*.019,.0036)
    rounded(h,anodized,a*.278,.014,-.002,.02,.015,.022,.004)
    screw(h,a*.278,.0215,-.002,.006)
    tube(h,anodized,.015,[.272*a,-.012,-.055],[.272*a,.016,-.055],.015,24)
    for(const [m,r,t,len,n] of [[steel,.008,0,.011,6],[bronze,.0068,.011,.004,16],[rubber,.0063,.015,.017,20]]){
      const point=u=>[a*(.249-u*.797),.004,-.052-u*.604]
      tube(h,m,r,point(t),point(t+len),r*.9,n)
    }
    // Palanca forjada con el extremo redondeado. Todo pivota desde el perno.
    const blade=group(h)
    blade.position.set(a*.272,.009,-.055)
    const path=new T.CatmullRomCurve3([[0,0,0],[a*.025,-.011,-.024],[a*.057,-.019,-.029],
      [a*.096,-.025,-.024],[a*.119,-.026,-.029],[a*.13,-.027,-.039]].map(v=>new T.Vector3(...v)))
    obj(blade,new T.TubeGeometry(path,22,.0076,14,false),steel)
    blob(blade,steel,a*.13,-.027,-.039,.008,.007,.007)
    tube(blade,bronze,.005,[a*.02,-.011,-.021],[a*.02,.002,-.021],.005,12)
    for(let j=0;j<6;j++){
      const p=path.getPointAt(.53+j*.045)
      tube(blade,0x52575d,.0079,p.toArray(),[p.x+a*.001,p.y,p.z],.0079,14)
    }
    batch(blade)
    levers.push(blade)
  }
  batch(h)
  const update=hoses(h)
  return {levers,update}
}
