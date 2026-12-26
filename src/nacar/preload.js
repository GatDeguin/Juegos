// Build the route while the player is at the cover. The synchronous generators
// remain available for browsers where blob workers are restricted.
export function preload(){
  const tasks=[-1,0,2,1,4,3,7,5,6],tiles=[]
  const workers=[]
  const threads=(navigator.hardwareConcurrency||2)>=6?2:1
  const source=document.getElementById('habitat').textContent
  let url,timer,count=0,maps,closed=false
  return new Promise(resolve=>{
    function ready(){
      if(closed)return
      closed=true
      if(url)URL.revokeObjectURL(url)
      for(const worker of workers)worker.terminate()
      clearTimeout(timer)
      resolve({tiles,maps})
    }
    try{
      url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
      timer=setTimeout(ready,12000)
      for(let i=0;i<threads;i++){
        const w=new Worker(url)
        workers.push(w)
        w.onerror=event=>{event.preventDefault();ready()}
        w.onmessage=({data})=>{
          if(closed)return
          if(data.id<0)maps=data.maps
          else tiles[data.id]=data.data
          document.getElementById('fill').style.transform='scaleX('+(++count/10)+')'
          if(tasks.length)w.postMessage(tasks.shift())
          else if(count===9)ready()
        }
        w.postMessage(tasks.shift())
      }
    }catch{ready()}
  })
}
