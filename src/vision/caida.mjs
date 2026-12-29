// Render-only. The fighter's local +Z points at the other corner. All
// positions returned to the camera are in Three world metres, +Y up.
import {Vector3,Quaternion,Euler} from 'three'
import {gloveFrame} from '../boxing-arm.js'
import {locker} from '../puerto/vestuario.js'
import {cartel} from './cartel.mjs'
import {ringWorld} from './ring.mjs'
import {standingGuard} from './standing-guard.mjs'
const v=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const rotation=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z,'YXZ'))
const clamp=(a,lo=0,hi=1)=>Math.min(hi,Math.max(lo,a))
const ease=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const up=v(0,1,0)
const offset=(p,x,y,z)=>v(x,y,z).add(p)
const tilted=(p,q,x,y,z)=>v(x,y,z).applyQuaternion(q).add(p)

// Two rigid links with a pole vector. Restrict the hinge circle to the arc
// above the canvas. Projecting just the elbow's Y would lengthen both bones.
function hinge(a,b,first,second,pole,floor,side,plant=0){
  const line=b.clone().sub(a)
  const gap=Math.max(.001,line.length())
  line.divideScalar(gap)
  const reach=clamp(gap,Math.abs(first-second)+.001,first+second-.001)
  if(reach!==gap)b.copy(a).addScaledVector(line,reach)
  const along=(first*first-second*second+reach*reach)/(2*reach)
  const radius=Math.sqrt(Math.max(0,first*first-along*along))
  const centre=a.clone().addScaledVector(line,along)
  pole.addScaledVector(line,-pole.dot(line)).normalize()
  const vertical=up.clone().addScaledVector(line,-line.y)
  const height=vertical.length()
  const desired=Math.max(floor,centre.y+radius*pole.y)
  if((plant||centre.y+radius*pole.y<floor)&&height>.001&&radius>.001){
    vertical.divideScalar(height)
    const tangent=v().crossVectors(vertical,line)
    const c=clamp((desired+plant*(floor-desired)-centre.y)/(height*radius),-1,1)
    const s=Math.sign(tangent.dot(pole))||side
    pole.copy(vertical).multiplyScalar(c).addScaledVector(tangent,s*Math.sqrt(1-c*c))
  }
  return centre.addScaledVector(pole,radius)
}

// Heel / toe support distances from the ankle for the authored boxing boot
// (esquina.bin), sampled at 0.2 radian intervals. Positive pitch loads toes.
const sole=[.145,.159,.166,.168,.166,.157,.142,.121,.172,.216,.252,.277,.294,.301,.295]
function ankleHeight(pitch){
  const at=clamp(7+pitch*5,0,13.999),i=Math.floor(at)
  return .001+sole[i]+(sole[i+1]-sole[i])*(at-i)
}

// Contact vertices in mm in the forearm frame, sampled from the
// Cuero section of pu.glb as the glove turns from palm to knuckles.
const knuckles=[
  -47.9,146.1,-51.9, 95.8,76.6,21.2, 65.4,54,-72.5, 77.8,125.1,-41.2, 20.1,140.3,-69.4,
  -47.4,54,-72.5, -69.6,124.5,-31.4, 8.5,54,-82, 61.2,116.1,-63.6, -19.1,143.6,-67.5,
  85.2,126.3,8.3, 49.3,137.8,-60.3, 75.9,54,-63.3, -59.5,123.8,-49.9, -57.9,54,-63.3,
  39.2,117.5,-72.1, -41,134.1,-62.3, 38.5,54,-80.3, -.4,120,-74.8, 74,115.2,-53.8,
  84.2,124.7,-21.4, -37.3,145.2,-60.3, -21.2,121.4,-72.1, 69,125.8,-53, 42,127.8,-68.8,
  -59.2,135.5,-45.4, 36.1,138.9,-66.2, -36.5,54,-76.9, -1.8,142.2,-69.8, -14,54,-81,
  18.4,118.8,-74.8, 53.5,54,-77.2, -52.1,123.4,-57.4, 57,126.7,-62.3, -65.3,124.2,-41.3
]
function gloveHeight(fist,elbow,side,scale){
  const d=fist.clone().sub(elbow).normalize()
  const n=up.clone().applyQuaternion(gloveFrame(new Quaternion(),d,-side,true).invert())
  const x=side*1.53*n.x,y=-1.34*n.y,z=-1.56*n.z
  let high=0
  for(let i=0;i<knuckles.length;i+=3)
    high=Math.max(high,x*knuckles[i]+y*knuckles[i+1]+z*knuckles[i+2])
  return .066*d.y+.001*scale*(high+.85)
}

