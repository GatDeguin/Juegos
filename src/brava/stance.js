import * as T from 'three'
import {station,rocker,radius} from './planing.mjs'
import {support} from './traction.js'
import {smooth} from './surf.mjs'

// Distances in board space. Both the arched sole and its contact shadow use
// the deck's rocker, the elliptical rails and the raised rear traction pad.
export function deckTop(x,z){
 const u=station(z),r=radius(u)
 const resin=.043*Math.sqrt(Math.max(0,1-(x/r)**2))+rocker(u)
 return resin+support(x,z)
}

export function plant(board,sign,material){
 const foot=new T.Group()
 foot.name=sign>0?'rear-foot':'front-foot'
 board.add(foot)
 const yaw=sign>0?-1.37:-.77
 foot.rotation.y=yaw
 foot.position.set(sign>0?-.023:-.013,sign>0?.067:.058,sign>0?.52:-.313)
 const points=[],colors=[],index=[]
 const n=24,cs=Math.cos(yaw),sn=Math.sin(yaw)
 function section(z,x,r,top,lift,base){
   const start=points.length/3
   for(let j=0;j<n;j++){
     const a=j*2*Math.PI/n,C=Math.cos(a),S=Math.sin(a)
     const side=x+C*r*(1-.14*S)
     const px=side*cs+z*sn+foot.position.x,pz=z*cs-side*sn+foot.position.z
     const bottom=deckTop(px,pz)-foot.position.y
     const arch=.012*Math.exp(-((z+.012)**2)/.0017)*Math.max(0,-sign*C)
     // Compress the weight-bearing heel and ball against the deck.
     const load=smooth(.016,.047,z)+smooth(-.028,-.076,z)
     const h=lift+arch+(top-lift)*(.5+.5*S)**(1.29+.41*load)
     points.push(side,bottom+h,z)
     const tone=.56+.44*smooth(0,.016,h)
     colors.push(tone*(1+.07*C*C),tone*.91,tone*.87)
     if(start>base){
       const i=start+j,k=start+(j+1)%n
       index.push(i-n,i,k-n,k-n,i,k)
     }
   }
 }
 // Achilles, heel, instep, ball and the bases of the toes.
 for(const [z,x,r,h,b] of [
   [.098,0,.001,.039,.036],[.094,0,.018,.048,.013],[.083,0,.03,.069,.0016],
   [.068,0,.037,.091,.00035],[.05,0,.04,.101,.00038],[.025,.002,.041,.097,.00056],
   [.004,.004,.04,.076,.002],[-.024,.005,.041,.058,.002],
   [-.055,.004,.047,.045,.00051],[-.083,0,.054,.04,.0004],
   [-.102,-.002,.054,.035,.0005],[-.117,-.004,.05,.028,.002],[-.126,-.006,.039,.019,.006],
   [-.128,-.006,.001,.013,.011]
 ])section(z,x*sign,r,h,b,0)
 for(let i=0;i<5;i++){
   const base=points.length/3,width=[.0146,.011,.0101,.0092,.008][i]
   const length=[.063,.062,.055,.047,.037][i]
   const x=[-.042,-.016,.006,.026,.044][i]*sign
   for(let j=0;j<=10;j++){
     const f=j/10,round=Math.min(1,Math.sqrt(Math.max(.01,1-((f-.47)/.53)**2))*1.41)
     const r=width*round*(1-.089*Math.sin(f*Math.PI))
     section(-.107-f*length,x*(.88+.13*f),r,width+r,width-r+.0004,base)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(index);geo.computeVertexNormals()
 const skin=material(0xaa5d3c,26)
 skin.userData.tissue=.71
 skin.vertexColors=true
 const mesh=new T.Mesh(geo,skin)
 mesh.name='sole';foot.add(mesh)
 return foot
}
