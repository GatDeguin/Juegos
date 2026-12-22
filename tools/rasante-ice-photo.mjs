import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Measure hue and level distribution separately from directional variation
// at three spatial scales. Avoid counting a horizontal smear as fine texture.
export function describeIce(d){
 const v=[],cyan=[],blue=[]
 let clip=0
 for(let i=0;i<d.length;i+=4){
  const y=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]
  if(y>249||y<6)clip++
  v.push(y);cyan.push(d[i+1]-d[i]);blue.push(d[i+2]-d[i+1])
 }
 const stats=[]
 for(const a of [cyan,blue]){
  a.sort((a,b)=>a-b)
  for(const p of [.16,.5,.84])stats.push(a[Math.floor(p*a.length)])
 }
 const s=[...v].sort((a,b)=>a-b)
 for(const p of [.09,.34,.66,.91])stats.push(.75*s[Math.floor(p*s.length)])
 for(const step of [1,4,12]){
  let x=0,y=0,n=0
  for(let i=step*112;i<v.length;i++)if(i%112>=step){
   x+=Math.abs(v[i]-v[i-step]);y+=Math.abs(v[i]-v[i-112*step]);n++
  }
  const k=step===1?3.5:step===4?1.85:1.25
  stats.push(k*x/n,k*y/n)
 }
 return {stats,clip:clip/v.length}
}
const files=[
 ['source0.jpg','Muralla_de_hielo_en_el_Glaciar_Perito_Moreno.jpg','798d2ab0537cb229cdfe97ac5a8dc118bafb4d4ba2419be965123fea9f1ab3ea'],
 ['source1.jpg','Closeup_of_cracks_in_ice_Perito_Moreno_Glacier_Los_Glaciares_National_Park_Argentina.jpg','e48552a423f4de4bdf2142cb7dce01b1ce2b8cfb45ef9f9f924c3cc8b9eab369'],
 ['thumb3.jpg','Blue_ice_(9997830314).jpg','89d50827e9b73402ac44db4ce1a4ed4ec2530aa156d3f8ed46b5b1ae438d5299']
]
const regions=[
 [[.028,.283,.178,.685],[.219,.279,.365,.706],[.403,.252,.493,.578]],
 [[.11,.14,.29,.56],[.375,.25,.598,.682],[.708,.297,.91,.859]],
 [[.18,.237,.361,.494],[.299,.37,.535,.738],[.517,.458,.794,.766],[.462,.18,.652,.46]]
]
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
 try{
  const p=await b.newPage(),records=[]
  for(const [i,[file,title,hash]] of files.entries()){
   const bytes=fs.readFileSync((process.argv[2]||'.work/rasante/ice10')+'/'+file)
   assert.equal(createHash('sha256').update(bytes).digest('hex'),hash)
   const values=await p.evaluate(async ([url,boxes])=>{
    const img=new Image();img.src=url;await img.decode()
    const c=document.createElement('canvas');c.width=112;c.height=144
    const g=c.getContext('2d',{willReadFrequently:true})
    return boxes.map(([x,y,u,v])=>{
     g.drawImage(img,x*img.width,y*img.height,(u-x)*img.width,(v-y)*img.height,0,0,112,144)
     return [...g.getImageData(0,0,112,144).data]
    })
   },['data:image/jpeg;base64,'+bytes.toString('base64'),regions[i]])
   for(const [j,value] of values.entries())records.push({source:i,region:regions[i][j],...describeIce(value)})
  }
  fs.writeFileSync('tools/rasante-ice-photo.json',JSON.stringify({files,records},null,2)+'\n')
  console.table(records.map(r=>r.stats.map(Math.round)))
 }finally{await b.close()}
}
