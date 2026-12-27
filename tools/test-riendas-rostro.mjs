// Mismas poses enviadas directamente al Worker empaquetado, sin MediaDevices.
import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const html=fs.readFileSync('Riendas.html','utf8')
const embedded=id=>html.split('id="'+id+'">')[1].split('</script>')[0]
const b=await chromium.launch({channel:'chrome'})
try{
  const p=await b.newPage({offline:true})
  const rows=await p.evaluate(async({src,assets,worker,before})=>{
    const image=new Image();image.src=src;await image.decode()
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    canvas.width=before?640:480;canvas.height=before?480:360
    const {width:w,height:h}=canvas
    const tracker=new Worker(URL.createObjectURL(new Blob([worker],{type:'text/javascript'})))
    function send(data){
      return new Promise((resolve,reject)=>{
        tracker.onmessage=e=>e.data.error?reject(Error(e.data.error)):resolve(e.data)
        tracker.onerror=reject;tracker.postMessage(data,data.image?[data.image]:data.pixels?[data.pixels.buffer]:[])
      })
    }
    await send({assets})
    let time=0,rows=[]
    for(const [x,y,zoom,light=1,angle=0] of [[0,0,1],[25,0,1.24],[-25,0,1.24],[0,-26,1],[0,0,.82],[0,0,.73],[0,0,1.32],[0,0,1,.5],[0,0,1,.12],[0,0,1,.75,.23],[0,0,.93,.56,-.20],[0,0,1,0],[0,0,1]]){
      ctx.fillStyle='black';ctx.fillRect(0,0,640,480)
      ctx.save();ctx.translate(w/2,h/2);ctx.rotate(angle);ctx.translate(-w/2,-h/2)
      ctx.globalAlpha=light;ctx.drawImage(image,315-105/zoom+x,66-78.75/zoom+y,210/zoom,157.5/zoom,0,0,w,h)
      ctx.restore()
      let good=0,last,level
      for(let i=0;i<24;i++){
        const input=before?{image:await createImageBitmap(canvas)}:{pixels:ctx.getImageData(0,0,w,h).data,w,h}
        const data=await send({time:time+=40,...input})
        if(data.point){last=data.point;good++}
        level=data.light
      }
      rows.push({x,y,zoom,light,angle,good,level,last})
    }
    tracker.terminate()
    return rows
  },{before:process.argv.includes('--antes'),src:'data:image/jpeg;base64,'+fs.readFileSync('tools/rasante-pose/neutral.jpg','base64'),assets:JSON.parse(embedded('assets')),worker:embedded('tracker')})
  console.table(rows.map(({last,...r})=>({...r,...Object.fromEntries(Object.entries(last||{}).map(([k,v])=>[k,Number(v).toFixed(3)]))})))
  const folder='qa/crecida/contraste'
  fs.mkdirSync(folder,{recursive:true})
  fs.writeFileSync(folder+'/rostro-'+(process.argv.includes('--antes')?'antes':'despues')+'.json',JSON.stringify(rows,null,2))
  assert.ok(rows[0].good>=20&&rows.at(-1).good>=20&&rows.at(-2).good===0)
}finally{await b.close()}
