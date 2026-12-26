import {random,mul,tint,TAU} from './geometry.js'
const {sin,cos,abs,PI}=Math
const ochres=[0xbd875f,0x8e754d,0x808a58,0x8c5359,0xcd7557,0x878f83,0x529882,0xb75a62]
// The limestone is continuous across the span. Colonies are rooted on that
// same parametric surface so the overhang reads as a single eroded outcrop.
export function arch(g,id,mark){
  const rand=random(1209+id*347)
  const h=id===4?11.4:id===2?10.35:10.88
  const width=id===4?10.3:9.48
  const skew=sin(id*24)*.69
  function shelf(t,b){
    const a=(t*1.1-.05)*PI,u=cos(a),v=sin(a),k=sin(b),l=cos(b)
    const z=-7.1+.98*sin(a*3.22+id)+.73*sin(a*4.12+3*id)
    const ledge=sin(14*a+id+.46*cos(3*b))*.28+.28*cos(6*a+id)
    const cut=abs(sin(24*a+1.6*cos(2*b)+.65*id))**.32
    const fold=.12*sin(39*a-5*b)+.093*cos(17*b-48*a)+.06*sin(94*a+13*b)
    const r=2.55-.31*v+ledge+fold+.61*(cut-.58)+.21*cos(4*b+8*a)
    const x=width*u+skew*v*v+l*r*u
    const y=-4.05+h*v+.37*sin(3.4*a+id)+r*l*v
    return [x,y,z+k*r*1.13+.14*l,Math.max(.3,.65+.24*cut+.25*fold+.19*v*l)]
  }
  g.patch(36,138,(s,t)=>{
    const [x,y,z,f]=shelf(t,s*TAU)
    const algae=.54+.17*sin(x*3+y+id)+.23*cos(y*1.7+z)
    return [x,y,z,[f*(.37+algae*.22),f*(.45+algae*.14),f*(.49+algae*.07)]]
  })
  // Knobs of hard coral, clumps of algae and darker mineral inclusions.
  for(let j=0;j<430;j++){
    const a=.04+rand()*.92,b=rand()<.45?PI+rand()-.5:rand()*PI
    const [x,y,z]=shelf(a,b),radius=.07+rand()**2*.38
    const c=tint(ochres[Math.floor(rand()*ochres.length)],.65+rand()*.54)
    const count=1+Math.floor(rand()*4)
    for(let m=0;m<count;m++){
      const r=radius*(.5+.6*rand())
      g.oval(x+radius*(rand()-.5)*1.67,y+radius*(rand()-.5)*1.46,z+radius*(rand()-.41),
        r,r*(.71+rand()*.5),r,mul(c,.86+rand()*.31),7,4)
    }
  }
  mark(1)
}

// A single porous colony forms multiple flared, irregular chimneys. The
// section folds back into each opening through a pale lip and dark lumen.
export function sponge(g,x,y,z,size,c,rand){
  const n=4+Math.floor(5*rand()),tilt=rand()*.42-.21
  g.oval(x,y+.13*size,z,.42*size,.29*size,.39*size,mul(c,.58),11,6)
  const wall=[0,.19,.38,.61,.8,.926,.982,1,.972,.899,.67,.37]
  const taper=[1.04,1.11,1,.96,.95,.87,.77,.595,.438,.419,.34,.025]
  const tone=[.39,.68,.85,.91,1.02,1.05,1.12,1.31,.84,.4,.125,.027]
  for(let i=0;i<n;i++){
    const a=2.4*i+rand()*.34,r=(.119+rand()*.066)*size
    const dist=size*(.066+.102*Math.sqrt(i))
    const h=(.64+rand()*.85-.027*i)*size,u=sin(a),v=cos(a)
    const lean=.04+.25*rand(),phase=rand()*TAU,shade=.9+.34*rand()
    g.patch(13,wall.length-1,(s,t,k,j)=>{
      const w=s*TAU,q=wall[j]
      const swell=1+.047*sin(4*w+phase+q*3)+.067*sin(7*w-phase-q*5)+.094*sin(3*w+q*8)
      const b=r*taper[j]*swell,arc=h*(q*lean+.051*sin(q*3.1+phase))
      const ripple=r*(.126*sin(w*2+phase)+.064*sin(w*5+q*3)+.33*sin(w+a))
      const edge=j===6||j===7
      const color=mul(c,tone[j]*shade*(.91+.09*sin(w*6+q*3)))
      return [x+u*(dist+arc)+tilt*h*q+b*cos(w),y+h*q+ripple*q,
        z+v*(dist+arc)+b*sin(w),edge?color.map(f=>f*.78+.22):color]
    })
  }
}

