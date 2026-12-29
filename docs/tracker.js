// Dedicated local workers return landmarks only. A single worker handles smaller CPUs.
// The worker and all its assets share the same project directory.
const asset=path=>new URL(path,self.location.href).href
importScripts(asset('vision/tasks.js'))
const {FilesetResolver,HandLandmarker,FaceLandmarker,PoseLandmarker}=self.vision
let hands, face, pose, boxing=false, frame=0, corner=false
const options = file => ({baseOptions:{modelAssetPath:asset('models/'+file+'.task'),delegate:'CPU'},runningMode:'VIDEO'})
// The combined Pulso worker must finish both hands and shoulders for each
// video frame. Each model can independently fall back to CPU. Never restart
// the stream or run the other model twice when a GPU context is lost.
async function detector(api,files,spec,accelerate){
  const cpu=()=>api.createFromOptions(files,spec)
  if(accelerate&&self.OffscreenCanvas){
    try{
      const model=await api.createFromOptions(files,{...spec,baseOptions:{...spec.baseOptions,delegate:'GPU'}})
      return {model,cpu}
    }catch{}
  }
  return {model:await cpu()}
}
async function retryOnCPU(task,image,time,error){
  if(!task.cpu)throw error
  try{task.model.close()}catch{}
  task.model=await task.cpu()
  task.cpu=null
  return task.model.detectForVideo(image,time)
}
async function setup(role){
  const files=await FilesetResolver.forVisionTasks(asset('vision/wasm'))
  // Pulso on multi-core devices runs iris detection with the slower
  // hand channel. A punch never waits for a face scan.
  corner=role==='corner'
  boxing=role==='ring'||role==='boxing'||role==='strike'
  if(role!=='view'&&role!=='ring'&&role!=='strike')hands=await detector(HandLandmarker,files,{...options('hand'),numHands:2,
    minHandDetectionConfidence:.44,minHandPresenceConfidence:.42,minTrackingConfidence:.44},role==='boxing')
  if(role!=='hands'&&role!=='strike')face=await FaceLandmarker.createFromOptions(files,{...options('face'),numFaces:1,minFaceDetectionConfidence:.45})
  if(role!=='hands'&&!corner){
    const spec={...options('pose'),numPoses:1,minPoseDetectionConfidence:.45}
    pose=await detector(PoseLandmarker,files,spec,role==='strike'||role==='boxing')
  }
  postMessage({ready:true,delegate:pose?.cpu?'GPU':'CPU'})
}
// Short-baseline image motion for frontal punches. A pose estimate can turn
// its back to the camera when the fist hides the nose. Track a local patch
// through that ambiguity, without sending any pixels out of this worker.
let plane,previousFrame
const limit=(x,a,b)=>Math.max(a,Math.min(b,x))
function boxingFlow(image,pose,time){
  if(!pose||!self.OffscreenCanvas){previousFrame=null;return}
  const width=256,height=Math.round(width*image.height/image.width)
  if(!plane||plane.canvas.height!==height){
    plane=new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true})
    previousFrame=null
  }
  if(!plane)return
  plane.setTransform(-1,0,0,1,width,0)
  plane.drawImage(image,0,0,width,height)
  const pixels=plane.getImageData(0,0,width,height).data
  const old=previousFrame&&time-previousFrame.time<140?previousFrame:null
  const span=(pose[12].x-pose[11].x)*width
  const size=old?limit(Math.abs(span),old.size*.955,old.size*1.045):Math.abs(span)
  if(size<12){previousFrame=null;return}
  const unstable=span<.72*size
  const paths=[0,1].map(i=>{
    const id=span<0?1-i:i,a=pose[15+id],b=pose[19+id]
    const x=(a.x+b.x)*.5*width,y=(a.y+b.y)*.5*height
    const prior=old?.paths[i]
    const point={x,y,quality:0}
    const inside=(u,v,r)=>u>r&&u<width-r&&v>r&&v<height-r
    const radius=limit(Math.round(size*.26),6,22)
    if(!prior||!inside(prior.x,prior.y,radius+2))return point
    const src=old.pixels
    const stride=Math.max(2,Math.floor(radius/3))
    let loss=Infinity,bx=0,by=0
    const ox=Math.round(prior.x),oy=Math.round(prior.y)
    const match=(u,v,s)=>{
      if(!inside(u,v,radius*s+1))return
      const dx=u-ox,dy=v-oy
      let cost=(dx*dx+dy*dy)*1.7+Math.abs(s-1)*220
      for(let j=-3;j<=3;j++){
        const ra=(oy+j*stride)*width+ox,rb=(v+Math.round(j*stride*s))*width+u
        for(let k=-3;k<=3;k++){
          const p=(ra+k*stride)*4,q=(rb+Math.round(k*stride*s))*4
          cost+=Math.abs(src[p]-pixels[q])+Math.abs(src[p+1]-pixels[q+1])+Math.abs(src[p+2]-pixels[q+2])
        }
        if(cost>=loss)return
      }
      if(cost<loss){loss=cost;bx=u;by=v}
    }
    const reach=limit(Math.ceil(size*.29),6,26)
    const pitch=Math.max(2,Math.round(reach/5))
    match(ox,oy,1)
    if(loss>160){
      for(let j=-reach;j<=reach;j+=pitch)for(let k=-reach;k<=reach;k+=pitch)
        match(ox+k,oy+j,1)
      const u=bx,v=by
      for(let j=-pitch;j<=pitch;j++)for(let k=-pitch;k<=pitch;k++)
        for(const z of [.86,1,1.14])match(u+k,v+j,z)
    }
    const quality=limit(1-loss/5400,0,1)
    if(quality<.22)return point
    const gap=Math.hypot(x-bx,y-by)/size
    const blend=unstable?.01:gap<.18?.25:gap>.68?.55:.075
    return {x:bx+(x-bx)*blend,y:by+(y-by)*blend,quality}
  })
  previousFrame={paths,pixels,time,size}
  return paths.map(a=>({...a,x:a.x/width,y:a.y/height}))
}

