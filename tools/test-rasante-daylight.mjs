import {skylight} from '../src/rasante/skylight.mjs'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// One receiver, high enough above the virtual projection plane to be lit
// by all six directions. A rock roof must extinguish the light on the ice.
function panel(height,size,ice){
 const v=new Float32Array([-size,height,-1070-size,size,height,-1070-size,
  size,height,-1070+size,-size,height,-1070+size])
 const c=new Float32Array(v.length).fill(.73)
 const attributes={position:{array:v},color:{array:c}}
 return {start:1040,end:1100,m:{material:{defines:ice?{GLACIER:1}:{}},
  geometry:{attributes,index:{array:[0,1,2,0,2,3]}}},v,c}
}
const face=panel(-500,3,true),roof=panel(-490,25,false)
const before=face.v.slice()
skylight([face])
assert(face.c[1]>.99&&face.c[2]>.99)
skylight([face,roof])
assert(face.c[1]<.01&&face.c[2]<.01)
assert.equal(face.c[0],Math.fround(.73))
assert(roof.c.every(q=>q===Math.fround(.73)))
assert.deepEqual(face.v,before)

const [name,tag='B']=process.argv.slice(2)
assert([name,tag].every(k=>/^[a-z0-9_-]{1,48}$/i.test(k)))
const dir='qa/rasante/'+name+'/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--disable-gpu']})
try{
 const p=await browser.newPage(),results=[]
 for(const mode of ['pov','chase']){
  const shots=['A',tag].map(t=>fs.readFileSync(dir+t+'-1652-'+mode+'.jpg'))
  // The warm side of the spire is distinct from sky and cold ice at
  // x=640..666. Check those same rays in the candidate, not the whole sky.
  const match=await p.evaluate(async images=>{
   const c=document.createElement('canvas')
   c.width=1280;c.height=720
   const g=c.getContext('2d',{willReadFrequently:true})
   const warm=[]
   for(const src of images){
    const im=new Image();im.src=src;await im.decode()
    if(im.width!==1280||im.height!==720)throw Error('Revisar resolución')
    g.drawImage(im,0,0)
    const d=g.getImageData(640,196,26,60).data,a=[]
    for(let k=0;k<d.length;k+=4)a.push(d[k]>d[k+2]+18&&d[k]>d[k+1]+19)
    warm.push(a)
   }
   const visible=warm[0].filter(Boolean).length
   const same=warm[0].filter((lit,i)=>lit&&warm[1][i]).length
   return {visible,same,retained:same/visible}
  },shots.map(s=>'data:image/jpeg;base64,'+s.toString('base64')))
  results.push({mode,...match,images:shots.map(s=>createHash('sha256').update(s).digest('hex'))})
 }
 console.table(results.map(({images,...r})=>r))
 fs.writeFileSync(dir+(tag==='B'?'spire':tag)+'-view.json',JSON.stringify(results,null,2))
 assert(results.every(r=>r.visible>600&&r.retained>=.96),'La pared tapa el Fitz Roy')
}finally{await browser.close()}
