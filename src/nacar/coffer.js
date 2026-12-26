import * as T from 'three'
import {random} from './geometry.js'
import {Metalwork,wood,bronze,rust,steel,matte} from './metalwork.js'

const {sin,cos,PI}=Math
const brass=bronze(0xc59a51),rim=bronze(0xf3c474),fitting=bronze(0x875f37),
  tarnish=bronze(0x64492c),cavity=matte(0x100e0c),board=wood(0x7e4224),
  dark=rust(0x332c29),iron=rust(0x685448),worn=rust(0x9c7550)
export const hingeY=1.025,hingeZ=-.73,eyeY=1.043,eyeZ=.915

function stud(g,x,y,z,r=.022){
  g.disc(x,y,z,r*1.21,.008,tarnish,12)
  g.oval(x,y,z+.004,r,r,r*.56,brass,10,6)
}
function staves(g){
  // Real, open-backed barrel lid. Inner and outer boards share the hinge.
  const arc=(x,w,a,b,low,high,c,steps)=>{
    const edge=(u,r,theta)=>[x+(u-.5)*w,1.089+(.553+r)*sin(theta),(.703+r)*cos(theta),c]
    for(const r of [low,high])
      g.patch(1,steps,(u,v)=>edge(u,r,a+(b-a)*v),false)
    for(const u of [0,1])
      g.patch(1,steps,(s,v)=>edge(u,low+s*(high-low),a+(b-a)*v),false)
    for(const angle of [a,b])
      g.patch(1,1,(u,v)=>edge(u,low+v*(high-low),angle),false)
  }
  arc(0,2.29,0,PI,-.074,-.053,cavity,32)
  for(let i=0;i<13;i++){
    const a=i*PI/13,b=(i+1)*PI/13
    arc(0,2.31,a+.009,b-.009,-.078,.002+.002*sin(29*i),wood(0x9a4d28,.97+.1*sin(7*i)),4)
  }
  for(const side of [-1,1]){
    // End grain and a pair of iron-bound hoops with rolled brass lips.
    g.patch(30,1,(u,v)=>[side*1.16,1.089+.554*sin(PI*u)*v,.701*cos(PI*u)*v,board],false)
    for(const center of [side*1.113,side*.782]){
      arc(center,.139,0,PI,-.087,.028,fitting,38)
      for(const off of [-.062,.062])arc(center+off,.014,0,PI,.023,.039,rim,38)
      arc(center,.062,0,PI,.025,.03,brass,38)
      for(let i=0;i<10;i++){
        const a=(i+.5)*PI/10
        g.at(center,1.089+.583*sin(a),.734*cos(a),-a,0,0,()=>stud(g,0,0,0,.024))
      }
    }
  }
  arc(0,.083,0,PI,-.08,.015,tarnish,32)
}
function shell(g,x,y,z,size,paint,lip){
  // Embossed fan from the game's seal.
  g.at(x,y,z,0,0,0,()=>{
    for(let i=-5;i<=5;i++){
      const angle=i*.18
      const length=1-.011*i*i
      g.at(0,0,0,0,0,angle,()=>{
        g.tube([[0,0,0,.019],[0,.62*length,.086,.061,.12],[0,.94*length,.08,.083,.121],
          [0,length,.069,.053,.06],[0,length+.021,.063,.001]],i%2?paint:lip,10)
      })
    }
    g.plate(0,0,.049,.51,.127,.13,.055,lip)
  },size)
}
function growth(g,x,y,z,w,n,seed){
  const rand=random(seed)
  for(let i=0;i<n;i++){
    const r=(.009+.034*rand()**2)*w,phi=2.4*i
    const q=Math.sqrt(i)*.05*w
    const px=x+cos(phi)*q,py=y+.63*sin(phi)*q
    const shell=matte(0xc5bda0,.52+.56*rand())
    g.at(px,py,z,-rand()*.51,rand()*.45-.225,phi,()=>{
      g.tube([[0,0,-.02,1.16*r],[0,0,.42*r,.88*r],[0,0,1.25*r,.55*r],
        [0,0,1.21*r,.36*r],[0,0,.53*r,.3*r]],shell,7,[0,1,0])
      g.disc(0,0,.55*r,.36*r,.002,cavity,8)
    })
  }
}
export function casket(root,material){
  const rand=random(2984)
  const g=new Metalwork(),lid=new Metalwork()
  const hinge=new T.Group()
  hinge.position.set(0,hingeY,hingeZ)
  root.add(hinge)
  g.plate(0,.116,0,2.31,.16,1.39,.035,board)
  for(const side of [-1,1]){
    g.at(0,0,0,0,side<0?PI:0,0,()=>{
      g.plate(0,.54,.626,2.31,.89,.047,.026,cavity)
      for(let i=0;i<5;i++)
        g.plate(0,.199+i*.172,.669,2.31,.17,.071,.014,wood(0x884120,.87+.24*rand()))
      for(const y of [.115,.967])g.plate(0,y,.708,2.368,.092,.074,.022,fitting)
      for(const y of [.073,.16,.932,1.008])g.plate(0,y,.75,2.39,.019,.027,.009,rim)
      lid.plate(0,1.066,.695,2.362,.074,.118,.013,brass)
      lid.plate(0,1.098,.757,2.369,.017,.016,.007,rim)
      for(let i=-4;i<=4;i++)if(i)stud(lid,i*.247,1.065,.756,.016)
      for(const s of [-1,1]){
        for(const x of [s*1.113,s*.782]){
          g.plate(x,.551,.718,.144,.92,.053,.022,tarnish)
          g.plate(x,.55,.749,.118,.92,.029,.012,fitting)
          g.plate(x,.55,.766,.064,.903,.012,.006,brass)
          for(const k of [-1,1])g.plate(x+.062*k,.549,.765,.011,.899,.014,.004,rim)
          for(const h of [.132,.336,.546,.755,.969])stud(g,x,h,.777,.023)
        }
        // Wrought corner braces follow the outer edge of the end boards.
        for(const h of [.285,.797]){
          g.plate(s*.95,h,.716,.43,.074,.045,.025,brass)
          stud(g,s*.948,h,.743,.019)
        }
      }
    })
    g.at(side*1.116,0,0,0,side*PI/2,0,()=>{
      for(let i=0;i<5;i++)g.plate(0,.199+i*.172,0,1.35,.17,.086,.017,wood(0x784023,.96+.14*rand()))
      for(const y of [.119,.968])g.plate(0,y,.038,1.44,.107,.06,.02,fitting)
      for(const sign of [-1,1]){
        g.plate(sign*.649,.54,.043,.145,.97,.067,.022,fitting)
        for(const y of [.14,.51,.94])stud(g,sign*.649,y,.083)
        g.disc(sign*.251,.687,.076,.098,.066,brass)
        g.disc(sign*.251,.687,.15,.043,.13,tarnish)
      }
      g.tube([[-.25,.69,.174,.025],[-.255,.56,.23,.039],[-.227,.47,.258,.04],
        [-.175,.415,.27,.04],[0,.401,.27,.05],[.175,.415,.27,.04],[.227,.47,.258,.04],
        [.255,.56,.23,.039],[.25,.69,.174,.025]],brass,12)
    })
    g.plate(side*.78,.974,-.707,.19,.226,.095,.022,brass)
    g.tube([[side*.653,hingeY,hingeZ,.047],[side*.952,hingeY,hingeZ,.047]],brass,16)
    // Small escutcheons and scallops flank the main clasp.
    g.disc(side*.509,.558,.709,.144,.024,tarnish,36)
    g.rim(side*.509,.558,.726,.131,.012,brass)
    shell(g,side*.509,.487,.726,.164,brass,rim)
    for(const y of [.206,.884]){
      for(const x of [.263,.673])stud(g,x*side,y,.713,.013)
    }
  }
  staves(lid)
  // Hasp and its fixed eye meet at the lid seam. The lifting strap stays on the lid.
  g.plate(0,.622,.742,.196,.709,.076,.053,brass,.017)
  g.plate(0,.603,.784,.14,.576,.019,.038,fitting)
  for(const y of [.347,.434,.88])stud(g,0,y,.81,.021)
  lid.plate(0,1.143,.743,.302,.194,.098,.056,brass,.021)
  lid.plate(0,1.208,.713,.243,.197,.089,.059,fitting)
  lid.tube([[-.175,1.19,.795,.039],[.175,1.19,.795,.039]],tarnish,16)
  for(const x of [-.122,0,.122])lid.tube([[x-.048,1.19,.795,.049],[x+.048,1.19,.795,.049]],brass,16)
  for(const x of [-.105,.105])stud(lid,x,1.116,.802,.02)
  lid.tube([[-.049,1.109,.785,.026],[-.049,1.114,.906,.028],[-.033,1.097,.956,.028],
    [0,1.082,.97,.028],[.033,1.097,.956,.028],[.049,1.114,.906,.028],[.049,1.109,.785,.026]],fitting,14)
  shell(lid,0,1.253,.71,.217,brass,rim)
  for(const [x,y,z,w,n] of [[-.996,.175,.752,1.02,23],[.93,.842,.725,.81,17],[-.693,.735,.749,.57,6],
    [.763,.23,.775,.89,16],[-.4,.165,.732,.73,9],[.306,.2,.726,.64,8]])
    growth(g,x,y,z,w,n,Math.floor(371*x+623*y))
  growth(lid,-.765,1.167,.732,.73,13,763)
  g.mesh(root,material)
  lid.mesh(hinge,material).position.set(0,-hingeY,-hingeZ)
  return hinge
}

