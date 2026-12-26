import * as T from 'three'
import {radius,rocker} from './planing.mjs'
import {boards} from './session.mjs'
import {smooth} from './surf.mjs'

// The secondary rays see a cheaper version of the same moving scene, even
// behind the camera. The water grid runs over the lip (not a height field).
const rows=[0,16,29,39,48,57,66,76,85,96,110,129,150,163,171]
const columns=[36,52,64,75,88,103,115,122,128,133,138,143,147,151,155]
const stations=[0,.12,.27,.43,.58,.69,.76,.8,.83,.87,.935,1]
const sides=8
const vector=()=>new T.Vector3()

// Split each surface along its parameter lines. The tree topology is static;
// refit the bounds bottom-up from the current positions at each shutter sample.
function split(w,h,leaf,x=0,y=0){
 if(w===1&&h===1)return leaf(x,y)
 if(w>h){
   const a=w>>1
   return [split(a,h,leaf,x,y),split(w-a,h,leaf,x+a,y)]
 }
 const b=h>>1
 return [split(w,b,leaf,x,y),split(w,h-b,leaf,x,y+b)]
}
function surface(points,width,height,kind,wrap=false){
 const at=(x,y)=>points[y*width+x%width]
 return split(width-(wrap?0:1),height-1,(x,y)=>({
   kind:kind(y),points:[at(x,y),at(x+1,y),at(x,y+1),at(x+1,y+1)]
 }))
}

// Preorder layout. A miss follows escape, a hit descends to the next node.
// Eight RGBA texels per node, 32 nodes per row. The first two store bounds,
// escape and material. Subsequent texels hold a quad or a pair of endpoints.
function hierarchy(tree){
 const nodes=[]
 function flatten(node){
   const item={kind:0,...(!Array.isArray(node)?node:{})}
   nodes.push(item)
   if(!item.kind){flatten(node[0]);item.right=nodes.length;flatten(node[1])}
   item.escape=nodes.length
 }
 flatten(tree)
 const height=Math.ceil(nodes.length/32)
 const data=new Float32Array(256*height*4)
 const texture=new T.DataTexture(data,256,height,T.RGBAFormat,T.FloatType)
 texture.name='BRAVA · BVH'
 const refit=()=>{
   for(let i=nodes.length-1;i>=0;i--){
     const node=nodes[i],p=i*32
     data[p+3]=node.escape;data[p+7]=node.kind
     if(node.kind){
       const pad=node.radius||0
       let x=Infinity,y=x,z=x,X=-x,Y=X,Z=X
       for(let j=0;j<node.points.length;j++){
         const a=node.points[j],q=p+8+4*j
         a.toArray(data,q)
         data[q+3]=pad||a.station||0
         x=Math.min(x,a.x);y=Math.min(y,a.y);z=Math.min(z,a.z)
         X=Math.max(X,a.x);Y=Math.max(Y,a.y);Z=Math.max(Z,a.z)
       }
       data[p]=x-pad;data[p+1]=y-pad;data[p+2]=z-pad
       data[p+4]=X+pad;data[p+5]=Y+pad;data[p+6]=Z+pad
     }else{
       const a=p+32,b=node.right*32
       for(let j=0;j<3;j++){
         data[p+j]=Math.min(data[a+j],data[b+j])
         data[p+4+j]=Math.max(data[a+4+j],data[b+4+j])
       }
     }
   }
   texture.needsUpdate=true
 }
 return {texture,refit}
}

export function rayScene(cells,stride){
 const wave=rows.flatMap(()=>columns.map(i=>Object.assign(vector(),{station:Math.max(0,(i-75)/40)})))
 const hull=stations.flatMap(u=>Array.from({length:sides},(_,j)=>{
   const a=2*Math.PI*j/sides
   return new T.Vector3(radius(u)*Math.cos(a),rocker(u)+.043*Math.sin(a),1-2.18*u)
 }))
 const deck=hull.map(vector)
 const segment=(radius,kind=4)=>({kind,radius,points:[vector(),vector()]})
 const body=[[segment(.149),segment(.115)],[segment(.095),segment(.103)]]
 const legs=[0,1].map(()=>[segment(.081),segment(.054)])
 const arms=[0,1].map(()=>[segment(.052),[segment(.042,5),segment(.042,6)]])
 const {texture,refit}=hierarchy([
   [[[body,legs],arms],surface(deck,sides,stations.length,j=>j===6||j===8?3:2,true)],
   surface(wave,columns.length,rows.length,()=>1)
 ])
 const paint=new T.Color()
 const low=vector(),high=vector(),tip=vector()
 function update(s,pose){
   paint.setHex(boards[s.board]??boards[0]).convertLinearToSRGB()
   for(let i=0;i<deck.length;i++)deck[i].copy(hull[i]).applyMatrix4(pose.deck)
   const {joints,feet,hip,top,head,world}=pose
   function bone(part,a,b){
     const [p,q]=part.points
     p.copy(a).applyMatrix4(world);q.copy(b).applyMatrix4(world)
   }
   low.lerpVectors(hip,top,.12);high.lerpVectors(hip,top,.81)
   bone(body[0][0],low,high)
   bone(body[0][1],joints[0].shoulder,joints[1].shoulder)
   bone(body[1][0],top,head)
   bone(body[1][1],head,tip.copy(head).setY(head.y+.055))
   for(let i=0;i<2;i++){
     const {socket,knee,ankle}=feet[i],{shoulder,elbow,wrist,hand}=joints[i]
     const [upper,[forearm,palm]]=arms[i]
     bone(legs[i][0],socket,knee);bone(legs[i][1],knee,ankle)
     bone(upper,shoulder,elbow);bone(forearm,elbow,wrist)
     tip.set(0,0,-.105).applyQuaternion(hand.group.quaternion).add(hand.group.position)
     bone(palm,wrist,tip)
   }
   let n=0
   for(const k of rows){
     const row=k*stride*4
     const height=cells[row+157*4+3],sweep=cells[row+158*4+3]
     for(const i of columns){
       const v=wave[n++].fromArray(cells,row+4*i)
       if(i<=75){v.y*=height;v.x+=sweep*smooth(-4.9,.91,v.x)}
     }
   }
   refit()
 }
 return {texture,paint,update}
}
