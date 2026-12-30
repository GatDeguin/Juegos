import * as T from 'three'
import {workshop} from './shelter.js'

const black=0x101a21,rubber=0x080f16,enamel=0x305363,iron=0x677984,steel=0xc4cdca
const gold=0xf7a336,blue=0x43677a,ivory=0xe2e5d7,copper=0xbe7750,deep=0x122e3a
const metal=1,matte=2,pi=Math.PI,both=[-1,1]
const clamp=t=>Math.min(1,Math.max(0,t)),ease=t=>clamp(t)**2*(3-2*clamp(t))
const seat=t=>1-Math.exp(-9*t)*(Math.cos(12*t)+.75*Math.sin(12*t))
const point=(x,y,d=2.26)=>[(x-800)*d*.001231797,(450-y)*d*.001231797]

// La maqueta de Zero usa metros y la misma óptica de la escena. Agrupar
// por pieza rígida, no por tornillo. Las partes ocultas no generan dibujos.
export function controls(scene,g,quality){
 const job=g.sector.job,casework=['locks','case','deliver'].includes(job)
 if(!casework&&!['board','brake','relay','off'].includes(job))return null
 const root=new T.Group(),parts=[],extras=[]
 root.name='Zero / '+job;scene.add(root)
 const make=(parent,x,y,z,build)=>{
   const w=workshop(quality)
   function screw(x,y,z,r=.011){
     w.disc(x,y,r*1.29,z,.005,black,matte,12)
     w.disc(x,y,r,z+.003,.005,steel,metal,12)
     w.disc(x,y,r*.51,z+.0036,.002,rubber,matte,6)
   }
   build(w,screw)
   const kit=w.finish()
   parts.push(kit);parent.add(kit.root)
   kit.root.position.set(x,y,z)
   return kit.root
 }
 const stamp=(parent,x,y,z,w,h,label,fg='#ecf5ed',bg='#0a1920')=>{
   const cv=document.createElement('canvas')
   cv.width=512;cv.height=Math.max(48,Math.round(512*h/w))
   const c=cv.getContext('2d')
   c.fillStyle=bg;c.fillRect(0,0,cv.width,cv.height)
   c.fillStyle=fg;c.font='900 '+Math.round(cv.height*.77)+'px Arial'
   c.textAlign='center';c.textBaseline='middle'
   c.fillText(label,256,cv.height*.55,484)
   const map=new T.CanvasTexture(cv)
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
   const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
   m.position.set(x,y,z);parent.add(m);extras.push(m)
   return m
 }
 const led=(parent,x,y,z,w,h,c=0x5efeff)=>{
   const m=new T.Mesh(new T.BoxGeometry(w,h,.004),new T.MeshBasicMaterial({color:c}))
   parent.add(m);m.position.set(x,y,z);extras.push(m)
   return m
 }
 let update
 if(casework){
   // El pestillo abraza la guía de la cuna. La manija, el conector Q‑17
   // y las dos palancas tienen recorridos y anclajes independientes.
   make(root,0,0,0,({block,disc,pipe},screw)=>{
     block(0,.351,1.244,.702,.127,.31,rubber,matte,.071,.013)
     block(0,.332,1.218,.664,.169,.083,iron,metal,.067,.012)
     block(0,.319,1.189,.638,.179,.046,black,matte,.066,.009)
     block(0,.305,1.154,.61,.187,.047,enamel,0,.05)
     block(0,.253,.646,.511,.196,.033,rubber,matte,.037)
     block(0,.234,.618,.471,.201,.03,black,0,.031)
     block(0,.209,.454,.398,.208,.027,iron,metal,.052)
     block(0,.188,.424,.353,.219,.03,rubber,matte,.049)
     for(const s of both){
       block(s*.402,.356,.173,.712,.211,.421,black,matte,.023)
       block(s*.402,.341,.152,.68,.218,.058,iron,metal,.022)
       block(s*.402,.125,.113,.412,.226,.037,deep,0,.018)
       block(s*.402,.105,.073,.235,.229,.021,rubber,matte,.014)
       block(s*.402,.097,.036,.222,.231,.009,steel,metal,.008)
       block(s*.402,.329,.181,.172,.241,.044,rubber,matte,.024)
       block(s*.402,.317,.157,.147,.247,.027,steel,metal,.019)
       block(s*.402,.305,.132,.124,.25,.021,black,0,.014)
       block(0,s*.286+.008,.617,.014,.194,.009,gold,0)
       block(s*.144,.382,.082,.076,.074,.124,iron,metal,.014)
       for(const j of both){
         block(s*.539,j*.235+.069,.086,.136,.21,.365,black,matte,.019)
         screw(s*.535,j*.235,.216,.016)
         screw(s*.399,j*.182-.049,.228,.014)
         screw(s*.274,j*.183,.208)
         screw(s*.184,j*.135,.222,.007)
       }
       for(let i=0;i<9;i++)block(s*.54,.105-i*.025,.062,.013,.201,.015,rubber,matte,.004)
       for(let i=0;i<5;i++)block(s*.151,.114-i*.046,.032,.023,.223,.014,copper,metal,.004)
     }
     pipe([[-.14,.356,.012],[-.139,.421,.012],[-.099,.431,.012],[.109,.431,.012],[.14,.419,.012],[.14,.356,.012]],.021,steel)
     block(0,.458,.237,.061,.045,.067,black,matte,.015)
     for(let i=-5;i<=5;i++)block(i*.019,.458,.006,.062,.05,.012,enamel,0,.001)
     for(let i=-6;i<=6;i++)block(i*.017,.033,.006,.055,.223,.013,gold,metal)
     block(0,-.198,.48,.058,.224,.029,blue,0,.008)
     disc(-.25,.106,.023,.214,.014,steel)
   })
   stamp(root,0,-.228,.226,.456,.05,'ARGOS   /   TRANSPORTE')
   stamp(root,0,.123,.232,.206,.06,'Q – 17','#09202c','#f6af41')
   const key=make(root,0,0,.224,({block})=>{
     block(0,.083,.223,.166,.01,.012,0x18656a,0,.024)
     for(const s of both)for(let i=-5;i<=5;i++)block(.017*i,.061*s+.008,.007,.016,.016,.011,gold,metal)
     block(0,.056,.143,.112,.022,.013,rubber,matte,.009)
     block(0,.046,.105,.092,.027,.009,copper,metal,.004)
     block(0,.041,.096,.082,.031,.009,0x285878,metal,.003)
     for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)block(i*.028,.01+j*.023,.024,.019,.033,.004,0x8cdde7,metal,.002)
   })
   const slides=both.map((s,i)=>{
     const lever=make(root,s*.4,.193,.253,({block,disc},screw)=>{
       block(0,.112,.122,.123,.021,.039,gold,metal,.014)
       block(0,.091,.081,.044,.024,.012,rubber,matte,.007)
       for(let j=0;j<3;j++)block(0,.039-.011*j,.086,.005,.026,.009,black,0)
       for(const j of both)screw(.048*j,.008,.024,.007)
     })
     const latch=led(lever,0,.068,.028,.059,.023)
     const bar=make(root,s*.4,-.076,.235,({block})=>{
       block(0,.052,.093,.084,.021,.021,steel,metal,.013)
       for(let j=0;j<3;j++)block(0,.037-.018*j,.071,.01,.026,.007,black,0,.002)
     })
     stamp(root,s*.4,-.174,.235,.083,.048,i?'B':'A')
     return {lever,latch,bar}
   })
   // Bandeja de ingreso en comisaría. El recibo sale cuando el procesador
   // llega al lector y el sello se conserva durante la firma.
   const drawer=job==='deliver'?make(root,0,0,0,({block},screw)=>{
     block(0,.107,.557,.213,.014,.072,black,matte,.024)
     block(0,.089,.524,.178,.028,.029,iron,metal,.019)
     block(0,.08,.474,.16,.031,.011,ivory,0,.011)
     for(const s of both)screw(.248*s,0,.032)
     for(let i=0;i<15;i++)block(-.216+i*.008,.048,.003+.001*(i%3),.085,.034,.004,rubber,matte)
   }):null
   if(drawer)stamp(drawer,.059,0,.038,.292,.087,'04   /   7C-41','#102430','#d6e6e4')
   const scan=led(root,0,0,.267,.255,.006)
   const badge=stamp(root,0,-.103,.232,.213,.043,'7C - 41','#95fff1')
   update=(g,dt,clear,end)=>{
     const turn=g.caseTurn
     const draw=job==='case',sent=job==='deliver'&&g.signed>0
     const reach=g.reduced?0:(1-ease(g.actionTime/.32))
     root.position.set(0,1.58-.41*reach-1.72*end,-2.26-.15*reach+end*(draw?.57:-.49))
     root.rotation.set(-.16*reach+.18*end,turn,0)
     if(drawer){
       if(sent&&!g.reduced)root.rotation.y*=1-ease((g.actionTime-g.lastAction.at)/.28)
       drawer.visible=!!sent
       const pull=sent&&!g.reduced&&!clear?ease((g.actionTime-g.lastAction.at)/.29):1
       drawer.position.set(0,-.17-.19*pull,.279)
       drawer.rotation.x=-.077*pull
     }
     const h=g.signed?1:g.hold/.92
     for(let i=0;i<2;i++){
       const {lever,latch,bar}=slides[i]
       const open=job!=='locks'||g.signed>i
       const age=g.actionTime+g.transition-(g.lastAction?.at??0)
       const phase=open?job==='locks'&&!g.reduced&&g.lastAction?.k===i?1-(1-.74*g.lastAction.stroke)*(1-seat(age*1.42)):1:0
       const pressed=!open&&g.focus===i&&g.signed===i?ease(g.focusTime/.115):0
       const pull=g.pull?.k===i?g.pull.value:0
       lever.rotation.x=phase*1.91+(g.reduced?0:pressed*(.09+.23*g.hold/.92+1.23*pull))
       bar.position.y=-.076+(phase+(g.reduced?0:.75*pull))*.134
       latch.material.color.setHex(open?0x80ffc3:pressed?0xceffff:0xffb226)
       latch.material.color.multiplyScalar(open?.51:1.92+pressed)
     }
     key.position.z=.224+(g.reduced?0:(sent?-.022:job==='locks'?0:.021*h))
     scan.visible=job!=='locks'&&!sent&&g.hold>0
     scan.position.y=g.reduced?-.088:.103-.201*h
     badge.material.color.setScalar(sent?2.4:1)
   }
 } else if(job==='brake'){
   const [valve,cy]=point(585.6,477),[cx]=point(979.2,477)
   make(root,0,cy,-.122,({block,disc,pipe},screw)=>{
     block(0,.537,2.296,1.07,-.035,.175,black,matte,.083,.022)
     block(0,.511,2.239,1.023,-.019,.075,iron,metal,.071,.016)
     block(0,.482,2.185,.965,0,.038,deep,0,.056)
     for(const s of both)for(const j of both)screw(s*1.039,j*.427,.012,.018)
     for(const s of both){
       pipe([[valve,s*.495,.06],[valve,s*.31,.06],[valve,s*.17,.07]],.041,copper)
       block(valve,s*.344+.038,.127,.076,.117,.099,iron,metal,.01)
       for(const y of [.306,.374])block(valve,s*y+.008,.123,.016,.117,.092,gold,metal)
     }
     for(let i=0;i<6;i++)block(-.182,.299-.052*i,.174,.03,.016,.027,black,matte,.007)
     for(let i=0;i<3;i++)block(-.186,-.103-.045*i,.138,.018,.014,.021,copper,metal,.004)
     disc(valve,0,.296,.039,.035,rubber,matte,48)
     disc(valve,0,.261,.052,.029,iron,metal,48)
     disc(valve,0,.209,.057,.029,black,matte,48)
     disc(valve,0,.116,.099,.058,copper)
     for(const [r,z,c,k] of [[.481,.041,black,2],[.46,.069,steel,1],[.445,.078,iron,1],[.429,.086,black,2],[.411,.093,deep,0]]){
       disc(cx,0,r,z,.04,c,k,72)
     }
     for(let i=0;i<8;i++)screw(cx+.439*Math.sin(i*pi/4),.439*Math.cos(i*pi/4),.091)
     block(cx,-.096,.382,.112,.119,.031,rubber,matte,.022)
   })
   const rotor=make(root,valve,cy,0,({disc,pipe,block},screw)=>{
     const rim=(a,r=.219)=>[r*Math.cos(a),r*Math.sin(a),-.006]
     pipe(Array.from({length:16},(_,i)=>rim(i*pi/8)),.027,0xf18420,0,true)
     for(let j=0;j<6;j++){
       const a=j*pi/3
       pipe([rim(a,.031),rim(a-.081,.12),rim(a)],.016,0xef7624,0)
       screw(.096*Math.cos(a),.096*Math.sin(a),.014,.007)
     }
     disc(0,0,.066,.023,.066,gold)
     screw(0,0,.034,.032)
     block(0,.248,.034,.059,.021,.051,ivory,0,.005)
   })
   stamp(root,-.184,cy-.315,-.086,.251,.066,'V–06')
   stamp(root,cx,cy-.319,-.014,.33,.057,'NEUMÁTICO','#a6cbcf')
   const needle=make(root,cx,cy,0,({disc,slab},screw)=>{
     slab([[-.083,-.024],[.318,-.006],[.346,0],[.318,.006],[-.083,.024]],.005,.014,0xe96927,0)
     disc(0,0,.043,.011,.027,steel)
     screw(0,0,.014,.017)
   })
   const beam=led(needle,.17,0,.006,.318,.009,0xffc564)
   const gap=led(root,-.181,cy-.075,-.088,.152,.016)
   update=(g,dt,clear,end)=>{
     root.position.set(0,1.58-.85*end,-2.26)
     const open=g.signed>0
     const turn=open?g.reduced||g.signed>1?1:seat((g.actionTime-g.lastAction.at)*.82):0
     rotor.rotation.z=-turn*2.17-(g.reduced?0:.29*g.hold/.92*Number(!open))
     const p=g.targets()[1]
     needle.rotation.z=Math.atan2(477-p.y*900,1600*p.x-979.2)
     beam.material.color.setHex(open?0x75fff2:0xffad4e)
     gap.material.color.setHex(open?0x99ffcc:0xff5b42)
   }
 }else if(job==='board'){
   const [,cy]=point(800,.552*900)
   make(root,0,cy,-.15,({block,pipe},screw)=>{
     block(0,.294,2.47,.588,.031,.089,black,matte,.072,.018)
     block(0,.271,2.413,.542,.048,.038,iron,metal,.058)
     block(0,.249,2.367,.498,.055,.044,deep,0,.044)
     block(0,.142,2.184,.278,.071,.026,rubber,matte,.019)
     for(const s of both){
       pipe([[-1.072,.081*s,.11],[1.072,.081*s,.11]],.024,steel)
       block(s*1.077,.199,.087,.396,.144,.093,gold,0,.018)
       for(const j of both)screw(s*1.077,j*.154,.148,.015)
     }
     for(let i=-28;i<=28;i++)block(.036*i,.214,.005,i%4?.023:.052,.068,.011,ivory)
   })
   const guide=new T.Group();root.add(guide)
   make(guide,0,0,0,({disc,block},screw)=>{
     block(0,.147,.314,.294,.003,.09,black,matte,.029)
     block(0,.127,.283,.254,.017,.061,blue,metal,.025)
     disc(0,0,.097,.032,.023,black)
     disc(0,0,.067,.045,.026,copper)
     for(const j of both)for(const s of both)screw(.112*s,.098*j,.029)
   })
   const jaws=both.map(s=>{
     const pad=make(guide,0,0,.035,({block})=>{
       block(0,.101,.047,.202,.032,.039,gold,0,.008)
       for(let j=-2;j<=2;j++)block(s*.02,.033*j+.007,.018,.014,.035,.021,steel)
     })
     led(pad,0,0,.035,.009,.138)
     return pad
   })
   for(const s of both)stamp(root,.956*s,cy+.013,-.063,.081,.064,s>0?'B':'A')
   update=(g,dt,clear,end)=>{
     root.position.set(0,1.58-.92*end,-2.26)
     const p=g.targets()[0]
     guide.position.set(...point(p.x*1600,p.y*900),0)
     jaws.forEach((j,i)=>j.position.x=both[i]*(.158-.111*ease(clear?1:g.hold/.92)))
   }
 } else if(job==='off'){
   const y=point(800,585)[1]
   make(root,0,y,-.064,({block,disc,pipe},screw)=>{
     block(0,.163,.991,.326,-.011,.117,rubber,matte,.049)
     block(0,.145,.947,.29,.005,.048,iron,metal,.036,.009)
     block(0,.127,.901,.254,.015,.031,black,0,.024)
     block(0,.072,.673,.144,.026,.029,rubber,matte,.039)
     pipe([[-.28,0,.037],[.28,0,.037]],.024,steel)
     for(const s of both){
       block(s*.365,.084,.059,.168,.061,.055,gold,0,.011)
       for(const j of both)screw(s*.412,j*.094,.03,.013)
       disc(.281*s,0,.055,.067,.022,iron)
     }
     for(let i=-6;i<=6;i++)block(.046*i,.11,.017,.02,.024,.012,ivory)
   })
   const catchBar=make(root,0,y,0,({block,disc},screw)=>{
     block(0,.094,.264,.188,.013,.059,steel,metal,.032)
     block(0,.082,.243,.164,.019,.014,0xe14f23,0,.022)
     for(const s of both)screw(.093*s,0,.022,.013)
     disc(0,0,.066,.024,.009,black,matte)
   })
   const safe=led(catchBar,0,0,.029,.024,.094)
   const lamp=led(root,0,y-.103,-.037,.515,.013)
   update=(g,dt,clear,end)=>{
     root.position.set(0,1.58-.68*end,-2.26)
     const free=g.signed>0
     const d=free?g.reduced||clear?1:seat(g.actionTime-g.lastAction.at):g.reduced?0:.29*g.hold/.92
     catchBar.position.x=d*.236
     safe.rotation.z=d*pi*.5
     lamp.material.color.setHex(free?0x62ffbd:0xff9328)
   }
 }else{
   // Repetidor. El cabezal y su barrido están en el mismo plano del blanco.
   make(root,0,-.025,-.123,({disc,pipe,block},screw)=>{
     for(const [r,z,c] of [[.621,.031,black],[.596,.071,iron],[.571,.082,black],[.546,.096,deep]])disc(0,0,r,z,.04,c,0,80)
     for(let i=0;i<12;i++){
       const a=i*pi/6
       screw(.579*Math.sin(a),.579*Math.cos(a),.092,.011)
     }
     for(let i=0;i<3;i++){
       const r=.151+.172*i
       pipe(Array.from({length:24},(_,j)=>[r*Math.cos(j*pi/12),r*Math.sin(j*pi/12),.102]),.004,iron,1,true)
     }
     disc(0,0,.06,.118,.026,copper)
     block(0,.065,.032,.13,.122,.039,iron)
   })
   const sweep=make(root,0,-.025,0,({disc,block})=>{
     block(.219,.013,.438,.026,.009,.036,steel,metal,.004)
     disc(0,0,.034,.023,.029,gold,metal)
   })
   led(sweep,.246,0,.014,.47,.008)
   update=(g,dt,clear,end)=>{
     root.position.set(0,1.58-.91*end,-2.26)
     const p=g.targets()[0]
     sweep.rotation.z=Math.atan2(459-p.y*900,p.x*1600-800)
   }
 }
 return {root,update(g,dt){
   const clear=g.phase==='clear'
   const k=clear?(g.reduced?1:ease((g.transition-(casework?.22:.079))/(casework?.53:.283))):0
   root.visible=(g.phase==='task'||clear)&&k<1
   if(!root.visible)return
   update(g,dt,clear,k)
   if(!casework&&!g.reduced)root.position.y-=.64*(1-ease(g.actionTime/.23))
 },dispose(){
   for(const p of parts)p.dispose()
   for(const m of extras){m.material.map?.dispose();m.geometry.dispose();m.material.dispose()}
   root.removeFromParent()
 }}
}
