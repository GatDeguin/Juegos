import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {pathToFileURL,fileURLToPath} from 'node:url'
const b=await chromium.launch({channel:'chrome'})
const errors=[]
try{
const p=await b.newPage({viewport:{width:1400,height:900},offline:true})
p.on('pageerror',err=>errors.push(err.message))
p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,135))})
await p.goto(pathToFileURL('revision-fichines/index.html').href)
console.log(errors.slice(0,4))
assert.equal(await p.locator('.game').count(),23)
console.log('Filas',await p.locator('article').count())
for(const el of await p.locator('a[href],img[src]').evaluateAll(nodes=>nodes.map(n=>n.href||n.src))){
 if(el.startsWith('file:')&&!fs.existsSync(fileURLToPath(el)))errors.push('Referencia ausente '+el)
}
await p.screenshot({path:'qa/fichines-23/matriz.jpg',quality:90})
for(let i=1;i<=23;i++){
 await p.selectOption('#game',String(i))
 assert.ok(await p.locator('article').count()>=10)
}
await p.selectOption('#game','19')
await p.selectOption('#pr','3')
assert.ok((await p.locator('article').count())>=3)
await p.click('#reset')
await p.fill('#search','Kibo')
assert.ok(await p.locator('.game').count()>=1)
await p.click('#reset')
await p.selectOption('#state','Verificado')
assert.equal(await p.locator('article').count(),23)
await p.click('#reset')
await p.setViewportSize({width:390,height:844})
await p.selectOption('#game','22')
await p.locator('details').nth(2).locator('summary').click()
await p.waitForTimeout(150)
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390)
assert.deepEqual(errors,[])
console.log('Matriz · filtros, referencias, retorno a 23 títulos y ancho móvil OK')
}finally{await b.close()}
