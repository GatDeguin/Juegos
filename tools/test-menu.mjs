// La biblioteca debe funcionar también desde el disco sin pedir la cámara.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {existsSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright'

const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const out=process.env.ESTUDIO_OUT||'qa'
if(!process.env.MEMORIA)mkdirSync(out,{recursive:true})
const failures=[]
const setup=async (file,options={},hash='')=>{
  const p=await browser.newPage({viewport:{width:1280,height:720},...options})
  p.on('pageerror',e=>failures.push(e.message))
  p.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,180))})
  p.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())})
  await p.context().setOffline(true)
  await p.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=()=>{throw Error('Cámara en la biblioteca')}
    let buttons=[]
    navigator.getGamepads=()=>[{axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i)}))}]
    window.pad=(...b)=>{buttons=b;dispatchEvent(new Event('gamepadconnected'))}
  })
  await p.goto(pathToFileURL(file).href+hash)
  await p.evaluate(()=>document.fonts.ready)
  return p
}
const theme=async(p,s)=>{
  await p.click('#themeBtn')
  await p.click('[data-skin="'+s+'"]')
  assert.equal(await p.getAttribute('html','data-style'),s)
}
const active=p=>p.locator('nav .active h2').textContent()
async function verify(p,file){
  assert.match(await p.title(),/^FICHINES\b/)
  assert.equal(await p.getByRole('heading',{level:1,name:'FICHINES',exact:true}).count(),1)
  assert.equal(await p.getAttribute('meta[name=apple-mobile-web-app-title]','content'),'FICHINES')
  const names=await p.locator('nav a').evaluateAll(links=>links.map(a=>a.getAttribute('href')))
  assert.equal(names.length,23)
  assert.equal(new Set(names).size,23)
  assert.deepEqual(names.slice(-10),file==='Jugar.html'
    ?['Chuza.html','Ultima-Ronda-Offline.html','Pique-Offline.html','Tercer-Toque.html','Polvareda.html','Apogeo.html','Peralte.html','Torrente-Offline.html','Nacar.html','Riendas.html']
    :['Chuza.html','Ultima-Ronda.html','Pique.html','Tercer-Toque.html','Polvareda.html','Apogeo.html','Peralte.html','Torrente.html','Nacar.html','Riendas.html'])
  assert.deepEqual(await p.locator('nav a .num').allTextContents(),names.map((_,i)=>String(i+1).padStart(2,'0')))
  for(const name of names)assert.ok(existsSync(new URL(name,pathToFileURL(file))),name)
  const loaded=await p.evaluate(async()=>{
    const img=new Image(),css=getComputedStyle(document.querySelector('nav .art')).backgroundImage
    img.src=css.slice(5,-2);await img.decode()
    return img.naturalWidth===2*img.naturalHeight
  })
  assert.ok(loaded)
  for(const tag of ['surf','bike','sword','wings','pins','darts','hoop','net','moto','longboard','raft','dive','ride']){
    const selector='nav a[data-'+tag+']'
    const card=p.locator(selector)
    await card.focus()
    await p.waitForSelector(selector+'.active')
    const views=await card.locator('.art').evaluate(async art=>{
      const images=[]
      for(const pseudo of ['::before','::after']){
        const css=getComputedStyle(art,pseudo)
        const image=new Image()
        image.src=css.backgroundImage.slice(5,-2)
        await image.decode()
        images.push([css.animationName,image.naturalWidth,image.naturalHeight])
      }
      return images
    })
    const size=tag==='moto'?[1600,900]:['wings','longboard','raft','dive','ride'].includes(tag)?[1280,720]:[912,756]
    assert.deepEqual(views,[['gamePreview',...size],['gamePreview',...size]],tag)
    assert.ok(await p.locator('#spot[data-'+tag+']').count(),tag)
  }
  await p.keyboard.press('Home')
  await p.keyboard.press('ArrowLeft')
  assert.equal(await active(p),'Riendas')
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('ArrowDown')
  assert.equal(await active(p),'Esgrima')
  await p.keyboard.press('ArrowDown')
  assert.equal(await active(p),'Pique')
  await p.keyboard.press('ArrowLeft')
  assert.equal(await active(p),'La Última Ronda')
  await p.keyboard.press('ArrowDown')
  assert.equal(await active(p),'Riendas')
  await p.keyboard.press('ArrowUp')
  assert.equal(await active(p),'La Última Ronda')
  await p.keyboard.press('Home')
  await p.keyboard.press('1')
  await p.evaluate(()=>pad(15))
  await p.waitForSelector('nav a:nth-child(2).active')
  await p.evaluate(()=>pad())
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'false')
  await p.click('#themeBtn')
  await p.keyboard.press('Escape')
  assert.equal(await p.isVisible('#themes'),false)
  await p.click('#shuffle')
  await p.waitForFunction(()=>!document.documentElement.classList.contains('rolling'))
  assert.notEqual(await active(p),'Vector Zero')
  for(const style of ['neon','comic','orbit']){
    await theme(p,style)
    for(const [width,height] of [[320,568],[390,844],[768,1024],[844,390],[960,540],[1280,720],[1366,768],[1920,1080]]){
      await p.setViewportSize({width,height})
      const check=await p.evaluate(()=>{
        const views=Array.from(document.links)
        return {
          width:document.documentElement.scrollWidth<=innerWidth,
          horizontal:views.every(a=>a.getBoundingClientRect().right<=innerWidth+1),
          title:views.every(a=>{
            const h=a.querySelector('h2')
            return h.scrollHeight<parseFloat(getComputedStyle(h).fontSize)*1.3
          }),
          fit:innerWidth<innerHeight||document.documentElement.scrollHeight<=innerHeight+1
        }
      })
      assert.ok(Object.values(check).every(Boolean),style+' '+width+' '+JSON.stringify(check))
    }
    await p.setViewportSize({width:1280,height:720})
    await p.mouse.move(0,0)
    await p.keyboard.press('1')
    await p.waitForTimeout(920)
    if(!process.env.MEMORIA&&file.startsWith('docs'))await p.screenshot({path:out+'/menu-'+style+'.jpg',quality:94})
    if(style==='orbit'){
      await p.click('#next')
      assert.equal(await active(p),'Vector Zero')
      await p.click('#prev')
      assert.equal(await active(p),'Pulso Boxing')
    }
  }
  await p.click('#themeBtn')
  await p.click('#motion')
  await p.reload()
  assert.equal(await p.getAttribute('html','data-style'),'orbit')
  assert.equal(await p.getAttribute('#motion','aria-checked'),'false')
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'false')
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
  assert.ok(await p.evaluate(()=>document.getAnimations().length===0))
  for(const [i,id] of ['chuza','ultima-ronda','pique','tercer-toque','polvareda','apogeo','peralte','torrente','nacar','riendas'].entries()){
    await p.mouse.move(0,0)
    for(const digit of String(i+14))await p.keyboard.press(digit)
    assert.equal(await p.getAttribute('nav a.active','id'),id)
    await p.keyboard.press('Enter')
    await p.waitForURL('**/'+names[13+i],{timeout:60000})
    await p.locator('a[data-fichines]').click({timeout:90000})
    await p.waitForURL(pathToFileURL(file).href+'#'+id)
    assert.equal(await p.getAttribute('nav a.active','id'),id)
    assert.equal(await p.getAttribute('html','data-style'),'orbit')
  }
  await p.keyboard.press('End')
  for(const title of ['Riendas','Nácar','Torrente','Peralte','Apogeo','Polvareda','Tercer Toque','Pique','La Última Ronda','Chuza','Liza']){
    assert.equal(await active(p),title)
    await p.keyboard.press('ArrowLeft')
  }
  assert.equal(await active(p),'Rasante')
  assert.ok(await p.locator('nav a[data-wings] .art').evaluate(el=>
    ['::before','::after'].every(pseudo=>getComputedStyle(el,pseudo).animationName==='none')))
  await p.keyboard.press('Enter')
  await p.waitForURL(file==='Jugar.html'?'**/Rasante-Offline.html':'**/Rasante.html')
  await p.click('a.brand')
  await p.waitForURL(pathToFileURL(file).href+'#rasante')
  await p.locator('nav a[data-surf]').click()
  await p.waitForURL(file==='Jugar.html'?'**/Brava-Offline.html':'**/Brava.html')
  await p.click('a.library')
  await p.waitForURL(pathToFileURL(file).href+'#brava')
  await p.keyboard.press('9')
  assert.equal(await active(p),'Desnivel')
  await p.keyboard.press('Enter')
  await p.waitForURL(file==='Jugar.html'?'**/Desnivel-Offline.html':'**/Desnivel.html')
  await p.click('a.brand')
  await p.waitForURL(pathToFileURL(file).href+'#desnivel')
  await p.keyboard.press('0')
  assert.equal(await active(p),'FILO')
  await p.keyboard.press('Enter')
  await p.waitForURL(file==='Jugar.html'?'**/FILO-Offline.html':'**/FILO.html')
  await p.waitForSelector('#begin')
  await p.close()
  const direct=await setup(file,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'},'#nacar')
  assert.equal(await direct.getAttribute('nav a[aria-current=true]','id'),'nacar')
  assert.equal(await direct.textContent('#nacar .num'),'22')
  await direct.waitForFunction(()=>{
    const r=document.querySelector('#nacar').getBoundingClientRect()
    return r.height>0&&r.top>=0&&r.bottom<=innerHeight
  })
  await direct.tap('#guideBtn')
  assert.equal(await direct.textContent('#gameName'),'Nácar')
  assert.equal(await direct.textContent('#count'),'22 / 23')
  await direct.tap('#launchGuide')
  await direct.waitForURL('**/Nacar.html')
  await direct.tap('a.library')
  await direct.waitForURL(pathToFileURL(file).href+'#nacar')
  assert.equal(await active(direct),'Nácar')
  await direct.close()
  console.log(file,'OK')
}
try{
  await verify(await setup('docs/index.html'),'docs/index.html')
  if(existsSync('Jugar.html'))await verify(await setup('Jugar.html'),'Jugar.html')
  const mobile=await setup('docs/index.html',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  await mobile.tap('#themeBtn')
  assert.ok(await mobile.isDisabled('#motion'))
  await mobile.tap('[data-skin="orbit"]')
  await mobile.tap('#next')
  assert.equal(await active(mobile),'Vector Zero')
  await mobile.tap('#prev')
  await mobile.tap('#go')
  await mobile.waitForURL('**/Pulso.html')
  await mobile.close()
  assert.deepEqual(failures,[])
  console.log('Biblioteca, 23 enlaces, estilos, movimiento, teclado, mando simulado y pantalla táctil OK')
}finally{await browser.close()}
