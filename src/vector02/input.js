import {cycleSlot} from './case.js'

// Línea 07. La cámara es opcional y local. El lector compartido devuelve
// coordenadas YA espejadas. Nunca se envían cuadros a la red o al almacenamiento.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const stopTracks=s=>s?.getTracks().forEach(t=>t.stop())
const defaultPoint=()=>({x:.5,y:.5})

// Las puntas se mueven varios cm al cerrar la pinza. La palma permanece
// estable. Medir distancias en la misma escala independientemente del sensor.
function readPalm(points,aspect,last){
  if(points?.length!==21||!points.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)))return null
  const d=(a,b)=>Math.hypot((points[a].x-points[b].x)*aspect,points[a].y-points[b].y)
  const size=Math.max(d(5,17),d(0,9))
  if(size<.04||size>.81)return null
  const curled=[8,12,16,20].map(i=>d(0,i)<d(0,i-2)*(last==='fist'?1.11:1.01))
  const fist=curled[0]&&curled.filter(Boolean).length>=3
  const pinch=!fist&&curled.slice(1).filter(Boolean).length<=1&&d(4,8)<size*(last==='pinch'?.47:.33)
  const axis=k=>(2*points[0][k]+points[5][k]+points[9][k]+points[13][k]+points[17][k])/6
  return {x:axis('x'),y:axis('y'),size,sign:fist?'fist':pinch?'pinch':'open'}
}

export function handControls(){
  let last=-Infinity,active='lost',candidate='lost',count=0,since=0,ready=false
  let support=null,blind=false,previous,locked=false,trigger=false,swap=false,edgeAt=-1
  let center=defaultPoint(),sample=null,stable=false
  const aim=defaultPoint()
  function release(){
    support=null;blind=trigger=ready=swap=false
    candidate=active='lost'
    previous=null;count=0;last=-Infinity;edgeAt=-1
  }
  function calibrate(){
    release();locked=false;sample=null;stable=false
  }
  function detect(hands,aspect,t){
    if(!Number.isFinite(t)||t<=last||!(aspect>0))return
    if(t-last>350){release();sample=null}
    const palms=hands.map(h=>readPalm(h.points,aspect,candidate)).filter(Boolean)
    const distance=p=>Math.hypot((previous.x-p.x)*aspect,previous.y-p.y)
    palms.sort(previous?(a,b)=>distance(a)-distance(b):(a,b)=>b.size-a.size)
    const palm=palms[0]
    if(!palm||previous&&distance(palm)>Math.max(.31,previous.size*2.1)){
      support=null;blind=false;trigger=false;swap=false;edgeAt=-1;count=0;sample=null
      return
    }
    const {x,y,sign}=palm
    // Un puño estable sigue siendo el ancla. Exigir una segunda palma
    // abierta y luego dos lecturas de pinza evita tiros por oclusión.
    const other=palms[1]
    blind=false
    if(active!=='fist'||sign!=='fist'||!other||
       Math.hypot((other.x-x)*aspect,other.y-y)<.16){
      support=null
    }else{
      if(!support||Math.hypot((support.x-other.x)*aspect,support.y-other.y)>.19)
        support={open:0,pinch:0}
      support.x=other.x;support.y=other.y
      if(other.sign==='open'){
        if(support.pinch>=2)support.open=0
        support.open++;support.pinch=0
      }else if(other.sign==='pinch'&&support.open>=2){
        blind=++support.pinch>=2
      }else support=null
    }
    const dt=t-last
    if(!stable){
      if(sign!=='open'){sample=null;return}
      if(!sample||Math.hypot(x-sample.x,y-sample.y)>.062)sample={x,y,t,n:1}
      else{
        sample.x+=(x-sample.x)/++sample.n;sample.y+=(y-sample.y)/sample.n
      }
      previous=palm;last=t
      if(t-sample.t<170||sample.n<3)return
      center={x:clamp(sample.x,.23,.77),y:clamp(sample.y,.23,.77)}
      stable=true
    }
    previous=palm;last=t
    if(candidate!==sign||!count){candidate=sign;count=1;since=t}
    else count++
    // Mantener el punto al cerrar y volver a seguirlo al arrastrar.
    if(sign!=='pinch'||active==='pinch'&&t-since>120){
      const X=clamp(.5+(x-center.x)/.49),Y=clamp(.5+(y-center.y)/.50)
      const travel=Math.hypot(X-aim.x,Y-aim.y)
      const alpha=active==='lost'?1:1-Math.exp(-dt/(travel>.065?20:travel>.012?39:82))
      aim.x+=(X-aim.x)*alpha;aim.y+=(Y-aim.y)*alpha
    }
    if(sign!=='pinch')trigger=false
    if(sign!=='fist'||aim.x<.76)edgeAt=-1
    if(count<2||t-since<(sign==='open'?32:23))return
    if(sign==='open'){
      ready=true;locked=false
    }else if(sign==='fist'){
      ready=false
      if(support)edgeAt=-1
      if(!support&&!locked&&aim.x>.8&&edgeAt<0)edgeAt=t
      if(!locked&&edgeAt>=0&&t-edgeAt>=650){swap=true;locked=true}
    }else if(active!=='pinch'&&ready){
      ready=false;trigger=true
    }
    active=sign
  }
  function poll(now){
    if(now-last>350){release();sample=null}
    const lost=active==='lost'||!stable
    const select=swap
    swap=false
    return {aim,sign:active,lost,select,calibrated:stable,fire:!lost&&trigger&&now-last<150,
      blind:blind&&!lost&&now-last<140,covered:active==='fist'&&!lost,progress:edgeAt<0||locked?0:clamp((last-edgeAt)/650)}
  }
  return {detect,poll,release,calibrate}
}

