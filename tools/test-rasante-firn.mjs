import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'

// A sheared UV field on horizontal snow can masquerade as crisp detail.
// Opposite shoulders of the flight line are measured independently.
export function bed(d){
 const y=i=>d[4*i+1]
 return [[275,508],[818,508]].map(([x0,y0])=>{
  const tiles=[]
  for(let a=x0;a<x0+168;a+=24)for(let b=y0;b<y0+192;b+=24){
   let xx=0,xy=0,yy=0
   for(let x=a;x<a+24;x++)for(let z=b;z<b+24;z++){
    const k=x+z*1280
    const gx=y(k+2)-y(k-2),gy=y(k+2560)-y(k-2560)
    xx+=gx*gx;xy+=gx*gy;yy+=gy*gy
   }
   tiles.push(Math.hypot(xx-yy,2*xy)/Math.max(1,xx+yy))
  }
  tiles.sort((a,b)=>a-b)
  return {blocks:tiles.length,median:tiles[28],p90:tiles[50],strong:tiles.filter(x=>x>.75).length}
 })
}
export async function evaluateFloor(files){
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--disable-gpu']})
 try{
  const p=await b.newPage()
  await p.addScriptTag({content:'window.bed='+bed.toString()})
  const reports=[]
  for(const file of files){
   const bytes=fs.readFileSync(file)
   const areas=await p.evaluate(async url=>{
    const im=new Image();im.src=url;await im.decode()
    if(im.width!==1280||im.height!==720)throw Error('Encuadre inesperado')
    const c=document.createElement('canvas');c.width=1280;c.height=720
    const g=c.getContext('2d')
    g.drawImage(im,0,0)
    return window.bed(g.getImageData(0,0,1280,720).data)
   },'data:image/jpeg;base64,'+bytes.toString('base64'))
   reports.push({image:createHash('sha256').update(bytes).digest('hex'),areas})
  }
  return reports
 }finally{await b.close()}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const name=process.argv[2]
 assert(/^[a-z0-9_-]{1,48}$/i.test(name))
 const dir='qa/rasante/'+name+'/'
 const [A,B]=await evaluateFloor(['A','B'].map(t=>dir+t+'-1050-chase.jpg'))
 console.table([...A.areas,...B.areas])
 fs.writeFileSync(dir+'floor.json',JSON.stringify({A,B},null,2)+'\n')
 assert(B.areas.every(q=>q.median<.6&&q.strong<14),'Suelo con líneas paralelas a 1050 m')
}
