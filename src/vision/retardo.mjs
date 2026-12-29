// Optional Pulso diagnostics. Only timings leave the pipeline; no images,
// coordinates, tracking identity or camera/device identifiers are held.
const capacity=600
const clock=()=>performance.now()
const digits=n=>n==null?'—':String(Math.round(n*100)/100)
function stats(values){
  const a=values.slice().sort((x,y)=>x-y)
  const n=a.length
  return {n,p50:a[Math.ceil(.5*n)-1],p95:a[Math.ceil(.95*n)-1],avg:a.reduce((s,x)=>s+x,0)/n}
}
export class FightTiming{
  constructor(gl){
    this.gl=gl
    this.ext=gl?.getExtension?.('EXT_disjoint_timer_query_webgl2')
    this.series={}
    this.cursor={}
    this.queue=new Map()
    this.pending=[]
    this.draws=0
    this.cuts=0
  }
  add(name,n){
    if(!Number.isFinite(n)||n<0)return
    const a=this.series[name]??=[]
    if(a.length<capacity)a.push(n)
    else {const i=this.cursor[name]||0;a[i]=n;this.cursor[name]=(i+1)%capacity}
  }
  frame(t){
    if(this.prevFrame!=null)this.add('frame',t-this.prevFrame)
    this.prevFrame=t
  }
  image(stamp,now,exposure){
    if(this.prevImage!=null)this.add('video',now-this.prevImage)
    this.prevImage=now
    const valid=exposure>0&&exposure<=now&&now-exposure<2000
    if(valid)this.add('sensor',now-exposure)
    if(this.queue.size>=8)this.queue.delete(this.queue.keys().next().value)
    this.queue.set(stamp,{now,exposure:valid?exposure:null})
  }
  capture(stamp,start){
    const q=this.queue.get(stamp)
    if(q){q.start=start;this.add('wait',start-q.now)}
  }
  sent(stamp){
    const q=this.queue.get(stamp)
    if(q){q.sent=clock();this.add('copy',q.sent-q.start)}
  }
  mapped(data,arrival,accepted){
    const q=this.queue.get(data.time)
    if(!q||q.sent==null||!data.cost)return
    this.queue.delete(data.time)
    // Worker clocks can have a different origin. Cross the boundary only
    // with durations and estimate residual transfer + scheduling time.
    const [task,flow,total]=data.cost
    this.add('infer',task)
    this.add('path',flow)
    this.add('transport',Math.max(0,arrival-q.sent-total))
    this.add('aux',Math.max(0,total-task-flow))
    if(!data.pose||accepted!==data.time)return
    q.mapped=clock()
    this.add('map',q.mapped-arrival)
    if(this.prevPose!=null)this.add('pose',q.mapped-this.prevPose)
    this.prevPose=q.mapped
    this.latest=q
    this.latest.stamp=data.time
  }
  used(stamp){
    if(this.latest?.stamp!==stamp||this.usedPose)return
    this.usedPose=this.latest;this.latest=null
    this.add('dispatch',clock()-this.usedPose.mapped)
  }
  simulation(){this.tick=clock()}
  simulated(lost){
    this.add('logic',clock()-this.tick)
    if(lost&&!this.lost)this.cuts++
    this.lost=lost
  }
  beforeDraw(){
    const {gl,ext,pending}=this
    if(ext&&this.draws%6===0&&!gl.isContextLost()){
      // Never wait for a result from a draw or call gl.finish/readPixels.
      if(gl.getParameter(ext.GPU_DISJOINT_EXT))this.discard()
      while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const q=pending.shift()
        this.add('gpu',gl.getQueryParameter(q,gl.QUERY_RESULT)*1e-6)
        gl.deleteQuery(q)
      }
      if(pending.length<4&&!gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){
        this.query=gl.createQuery()
        if(this.query)gl.beginQuery(ext.TIME_ELAPSED_EXT,this.query)
      }
    }
    this.drawStart=clock()
  }
  afterDraw(){
    const now=clock()
    if(this.query){
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)
      this.pending.push(this.query)
      this.query=null
    }
    this.draws++
    this.add('cpu',now-this.drawStart)
    const q=this.usedPose
    if(q){
      this.add('submit',now-q.now)
      if(q.exposure!=null)this.add('captureSubmit',now-q.exposure)
      this.usedPose=null
    }
  }
  discard(){for(const q of this.pending)this.gl.deleteQuery(q);this.pending.length=0}
  stop(){
    this.discard()
    this.queue.clear()
    this.prevFrame=this.prevImage=this.prevPose=this.latest=this.usedPose=null
    this.lost=false
  }
  report(){
    const series={}
    for(const [k,a] of Object.entries(this.series))series[k]=stats(a)
    const rate=k=>series[k]?.avg>0?1000/series[k].avg:null
    return {fps:rate('frame'),video:rate('video'),poses:rate('pose'),draws:this.draws,cuts:this.cuts,series}
  }
  text(en){
    const l=(es,eng)=>en?eng:es
    const {fps,video,poses,cuts,series:s}=this.report()
    const camera=!!s.video
    const rate=[digits(fps)+' FPS']
    if(camera)rate.push(digits(video)+l(' imágenes/s',' images/s'),digits(poses)+l(' poses/s',' poses/s'),cuts+(cuts===1?l(' corte',' hold'):l(' cortes',' holds')))
    const lines=[rate.join(' · '),l('Milisegundos   mediana / p95   (muestras)','Milliseconds   median / p95   (samples)')]
    function line(k,es,eng,always=false){
      const m=s[k]
      if(m||always)lines.push(l(es,eng)+'  '+(m?digits(m.p50)+' / '+digits(m.p95)+'  ('+m.n+')':'—'))
    }
    if(camera){
      line('sensor','Captura → video','Capture → video',true)
      line('wait','Espera de cámara','Camera queue')
      line('copy','Copia de imagen','Image copy')
      line('transport','Cola y traslado','Transfer queue')
      line('infer','Detector de postura','Pose inference')
      line('path','Trayectoria','Motion path')
      if(s.aux?.p95>.5)line('aux','Otros detectores','Other detectors')
      line('map','Mapeo del gesto','Gesture mapping')
      line('dispatch','Espera del juego','Game queue')
    }
    line('logic','Simulación','Simulation')
    line('cpu','Dibujo CPU','CPU draw')
    line('gpu','Dibujo GPU','GPU draw',true)
    line('frame','Entre cuadros','Frame interval')
    if(camera){
      line('submit','Video → envío a GPU','Video → GPU submission',true)
      line('captureSubmit','Captura → envío a GPU','Capture → GPU submission')
    }
    lines.push(l('— sin dato · No incluye el monitor.','— unavailable · Excludes display.'))
    return lines.join('\n')
  }
}