function cameraReader(video,hand,notify){
  let session=0,worker,stream,url,callback,readyTimer,heartbeat,cancel
  let cam=false,pending=false,status=''
  function stop(message=''){
    session++
    cancel?.();cancel=null
    clearTimeout(readyTimer);clearTimeout(heartbeat)
    if(callback!=null){
      if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(callback)
      else cancelAnimationFrame(callback)
    }
    callback=null;cam=pending=false;status=message
    worker?.terminate();worker=null
    if(url)URL.revokeObjectURL(url)
    url=null;stopTracks(stream);stream=null;video.srcObject=null
    hand.calibrate()
  }
  function fault(message){
    const interrupted=cam
    stop(message)
    if(interrupted)notify()
  }
  async function start(deviceId){
    if(cam)return true
    if(pending)return false
    stop()
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia||!window.Worker||!window.createImageBitmap){
      status='Cámara no disponible. Abrí el juego en Chrome o Edge, o usá el mouse.'
      return false
    }
    const id=session
    status='Permití el acceso a la cámara';pending=true
    const error=()=>{if(session===id)fault('No respondió el lector de manos. Podés volver a intentar o usar el mouse.')}
    try{
      const media=await navigator.mediaDevices.getUserMedia({
        video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30},
          ...(typeof deviceId==='string'&&deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:'user'}})},audio:false
      })
      if(id!==session){stopTracks(media);return false}
      stream=media
      media.getVideoTracks()[0].onended=()=>{if(id===session)fault('La cámara se desconectó.')}
      status='Preparando el lector de manos'
      video.srcObject=media
      readyTimer=setTimeout(error,45000)
      await video.play()
      if(id!==session)return false
      const src=document.getElementById('offline-worker')
      if(src){
        url=URL.createObjectURL(new Blob([src.textContent],{type:'text/javascript'}))
        worker=new Worker(url)
      }else worker=new Worker(new URL('tracker.js',document.baseURI))
      const initialized=new Promise(resolve=>{
        cancel=()=>resolve(false)
        worker.onerror=error
        worker.onmessage=({data})=>{
          if(id!==session)return
          if(data.ready)resolve(true)
          else if(data.error)error()
        }
      })
      let pack
      if(src){
        const assets=JSON.parse(document.getElementById('offline-models').textContent)
        delete assets['models/pose.task'];delete assets['models/face.task']
        pack=JSON.stringify(assets)
      }
      worker.postMessage({role:'hands',pack})
      if(!await initialized||id!==session)return false
      clearTimeout(readyTimer);cancel=null
      let inFlight=false,last=-1
      worker.onmessage=({data})=>{
        if(id!==session)return
        clearTimeout(heartbeat)
        inFlight=false
        if(data.error){error();return}
        if(!document.hidden&&performance.now()-data.time<285){
          hand.detect(data.hands||[],video.videoWidth/video.videoHeight,data.time)
        }
      }
      // No se acumula una cola de cuadros durante una caída de FPS.
      const frame=async()=>{
        if(id!==session)return
        callback=video.requestVideoFrameCallback?video.requestVideoFrameCallback(frame):requestAnimationFrame(frame)
        if(document.hidden||inFlight||video.readyState<2||last===video.currentTime)return
        last=video.currentTime;inFlight=true
        const time=performance.now()
        let image
        try{
          image=await createImageBitmap(video)
          if(id!==session){image.close();return}
          worker.postMessage({image,time},[image])
          heartbeat=setTimeout(error,7000)
        }catch{image?.close();error()}
      }
      cam=true;pending=false;status='';frame()
      return true
    }catch(e){
      if(id===session)fault(e.name==='NotAllowedError'?'Falta permiso de cámara. Podés jugar con el mouse.':
        e.name==='NotFoundError'?'No hay una cámara conectada.':'No se pudo iniciar la cámara. Cerrá otras apps que la usen y reintentá.')
      return false
    }
  }
  return {start,stop,get active(){return cam},get pending(){return pending},get status(){return status}}
}

