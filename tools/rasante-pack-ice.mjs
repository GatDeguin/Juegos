// Fragment of the front face away from the trees. Estimate a material
// response, not a measured elevation. See informes/rasante/Materiales.md.
import {chromium} from 'playwright'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const data=fs.readFileSync(process.argv[2]||'.work/rasante/ice10/source1.jpg')
assert.equal(createHash('sha256').update(data).digest('hex'),'e48552a423f4de4bdf2142cb7dce01b1ce2b8cfb45ef9f9f924c3cc8b9eab369')
const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const p=await b.newPage()
 const file=await p.evaluate(async url=>{
  const im=new Image();im.src=url;await im.decode()
  const n=1024,c=document.createElement('canvas');c.width=n;c.height=n
  const g=c.getContext('2d',{willReadFrequently:true})
  g.drawImage(im,1664,494,3136,3136,0,0,n,n)
  const out=g.getImageData(0,0,n,n),d=out.data
  const intensity=new Float32Array(n*n),area=new Float64Array((n+1)*(n+1))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=x+n*y,j=(n+1)*(y+1)+x+1
   intensity[i]=(.4*d[4*i]+.6*d[4*i+1])/255
   area[j]=intensity[i]+area[j-1]+area[j-n-1]-area[j-n-2]
  }
  function mean(x,y,r){
   const x0=Math.max(0,x-r),x1=Math.min(n,x+r+1),y0=Math.max(0,y-r),y1=Math.min(n,y+r+1)
   const a=y0*(n+1),z=y1*(n+1)
   return (area[z+x1]+area[a+x0]-area[z+x0]-area[a+x1])/((x1-x0)*(y1-y0))
  }
  // R estimates open fissures, G the granular layer and B the coarse
  // surface. The glacier shader uses mirrored sampling at the boundaries.
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=x+n*y,a=intensity[i],b=mean(x,y,3),c=mean(x,y,21)
   d[4*i]=255*(1.28-1.35*a+.52*(c-b))
   d[4*i+1]=128+255*(4*(a-b)+1.1*(b-c))
   d[4*i+2]=255*(.85*b+.15*c)
  }
  g.putImageData(out,0,0)
  return c.toDataURL('image/webp',.95).split(',')[1]
 },'data:image/jpeg;base64,'+data.toString('base64'))
 fs.writeFileSync('src/rasante/serac.webp',Buffer.from(file,'base64'))
 console.log('Mapa glaciar',Buffer.from(file,'base64').length)
}finally{await b.close()}
