// A local microfissure lives in the bind frame of the struck part. Choose
// a load-bearing patch from the actual Blender layers. Never apply this
// to a tooth, costal cartilage, or the far wall of another rib.
import * as T from 'three'
import {fractureRhythm} from '../vision/impact-replay.mjs'
const {min,max,sqrt,cos,sin,round,PI}=Math
const {clamp}=T.MathUtils
const N=256

export function seatFissure(g,point,direction,hit,origin,normal,touch){
 const {position,layer,normal:n}=g.attributes
 const high=!!hit.high,jaw=high&&hit.technique===1024
 // The contact starts on the outside of the skin. Follow the force to
 // the arch that takes the load, keeping the projection on its forward
 // surface. An uppercut loads the chin rather than the back of the ramus.
 const target=point.clone()
 if(high){
   target.x=(jaw?.21:.27)*point.x+.051*direction.x
   target.y=jaw?1.152:clamp(point.y+.022,1.233,1.249)
   target.z=jaw?.211:.221
 }else{
   // Follow the anterior rib arc near the costal junction. A hook
   // wraps around the side, so avoid the far cortex behind the glove.
   target.y-=.003
   target.x=Math.sign(point.x)*(.1168+clamp((.746-point.y)*.265,-.028,.045))
   target.z=.1919
   if(touch){
     // Resolved contact in the skin's bind coordinates. Follow the
     // curved lateral surface beneath the pad, not the anterior plane.
     const side=Math.sign(point.x)
     const inner=clamp((.156-Math.abs(point.x))/.029,0,1)
     const wing=clamp((Math.abs(point.x)-.17)/.026,0,1)
     const wide=Math.abs(point.x)>.20
     target.x=side*(wide?.148:.159+.087*(.686-point.y)+.015*wing-.039*inner)
     target.z=wide?.164:.158+.033*inner-.027*wing+.009*clamp((point.z-.219)/.029,0,1)
     target.y=clamp(point.y+(wide?.026:.009),.639,.834)
   }
 }
 // Approximate the external cortex. Recesses at the back of the skull
 // and the interior of the chest should not catch a strike from the front.
 let best=Infinity,index=-1
 for(let i=0;i<position.count;i++){
   const type=layer.getX(i)
   const part=layer.getY(i)
   if(high?type!==0||!(jaw?part===21:part===19||part===20):type!==6)continue
   const z=position.getZ(i),nz=n.getZ(i)
   if(z<(high?.179:.116)||nz<(high?.42:.14))continue
   const dx=position.getX(i)-target.x,dy=position.getY(i)-target.y,dz=z-target.z
   const cost=dx*dx+dy*dy*.92+dz*dz*.57+.00042*(1-nz)-.00028*layer.getZ(i)/255
   if(cost<best){best=cost;index=i}
 }
 if(index<0||best>.012)return -1
 origin.fromBufferAttribute(position,index)
 normal.fromBufferAttribute(n,index)
 if(high)normal.lerp(new T.Vector3(0,0,1),.62)
 else{
   // Centre on the surface of this particular rib. Its vertices are
   // sparse at the front, so project onto the nearest actual triangle.
   const tri=new T.Triangle(),q=new T.Vector3(),ix=g.index.array
   let dist=Infinity
   for(let j=0;j<ix.length;j+=3){
     if(layer.getY(ix[j])!==layer.getY(index))continue
     tri.a.fromBufferAttribute(position,ix[j])
     tri.b.fromBufferAttribute(position,ix[j+1])
     tri.c.fromBufferAttribute(position,ix[j+2])
     tri.closestPointToPoint(target,q)
     const d=q.distanceToSquared(target)
     if(d<dist){dist=d;origin.copy(q)}
   }
   const yaw=-.4542*Math.sign(point.x)
   normal.set(sin(yaw),0,cos(yaw))
 }
 normal.normalize()
 return layer.getY(index)
}

