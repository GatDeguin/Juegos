import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

// Capture after timing so JPEG readbacks cannot inflate the frame timings.
// Every sample comes from an actual game draw and a tick of the same input trace.
export const aerial=884
export const segments=[[396,'Entrada'],[516,'Roce'],[aerial,'Salto y recepción'],[1284,'Segundo tubo'],[2064,'Último tubo']]
export const samples=24
export async function motion(run,dir){
 const metrics=[]
 for(const [start,label] of segments)for(const pov of [false,true]){
   const images=await run.p.evaluate(({start,pov,samples})=>{
     const c=document.createElement('canvas'),canvas=document.querySelector('#world')
     c.width=640;c.height=360
     const g=c.getContext('2d',{willReadFrequently:true}),out=[]
     let last
     for(let i=0;i<samples;i++){
       const tick=start+i*4
       brava.draw(brava.history[tick],pov)
       g.drawImage(canvas,0,0,c.width,c.height)
       const pixels=g.getImageData(0,0,c.width,c.height).data
       const tiles=new Float64Array(16*12)
       let y=0,clipped=0,detail=0,delta=0,opening=0
       const total=c.width*c.height
       for(let j=0;j<pixels.length;j+=4){
         const r=pixels[j],b=pixels[j+2],green=pixels[j+1]
         const luminance=.213*r+.715*green+.072*b
         const pixel=j/4
         tiles[Math.floor(pixel/(640*30))*16+Math.floor(pixel%640/40)]+=luminance/1200
         y+=luminance
         // Follow the warm aperture around the horizon. An opaque sheet
         // can cover the exit for a few frames between the static captures.
         if(pixel>=32*640&&pixel<206*640&&pixel%640<428&&r>191&&r-green>23&&green>70&&green-b>28)opening++
         if(Math.max(r,green,b)>=253)clipped++
         if((j/4)%c.width!==0)detail+=Math.abs(green-pixels[j-3])
         if(last)delta+=(Math.abs(r-last[j])+Math.abs(green-last[j+1])+Math.abs(b-last[j+2]))/3
       }
       last=pixels
       out.push({tick,tiles:Array.from(tiles),opening,y:y/total,clipped:clipped/total,detail:detail/total,delta:delta/total,
         jpg:c.toDataURL('image/jpeg',.91).split(',')[1]})
     }
     return out
   },{start,pov,samples})
   // A local flash can disappear into the average of a whole image.
   // Detect short excursions outside the interval between the neighbours.
   // A moving subject can cause one too, so keep the crop for visual review.
   const local=[]
   for(let i=1;i<images.length-1;i++){
     const a=images[i-1].tiles,b=images[i].tiles,c=images[i+1].tiles
     for(let t=0;t<b.length;t++){
       const high=b[t]-Math.max(a[t],c[t]),low=Math.min(a[t],c[t])-b[t]
       local.push({i,x:t%16,y:Math.floor(t/16),value:Math.max(0,high,low)})
     }
   }
   local.sort((a,b)=>b.value-a.value)
   const worstLocal=local[0],p99=local[Math.floor(local.length*.01)].value
   const series=images.map(({jpg,tiles,...stats},i)=>{
     writeFileSync(dir+run.id+'-motion-'+metrics.length+'-'+i+'.jpg',Buffer.from(jpg,'base64'))
     return stats
   })
   const mean=key=>series.reduce((a,f)=>a+f[key],0)/series.length
   const narrowest=series.reduce((a,f)=>f.opening<a.opening?f:a)
   const worst=series.reduce((a,f)=>f.delta>a.delta?f:a)
   metrics.push({label,pov,brightness:mean('y'),clip:mean('clipped'),detail:mean('detail'),
     peak:worst.delta,peakTick:worst.tick,opening:narrowest.opening,openingTick:narrowest.tick,worstLocal,p99,series})
 }
 return metrics
}

export function checkMotion([before,after]){
 for(const [i,b] of before.entries()){
   const a=after[i],id=a.label+(a.pov?' POV':' 3P')
   if(segments[i>>1][0]!==aerial){
     assert.ok(a.opening>Math.max(360,.35*b.opening),id+' · La cortina oculta la salida en '+a.openingTick)
   }
   assert.ok(a.brightness>.72*b.brightness&&a.brightness<1.28*b.brightness,id+' · Cambio excesivo de exposición')
   assert.ok(a.clip<b.clip+.008,id+' · Luces quemadas')
   assert.ok(a.detail>.64*b.detail,id+' · Se perdió detalle')
   assert.ok(a.p99<b.p99*1.25+3,id+' · Más cambios de brillo locales')
   assert.ok(a.peak<b.peak*1.45+4,id+' · Revisar el salto en '+a.peakTick)
   for(const frame of a.series){
     assert.ok(frame.y>28&&frame.y<220&&frame.detail>1.5,id+' · Revisar cuadro '+frame.tick)
   }
 }
}