// A blow to the ribs closes the trunk first. A hook loads one scapula,
// an uppercut carries the chin, and a straight puts both hands out.
// Derive every variation from the recorded fight, never the render clock.
function landing(f,who,hit,side,hero){
  const id=hero?0:f.opts?.rival||0,technique=hit?.technique
  const ribs=hit?.high===false
  const lift=!ribs&&(technique===1024||(hit?.direction?.[1]||0)>.52)
  const hook=!ribs&&!lift&&(technique===512||technique===4096||Math.abs(hit?.direction?.[0]||0)>.45)
  // Only the referee's tally for this boxer in this round changes the
  // landing. A new round restores the post even after two prior falls.
  const count=clamp(who.roundDrops||1,1,3)
  const post=count===1,skid=count===2,limp=count===3
  const drops=who.drops||1,tired=clamp((drops-1)*.46+.37*(1-(who.stamina??100)/100))
  const phase=((id*7+drops*3)%13)/12
  const stop=f.reason==='TKO'||!hero&&drops>=2+Number(!!f.foe?.boss)
  return {id,ribs,lift,hook,hero,tired,phase,stop,post,skid,limp,
    start:(hero?.31:ribs?.349:hook?.305:lift?.285:.295)+.026*phase+.021*tired+(skid?.035:-.016),
    lag:clamp((ribs?15:hook?10:lift?5:8)+2*phase+(post?5:skid?0:-4),4,18),
    bank:side*((ribs?.279:hook?.232:lift?.044:.109)+(skid?.119:post?.048:0)),
    trail:side*(ribs?-.25:hook?-.33:lift?.08:.172),
    forward:ribs?.25:hook?.295:lift?.406:.34,
    drift:(ribs?.78:hook?.92:lift?1.06:1)*(post?.79:skid?1.048:.96)}
}

// Resting radius in millimetres over skin and haircut in ring.bin.
const nape=[194,190,183,194,194,178,194,183,194,190,194,190,194,178,190,190,178,194]
const haircut=[175,196.5,182.9,182.9,186.6]
// Posterior support points in ring.bin. Pairs follow the thorax at
// 245, 236 and 226/255 weight. Account for the
// small share carried by the upper arm while it is bearing weight.
function supportBack(chest,hip,thorax,pos,bulk,extra){
  if(chest.y>.38)return
  const span=chest.clone().sub(hip)
  const length=span.lengthSq()
  for(let pass=0;pass<2;pass++){
    const normal=up.clone().applyQuaternion(thorax.clone().invert())
    let contact=0
    for(const i of [2542,2544,2545,6027,6028,6029]){
      const inner=i===2545||i===6029,outer=i===2542||i===6027,s=i<6000?-1:1
      const x=pos?pos.getX(i):s*(inner?.127:outer?.2:.164)
      const y=pos?pos.getY(i)-.922:inner?-.057:-.059
      const z=pos?pos.getZ(i)-.032:inner?-.221:outer?-.21:-.213
      const point=v(x*(1+bulk)+s*.006,y*(1+.72*extra)+(inner?.01:.018),z*(1+.63*bulk)+(inner?.002:outer?.014:.007))
      contact=Math.max(contact,-point.dot(normal)+.002)
    }
    const lift=contact-chest.y
    if(lift<=.0001)break
    // Rotate the thorax over the belt. Translating the shoulder line
    // alone would stretch the back and break contact at the heel.
    const raised=span.clone()
    raised.y+=lift
    const k=Math.sqrt(Math.max(0,length-raised.y**2))/Math.max(.001,Math.hypot(span.x,span.z))
    raised.x*=k;raised.z*=k
    thorax.premultiply(new Quaternion().setFromUnitVectors(span.clone().normalize(),raised.clone().normalize()))
    chest.copy(hip).add(raised)
    span.copy(raised)
  }
}
function supportHead(style,chest,chestQ,headQ,weight,neck,bulk){
  // Face and shoulder scales differ on the title rigs. Follow the same
  // neck origin as the skin, preserving its length as the chin rotates.
  const root=tilted(chest,chestQ,0,.167214*(1+.72*(neck-1)),-.010144*(1+.63*bulk))
  const axis=v(0,.135+.182*(neck-1),.065).applyQuaternion(chestQ.clone().slerp(headQ,.48))
  // Measure support along world Y in the tilted head's local frame.
  // Rotate around the atlas instead of telescoping the cervical segment.
  const radius=style.hero?style.nape:nape[style.id]??190
  const normal=up.clone().applyQuaternion(headQ.clone().invert())
  const x=normal.x,y=normal.y
  const contour=style.hero?0:radius===194?-.012*x-.002+.001*(style.id%5):radius===183?.0015+.007*x+.014*x*x:
    radius===190?-.002-.004*x:0
  const contact=(radius*.001-.067*y-.044*x*x+contour)*(1+.235*(neck-1))
  const length=axis.length()
  const aim=axis.y+(contact-root.y-axis.y)*weight
  const height=clamp(Math.max(aim,contact-root.y),-length+.00001,length-.00001)
  const k=Math.sqrt(Math.max(0,length*length-height*height))/Math.max(.0001,Math.hypot(axis.x,axis.z))
  return root.add(v(axis.x*k,height,axis.z*k))
}