// Each branch is painted just once, in local metres. The channels hold
// a recessed centre, its raised lip, arrival time × coverage and coverage.
// Interpolate the time premultiplied so the crack never glints ahead of
// the advancing tip, including inside a mipmapped view.
export function branchMap(data,seed,load,direction,span,clock={fork:.06,cross:.21,main:.911,release:.83}){
 data.fill(0)
 const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const px=N/span
 // Collect the strongest change of direction in successive short windows.
 // Use exactly the same clock and random stream as the drawn branches.
 // A branch can contain dozens of segments but only one audible onset
 // per window. Never resample the GPU or run a timer in the audio thread.
 const bends=[]
 function segment(x,y,a,b,radius,t0,t1){
   const dx=a-x,dy=b-y,den=max(.00001,dx*dx+dy*dy),pad=radius*2+1
   const l=max(0,Math.floor(min(x,a)-pad)),r=min(N-1,Math.ceil(max(x,a)+pad))
   const low=max(0,Math.floor(min(y,b)-pad)),top=min(N-1,Math.ceil(max(y,b)+pad))
   for(let j=low;j<=top;j++)for(let i=l;i<=r;i++){
     const u=clamp(((i-x)*dx+(j-y)*dy)/den,0,1)
     const rx=i-(x+dx*u),ry=j-(y+dy*u)
     const d=sqrt(rx*rx+ry*ry),core=clamp(radius+.58-d,0,1)
     const rim=max(0,1-Math.abs(d-radius-.66)*.93)
     const at=4*(j*N+i),alpha=round(255*max(core,rim))
     if(!alpha)continue
     data[at]=max(data[at],round(core*255))
     data[at+1]=max(data[at+1],round(rim*255))
     if(alpha>data[at+3]){
       data[at+2]=round(alpha*(t0+(t1-t0)*u))
       data[at+3]=alpha
     }
   }
 }
 function grow(x,y,angle,length,r,from,until,depth){
   const count=Math.ceil(length/.0027)
   const reach=length*px/count
   const branch=.29+roll()*.21
   let next=branch,turn=0
   for(let i=0;i<count;i++){
     const f=i/count
     const old=turn
     turn=.48*turn+(roll()-.5)*1.36
     const q=angle+turn+.31*sin(3*PI*f)
     const scale=reach*(.69+.57*roll())
     const a=x+scale*cos(q),b=y+scale*sin(q)
     const t0=from+(until-from)*f,t1=from+(until-from)*(i+1)/count
     segment(x,y,a,b,max(.47,px*r*(1-.59*f)*(.9+.2*roll())),t0,t1)
     if(t1>.091&&t1<.865&&a>0&&b>0&&a<N&&b<N){
       const at=Math.floor((t1-.091)/.06)
       const strength=(.49+.83*Math.abs(turn-old)+(depth&&f>=next?.61:0))*r/.000929
       if(!bends[at]||strength>bends[at].strength)
         bends[at]={t:round(255*t1)/255,x:a/N-.5,y:b/N-.5,strength}
     }
     if(depth&&f>=next){
       grow(a,b,q+(roll()>.5?1:-1)*(.55+.72*roll()),length*(.25+.22*roll()),
         r*.647,t1,min(.969,t1+.23+.14*roll()),depth-1)
       next+=.29+.18*roll()
     }
     x=a;y=b
   }
 }
 const d=direction+(roll()-.5)*.42
 const width=.000929*load
 grow(N/2,N/2,d,.047*load,width,.006,clock.main,2)
 grow(N/2,N/2,d+PI-.96+roll()*1.66,.032*load,width*.81,clock.fork,clock.release,1)
 grow(N/2,N/2,d+1.21+roll()*.8,.024*load,width*.63,clock.cross,clock.release-.07,1)
 const events=[]
 for(const cue of bends)if(cue){
   const p=events.at(-1)
   if(!p||cue.t-p.t>.015)events.push(cue)
   else if(cue.strength>p.strength)events[events.length-1]=cue
 }
 return events
}

export function damageMap(){
 const bytes=new Uint8Array(N*N*4)
 const map=new T.DataTexture(bytes,N,N)
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 const uniforms={stressMap:{value:map},fracture:{value:new T.Vector4()},
   along:{value:new T.Vector4()},across:{value:new T.Vector4()}}
 const origin=new T.Vector3(),normal=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3()
 let previous,angle,bends
 function prepare(g,point,direction,shot,study){
   const hit=shot.hit
   if(hit!==previous||study.index!==angle){
     previous=hit;angle=study.index
     const part=study.kind==='bone'?seatFissure(g,point,direction,hit,origin,normal,shot.touch):-1
     const energy=clamp(.45+.57*hit.force*hit.square,.68,1.19)
     if(part>=0){
       const seed=(hit.frame|0)^((hit.technique||0)<<12)^(hit.side*0x51a3)^(angle*0x9125)^(round(point.y*3e4))
       const base=hit.high?(hit.technique===1024?.53:.687):.29
       const span=hit.high?.127:.1311
       bends=branchMap(bytes,seed,energy,(hit.high?direction.x:point.x)<0?PI-base:base,hit.high?span:.149,fractureRhythm(hit,study))
       map.needsUpdate=true
       x.set(normal.z,0,-normal.x).normalize()
       if(!hit.high)x.applyAxisAngle(normal,.9293*Math.sign(point.x))
       y.crossVectors(normal,x)
       uniforms.along.value.set(x.x/span,x.y/span,x.z/span,0)
       uniforms.across.value.set(y.x/span,y.y/span,y.z/span,energy)
     }else{
       bends=null
       origin.copy(point)
       uniforms.along.value.set(0,0,0,0)
       uniforms.across.value.set(0,0,0,-energy)
     }
     uniforms.fracture.value.set(origin.x,origin.y,origin.z,part)
   }
   shot.bends=bends
   uniforms.along.value.w=shot.injury||0
   return uniforms.fracture.value.w>=0
 }
 return {uniforms,prepare}
}
