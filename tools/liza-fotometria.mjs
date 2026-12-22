// Estadística local de luminancia. No guarda imágenes, identidades ni texturas.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

// Ojos en orden de pantalla. La distancia interpupilar es la unidad de escala.
// Las coordenadas se anotaron en una previsualización con estas anchuras.
const sources=[
 [0,"https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=960&q=92&fit=max",303.33,[123,146,186,148]],
 [1,"https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=960&q=92&fit=max",303.33,[124,133,178,133]],
 [5,"https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=960&q=92&fit=max",303.33,[162,154,232,156]],
 [7,"https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=960&q=92&fit=max",303.33,[122,138,162,137]],
 [2,"https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=960&q=92&fit=max",303.33,[114,156,170,154]],
 [8,"https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=960&q=92&fit=max",303.76,[141,151,191,160]]
]
export function medirRetrato(image,eyes){
  const [l,t,r,b]=eyes,d=Math.hypot(r-l,b-t)
  if(!(r>l&&d>=84))throw Error('Escala insuficiente para medir el rostro')
  const n=84,cv=document.createElement('canvas')
  cv.width=192;cv.height=208
  const ctx=cv.getContext('2d',{willReadFrequently:true})
  ctx.translate(96,76)
  ctx.rotate(-Math.atan2(b-t,r-l))
  ctx.scale(n/d,n/d)
  ctx.translate(-(l+r)*.5,-(t+b)*.5)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0)
  const px=ctx.getImageData(0,0,192,208).data
  function region(x,y,rx,ry){
    const lum=[],red=[]
    for(let j=0;j<208;j++)for(let i=0;i<192;i++){
      if((((i-96)/n-x)/rx)**2+(((j-76)/n-y)/ry)**2>1)continue
      const k=(j*192+i)*4
      if(px[k+3]!==255)throw Error('La muestra cae fuera del plano')
      lum.push(.2126*px[k]+.7152*px[k+1]+.0722*px[k+2])
      red.push((px[k]-px[k+1])/(px[k]+px[k+1]+20))
    }
    lum.sort((a,b)=>a-b)
    const q=p=>lum[Math.round(p*(lum.length-1))]
    return {med:q(.5),dark:q(.10),light:q(.90),red:red.reduce((a,b)=>a+b,0)/red.length}
  }
  const nostril=region(0,.71,.225,.107)
  const sides=[-1,1].map(s=>{
    const eye=region(.5*s,0,.209,.089),brow=region(.5*s,-.196,.24,.084)
    const cheek=region(.54*s,.36,.16,.115),fore=region(.26*s,-.478,.15,.106)
    const under=region(.48*s,.162,.22,.07)
    const norm=cheek.med+9
    return {
      parpado:(eye.med+9)/norm,arco:(brow.med+9)/norm,ojera:(under.med+9)/norm,
      mirada:(eye.light-eye.dark)/norm,relieve:(fore.light-fore.dark)/norm,
      nariz:(nostril.dark+9)/norm,matiz:cheek.red-fore.red
    }
  })
  return Object.fromEntries(Object.keys(sides[0]).map(k=>[k,(sides[0][k]+sides[1][k])*.5]))
}

export const escala={parpado:.2,arco:.24,ojera:.14,mirada:.25,relieve:.15,nariz:.27,matiz:.055}
export function centro(rows){
  assert.ok(rows.length)
  return Object.fromEntries(Object.keys(escala).map(k=>{
    const a=rows.map(x=>x[k]).sort((a,b)=>a-b),n=a.length
    assert.ok(a.every(Number.isFinite),'Muestra inválida '+k)
    return [k,(a[Math.floor((n-1)*.5)]+a[Math.floor(n*.5)])*.5]
  }))
}
export function distancia(sample,target){
  const delta=Object.keys(escala).map(k=>Math.abs(sample[k]-target[k])/escala[k])
  assert.ok(delta.every(Number.isFinite))
  return delta.reduce((a,b)=>a+b,0)/delta.length
}
export const statsFile='tools/liza-referencias.json'
async function preparar(root){
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
  try{
    const page=await browser.newPage({offline:true})
    await page.addScriptTag({content:'window.analyze='+medirRetrato.toString()})
    const rows=[]
    for(const [i,url,w,xy] of sources){
      const file=fs.readFileSync(root+'/luz'+i+'.jpg')
      const vector=await page.evaluate(async({data,w,xy})=>{
        const im=new Image()
        im.src='data:image/jpeg;base64,'+data
        await im.decode()
        return analyze(im,xy.map(x=>x*im.naturalWidth/w))
      },{data:file.toString('base64'),w,xy})
      rows.push({url,sha256:createHash('sha256').update(file).digest('hex'),vector})
    }
    const train=rows.slice(0,4),hold=rows.slice(4)
    const output={train,hold,ajuste:centro(train.map(x=>x.vector)),reserva:centro(hold.map(x=>x.vector))}
    console.log(output.ajuste,output.reserva)
    fs.writeFileSync(statsFile,JSON.stringify(output,null,2)+'\n')
  }finally{await browser.close()}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await preparar(process.argv[2]||'qa/liza-rsi/fotometria-fuentes')