// Local coordinates are measured from the contact point inside the shackle.
export function padlock(root,mat){
  const g=new Metalwork(),hoop=new Metalwork(),lock=new T.Group()
  root.add(lock)
  g.plate(0,-.263,0,.472,.347,.185,.062,dark,.028)
  g.plate(0,-.264,.079,.458,.327,.077,.053,iron,.024)
  g.plate(0,-.265,.114,.411,.277,.026,.044,worn,.011)
  for(const side of [-1,1]){
    g.plate(0,-.266+side*.142,.013,.479,.036,.206,.017,iron,.01)
    for(const h of [-.166,-.36]){
      g.disc(.16*side,h,.129,.024,.011,dark,16)
      g.oval(.16*side,h,.133,.017,.017,.01,worn,12,7)
    }
    g.tube([[.143*side,-.118,0,.063],[.143*side,-.088,0,.062],
      [.143*side,-.072,0,.055],[.143*side,-.072,0,.043]],worn,22)
    g.tube([[.143*side,-.078,0,.044],[.143*side,-.077,0,.0001]],cavity,22)
  }
  // Deep shadow inside a raised, corroded keyway.
  g.disc(0,-.26,.127,.103,.03,dark,42)
  g.rim(0,-.26,.146,.092,.009,worn,42)
  g.disc(0,-.26,.145,.081,.026,worn,38)
  g.disc(0,-.239,.159,.036,.008,cavity,26)
  g.face([[-.015,-.24,.163],[.015,-.24,.163],[.027,-.315,.163],[-.027,-.315,.163]],cavity)
  const rand=random(1754)
  for(let i=0;i<85;i++){
    const x=(rand()-.5)*.398,y=-.266+.23*(rand()-.5)
    if(Math.hypot(x,y+.26)<.101)continue
    const w=.002+.011*rand()**3
    g.oval(x,y,.127,w*1.6,w,w*.44,rand()>.58?rust(0x892809):dark,6,4)
  }
  const path=[[-.143,-.152,0,.035],[-.143,-.008,0,.036]]
  for(let i=0;i<=30;i++){
    const a=PI*(1-i/30)
    path.push([.143*cos(a),.119*sin(a),0,.036+.0012*sin(51*a)])
  }
  path.push([.143,-.116,0,.036],[.143,-.117,0,.024],[.143,-.147,0,.024],[.143,-.151,0,.001])
  hoop.tube(path,(t,s)=>s>.31&&s<.76?worn:iron,22)
  const bow=hoop.mesh(lock,mat)
  const body=g.mesh(lock,mat)
  return {lock,body,bow}
}

