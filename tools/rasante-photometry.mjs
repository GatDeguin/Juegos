// Extract texture statistics only. The photographs remain outside the build.
// Crop coordinates refer to the original portrait-oriented JPEGs.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const sources=[
 ['Fitz_Roy_(east_face)_01.JPG','Gagea','3.0','d5043b4c1e14b4f99bf48fa6f7f3cc37bc153ad5896e98d5da729dc1b4731ac6'],
 ['Climber_on_Fitz_Roy.jpg','Kristoffer Szilas','4.0','78cbc4d741c24f2920614c4863d225b4d868a954c37da0bf6b62caaa1a78af1f'],
 ['Aguja_Poincenot_(east_face).JPG','Gagea','3.0','4e585fdc65c470e5c82fe4b1147f8d633a4f5285f9957a4288ed121c04ff3026'],
 ['Cracks_in_granite_cliff.jpg','W.carter','CC0','34de3b24f40a8df5d3825810e993f1dcaddae89d27d135193df9c9e9347197b6'],
 ['Climbers_on_El_Capitan_(25309010797).jpg','Mike McBey','BY','9a1ffe735d6a011825532c669c31a162afea9d533dca0a8f6980f77a646303ea']
]
const crops=[
 [0,[.46,.235,.614,.384]],[0,[.506,.351,.671,.51]],[0,[.34,.203,.481,.339]],
 [1,[.021,.728,.174,.876]],[1,[.431,.802,.572,.938]],
 [2,[.26,.51,.372,.618]],[2,[.33,.301,.444,.411]],
 [3,[.04,.036,.34,.549]],[3,[.53,.24,.882,.843]],[3,[.112,.436,.399,.927]],
 [4,[.033,.381,.30,.665]],[4,[.665,.082,.921,.354]],[4,[.614,.46,.878,.739]]
]
// Both camera and references use a 112x144 patch. Measure light structure
// in log space to reduce dependence on sun angle and scene exposure.
export function describeRock(pixels){
 const v=[],dim=112
 let clip=0
 for(let i=0;i<pixels.length;i+=4){
  const y=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]
  if(y<6||y>249)clip++
  v.push(100*Math.log((y+25)/125))
 }
 const ordered=[...v].sort((a,b)=>a-b)
 const at=p=>ordered[Math.floor(p*v.length)]
 const stats=[.13*at(.5),at(.5)-at(.07),at(.93)-at(.5),at(.75)-at(.25)]
 for(const step of [1,4,12]){
  let along=0,across=0,n=0
  for(let i=dim*step;i<v.length;i++)if(i%dim>=step){
   along+=Math.abs(v[i]-v[i-dim*step])
   across+=Math.abs(v[i]-v[i-step])
   n++
  }
  const gain=step===1?4:step===4?2:1
  stats.push(along/n*gain,across/n*gain)
 }
 return {stats,clip:clip/v.length}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
 try{
  const p=await b.newPage()
  const records=[]
  for(const [source,region] of crops){
   const file=fs.readFileSync((process.argv[2]||'.work/rasante/rock9')+'/photo'+source+'.jpg')
   assert.equal(createHash('sha256').update(file).digest('hex'),sources[source][3])
   const pixels=await p.evaluate(async([src,[u,v,x,y]])=>{
    const im=new Image();im.src=src;await im.decode()
    const c=document.createElement('canvas');c.width=112;c.height=144
    const ctx=c.getContext('2d')
    ctx.drawImage(im,u*im.width,v*im.height,(x-u)*im.width,(y-v)*im.height,0,0,112,144)
    return [...ctx.getImageData(0,0,112,144).data]
   },['data:image/jpeg;base64,'+file.toString('base64'),region])
   records.push({source,region,...describeRock(pixels)})
  }
  const metadata=sources.map(([file,author,version,sha256])=>({
   file:'https://commons.wikimedia.org/wiki/File:'+file,author,
   license:'https://creativecommons.org/'+(version==='CC0'?'publicdomain/zero/1.0/':version==='BY'?'licenses/by/2.0/':'licenses/by-sa/'+version+'/'),sha256
  }))
  fs.writeFileSync('tools/rasante-photometry.json',JSON.stringify({metadata,records},null,2)+'\n')
  console.table(records.map(r=>r.stats.map(x=>+x.toFixed(2))))
 }finally{await b.close()}
}
