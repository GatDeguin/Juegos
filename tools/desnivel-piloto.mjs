import fs from 'node:fs'
import {blocks} from '../src/desnivel/race.mjs'

// Chrome procesa una silueta fija con el detector real. Las entradas de ruta se inyectan aparte.
export async function webcam(page){
  await page.evaluate(async src=>{
    const img=new Image();img.src=src;await img.decode()
    window.tracks=[]
    navigator.mediaDevices.getUserMedia=async()=>{
      const c=document.createElement('canvas');c.width=640;c.height=480
      const ctx=c.getContext('2d')
      const paint=()=>{
        ctx.fillStyle='#d7d1c5';ctx.fillRect(0,0,640,480)
        ctx.drawImage(img,img.width/4,0,img.width/4,img.height,217,6,206,464)
      }
      paint()
      const stream=c.captureStream(24),track=stream.getVideoTracks()[0]
      tracks.push(track)
      const timer=setInterval(()=>track.readyState==='ended'?clearInterval(timer):paint(),42)
      return stream
    }
  },'data:image/webp;base64,'+fs.readFileSync('src/desnivel/poses.webp').toString('base64'))
}
export async function ride(page,s,brake=false,bank=false){
  return page.evaluate(({blocks,s,brake,bank})=>{
    __dh.simulate(r=>{
      const next=blocks.find(([x])=>x>=r.s-1.25&&x<r.s+20)
      const goal=bank&&r.s>=1050&&r.s<1108?-3.55:next?(next[1]<0?1:-1)*1.9:0
      const slowing=brake&&r.s>s-(s===374?13:6)
      return {turn:Math.max(-1,Math.min(1,(goal-r.x)*.66)),go:slowing?0:1,brake:slowing?.62:0,jump:r.s>=733&&r.s<733.2&&!r.hold}
    },s)
    return {page:__dh.page,falls:__dh.r.falls,record:__dh.record}
  },{blocks,s,brake,bank})
}
