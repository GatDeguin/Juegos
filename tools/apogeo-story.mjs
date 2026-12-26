import assert from 'node:assert/strict'
import {chapters} from '../src/apogeo/voyage.js'
export async function returnToEarth(page,shot,record=null){
 const waitFor=key=>page.waitForFunction(k=>document.querySelector('#play').dataset.segment===k&&!document.querySelector('#world[aria-busy]'),key,{timeout:65000})
 for(let k='return';k;k=chapters[k].next){
  await waitFor(k)
  await page.waitForTimeout(160)
  console.log('Historia',k)
  if(record)await record(k)
  if(chapters[k].manual){
   await page.locator('#target').waitFor({state:'visible'})
   const box=await page.locator('#target').boundingBox()
   assert.ok(box)
   const x=box.x+box.width/2,y=box.y+box.height/2
   const {width,height}=page.viewportSize()
   assert.ok(x>=0&&x<width&&y>=0&&y<height,k)
   await page.mouse.move(x,y)
   await shot(k)
   await page.mouse.down()
   await waitFor(chapters[k].next)
   await page.mouse.up()
  }else{
   if(k==='cupola'){
    await page.keyboard.press('KeyV')
    assert.match(await page.locator('#stay').innerText(),/cápsula/i)
    await page.keyboard.press('KeyH')
    assert.equal(await page.locator('#play').isHidden(),true)
    await page.waitForTimeout(4600)
    await shot('cupola')
    await page.keyboard.press('KeyH')
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(193)
    await page.keyboard.up('ArrowRight')
    await page.waitForTimeout(1450)
    await shot('mirada')
    await page.click('#stay')
    continue
   }
   if(k==='entry'){
    await page.keyboard.press('KeyH')
    assert.equal(await page.locator('#mission').isHidden(),true)
    await page.keyboard.press('KeyH')
   }
   if(k==='wait'){
    await page.keyboard.press('KeyH')
    assert.equal(await page.locator('#play').isHidden(),true)
    await page.keyboard.press('KeyH')
    if(!record){await page.keyboard.down('ArrowLeft');await page.waitForTimeout(380);await page.keyboard.up('ArrowLeft')}
   }
   await page.waitForTimeout(1000*({entry:8.8,canopy:2.4,splash:.28,wait:10,station:5,out:5.1}[k]??chapters[k].seconds*.54))
   await shot(k)
   if(k==='canopy'){
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(1040)
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.press('KeyV')
    await page.waitForFunction(()=>document.querySelector('#stage').textContent.includes('CABINA'))
    await page.waitForTimeout(980)
    await shot('cabina')
   }
   if(k==='splash'){
    await page.waitForTimeout(615)
    await shot('cristal')
    await page.keyboard.press('KeyV')
    await page.waitForTimeout(320)
    await shot('exterior')
   }
  }
 }
 await page.getByRole('heading',{name:'Rescate completado'}).waitFor()
}
