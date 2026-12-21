// Transcode the CC0 atlas files for the packed, offline WebGL asset.
import {chromium} from 'playwright'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
  const p=await b.newPage(),images={}
  for(const [key,size] of Object.entries({body:2048,eyes:512,brow:256,crop1:512,crop2:512,crop4:512})){
    const bytes=fs.readFileSync(process.argv[2]+'/'+key+'.png')
    images[key]=await p.evaluate(async([src,size])=>{
      const el=new Image()
      el.src=src;await el.decode()
      const tile=document.createElement('canvas')
      tile.width=size;tile.height=Math.round(size*el.height/el.width)
      const ctx=tile.getContext('2d')
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(el,0,0,tile.width,tile.height)
      return tile.toDataURL('image/webp',.88)
    },['data:image/png;base64,'+bytes.toString('base64'),size])
    console.log(key,images[key].length)
  }
  fs.writeFileSync('src/props/ring-textures.json',JSON.stringify(images)+'\n')
}finally{await b.close()}