export function fallPose(f,hero=true,phase=0,reduced=false,p=null,pos=null){
  const who=hero?f?.player:f?.enemy
  if(who?.action!=='down')return null
  const sign=hero?-1:1
  const hit=hero?f.duel?.homeHit:f.duel?.last
  const strength=clamp((hit?.impulse??(hit?.force??1)*14)/20)
  const drive=hit?.reaction||hit?.direction
  const lateral=drive?.[0]||hit?.side||who.side||1
  const side=sign*Math.sign(lateral)
  const local=xyz=>{const [x,y,z]=ringWorld(xyz);return v(sign*x,y,sign*z)}
  const xyz=p=>[sign*p.x,p.y,sign*p.z]
  p??=hero?f.duel?.view:f.duel?.pose
  const base=local(p?.hip??[0,1,hero?-.127:.91])
  const shoulderLine=local(p?.chest??[0,1.464,hero?-.055:.858])
  const face=local(p?.head??[0,1.664,hero?.025:.81])
  base.y+=clamp((shoulderLine.y-base.y-.5)*.54,.035,.109)
  const title=!hero&&f.duel?.title
  const stature=hero?1:clamp(p?.stature??1,.96,title?1.21:1.04)
  // Preserve the standing spans all the way to the canvas. Otherwise a
  // taller opponent shortens his spine and forearms as the fall blends in.
  const look=hero?locker.read(f.opts?.equipo):null
  const extra=title?stature-1:0,bulk=hero?look.build-1:(title??cartel[f.opts?.rival||0]).build-1
  const torso=.588+.47*1.48*extra,neckScale=1+extra,reach=1+.8*extra
  const leg=.426*stature
  // At a kneel the patella is fixed. Take the extra femur length in
  // the height of the hip, and the extra shin length behind the knee.
  const liftKnee=.28+.405*(stature-1)
  const heel=.387+.50*(stature-1)
  const steps=hero?f.duel?.travel?.steps:p?.steps
  const stance=hero?p?.stance||1:f.duel?.lead||1
  const rear=steps?.length===2?(sign*(steps[1].z-steps[0].z)>0?1:-1):-stance
  // A TKO presentation has a separate actor clock. The final results
  // screen sees the immutable scoring frame again, with actor.t still 0.
  const t=f.state==='end'?Math.max(who.t,f.reason==='TKO'?(reduced?46:103):42):Math.max(0,who.t+phase)
  const still=reduced?0:1
  const delay=5-2*strength
  const vertical=still*clamp((drive?.[1]||0)*.71,-.32,.44)
  const style=landing(f,who,hit,side,hero)
  if(hero)style.nape=haircut[look.hair[2]]??182.9
  const floor=.239
  const height=Math.max(.15,base.y-floor)
  const impactFrame=delay+60*(vertical+Math.sqrt(vertical**2+2*9.81*height))/9.81
  const elapsed=Math.max(0,t-delay)/60,age=Math.max(0,t-impactFrame)/60
  const sink=ease(t,0,impactFrame+style.lag)
  const manual=hero&&f.opts?.holdRise===false&&f.duel?.riseVisual!=null
  const progress=manual?Math.min(f.rise,f.duel.riseVisual+phase*(f.duel.tapRate||0)):f.rise||0
  // The opponent's count advances at a known rate. Interpolate it even
  // between fight ticks without predicting one of Vega's button presses.
  const advancing=!hero&&progress>0&&progress<1&&f.state==='count'
  const effort=advancing?Math.min(1,progress+phase/(120+30*(who.drops||1))):progress
  const begin=style.start
  const ready=manual?effort/.888:(effort-begin)/(1-begin)
  const load=f.state==='count'?clamp(Math.min((t-36)/53,ready)):0
  // After a skid, collect the hand again before pushing through the
  // knee. Retiming ends before it takes the load and never delays play.
  const gatherDelay=style.skid?(manual?.014:.046):0
  const u=load-gatherDelay*ease(load,.04,.27)*(1-ease(load,.27,.53))
  // Set the next stance during the seated sweep. Once a boot is loaded
  // it stays put, even if the previous punch ended in a wide lunge.
  const guardUp=!hero&&u>0&&p?.steps?standingGuard(f,f.duel?.pose??p):null
  const landingBase=guardUp?base.clone():base
  const yaw=(p?.yaw||0)+(guardUp?ease(u,.18,.64)*(guardUp.yaw-(p.yaw||0)):0)
  if(guardUp){
    const k=ease(u,.14,.52),goal=local(guardUp.hip)
    goal.y=base.y
    base.lerp(goal,k)
    shoulderLine.lerp(local(guardUp.chest),k)
    face.lerp(local(guardUp.head),k)
  }
  // Plant the rear knee after the hip and ankle have come to rest. Push
  // off only when the planted foot has taken the weight on the other side.
  const curl=ease(u,0,manual?.414:.35),kneel=ease(u,.28,hero?.63:.59),stand=ease(u,hero?.66:.68,.99)
  const down=sink*(1-.18*curl-.33*kneel-.49*stand)
  const blend=ease(t,0,16)*(1-ease(u,.78,1))
  // Vega can start against the near apron. Leave room for the full
  // occiput and hair at maximum extension, including the landing bounce.
  const weight=(hero?.149+.136*strength:.28+.17*strength)*(hero?Math.min(1,style.drift):style.drift)*(reduced?.74:1)
  const drift=ease(t,0,impactFrame+4)
  const slide=drift*(1-.32*curl-.64*kneel-.04*stand)
  const hip=base.clone()
  // The shoulder takes the roll, then the trunk settles onto its back.
  const settle=ease(t,impactFrame+2,impactFrame+13)
  const onMat=settle*(1-ease(u,.12,.36))
  const effortUp=style.stop&&!style.limp&&f.reason!=='TKO'?still*ease(t,60,92)*(1-ease(t,100,136)):0
  const air=still*onMat*(.5+.5*Math.sin(t*.079+style.phase*5))
  const bank=style.bank*ease(t,6,impactFrame+5)*(1-ease(u,.07,.447))*(1-.48*settle)
  hip.z-=weight*slide
  hip.x+=side*slide*(.044+.051*strength+(style.hook?.05:style.ribs?.027:0)+(style.skid?.036:0))+rear*.081*kneel*(1-stand)
  const drop=base.y+vertical*elapsed-.5*9.81*elapsed**2
  const rebound=still*(.021+.029*strength)*age*40*Math.exp(-age*14)
  // Sit through the foot sweep. Lift only when the knee is under the
  // hip, then finish the rise with the planted boot.
  const rising=hero?ease(u,.416,.63):ease(u,.368,.58)
  hip.y=t<impactFrame?drop:floor+rebound-.011*onMat*ease(t,34,44)+liftKnee*rising+(height-liftKnee)*stand

  const fold=style.ribs?.513*ease(t,1,11)*(1-ease(t,11,impactFrame+7)):0
  const driveUp=ease(u,.4,.6)*(1-ease(u,.62,.93))
  const back=-1.533*sink+fold-.039*onMat+.12*bank*bank+.11*effortUp+.011*air
  const sway=still*side*(.046+.058*strength)*Math.sin(3.7*sink)*blend
  const lean=back+1.22*curl+.911*kneel-(hero?.542:.598)*stand+
    driveUp*(style.ribs?.076:style.lift?-.073:0)
  const twist=style.trail*drift*(1-curl)*(1-.7*settle)+rear*.28*kneel*(1-stand)
  const transferWeight=rear*(.087+.049*style.tired)*Math.sin(Math.PI*ease(u,.55,.94))
  const pelvis=rotation(-1.435*drift+1.25*kneel+.185*stand,yaw*.37+twist*.44,side*.032*slide)
  // Carry the transmitted rotation from jaw to shoulders instead of
  // straightening the neck as soon as the punch leaves the cheek.
  const lateralDrive=sign*(drive?.[0]||0)
  const torque=hit?.high?still*clamp((hit.force??1)*lateralDrive*1.38,-1,1):0
  const carry=torque*ease(t,2,9)*(1-ease(t,11,impactFrame))
  const shoulders=.245*torque*ease(t,4,13)*(1-ease(t,14,impactFrame))
  const chestQ=rotation(lean,yaw*(1-blend)+twist+shoulders,sway+rear*.16*kneel*(1-stand)+transferWeight)
  pelvis.multiply(rotation(0,.34*bank,0))
  chestQ.multiply(rotation(0,bank,0))
  const neck=still*(.087*strength*Math.sin(Math.PI*ease(t,0,impactFrame))+.13*Math.exp(-age*16)*Math.sin(33*age))
  const chin=style.ribs?.139*ease(t,1,10)*(1-ease(t,15,impactFrame)):style.lift?-.136*ease(t,1,8)*(1-ease(t,10,impactFrame)):0
  const headQ=rotation(lean+.08-neck+.35*ease(u,.005,.17)*(1-kneel)+chin+.146*effortUp-.23*driveUp,
    twist+side*.19*down+.87*carry+transferWeight,sway-.106*carry)
  headQ.multiply(rotation(0,bank*1.11+side*(style.limp?.321:.115)*onMat,0))
  const chest=tilted(hip,chestQ,0,torso,-.045*sink*(1-curl))
  chest.addScaledVector(shoulderLine.clone().sub(offset(base,0,torso,0)),1-blend)
  if(blend>.99)supportBack(chest,hip,chestQ,pos,bulk,extra)
  const head=tilted(chest,headQ,0,.303*neckScale,.038)
  // Remove the pitched rest offset used by the same neck chain above.
  // A straight offset would move the face 24 mm on the first down tick.
  head.addScaledVector(face.clone().sub(tilted(shoulderLine,rotation(.08),0,.303*neckScale,.038)),1-blend)
  if(blend){
    const stamp=impactFrame+style.lag
    const contact=ease(t,stamp-6,stamp+4)*(1-ease(u,.005,.116))*(1-effortUp)
    head.lerp(supportHead(style,chest,chestQ,headQ,contact,neckScale,bulk),blend)
  }
  const eye=tilted(head,headQ,0,.031,.114)
  const arms=[],legs=[]
  for(const s of [-1,1]){
    const idx=s===1?1:0,index=s*sign>0?1:0,brace=s===rear
    const step=(guardUp?.steps||steps)?.[idx]
    const planted=step?local([step.x,1.68,step.z]):tilted(base,rotation(0,yaw*.37),s*.247,0,s*stance*.228)
    planted.y=.121+(step?.lift||0)
    const socket=tilted(hip,pelvis,.143*s,-.048,0)
    const toeHold=style.post&&!brace
    const kick=ease(t,brace?6:9+style.phase*3,impactFrame+(brace?2:style.ribs?10:6))
    const slip=style.skid?ease(t,impactFrame-4,impactFrame+(brace?10:5)):0
    const gather=ease(u,.13,.54)
    const swing=ease(u,.241,.586)
    const transfer=ease(u,.72,.99)
    const angle=toeHold?0:style.limp?brace?.96:1.25:brace?.72+.37*slip:1.13
    const pitch=-angle*kick*(1-gather)+(brace?1.12*swing*(1-transfer):0)
    const ankle=planted.clone()
    // Heel slide, gather the feet, then tuck the rear leg under the pelvis
    // while the other boot takes weight. Toe and heel never orbit the hip.
    // Keep the lead boot where it was on the first knockdown. With the
    // second the heel gives way outwards. On the third both legs slide
    // forward instead of trying to catch the falling weight.
    const stride=brace?(style.limp?.295:.206+.058*slip):style.forward+(style.limp?.189:0)
    const spread=brace?.316+.122*slip:style.limp?.302:.263
    const out=offset(landingBase,s*spread,0,Math.min(stride,.783*stature-weight))
    if(toeHold){
      const anchor=steps?.[idx]
      out.copy(anchor?local([anchor.x,1.68,anchor.z]):planted)
    }
    ankle.lerp(out,kick)
    if(brace){
      // Sweep the foot clear of the sitting hip before shifting weight
      // over the knee. An axial tuck would fold the knee back on itself.
      ankle.lerp(offset(base,s*.324,0,-heel),swing)
      ankle.x+=s*.852*swing*(1-swing)
    }else ankle.lerp(planted,gather)
    ankle.lerp(planted,transfer)
    // A boot in flight at the knockdown lands once. Do not resurrect
    // that interrupted step when the fighter regains the standing pose.
    ankle.y=ankleHeight(pitch)+(step?.lift||0)*(hero?1-blend:1-ease(t,0,16))
    const kneeling=brace?swing*(1-transfer):0
    const pole=v(s*(.38+(hero?.49:-.15)*kneeling),kick*(1-gather)*.68-kneeling*.44,1)
    if(!hero&&blend<1)pole.lerp(v(s*.45,0,1).applyQuaternion(rotation(0,yaw*.37,0)),1-blend)
    const support=brace?ease(u,.48,hero?.63:.593)*(1-ease(u,.66,.795)):0
    // Flexion exposes the patella beyond the hem. Match its rounded
    // surface to the floor as pressure passes from the cloth to the knee.
    const contact=.089-.022*(brace?ease(u,hero?.594:.56,hero?.632:.59)*(1-ease(u,.655,.705)):0)
    const knee=hinge(socket,ankle,leg,leg,pole,contact,s,support)
    const align=hero?0:(yaw*.37-(step?.yaw||0))*(1-blend)
    legs[index]={hip:xyz(socket),knee:xyz(knee),ankle:xyz(ankle),pitch,yaw:s*(.14+.21*down)+align,kneeling}

    const shoulder=tilted(chest,chestQ,.281*s*(1+bulk),-.019,.012)
    const arm=(guardUp?.arms||p?.arms)?.[index]
    // The gloves keep some of their world momentum as the shoulders
    // drop out of the guard. Preserve space to flex, even for a tight jab.
    const guard=arm?local(arm.fist):offset(shoulderLine,s*.239,.115,.26)
    const follow=blend*(1-ease(u,.54,.78))
    guard.z+=.35*(chest.z-shoulderLine.z)*follow
    guard.y+=.46*(chest.y-shoulderLine.y)*follow
    // First post: one glove catches the mat before the belt and the
    // other protects the ribs. On a skid the loaded glove slips sideways
    // and is pulled back under the shoulder before pushing up. A third
    // knockdown leaves both forearms following the torso, without a post.
    const post=style.limp?ease(t,10+(brace?3:0),impactFrame+(brace?14:9)):
      brace?ease(t,5,impactFrame+(style.post?-1:1)):ease(t,11,impactFrame+8)
    const carry=!brace&&style.post
    const release=brace?ease(u,.266,.684):carry?ease(u,.245,.651):ease(u,.102,.51)
    const skid=style.skid&&brace?ease(t,impactFrame,impactFrame+13)*(1-ease(u,.034,.285)):0
    const width=style.limp?(brace?.704:.836):brace?.624+.168*skid:.632
    const depth=style.limp?(brace?.087:.354):brace?.184+.146*skid:.28
    const plant=offset(landingBase,s*width+side*.045,0,-weight-depth)
    plant.y=.133
    const shield=carry?ease(t,4,impactFrame-1):0
    const landing=carry?tilted(chest,chestQ,s*(style.ribs?.135:.152)*(1+bulk),
      style.ribs?-.206:style.hook?-.153:style.lift?-.086:-.15,.326*(1+.55*bulk)+.013*air):plant
    const fist=guard.clone().lerp(landing,carry?shield:post)
    // Keep the glove just in front of the shoulder as it turns through
    // the guard. Ease out of extension instead of snapping the elbow
    // straight for a single frame while the shoulder is dropping.
    fist.z+=.147*ease(t,1,8)*(1-ease(t,10,21))*(1-ease(fist.z-shoulder.z,.15,.49))
    const span=fist.distanceTo(shoulder)/reach
    if(span>.685){
      const limit=.685+.115*Math.tanh((span-.685)/.115)
      fist.lerp(shoulder,(1-limit/span)*ease(t,0,6)*(1-ease(post,.59,.93)))
    }
    if(style.limp)fist.x+=s*.58*post*(1-post)
    const counterbalance=offset(chest,s*.39,-.155,.302)
    fist.lerp(counterbalance,release)
    // Clear the heel as the supporting arm comes out of its push.
    if(brace){
      fist.x+=s*.839*release*(1-release)
      fist.y+=.54*release*(1-release)
    }else{
      // The free glove travels over the rising thigh, never through it.
      const clear=ease(u,.14,.406)*(1-ease(u,.51,.736))
      fist.y+=.147*clear
      fist.x+=s*.08*clear
    }
    fist.lerp(guard,ease(u,.64,.99))
    // Keep a resting glove on the canvas even when the shoulder rolls
    // away from it. Take up lost reach along the mat, never by lifting.
    if(fist.y<.26&&shoulder.y<.7){
      const dx=fist.x-shoulder.x,dz=fist.z-shoulder.z
      const span=Math.hypot(dx,dz)
      const limit=Math.sqrt(Math.max(0,(.811*reach)**2-(fist.y-shoulder.y)**2))
      if(span>limit){
        const k=(1-limit/span)*(1-ease(fist.y,.155,.26))*(1-ease(shoulder.y,.47,.7))
        fist.x-=dx*k;fist.z-=dz*k
      }
    }
    // Follow the sagittal sweep. A fixed pole flips through the arm
    // when the glove passes directly beneath the shoulder on push-off.
    const bend=v(s*.34,shoulder.z-fist.z-.12,fist.y-shoulder.y-.1)
    if(!carry&&!style.limp)bend.x+=s*.34*ease(t,9,22)*(1-ease(u,.04,.35))
    if(style.limp)bend.lerp(v(s*(fist.z-shoulder.z),-.49,-Math.abs(fist.x-shoulder.x)),post)
    if(carry)bend.lerp(v(s*.99,-.32,.12).applyQuaternion(chestQ),shield*(1-release))
    // Contact radius at the olecranon, including the title fighters'
    // thicker forearms. The elbow rests before the glove rolls flat.
    const floorElbow=.1075*(1+.60*bulk)
    let elbow=hinge(shoulder,fist,.405*reach,.444*reach,bend.clone(),floorElbow,s)
    if(fist.y<.209){
      const desired=fist.y
      // Rolling the palm changes its support radius. Resolve the elbow
      // on the same two-link chain after each correction at the canvas.
      for(let i=0;i<4;i++){
        const target=Math.max(desired,gloveHeight(fist,elbow,s,title?1+.21*bulk:1))
        if(Math.abs(fist.y-target)<.00025)break
        fist.y=target
        elbow=hinge(shoulder,fist,.405*reach,.444*reach,bend.clone(),floorElbow,s)
      }
    }
    const pressure=!brace||style.limp?0:post*(1-release)*(1-.72*skid)
    arms[index]={shoulder:xyz(shoulder),elbow:xyz(elbow),fist:xyz(fist),support:pressure}
  }
  return {eye:xyz(eye),forward:xyz(v(0,0,1).applyQuaternion(headQ)),up:xyz(up.clone().applyQuaternion(headQ)),
    hip:xyz(hip),chest:xyz(chest),head:xyz(head),arms,legs,down,blend,impactFrame,
    pelvis,thorax:chestQ,orient:headQ}
}
