import {chromium} from 'playwright'
import {readFileSync,writeFileSync} from 'node:fs'

// El acceso directo de Windows usa un ICO con una imagen PNG por escala.
function windowsIcon(images){
 const directory=Buffer.alloc(6+16*images.size)
 directory.writeUInt16LE(1,2)
 directory.writeUInt16LE(images.size,4)
 let entry=6,offset=directory.length
 for(const [size,png] of images){
   directory[entry]=directory[entry+1]=size===256?0:size
   directory.writeUInt16LE(1,entry+4)
   directory.writeUInt16LE(32,entry+6)
   directory.writeUInt32LE(png.length,entry+8)
   directory.writeUInt32LE(offset,entry+12)
   entry+=16
   offset+=png.length
 }
 return Buffer.concat([directory,...images.values()])
}

const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 const svg=readFileSync('src/arcade-ios.svg','utf8')
 await p.setContent('<style>body{margin:0}svg{display:block;width:100%;height:100%}</style>'+svg)
 const images=new Map()
 for(const size of [16,20,24,32,40,48,64,96,128,180,256]){
   await p.setViewportSize({width:size,height:size})
   const png=await p.screenshot()
   if(size===180)writeFileSync('docs/arcade-ios-180.png',png)
   else images.set(size,png)
 }
 writeFileSync('docs/arcade-64.png',images.get(64))
 writeFileSync('docs/arcade.ico',windowsIcon(images))
}finally{await b.close()}