export function createInput(canvas){
  const keys=new Set(),fingers=new Map(),hand=handControls(),events=new AbortController()
  const aim=defaultPoint(),video=document.createElement('video')
  video.muted=true;video.playsInline=true;video.autoplay=true
  let pedal=false,edgeFire=false,edgeCover=false,swap=-1,pause=false
  let padIndex=-1,prevY=false,prevStart=false,camState=null,manualUntil=0
  const reader=cameraReader(video,hand,()=>{reset();pause=true})
  const keyControl=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD',
    'KeyF','Space','KeyQ','Digit1','Digit2','Digit3','Digit4','KeyC','Escape','KeyP','ShiftLeft','ShiftRight'])
  const on=(target,key,fn)=>target.addEventListener(key,fn,{signal:events.signal})
  const pointer=e=>{
    const rect=canvas.getBoundingClientRect()
    if(!(rect.width>0&&rect.height>0))return
    aim.x=clamp((e.clientX-rect.left)/rect.width);aim.y=clamp((e.clientY-rect.top)/rect.height)
    manualUntil=performance.now()+900
  }
  const editable=e=>e.target?.closest?.('input,textarea,select,[contenteditable=true]')
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||!keyControl.has(e.code)||editable(e))return
    if(e.code==='Space'&&e.target?.closest?.('button,a'))return
    e.preventDefault()
    if(e.repeat||keys.has(e.code))return
    keys.add(e.code)
    if(e.code==='KeyF')edgeFire=true
    if(e.code==='Space')edgeCover=true
    if(e.code==='Escape'||e.code==='KeyP')pause=true
    if(e.code==='KeyQ')swap=cycleSlot
    if(e.code==='KeyC'&&reader.active)hand.calibrate()
    if(e.code.startsWith('Digit'))swap=Number(e.code.slice(-1))-1
  })
  on(window,'keyup',e=>keys.delete(e.code))
  on(canvas,'contextmenu',e=>e.preventDefault())
  on(canvas,'pointerdown',e=>{
    if(![0,2].includes(e.button))return
    e.preventDefault()
    canvas.focus({preventScroll:true})
    try{canvas.setPointerCapture(e.pointerId)}catch{}
    if(e.button===0){pointer(e);edgeFire=true}else edgeCover=true
    fingers.set(e.pointerId,e.buttons||(e.button===0?1:2))
  })
  on(canvas,'pointermove',e=>{
    if(fingers.has(e.pointerId)){
      const old=fingers.get(e.pointerId)
      fingers.set(e.pointerId,e.buttons)
      if(e.buttons&1&&!(old&1))edgeFire=true
      if(e.buttons&2&&!(old&2))edgeCover=true
    }
    if(e.buttons&1||!reader.active&&e.pointerType!=='touch')pointer(e)
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    on(canvas,name,e=>{
      fingers.delete(e.pointerId)
      if(name==='pointercancel')edgeCover=edgeFire=false
    })
  }
  on(canvas,'wheel',e=>{if(e.deltaY&&!e.ctrlKey){e.preventDefault();swap=cycleSlot}})
  on(window,'gamepaddisconnected',e=>{
    if(e.gamepad.index===padIndex){padIndex=-1;reset();pause=true}
  })
  on(window,'blur',reset)
  on(document,'visibilitychange',()=>{if(document.hidden)reset()})
  on(window,'pagehide',()=>{reader.stop();reset()})
  function consume(){edgeFire=edgeCover=pause=false;swap=-1}
  function reset(){
    for(const id of fingers.keys())if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id)
    keys.clear();fingers.clear();pedal=false
    hand.release();camState=null;manualUntil=0
    consume()
    api.blind=api.fire=api.covered=api.lost=false
  }
  function update(dt){
    const t=performance.now(),held=(a,b)=>Number(keys.has(a)||keys.has(b))
    let dx=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
    let dy=held('ArrowDown','KeyS')-held('ArrowUp','KeyW')
    let cover=pedal||keys.has('Space')||edgeCover,fire=keys.has('KeyF')||edgeFire
    for(const mask of fingers.values()){
      if(mask&1)fire=true
      if(mask&2)cover=true
    }
    const axis=v=>Math.sign(v)*clamp((Math.abs(v)-.16)/.84)**1.55
    let pads=[]
    try{pads=navigator.getGamepads?.()||[]}catch{}
    const down=(pad,i)=>pad.buttons[i]?.pressed||pad.buttons[i]?.value>.45
    for(const pad of pads){
      if(!pad||!pad.connected)continue
      const x=axis(pad.axes[0]||0),y=axis(pad.axes[1]||0)
      const padFire=down(pad,7)||down(pad,0),padCover=down(pad,6)||down(pad,1)
      const cycle=down(pad,3)||down(pad,5),start=down(pad,9)
      if(pad.index!==padIndex&&!x&&!y&&!padFire&&!padCover&&!cycle&&!start)continue
      padIndex=pad.index
      if(cycle&&!prevY)swap=cycleSlot
      if(start&&!prevStart)pause=true
      prevY=!!cycle;prevStart=!!start
      dx+=x;dy+=y;fire=fire||!!padFire;cover=cover||!!padCover
      break
    }
    if(dx||dy){
      const rate=clamp(dt,0,.08)*(held('ShiftLeft','ShiftRight')?.38:1.08)/Math.max(1,Math.hypot(dx,dy))
      aim.x=clamp(aim.x+dx*rate);aim.y=clamp(aim.y+dy*rate*1.63)
      manualUntil=t+800
    }
    if(reader.active){
      camState=hand.poll(t)
      api.lost=camState.lost&&t>=manualUntil
      if(t>=manualUntil&&!camState.lost){
        Object.assign(aim,camState.aim)
        cover=cover||camState.covered;fire=fire||camState.fire
        if(camState.select)swap=cycleSlot
      }
    }else api.lost=false
    api.covered=!!cover
    api.blind=api.covered&&(!!fire||!!(reader.active&&t>=manualUntil&&camState?.blind))
    api.fire=!!fire&&!api.covered
    return api
  }
  const api={
    aim,video,update,consume,reset,canSwap:false,blind:false,fire:false,covered:false,lost:false,
    get pause(){return pause},get swap(){return swap},
    get cam(){return reader.active},get pending(){return reader.pending},
    get gesture(){return camState?.sign||'lost'},
    get progress(){return api.canSwap?camState?.progress||0:0},
    get status(){
      if(!reader.active)return reader.status
      if(!camState?.calibrated)return 'Mostrá la palma abierta en el centro'
      if(api.lost)return 'Mostrá la palma para volver'
      return api.progress>0?'Cambiar arma':api.covered?'En cobertura':'Webcam activa'
    },
    startCam(device){reset();return reader.start(device)},
    stopCam(){reader.stop();reset()},
    centerCam(){hand.calibrate();camState=null},
    touchCover(on){pedal=!!on;if(on)edgeCover=true},
    touchSwap(){swap=cycleSlot},
    dispose(){events.abort();reader.stop();reset()}
  }
  return api
}