const point=p=>({x:1-p.x,y:p.y,z:p.z,visibility:p.visibility})
self.onmessage=async({data:{image,time,role,profile}})=>{
  if(!image) {setup(role).catch(e=>postMessage({error:String(e)}));return}
  try {
    const out={time},start=profile?performance.now():0
    if(hands){
      let h
      try{h=hands.model.detectForVideo(image,time)}
      catch(error){h=await retryOnCPU(hands,image,time,error)}
      out.hands=h.landmarks.map((lm,i)=>({
        points:lm.map(point),world:h.worldLandmarks[i].map(({x,y,z})=>({x,y,z})),
        right:h.handedness[i][0].categoryName==='Right',confidence:h.handedness[i][0].score
      }))
    }
    if(face&&(corner||boxing?frame%4===0:!hands||frame%2===0)){
      const f=face.detectForVideo(image,time).faceLandmarks[0]
      out.face=f?[33,133,362,263,468,473,1,10,152].map(j=>point(f[j])):null
    }
    if(pose&&(boxing||(hands?frame%4===1:frame%2===0))){
      const task=profile?performance.now():0
      let result
      try{result=pose.model.detectForVideo(image,time)}
      catch(error){
        previousFrame=null
        result=await retryOnCPU(pose,image,time,error)
        out.delegate='CPU'
      }
      const end=profile?performance.now():0
      const body=result.landmarks[0]
      if(boxing&&!body)previousFrame=null
      if(boxing&&body&&result.worldLandmarks?.[0]){
        out.pose=body.map(point)
        try{out.paths=boxingFlow(image,out.pose,time)}catch{previousFrame=null;plane=null}
        out.world=result.worldLandmarks[0].map(({x,y,z})=>({x,y,z}))
      }
      out.body=body?[11,12,13,14,15,16,23,24].map(j=>point(body[j])):null
      if(profile){const done=performance.now();out.cost=[end-task,done-end,done-start]}
    }
    frame++
    postMessage(out)
  } catch(e) {postMessage({error:String(e)})} finally {image.close()}
}
