import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage()
 const svg=readFileSync('src/arcade-ios.svg','utf8')
 for(const [size,name] of [[180,'arcade-ios-180'],[64,'arcade-64']]){
   await p.setViewportSize({width:size,height:size})
   await p.setContent('<style>body{margin:0}svg{display:block;width:100%;height:100%}</style>'+svg)
   await p.screenshot({path:'docs/'+name+'.png'})
 }
}finally{await b.close()}