// Reticulate branching sea fans. Tips taper and twist out of the colony plane.
export function gorgonian(g,x,y,z,size,rand){
  const angle=rand()*1.76-.88,co=cos(angle),si=sin(angle)
  const c=tint([0xe26856,0xc88352,0xe17293,0xd24939,0xe3ab63,0xbd609f,0xf0b677][Math.floor(rand()*7)])
  const twist=(rand()-.5)*.57,bias=rand()*.52-.26,scale=.72+.33*rand()
  const phase=TAU*rand(),nodes=[]
  const fine=random((x*241175+y*11187+z*200221)|0)
  const point=(u,v,r)=>{
    const w=.14*sin(u*3.7+v*3.1+phase)+.065*sin(v*7+phase)+twist*v*v
    // When shells grow in the current the whole fan bows away from the rock.
    const a=(u+bias*v+.061*(sin(6*v+phase)-sin(phase)))*scale
    return [x+size*(a*co+w*si),y+v*size,z+size*(a*si-w*co),size*r]
  }
  function limb(u,v,length,a,r,n){
    const mid=a*.69+rand()*.63-.315
    const ex=u+.5*length*(sin(a)+sin(mid)),ey=v+.5*length*(cos(a)+cos(mid))
    const bend=(rand()-.5)*.31*length
    const path=[]
    const steps=n>1?4:3
    const wobble=(fine()-.5)*.11*length
    for(let i=0;i<=steps;i++){
      const t=i/steps,arc=sin(PI*t)*bend+wobble*sin(2*PI*t)
      const thickness=r*(1-(n?.29:.69)*t)*(.98+.096*sin(i*2.4+ex))
      path.push(point(u+(ex-u)*t+arc*cos(a),v+(ey-v)*t-arc*sin(a),thickness))
    }
    const tipTone=.81+fine()*.27
    g.tube(path,(t,s)=>mul(c,(.47+.3*ey+.051*sin(15*s+u)+.43*t)*tipTone),n>1?6:4)
    if(n===1||n===0&&fine()>.7){
      const a=mid+(fine()>.5?.88:-.86),span=length*(.21+.43*fine())
      const base=path[steps-1],dx=size*span*sin(a),dy=size*span*cos(a)
      const rad=size*r*.49
      g.tube([[base[0],base[1],base[2],rad],
        [base[0]+co*dx*.55,base[1]+dy*.52,base[2]+si*dx*.55,rad*.68],
        [base[0]+co*dx,base[1]+dy,base[2]+si*dx,rad*.18]],mul(c,.93+.2*fine()),3)
    }
    // A few lateral anastomoses link neighbouring axes, without closing every gap.
    if(n===1){
      for(let j=nodes.length-1;j>=0;j--){
        const q=nodes[j],d=(q[0]-ex)**2+(q[1]-ey)**2
        if(d<.0021||d>.022||rand()>.49)continue
        g.tube([point(ex,ey,r*.41),point(.5*(ex+q[0]),.5*(ey+q[1])-.02,r*.29),
          point(q[0],q[1],r*.38)],mul(c,.84),4)
        break
      }
      nodes.push([ex,ey])
    }
    if(n){
      const step=.25+rand()*.49
      limb(ex,ey,length*(.6+rand()*.35),mid+step,r*(.6+.24*rand()),n-1)
      limb(ex,ey,length*(.56+rand()*.38),mid-step*.91,r*(.59+.26*rand()),n-1)
      if(n>1&&rand()>.59)limb((ex+u)/2,(ey+v)/2,length*.7,mid+.56,r*.53,1)
    }
  }
  const stems=3+Math.floor(rand()*3)
  for(let b=0;b<stems;b++){
    const branch=(b/(stems-1)-.5)*2.12+.26*rand()-.13
    limb(0,0,.25+rand()*.19,branch,.022+.008*rand(),rand()<.25?3:4)
  }
}