export function crowbar(root,mat){
  const g=new Metalwork(),shaft=new T.Group()
  root.add(shaft)
  const face=steel(0xa6c6d0),bar=steel(0x61768b),wrap=matte(0x172c3b),paint=matte(0xff9b16)
  for(const sign of [-1,1]){
    g.tube([[-.178,sign*.019,-.042,.004,.013],[-.141,sign*.019,-.058,.009,.017],
      [-.086,sign*.019,-.063,.013,.017],[-.034,sign*.018,-.056,.019,.017],
      [.006,sign*.018,-.037,.018,.019],[.016,sign*.016,-.006,.023,.021]],face,10,[0,1,0])
  }
  g.tube([[.015,0,-.026,.033],[.018,0,.016,.038],[.035,0,.075,.042],
    [.072,0,.113,.043],[.137,0,.135,.04],[.416,0,.248,.039],[.735,0,.377,.04]],
    (v,s)=>s<.16||s>.78?face:bar,8,[0,1,0])
  g.at(.276,0,.191,0,-.384,0,()=>{
    g.tube([[-.063,0,0,.041],[.067,0,0,.041]],wrap,10)
    for(const a of [-.051,-.008,.035])g.tube([[a,0,0,.042],[a+.021,0,0,.042]],paint,10)
  })
  g.at(.416,0,.248,0,-.384,0,()=>{
    const cuff=(a,b,r,c)=>g.tube([[a,0,0,r],[b,0,0,r]],c,18)
    cuff(.005,.373,.052,wrap)
    for(let i=0;i<18;i++)cuff(.017+i*.02,.024+i*.02,.054,matte(0x344552))
    for(const a of [.015,.056,.312,.338])cuff(a,a+.018,.056,paint)
    for(const a of [.004,.361])cuff(a,a+.02,.058,bar)
    g.oval(.378,0,0,.024,.057,.057,wrap)
    // The right glove closes around the grip. Keep the wrist and sleeve in
    // the shaft's local frame so there is no slip when the lever tips.
    const neoprene=matte(0x134059),seam=matte(0x092231),teal=matte(0x197086)
    g.oval(.201,-.048,.081,.137,.107,.071,neoprene,24,14)
    const path=[[.211,-.066,.072,.084],[.227,-.092,.091,.109],[.27,-.163,.146,.105],
      [.292,-.189,.173,.111],[.296,-.193,.177,.114],[.314,-.222,.201,.116],
      [.317,-.226,.204,.116],[.353,-.29,.253,.128],[.364,-.31,.27,.128],[.71,-.88,.69,.216]]
    g.tube(path,(_,s,j)=>j===4||j===5?paint:j>=6&&j<=8?seam:neoprene,24,[1,0,0])
    for(let i=0;i<4;i++){
      const x=.106+.061*i,r=.034-i*.0015,u=.93+.097*sin(i)
      const line=[[-.066,.063,.9],[-.003,.092,1.14],[.048,.083,1.03],[.077,.047,.93],
        [.08,.004,.92],[.073,-.031,.91],[.048,-.058,.83],[.009,-.065,.66],[.002,-.064,.22]]
      const path=line.map(([y,z,w],j)=>[x+.007*cos(j*.5+i),u*y,z,w*r])
      g.tube(path,(t,s,j)=>j<3?neoprene:j===5?seam:teal,14,[1,0,0])
      g.tube([[x-.022,.036,.093,.004],[x-.012,.039,.111,.004],
        [x+.01,.039,.116,.004],[x+.023,.036,.094,.004]],seam,7)
    }
    g.tube([[.208,-.124,.11,.049],[.146,-.096,.096,.053],[.096,-.065,.072,.047],
      [.058,-.041,.033,.042],[.047,-.019,-.007,.037],[.046,-.004,-.017,.015]],teal,15,[0,1,0])
    g.at(.183,-.042,.172,.10,-.08,.08,()=>{
      g.oval(0,0,0,.082,.055,.019,matte(0x144c62),28,12)
      for(let i=-1;i<=1;i++){
        const x=i*.026
        g.tube([[x-.011,-.019,.019,.005],[x+.006,.002,.022,.005],[x-.011,.024,.019,.005]],paint,7)
      }
    })
  })
  g.mesh(shaft,mat)
  return shaft
}
