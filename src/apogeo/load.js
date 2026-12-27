// The portable edition carries everything inline. The web edition can
// show the menu and play without ever downloading the hand detector.
const pending=new Map()
export async function load(key){
 const data=window.orbitPack,src=data.files?.[key]
 if(!src||data.ready?.[key])return data
 if(!pending.has(key)){
  const script=document.createElement('script')
  script.src=src
  const request=new Promise((resolve,reject)=>{
   script.onload=()=>data.ready?.[key]?resolve(data):reject(new Error(key))
   script.onerror=()=>reject(new Error(key))
   document.head.appendChild(script)
  }).finally(()=>{script.remove();pending.delete(key)})
  pending.set(key,request)
 }
 return pending.get(key)
}

let radio
export async function audioBuffer(ctx,name){
 // A single failed script affects both voices and both ambient tracks.
 // Share one retry among all four decoders, including on a cold start.
 radio??=load('radio').catch(async()=>{
  await new Promise(resolve=>setTimeout(resolve,280))
  return load('radio')
 }).catch(error=>{radio=null;throw error})
 const {assets}=await radio
 const file=assets[name+'.wav']
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(file):Uint8Array.from(atob(file),c=>c.charCodeAt(0))
 return ctx.decodeAudioData(bytes.buffer)
}
