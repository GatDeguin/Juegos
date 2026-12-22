// Diagnostics only. Colour, local detail and spatial error are not a
// substitute for choosing which of two scenes looks more like the target.
import fs from 'node:fs'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

export const shots=[['0p',5],['61t',6],['144p',7],['310t',8],['399p',9],['495p',11],
  ['607t',12],['750p',13],['750t',14],['774t',15],['950p',16],['1098t',17],['1260p',18],['751s',19]]
export const titles=['Largada','Ciudad','Escaleras','Jardín','Pasaje','Fuente','Tejados','Salto · POV','Salto · 3.ª persona','Recepción','Bóvedas','Peralte','Meta','Repetición']
export function reference(n){
  const dir='propuestas/desnivel/capturas'
  const filename=fs.readdirSync(dir).find(name=>name.startsWith(String(n).padStart(2,'0')+'-'))
  if(!filename)throw Error('Falta la referencia '+n)
  return dir+'/'+filename
}
export async function measure(folder){
  const rows=[]
  const b=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
  try{
    const page=await b.newPage()
    await page.context().setOffline(true)
    for(const [shot,n] of shots){
      const file=folder+'/'+shot+'.jpg'
      if(!fs.existsSync(file))continue
      const urls=[reference(n),file].map(f=>'data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64'))
      const data=await page.evaluate(async urls=>{
        const w=360,h=202,c=document.createElement('canvas')
        c.width=w;c.height=h
        const ctx=c.getContext('2d',{willReadFrequently:true})
        const read=async src=>{
          const img=new Image();img.src=src;await img.decode()
          ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,w,h)
          const pixels=ctx.getImageData(0,0,w,h).data
          const bins=Array.from({length:3},()=>new Array(256).fill(0))
          const zones=Array.from({length:48},()=>[0,0,0,0])
          const values=[],energy=[]
          let total=0
          const luma=i=>.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2]
          for(let y=4;y<h-4;y++)for(let x=4;x<w-4;x++){
            // Same excluded regions for all tests, covering clock, speed, camera and webcam.
            if(x<82&&y<46||x>270&&(y<41||y>147)||x<54&&y>89)continue
            const i=(y*w+x)*4,z=zones[Math.floor(6*y/h)*8+Math.floor(8*x/w)]
            for(let k=0;k<3;k++){bins[k][pixels[i+k]]++;z[k]+=pixels[i+k]}
            z[3]++;total++
            values.push(luma(i))
            energy.push(Math.hypot(luma(i)-luma(i+4),luma(i)-luma(i+4*w)))
          }
          const sorted=a=>a.sort((x,y)=>x-y)
          const quantiles=a=>[.05,.5,.95].map(q=>+a[Math.floor(q*a.length)].toFixed(1))
          return {total,bins,zones,light:quantiles(sorted(values)),detail:quantiles(sorted(energy))}
        }
        const a=await read(urls[0]),b=await read(urls[1])
        let distance=0,regional=0,topBand=0
        const visibleTop=a.zones.slice(0,16).reduce((s,z)=>s+z[3],0)
        for(let k=0;k<3;k++){
          let balance=0
          for(let l=0;l<256;l++){
            balance+=a.bins[k][l]-b.bins[k][l]
            distance+=Math.abs(balance)
          }
          for(let i=0;i<a.zones.length;i++){
            const delta=Math.abs(a.zones[i][k]-b.zones[i][k])
            regional+=delta
            // Dos filas superiores, misma máscara de HUD. Incluye edificios,
            // copas y en algunas tomas el casco. No mide distancia física.
            if(i<16)topBand+=delta
          }
        }
        const round=x=>+(x/(a.total*3)).toFixed(2)
        return {tone:round(distance),spatial:round(regional),upper:+(topBand/(3*visibleTop)).toFixed(2),
          lightRef:a.light,light:b.light,detailRef:a.detail,detail:b.detail}
      },urls)
      rows.push({shot,n,...data})
    }
  }finally{await b.close()}
  if(!rows.length)throw Error('Sin imágenes en '+folder)
  fs.writeFileSync(folder+'/percepcion.json',JSON.stringify(rows,null,2))
  return rows
}
if(import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  for(const folder of process.argv.slice(2)){
    const rows=await measure(folder)
    for(const r of rows)console.log(r.shot,r.tone,r.spatial,r.lightRef.join('/'),r.light.join('/'),r.detailRef[1],r.detail[1])
  }
}