// Radial folds, curved growth fronts and an encrusting common base.
export function plates(g,x,y,z,size,c,rand){
  const n=4+Math.floor(rand()*4),angle=rand()*TAU
  g.oval(x,y+.11*size,z,.38*size,.29*size,.33*size,mul(c,.46),9,6)
  for(let i=0;i<n;i++){
    const a=angle+i*2.4+rand()*.61,w=size*(.32+.34*rand())*(1.1-.045*i)
    const dy=size*(.104*i+.035*rand()),lift=rand()*.21,phase=rand()*TAU
    g.patch(25,7,(s,t,k,j)=>{
      const b=s*TAU
      const extent=[.005,.34,.73,.97,1,.935,.63,.001][j]
      const scallop=.087*sin(b*5+phase)+.068*cos(b*3+phase)+.038*cos(9*b+phase)
      const r=w*extent*(1+scallop+.25*cos(b-a))
      const curl=.08*cos(4*b+phase)+.064*sin(b*6+phase)+lift*cos(b-phase)+.23*extent**2
      const edge=j===4,dy2=w*[-.1,-.059,-.016,.004,.056,.069,.058,.017][j]
      const col=mul(c,[.19,.29,.47,.76,1.22,1.06,.85,.56][j]*(.93+.07*sin(12*b+phase)))
      return [x+r*cos(b)+size*.15*cos(a),y+dy+r*curl+dy2,z+r*sin(b)+size*.15*sin(a),
        edge?col.map(f=>f*.72+.24):col]
    })
  }
}

// Smaller branchlets have a rounded growing tip and share their parent's base.
export function antlers(g,x,y,z,size,c,rand){
  const az=TAU*rand(),co=cos(az),si=sin(az)
  const factor=.91+rand()*.17
  const color=mul(c,factor)
  const buds=random((z*361885+x*38201+y*1121)|0)
  function branch(x,y,z,h,r,a,turn,n,parent=a){
    // Separate the tangent at the junction from the final growth direction.
    // A varying thickness, lateral buds and a pale cap break the repeated Ys.
    const sway=rand()*.44-.22
    const steps=n===0?3:4,curve=(buds()-.5)*.74
    const path=[[x,y,z,r*1.13]]
    let bx=x,by=y,bz=z
    for(let i=1;i<=steps;i++){
      const u=(i-.45)/steps
      const angle=parent+(a-parent)*Math.min(1,u*1.8)+curve*sin(PI*u)
      const du=(h/steps)*sin(angle),dv=(h/steps)*(turn+sway*sin(u*PI))
      bx+=co*du+si*dv;by+=cos(angle)*h/steps;bz+=si*du-co*dv
      path.push([bx,by,bz,r*(1-.28*u+.11*sin(i*2.36+turn*8))])
    }
    if(!n)path.push([bx+.23*r*sin(a)*co,by+.43*r,bz+.23*r*sin(a)*si,r*.53],
      [bx+.3*r*sin(a)*co,by+.62*r,bz+.3*r*sin(a)*si,.016*r])
    const pale=.08+buds()*.23
    g.tube(path,(t,s)=>{
      const tone=mul(color,.59+.39*(3-n+t)/4+.092*cos(s*TAU))
      return !n&&t>.68?tone.map(v=>v+(1-v)*pale):tone
    },n>1?8:6)
    if(n>0||buds()>.57){
      const base=path[1+Math.floor(buds()*(steps-1))],b=a+(buds()<.5?-1:1)*(.52+.7*buds())
      const root=base[3],length=root*(1.25+1.36*buds()),cross=(buds()-.5)*.58
      const dx=length*(sin(b)*co+cross*si),dy=length*cos(b),dz=length*(sin(b)*si-cross*co)
      const nub=(s,k)=>[base[0]+dx*s,base[1]+dy*s+.18*root*s*s,base[2]+dz*s,root*k]
      g.tube([nub(.12,.78),nub(.6,.6),nub(.93,.4),nub(1,.02)],
        t=>mul(color,.76+.4*t),5)
    }
    if(n){
      const b=.32+rand()*.41
      for(const sign of [-1,1]){
        branch(bx,by-.16*r,bz,h*(.62+.32*rand()),r*(.59+.27*rand()),
          a*.65+sign*b+.1*rand(),turn*.46+rand()*.69-.345,n-1,a)
      }
    }
  }
  for(let i=-1;i<=1;i++)branch(x,y,z,size*(.293+.123*rand()),size*.056,i*.93,rand()*.45-.2,3)
}
