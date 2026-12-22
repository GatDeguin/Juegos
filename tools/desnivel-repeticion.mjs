import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {blocks} from '../src/desnivel/race.mjs'
const dest='qa/desnivel/rsi/'+process.argv[2]
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',console.log)
 const file=process.env.DESNIVEL_HTML||(process.env.INITIAL?'qa/desnivel/rsi/00-base/Desnivel-Offline.html':'docs/Desnivel.html')
 await p.goto(pathToFileURL(file).href+'#qa')
 await p.click('#keyboard');await p.click('#start')
 await p.waitForTimeout(1000)
 const times=await p.evaluate(blocks=>{
   const times={}
   __dh.simulate(r=>{
     times[Math.floor(r.s)]=r.t
     const next=blocks.find(([s])=>s>=r.s-1.25&&s<r.s+20)
     return {turn:Math.max(-1,Math.min(1,((next?(next[1]<0?1:-1)*1.9:0)-r.x)*.66)),go:1,brake:0,jump:r.s>733&&r.s<740&&!r.hold}
   },1280)
   return {times,center:__dh.r.bestAt}
 },blocks)
 await p.click('#replay')
 for(const s of [734,736,744,748,751,755,762,769,771,775,790]){
   await p.locator('#scrub').evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},1000*(times.times[s]-times.center+3)/4.6)
   await p.screenshot({path:dest+'/'+s+'s.jpg',quality:94})
 }
}finally{await browser.close()}
