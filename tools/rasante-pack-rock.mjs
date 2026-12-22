// Offline GPU channel packing. Inputs are the 1K JPEG maps from
// https://polyhaven.com/a/cliff_side (CC0). No downloads at build or play time.
import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'

const dir=process.argv[2]||'.work/rasante/rock9'
const maps={
 diff:'5c6858541108fc34e5726ecf4d8d942d6301155c489e7341619260f2909570c5',
 arm:'6ec77eadb99d00a0a0e68ae40b09e4cc4931941ada1114e5a4d9dd94e8a046dd',
 disp:'ea5b276f7ecc84e0f8052229499d0db2af56907e26a66768509047fdff3507bd',
 nor_gl:'28583860810a7d6d8ffddeaaFF463408fc580338fd5a92c67b058207e75375a3'.toLowerCase()
}
const inputs=Object.entries(maps).map(([kind,sha])=>{
 const filename='cliff_side_'+kind+'_1k.jpg',buffer=fs.readFileSync(path.join(dir,filename))
 assert.equal(createHash('sha256').update(buffer).digest('hex'),sha,filename)
 return 'data:image/jpeg;base64,'+buffer.toString('base64')
})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const page=await browser.newPage()
 const packed=await page.evaluate(async files=>{
  const n=1024,c=document.createElement('canvas')
  c.width=c.height=n
  const g=c.getContext('2d',{willReadFrequently:true})
  const [diff,arm,disp,normal]=await Promise.all(files.map(async src=>{
   const im=new Image();im.src=src;await im.decode()
   if(im.width!==n||im.height!==n)throw Error('Wrong texture size')
   g.drawImage(im,0,0)
   return g.getImageData(0,0,n,n).data
  }))
  function pack(sample,quality){
   const dst=g.createImageData(n,n)
   for(let i=0;i<dst.data.length;i+=4)dst.data.set([...sample(i),255],i)
   g.putImageData(dst,0,0)
   return c.toDataURL('image/webp',quality).split(',')[1]
  }
  // Luminance, ambient occlusion, and height. Surface normal XY + roughness.
  const stone=pack(i=>[.2126*diff[i]+.7152*diff[i+1]+.0722*diff[i+2],arm[i],disp[i]],.93)
  const detail=pack(i=>[normal[i],normal[i+1],arm[i+1]],.92)
  // The vertex sampler uses the same displacement field as the shader.
  const levels=[]
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   let sum=0
   for(let j=y*8;j<y*8+8;j++)for(let k=x*8;k<x*8+8;k++)sum+=disp[(j*n+k)*4]
   levels.push(Math.round(sum/64))
  }
  return {stone,detail,levels:btoa(String.fromCharCode(...levels))}
 },inputs)
 for(const k of ['stone','detail']){
  const bytes=Buffer.from(packed[k],'base64')
  assert(bytes.toString('ascii',8,12)==='WEBP')
  fs.writeFileSync('src/rasante/face-'+k+'.webp',bytes)
  console.log(k,bytes.length)
 }
 fs.writeFileSync('src/rasante/face-heights.json',JSON.stringify({data:packed.levels})+'\n')
}finally{await browser.close()}
